// The tables for planning: trips, notes and hearts. They only point at the places in
// `locations`, and never change them. Runs right after lib/schema.js, at every start, so
// each statement must be safe to repeat.
export const TRIP_SCHEMA = `
  -- A trip has a number of days, counted from 0. With a start_date, each has a real date.
  -- day_one is the day that is called Day 1, for when the first days are only travelling.
  CREATE TABLE IF NOT EXISTS trips (
    id         serial PRIMARY KEY,
    map_id     integer NOT NULL REFERENCES maps (id) ON DELETE CASCADE,
    name       text NOT NULL,
    start_date date,
    days       integer NOT NULL DEFAULT 7,
    day_one    integer NOT NULL DEFAULT 0,
    time_zone  text NOT NULL DEFAULT 'UTC',
    home_zone  text NOT NULL DEFAULT 'UTC',
    created_by integer REFERENCES users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS trips_by_map ON trips (map_id);

  -- One thing on a trip: a place on the map, or a note. Without a day it is an idea that
  -- still has to find its place. The title is kept for when the place is deleted.
  CREATE TABLE IF NOT EXISTS trip_items (
    id          serial PRIMARY KEY,
    trip_id     integer NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    location_id integer REFERENCES locations (id) ON DELETE SET NULL,
    kind        text NOT NULL,
    title       text NOT NULL,
    day         integer,
    position    integer NOT NULL DEFAULT 0,
    notes       text NOT NULL DEFAULT '',
    link        text NOT NULL DEFAULT '',
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS trip_items_by_trip ON trip_items (trip_id);
  CREATE INDEX IF NOT EXISTS trip_items_by_location ON trip_items (location_id);

  -- Hearts: who likes which place.
  CREATE TABLE IF NOT EXISTS favourites (
    location_id integer NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
    user_id     integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (location_id, user_id)
  );

  -- The photos of a note. They are in \`media\` like all others, but only members see them.
  CREATE TABLE IF NOT EXISTS trip_item_media (
    item_id    integer NOT NULL REFERENCES trip_items (id) ON DELETE CASCADE,
    media_id   integer PRIMARY KEY REFERENCES media (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS trip_item_media_by_item ON trip_item_media (item_id);
`
