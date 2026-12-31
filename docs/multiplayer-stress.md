# Private-room network check

Tested the race-3 service from one computer against the Singapore Render deployment. Each size ran one private Dockside Dash session. All seats used separate WebSockets, the game clock sampler, course digest, prediction and reconciliation. The probes sent movement at normal game rates. Each seat sampled eight application round trips and observed the first 160 server ticks (eight seconds). The first run checked two seats. After a delayed socket cleanup, the harness waited for idle health before running the remaining sizes.

| Seats | RTT median / p95 ms | Same-tick arrival spread p95 ms | Update gap p95 / max ms | Shared ticks out of 80 expected updates | Prediction corrections |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 112.2 / 131.0 | 29.3 | 109.0 / 150.6 | 79 | 0 |
| 3 | 100.9 / 128.8 | 17.3 | 105.2 / 115.3 | 80 | 0 |
| 4 | 97.9 / 130.4 | 30.8 | 108.6 / 119.5 | 80 | 0 |
| 5 | 107.2 / 183.6 | 37.6 | 105.3 / 202.1 | 80 | 0 |
| 6 | 97.3 / 130.6 | 152.3 | 108.8 / 439.4 | 80 | 0 |
| 7 | 114.3 / 126.3 | 27.1 | 108.6 / 229.5 | 79 | 0 |
| 8 | 109.1 / 124.1 | 39.0 | 112.2 / 317.5 | 79 | 0 |

All rooms agreed on the server start tick and round ID. All 557 common updates had identical public player state across recipients. Spread measures elapsed time between the first and last receipt of a shared update on this machine. A large gap can make remote players stutter even when state agrees. The server may combine ticks during catch-up, so 79 updates alone does not prove packet loss.

## Local checks

The first loopback test ran clients and server on the same event loop. At eight clients it received only 52 common updates with 96 corrections. The harness now forks a separate local server. Retesting eight seats gave 80 common updates, 1.7 ms median RTT and no corrections. Seven seats also showed no corrections. Five seats saw three corrections and a 71 ms maximum event-loop delay. There were no shared-state disagreements. Local contention and run-to-run variability limit comparisons.

## Reproduction

Run `node multiplayer/stress.js` from the project root after installing multiplayer dependencies. Append space-separated counts (for example `6 8`) to select rooms. The explicit `--live` option contacts Render and checks for zero active connections between rooms. The harness is separate from the browser release and normal service startup.

This is a short transport and prediction test. It does not measure browser FPS, remote interpolation on different devices, full race finishes, long sessions, multiple simultaneous rooms or cross-region fairness.

## Repeat runs

| Seats | RTT median / p95 ms | Spread p95 ms | Update gap p95 / max ms | Shared updates | Corrections |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 109.3 / 135.8 | 358.5 | 108.2 / 571.7 | 79 | 0 |
| 8 | 119.1 / 129.6 | 34.5 | 108.8 / 123.3 | 80 | 0 |

The six-seat gap recurred. The client's maximum event-loop interval in that run was 28 ms, much shorter than the update gap. The eight-seat repeat was smoother. Across all nine live runs, 716 shared updates agreed. The final health check returned zero connections. Capture per-client arrival timelines on separate networks before attributing the spikes to server load or changing interpolation.
