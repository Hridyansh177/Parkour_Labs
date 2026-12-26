# Parkour Lab multiplayer

**Local multiplayer beta** | [Launch roadmap](docs/ROADMAP.md) | [Current architecture](docs/ARCHITECTURE.md)

Play with friends without an account, or queue for a competitive match with a persistent rating. Both paths use the same movement, course definitions and server-verified results. The [local service](multiplayer/README.md) supports private rooms, lobby settings, invitations and short reconnects on one computer. Race simulation, private matches and local ranked rehearsal are implemented. Public hosting and rated matchmaking are pending. The following sections describe the target experience.

## Two ways to race

| Decision | Private rooms | Ranked |
| --- | --- | --- |
| Entry | Guest nickname or account, invite link or six-character room code | Signed-in account, solo queue |
| Players | 2–8 friends | Start with 1v1 Sprint |
| Courses | Host picks an official route or Remix seed, then Trials when ready | Server picks from a versioned pool of reviewed Campaign routes |
| Settings | Sprint, multi-round Grand Prix or Trials. Host can choose Remix modifiers | Fixed rules, same course for both, no modifiers or practice points |
| Results | Room standings and rematch votes. Never changes rating | Persistent match history, rating change and queue again |
| Leaving | Rejoin within 15 seconds. Lobby host transfers automatically | Same grace period. A live match continues and an expired seat forfeits |

The two paths are the product decision. Room size, ranked format, timers and rating constants are proposed defaults for playtesting. A private room cannot be converted into a ranked match. Friends can race on ranked settings without risking their ratings.

### Player flow

**Private** — Multiplayer → Create room → choose rules → copy invite → friends join → ready up → race → results → rematch or change course. Show the course, seed, difficulty, modifiers, connection quality and ready status before the start. Joining by link still requires choosing a name. A guest name is unique within a room.

**Ranked** — Multiplayer → Ranked → sign in → choose region → find opponent → both accept → load → countdown → race → results. Show the opponent, route, time limit and stakes before racing. Results show the winning time, a finish gap or last common split, rating before and after, and a reason for any forfeit or void. Offer Queue again and a separate unranked invite. No instant rated rematch against a chosen opponent.

**In a run** — Keep the current HUD. Add placement and the gap at the last checkpoint both runners crossed. Show a dash when routes diverge. Use an optional compact standings view for larger rooms. Remote runners have names, fade near the camera and can be hidden. They never collide with players or intercept interactions. Finished racers may spectate from the same snapshot stream.

## Race contract

One server process owns a match from countdown through finalization. A match has an immutable ID and ruleset. Each round gets a fresh ID, even on the same course.

```text
Private lobby ───────┐
                     ├─ Loading → Countdown → Racing → Results
Ranked queue → Accept┘      │                   │          ├─ Private lobby
                            └─ Cancel           └─ Void    └─ Ranked queue
```

1. **Form.** In private rooms the host can remove players or change rules in the lobby. Edits clear readiness. If the host leaves, promote the longest-connected eligible member. Lock the roster and settings before loading. Late private arrivals wait for the next round. Ranked has no player host.
2. **Load.** Send the course manifest and wait for every racer to report a matching build and course digest. Timeout after 30 seconds. Return private players to the lobby or requeue the ready ranked player. No rating change before the start. Repeated queue dodges get a cooldown.
3. **Count down.** Announce a start tick at least three seconds ahead. Keep simulation at spawn until then. Looking around is allowed. Discard pre-start actions and sample held movement for the first legal tick.
4. **Race.** The server runs 20 ticks per second. Every racer starts at the same tick, even if standing still. The first step completes at start + 1. Record elapsed ticks as completed tick minus start tick. Resolve all racers on a tick before declaring the winner. Accept a legal finish on the last tick before expiry is applied.
5. **Recover.** R returns to the last legal checkpoint. T returns to spawn with checkpoint progress reset and the race clock still running. Neither resets lives or restores spent rewards. Disable manual practice, local time controls and replay seeking. Esc releases the mouse and clears held input. The online clock keeps running.
6. **Finish.** Freeze each result once. A ranked Sprint ends after resolving the first finishing tick, including ties. Record an unfinished opponent as still racing at the winning tick, with the last common split instead of an invented finish gap. In private Sprint, let others finish until the room deadline. Results stay visible until an explicit next action. T on results must never silently enter a new ranked queue.

### Scoring

- **Sprint** uses ascending finish ticks. Equal ticks share place. Proposed cap is 180 seconds for ranked and a configurable private limit. A stricter course modifier wins. A player who runs out of lives is DNF. A timeout with no finishers is a draw in ranked.
- **Grand Prix** defaults to three private Sprints. Award 8, 6, 5, 4, 3, 2, 1, 0 points by place. Ties split the occupied points equally. DNFs score zero. Sum points, then compare wins, then share the final place.
- **Trials** uses the existing 900-second medal race. Start everyone together and keep each player's medal ledger, bonus recovery and ending checkpoints independent. Preserve free ending switches. Timeout keeps earned points at ×1. Highest final score wins. Equal scores share place.
- Keep player-changing objects such as trapdoors private to each runner. Timed scenery follows a shared server beat. Obstacles needs isolated wool worlds and a reviewed assistance policy before online racing. Custom maps need a separate validation plan. Both stay available solo.

## Ranked integrity

Start with one population per region and ruleset. Avoid splitting a small launch population across many queues. Initially use approved, replay-tested Campaign courses with reviewed shortcuts, start poses and respawns. Publish the rotation. No host-selected seeds, cosmetics with gameplay effects, input assists that change the rules, or locally imported rank. Evaluate Remix and Trials in separate rating pools only after sufficient participation and fairness testing.

**Provisional rating policy.** Use a two-player Elo model, starting at 1000. Expected score is `1 / (1 + 10 ** ((opponent - player) / 400))`. Apply `round(24 × (actual - expected))` to one player and the exact opposite to the other. A win scores 1, a tie 0.5 and a loss 0. Equal-rated opponents gain or lose 12 for a decisive match. Mark the first ten rated matches provisional. Show a numeric rating before introducing rank tiers.

- Match within the selected region, prioritizing connection quality and similar ratings. Start within 100 points, widen by 50 every 15 seconds up to 300. Offer continued waiting or casual play. Avoid immediate repeats where possible.
- One live ranked seat per account. Require both accepts within 10 seconds. An explicit leave after start forfeits. Disconnected racers stay in simulation with neutral input and may reclaim their own seat for 15 seconds. Finishing first still wins during that window. If both are disconnected, wait for recovery or expiry of both windows before voiding a double abandonment. If one returns after the other seat expires, the returning player wins by forfeit. Record it for abuse review.
- A server crash, inconsistent course, failed simulation or unrecoverable clock drift voids the match. No rating change. Journal a verified finish durably before announcing it. A database outage after a valid finish leaves the result pending. Retry the same durable result, never rerun the race to calculate a different winner.
- Store the match, both results and both rating ledger entries in one transaction under a unique match ID. Lock account rows consistently. Repeated finalization returns the stored result. A queue cannot begin another rated match while a prior result is unresolved.
- Inspect repeat pairings, forfeits and suspicious input patterns before applying sanctions. Store a short-lived server input trace and version manifest for disputed ranked matches. Publish retention and appeals rules before launch. Server authority can validate movement but cannot prove a human supplied every input.

## Boundaries and implementation

```text
Browser
  Solo game ── existing local saves, ghosts and optional board
  Multiplayer UI ── prediction, snapshots, remote runner pool
          │ HTTPS session + WSS /v1/play
          ▼
Node.js race service (ws)
  Rooms / matchmaking → match owner → shared simulation per racer
          │                         → bounded result journal
          ▼
PostgreSQL (accounts, rated matches, rating ledger, seasons)
```

Load multiplayer code on opening Multiplayer. Connect only on explicit join, create or queue. Closing the mode releases sockets, listeners, timers, snapshots and remote meshes. Do not require the race service for solo startup. The current Three.js CDN dependency still applies.

Keep the dedicated service outside the public browser build. Use a separate package and lockfile. Start with one process, in-memory rooms and a monotonic clock. Add PostgreSQL before rated play. Add a shared queue and room directory only when multiple owners are measured to be necessary. Route a match to a single owner. Keep database writes and course generation off the tick path.

| Existing code | Multiplayer integration |
| --- | --- |
| [Physics](src/physics.js), [mechanics](src/mechanics.js) | Import the same physics tick, profile, interaction checks, cooldowns and collision runtime on both sides. No changes to acceleration, sprint, sneak, jump or friction. |
| [Current game loop](index.html) | Extract input normalization, tick order, landing checks, fall handling and respawn pose into a DOM-free adapter. Keep sound, camera, UI and save effects on the client. Prove solo replay parity before switching callers. |
| [Course builder](src/course-builder.js), [Classic](src/remix.js), [Mixed](src/mixed.js), [rules](src/remix-rules.js) | Build the course once per manifest in a worker. Cache immutable definitions. Allocate separate mutable worlds. Preserve allowed shortcuts and actual checkpoint rules. HUD progress never decides a finish. |
| [Trials](src/mcc28.js) | Use createRace per racer and share immutable map data. Derive elapsed time and rhythm from the match clock. Never let browser frame time drive online results. Benchmark memory before increasing room size. |
| [Third person](src/third-person.js), [round resources](src/round-resources.js) | Pool remote models, reuse materials, update labels at a capped cadence and omit remote shadows at low detail. Keep remote runners outside collision and ray targeting. |
| [Current board](scripts/boards.js), [profile](src/profile.js), [progression](src/progression.js) | Existing board times are self-reported. Keep them separate from verified standings. No import of local XP, bests or backups into ranked. Online races do not call the solo finish payout path. |

### Course manifest

Send protocol version, compatible simulation build, mode, course ID, content revision, rules version, tick rate, time cap and a digest of canonical compiled gameplay data. For Remix include style, generator revision, seed as a string, difficulty, mirror, slabs, jitter, randomObstacles, fullRun and normalized modifiers. Include spawn orientation, collision geometry, trigger order, devices, checkpoints and finish rules in the digest. Exclude scenery, textures and personal settings. A digest mismatch blocks loading. The server always builds its own course.

## Protocol v1

Start with bounded JSON messages. Require a version and type. Scope race messages to match and round IDs, and player identity to the authenticated connection. Reject unknown fields, nonfinite numbers, unsupported builds, stale rounds and invalid state transitions. Use request IDs for commands and monotonic sequence numbers for inputs. Never accept client-supplied positions, times, medals, scores or match winners.

| Direction | Messages | Required behavior |
| --- | --- | --- |
| Client → server | hello, resume, ping | Negotiate version, restore a seat or estimate server clock offset. |
| Client → server | createRoom, joinRoom, setRules, ready, kick, start, leave | Validate membership, host permissions, capacity and lobby revision. |
| Client → server | queue, accept, cancelQueue | Check account eligibility and bind each acceptance to one offer. |
| Server → client | welcome, roomState, offer, manifest, countdown | Send authoritative roster, settings, deadlines and start tick. |
| Client → server | loaded, input | Confirm digest. Send held controls and ordered actions for one target tick. |
| Server → client | snapshot, checkpoint, result, error | Include server tick, own input acknowledgement and current state. Results include final or pending status and reason. |
| Both | rematchVote, rematchState | Collect private votes. Create a fresh round only for confirmed racers. |

Example Sprint input, with angles in radians and a sequence number local to the round

```json
{"v":1,"type":"input","matchId":"m42","roundId":"r1","seq":81,"tick":1081,"held":["f","sprintKey"],"yaw":0.31,"pitch":-0.12,"actions":["jump"]}
```

Use held inputs for forward, back, left, right, sprint, sneak and held jump. A jump action is a one-tick tap. Use, checkpoint respawn, restart and Trials leave-path are edges applied once. Resolve key bindings locally. Derive sprint permission and movement options from the ruleset. Process at most one movement step per racer per server tick.

- **Timing.** Estimate clock offset with several ping samples. Start with a shared two-tick input lead for the room. Predict locally as soon as the player presses a key. Buffer valid inputs up to six ticks ahead. Drop late or duplicate frames without rewinding results. If a frame is missing, repeat movement axes for at most two ticks, release actions, then use neutral input. Tune the lead against measured latency before ranked rollout.
- **Reconciliation.** Send snapshots at 10 Hz initially. Include the last processed input sequence, pose, velocity, grounding, jump cooldown, sprint state, checkpoint, device state and every other field needed to resume the same physics tick. Serialize stable collider IDs instead of object references. Restore the acknowledged server state, discard stale inputs and replay remaining ticks once without replaying effects or rewards. Smooth small visual errors only. Snap on respawn.
- **Remote players.** Interpolate from a bounded snapshot buffer about 100 ms behind. Clear history on teleport. Freeze stale runners instead of predicting a finish. Drop obsolete unsent snapshots under backpressure. Preserve result and control messages.
- **Recovery.** Issue a short-lived reconnect credential bound to seat, session and match. Rotate it on successful recovery and retire the older connection. Restore the full state and current tick. Reject expired seats. A lobby invite cannot reclaim a live seat.
- **Service controls.** Enforce allowed origins, authenticated sessions for ranked, message size limits and per-session join and input budgets. Use random room codes with expiry and throttled guesses. Render nicknames as text. Keep credentials out of URLs and logs. Omit free-text chat at launch.

## Delivery gates

| Phase | Ship when |
| --- | --- |
| 0 · Design | The two flows, simulation boundary, protocol, scoring and test gates are documented here. |
| 1 · Foundation | A standalone Node service exposes health and version negotiation. Two local test clients connect, exchange clock samples and disconnect cleanly. Invalid versions fail clearly. Solo opens no sockets. |
| 2 · Private rooms | Guests can create, invite, ready up, migrate host and rejoin. Test capacity, stale commands and simultaneous joins. |
| 3 · Simulation | Two clients replay the same course inputs through the server and prediction adapter. Check trajectories, devices, shortcuts, falls and finish ticks against existing replays. |
| 4 · Rendering | Eight racers can see or hide one another without changing collisions. Repeated joins and departures release resources. |
| 5 · Race lifecycle | Countdown, same-tick draws, timeouts, reconnect, spectating and rematches work. Duplicate results cannot award twice. |
| 6 · Friends beta | Campaign and both Remix styles pass manifest, seed and version tests. Run private Sprint and Grand Prix with real friends. |
| 7 · Trials | Verify all 37 practice routes against synchronized beats, independent medals, switching endings and the 900-second cutoff. |
| 8 · Competitive rehearsal | Use test accounts and a disposable rating ledger. Exercise queue dodges, abuse limits, duplicate writes, disconnects, server failure and replay review with no public rating changes. |
| 9 · Production | Deploy versioned containers, health checks, encrypted transport, database backups and restore tests. Drain live rooms before upgrades. Support rollback and independent ranked shutdown. |
| 10 · Ranked | Open the reviewed Sprint pool after fairness and capacity checks. Monitor wait times, rematch frequency, disconnects, corrections and disputed finishes. Expand modes only after validation. |

### Performance and fairness targets

Measure these targets before launch. Compare identical builds, courses, graphics settings and hardware. Capture median and p95 frame time, server tick time, memory, bytes per player, queue age, correction distance and input lateness.

- Solo has zero multiplayer connections, polling or remote scene objects. Run the existing full suite and resource tests before and after simulation extraction.
- Target under 5% additional p95 client frame time with seven visible opponents. Compare 1, 2, 4 and 8 runners at 720p and 1080p, including a low-end laptop. Repeat after 20 rematches.
- Maintain 20 TPS with a proposed p99 simulation budget of 25 ms per 50 ms tick under supported load. Ramp room count until a budget fails and publish the measured safe capacity. Never skip physics steps to catch up.
- Replay equal inputs from different frame rates under 0, 50, 100 and 200 ms round-trip latency, jitter, stalls and disconnects. Require matching outcomes for identical accepted inputs. Measure how often network conditions change accepted inputs before enabling ranked.
- Test a finish on the deadline, both players finishing on the same tick, an unready player, two concurrent reconnects, a duplicate results delivery, a failed database commit and a server restart. Verify the ledger and the explanation shown to each player.

Pending launch work includes persistent authenticated accounts, replay review, durable failure recovery, real network and GPU measurements, deployment and public pool approval.
