CREATE TABLE audit_log (
                           id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                           admin_id    UUID         NOT NULL REFERENCES users (id),
                           action      VARCHAR(50)  NOT NULL,
                           target_type VARCHAR(30)  NOT NULL,
                           target_id   UUID         NOT NULL,
                           details     TEXT,
                           created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_created ON audit_log (created_at DESC);