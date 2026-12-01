import { PROFIT_FIELDS } from "./domain.js";

export function serializeCsv(records) {
  const lines = [PROFIT_FIELDS.join(",")];
  for (const record of records) {
    if (!record.profit) continue;
    lines.push(PROFIT_FIELDS.map((field) => csv(record.profit[field])).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function serializeXml(records) {
  const rows = records.filter((record) => record.profit).map((record) => {
    const fields = PROFIT_FIELDS.map((field) => `    <${field}>${escapeXml(record.profit[field])}</${field}>`).join("\n");
    return `  <requisicion>\n${fields}\n  </requisicion>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<requisiciones>\n${rows}${rows ? "\n" : ""}</requisiciones>\n`;
}

function csv(value) {
  const string = String(value ?? "");
  return /[",\r\n]/u.test(string) ? `"${string.replaceAll('"', '""')}"` : string;
}

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
