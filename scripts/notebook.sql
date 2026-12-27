-- Keep margin_study readable as the v1 rollback source.
CREATE TABLE IF NOT EXISTS margin_notebooks (
 owner text PRIMARY KEY REFERENCES margin_owners(id) ON DELETE CASCADE,
 revision integer NOT NULL,
 state jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS margin_entries (
 owner text REFERENCES margin_notebooks(owner) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('lesson','attempt')),
 position integer NOT NULL,
 value jsonb NOT NULL,
 PRIMARY KEY (owner,kind,position)
);
CREATE TABLE IF NOT EXISTS margin_uploads (
 owner text REFERENCES margin_owners(id) ON DELETE CASCADE,
 batch uuid NOT NULL,
 part integer NOT NULL,
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (owner,batch,part)
);
CREATE TABLE IF NOT EXISTS margin_profiles (
 owner text PRIMARY KEY REFERENCES margin_owners(id) ON DELETE CASCADE,
 display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80),
 ready boolean NOT NULL DEFAULT false
);
