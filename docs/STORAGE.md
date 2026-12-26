# Photos and videos: Cloudflare R2

The app keeps photos and videos in a private R2 bucket. Until this is set up it works as
before, only without photos and reels. 10 GB is free; a one minute video is usually
under 20 MB.

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open **R2 Object Storage**
   and create a bucket, for example `travel-map`. Leave public access **off**.
2. On the R2 overview, open **Manage API tokens** and create a token with **Object Read &
   Write**, for this bucket only.
3. Cloudflare shows the keys once. Put them in `.env`, next to the Compose file:

   ```
   S3_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
   S3_BUCKET=travel-map
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ```

4. Restart with `docker compose up -d`. A **Reels** button appears at the top, and places
   get an **Add photos** button.

Another S3 service works too, if browsers can also reach its address: the app sends them
there with a link that works for an hour.

**Backups:** the database backup holds places and which photos belong to them, not the
photos themselves. Restoring an old backup does not bring back deleted photos.
