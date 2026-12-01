export class MemoryRepository {
  constructor(records = []) {
    this.records = structuredClone(records);
    this.acks = [];
    this.auditEvents = [];
    this.rate = new Map();
  }

  async listRecords(query) {
    return this.records
      .filter((record) => record.tenant_id === query.tenantId && record.workspace_id === query.workspaceId)
      .filter((record) => record.updated_at >= query.updatedSince && record.updated_at < query.watermark)
      .filter((record) => query.lifecycleStatus === "all" || record.lifecycle_status === query.lifecycleStatus)
      .filter((record) => !query.actionId || record.action_id === query.actionId)
      .filter((record) => record.lifecycle_status !== "active" || record.validation_status === "ready")
      .filter((record) => !query.afterUpdatedAt || record.updated_at > query.afterUpdatedAt || record.updated_at === query.afterUpdatedAt && record.record_id > query.afterRecordId)
      .sort((a, b) => a.updated_at.localeCompare(b.updated_at) || a.record_id.localeCompare(b.record_id))
      .slice(0, query.limit + 1)
      .map((record) => structuredClone(record));
  }

  async getRecord(tenantId, workspaceId, recordId) {
    const record = this.records.find((item) => item.tenant_id === tenantId && item.workspace_id === workspaceId && item.record_id === recordId);
    return record ? structuredClone(record) : null;
  }

  async createAcknowledgement(input) {
    const byKey = this.acks.find((ack) => ack.client_id === input.clientId && ack.idempotency_key === input.idempotencyKey);
    if (byKey) return { kind: byKey.request_hash === input.requestHash ? "existing" : "idempotency_conflict", acknowledgement: publicAck(byKey) };
    const byVersion = this.acks.find((ack) => ack.client_id === input.clientId && ack.record_id === input.recordId && ack.content_version === input.contentVersion);
    if (byVersion) return { kind: "record_version_conflict", acknowledgement: publicAck(byVersion) };
    const ack = {
      acknowledgement_id: crypto.randomUUID(),
      record_id: input.recordId,
      content_version: input.contentVersion,
      client_id: input.clientId,
      idempotency_key: input.idempotencyKey,
      request_hash: input.requestHash,
      status: input.status,
      external_reference: input.externalReference || null,
      processed_at: input.processedAt,
      message: input.message || null,
      errors: input.errors || [],
      created_at: input.createdAt
    };
    this.acks.push(ack);
    return { kind: "created", acknowledgement: publicAck(ack) };
  }

  async checkRateLimit(clientId, limit) {
    const count = (this.rate.get(clientId) || 0) + 1;
    this.rate.set(clientId, count);
    return { allowed: count <= limit, retryAfter: 30 };
  }

  async audit(event) { this.auditEvents.push(structuredClone(event)); }
}

export function syntheticRecord(overrides = {}) {
  return {
    record_id: "prf_demo_001",
    tenant_id: "agrolucha",
    workspace_id: "flota",
    action_id: "FBOS-DEMO-001",
    line_id: "line-001",
    content_version: 1,
    lifecycle_status: "active",
    validation_status: "ready",
    validation_profile: "review-v1",
    updated_at: "2026-12-01T10:00:00.000Z",
    profit: {
      descrip: "Mantenimiento ficticio",
      rif: "J000000000",
      co_art: "SERVICIOS",
      art_des: "Servicio ficticio",
      co_alma: "",
      total_art: 1,
      coment_reng: "FBOS-DEMO-001 | línea ficticia 1"
    },
    ...overrides
  };
}

function publicAck(ack) {
  return {
    acknowledgement_id: ack.acknowledgement_id,
    record_id: ack.record_id,
    content_version: ack.content_version,
    status: ack.status,
    external_reference: ack.external_reference,
    processed_at: ack.processed_at,
    message: ack.message,
    errors: ack.errors,
    created_at: ack.created_at
  };
}
