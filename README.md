# Travel Map

A shared map of places we want to go. This page is about running and using it.

- [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md): how it works and how to extend it
- [docs/DEPLOY.md](docs/DEPLOY.md): running it on a server
- [docs/STORAGE.md](docs/STORAGE.md): photos and videos, on Cloudflare R2
- [docs/ACCOUNTS.md](docs/ACCOUNTS.md): signing in, and private and public maps
- [docs/INSTAGRAM.md](docs/INSTAGRAM.md): reels that arrive by themselves
- [docs/PLAN.md](docs/PLAN.md): requirements, decisions, ideas and request log

## Start it

You need Docker, and a Google Maps key (below).

```bash
cp .env.example .env
```

Put your key in `.env`, then:

```bash
docker compose up -d --build
```

Open http://localhost:3000. After changing `.env`, run `docker compose up -d` again.

## Get a Google Maps key

In the [Google Cloud console](https://console.cloud.google.com/):

1. Create a project and turn on billing. Google has a free monthly allowance, but
   asks for a card. Set a budget alert while you are there.
2. Under **APIs & Services > Library**, enable **Maps JavaScript API** and
   **Places API (New)**.
3. Under **Credentials**, create an API key and put it in `.env` as
   `GOOGLE_MAPS_API_KEY`.
4. Restrict the key: *Websites* to `http://localhost:3000/*` plus any address you
   use from your phone, and *APIs* to the two above. The key is visible in the
   browser, so this is what stops others from using it.
5. Later, create your own Map ID under **Map Management** (type JavaScript) and set
   `GOOGLE_MAP_ID`. The demo one is only meant for trying things out.

## Move from FacilMap

1. Click **Import**, paste your FacilMap link and click **Get places**.
2. Check the suggested categories. You can set one for each FacilMap type at once.
3. Click **Add**. Your FacilMap map is not changed, and you can safely repeat this:
   places already on the map are left unticked.

If the link does not work, use *Tools > Export > GeoJSON* in FacilMap and upload
the file. GeoJSON is better than CSV or GPX because it keeps types and icons.

## Add many places at once

**Import** also reads GeoJSON, CSV, GPX, KML and JSON files, or a pasted list:

```
Blue Lagoon, Iceland | activity | Book ahead
Ichiran Ramen, Osaka | food
```

Places without coordinates are looked up on Google, and you see the matches before
saving. For messy notes, click **Copy AI prompt**, give it to any AI chat with your
notes, and paste the answer back.

CSV and JSON use these names: `name`, `lat`, `lng`, `category`, `notes`, `address`,
`source_url`. Only `name` is required. Unknown columns are added to the notes.

## On an iPhone

Open the site in Safari, tap **Share**, then **Add to Home Screen**. On the same
Wi-Fi, use your computer's address, such as `http://192.168.1.20:3000`, and add it
to the key's allowed websites.

People sign in with a passkey or a code by email. Set that up, and see who can change what,
in [docs/ACCOUNTS.md](docs/ACCOUNTS.md).

## Develop

Needs Node 22. This runs the database in Docker and the app with live reload:

```bash
docker compose up -d db
```

```bash
npm install && npm run dev
```

### Without Docker

Needs Node 22 and Postgres (`brew install postgresql@14` or newer), and ffmpeg and yt-dlp
for photos, videos and reels (`brew install ffmpeg yt-dlp`). Create `.env` as above. Then, once only, make a database in the git-ignored `.postgres` folder.
When asked for a password, use the `POSTGRES_PASSWORD` from `.env`:

```bash
initdb -D .postgres -U travel -W --auth=scram-sha-256 -E UTF8
```

Start the database (again after each restart of the computer):

```bash
pg_ctl -D .postgres -o "-p 5433 -c listen_addresses=localhost" -l .postgres/server.log start
```

Once only, after the first start:

```bash
createdb -h localhost -p 5433 -U travel travel_map
```

Then run the app with `npm install && npm run dev`. To stop the database:

```bash
pg_ctl -D .postgres stop
```

This database is separate from the Docker one, and both use port 5433, so run one
at a time. Deleting `.postgres` deletes its places.

### Tests

Run the tests with `npm test`.

## Back up

```bash
docker compose exec -T db pg_dump -U travel travel_map > backup.sql
```

The data lives in a Docker volume. `docker compose down` keeps it;
`docker compose down -v` deletes it.
