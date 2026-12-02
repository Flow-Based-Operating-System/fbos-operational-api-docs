import { validateProfitFields } from "./domain.js";
import { sha256 } from "./http.js";

const SOURCE_ENVIRONMENT = "agrolucha-staging";
const TENANT = "agrolucha";
const WORKSPACE = "flota";
const BUDGET_EVENTS = new Set(["budget.updated", "budget.deleted", "budget.attachment_added", "budget.evidence.added", "profit_lines.updated"]);

export async function synchronizeOperationalProjection(env, options = {}) {
  if (!env.AGROLUCHA_SOURCE || !env.INTEGRATION_DB) throw new Error("projection_bindings_unavailable");
  const sourceEnvironment = env.SOURCE_ENVIRONMENT || SOURCE_ENVIRONMENT;
  const runId = crypto.randomUUID();
  const startedAt = new Date(options.scheduledTime || Date.now()).toISOString();
  await env.INTEGRATION_DB.prepare(`INSERT INTO integration_projection_runs
    (run_id,source_environment,status,started_at) VALUES(?,?,'running',?)`)
    .bind(runId, sourceEnvironment, startedAt).run();
  let cursor = null;
  let watermark = null;
  const totals = { evaluated: 0, eligible: 0, excluded: 0, records: 0 };
  try {
    do {
      const page = await env.AGROLUCHA_SOURCE.listPage({ cursor, limit: 50 });
      if (page.environment !== "staging") throw new Error("source_environment_mismatch");
      watermark = page.watermark || watermark;
      for (const action of page.items || []) {
        const evaluation = evaluateAction(action);
        totals.evaluated++;
        if (evaluation.classification === "eligible") {
          totals.eligible++;
          totals.records += await upsertEligibleAction(env.INTEGRATION_DB, sourceEnvironment, action, evaluation, startedAt);
        } else {
          totals.excluded++;
          await retireActionRecords(env.INTEGRATION_DB, sourceEnvironment, action, evaluation.classification, startedAt);
        }
        await saveReview(env.INTEGRATION_DB, sourceEnvironment, action, evaluation, startedAt);
      }
      cursor = page.next_cursor || null;
    } while (cursor);

    await env.INTEGRATION_DB.batch([
      env.INTEGRATION_DB.prepare(`UPDATE integration_projection_runs SET source_watermark=?,evaluated_count=?,eligible_action_count=?,excluded_action_count=?,projected_record_count=?,status='completed',completed_at=? WHERE run_id=?`)
        .bind(watermark, totals.evaluated, totals.eligible, totals.excluded, totals.records, new Date().toISOString(), runId),
      env.INTEGRATION_DB.prepare(`INSERT INTO integration_projection_checkpoints(source_environment,source_watermark,last_completed_at,last_run_id)
        VALUES(?,?,?,?) ON CONFLICT(source_environment) DO UPDATE SET source_watermark=excluded.source_watermark,last_completed_at=excluded.last_completed_at,last_run_id=excluded.last_run_id`)
        .bind(sourceEnvironment, watermark, new Date().toISOString(), runId)
    ]);
    return { runId, watermark, ...totals };
  } catch (error) {
    await env.INTEGRATION_DB.prepare("UPDATE integration_projection_runs SET status='failed',error_code=?,completed_at=? WHERE run_id=?")
      .bind(String(error?.message || "projection_failed").slice(0, 160), new Date().toISOString(), runId).run();
    throw error;
  }
}

export function evaluateAction(action) {
  const reasons = [];
  if (action?.source_error) return { classification: "source_error", reasons: [action.source_error], lines: [] };
  if (action.state === "Descartado") reasons.push("discarded");
  const events = [...(action.events || [])].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const approvals = events.filter((event) => event.type === "state.changed" && event.from === "Aprobación" && event.to === "En ejecución" && new Set(["approver", "admin"]).has(event.actor_role));
  const approval = approvals.at(-1);
  if (!approval) reasons.push("authorization_not_proven");
  if (approval) {
    const approvalTime = Date.parse(approval.created_at);
    if (events.some((event) => BUDGET_EVENTS.has(event.type) && Date.parse(event.created_at) > approvalTime)) reasons.push("budget_changed_after_authorization");
    if (events.some((event) => event.type === "state.changed" && event.to === "Revisión de presupuesto" && Date.parse(event.created_at) > approvalTime)) reasons.push("returned_to_budget_review");
  }
  if (!action.budget?.has_attachment && Number(action.budget?.evidence_count || 0) === 0) reasons.push("budget_evidence_missing");
  if (!positiveMoney(action.budget?.total)) reasons.push("budget_not_structured");
  if (!validRif(action.provider?.rif)) reasons.push("provider_rif_invalid");
  if (!String(action.warehouse_code || "").trim()) reasons.push("warehouse_code_missing");
  const lines = Array.isArray(action.profit_lines) ? action.profit_lines : [];
  if (!lines.length) reasons.push("structured_lines_missing");
  for (const line of lines) {
    if (!line.line_id) reasons.push("stable_line_id_missing");
    const { valid } = validateProfitFields(pickProfit(line), "review-v1");
    if (!valid) reasons.push("profit_contract_invalid");
    if (normalizeRif(line.rif) !== normalizeRif(action.provider?.rif)) reasons.push("line_provider_rif_mismatch");
  }
  const uniqueReasons = [...new Set(reasons)];
  const manual = uniqueReasons.some((reason) => new Set(["authorization_not_proven", "structured_lines_missing", "budget_not_structured"]).has(reason));
  return { classification: uniqueReasons.length ? (manual ? "manual_review" : "excluded") : "eligible", reasons: uniqueReasons, lines };
}

async function upsertEligibleAction(db, sourceEnvironment, action, evaluation, now) {
  const activeIds = [];
  for (const line of evaluation.lines) {
    const profit = pickProfit(line);
    const recordId = `prf_${(await sha256({ action_id: action.action_id, line_id: line.line_id })).slice(0, 32)}`;
    const contentHash = await sha256({ profit, source_revision: action.revision, authorization: latestApprovalId(action.events) });
    activeIds.push(recordId);
    await db.prepare(`INSERT INTO integration_records
      (record_id,tenant_id,workspace_id,action_id,line_id,content_version,lifecycle_status,validation_status,validation_profile,descrip,rif,co_art,art_des,co_alma,total_art,coment_reng,source_updated_at,created_at,updated_at,source_environment,source_revision,content_hash)
      VALUES(?,?,?,?,?,1,'active','ready','review-v1',?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(record_id) DO UPDATE SET
        content_version=CASE WHEN integration_records.content_hash<>excluded.content_hash THEN integration_records.content_version+1 ELSE integration_records.content_version END,
        lifecycle_status='active',validation_status='ready',descrip=excluded.descrip,rif=excluded.rif,co_art=excluded.co_art,art_des=excluded.art_des,co_alma=excluded.co_alma,total_art=excluded.total_art,coment_reng=excluded.coment_reng,source_updated_at=excluded.source_updated_at,updated_at=excluded.updated_at,source_revision=excluded.source_revision,content_hash=excluded.content_hash`)
      .bind(recordId,TENANT,WORKSPACE,action.action_id,line.line_id,profit.descrip,profit.rif,profit.co_art,profit.art_des,profit.co_alma,profit.total_art,profit.coment_reng,action.updated_at,now,now,sourceEnvironment,action.revision,contentHash).run();
  }
  await retireMissingLines(db, sourceEnvironment, action.action_id, activeIds, now);
  return activeIds.length;
}

async function retireMissingLines(db, sourceEnvironment, actionId, activeIds, now) {
  if (!activeIds.length) return retireActionRecords(db, sourceEnvironment, { action_id: actionId }, "withdrawn", now);
  const placeholders = activeIds.map(() => "?").join(",");
  await db.prepare(`UPDATE integration_records SET lifecycle_status='withdrawn',updated_at=? WHERE source_environment=? AND action_id=? AND record_id NOT IN (${placeholders})`)
    .bind(now, sourceEnvironment, actionId, ...activeIds).run();
}

async function retireActionRecords(db, sourceEnvironment, action, classification, now) {
  const lifecycle = classification === "source_error" ? "invalidated" : "withdrawn";
  await db.prepare("UPDATE integration_records SET lifecycle_status=?,updated_at=? WHERE source_environment=? AND action_id=? AND lifecycle_status='active'")
    .bind(lifecycle, now, sourceEnvironment, action.action_id).run();
}

async function saveReview(db, sourceEnvironment, action, evaluation, now) {
  await db.prepare(`INSERT INTO integration_projection_reviews(source_environment,action_id,source_state,source_updated_at,source_revision,classification,reasons_json,evaluated_at)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(source_environment,action_id) DO UPDATE SET source_state=excluded.source_state,source_updated_at=excluded.source_updated_at,source_revision=excluded.source_revision,classification=excluded.classification,reasons_json=excluded.reasons_json,evaluated_at=excluded.evaluated_at`)
    .bind(sourceEnvironment,action.action_id,String(action.state||""),String(action.updated_at||now),Number(action.revision||0),evaluation.classification,JSON.stringify(evaluation.reasons),now).run();
}

function pickProfit(line) { return { descrip:String(line.descrip||"").trim(),rif:String(line.rif||"").trim(),co_art:String(line.co_art||"").trim(),art_des:String(line.art_des||"").trim(),co_alma:String(line.co_alma||"").trim(),total_art:Number(line.total_art),coment_reng:String(line.coment_reng||"").trim() }; }
function normalizeRif(value) { return String(value||"").toUpperCase().replace(/[^A-Z0-9]/gu,""); }
function validRif(value) { return /^[JGVEP]\d{9}$/u.test(normalizeRif(value)); }
function positiveMoney(value) { const amount=Number(String(value??"").replace(",",".")); return Number.isFinite(amount)&&amount>0; }
function latestApprovalId(events=[]) { return events.filter((event)=>event.type==="state.changed"&&event.from==="Aprobación"&&event.to==="En ejecución").sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)).at(-1)?.event_id||""; }
