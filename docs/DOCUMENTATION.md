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

One Next.js app holds both the pages and the API. People have accounts, and a map with
places and trips, stored in Postgres. Who can do what is in [ACCOUNTS.md](ACCOUNTS.md).
The map, search and place details come from Google.

```
browser                                     server                  database
SignIn, AccountSettings, MapSettings ----> /api/auth, /account --> users, maps
TravelMap (state) -- useLocations --------> …/locations ----------> locations
                  <-- "something changed" -- …/live
TripPlanner, FilterBox -- usePlanActions -> …/plan, …/trips -----> trips, trip_items, trip_item_media, favourites
MapView, SearchBox ----> Google Maps and Places
ImportDialog ----------------------------> /api/facilmap --------> facilmap.org
MediaStrip, InboxDialog -----------------> …/media ---------------> ffmpeg, then S3 storage
Instagram -------------------------------> /api/instagram -------> the first map
```

`…` is `/api/maps/<address of the map>`.

| Package | Used for |
|---|---|
| `next`, `react`, `react-dom` | pages, API and interface |
| `pg` | talking to Postgres, with plain SQL |
| `@vis.gl/react-google-maps` | loading Google Maps in React |
| `lucide-react` | icons |
| `aws4fetch` | signing requests to the S3 storage |
| `@simplewebauthn/server`, `/browser` | passkeys |
| `nodemailer` | sending codes by email |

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
- **Delete:** click, then click again on "Are you sure?" in the same spot.
- **Filter** by category. Members also have *Filters*: favourites by person, who added it, and fading out what is planned or visited. **Import** from FacilMap, files or a pasted list.
- **Photos and videos** on every place. Choose them, or drop them on the open place. The first one is also on its card in the list.
- **Reels:** videos sent to our Instagram account, or added by hand, wait under *Reels*. Open
  one, and every place you add gets that reel. One reel can be on many places. A reel from
  Instagram plays in Instagram's own player until you press *Download*, which saves a copy
  that stays when the reel goes offline.
- **Live:** changes appear on every open device.
- **Phone:** the list and panels become sheets. The site can go on the home screen.
- **Trips**, for members of a map. *Trips* opens a planner beside the map, or over it on a phone.
  A trip is a timeline of days, with or without dates. The + of a day searches the places on the
  map, or makes a note: a title, description, link and photos. Places can also be dragged from
  the list, or added with *Add to trip* at the bottom of a place.
  Drag things to another day by the card, or by its handle with a finger. *Ideas* holds what has
  no day yet.
- **Planned and visited:** a place is planned once it is on a trip, and visited once that day has
  passed. You only see it with *Planning status* in the filters, which makes those places pale.
- **Hearts:** red is yours, grey is only someone else's. Opening the place shows who.
- **View on map** shows only the places of a trip or a day, until you press the cross.
- **Accounts:** sign in with a passkey or a code by email. Everyone has one map, at `/`: their
  own, or a shared one they are a member of. Each has an address that can be changed.
- **Initials** of who added a place are at the top of its panel. Pointing at them shows the name.
- **Settings** hold all the rest: sharing, members, importing, and deleting many places of a
  visitor at once.
- **Unknown addresses**, such as `/840439`, open the main page. Unknown `/api` and
  `/_next` addresses still answer 404.

## 3. Settings

All settings are in `.env`, which is never committed. `.env.example` lists them.

| Name | Meaning | If left out |
|---|---|---|
| `GOOGLE_MAPS_API_KEY` | Google key. Visible in the browser, so restrict it | the page asks for it instead of showing a map |
| `GOOGLE_MAP_ID` | Google map style | `DEMO_MAP_ID` |
| `DATABASE_URL` | where Postgres is, for `npm run dev` | must be set (Docker sets its own) |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | storage for photos and videos, see [STORAGE.md](STORAGE.md) | no photos and no reels |
| `INSTAGRAM_APP_SECRET`, `INSTAGRAM_VERIFY_TOKEN` | proof that a message comes from Meta, see [INSTAGRAM.md](INSTAGRAM.md) | nothing is accepted from Instagram |
| `APP_URL` | where the app is reached, for passkeys, links and safe cookies | `http://localhost:3000` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | mail server for sign-in codes | no codes; `npm run dev` prints them in its own window |
| `FIRST_MAP_ADDRESS`, `FIRST_MAP_OWNER` | address and owner of the map from before accounts, see [ACCOUNTS.md](ACCOUNTS.md) | a made up address, shown in the log; no owner |
| `WORK_DIR` | folder for files that are being converted | the system's temporary folder (Docker: `/data`) |
| `POSTGRES_PASSWORD` | database password for Docker | `travel` |
| `APP_PORT`, `DB_PORT` | ports on this computer, for Docker | `3000`, `5433` |

`deploy/.env.example` is the version for a server. It adds `BIND_ADDRESS` (who can
reach the app) and `APP_VERSION` (which image to run).

The app reads them when it starts, so a change needs a restart, not a rebuild.

## 4. Files

```
app/
  page.js, layout.js     your map, choosing one, or signing in; font, title and theme colour
  [slug]/                a map by its address, and its settings
  settings/, signin/     your account; signing in
  [...path]/page.js      sends unknown addresses to the main page
  globals.css            all styling, with colours and motion at the top
  manifest.js            makes it installable on a phone
  api/                   see section 6
instrumentation.js       runs at start: carries on with unfinished conversions
components/
  MapPage.js             opens a map for whoever asks
  SignIn.js              signing in, and making an account
  ChooseMap.js, NewMap.js  the first time: join a shared map, or start your own
  AccountSettings.js     your map, name and passkeys
  MapSettings.js         sharing, name, address and members of a map
  Contributors.js        who added what, and deleting many at once
  Initials.js            the round icon of who added something
  TaskMessage.js         how something from useTask ended
  TravelMap.js           holds the state and connects everything below
  SearchBox.js           search and quick add
  CategoryFilter.js      the row of category buttons
  FilterBox.js           the other filters, before that row
  LocationList.js        the list beside the map
  MapView.js             the Google map: movement, clicks and the pin being edited
  MapMarkers.js          hands the places to pinLayer.js
  pinLayer.js            the canvas on the map with all pins and bubbles
  LocationDetails.js     the panel of one place
  LocationForm.js        the add and edit form
  HeartButton.js, TripPicker.js  in that panel: your heart, and *Add to trip*
  ConfirmButton.js       a button that asks "Are you sure?" first
  TripPlanner.js         the window with trips: the list, one trip, and its forms
  TripDay.js             one day of the timeline, with what is on it
  AddToDay.js            under the + of a day: search the map, or make a note
  TripForm.js, NoteForm.js  the settings of a trip; a note on it
  ImportDialog.js        import, step 1: choose a source
  ImportPreview.js       import, step 2: check before saving
  Dialog.js              the window around import, reels and large photos
  MediaStrip.js          the photos of a place in a row; MediaThumb.js is one of them
  MediaViewer.js         photos and videos, large
  DownloadButton.js      saves a copy of a reel from Instagram
  UploadButton.js        uploads files that are chosen, or dropped on its panel or window
  InboxDialog.js         reels that are not on a place yet
  ReelPanel.js           one reel, while you add its places
  CategoryIcon.js        the icon of each category
lib/
  schema.js, db.js       tables; connection, queries and transactions
  tripSchema.js          the tables for trips and hearts
  api.js                 what all API routes share: who asks, and whether they may
  session.js             cookies of signed in people and visitors
  signIn.js, passkeys.js codes by email; passkeys
  email.js, appUrl.js    sending email; the address of the app
  people.js              names and initials
  maps.js, address.js    maps, members and rights; which addresses are allowed
  firstMap.js            the map from before there were accounts
  mapPlaces.js           everything one can do with the places on a map
  trips.js               everything one can do with trips, notes and hearts
  tripRules.js           days, names, checks, and what is on a day. Also in the browser
  placeStatus.js         works out what is planned or visited
  timeZones.js           dates, and moments in a time zone
  filters.js             which places the filters show
  secrets.js, refused.js random texts and hashes; errors for the person who asked
  locations.js           fields of a place, checks, and SQL for saving
  media.js               photos and videos: adding, linking, and the queue
  convert.js             makes them small and web friendly, with ffmpeg; downloads reels with yt-dlp
  storage.js             S3: saving, deleting, and links that expire
  instagram.js           checks and reads messages from Instagram
  ids.js                 reads the id in an address
  live.js                tells open browsers that something changed
  callApi.js, mapApi.js  asking our server something; the address of the current map there
  useTask.js             a button that is busy, done or failed
  usePasskey.js          passkeys in the browser
  useLocations.js        all places in the browser, kept up to date
  usePlan.js             changing trips and hearts; places with their status
  useDrag.js             dragging things to a day, with a mouse or a finger
  formatDay.js           writes a date, such as Fri 12 Mar
  useAutosave.js         saves edits by themselves, in order
  uploads.js             which dropped files are allowed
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
Only `callApi`, `mapApi`, `address`, `locations`, `categories`, `geo`, `places`,
`importPlaces`, `aiPrompt`, `tripRules`, `placeStatus`, `timeZones`, `filters`, `formatDay`, the `use…` hooks and those for the map run in the browser; the
others only on the server.

## 5. Database

All tables are defined in `lib/schema.js`. The places are in `locations`:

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
| `map_id` | integer | the map it is on |
| `added_by_user`, `added_by_visitor` | integer | who added it. Both empty: from before there were accounts |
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
| `map_id` | the map it is on |

`location_media` links them: `location_id`, `media_id` and `created_at`, which sets the order.
Deleting a place or a video deletes its links.

For accounts and maps:

| Table | Holds |
|---|---|
| `users` | `email`, `name`, `initials`, and `main_map_id`, the map at `/`. Empty: still has to choose |
| `maps` | `slug` (the address), `name`, `is_public`, `owner_id` |
| `map_members` | `map_id` and `email`, so that one can be added before having an account |
| `sessions` | who is signed in, for 180 days |
| `login_codes`, `passkey_challenges` | signing in that is under way |
| `passkeys` | the public half of each passkey |
| `visitors` | browsers without an account that added something |

For trips, in `lib/tripSchema.js`. Nothing in the other tables refers to these, so they can be
changed or removed without touching a place:

| Table | Holds |
|---|---|
| `trips` | `map_id`, `name`, `start_date` (or empty), `days` (how many), `day_one` (which day counts as Day 1), `time_zone` (decides when a day is over; for now that of the device), `home_zone` (not used yet) |
| `trip_items` | `trip_id`, `kind` (`place` or `note`), `title`, `location_id`, `day` (from 0; empty is an idea), `position` on that day, `notes` (the description), `link` |
| `trip_item_media` | which photos in `media` are on which note |
| `favourites` | one row per heart: `location_id` and `user_id` |

Deleting a place keeps what is on a trip, under its name, without the link to the map.

The schema runs before the first query after each start, so every statement in it
must be safe to repeat (`IF NOT EXISTS`). There is no separate migration tool.

## 6. API

Requests about a map start with `/api/maps/:address`, written as `…` here. Looking needs only
the address; changing needs a public map or a member (*edit*), else 401 or 403. Everything is JSON. Errors look like `{ "error": "A sentence for the user" }`.

| Request | Does | Answers |
|---|---|---|
| `GET …/locations` | all places, newest first, each with its `media` and `added_by` | 200, a list |
| `POST …/locations` | adds one place | 201, the place; 400 if it is not valid |
| `PATCH …/locations/:id` | changes only the fields you send | 200, the place; 400; 404 |
| `DELETE …/locations/:id` | deletes a place for good | 200, `{ id }`; 404 |
| `DELETE …/locations` | deletes `{ ids: [...] }`, for members | 200, `{ deleted }`; 400 |
| `POST …/locations/batch` | adds `{ locations: [...] }`, all or nothing, at most 5,000 | 201, `{ added }`; 400 |
| `GET …/media` | reels that are not on a place | 200, a list |
| `POST …/media?location=ID` | uploads a file (the body is the file itself, at most 1 GB). Without a location it goes to the inbox | 201, `{ id }`; 404, 413, 503 |
| `DELETE …/media/:id` | deletes it everywhere | 200; 404 |
| `POST …/media/:id/download` | saves a copy of a `linked` reel, in the background | 202; 404, 503 |
| `GET …/media/:id/file`, `/thumb` | the file, or its still picture | 302 to the storage; 404 |
| `PUT`, `DELETE …/media/:id/locations/:id` | puts it on a place, or takes it off | 200; 404 |
| `GET`, `POST /api/instagram` | for Meta only: checks the address, and receives messages | 200; 403, 413, 503 |
| `GET …/plan` | for members (as are the next ones): trips with their items, hearts and people | 200 |
| `POST …/trips` | adds a trip: `name`, `days` or `end_date`, `start_date`, `day_one`, `time_zone`, `home_zone` | 201; 400 |
| `PATCH`, `DELETE …/trips/:id` | changes the fields you send; deletes it with all that is on it, but no places | 200; 400; 404 |
| `POST …/trips/:id/items` | adds something. `index` is its place on the `day` | 201; 400; 404 |
| `PATCH`, `DELETE …/trips/:id/items/:id` | changes or moves it (`day`, `index`); takes it off | 200; 400; 404 |
| `POST …/trips/:id/items/:id/media` | adds a photo to a note (the body is the file itself) | 201, `{ id }`; 404, 413, 503 |
| `DELETE …/trips/:id/items/:id/media/:id` | deletes it | 200; 404 |
| `PUT`, `DELETE …/locations/:id/favourite` | your own heart | 200; 404 |
| `GET …/live` | stays open and sends a message after every change on the map | event stream |
| `PATCH …` | changes `name`, `slug` or `is_public`, for the owner | 200; 400; 409 if the address is taken |
| `POST`, `DELETE …/members` | adds or removes `{ email }`, for the owner | 201 or 200, the members |
| `POST /api/maps` | makes your own private map: `{ name }` | 201, `{ slug, name }`; 400 if you have one |
| `PATCH /api/account` | `{ name, initials }`, or `{ main_map }` with the address of a map that is yours or that you are a member of | 200; 400; 403; 404 |
| `POST /api/auth/email`, `/check` | sends a code to `{ email }`; signs in with `{ email, code }` | 200; 400, 429, 502, 503 |
| `POST /api/auth/passkey/options`, `/api/auth/passkey` | signs in with a passkey | 200; 400 |
| `POST /api/account/passkeys/options`, `/api/account/passkeys` | adds a passkey. `DELETE …/:id` removes one | 200, 201; 400 |
| `DELETE /api/auth/session` | signs out | 200 |
| `GET /api/facilmap?link=…` | downloads a FacilMap map | 200, GeoJSON; 400, 404, 502 |

Example:

```bash
curl -X POST localhost:3000/api/maps/mypublicmap/locations -H 'Content-Type: application/json' -d '{"name":"Blue Lagoon","lat":63.88,"lng":-22.45,"category":"activity"}'
```

## 7. How the main parts work

**State.** `TravelMap.js` holds what is selected, being edited, filtered and in view.
Other components get values and callbacks from it and keep only small things to
themselves, such as the text in the search box. `form` is the place being added or
edited; it has an `id` only when it exists already.

**Who may do what.** Every route about a map goes through `mapApi(need, work)` in `lib/api.js`,
which finds the map, the person and their role before anything else. All SQL about places,
photos and reels also has the `map_id` in it, so an id from another map finds nothing.

**Live updates.** Everything that changes a map calls `broadcastChange(mapId)`. Browsers
listening to that map then load the list again. They also do so after a lost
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
`…/media/:id/file` sends the browser on to a link that works for an hour.

**Reels.** While a reel is open (`reelId` in `TravelMap`), every way of adding a place also
links the reel. `/api/instagram` checks Meta's signature, queues the reel and answers at
once, as Meta wants a quick reply. There is one Instagram account, so its reels go to the
first map.

**Trips.** A day is a number from 0, and the trip knows the date of the first one. So moving a trip
is one change, and dates are optional. `useLocations` loads the plan with the
places, for members only, and `usePlannedPlaces` adds `status`, `heart` and `likedBy` to each
place. `getStatuses()` looks at the clock every minute, so nothing on the server has to run for
a place to become visited. The fade filter sets `faded` on a place, which the list and the pins draw.

**Photos on notes** are in `media` like all others, but in none of the lists for visitors, and
`…/file` and `/thumb` answer 404 to them. They are deleted with the note or trip.

**Dragging.** `startDrag(event, payload)` begins it. Elements with `data-drop-day` are days, and
`data-item` marks what is on them. Boxes with `data-drag-scroll` scroll along near their edges.
Escape stops it. The arrow keys on a handle move something without dragging.

**Import.** `parseImport()` recognises GeoJSON, JSON, CSV, GPX, KML or plain lines, and
turns each into the same kind of row. Rows without a position are looked up on Google.
Nothing is saved before the preview is confirmed. Likely duplicates (same Google
place, or same name within 100 m) start unticked.

## 8. How to extend it

Always finish with `npm test`, `npm run build`, and a look at desktop and phone width.

**Add a category**
1. Add a line in `lib/categories.js`.
2. Add its icon in `components/CategoryIcon.js`.

**Add a field to a place**, "price" for example
1. `lib/schema.js`: append `ALTER TABLE locations ADD COLUMN IF NOT EXISTS …`, with a
   default, so that existing places get a value.
2. `lib/locations.js`: add it to `FIELDS`, `newLocation()` and `cleanLocation()`. The
   SQL is built from `FIELDS`.
3. Show it in `LocationDetails.js` and `LocationForm.js`. Saving then works by itself.
4. To import it, add its column names to `COLUMNS` in `lib/importPlaces.js`, and pass
   it on in `makeRow()`.

Tests fail when an icon is missing, or when step 1 or 2 is incomplete.

**Add an API route**
1. Create `app/api/maps/[slug]/<name>/route.js`, and wrap it in `mapApi('look')`, `'edit'`,
   `'plan'`, `'clean'` or `'own'`. For something about a person, use `accountApi`.
2. Check input on the server, and pass values to SQL as `$1`, never inside the text. Throw
   `Refused` with a status and a sentence when something is not allowed.
3. Call `broadcastChange(mapId)` if it changes a map.

**Add a page:** a new folder in `app/` must also be in `RESERVED` in `lib/address.js`, so that
no map takes its address. A test checks that.

**Connect Claude:** see [ACCOUNTS.md](ACCOUNTS.md#adding-claude-later-mcp).

**Add another table:** append `CREATE TABLE IF NOT EXISTS …` to `lib/schema.js`, and give
it its own file in `lib/`, like `locations.js`.

**Add an import format:** write a function in `lib/importPlaces.js` that returns
`{ rows, skipped }` with rows from `makeRow()`, and choose it in `parseImport()`.

## 9. Testing

`npm test` uses Node's own test runner, and needs no database or browser. It covers
coordinates, importing, checking places, addresses and rights of maps, messages from Instagram, trips and time zones, filters, grouping pins, their movement, and flights.

GitHub runs the tests before it builds an image, so a failing test stops a release.

Not covered by automatic tests: the interface, the API routes with a real database, and
Google. Check those by hand, with a temporary place, as the database holds real ones.

## 10. Known limits

- **Public maps can be changed by anyone with the link**, also places of others. Only adding is
  remembered. A private map can still be looked at by anyone with its link.
- **One copy of the app at a time.** Live updates are kept in memory. Several copies
  would need Postgres `LISTEN/NOTIFY`.
- **Added by** is only known for places added since there are accounts. Older ones disappear when
  you filter on a person.
- **Trips are for members only.** Someone who only opens the link of a map does not see them.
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
