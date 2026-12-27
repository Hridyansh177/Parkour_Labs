# Local multiplayer beta

The lobby runs locally. Use two tabs on the same computer to try invitations, settings and readiness. Choose Start race once everyone is ready. Ranked rehearsal uses separate test seats and disposable ratings.

## Try a room

From the project root, use Node.js 22.12+ or 24. Install the service dependencies once, then launch both servers.

```sh
npm --prefix multiplayer ci
npm run multiplayer
```

1. Open the printed game URL on port 8080 or 8081. Select **Multiplayer**, enter a guest name and choose **Create room**.
2. Copy the invite link to another tab or type the six-character code under **Join room**. Pick a different name. Guest names are case-insensitive and allow 1–16 letters, numbers, underscores or hyphens.
3. The host chooses a Campaign route or a Classic or Mixed Remix difficulty and seed. A single round selects Sprint. Three or five rounds select Grand Prix. Changes save automatically and reset readiness.
4. Up to eight players can join. Rule edits and roster changes reset readiness. The host can remove players. When the host leaves or disconnects, the longest continuously connected guest takes over.
5. A dropped connection reserves the seat for 15 seconds. The same open tab automatically retries. Leaving, refreshing or closing the tab ends that session. Rejoin with the invite if needed. The last departure deletes the room.

The menu imports the lobby on demand. A socket opens only on Create or Join. Use **Leave room**, then **Menu**, to return to solo. Ctrl+C stops the launcher. The normal `npm start` command runs the game alone and never starts a room server.

## Networking checks

For a service-only process use `npm --prefix multiplayer start`. While either launcher is running, use a second terminal for the two-client clock check.

```sh
npm --prefix multiplayer run check
```

Both clients connect simultaneously, each takes five samples and reports the one with the lowest round trip. The clock offset is the difference between monotonic time origins, so a large offset does not mean high latency. After the check, [health](http://127.0.0.1:8787/health) should show zero connections if no other clients are open.

The standalone service and clock check accept `MULTIPLAYER_PORT`. The browser and combined launcher use 8787.

## Test

```sh
npm --prefix multiplayer test
```

Tests start their own loopback services on temporary ports. They exercise two clients, clock arithmetic, disconnects, invalid packets, admission limits, timeouts and shutdown. The isolation check also inspects the game build graph.

## Current wire format

Connect to `ws://127.0.0.1:8787/v1/play`. HTTP GET `/health` reports protocol, build, connection count and logical server tick. The tick counter is derived from monotonic elapsed time at 20 Hz. Active races run at 20 Hz with 10 Hz snapshots.

| Direction | Message |
| --- | --- |
| Client → service | `{"v":1,"type":"hello","build":"race-3"}` within five seconds |
| Service → client | `welcome` with connection ID, build, tick rate, server milliseconds and tick |
| Client → service | `{"v":1,"type":"ping","id":1,"sentMs":123.5}` |
| Service → client | `pong` with the same ID, echoed client time, receive and send timestamps and server tick |
| Service → client | `error` with a code and expected version/build, then close for a protocol violation |

The connection ID identifies a socket only. It cannot be used to authenticate or reclaim a seat. The client helper allows one outstanding sample. Estimate server time by adding the selected offset to local monotonic milliseconds.

## Lobby messages

After welcome, send `createRoom` with a name or `joinRoom` with name and code. A private `joined` response provides the player ID and a rotating, memory-only seat token. A `roomState` contains the room code, revision, host ID, rules and roster. Only the host can send `setRules` or `kick`, both carrying the latest revision. Send `ready` with a boolean, `leave` for an explicit exit or `resume` with a seat token for recovery. Room errors are recoverable. Invite links contain the room code only.

## Limits

- Bind only to IPv4 loopback. Browser origins are limited to HTTP localhost and 127.0.0.1 on ports 8080 and 8081. Local command-line probes may omit Origin.
- Allow 64 concurrent sockets. Accept text JSON up to 4 KiB, with a burst of 16 messages and refill of 10 per second. These limits cover handshakes, clock probes and lobby commands.
- One transport heartbeat checks all connections every 15 seconds. Closing the service requests graceful disconnects and bounds the wait for stalled peers.
- The staging suite checks the asset list, origin policy, ranked rejection and shutdown on loopback. Follow [the staging guide](deploy/README.md) to check the proxy and certificates before inviting players. Public accounts and public ranked play are unavailable.

## Racing

Choose Campaign, Classic, Mixed or a 15-minute Trials run. The host can use Weekly Cup to select three Campaign rounds. The starting course changes on Monday at midnight UTC.

The lobby suggests your profile nickname. Your chosen name and a small set of appearance fields are shared with the room when you join. The service filters cosmetic IDs through the game catalog. Profile levels and badges are decorative and unverified. The race never writes to solo saves.

After everyone confirms the course digest, a three-second countdown starts. Click for mouse control. Tab hides other runners, R respawns and Q forfeits. In Trials use Q to leave a branch and Shift + Q to forfeit. The standings use checkpoint count and crossing time or live Trials points. The connection indicator updates every four seconds. Outside Trials, finishing or forfeiting automatically follows another active racer. Press N to cycle cameras. Everyone votes to continue a Grand Prix or rematch.

For a local Sprint, open Ranked rehearsal in two tabs and choose different Test seats. Accept both offers within ten seconds. The local launcher enables an in-memory SQLite ledger on Node 24. Restarting clears it. The standalone and staging services disable the queue. Never expose test seats as public identities.
