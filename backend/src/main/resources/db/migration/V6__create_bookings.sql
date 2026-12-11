CREATE TABLE bookings (
                          id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          booking_ref     VARCHAR(20)  NOT NULL,
                          user_id         UUID         NOT NULL REFERENCES users (id),
                          court_id        UUID         NOT NULL REFERENCES courts (id),
                          slot_date       DATE         NOT NULL,
                          start_time      TIME         NOT NULL,
                          end_time        TIME         NOT NULL,
                          amount_paise    BIGINT       NOT NULL,
                          status          VARCHAR(20)  NOT NULL,
                          hold_expires_at TIMESTAMPTZ,
                          idempotency_key VARCHAR(100) NOT NULL,
                          version         BIGINT       NOT NULL DEFAULT 0,
                          created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
                          updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
                          CONSTRAINT uq_bookings_ref UNIQUE (booking_ref),
                          CONSTRAINT ck_bookings_status CHECK (status IN (
                              'HELD', 'PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'REFUNDED'
                          )),
                          CONSTRAINT ck_bookings_amount CHECK (amount_paise > 0)
);

CREATE UNIQUE INDEX uq_bookings_active_slot
    ON bookings (court_id, slot_date, start_time)
    WHERE status IN ('HELD', 'PENDING_PAYMENT', 'CONFIRMED');

CREATE UNIQUE INDEX uq_bookings_user_idempotency
    ON bookings (user_id, idempotency_key);

CREATE INDEX idx_bookings_user_created
    ON bookings (user_id, created_at DESC);

CREATE INDEX idx_bookings_court_date
    ON bookings (court_id, slot_date);

CREATE INDEX idx_bookings_status_expiry
    ON bookings (status, hold_expires_at);
