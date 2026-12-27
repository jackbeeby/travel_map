# Run it on a server

GitHub builds the app into a Docker image after every push to `main`. The server only
downloads that image, so it needs Docker, but not this code.

People sign in with a passkey or a code by email: fill in the settings for that from
[ACCOUNTS.md](ACCOUNTS.md) in step 2. A public map can be changed by **anyone with its link**.

## First time

**1. Copy two files to a folder on the server**, for example `travel-map`:

| From this project | Name on the server |
|---|---|
| `deploy/docker-compose.yml` | `docker-compose.yml` |
| `deploy/.env.example` | `.env` |

**2. Fill in `.env`.**

- `POSTGRES_PASSWORD`: make one with `openssl rand -hex 24`.
- `GOOGLE_MAPS_API_KEY`: your Google key.
- `BIND_ADDRESS`: who can reach the app. The file explains the choices. As it is,
  only the server itself can.

**3. Allow the server's address in Google Cloud.** Under *Credentials*, open your key and
add the address you will use, such as `http://192.168.1.20:3000/*`, to its websites.
Without this the map stays empty.

**4. Start it**, in that folder:

```bash
docker compose up -d
```

If the download is refused, the image is still private. On GitHub open the package
`travel_map`, then *Package settings > Change visibility > Public*. It holds no keys or
places.

## Bring your places along

On the computer that has them now, in this project's folder. This only reads:

```bash
(source ./.env && pg_dump --clean --if-exists --no-owner "$DATABASE_URL" > backup.sql)
```

Copy `backup.sql` to the server's folder. Then, on the server, load it. **This replaces
all places that are on the server:**

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U travel travel_map < backup.sql
```

Reload the page to see them.

## Update

```bash
docker compose pull && docker compose up -d
```

To go back to an older version, set `APP_VERSION` in `.env` to one of the `sha-…` tags
on the package's page, and run `docker compose up -d`.

## Back up

```bash
docker compose exec -T db pg_dump -U travel --clean --if-exists travel_map > backup.sql
```

Loading it again works as above. `docker compose down` keeps the places;
`docker compose down -v` deletes them.

## When something is wrong

- **See what it says:** `docker compose logs app`
- **The page does not open:** check `BIND_ADDRESS`. After changing `.env`, run
  `docker compose up -d` again.
- **The map is empty or shows an error:** the address is not allowed for the key (step 3).
- **"Your places could not be loaded" after changing the password:** the database keeps
  the password it was created with. Put the old one back.
- **Changes only appear on other devices after a while:** a proxy in front is holding
  back `/api/maps/…/live`. Turn off buffering for it.
