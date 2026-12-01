ALTER TABLE integration_records ADD COLUMN source_environment TEXT NOT NULL DEFAULT 'fixture';
ALTER TABLE integration_records ADD COLUMN source_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE integration_records ADD COLUMN content_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_integration_records_source
  ON integration_records(source_environment, tenant_id, workspace_id, updated_at, record_id);

CREATE TABLE IF NOT EXISTS integration_projection_reviews (
  source_environment TEXT NOT NULL,
  action_id TEXT NOT NULL,
  source_state TEXT NOT NULL,
  source_updated_at TEXT NOT NULL,
  source_revision INTEGER NOT NULL DEFAULT 0,
  classification TEXT NOT NULL CHECK(classification IN ('eligible','manual_review','excluded','source_error')),
  reasons_json TEXT NOT NULL DEFAULT '[]',
  evaluated_at TEXT NOT NULL,
  PRIMARY KEY(source_environment, action_id)
);

CREATE TABLE IF NOT EXISTS integration_projection_runs (
  run_id TEXT PRIMARY KEY,
  source_environment TEXT NOT NULL,
  source_watermark TEXT,
  evaluated_count INTEGER NOT NULL DEFAULT 0,
  eligible_action_count INTEGER NOT NULL DEFAULT 0,
  excluded_action_count INTEGER NOT NULL DEFAULT 0,
  projected_record_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('running','completed','failed')),
  error_code TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS integration_projection_checkpoints (
  source_environment TEXT PRIMARY KEY,
  source_watermark TEXT,
  last_completed_at TEXT NOT NULL,
  last_run_id TEXT NOT NULL
);
