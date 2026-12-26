# Travel Map: documentation

How the app works, and how to change it safely. To install and run it, see the
[README](../README.md). For what we want and why we chose things, see the
[plan](PLAN.md).

1. [Overview](#1-overview)
2. [What it can do](#2-what-it-can-do)
3. [Settings](#3-settings)
4. [Files](#4-files)
5. [Database](#5-database)
6. [API](#6-api)
7. [How the main parts work](#7-how-the-main-parts-work)
8. [How to extend it](#8-how-to-extend-it)
9. [Testing](#9-testing)
10. [Known limits](#10-known-limits)

## 1. Overview

One Next.js app holds both the page and the API. Places are stored in Postgres.
The map, search and place details come from Google.

```
browser                                     server                  database
TravelMap (state) -- useLocations --------> /api/locations -------> locations
                  <-- "something changed" -- /api/live
MapView, SearchBox ----> Google Maps and Places
ImportDialog ----------------------------> /api/facilmap --------> facilmap.org
MediaStrip, InboxDialog -----------------> /api/media -----------> ffmpeg, then S3 storage
Instagram -------------------------------> /api/instagram -------> the same queue
```

| Package | Used for |
|---|---|
| `next`, `react`, `react-dom` | pages, API and interface |
| `pg` | talking to Postgres, with plain SQL |
| `@vis.gl/react-google-maps` | loading Google Maps in React |
| `lucide-react` | icons |
| `aws4fetch` | signing requests to the S3 storage |

`ffmpeg` converts photos and videos, and `yt-dlp` downloads reels. Both are in the Docker
image; for `npm run dev`, install them yourself (`brew install ffmpeg yt-dlp`).

There is no TypeScript, CSS framework, database layer (ORM) or animation package.
The font, Figtree, is downloaded while building, so a build needs internet.

## 2. What it can do

- **Map:** one world, that stops at its edges. Crowded pins join into a bubble with
  the icons of its three most common kinds of places, and "+5" for the others. Pointing at
  it shows them all. Clicking a bubble zooms in until it splits.
- **List:** shows exactly the places visible on the map, and can be hidden.
- **Search:** saved places, coordinates, and anything Google knows. `+` saves a
  result at once and opens it for editing.
- **Add:** search, click one of Google's places, right-click the map, or *Drop a pin*.
- **Edit:** saves by itself. Dragging the pin moves the place.
- **Delete:** hold the button for 3 seconds, then let go on it.
- **Filter** by category. **Import** from FacilMap, files or a pasted list.
- **Photos and videos** on every place. The first one is also on its card in the list.
- **Reels:** videos sent to our Instagram account, or added by hand, wait under *Reels*. Open
  one, and every place you add gets that reel. One reel can be on many places. A reel from
  Instagram plays in Instagram's own player until you press *Download*, which saves a copy
  that stays when the reel goes offline.
- **Live:** changes appear on every open device.
- **Phone:** the list and panels become sheets. The site can go on the home screen.
- **Unknown addresses**, such as `/840439`, open the main page. Unknown `/api` and
  `/_next` addresses still answer 404.

There is no login. See [Known limits](#10-known-limits).

## 3. Settings

All settings are in `.env`, which is never committed. `.env.example` lists them.

| Name | Meaning | If left out |
|---|---|---|
| `GOOGLE_MAPS_API_KEY` | Google key. Visible in the browser, so restrict it | the page asks for it instead of showing a map |
| `GOOGLE_MAP_ID` | Google map style | `DEMO_MAP_ID` |
| `DATABASE_URL` | where Postgres is, for `npm run dev` | must be set (Docker sets its own) |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | storage for photos and videos, see [STORAGE.md](STORAGE.md) | no photos and no reels |
| `INSTAGRAM_APP_SECRET`, `INSTAGRAM_VERIFY_TOKEN` | proof that a message comes from Meta, see [INSTAGRAM.md](INSTAGRAM.md) | nothing is accepted from Instagram |
| `WORK_DIR` | folder for files that are being converted | the system's temporary folder (Docker: `/data`) |
| `POSTGRES_PASSWORD` | database password for Docker | `travel` |
| `APP_PORT`, `DB_PORT` | ports on this computer, for Docker | `3000`, `5433` |

`deploy/.env.example` is the version for a server. It adds `BIND_ADDRESS` (who can
reach the app) and `APP_VERSION` (which image to run).

The app reads them when it starts, so a change needs a restart, not a rebuild.

## 4. Files

```
app/
  page.js, layout.js     the page; font, title and theme colour
  [...path]/page.js      sends unknown addresses to the main page
  globals.css            all styling, with colours and motion at the top
  manifest.js            makes it installable on a phone
  api/                   see section 6
instrumentation.js       runs at start: carries on with unfinished conversions
components/
  TravelMap.js           holds the state and connects everything below
  SearchBox.js           search and quick add
  CategoryFilter.js      the row of category buttons
  LocationList.js        the list beside the map
  MapView.js             the Google map: movement, clicks and the pin being edited
  MapMarkers.js          hands the places to pinLayer.js
  pinLayer.js            the canvas on the map with all pins and bubbles
  LocationDetails.js     the panel of one place
  LocationForm.js        the add and edit form
  HoldButton.js          a button you have to hold
  ImportDialog.js        import, step 1: choose a source
  ImportPreview.js       import, step 2: check before saving
  Dialog.js              the window around import, reels and large photos
  MediaStrip.js          the photos of a place in a row; MediaThumb.js is one of them
  MediaViewer.js         photos and videos, large
  DownloadButton.js      saves a copy of a reel from Instagram
  UploadButton.js        chooses and uploads files
  InboxDialog.js         reels that are not on a place yet
  ReelPanel.js           one reel, while you add its places
  CategoryIcon.js        the icon of each category
lib/
  schema.js, db.js       tables; connection, queries and transactions
  locations.js           fields of a place, checks, and SQL for saving
  media.js               photos and videos: adding, linking, and the queue
  convert.js             makes them small and web friendly, with ffmpeg; downloads reels with yt-dlp
  storage.js             S3: saving, deleting, and links that expire
  instagram.js           checks and reads messages from Instagram
  ids.js                 reads the id in an address
  live.js                tells open browsers that something changed
  useLocations.js        all places in the browser, kept up to date
  useAutosave.js         saves edits by themselves, in order
  usePresence.js         keeps things on screen while they animate out
  categories.js          the categories, and guessing one from words
  geo.js                 coordinates, distances and duplicates
  places.js              everything that talks to Google Places
  importPlaces.js        reads files and lists into rows
  aiPrompt.js            the prompt for turning messy notes into places
  camera.js              map maths and smooth flights
  clusters.js            which pins join into a bubble
  blobs.js, drawBlobs.js how pins flow into bubbles; painting them
test/                    npm test
deploy/                  Compose file and settings for a server, see DEPLOY.md
.github/workflows/       tests, and builds the Docker image, after a push to main
```

Files in `lib/` do not know about the interface, apart from the `use…` hooks.
`db.js`, `live.js`, `schema.js`, `media.js`, `convert.js`, `storage.js` and `instagram.js` only
run on the server.

## 5. Database

Three tables, defined in `lib/schema.js`. The places are in `locations`:

| Column | Type | Notes |
|---|---|---|
| `id` | serial | primary key |
| `name` | text, required | at most 200 characters |
| `lat`, `lng` | double precision, required | -90 to 90, and -180 to 180 |
| `category` | text, `'other'` | an `id` from `lib/categories.js` |
| `notes` | text, `''` | at most 20,000 characters |
| `address` | text, `''` | at most 500 |
| `source_url` | text, `''` | empty, or starts with `http://` or `https://`; at most 2,000 |
| `google_place_id` | text, `''` | used to recognise places already saved |
| `created_at`, `updated_at` | timestamptz | set by the database |

Empty text is `''`, never `NULL`. The limits are checked in `cleanLocation()`, not by
the database. Longer text is cut off, and an unknown category becomes `other`.

`media` has one row for each photo or video:

| Column | Notes |
|---|---|
| `id`, `created_at` | set by the database |
| `kind` | `image` or `video`. Only right once `status` is `ready` |
| `status` | `linked` (only on Instagram), `waiting`, `converting`, `ready` or `failed`. `error` has the reason when it failed, or when a `linked` one could not be downloaded |
| `link` | the page of the reel on Instagram, or empty |
| `is_reel` | goes back to the inbox when no place uses it. Others are deleted then |
| `caption` | the text of the reel |
| `file_key`, `thumb_key` | names in the storage |
| `origin` | what still has to be converted: a link, or a file in the work folder |
| `source_id` | Instagram's ID, unique, so that the same reel is saved once |
| `attempts`, `retry_at` | for trying again after a problem |

`location_media` links them: `location_id`, `media_id` and `created_at`, which sets the order.
Deleting a place or a video deletes its links.

The schema runs before the first query after each start, so every statement in it
must be safe to repeat (`IF NOT EXISTS`). There is no separate migration tool.

## 6. API

Everything is JSON. Errors look like `{ "error": "A sentence for the user" }`.

| Request | Does | Answers |
|---|---|---|
| `GET /api/locations` | all places, newest first, each with its `media` | 200, a list |
| `POST /api/locations` | adds one place | 201, the place; 400 if it is not valid |
| `PATCH /api/locations/:id` | changes only the fields you send | 200, the place; 400; 404 |
| `DELETE /api/locations/:id` | deletes a place for good | 200, `{ id }`; 404 |
| `POST /api/locations/batch` | adds `{ locations: [...] }`, all or nothing, at most 5,000 | 201, `{ added }`; 400 |
| `GET /api/media` | reels that are not on a place | 200, a list |
| `POST /api/media?location=ID` | uploads a file (the body is the file itself, at most 1 GB). Without a location it goes to the inbox | 201, `{ id }`; 404, 413, 503 |
| `DELETE /api/media/:id` | deletes it everywhere | 200; 404 |
| `POST /api/media/:id/download` | saves a copy of a `linked` reel, in the background | 202; 404, 503 |
| `GET /api/media/:id/file`, `/thumb` | the file, or its still picture | 302 to the storage; 404 |
| `PUT`, `DELETE /api/media/:id/locations/:id` | puts it on a place, or takes it off | 200; 404 |
| `GET`, `POST /api/instagram` | for Meta only: checks the address, and receives messages | 200; 403, 413, 503 |
| `GET /api/live` | stays open and sends a message after every change | event stream |
| `GET /api/facilmap?link=…` | downloads a FacilMap map | 200, GeoJSON; 400, 404, 502 |

Example:

```bash
curl -X POST localhost:3000/api/locations -H 'Content-Type: application/json' -d '{"name":"Blue Lagoon","lat":63.88,"lng":-22.45,"category":"activity"}'
```

## 7. How the main parts work

**State.** `TravelMap.js` holds what is selected, being edited, filtered and in view.
Other components get values and callbacks from it and keep only small things to
themselves, such as the text in the search box. `form` is the place being added or
edited; it has an `id` only when it exists already.

**Live updates.** Every route that changes data calls `broadcastChange()`. Browsers
listening to `/api/live` then load the list again. They also do so after a lost
connection, and when a phone returns to the page.

**Automatic saving.** Each change goes to `changeForm()`, which passes only the changed
fields to `useAutosave`. That waits for a pause of 0.6 seconds, then sends them.
Closing the form or leaving the page sends them at once. Saves go one at a time. If
the server cannot be reached it tries again every 3 seconds; if the server refuses,
the reason is shown. An empty name or unfinished link is left out until it is right.

**Pins and bubbles.** These are painted on one canvas, because hundreds of moving page
elements were too slow:

1. `clusters.js` decides which pins overlap at this zoom, in half zoom steps.
2. `blobs.js` moves every pin and bubble towards its new place with springs, and opens the
   bubble under the mouse. `TOP_KINDS` in `clusters.js` is how many icons a closed one shows.
3. `drawBlobs.js` paints them, with liquid necks between those that melt together.
4. `pinLayer.js` runs this whenever Google moves the map, or while something flows.

A canvas has no elements to click, so `MapView` asks `pinLayer.find(x, y)` what is
under the pointer. Only the pin being edited is a normal, draggable Google marker.

**Map movement.** Use `flyTo()` from `camera.js`; touching the map stops a flight. The
furthest zoom is worked out from the window size, so that one world fills the map.

**Animation.** The spring curves are `--spring` and `--spring-bouncy` in `globals.css`.
For movement, animate only `transform`, `translate`, `scale`, `rotate` and `opacity`.
Anything else makes the browser lay out the page for every frame. `usePresence` keeps
a closing panel on the page until it has animated out. People who ask their device
for less motion get almost none.

**Categories** live in the code, not the database. `keywords` are used to guess one from
Google's place types, FacilMap icons and imported text.

**Photos and videos.** The table `media` is also the queue. `convertWaiting()` takes one at a
time, so that a small server is not overloaded:

1. An upload is saved in the work folder. For a reel, `yt-dlp` gets the video once
   someone presses *Download*. If that fails, the reel stays `linked` and keeps its player.
2. `convert.js` makes a JPEG of at most 1600 pixels, or an H.264 video of at most 720p and 30
   frames a second, plus a still picture. Where a photo was taken is removed.
3. Both go to the storage. The original is deleted.

A file that cannot be read fails at once. Other problems, such as storage that cannot be
reached, are tried 5 times. After a restart the queue goes on. The bucket is private:
`/api/media/:id/file` sends the browser on to a link that works for an hour.

**Reels.** While a reel is open (`reelId` in `TravelMap`), every way of adding a place also
links the reel. `/api/instagram` checks Meta's signature, queues the reel and answers at
once, as Meta wants a quick reply.

**Import.** `parseImport()` recognises GeoJSON, JSON, CSV, GPX, KML or plain lines, and
turns each into the same kind of row. Rows without a position are looked up on Google.
Nothing is saved before the preview is confirmed. Likely duplicates (same Google
place, or same name within 100 m) start unticked.

## 8. How to extend it

Always finish with `npm test`, `npm run build`, and a look at desktop and phone width.

**Add a category**
1. Add a line in `lib/categories.js`.
2. Add its icon in `components/CategoryIcon.js`.

**Add a field to a place**, "visited" for example
1. `lib/schema.js`: append `ALTER TABLE locations ADD COLUMN IF NOT EXISTS …`, with a
   default, so that existing places get a value.
2. `lib/locations.js`: add it to `FIELDS`, `newLocation()` and `cleanLocation()`. The
   SQL is built from `FIELDS`.
3. Show it in `LocationDetails.js` and `LocationForm.js`. Saving then works by itself.
4. To import it, add its column names to `COLUMNS` in `lib/importPlaces.js`, and pass
   it on in `makeRow()`.

Tests fail when an icon is missing, or when step 1 or 2 is incomplete.

**Add an API route**
1. Create `app/api/<name>/route.js`.
2. Check input on the server, and pass values to SQL as `$1`, never inside the text.
3. Call `broadcastChange()` if it changes data.

**Add another table:** append `CREATE TABLE IF NOT EXISTS …` to `lib/schema.js`, and give
it its own file in `lib/`, like `locations.js`.

**Add an import format:** write a function in `lib/importPlaces.js` that returns
`{ rows, skipped }` with rows from `makeRow()`, and choose it in `parseImport()`.

## 9. Testing

`npm test` uses Node's own test runner, and needs no database or browser. It covers
coordinates, importing, checking places, messages from Instagram, grouping pins, their movement, and flights.

GitHub runs the tests before it builds an image, so a failing test stops a release.

Not covered by automatic tests: the interface, the API routes with a real database, and
Google. Check those by hand, with a temporary place, as the database holds real ones.

## 10. Known limits

- **No login.** Anyone who can open the site can change or delete everything. Protect
  it before putting it on the internet.
- **One copy of the app at a time.** Live updates are kept in memory. Several copies
  would need Postgres `LISTEN/NOTIFY`.
- **No undo.** Edits and deletes are final. The README explains how to make a backup.
- **Same field, two devices:** the last change wins. Different fields are both kept.
- **Photos are not in the database backup.** They are only in the storage.
- **HDR videos** from new iPhones may look pale after converting.
- **All places are loaded at once.** Fine for thousands; far more would need loading by
  area.
- **Canvas pins cannot be reached by keyboard or screen reader.** The list can.
- **Google** may charge above its free allowance, and limits how long some of its place
  details may be stored.
- **Not tried yet:** a real iPhone, and pasting a FacilMap link (the same map did
  import from its file).
