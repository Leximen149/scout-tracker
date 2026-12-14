CREATE TABLE IF NOT EXISTS ranks (
    id SERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO ranks (name, sort_order)
VALUES ('Scout', 1)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS scouts (
    id SERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    college_id TEXT UNIQUE NOT NULL,
    college_email TEXT UNIQUE NOT NULL,
    phone_number TEXT NOT NULL,
    national_id TEXT UNIQUE NOT NULL,
    rank_id INTEGER NOT NULL REFERENCES ranks(id) ON DELETE RESTRICT,
    whatsapp_status TEXT NOT NULL DEFAULT 'not_invited',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scouts_rank_id ON scouts (rank_id);
CREATE INDEX IF NOT EXISTS idx_scouts_created_at ON scouts (created_at DESC);

CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
