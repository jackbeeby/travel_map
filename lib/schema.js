// Runs before the first query after every start, so each statement must be safe
// to repeat. To add a column later, append a line such as:
//   ALTER TABLE locations ADD COLUMN IF NOT EXISTS visited boolean NOT NULL DEFAULT false;
export const SCHEMA = `
  CREATE TABLE IF NOT EXISTS locations (
    id              serial PRIMARY KEY,
    name            text NOT NULL,
    lat             double precision NOT NULL,
    lng             double precision NOT NULL,
    category        text NOT NULL DEFAULT 'other',
    notes           text NOT NULL DEFAULT '',
    address         text NOT NULL DEFAULT '',
    source_url      text NOT NULL DEFAULT '',
    google_place_id text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
  );
`
