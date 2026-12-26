# Builds on the computer's own processor type. The result is plain JavaScript, so it
# can go into an image for any other type (Intel/AMD or ARM).
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS app
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
# ffmpeg converts photos and videos, yt-dlp downloads reels. /data holds uploads until that is done.
RUN apk add --no-cache ffmpeg yt-dlp && mkdir /data && chown node:node /data
ENV WORK_DIR=/data
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
