CREATE TABLE users (
                       id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                       name          VARCHAR(100) NOT NULL,
                       email         VARCHAR(150) NOT NULL,
                       phone         VARCHAR(20),
                       password_hash VARCHAR(100) NOT NULL,
                       role          VARCHAR(20)  NOT NULL,
                       status        VARCHAR(20)  NOT NULL,
                       created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
                       updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
                       CONSTRAINT uq_users_email UNIQUE (email),
                       CONSTRAINT ck_users_role CHECK (role IN ('CUSTOMER', 'OWNER', 'ADMIN')),
                       CONSTRAINT ck_users_status CHECK (status IN ('PENDING', 'ACTIVE', 'BLOCKED', 'REJECTED'))
);

CREATE INDEX idx_users_role_status ON users (role, status);