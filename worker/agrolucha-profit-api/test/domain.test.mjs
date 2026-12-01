import test from "node:test";
import assert from "node:assert/strict";
import { publicRecord, validateProfitFields } from "../src/domain.js";
import { serializeCsv, serializeXml } from "../src/serializers.js";
import { syntheticRecord } from "./memory-repository.js";

test("SERVICIOS requires total_art equal to one", () => {
  const result = validateProfitFields({ ...syntheticRecord().profit, total_art: 2 });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.code === "service_quantity_must_equal_one"));
});

test("SUMINISTROS accepts a structured positive quantity", () => {
  const result = validateProfitFields({ ...syntheticRecord().profit, co_art: "SUMINISTROS", total_art: 3 });
  assert.equal(result.valid, true);
});

test("missing required fields are rejected semantically", () => {
  const result = validateProfitFields({
    ...syntheticRecord().profit,
    rif: "",
    art_des: ""
  });
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors.filter((error) => error.code === "required").map((error) => error.field), ["rif", "art_des"]);
});

test("review-v1 warns for empty co_alma and import profile rejects it", () => {
  const review = validateProfitFields(syntheticRecord().profit, "review-v1");
  const production = validateProfitFields(syntheticRecord().profit, "profit-import-v1");
  assert.equal(review.valid, true);
  assert.equal(review.warnings[0].code, "warehouse_pending");
  assert.equal(production.valid, false);
  assert.equal(production.errors[0].code, "warehouse_not_homologated");
});

test("withdrawn and invalidated records expose tombstones without Profit fields", () => {
  for (const lifecycle_status of ["withdrawn", "invalidated"]) {
    const value = publicRecord(syntheticRecord({ lifecycle_status }));
    assert.equal(value.lifecycle_status, lifecycle_status);
    assert.equal(value.profit, null);
  }
});

test("CSV and XML contain the same seven fields and escape content", () => {
  const record = publicRecord(syntheticRecord({
    profit: { ...syntheticRecord().profit, descrip: "Texto, con comilla \" y &" }
  }));
  const csv = serializeCsv([record]);
  const xml = serializeXml([record]);
  assert.match(csv, /^\uFEFFdescrip,rif,co_art,art_des,co_alma,total_art,coment_reng\r\n/u);
  assert.match(csv, /"Texto, con comilla "" y &"/u);
  assert.match(xml, /<descrip>Texto, con comilla &quot; y &amp;<\/descrip>/u);
});
