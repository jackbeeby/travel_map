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

  -- Photos and videos. The files are in S3 storage, under file_key and thumb_key.
  -- origin is what still has to be converted: a link, or a file in the work folder.
  CREATE TABLE IF NOT EXISTS media (
    id          serial PRIMARY KEY,
    kind        text NOT NULL DEFAULT 'video',
    status      text NOT NULL DEFAULT 'waiting',
    is_reel     boolean NOT NULL DEFAULT false,
    caption     text NOT NULL DEFAULT '',
    error       text NOT NULL DEFAULT '',
    file_key    text NOT NULL DEFAULT '',
    thumb_key   text NOT NULL DEFAULT '',
    origin      text NOT NULL DEFAULT '',
    source_id   text UNIQUE,
    attempts    integer NOT NULL DEFAULT 0,
    retry_at    timestamptz NOT NULL DEFAULT now(),
    created_at  timestamptz NOT NULL DEFAULT now()
  );

  -- The page of a reel on Instagram. Until there is a copy (status 'linked'), it is shown
  -- in Instagram's own player.
  ALTER TABLE media ADD COLUMN IF NOT EXISTS link text NOT NULL DEFAULT '';
  -- Reels that arrived before there was a player.
  UPDATE media
  SET status = 'linked', error = '', origin = '',
      link = substring(origin from '^https://www[.]instagram[.]com/(?:reel|p|tv)/[A-Za-z0-9_-]+') || '/'
  WHERE status = 'failed' AND origin ~ '^https://www[.]instagram[.]com/(reel|p|tv)/[A-Za-z0-9_-]+';

  -- One video can show several places, and a place can have several videos.
  CREATE TABLE IF NOT EXISTS location_media (
    location_id integer NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
    media_id    integer NOT NULL REFERENCES media (id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (location_id, media_id)
  );
  CREATE INDEX IF NOT EXISTS location_media_by_media ON location_media (media_id);

  -- People with an account. They sign in with a code by email, or a passkey.
  CREATE TABLE IF NOT EXISTS users (
    id         serial PRIMARY KEY,
    email      text NOT NULL UNIQUE,
    name       text NOT NULL DEFAULT '',
    initials   text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  );

  -- slug is the address of the map, as in /mypublicmap. Anyone who knows it can look.
  CREATE TABLE IF NOT EXISTS maps (
    id         serial PRIMARY KEY,
    slug       text NOT NULL,
    name       text NOT NULL,
    is_public  boolean NOT NULL DEFAULT false,
    owner_id   integer REFERENCES users (id),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS maps_by_slug ON maps (lower(slug));
  ALTER TABLE users ADD COLUMN IF NOT EXISTS main_map_id integer REFERENCES maps (id) ON DELETE SET NULL;

  -- By email, so that someone can be invited before they have an account.
  CREATE TABLE IF NOT EXISTS map_members (
    map_id     integer NOT NULL REFERENCES maps (id) ON DELETE CASCADE,
    email      text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (map_id, email)
  );

  -- Of everything that gives access, only a hash is kept.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE TABLE IF NOT EXISTS login_codes (
    email        text PRIMARY KEY,
    code_hash    text NOT NULL,
    attempts     integer NOT NULL DEFAULT 0,
    expires_at   timestamptz NOT NULL,
    sent_at      timestamptz NOT NULL DEFAULT now(),
    sent_count   integer NOT NULL DEFAULT 1,
    counted_from timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS passkeys (
    id         text PRIMARY KEY,
    user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    public_key bytea NOT NULL,
    counter    bigint NOT NULL DEFAULT 0,
    transports text[] NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS passkey_challenges (
    token_hash text PRIMARY KEY,
    challenge  text NOT NULL,
    expires_at timestamptz NOT NULL
  );

  -- Browsers that added something without an account, told apart by a cookie.
  CREATE TABLE IF NOT EXISTS visitors (
    id         serial PRIMARY KEY,
    token_hash text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
  );

  -- Every place, photo and reel is on one map. Rows without one, from before there were
  -- maps, get the first map in lib/firstMap.js. Without an added_by, nobody knows.
  ALTER TABLE locations ADD COLUMN IF NOT EXISTS map_id integer REFERENCES maps (id) ON DELETE CASCADE;
  ALTER TABLE locations ADD COLUMN IF NOT EXISTS added_by_user integer REFERENCES users (id) ON DELETE SET NULL;
  ALTER TABLE locations ADD COLUMN IF NOT EXISTS added_by_visitor integer REFERENCES visitors (id) ON DELETE SET NULL;
  ALTER TABLE media ADD COLUMN IF NOT EXISTS map_id integer REFERENCES maps (id) ON DELETE CASCADE;
  CREATE INDEX IF NOT EXISTS locations_by_map ON locations (map_id);
  CREATE INDEX IF NOT EXISTS media_by_map ON media (map_id);

  -- The category Sight became Photography.
  UPDATE locations SET category = 'photography' WHERE category = 'sight';
`
