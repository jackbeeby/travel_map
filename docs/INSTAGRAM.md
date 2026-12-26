# Reels from Instagram

Send a reel to your own Instagram account, and it appears under **Reels** in the app.
Set up [storage](STORAGE.md) first.

```
Instagram  ->  https://reels.example.com/api/instagram  ->  tunnel  ->  app  ->  R2
```

## Check this first

Meta says two things that decide whether this works for you (read 2026-12-26):

- Messages are only pushed to a **published** Meta app.
- Before publishing, the app must be connected to a **business that has completed Business
  Verification**. That needs papers of a registered business.

Look in your app's dashboard whether you can publish before doing the rest. If you cannot,
use **Reels > Add a video** with a saved reel; everything after that is the same.

App Review is not needed for an app that only serves your own account.

## 1. Instagram account

Use a separate account. Make it a **professional** account (free, in Instagram's settings)
and set it to **public**.

## 2. A public address that opens nothing else

The app has no login, so only `/api/instagram` may be reachable from the internet.

1. In Cloudflare, with a domain of yours, create a **Tunnel** (type *Cloudflared*) and copy
   its token.
2. Add a public hostname to it:
   - Hostname: `reels.example.com` (your own domain)
   - **Path: `^/api/instagram$`**. Do not leave this empty.
   - Service: `HTTP`, `app:3000`
3. In `.env`:

   ```
   COMPOSE_PROFILES=tunnel
   TUNNEL_TOKEN=...
   INSTAGRAM_VERIFY_TOKEN=<any long password you make up>
   ```

4. Run `docker compose up -d`.
5. **Check it.** `https://reels.example.com/` must show an error. If it shows the map,
   everyone can edit it: stop the tunnel and correct the path.

## 3. Meta app

1. On [developers.facebook.com/apps](https://developers.facebook.com/apps), create an app of
   type **Business**, and add the **Instagram** product.
2. Under **App settings > Basic**, copy the app secret to `.env` as `INSTAGRAM_APP_SECRET`,
   and run `docker compose up -d`. If the Instagram page of your app shows its own
   *Instagram app secret*, try that one when messages are refused (see below).
3. Under **Instagram > API setup with Instagram login**, add your Instagram account.
4. Under **Configure webhooks**, enter `https://reels.example.com/api/instagram` and your
   verify token. Make sure `messages` is subscribed.
5. Under **App roles**, add everyone who will send reels. Meta only passes on messages from
   people with a role.
6. Publish the app.

## 4. Try it

Send a reel to the account. It should appear under **Reels** within seconds, and be ready
after it is converted.

| What you see | Meaning |
|---|---|
| Nothing arrives | The app is not published, the sender has no role, or the message waits under *Requests* in Instagram |
| Meta reports 403 | The app secret or verify token is wrong |
| Meta reports 503 | The secret or the storage is not in `.env` |
| "Instagram did not include this video" | Instagram held it back, perhaps because its owner turned off downloads. Add it by hand |

Not tested with the real Instagram yet: only with messages made the way Meta describes.
