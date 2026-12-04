CREATE TABLE courts (
                        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        owner_id    UUID         NOT NULL REFERENCES users (id),
                        name        VARCHAR(150) NOT NULL,
                        sport       VARCHAR(50)  NOT NULL,
                        city        VARCHAR(100) NOT NULL,
                        address     VARCHAR(300),
                        description TEXT,
                        image_url   VARCHAR(500),
                        active      BOOLEAN      NOT NULL DEFAULT TRUE,
                        created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
                        updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_courts_owner ON courts (owner_id);
CREATE INDEX idx_courts_city_sport ON courts (city, sport) WHERE active = TRUE;