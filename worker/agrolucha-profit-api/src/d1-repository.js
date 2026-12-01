export class D1Repository {
  constructor(db, sourceEnvironment = "fixture") {
    if (!db) throw new Error("INTEGRATION_DB binding is required");
    this.db = db;
    this.sourceEnvironment = sourceEnvironment;
  }

  async listRecords(query) {
    const where = ["source_environment=?", "tenant_id=?", "workspace_id=?", "updated_at>=?", "updated_at<?"];
    const bindings = [this.sourceEnvironment, query.tenantId, query.workspaceId, query.updatedSince, query.watermark];
    if (query.lifecycleStatus !== "all") {
      where.push("lifecycle_status=?");
      bindings.push(query.lifecycleStatus);
    }
    if (query.actionId) {
      where.push("action_id=?");
      bindings.push(query.actionId);
    }
    if (query.afterUpdatedAt && query.afterRecordId) {
      where.push("(updated_at>? OR (updated_at=? AND record_id>?))");
      bindings.push(query.afterUpdatedAt, query.afterUpdatedAt, query.afterRecordId);
    }
    where.push("(lifecycle_status<>'active' OR validation_status='ready')");
    const sql = `SELECT * FROM integration_records WHERE ${where.join(" AND ")} ORDER BY updated_at ASC,record_id ASC LIMIT ?`;
    bindings.push(query.limit + 1);
    const result = await this.db.prepare(sql).bind(...bindings).all();
    return (result.results || []).map(mapRecord);
  }

  async getRecord(tenantId, workspaceId, recordId) {
    const row = await this.db.prepare("SELECT * FROM integration_records WHERE source_environment=? AND tenant_id=? AND workspace_id=? AND record_id=?")
      .bind(this.sourceEnvironment, tenantId, workspaceId, recordId).first();
    return row ? mapRecord(row) : null;
  }

  async createAcknowledgement(input) {
    const id = crypto.randomUUID();
    const now = input.createdAt;
    await this.db.prepare(`INSERT OR IGNORE INTO integration_acknowledgements
      (acknowledgement_id,tenant_id,workspace_id,record_id,content_version,client_id,idempotency_key,request_hash,status,external_reference,processed_at,message,errors_json,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
      id, input.tenantId, input.workspaceId, input.recordId, input.contentVersion, input.clientId,
      input.idempotencyKey, input.requestHash, input.status, input.externalReference || null,
      input.processedAt, input.message || null, JSON.stringify(input.errors || []), now
    ).run();
    const byKey = await this.db.prepare("SELECT * FROM integration_acknowledgements WHERE client_id=? AND idempotency_key=?").bind(input.clientId, input.idempotencyKey).first();
    if (!byKey) {
      const byRecord = await this.db.prepare("SELECT * FROM integration_acknowledgements WHERE client_id=? AND record_id=? AND content_version=?").bind(input.clientId, input.recordId, input.contentVersion).first();
      if (byRecord) return { kind: "record_version_conflict", acknowledgement: mapAcknowledgement(byRecord) };
      throw new Error("acknowledgement_write_failed");
    }
    if (byKey.request_hash !== input.requestHash) return { kind: "idempotency_conflict", acknowledgement: mapAcknowledgement(byKey) };
    if (byKey.record_id !== input.recordId || Number(byKey.content_version) !== input.contentVersion) {
      return { kind: "idempotency_conflict", acknowledgement: mapAcknowledgement(byKey) };
    }
    return { kind: byKey.acknowledgement_id === id ? "created" : "existing", acknowledgement: mapAcknowledgement(byKey) };
  }

  async checkRateLimit(clientId, limit, now) {
    const windowStart = new Date(Math.floor(now.getTime() / 60000) * 60000).toISOString();
    await this.db.prepare(`INSERT INTO integration_rate_limits(client_id,window_start,request_count)
      VALUES(?,?,1) ON CONFLICT(client_id,window_start) DO UPDATE SET request_count=request_count+1`).bind(clientId, windowStart).run();
    const row = await this.db.prepare("SELECT request_count FROM integration_rate_limits WHERE client_id=? AND window_start=?").bind(clientId, windowStart).first();
    return { allowed: Number(row?.request_count || 0) <= limit, retryAfter: 60 - now.getUTCSeconds() };
  }

  async audit(event) {
    await this.db.prepare(`INSERT INTO integration_audit_events
      (event_id,request_id,client_id,tenant_id,workspace_id,method,path,response_status,record_count,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(
      crypto.randomUUID(), event.requestId, event.clientId, event.tenantId, event.workspaceId,
      event.method, event.path, event.responseStatus, event.recordCount ?? null, event.createdAt
    ).run();
  }
}

function mapRecord(row) {
  return {
    record_id: row.record_id,
    tenant_id: row.tenant_id,
    workspace_id: row.workspace_id,
    action_id: row.action_id,
    line_id: row.line_id,
    content_version: Number(row.content_version),
    lifecycle_status: row.lifecycle_status,
    validation_status: row.validation_status,
    validation_profile: row.validation_profile,
    updated_at: row.updated_at,
    profit: {
      descrip: row.descrip,
      rif: row.rif,
      co_art: row.co_art,
      art_des: row.art_des,
      co_alma: row.co_alma,
      total_art: Number(row.total_art),
      coment_reng: row.coment_reng
    }
  };
}

function mapAcknowledgement(row) {
  return {
    acknowledgement_id: row.acknowledgement_id,
    record_id: row.record_id,
    content_version: Number(row.content_version),
    status: row.status,
    external_reference: row.external_reference,
    processed_at: row.processed_at,
    message: row.message,
    errors: JSON.parse(row.errors_json || "[]"),
    created_at: row.created_at
  };
}
