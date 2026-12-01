import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const schema = JSON.parse(readFileSync(new URL("schemas/agrolucha-profit-record-v1.schema.json", root), "utf8"));
const openapi = readFileSync(new URL("openapi/agrolucha-profit-plus-v1.yaml", root), "utf8");
const postman = JSON.parse(readFileSync(new URL("postman/FBOS_Agrolucha_Profit_Plus_v1.postman_collection.json", root), "utf8"));
const fields = ["descrip", "rif", "co_art", "art_des", "co_alma", "total_art", "coment_reng"];

const profitObject = schema.properties.profit.oneOf.find((candidate) => candidate.type === "object");
assert.deepEqual(profitObject.required, fields, "JSON Schema must require the exact seven-field order");
assert.equal(profitObject.additionalProperties, false);
assert.equal(profitObject.allOf[0].then.properties.total_art.const, 1);
assert.deepEqual(schema.properties.lifecycle_status.enum, ["active", "withdrawn", "invalidated"]);

for (const field of fields) assert.match(openapi, new RegExp(`\\b${field}:`), `OpenAPI is missing ${field}`);
assert.match(openapi, /total_art: \{const: 1\}/u);
assert.match(openapi, /'412': \{\$ref: '#\/components\/responses\/PreconditionFailed'\}/u);
assert.match(openapi, /Acknowledgement:\n      type: object\n/u);
assert.doesNotMatch(openapi, /Acknowledgement:\n      allOf:/u);
assert.match(openapi, /enum: \[active, withdrawn, invalidated, all\]/u);
assert.match(openapi, /X-FBOS-Watermark:/u);
assert.match(openapi, /x-implementation-status: P1-not-implemented/u);

const requests = flatten(postman.item).map((item) => item.request).filter(Boolean);
const requiredFragments = [
  "/integrations/profit/records?",
  "/integrations/profit/records/{{recordId}}?",
  "/integrations/profit/records/{{recordId}}/acknowledgements"
];
for (const fragment of requiredFragments) {
  assert.ok(requests.some((request) => rawUrl(request.url).includes(fragment)), `Postman is missing ${fragment}`);
}

const acknowledgement = requests.find((request) => rawUrl(request.url).endsWith("/acknowledgements"));
assert.ok(acknowledgement.header.some((header) => header.key === "If-Match"));
assert.ok(acknowledgement.header.some((header) => header.key === "Idempotency-Key"));

console.log("Contract consistency checks passed: OpenAPI, JSON Schema and Postman P0.");

function flatten(items) {
  return items.flatMap((item) => item.item ? flatten(item.item) : [item]);
}

function rawUrl(url) {
  return typeof url === "string" ? url : url.raw;
}
