import { authenticate, inspectAccessAssertion } from "./auth.js";
import { decodeCursor, encodeCursor, CursorError } from "./cursor.js";
import { ACTIVE_LIFECYCLE, LIFECYCLE_STATUSES, VALIDATION_PROFILES, isImportEligible, publicRecord } from "./domain.js";
import { D1Repository } from "./d1-repository.js";
import { json, problem, safeJson, sha256 } from "./http.js";
import { serializeCsv, serializeXml } from "./serializers.js";

const CONTRACT_VERSION = "1.0.0-draft";
const TARGET_TENANT = "agrolucha";
const TARGET_WORKSPACE = "flota";

export function createApp(dependencies = {}) {
  const now = dependencies.now || (() => new Date());
  const repositoryFactory = dependencies.repositoryFactory || ((env) => new D1Repository(env.INTEGRATION_DB, env.SOURCE_ENVIRONMENT || "fixture"));
  const authenticateRequest = dependencies.authenticate || authenticate;

  return {
    async fetch(request, env, ctx = { waitUntil() {} }) {
      const requestId = request.headers.get("X-Request-Id") || crypto.randomUUID();
      const url = new URL(request.url);
      if (url.pathname === "/health" || url.pathname === "/") {
        return json({ status: "ok", service: "fbos-integration-api", environment: env.ENVIRONMENT || "unknown", contract_version: CONTRACT_VERSION });
      }
      if (url.pathname === "/__access-diagnostic") {
        if (env.ENABLE_ACCESS_DIAGNOSTICS !== "true") return problem(404, "not_found", "Route not found.", request, requestId);
        const inspection = await inspectAccessAssertion(request, env);
        if (!inspection.ok) return problem(inspection.status, inspection.code, "Authentication failed.", request, requestId);
        return json({ authenticated: true, ...inspection.claims }, 200, { "Cache-Control": "no-store", "X-Request-Id": requestId });
      }

      const match = url.pathname.match(/^\/v1\/tenants\/([^/]+)\/workspaces\/([^/]+)\/integrations\/profit(\/.*)?$/u);
      if (!match) return problem(404, "not_found", "Route not found.", request, requestId);
      const tenantId = decodeURIComponent(match[1]);
      const workspaceId = decodeURIComponent(match[2]);
      if (tenantId !== TARGET_TENANT || workspaceId !== TARGET_WORKSPACE) {
        return problem(404, "not_found", "Resource not found.", request, requestId);
      }

      const subpath = match[3] || "";
      const route = identifyRoute(request.method, subpath);
      if (!route) return problem(404, "not_found", "Route not found.", request, requestId);
      const auth = await authenticateRequest(request, env, route.scope);
      if (!auth.ok) return problem(auth.status, auth.code, "Authentication or authorization failed.", request, requestId);
      if (!principalAllows(auth.principal, tenantId, workspaceId)) {
        return problem(403, "workspace_forbidden", "The client cannot access this workspace.", request, requestId);
      }

      const repository = repositoryFactory(env);
      const limit = positiveInteger(env.RATE_LIMIT_PER_MINUTE, 120, 1, 10000);
      const rate = await repository.checkRateLimit(auth.principal.clientId, limit, now());
      if (!rate.allowed) {
        return problem(429, "rate_limit_exceeded", "Rate limit exceeded.", request, requestId, { retry_after: rate.retryAfter });
      }

      let response;
      let recordCount = null;
      try {
        if (route.name === "list") {
          const result = await listRecords({ request, env, repository, tenantId, workspaceId, now, requestId });
          response = result.response;
          recordCount = result.recordCount;
        } else if (route.name === "get") {
          response = await getRecord({ request, env, repository, tenantId, workspaceId, recordId: route.recordId, requestId });
        } else {
          response = await acknowledge({ request, repository, tenantId, workspaceId, recordId: route.recordId, principal: auth.principal, now, requestId });
        }
      } catch (error) {
        if (error instanceof CursorError) response = problem(400, error.code, "The cursor is invalid or cannot be verified.", request, requestId);
        else {
          console.error("integration_request_failed", { requestId, code: error?.message || "unknown" });
          response = problem(500, "internal_error", "The request could not be completed.", request, requestId);
        }
      }

      const auditPromise = repository.audit({
        requestId,
        clientId: auth.principal.clientId,
        tenantId,
        workspaceId,
        method: request.method,
        path: url.pathname,
        responseStatus: response.status,
        recordCount,
        createdAt: now().toISOString()
      }).catch((error) => console.error("integration_audit_failed", { requestId, code: error?.message || "unknown" }));
      ctx.waitUntil(auditPromise);
      return response;
    }
  };
}

async function listRecords({ request, env, repository, tenantId, workspaceId, now, requestId }) {
  const url = new URL(request.url);
  const requestedLimit = positiveInteger(url.searchParams.get("limit"), 100, 1, 200);
  const profile = validationProfile(url, env, request, requestId);
  if (profile instanceof Response) return { response: profile, recordCount: 0 };
  const lifecycleStatus = url.searchParams.get("lifecycle_status") || ACTIVE_LIFECYCLE;
  if (lifecycleStatus !== "all" && !LIFECYCLE_STATUSES.includes(lifecycleStatus)) {
    return { response: problem(400, "invalid_lifecycle_status", "lifecycle_status is invalid.", request, requestId), recordCount: 0 };
  }
  const accept = negotiate(request);
  if (accept !== "json" && lifecycleStatus !== ACTIVE_LIFECYCLE) {
    return { response: problem(406, "representation_not_supported", "CSV and XML exports contain active records only. Use JSON for tombstones.", request, requestId), recordCount: 0 };
  }

  const filter = {
    tenantId,
    workspaceId,
    profile,
    lifecycleStatus,
    actionId: String(url.searchParams.get("action_id") || "").trim(),
    updatedSince: dateTime(url.searchParams.get("updated_since"), "1970-01-01T00:00:00.000Z"),
    updatedBefore: dateTime(url.searchParams.get("updated_before"), null)
  };
  if (filter.updatedSince === null || url.searchParams.has("updated_before") && filter.updatedBefore === null) {
    return { response: problem(400, "invalid_date_filter", "Date filters must be ISO 8601 timestamps.", request, requestId), recordCount: 0 };
  }
  const filterHash = await sha256(filter);
  let watermark = filter.updatedBefore || now().toISOString();
  let afterUpdatedAt = "";
  let afterRecordId = "";
  const cursor = url.searchParams.get("cursor");
  if (cursor) {
    const decoded = await decodeCursor(cursor, env.CURSOR_SIGNING_KEY);
    if (decoded.filter_hash !== filterHash || decoded.tenant_id !== tenantId || decoded.workspace_id !== workspaceId) {
      throw new CursorError("cursor_filter_mismatch");
    }
    watermark = decoded.watermark;
    afterUpdatedAt = decoded.after_updated_at;
    afterRecordId = decoded.after_record_id;
  }

  const rows = await repository.listRecords({ ...filter, watermark, afterUpdatedAt, afterRecordId, limit: requestedLimit });
  const hasMore = rows.length > requestedLimit;
  const page = rows.slice(0, requestedLimit).map((record) => publicRecord(record, profile));
  const last = page.at(-1);
  const nextCursor = hasMore && last ? await encodeCursor({
    tenant_id: tenantId,
    workspace_id: workspaceId,
    filter_hash: filterHash,
    watermark,
    after_updated_at: last.updated_at,
    after_record_id: last.record_id
  }, env.CURSOR_SIGNING_KEY) : null;

  const headers = paginationHeaders({ request, nextCursor, watermark, requestId });
  if (accept === "csv") {
    return { response: new Response(serializeCsv(page), { status: 200, headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } }), recordCount: page.length };
  }
  if (accept === "xml") {
    return { response: new Response(serializeXml(page), { status: 200, headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" } }), recordCount: page.length };
  }
  return { response: json({ contract_version: CONTRACT_VERSION, validation_profile: profile, items: page, next_cursor: nextCursor, watermark }, 200, headers), recordCount: page.length };
}

async function getRecord({ request, env, repository, tenantId, workspaceId, recordId, requestId }) {
  const profile = validationProfile(new URL(request.url), env, request, requestId);
  if (profile instanceof Response) return profile;
  const record = await repository.getRecord(tenantId, workspaceId, recordId);
  if (!record) return problem(404, "record_not_found", "The record was not found.", request, requestId);
  const value = publicRecord(record, profile);
  const headers = { ETag: etag(record), "X-Request-Id": requestId };
  const accept = negotiate(request);
  if (accept !== "json" && record.lifecycle_status !== ACTIVE_LIFECYCLE) {
    return problem(406, "representation_not_supported", "CSV and XML cannot represent a tombstone.", request, requestId);
  }
  if (accept === "csv") return new Response(serializeCsv([value]), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  if (accept === "xml") return new Response(serializeXml([value]), { headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" } });
  return json(value, 200, headers);
}

async function acknowledge({ request, repository, tenantId, workspaceId, recordId, principal, now, requestId }) {
  const record = await repository.getRecord(tenantId, workspaceId, recordId);
  if (!record) return problem(404, "record_not_found", "The record was not found.", request, requestId);
  const ifMatch = request.headers.get("If-Match");
  if (!ifMatch || ifMatch !== etag(record)) {
    return problem(412, "precondition_failed", "If-Match does not match the current content version.", request, requestId, { current_etag: etag(record) });
  }
  const idempotencyKey = String(request.headers.get("Idempotency-Key") || "").trim();
  if (idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return problem(400, "invalid_idempotency_key", "Idempotency-Key must contain 16 to 128 characters.", request, requestId);
  }
  const body = await safeJson(request);
  const errors = validateAcknowledgement(body, record);
  if (errors.length) return problem(422, "acknowledgement_invalid", "The acknowledgement is invalid.", request, requestId, { errors });
  const requestHash = await sha256(body);
  const result = await repository.createAcknowledgement({
    tenantId,
    workspaceId,
    recordId,
    contentVersion: Number(body.content_version),
    clientId: principal.clientId,
    idempotencyKey,
    requestHash,
    status: body.status,
    externalReference: String(body.external_reference || "").trim(),
    processedAt: body.processed_at,
    message: String(body.message || "").trim(),
    errors: Array.isArray(body.errors) ? body.errors : [],
    createdAt: now().toISOString()
  });
  if (result.kind === "idempotency_conflict") {
    return problem(409, "idempotency_conflict", "The idempotency key was already used for another acknowledgement.", request, requestId);
  }
  if (result.kind === "record_version_conflict") {
    return problem(409, "record_version_already_acknowledged", "This record version already has an acknowledgement for the client.", request, requestId);
  }
  return json(result.acknowledgement, result.kind === "created" ? 201 : 200, { "X-Request-Id": requestId });
}

function identifyRoute(method, subpath) {
  if (method === "GET" && subpath === "/records") return { name: "list", scope: "profit.records.read" };
  const record = subpath.match(/^\/records\/([^/]+)$/u);
  if (method === "GET" && record) return { name: "get", recordId: decodeURIComponent(record[1]), scope: "profit.records.read" };
  const ack = subpath.match(/^\/records\/([^/]+)\/acknowledgements$/u);
  if (method === "POST" && ack) return { name: "ack", recordId: decodeURIComponent(ack[1]), scope: "profit.ack.write" };
  return null;
}

function principalAllows(principal, tenantId, workspaceId) {
  const tenants = principal.tenantIds || [TARGET_TENANT];
  const workspaces = principal.workspaceIds || [TARGET_WORKSPACE];
  return tenants.includes(tenantId) && workspaces.includes(workspaceId);
}

function validationProfile(url, env, request, requestId) {
  const profile = url.searchParams.get("validation_profile") || "review-v1";
  if (!VALIDATION_PROFILES.includes(profile)) return problem(400, "invalid_validation_profile", "The validation profile is invalid.", request, requestId);
  if (profile === "profit-import-v1" && env.ENABLE_PRODUCTION_IMPORT_PROFILE !== "true") {
    return problem(403, "import_profile_disabled", "The production import profile has not been approved.", request, requestId);
  }
  return profile;
}

function validateAcknowledgement(body, record) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) return [{ field: "body", code: "required", message: "A JSON body is required." }];
  const allowed = new Set(["content_version", "status", "external_reference", "processed_at", "message", "errors"]);
  const unknown = Object.keys(body).filter((key) => !allowed.has(key));
  if (unknown.length) errors.push({ field: "body", code: "additional_properties", message: `Unknown fields: ${unknown.join(", ")}.` });
  if (Number(body.content_version) !== Number(record.content_version)) errors.push({ field: "content_version", code: "version_mismatch", message: "content_version is not current." });
  if (!new Set(["accepted", "rejected"]).has(body.status)) errors.push({ field: "status", code: "invalid_enum", message: "status must be accepted or rejected." });
  if (!dateTime(body.processed_at, null)) errors.push({ field: "processed_at", code: "invalid_datetime", message: "processed_at must be ISO 8601." });
  if (body.status === "rejected" && (!Array.isArray(body.errors) || body.errors.length === 0) && !String(body.message || "").trim()) {
    errors.push({ field: "errors", code: "rejection_reason_required", message: "A rejected acknowledgement requires errors or a message." });
  }
  return errors;
}

function paginationHeaders({ request, nextCursor, watermark, requestId }) {
  const headers = { "X-FBOS-Watermark": watermark, "X-Request-Id": requestId };
  if (nextCursor) {
    headers["X-FBOS-Next-Cursor"] = nextCursor;
    const next = new URL(request.url);
    next.searchParams.set("cursor", nextCursor);
    headers.Link = `<${next.toString()}>; rel="next"`;
  }
  return headers;
}

function negotiate(request) {
  const accept = String(request.headers.get("Accept") || "application/json").toLowerCase();
  if (accept.includes("text/csv")) return "csv";
  if (accept.includes("application/xml") || accept.includes("text/xml")) return "xml";
  return "json";
}

function etag(record) {
  return `\"${record.record_id}:${record.content_version}\"`;
}

function positiveInteger(value, fallback, minimum, maximum) {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= maximum ? number : fallback;
}

function dateTime(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
