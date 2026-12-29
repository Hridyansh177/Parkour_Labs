# Build from the repository root. Use the same revision for both targets.
FROM node:24-alpine AS game
WORKDIR /game
COPY package.json index.html mobile.html dockside.jpg dockside.mp4 editor.html icon.svg wordmark.svg launch.css ./
COPY scripts/build-release.js scripts/mixed-worker.js ./scripts/
COPY audio/*.mp3 audio/pixel.wav ./audio/
COPY src/*.js ./src/
COPY multiplayer/*.js multiplayer/lobby.css ./multiplayer/
COPY multiplayer/deploy/assets.js ./multiplayer/deploy/
RUN node multiplayer/deploy/assets.js

FROM node:24-alpine AS race
WORKDIR /game
COPY multiplayer/package.json multiplayer/package-lock.json ./multiplayer/
RUN npm ci --prefix multiplayer --omit=dev --ignore-scripts --no-audit --no-fund
COPY package.json ./
COPY src/*.js ./src/
COPY multiplayer/*.js ./multiplayer/
COPY multiplayer/deploy/service.js ./multiplayer/deploy/
ENV NODE_ENV=production
USER node
CMD ["node", "multiplayer/deploy/service.js"]

FROM caddy:2-alpine AS edge
COPY --from=game /public/ /public/
COPY multiplayer/deploy/Caddyfile /etc/caddy/Caddyfile
RUN GAME_HOST=stage.example.com caddy validate --config /etc/caddy/Caddyfile
