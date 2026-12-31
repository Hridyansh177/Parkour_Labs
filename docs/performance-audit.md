# Parkour Lab performance audit

Baseline commit d210673. Local headless Chrome, Intel HD Graphics 620 via ANGLE D3D11, default settings, isolated profile. Stationary spawn views, 15 warm-up frames and at least 2.1 seconds per sample. FPS uses browser frame timestamps independently of the HUD. The p95 column is the 95th percentile frame interval, rounded to milliseconds. Calls and triangles are renderer counters at the end of each sample.

| View | 940x540 FPS | p95 ms | Calls | Triangles | 1920x1080 FPS | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dockside Dash | 60 | 17 | 18 | 2,724 | 59 | 19 |
| Marathon | 60 | 17 | 25 | 1,928 | 60 | 18 |
| Trials practice 11 | 60 | 17 | 13 | 50,764 | — | — |
| The Final Tower | 60 | 17 | 25 | 180,208 | 38 | 50 |
| Brook Bend | 60 | 17 | 12 | 2,120 | — | — |
| Classic Nightmare seed 1 | 60 | 17 | 31 | 6,980 | — | — |
| Mixed Nightmare seed 1 | 60 | 17 | 45 | 9,516 | — | — |

The table uses the complete small-buffer run before the fixes and the short 1080p check after the fixes. The latter forced the drawing buffer and aspect ratio in the test harness. The longer 1080p run timed out. Background test activity overlapped the short run. Treat these as screening results, not a controlled before/after speed comparison. An earlier partial small-buffer run measured 53 FPS on the tower. The tower is the priority for a quiet-machine GPU profile. Compare identical views at both resolutions and measure opaque versus transparent pass costs before changing batching. The geometry count alone does not establish the cause.

## Findings and changes

- Returning to Dockside three times after warming other modes yielded 19 geometries and 15 textures each time. The last two tower visits reported 29 and 15. This short check found no monotonic growth in these counters. It does not measure heap or GPU bytes.
- Removed eight inactive Cloudcatcher modules from the release graph (134 to 126 files). They remain in the source tree for local development. This saves requests on first opening Trials, not during every frame.
- The FPS meter now starts a fresh sample after inactive time. Previously the first sample could include time spent paused or hidden.
- Trials tile queries append to the supplied result array. Ground lookups avoid allocating and spreading one array per tile. Collision bounds and iteration order are unchanged.
- Multiplayer review covered update cadence, remote rendering and bounded snapshot history. No live race, player input automation, custom map stress test, or extended memory soak was performed. No render quality, artwork, course, simulation or network tuning was applied.

## Trials renderer follow-up

The renderer now skips opaque full cubes surrounded on all six sides by full opaque neighbours in the same static batch. This runs during dense tile construction only. The source map, physics, transparency, animation, and detail settings are unchanged. A prototype using individual visible faces reduced triangles further but cost 12 extra calls at the tower and produced larger pixel differences, so it was discarded.

The Final Tower window drops 4,058 enclosed instances before frustum culling. At 1080p, stationary spawn comparisons in one isolated Chrome session on Intel HD Graphics 620 gave these results.

| Practice start | Original triangles | New triangles | Draw calls before and after |
| --- | ---: | ---: | ---: |
| Final Tower | 180,208 | 132,184 | 25 |
| Challenge 11 | 50,764 | 40,240 | 13 |
| Hard ending 2 | 24,112 | 22,900 | 22 |

Compared four camera angles at each start using RGBA readback. The tower spawn matched exactly. Across all 12 views, six were identical and the rest differed by 1–5 pixels per 2,073,600, at most 9/255 in any channel. Repeating the original render gave zero differences. This is near parity, not an exact match in every view.

After warm-up, four 2.5-second tower samples in original / optimized / optimized / original order measured 47 / 42 / 48 / 43 FPS. Mean FPS was 45 in both configurations. The reduction in submitted geometry is repeatable. A sustained FPS gain has not been established. These fixed-camera checks do not measure moving gameplay or live multiplayer.
