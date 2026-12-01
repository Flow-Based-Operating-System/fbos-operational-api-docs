import test from "node:test";
import assert from "node:assert/strict";
import { selectAccessGrant } from "../src/auth.js";

const readonlyGrant = {
  id: "agrolucha-profit-readonly",
  claim: "common_name",
  value: "synthetic-service-token-id",
  scopes: ["profit.records.read"],
  tenant_ids: ["agrolucha"],
  workspace_ids: ["flota"]
};

test("Access grant matches only the explicitly configured claim", () => {
  const grant = selectAccessGrant(
    { sub: "different-subject", common_name: "synthetic-service-token-id" },
    { version: 1, principals: [readonlyGrant] }
  );
  assert.deepEqual(grant, readonlyGrant);
});

test("Access grant does not fall back from one claim to another", () => {
  const grant = selectAccessGrant(
    { sub: "synthetic-service-token-id", common_name: "different-common-name" },
    { version: 1, principals: [readonlyGrant] }
  );
  assert.equal(grant, null);
});

test("Access grant ignores unsupported claim names", () => {
  const grant = selectAccessGrant(
    { email: "synthetic@example.test" },
    { version: 1, principals: [{ ...readonlyGrant, claim: "email", value: "synthetic@example.test" }] }
  );
  assert.equal(grant, null);
});
