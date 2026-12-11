CREATE TABLE slot_templates (
                                id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                court_id    UUID        NOT NULL REFERENCES courts (id) ON DELETE CASCADE,
                                day_of_week SMALLINT    NOT NULL,
                                start_time  TIME        NOT NULL,
                                end_time    TIME        NOT NULL,
                                price_paise BIGINT      NOT NULL,
                                active      BOOLEAN     NOT NULL DEFAULT TRUE,
                                created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
                                CONSTRAINT ck_slot_templates_day CHECK (day_of_week BETWEEN 1 AND 7),
                                CONSTRAINT ck_slot_templates_time CHECK (end_time > start_time),
                                CONSTRAINT ck_slot_templates_price CHECK (price_paise > 0),
                                CONSTRAINT uq_slot_templates_court_day_start UNIQUE (court_id, day_of_week, start_time)
);

CREATE INDEX idx_slot_templates_court_day ON slot_templates (court_id, day_of_week) WHERE active = TRUE;
