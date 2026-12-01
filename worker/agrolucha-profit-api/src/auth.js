const encoder = new TextEncoder();
let jwksCache = { expiresAt: 0, keys: [] };

export async function authenticate(request, env, requiredScope) {
  if (env.ENVIRONMENT === "test" && env.AUTH_MODE === "test") {
    const token = bearer(request);
    if (!token || token !== env.TEST_BEARER_TOKEN) return authError(401, "invalid_token");
    const scopes = new Set(String(env.TEST_SCOPES || "").split(/\s+/u).filter(Boolean));
    if (!scopes.has(requiredScope)) return authError(403, "insufficient_scope");
    return { ok: true, principal: { clientId: "test-client", scopes, tenantIds: ["agrolucha"], workspaceIds: ["flota"] } };
  }

  if (env.AUTH_MODE !== "cloudflare-access") return authError(503, "auth_not_configured");
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!assertion || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return authError(401, "invalid_access_assertion");
  const claims = await verifyAccessJwt(assertion, env).catch(() => null);
  if (!claims) return authError(401, "invalid_access_assertion");
  const grant = selectAccessGrant(claims, parseClientScopes(env.ACCESS_CLIENT_SCOPES_JSON));
  const scopes = new Set(grant?.scopes || []);
  if (!grant || !scopes.has(requiredScope)) return authError(403, "insufficient_scope");
  return {
    ok: true,
    principal: {
      clientId: grant.id,
      scopes,
      tenantIds: Array.isArray(grant.tenant_ids) ? grant.tenant_ids : [],
      workspaceIds: Array.isArray(grant.workspace_ids) ? grant.workspace_ids : []
    }
  };
}

export async function inspectAccessAssertion(request, env) {
  if (env.AUTH_MODE !== "cloudflare-access") return authError(503, "auth_not_configured");
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!assertion || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return authError(401, "invalid_access_assertion");
  const claims = await verifyAccessJwt(assertion, env).catch(() => null);
  if (!claims) return authError(401, "invalid_access_assertion");
  return {
    ok: true,
    claims: {
      sub: safeClaim(claims.sub),
      common_name: safeClaim(claims.common_name),
      type: safeClaim(claims.type),
      claim_keys: Object.keys(claims).sort()
    }
  };
}

async function verifyAccessJwt(token, env) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid_jwt");
  const header = JSON.parse(decodeText(parts[0]));
  const claims = JSON.parse(decodeText(parts[1]));
  if (header.alg !== "RS256" || !header.kid) throw new Error("invalid_algorithm");
  const now = Math.floor(Date.now() / 1000);
  const team = String(env.ACCESS_TEAM_DOMAIN).replace(/^https?:\/\//u, "").replace(/\/$/u, "");
  const expectedIssuer = `https://${team}`;
  if (claims.iss !== expectedIssuer || Number(claims.exp || 0) <= now || Number(claims.nbf || 0) > now) throw new Error("invalid_claims");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(env.ACCESS_AUD)) throw new Error("invalid_audience");
  const key = await accessKey(team, header.kid);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBytes(parts[2]),
    encoder.encode(`${parts[0]}.${parts[1]}`)
  );
  if (!valid) throw new Error("invalid_signature");
  return claims;
}

async function accessKey(team, kid) {
  if (Date.now() >= jwksCache.expiresAt) {
    const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
    if (!response.ok) throw new Error("jwks_unavailable");
    const body = await response.json();
    jwksCache = { keys: body.keys || [], expiresAt: Date.now() + 5 * 60 * 1000 };
  }
  const jwk = jwksCache.keys.find((candidate) => candidate.kid === kid);
  if (!jwk) throw new Error("signing_key_not_found");
  return crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
}

function parseClientScopes(value) {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" ? parsed : { principals: [] };
  } catch {
    return { principals: [] };
  }
}

export function selectAccessGrant(claims, configured) {
  const principals = Array.isArray(configured.principals) ? configured.principals : [];
  for (const principal of principals) {
    if (!principal || !new Set(["sub", "common_name"]).has(principal.claim)) continue;
    if (!principal.id || !principal.value || safeClaim(claims[principal.claim]) !== String(principal.value)) continue;
    return principal;
  }
  return null;
}

function safeClaim(value) {
  return typeof value === "string" ? value.trim() : "";
}

function bearer(request) {
  const match = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/iu);
  return match?.[1] || "";
}

function authError(status, code) {
  return { ok: false, status, code };
}

function decodeText(value) {
  return new TextDecoder().decode(decodeBytes(value));
}

function decodeBytes(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
