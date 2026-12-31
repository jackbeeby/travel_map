# Travel Map: plan

What we want, what we decided, and what was asked. Read it before changing
anything and update it afterwards. The rules are in `CLAUDE.md`. How the app works
is in [DOCUMENTATION.md](DOCUMENTATION.md).

**Status (2026-12-31):** MVP, photos, reels, accounts and trips built. Google search and the map are tested with a
real key, and our FacilMap places are imported.

## 1. Goal

A shared map of places around the world that we find on social media: quick to
add to, and pleasant to plan trips from.

## 2. MVP requirements

`[x]` built and tested, `[~]` built but not fully tested, `[ ]` not done.

| # | Requirement | Status |
|---|---|---|
| 1 | Google map with a pin for every saved place | [x] |
| 2 | Search by address, place name or coordinates | [x] |
| 3 | Search moves to an area, and also works as a quick way to add (`+`) | [x] |
| 4 | Modern icons per kind of place (food, hike…), chosen when adding, shown on the map | [x] |
| 5 | Very easy to add: search, click one of Google's places, right-click, or drop a pin | [x] |
| 6 | Notes on every place (plus a link to the original post) | [x] |
| 7 | Airbnb-style map and list; the list follows the map as you move and zoom | [x] |
| 8 | The list can be hidden | [x] |
| 9 | Live: changes appear at once, on every open device | [x] |
| 10 | Batch add, with a preview before anything is saved | [x] |
| 11 | Easy move from FacilMap (paste the link), and AI help for messy lists | [~] our real map was imported from its GeoJSON file; pasting the link not yet tried |
| 12 | ~~No login~~ Replaced by accounts, see Phase 4 | [x] |
| 13 | Next.js, no TypeScript, few packages, front and back end in one app | [x] |
| 14 | Postgres, run with Docker Compose | [x] |
| 15 | Bonus: usable as an iPhone app from the same code | [~] can be added to the home screen; not tried on a real iPhone. App Store version is Phase 3 |
| 16 | Crowded pins join into one bubble showing its three most common icons and "+5" for the rest, which appear on hover, with a blobby transition | [x] |
| 17 | Smooth, Airbnb-like look and motion: nothing stutters, everything reacts | [x] measured on a Mac; not tried on a real iPhone |
| 18 | Unknown addresses open the main page | [x] |

## 3. Roadmap

Nothing here gets built until it is asked for.

**Phase 1, finish the MVP**
- [x] Add a Google Maps key and test search, `+`, and clicking Google's places
- [x] Import our FacilMap map (from the GeoJSON file; nearly all are still in Other)
- [ ] Decide where it is hosted, and how it is protected (see Risks)

**Phase 2, photos, videos and reels** (built; how it works is in DOCUMENTATION.md)

*Step A: photos and videos on places*
- [x] Keep files in S3 storage. Any S3 service works; the address and keys are in `.env`
- [x] Add photos and videos to a place, shown in its panel and on its list card
- [x] Drop them on the open place, or videos on the *Reels* window
- [x] Make them smaller and playable in every browser, with a still picture for videos
- [x] Compose files, backup steps and documentation updated

*Step B: reels inbox*
- [x] An inbox of videos that are not on a place yet
- [x] Create one or more places from a video, or attach it to places that exist. One
      stored video can belong to many places

*Step C: Instagram*
- [x] A reel sent to our own Instagram account appears in the inbox by itself (seen on the
      live site, 2026-12-27)
- [x] It plays in Instagram's own player, in the inbox and on its places
- [x] A *Download* button saves our own copy. Tested with a real reel and a local S3
      server; not yet on the live site with R2

What Meta's documentation says (read 2026-12-26):
- An app that serves only our own account needs no App Review. The account must be a
  professional one (business or creator, free), and the Meta app must be published.
- **Before an app can be published, it must be connected to a business that completed
  Business Verification.** If we cannot do that, the app could fetch messages itself
  instead (next points), or reels are added by hand.
- Only messages from people with a role on the Meta app arrive by webhook. That suits us:
  strangers cannot fill the inbox.
- A shared reel comes with its address, caption and video ID. In practice the address is
  that of its page on Instagram, not of the video.
- Messages can be pushed to us (webhook, needs a public https address) or fetched by us
  (Conversations API, needs none; details of the 20 newest messages per conversation).
- Access lasts 60 days, and can be renewed by the app before then.
- Not documented: whether reels with downloads turned off or licensed music still come
  with a video. Test with real reels. Uploading by hand is the way around it.

**Later, ideas**
- Satellite view, and a "near me" button
- Export and backup button

**Phase 3, iPhone app**
- Wrap this same site with Capacitor and publish it
- "Share to Travel Map" from Instagram or TikTok, which only a real app can offer

**Phase 4, accounts and maps of your own** (asked 2026-12-27; `[x]` is built and tested)

| # | Requirement | Status |
|---|---|---|
| 19 | Sign in with a passkey (Apple's Face ID and Touch ID first in mind) or a code by email. Anyone can create an account | [~] passkeys tested with a simulated device, email with a test server; not yet on a real iPhone or our mail server |
| 20 | ~~Everyone has their own maps, private or public~~ One map each, see 30 | [x] |
| 21 | Public: anyone with the address sees and edits everything. Private: anyone with the address can look; only the owner and members change it | [x] |
| 22 | Every map has an address, such as `/mypublicmap`, that its owner can change if the new one is free | [x] |
| 23 | Signed in, your map is at `/`. ~~Any map you can open can be your main map~~ Only your own, or one you are a member of, see 30 | [x] |
| 24 | Our map stays public at its own address and belongs to the owner's account. Its places do not change | [x] |
| 25 | An open place shows the initials of who added it, and "Added by" with the name when pointing at them. Not on the map or in the list | [x] |
| 26 | Visitors without an account are told apart by a cookie, and a map's settings can delete what they added, many at a time | [x] |
| 27 | All of this is on settings pages, not on the map | [x] |
| 28 | Prepared for Claude (MCP): adding and changing places is in `lib/mapPlaces.js`, apart from web requests | [x] |
| 29 | Sight is now Photography, with a camera icon | [x] |

Later, when asked: the Claude connection itself, a list of the maps we share.

**Phase 5, trips** (asked 2026-12-31; `[x]` is built and tested)

| # | Requirement | Status |
|---|---|---|
| 30 | One map per account: your own, or a shared one you are invited to. Replaces 20 and 23. Every map keeps its own address | [x] |
| 31 | A trip planner: many trips per map, each a timeline of days, in a window that slides out on a computer and suits a phone | [x] |
| 32 | On a trip: places that are on the map, and notes with a title, description, link and photos. Flights, hotels and car hire are notes or places too | [x] |
| 33 | Drag and drop from the list, and within the timeline, also with a finger | [~] a finger was simulated; not yet on a real phone |
| 34 | Days without dates, or with a start and end date. The count can start later, such as on arrival | [x] |
| 35 | Time zones: removed for now at the owner's request. A trip silently gets the zone of the device it was made on, which decides when a day is over | later |
| 36 | The app knows which places are planned (on a trip) or visited (that day has passed). It shows only through the filter, and is not set by hand | [x] |
| 37 | Hearts: red when you like a place, grey when only someone else does. Opening the place shows who | [x] |
| 38 | A filter box before the categories: favourites by person, added by, and fading out what is planned or visited. Not in the trip planner | [x] |
| 39 | Planned and visited places can turn pale on the map and in the list, without disappearing | [x] |
| 40 | Show a whole trip, or one day of it, on the map | [x] |
| 41 | Trips, their photos and hearts are for members only, and in tables of their own. The places do not change | [x] |
| 42 | Simple for someone new: only symbols in the top bar (drop a pin, reels, trips, settings), and *Add to trip* at the bottom of a place | [x] |

## 4. Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-26 | iPhone: home-screen web app now, Capacitor later, not React Native | React Native cannot reuse web pages, so it would mean building the interface twice. Capacitor puts this same site inside a real app. |
| 2026-12-26 | Live updates use Server-Sent Events, held in memory | Built into browsers, no package needed. Running more than one app container would need Postgres LISTEN/NOTIFY instead. |
| 2026-12-26 | Plain SQL through `pg`, no ORM | One table. `lib/schema.js` runs at start. |
| 2026-12-26 | Categories live in `lib/categories.js`, not the database | Adding one means adding a line and an icon. |
| 2026-12-26 | The Google key is read when the app starts, not when it is built | Changing it needs a restart, not a rebuild. The key is visible in the browser, as with every Google map, so restrict it to our address. |
| 2026-12-26 | Importing never overwrites. Likely duplicates are left unticked | An import can be repeated safely. |
| 2026-12-26 | Pins and bubbles are drawn on one canvas (`lib/drawBlobs.js`), not as separate page elements | Moving many elements and blurring them for the liquid effect dropped frames. One canvas redraws with the map itself. Clicks are matched to pins in `pinLayer.js`; the keyboard and screen readers use the list. |
| 2026-12-26 | Motion is our own: springs in CSS (`--spring`) and in `lib/blobs.js`, no animation package | Airbnb's map also moves with spring curves in plain CSS. A package would not have made the map part any faster. |
| 2026-12-26 | Only transform, translate, scale and opacity are animated for movement; the map is resized once per list slide | Anything else makes the browser lay out the page in every frame. |
| 2026-12-26 | An edit sends only the fields that changed (`PATCH`) | Edits save by themselves, so sending the whole place could undo what someone else just changed on another device. |
| 2026-12-26 | GitHub Actions builds the image for Intel/AMD and ARM, and stores it on GitHub (`ghcr.io`) | The server needs two small files and no code. Tests run first. |
| 2026-12-26 | On a server the app is reachable only from the server itself until `BIND_ADDRESS` is changed | There is no login, and Docker goes around firewalls such as ufw. Opening it up should be a choice. |
| 2026-12-26 | Photos and videos are kept in Cloudflare R2, through the S3 API (`aws4fetch`) | Survives the server failing, and MinIO's free version is no longer maintained. Any S3 service can take its place. |
| 2026-12-26 | Only the converted copy is kept: 720p H.264, or a 1600 pixel JPEG | Plays everywhere and takes little space. The original quality is gone. |
| 2026-12-26 | Instagram pushes reels to us, straight to `/api/instagram` on the app's own address | Arrives at once. The app is live, so no tunnel is needed. Meta's signature is checked on every message. |
| 2026-12-27 | Reels play in Instagram's player; a copy is only made when someone presses *Download*, with `yt-dlp` in the Docker image (about 190 MB) | Instagram sends no video. `yt-dlp` is kept up to date by others, and needs no login. Instagram's terms do not allow it and it can break, so nothing else depends on it. |
| 2026-12-26 | A reel that no place uses goes back to the inbox; a photo that no place uses is deleted | Reels are kept in case they go offline. Photos would only pile up. |
| 2026-12-27 | Accounts without passwords: passkeys (`@simplewebauthn`) and codes through our own mail server (`nodemailer`) | Nothing to remember or to steal. Asked for by the owner, both packages approved. |
| 2026-12-27 | Knowing the address of a map is enough to look at it, also when it is private | Chosen by the owner. New maps get an address that cannot be guessed. |
| 2026-12-27 | Address and owner of the first map are settings, not code | This repository is public, and anyone with the address can change that map. |
| 2026-12-27 | Members are kept by email address | They can be added before they have an account. |
| 2026-12-27 | Visitors are told apart by a random cookie, shown as *Guest 12* | No personal data is needed. It can be avoided by clearing cookies. |
| 2026-12-31 | Trips, trip items and hearts have tables of their own (`lib/tripSchema.js`) | The live map holds real places. Their table is not touched. |
| 2026-12-31 | Planned and visited are worked out in code (`lib/placeStatus.js`), and nothing is stored | A place becomes visited by itself, without a job that has to run. Setting it by hand was built first, and removed at the owner's request. |
| 2026-12-31 | Things on a trip have a day number, not a date. The trip has the first date | Moving a trip moves everything, and a trip can be planned before it has dates. |
| 2026-12-31 | One map per account. Extra maps made before stay, and can still be opened and chosen | Asked for by the owner. Nothing is deleted. |
| 2026-12-31 | Dragging is our own code (`lib/useDrag.js`), no package | The browser's own drag and drop does not work with fingers, and packages for it are large. |
| 2026-12-31 | A trip holds only places and notes. Transport is no longer a category either | Asked for by the owner: simpler. Places saved as transport are shown as Other; their data is not changed. |
| 2026-12-31 | Photos on a note are for members only | They can be tickets or bookings, and anyone with the link can open the map. |
| 2026-12-26 | FacilMap routes (lines) are not imported | The MVP has places only. The import says how many were skipped. |

Packages: `next`, `react`, `react-dom`, `pg` (database), `aws4fetch` (S3 storage),
`@simplewebauthn/server` and `/browser` (passkeys), `nodemailer` (email),
`@vis.gl/react-google-maps` (Google's React map components), `lucide-react` (icons). The font, Figtree, is
downloaded once when the app is built (so building needs internet), and served by us.

## 5. Risks

- **Anyone with the link of a public map can change or delete everything on it**, and there is
  no undo. Make backups. Remembering changes and deletes, or a bin, would be the next step.
- **Anyone can make an account and upload to our storage.** Watch its size.
- **Google can charge.** Set a budget alert and restrict the key.
- **Google's terms limit how long some Places details may be stored** (place IDs
  are exempt). Review them before making this a public product.

## 6. How it fits together

See [DOCUMENTATION.md](DOCUMENTATION.md): files, database, API, how each part
works, and how to extend it.

## 7. Open questions

1. Where will it run: a computer at home, or a server on the internet?
2. Should the FacilMap routes come across too?
3. Are the 14 categories right? (food, cafe, bar, hike, nature, beach, viewpoint,
   photography, museum, activity, shopping, stay, other)

## 8. Request log

| Date | Request | Outcome |
|---|---|---|
| 2026-12-26 | Keep all documentation, requests and plans in the repository | This file, plus rules in `CLAUDE.md` |
| 2026-12-26 | Build the MVP described in section 2 | Built; `[~]` items need a Google key or our real data |
| 2026-12-26 | Recreate the missing `.gitignore`, `.env.example` and `.dockerignore` | Done. Secrets stay out of git and the Docker image, and the README's first setup step has its file |
| 2026-12-26 | Run the project locally without Docker while working on the code | Done. Own Postgres database in the git-ignored `.postgres` folder, on the same port as the Docker one. Steps are in the README |
| 2026-12-26 | Add the Google Maps key and use it for testing | Done. The key is in `.env` only. Map, search, `+`, Google's places and the import lookup tested with it |
| 2026-12-26 | Which FacilMap export format can the app take? | GeoJSON is best; CSV and GPX also work, as does pasting the map link. Our real export was read correctly (172 places, 5 routes skipped), but 171 come in as Other because the map uses colours, not types or icons |
| 2026-12-26 | Stop the map going past the top and bottom, colour the top bar, slide the list in and out, and open the edit window straight after `+` | Done. The map stops at the Arctic and around Antarctica's coast. `+` still saves at once, so Cancel keeps the place as Google describes it |
| 2026-12-26 | Show one map of the world only, not repeating sideways | Done. The furthest zoom is worked out from the window size, so one world fills it. The map's edge is the date line, in the Pacific |
| 2026-12-26 | Join crowded pins into one bubble with every icon, with a blobby transition | Done, without a new package. Each icon shows its count; clicking a bubble zooms in until it splits. Also fixed: zooming to an area could land in the wrong place because of the map's edges |
| 2026-12-26 | Make the bubble animation smooth and fast, and revamp the interface with Airbnb's look and motion as the example | Done, without a new package. Pins are now one canvas that flows while you zoom instead of after it; the map glides to places; list, panels, search and buttons have spring motion; new font, rounded map, bigger cards, names on hover. Opening a bubble closes the details panel, and a phone starts at the biggest group of places. Techniques were studied on Airbnb's site; no code was copied |
| 2026-12-26 | Remove the numbers under the symbols in the bubbles | Done. Bubbles show only their icons and are smaller. Pointing at one still tells how many places it holds |
| 2026-12-26 | Make the white space in the bubbles smaller, as they cover too much of the map | Done. Bubbles fit closely around their icons |
| 2026-12-26 | Hold the delete button for 3 seconds while it fills up; letting go on it deletes, letting go outside it does not | Done. This replaces the "Delete for good" question. Letting go too early also cancels, and the fill fades while you are outside the button. Holding Space or Enter works too |
| 2026-12-26 | Remove the Save changes button and save every edit to a place automatically | Done. Edits save shortly after you stop typing, and at once when you close the form. An empty name or unfinished link keeps its old value; without a connection it keeps trying while the page is open. New places still use Add to map |
| 2026-12-26 | Check that the code is clean, consistent and easy to extend, and document everything | Done. New `docs/DOCUMENTATION.md`. Edits now send only what changed; a blank place is defined once; tests fail when a new field or category is only half added. The Docker setup was built and run for the first time, and works |
| 2026-12-26 | Get it ready for the server: a Compose file to upload, and the Docker image on GitHub | Done: `deploy/`, `docs/DEPLOY.md` and a GitHub workflow. Tested on a Mac with a copy of all places |
| 2026-12-26 | Photos and videos on places, kept in S3 storage; reels sent to our Instagram account saved, converted, and turned into one or more places | Built. Tested with a local S3 server and made-up Instagram messages. Needs an R2 bucket, and a Meta app that can be published: see `docs/STORAGE.md` and `docs/INSTAGRAM.md` |
| 2026-12-26 | Deploying the Compose file on the server fails with "failed to destroy existing containers" | Open. The file and the image are fine; the message matches Komodo 1.x, whose `docker compose down` before the deploy fails and hides the reason. Waiting for the output of that command on the server |
| 2026-12-26 | Send any address that is not a real page, such as `/840439`, to the main page | Done with one catch-all page. Unknown `/api` and `/_next` addresses still answer 404, as programs need that. The redirect is temporary (307), so browsers do not remember it if a page is added there later |
| 2026-12-26 | Show at most three icons in a bubble, most common first, then "+5" for the rest; show those while hovering | Done. The number counts kinds of places, not places. The others flow out of the number and back. On a phone there is no hovering; a tap zooms in as before |
| 2026-12-26 | Remove the Cloudflare tunnel, as the project is live | Done. Instagram uses the app's own address. Still to decide: how the live app is protected, as it has no login |
| 2026-12-27 | Reels arrive from Instagram, but fail with "This file could not be read as a photo or video" | Found: Instagram sends a link to the web page of the reel, not the video. Solved by the next request. Also fixed: long reel IDs lost their last digits, so a different reel could be skipped |
| 2026-12-27 | Show reels in Instagram's player, and still be able to download them inside the site | Done, see Step C. Reels that failed before turn into playable ones by themselves |
| 2026-12-27 | Accounts (passkey and email), private and public maps with own addresses, a main map at `/`, initials of who added a place, tracking and mass deleting of visitors' places, all in settings; prepare for Claude; Sight becomes Photography | Built, see Phase 4 and `docs/ACCOUNTS.md`. Tested on a copy of our 171 places, which stayed the same. The Claude connection itself is not built, as chosen |
| 2026-12-27 | R2 keys were in `deploy/.env.example` on GitHub (commit `91dcca5`) | Removed from the file. They stay in the history, so the owner has to delete that key in Cloudflare |
| 2026-12-27 | Signing in with a passkey locally says "That was cancelled, or took too long" | Explained, no code changed. The local database has no accounts or passkeys yet. The first sign-in is with a code by email, which is printed in the terminal of `npm run dev` when no mail server is set |
| 2026-12-27 | Update the server's Compose file for accounts | Done. `deploy/docker-compose.yml` was already right; the owner got a copy with their own data folder. Checked with `docker compose config`, not on the server |
| 2026-12-27 | Drag and drop for uploading photos | Built for the open place, its edit form and the *Reels* window. Tested in the browser with made-up drop events |
| 2026-12-27 | Initials only on the opened place, not on pins; no "Added by" text, except when pointing at them | Done. They are at the top, next to the close button, and also gone from the cards in the list |
| 2026-12-31 | Only symbols on the *Drop a pin* and *Reels* buttons | Done. Pointing at them shows the name |
| 2026-12-31 | Delete in two steps again: click, then confirm in the same spot | Done everywhere. It turns into "Are you sure?" for 5 seconds. Replaces holding the button |
| 2026-12-31 | One map per account: your own, or a shared one. Keep the custom address | Done. A new person chooses. To see the trips of a shared map one has to be a member of it |
| 2026-12-31 | A trip planner with a timeline, dragging, flights, hotels and car hire, time zones, statuses, hearts and filters, in separate tables | Built, see Phase 5. Tested on a copy of our 171 places, which stayed the same. Not tried on a real phone |
| 2026-12-31 | Simplify: bring back *Reels*, trips in the top bar, no transport, notes with link and photos, symbols for delete and edit with *Add to trip* beside them, no visible status but a fade filter, an *Added by* filter, time zones in the trip's settings, and + with a search of the map or a note | Done. *Reels* was hidden where no storage is set up, such as on this Mac; it now always shows. Tested on a copy of our places, on a computer and at phone width. Not tried on a real phone |
| 2026-12-31 | Keep the category filters on the main page, but not in the trip planner | Done |
| 2026-12-31 | Remove the time zones for now, call the fade filter *Planning status*, and hide *Show list* / *Hide list* while the trip planner is open | Done |
