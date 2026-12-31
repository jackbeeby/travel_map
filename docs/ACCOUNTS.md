# Accounts and maps

People sign in with a passkey (Face ID, Touch ID or the lock of their device) or a code by
email. There are no passwords. Anyone can make an account.

## Set it up

Fill these in `.env` (or Komodo's environment) and restart.

| Setting | Example |
|---|---|
| `APP_URL` | `https://maps.example.com`, exactly as in the browser. Passkeys need `https` |
| `SMTP_HOST`, `SMTP_PORT` | your mail server; port `587` or `465` |
| `SMTP_USER`, `SMTP_PASSWORD` | the mailbox that sends the codes |
| `EMAIL_FROM` | `Travel Map <maps@example.com>`. Your server must allow this sender |
| `FIRST_MAP_ADDRESS` | the address your old map keeps: the part after the `/` |
| `FIRST_MAP_OWNER` | the email of the account that gets the old map |

**Make a backup first** (see [DEPLOY.md](DEPLOY.md#back-up)). At the first start all places
move onto the first map, unchanged. Then open the site and sign in with the email of
`FIRST_MAP_OWNER`: the map is yours. To share it with someone as a member, add their email in
its settings, and have them sign in with it. The first time they choose between joining your
map and starting their own.

Do not change `APP_URL` later without need: every passkey stops working then. Codes by email
always work.

## Who can do what

| | Public map | Private map |
|---|---|---|
| Anyone with the link | look, add, change and delete | look |
| Members | the same, plus trips and hearts, and clean up in the settings | the same as on a public map |
| Owner | also the name, address, public or private, and members | the same |

"Private" does not hide a map from someone who has, or guesses, its link. Keep the made up
address if that matters, as `/japan` is easy to guess.

## Addresses

- `/` is your map when you are signed in, and the sign-in page otherwise.
- `/mypublicmap` is a map; `/mypublicmap/settings` its settings. Capitals make no difference.
- `/settings` is your account: map, name and initials, passkeys, signing out.

## One map each

Everyone has one map: their own, or a shared one they are a member of. You can switch in your
settings, and nothing is deleted when you do. Extra maps from before 2026-12-31 are kept, and
can be chosen there too.

**Trips and hearts are only for the owner and members.** Someone who had your map as
their main map without being a member still sees the map, but not the trips. Add their email
under *Members* in the settings of the map.

## Who added what

An open place shows the initials of who added it, and the name when you point at them. Someone without an account is *Guest* with a
number, recognised by a cookie. In a map's settings, members choose people or single places
and delete those at once. Good to know:

- Only adding is remembered, not changing or deleting. On a public map a visitor can also
  change or delete the places of others, and there is no undo. Make backups, or make the map
  private when that happens.
- Clearing cookies makes someone a new guest, so it cannot stop somebody who tries.
- Places from before there were accounts have no initials.

## Safety

- Of sessions, codes and visitor cookies the database only has a hash.
- A code works once, for 10 minutes and 5 tries, with at most 10 codes a day for an address.
- Requests from other websites that would change something are refused.
- Everybody with an account can upload photos and videos to your storage. Keep an eye on it.

## Adding Claude later (MCP)

Not built yet. This is ready for it:

- `lib/mapPlaces.js` has everything one can do with places, apart from web requests. Each
  function takes the map and the author, so what Claude adds gets your initials.
- `lib/maps.js` tells which maps someone has (`getMapsOf`) and what they may do (`getRole`,
  `canEdit`).
- `mcp` and `oauth` are reserved, so that no map can take those addresses.

What is left: a route `/api/mcp` with tools such as *list maps*, *find places*, *add place*;
a way to connect Claude to an account (OAuth, with our sign-in page); and a Google key for
the server to look up coordinates, as the current one only works in the browser.
