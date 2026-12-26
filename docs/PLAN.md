# Travel Map: plan

The single source of truth for this project. Read it before changing anything
and update it afterwards. The rules are in `CLAUDE.md`.

**Status (2026-12-26):** MVP built. Waiting for a Google Maps key to try the
live Google search, and for the FacilMap migration.

## 1. Goal

A shared map of places around the world that we find on social media: quick to
add to, and pleasant to plan trips from.

## 2. MVP requirements

`[x]` built and tested, `[~]` built but not fully tested, `[ ]` not done.

| # | Requirement | Status |
|---|---|---|
| 1 | Google map with a pin for every saved place | [x] |
| 2 | Search by address, place name or coordinates | [~] coordinates and saved places tested; Google results tested with stand-in data only |
| 3 | Search moves to an area, and also works as a quick way to add (`+`) | [~] as above |
| 4 | Modern icons per kind of place (food, hike…), chosen when adding, shown on the map | [x] |
| 5 | Very easy to add: search, click one of Google's places, right-click, or drop a pin | [~] clicking Google's own places needs a key to test |
| 6 | Notes on every place (plus a link to the original post) | [x] |
| 7 | Airbnb-style map and list; the list follows the map as you move and zoom | [x] |
| 8 | The list can be hidden | [x] |
| 9 | Live: changes appear at once, on every open device | [x] |
| 10 | Batch add, with a preview before anything is saved | [x] |
| 11 | Easy move from FacilMap (paste the link), and AI help for messy lists | [~] tested with a sample in FacilMap's format, not yet with our real map |
| 12 | No login | [x] |
| 13 | Next.js, no TypeScript, few packages, front and back end in one app | [x] |
| 14 | Postgres, run with Docker Compose | [x] |
| 15 | Bonus: usable as an iPhone app from the same code | [~] can be added to the home screen; not tried on a real iPhone. App Store version is Phase 3 |

## 3. Roadmap

Nothing here gets built until it is asked for.

**Phase 1, finish the MVP**
- [ ] Add a Google Maps key and test search, `+`, and clicking Google's places
- [ ] Import our FacilMap map
- [ ] Decide where it is hosted, and how it is protected (see Risks)

**Phase 2, ideas**
- Photos on the list cards (Google charges for these)
- Tick places as "been there"
- Group places into trips or lists
- Satellite view, and a "near me" button
- Export and backup button
- Merge nearby pins when zoomed out, if the map gets crowded

**Phase 3, iPhone app**
- Wrap this same site with Capacitor and publish it
- "Share to Travel Map" from Instagram or TikTok, which only a real app can offer

## 4. Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-26 | iPhone: home-screen web app now, Capacitor later, not React Native | React Native cannot reuse web pages, so it would mean building the interface twice. Capacitor puts this same site inside a real app. |
| 2026-12-26 | Live updates use Server-Sent Events, held in memory | Built into browsers, no package needed. Running more than one app container would need Postgres LISTEN/NOTIFY instead. |
| 2026-12-26 | Plain SQL through `pg`, no ORM | One table. `lib/schema.js` runs at start. |
| 2026-12-26 | Categories live in `lib/categories.js`, not the database | Adding one means adding a line and an icon. |
| 2026-12-26 | The Google key is read when the app starts, not when it is built | Changing it needs a restart, not a rebuild. The key is visible in the browser, as with every Google map, so restrict it to our address. |
| 2026-12-26 | Importing never overwrites. Likely duplicates are left unticked | An import can be repeated safely. |
| 2026-12-26 | FacilMap routes (lines) are not imported | The MVP has places only. The import says how many were skipped. |

Packages: `next`, `react`, `react-dom`, `pg` (database),
`@vis.gl/react-google-maps` (Google's React map components), `lucide-react` (icons).

## 5. Risks

- **No login means anyone who can open the site can edit or delete everything.**
  Fine at home. Before putting it on the internet, protect it with a private
  network such as Tailscale, or a password in front of it.
- **Google can charge.** Set a budget alert and restrict the key.
- **Google's terms limit how long some Places details may be stored** (place IDs
  are exempt). Review them before making this a public product.

## 6. How it fits together

```
app/page.js              the page; passes the Google key to the browser
app/api/locations        list, add, change, delete, and batch add
app/api/live             tells open browsers that something changed
app/api/facilmap         downloads a FacilMap map
components/TravelMap.js  holds the state and connects everything below
  SearchBox  CategoryFilter  LocationList  MapView
  LocationDetails  LocationForm  ImportDialog > ImportPreview
lib/                     categories, database, import reader, Google Places
test/                    tests for coordinates and importing (npm test)
```

One table, `locations`: name, lat, lng, category, notes, address, source_url,
google_place_id, created_at, updated_at.

## 7. Open questions

1. Where will it run: a computer at home, or a server on the internet?
2. Should the FacilMap routes come across too?
3. Are the 14 categories right? (food, cafe, bar, hike, nature, beach, viewpoint,
   sight, museum, activity, shopping, stay, transport, other)

## 8. Request log

| Date | Request | Outcome |
|---|---|---|
| 2026-12-26 | Keep all documentation, requests and plans in the repository | This file, plus rules in `CLAUDE.md` |
| 2026-12-26 | Build the MVP described in section 2 | Built; `[~]` items need a Google key or our real data |
| 2026-12-26 | Recreate the missing `.gitignore`, `.env.example` and `.dockerignore` | Done. Secrets stay out of git and the Docker image, and the README's first setup step has its file |
