import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAction } from "../src/projection-sync.js";

const approved = { action_id:"FBOS-DEMO-001",state:"En ejecución",updated_at:"2026-12-01T01:00:00Z",revision:2,warehouse_code:"0007A",provider:{rif:"J000000000"},budget:{total:"100",has_attachment:true,evidence_count:1},events:[{event_id:"approval-1",type:"state.changed",from:"Aprobación",to:"En ejecución",actor_role:"approver",created_at:"2026-12-01T00:00:00Z"}],profit_lines:[{line_id:"line-1",descrip:"Orden ficticia",rif:"J000000000",co_art:"SERVICIOS",art_des:"Servicio ficticio",co_alma:"0007A",total_art:1,coment_reng:"FBOS-DEMO-001"}] };

test("eligible action requires explicit authorization and structured lines",()=>{ assert.equal(evaluateAction(approved).classification,"eligible"); });
test("free text without structured lines is manual review",()=>{ const result=evaluateAction({...approved,profit_lines:[]}); assert.equal(result.classification,"manual_review"); assert.ok(result.reasons.includes("structured_lines_missing")); });
test("warehouse code is required before projection",()=>{ const result=evaluateAction({...approved,warehouse_code:"",profit_lines:approved.profit_lines.map((line)=>({...line,co_alma:""}))}); assert.equal(result.classification,"excluded"); assert.ok(result.reasons.includes("warehouse_code_missing")); });
test("budget mutation after approval excludes the action",()=>{ const result=evaluateAction({...approved,events:[...approved.events,{event_id:"budget-2",type:"budget.updated",created_at:"2026-12-01T00:30:00Z"}]}); assert.equal(result.classification,"excluded"); assert.ok(result.reasons.includes("budget_changed_after_authorization")); });
test("visible state cannot replace approval evidence",()=>{ const result=evaluateAction({...approved,events:[]}); assert.equal(result.classification,"manual_review"); assert.ok(result.reasons.includes("authorization_not_proven")); });
