# Private multiplayer staging

This is a single-host rehearsal. One Node 24 process owns all in-memory rooms. Caddy terminates HTTPS, serves the browser files selected by the release graph and proxies same-origin WebSocket upgrades on `/v1/play`. Only Caddy publishes ports. The game still loads Three.js from its existing CDN. The development board API is absent. Ranked is disabled in the launcher and has no environment override.

Use a dedicated staging hostname and a restricted group of testers. Anyone who can reach the site can create private rooms. An Origin check does not authenticate players. Keep the service behind your staging access controls and provide a certificate validation path for Caddy. Do not scale the Node service across replicas. A process restart ends sessions and clears room memory.

## Prepare

Use a host with Docker Compose v2 and a DNS name pointing to it. Allow Caddy to obtain certificates through TCP 80 and 443. UDP 443 is optional for HTTP/3. Keep the named certificate volume. The [Caddy HTTPS guide](https://caddyserver.com/docs/automatic-https) describes its network requirements.

Run from the repository root on the build host. Supply a lowercase hostname without a scheme or port. Give each tested revision a new, immutable release tag and retain the prior pair of images.

```sh
export GAME_HOST=parkour-stage.example.com
export RELEASE=stage-001
export COMPOSE_FILE=multiplayer/deploy/compose.yaml
docker compose config --quiet
docker compose build --pull
docker compose run --rm --no-deps edge caddy validate --config /etc/caddy/Caddyfile
```

On a Node 24 checkout with the locked multiplayer dependencies installed, run `node --test multiplayer/deploy/staging.test.js` before deploying. The tests check the public file set, handshake, Origin restriction, ranked rejection and health transition on loopback. They do not exercise the proxy or issue a certificate.

## Start and verify

Use `docker compose up -d --no-build --wait` for the first launch. [Compose health ordering](https://docs.docker.com/compose/how-tos/startup-order/) starts the edge after the service reports healthy. Certificate issuance may take longer. Verify the deployment before distributing links.

```sh
docker compose ps
docker compose logs --tail=50 race edge
docker compose exec -T race node -e "fetch('http://127.0.0.1:8787/health').then(r=>r.json()).then(console.log)"
curl -fsSI "https://$GAME_HOST/"
curl -fsSI "https://$GAME_HOST/multiplayer/lobby.js"
curl -sS -o /dev/null -w '%{http_code}\n' "https://$GAME_HOST/health"
curl -sS -o /dev/null -w '%{http_code}\n' "https://$GAME_HOST/multiplayer/server.js"
curl -sS -o /dev/null -w '%{http_code}\n' "https://$GAME_HOST/v1/play"
```

Expect internal health `ok` at 20 Hz, successful HTTPS responses for the game and lobby, then 404, 404 and 403. Confirm the static root contains only [browser assets](assets.js). Check the [WebSocket proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) in two independent browser profiles. Join a private room, verify the socket upgrades with HTTP 101, play a full race, reconnect one player, then rematch. Verify that ranked stays offline. Record tick delays, reconnect failures, frame times and connection count under the intended player load before increasing access.

## Upgrade or roll back

Build the replacement images before stopping anything. Announce the maintenance window. Leave Caddy running while the race service drains. Avoid stopping the whole stack first, which would disconnect players.

```sh
docker compose stop race
docker compose up -d --no-build --wait
```

The first command signals the running service to drain. Health returns 503 while existing races finish. The launcher closes remaining sessions after 950 seconds, inside the 16-minute Compose grace period. A short interruption follows while the service restarts. Reload both browser profiles and repeat verification.

For rollback, use the previous revision's Compose file, set `RELEASE` to the saved tag, confirm both matching images exist locally, then repeat the same stop and start commands without rebuilding. Preserve `GAME_HOST`, the Compose project name and certificate volumes. Check the reported build and reload clients before opening another room.
