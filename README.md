# Travel Map

A shared map of places we want to go. The plan, decisions and request log are in
[docs/PLAN.md](docs/PLAN.md).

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

There is no login: anyone who can open the site can change it. Do not put it on
the public internet without protection (see Risks in the plan).

## Develop

Needs Node 22. This runs the database in Docker and the app with live reload:

```bash
docker compose up -d db
```

```bash
npm install && npm run dev
```

Run the tests with `npm test`.

## Back up

```bash
docker compose exec -T db pg_dump -U travel travel_map > backup.sql
```

The data lives in a Docker volume. `docker compose down` keeps it;
`docker compose down -v` deletes it.
