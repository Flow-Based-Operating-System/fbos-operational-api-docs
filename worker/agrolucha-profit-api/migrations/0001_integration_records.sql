PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS integration_records (
  record_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  action_id TEXT NOT NULL,
  line_id TEXT NOT NULL,
  content_version INTEGER NOT NULL CHECK(content_version >= 1),
  lifecycle_status TEXT NOT NULL CHECK(lifecycle_status IN ('active','withdrawn','invalidated')),
  validation_status TEXT NOT NULL CHECK(validation_status IN ('ready','invalid')),
  validation_profile TEXT NOT NULL DEFAULT 'review-v1',
  descrip TEXT NOT NULL,
  rif TEXT NOT NULL,
  co_art TEXT NOT NULL CHECK(co_art IN ('SERVICIOS','SUMINISTROS')),
  art_des TEXT NOT NULL,
  co_alma TEXT NOT NULL DEFAULT '',
  total_art REAL NOT NULL CHECK(total_art > 0),
  coment_reng TEXT NOT NULL,
  source_updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK(co_art <> 'SERVICIOS' OR total_art = 1),
  CHECK(lifecycle_status <> 'active' OR (
    length(trim(descrip)) > 0 AND
    length(trim(rif)) > 0 AND
    length(trim(art_des)) > 0 AND
    length(trim(coment_reng)) > 0
  )),
  UNIQUE(tenant_id, workspace_id, action_id, line_id)
);

CREATE INDEX IF NOT EXISTS idx_integration_records_incremental
  ON integration_records(tenant_id, workspace_id, updated_at, record_id);
CREATE INDEX IF NOT EXISTS idx_integration_records_action
  ON integration_records(tenant_id, workspace_id, action_id);
CREATE INDEX IF NOT EXISTS idx_integration_records_lifecycle
  ON integration_records(tenant_id, workspace_id, lifecycle_status, validation_status, updated_at);

CREATE TABLE IF NOT EXISTS integration_acknowledgements (
  acknowledgement_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  content_version INTEGER NOT NULL CHECK(content_version >= 1),
  client_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('accepted','rejected')),
  external_reference TEXT,
  processed_at TEXT NOT NULL,
  message TEXT,
  errors_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  FOREIGN KEY(record_id) REFERENCES integration_records(record_id),
  UNIQUE(client_id, idempotency_key),
  UNIQUE(client_id, record_id, content_version)
);

CREATE INDEX IF NOT EXISTS idx_integration_ack_record
  ON integration_acknowledgements(tenant_id, workspace_id, record_id, content_version);

CREATE TABLE IF NOT EXISTS integration_audit_events (
  event_id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  response_status INTEGER NOT NULL,
  record_count INTEGER,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_integration_audit_created
  ON integration_audit_events(tenant_id, workspace_id, created_at);

CREATE TABLE IF NOT EXISTS integration_rate_limits (
  client_id TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(client_id, window_start)
);
