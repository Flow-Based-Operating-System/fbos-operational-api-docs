import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { MemoryRepository, syntheticRecord } from "./memory-repository.js";

const base = "https://api.example.test/v1/tenants/agrolucha/workspaces/flota/integrations/profit";
const fixedNow = () => new Date("2026-12-02T00:00:00.000Z");
const env = {
  ENVIRONMENT: "test",
  AUTH_MODE: "test",
  TEST_BEARER_TOKEN: "test-token",
  TEST_SCOPES: "profit.records.read profit.ack.write",
  CURSOR_SIGNING_KEY: "synthetic-cursor-signing-key-for-tests",
  RATE_LIMIT_PER_MINUTE: "120"
};

function setup(records, authenticate) {
  const repository = new MemoryRepository(records);
  const app = createApp({ repositoryFactory: () => repository, now: fixedNow, ...(authenticate ? { authenticate } : {}) });
  const fetch = (path, options = {}) => app.fetch(new Request(`${base}${path}`, {
    ...options,
    headers: { Authorization: "Bearer test-token", ...(options.headers || {}) }
  }), env, { waitUntil(promise) { promise.catch(() => null); } });
  return { repository, fetch };
}

test("lists one and multiple rows with stable metadata", async () => {
  const { fetch } = setup([
    syntheticRecord(),
    syntheticRecord({ record_id: "prf_demo_002", action_id: "FBOS-DEMO-002", updated_at: "2026-12-01T11:00:00.000Z" }),
    syntheticRecord({ record_id: "prf_demo_003", action_id: "FBOS-DEMO-002", line_id: "line-002", updated_at: "2026-12-01T11:00:00.000Z" })
  ]);
  const response = await fetch("/records?limit=100");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.items.map((item) => item.record_id), ["prf_demo_001", "prf_demo_002", "prf_demo_003"]);
  assert.equal(body.items[1].action_id, body.items[2].action_id);
  assert.notEqual(body.items[1].line_id, body.items[2].line_id);
});

test("cursor pagination has no omissions when timestamps are equal", async () => {
  const records = Array.from({ length: 5 }, (_, index) => syntheticRecord({
    record_id: `prf_demo_00${index + 1}`,
    action_id: `FBOS-DEMO-00${index + 1}`,
    updated_at: index < 3 ? "2026-12-01T10:00:00.000Z" : "2026-12-01T11:00:00.000Z"
  }));
  const { fetch } = setup(records);
  const first = await (await fetch("/records?limit=2")).json();
  const second = await (await fetch(`/records?limit=2&cursor=${encodeURIComponent(first.next_cursor)}`)).json();
  const third = await (await fetch(`/records?limit=2&cursor=${encodeURIComponent(second.next_cursor)}`)).json();
  const ids = [...first.items, ...second.items, ...third.items].map((item) => item.record_id);
  assert.deepEqual(ids, records.map((record) => record.record_id));
  assert.equal(new Set(ids).size, 5);
});

test("a modified cursor is rejected", async () => {
  const { fetch } = setup([
    syntheticRecord(),
    syntheticRecord({ record_id: "prf_demo_002", updated_at: "2026-12-01T11:00:00.000Z" })
  ]);
  const first = await (await fetch("/records?limit=1")).json();
  const altered = `${first.next_cursor.slice(0, -1)}${first.next_cursor.endsWith("a") ? "b" : "a"}`;
  const response = await fetch(`/records?limit=1&cursor=${encodeURIComponent(altered)}`);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "invalid_cursor_signature");
});

test("CSV carries cursor and watermark in headers", async () => {
  const { fetch } = setup([syntheticRecord(), syntheticRecord({ record_id: "prf_demo_002", updated_at: "2026-12-01T11:00:00.000Z" })]);
  const response = await fetch("/records?limit=1", { headers: { Accept: "text/csv" } });
  assert.equal(response.status, 200);
  assert.ok(response.headers.get("X-FBOS-Next-Cursor"));
  assert.equal(response.headers.get("X-FBOS-Watermark"), fixedNow().toISOString());
  assert.match(await response.text(), /^descrip,rif,co_art,art_des,co_alma,total_art,coment_reng/u);
});

test("JSON distinguishes active, withdrawn and invalidated records", async () => {
  const { fetch } = setup([
    syntheticRecord(),
    syntheticRecord({ record_id: "prf_demo_002", lifecycle_status: "withdrawn", updated_at: "2026-12-01T11:00:00.000Z" }),
    syntheticRecord({ record_id: "prf_demo_003", lifecycle_status: "invalidated", validation_status: "invalid", updated_at: "2026-12-01T12:00:00.000Z" })
  ]);
  const body = await (await fetch("/records?lifecycle_status=all")).json();
  assert.deepEqual(body.items.map((item) => item.lifecycle_status), ["active", "withdrawn", "invalidated"]);
  assert.equal(body.items[1].profit, null);
  assert.equal(body.items[2].profit, null);
});

test("production import profile is disabled without explicit approval", async () => {
  const { fetch } = setup([syntheticRecord()]);
  const response = await fetch("/records?validation_profile=profit-import-v1");
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "import_profile_disabled");
});

test("If-Match mismatch returns HTTP 412", async () => {
  const { fetch } = setup([syntheticRecord()]);
  const response = await fetch("/records/prf_demo_001/acknowledgements", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0001", "If-Match": "\"wrong:1\"" },
    body: JSON.stringify({ content_version: 1, status: "accepted", processed_at: "2026-12-01T18:00:00Z" })
  });
  assert.equal(response.status, 412);
  assert.equal((await response.json()).code, "precondition_failed");
});

test("acknowledgement retry is idempotent", async () => {
  const { fetch, repository } = setup([syntheticRecord()]);
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0001", "If-Match": "\"prf_demo_001:1\"" },
    body: JSON.stringify({ content_version: 1, status: "accepted", processed_at: "2026-12-01T18:00:00Z" })
  };
  const first = await fetch("/records/prf_demo_001/acknowledgements", options);
  const second = await fetch("/records/prf_demo_001/acknowledgements", options);
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(repository.acks.length, 1);
});

test("a different idempotency key cannot acknowledge the same record version twice", async () => {
  const { fetch, repository } = setup([syntheticRecord()]);
  const body = JSON.stringify({ content_version: 1, status: "accepted", processed_at: "2026-12-01T18:00:00Z" });
  const first = await fetch("/records/prf_demo_001/acknowledgements", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0004", "If-Match": "\"prf_demo_001:1\"" },
    body
  });
  const second = await fetch("/records/prf_demo_001/acknowledgements", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0005", "If-Match": "\"prf_demo_001:1\"" },
    body
  });
  assert.equal(first.status, 201);
  assert.equal(second.status, 409);
  assert.equal(repository.acks.length, 1);
});

test("concurrent acknowledgements create one logical outcome", async () => {
  const { fetch, repository } = setup([syntheticRecord()]);
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0002", "If-Match": "\"prf_demo_001:1\"" },
    body: JSON.stringify({ content_version: 1, status: "accepted", processed_at: "2026-12-01T18:00:00Z" })
  };
  const responses = await Promise.all([fetch("/records/prf_demo_001/acknowledgements", options), fetch("/records/prf_demo_001/acknowledgements", options)]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]);
  assert.equal(repository.acks.length, 1);
});

test("tenant isolation denies a principal without the workspace grant", async () => {
  const denied = async () => ({ ok: true, principal: { clientId: "other", scopes: new Set(["profit.records.read"]), tenantIds: ["other"], workspaceIds: ["other"] } });
  const { fetch } = setup([syntheticRecord()], denied);
  const response = await fetch("/records");
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "workspace_forbidden");
});

test("an unsupported tenant is not discoverable", async () => {
  const repository = new MemoryRepository([syntheticRecord()]);
  const app = createApp({ repositoryFactory: () => repository, now: fixedNow });
  const response = await app.fetch(new Request("https://api.example.test/v1/tenants/other/workspaces/flota/integrations/profit/records", {
    headers: { Authorization: "Bearer test-token" }
  }), env);
  assert.equal(response.status, 404);
});

test("missing or invalid authentication is rejected", async () => {
  const repository = new MemoryRepository([syntheticRecord()]);
  const app = createApp({ repositoryFactory: () => repository, now: fixedNow });
  const response = await app.fetch(new Request(`${base}/records`), env);
  assert.equal(response.status, 401);
});

test("new content version changes ETag and rejects stale acknowledgement", async () => {
  const record = syntheticRecord({ content_version: 2 });
  const { fetch } = setup([record]);
  const get = await fetch("/records/prf_demo_001");
  assert.equal(get.headers.get("ETag"), "\"prf_demo_001:2\"");
  const response = await fetch("/records/prf_demo_001/acknowledgements", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "synthetic-key-0003", "If-Match": "\"prf_demo_001:1\"" },
    body: JSON.stringify({ content_version: 1, status: "accepted", processed_at: "2026-12-01T18:00:00Z" })
  });
  assert.equal(response.status, 412);
});
