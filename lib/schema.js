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
`
