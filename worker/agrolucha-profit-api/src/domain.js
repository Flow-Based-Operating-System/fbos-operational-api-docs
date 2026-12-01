export const PROFIT_FIELDS = Object.freeze([
  "descrip",
  "rif",
  "co_art",
  "art_des",
  "co_alma",
  "total_art",
  "coment_reng"
]);

export const ACTIVE_LIFECYCLE = "active";
export const LIFECYCLE_STATUSES = Object.freeze(["active", "withdrawn", "invalidated"]);
export const VALIDATION_PROFILES = Object.freeze(["review-v1", "profit-import-v1"]);

const text = (value) => String(value ?? "").trim();

export function validateProfitFields(input, profile = "review-v1") {
  const value = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const errors = [];
  const warnings = [];
  for (const field of ["descrip", "rif", "co_art", "art_des", "coment_reng"]) {
    if (!text(value[field])) errors.push(issue(field, "required", `${field} is required.`));
  }
  if (!new Set(["SERVICIOS", "SUMINISTROS"]).has(value.co_art)) {
    errors.push(issue("co_art", "invalid_enum", "co_art must be SERVICIOS or SUMINISTROS."));
  }
  const quantity = Number(value.total_art);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    errors.push(issue("total_art", "invalid_quantity", "total_art must be a positive number."));
  }
  if (value.co_art === "SERVICIOS" && quantity !== 1) {
    errors.push(issue("total_art", "service_quantity_must_equal_one", "SERVICIOS requires total_art = 1."));
  }
  if (profile === "profit-import-v1" && !text(value.co_alma)) {
    errors.push(issue("co_alma", "warehouse_not_homologated", "co_alma is required for the production import profile."));
  } else if (!text(value.co_alma)) {
    warnings.push(issue("co_alma", "warehouse_pending", "co_alma is pending homologation.", "warning"));
  }
  const unknown = Object.keys(value).filter((key) => !PROFIT_FIELDS.includes(key));
  if (unknown.length) errors.push(issue("profit", "additional_properties", `Unknown fields: ${unknown.join(", ")}.`));
  return { valid: errors.length === 0, errors, warnings };
}

export function isImportEligible(record, profile = "review-v1") {
  if (!record || record.lifecycle_status !== ACTIVE_LIFECYCLE) {
    return { eligible: false, errors: [issue("lifecycle_status", "not_active", "Only active records are import eligible.")], warnings: [] };
  }
  if (record.validation_status !== "ready") {
    return { eligible: false, errors: [issue("validation_status", "not_ready", "The record is not validated.")], warnings: [] };
  }
  const validation = validateProfitFields(record.profit, profile);
  return { eligible: validation.valid, errors: validation.errors, warnings: validation.warnings };
}

export function publicRecord(record, profile = "review-v1") {
  const base = {
    record_id: record.record_id,
    action_id: record.action_id,
    line_id: record.line_id,
    content_version: Number(record.content_version),
    lifecycle_status: record.lifecycle_status,
    updated_at: record.updated_at
  };
  if (record.lifecycle_status !== ACTIVE_LIFECYCLE) return { ...base, profit: null };
  const validation = isImportEligible(record, profile);
  return validation.eligible ? { ...base, profit: normalizeProfit(record.profit) } : { ...base, profit: null };
}

export function normalizeProfit(value) {
  return {
    descrip: text(value.descrip),
    rif: text(value.rif),
    co_art: text(value.co_art),
    art_des: text(value.art_des),
    co_alma: text(value.co_alma),
    total_art: Number(value.total_art),
    coment_reng: text(value.coment_reng)
  };
}

function issue(field, code, message, severity = "error") {
  return { severity, field, code, message };
}
