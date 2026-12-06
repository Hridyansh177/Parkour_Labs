# Parkour Lab — Minecraft Java 1.18.1 browser beta

This package publishes the current Parkour Lab experience as a static website. It is a starting
point for BRIDGE LAB, not yet the complete bridging/PvP platform. Gameplay targets **Minecraft Java
Edition 1.18.1** movement, collision and block interaction only. There is no selectable 1.8.9
physics profile and no non-vanilla assist mode.

## Run locally

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run `npm test` to execute the physics, course, mechanics, training, library, editor, Technique
   Lab and HUD suites.
4. Run `npm start`, then open http://localhost:8080/ (set `PORT=3000` to change the port).

The game loads `src/physics.js`, `src/courses.js`, `src/training-courses.js` and
`src/technique-labs.js` as ES modules, and browsers block module loading from `file://`. Do not open
`index.html` by double-clicking it; use `npm start` (or any static server, such as `npx serve .`).

The page loads Three.js r128 from cdnjs, so an internet connection is required when opening the
game.

## 1.18.1 migration

- `src/physics.js` is a standalone 1.18.1 engine. The 1.8.9 assists were deleted: no wall jump, no
  ladder jump-off, no jump buffer, no sprint-slide override and no selectable profile.
- The 1.18.1 movement values are pinned by `tests/physics-tests.js`: walk `4.3172` b/s, sprint
  `5.6123` b/s, jump apex `1.252203`, airtime `12` ticks, `0.003` motion threshold, `0.6`
  `maxUpStep`, `0.6` sneak probe, `1.5` crouch pose, `3/16` ladder panel, `3/16` trapdoor slab.
- `src/mechanics.js` compiles ladders into real one-block climbable cells with a `3/16` collision
  panel, and trapdoors into 1.18.1-shaped slabs/plates. The drawn box is the collided box.
- On the first 1.18.1 load, saved progress and custom/published courses are reset once, because
  1.8.9 times and geometry are not comparable. Key bindings and display settings are kept.
  Courses themselves are preserved and revalidated; none were deleted for needing adjustment.
- The campaign, training and Technique Lab geometry was re-authored to whole-block units, and the
  library's stored witnesses were regenerated against the 1.18.1 engine. `npm test` passes all 906
  checks, including one start-to-finish witness replay per library course.
- See [`docs/mc-1.18.1-parity.md`](docs/mc-1.18.1-parity.md) for the source anchors and honest
  status (SOURCE / SIM / GAME / UNVERIFIED) and
  [`docs/real-client-validation.md`](docs/real-client-validation.md) for the real-client protocol.
  No rule is marked GAME yet: the current evidence is decompiled-source auditing plus deterministic
  simulation tests. `npm run trace` + [`docs/validation/`](docs/validation/README.md) hold the
  recorder/replay harness; a real 1.18.1 trace still has to be recorded.

## Training library

The main menu groups content by tab: **Campaign** (the 13-course progression), **Training** (15
focused drills, always unlocked), **Library**, **Technique Lab** and **My courses**. The training
tab filters by difficulty and technique, shows each drill's objective, and tracks a personal best
and completion per course.

- **Beginner (5):** Gap Basics, Sprint Launch, Diagonal Drift, Upward Bound, Ladder Ascent.
- **Intermediate (5):** Three-Block Line, Neo Intro, Corner Cut, Low Ceiling, Momentum Line.
- **Advanced (5):** Double Neo, Four-Block Window, Quad Run, Ice Chain, Final Mix.

Every drill has a checkpoint and drill metadata. Press **R** to return to the last checkpoint, **T**
to restart the whole course, and **Esc** for the pause menu. The training courses are separate from
the campaign, so campaign progression and saved progress are unchanged.

Technique coverage and honest limits:

- **4-block jumps** are real but run-up dependent. Four-Block Window uses long runways; Quad Run
  uses short fixed runways and four consecutive 4-block gaps. The `quad` tag is a training label;
  the registry marks `quad` unproven as a separate technique.
- **Neo / corner** drills use the verified airborne per-axis collision. The registry keeps these
  `unproven` because no real-client GAME evidence exists yet.
- **Ladder Ascent** practices the vanilla climb and top-out: hold Forward or Jump to climb, release
  to slide, Sneak to hold. There is no jump-off. The `ladder` technique is `unproven`, not blocked.

## Technique Lab

The **Technique Lab** tab turns the same 1.18.1 engine into 21 staged drills grouped into four
families:

- **Momentum Jumps (7):** the 3 + 1, the 4-block/1-block momentum pad, the 5 − 2 drop, a
  one-block take-off pad, a wall-constrained line, a diagonal, and a narrow landing.
- **Head Hitters (4):** straight and diagonal 2-high ceilings, a no-jump step-up, and a side-by-side
  clearance comparison.
- **Neo Jumps (6):** Z- and X-facing single, double and triple wall neos. Each is a 2-high wall, 1
  block wide, 1/2/3 blocks long, flush on a 1-wide line.
- **Recovery & Edge Control (4):** sneak edge guards, a backwards jump, a long landing and an ice
  stop.

Each lab has four stages. The first is a **Learn** briefing; the other three are playable:

1. **Learn** — goal, why it works, setup, an input sequence, execution notes and variations.
2. **Guided Practice** — the base environment with display-only rings, a target and a recommended
   yaw. The neo labs leave the yaw free (the HUD says "either side works") and describe the
   edge-and-jam setup instead. Physics is not touched.
3. **Free Practice** — the same setup with no markers.
4. **Mastery Challenge** — a harder variation of the setup with no markers.

Attempts, clears, success rate and best time are recorded per lab *per stage* in `pl_prog.labs`, so
guided and mastery results do not overwrite each other. **R** returns to the checkpoint, **T**
restarts the current stage, and **Esc** opens the lab-aware pause menu.

Lab runs use the same vanilla 1.18.1 input as every other mode. There is no jump buffer, double jump
or wall jump in any lab, and sprint is only kept where vanilla keeps it. Terms used by the drills are
defined explicitly in each briefing because they are not standardised:

- **3 + 1** — a 3-block gap with a 1-block rise.
- **4/1 momentum** — a 4-block gap launched from a 1-block-deep landing pad.
- **5 − 2** — a 5-block gap descending 2 blocks.
- **One-block momentum** — a take-off pad one block deep, leaving a single block of runway.
- **Single / double / triple neo** — a 2-high wall sitting on the line, 1 block wide and 1/2/3
  blocks long along travel.
- **Z-facing / X-facing** — which horizontal axis the line runs along.
- **Edge setup / jam** — strafe to the edge of the block before the wall, then press Sprint +
  Forward + Jump on the same tick with the view already angled outward around the corner.

Feasibility is checked by simulation in `tests/lab-tests.js`; see
[`docs/mc-1.18.1-parity.md`](docs/mc-1.18.1-parity.md) for what that does and does not prove.

## Menu tabs

| Tab | What it holds |
|---|---|
| Campaign | The 13-course progression (preserved and revalidated) |
| Training | 15 focused drills with technique filters (`src/training-courses.js`) |
| Library | 15 block-grid courses in three tiers, unlocked in order (`src/library-courses.js`, `src/block-grid.js`) |
| Remix | Endless seeded courses recombined from the campaign and training courses, with slabs and rule modifiers (`src/remix.js`) |
| Technique Lab | 21 staged drills in four families, with per-stage attempts, success rate and best time (`src/technique-labs.js`) |
| My courses | Courses you built and published in the Course Builder |

The tabs use separate id spaces, so progress and personal bests never collide. Lab statistics live
under `pl_prog.labs`; campaign and training records stay in `pl_prog.best` / `pl_prog.done`. The
**Library** courses are authored in integer block coordinates and compiled into the existing
`platforms`/`statics` schema. `tools/library-planner.js` and
`tests/fixtures/library-analysis.json` record one start-to-finish input sequence per course, which
`tests/library-tests.js` replays through the current physics. Regenerate after editing a library
course with `node tools/library-check.js --out tests/fixtures/library-analysis.json`. This is
simulation feasibility, not proof of vanilla parity.

## Remix (endless seeded courses)

The **Remix** tab builds a new course from a seed and a difficulty. The same seed, difficulty and
settings always give the same course, so a seed can be shared or replayed. Nothing here is new
physics: Remix only recombines geometry that the campaign and training courses already use.

How a course is made (`src/remix.js`):

1. Every step-based campaign and training course is cut into short segments that start right after
   a rest platform.
2. Segments for the chosen difficulty are picked with a seeded RNG and optionally **mirrored**,
   **nudged** (gap, width or offset by one block) and **slabified** (one platform becomes a half-block
   slab, and the next platform returns to the original level).
3. Segments are joined with rest platforms, a checkpoint in the middle, and a finish platform.
4. The whole course is **validated against the real engine**: schema, a per-step gap margin
   measured from the engine's own jump envelope, and a physics search that every consecutive platform
   pair has a reachable jump. A course that fails is discarded and the next deterministic attempt for
   the same seed is used, so a seed always maps to one valid course.

**Slabs** are half-block platforms (`height: .5`, `rise: ±.5`). 1.18.1 step height is 0.6, so a half-block
rise can be walked up, while a half-block drop or a mid-air landing on a slab is a different timing
from a full block. Eight authored slab segments (stairs, hops, narrow, ice, drops, 2.5-high ceilings,
climb) are the only hand-written geometry Remix adds.

**Rule modifiers** (enforced in the game loop through `runRules`): No sprint (courses are built from
walk-jumpable gaps only), No sneak, Time attack (finish under the Silver time), Three lives, No
checkpoints. Medal times scale with the modifiers. Each seed, setting and modifier combination has its
own id, so personal bests never collide.

Limits: Remix reuses existing pieces, so it reshuffles variety rather than inventing new obstacle
types. Courses are checked for physical reachability, not for how fun or fair a jump feels, and like the
rest of the engine they are verified against decompiled source and simulation, not a real 1.18.1 client.

## Course Builder (`editor.html`)

Open http://localhost:8080/editor.html (or use the link in the game menu). It is a level editor, not
a game mode.

- **Camera**: hold right mouse and drag to look; WASD fly, Space up, Shift down, Ctrl faster, wheel
  dollies.
- **Build mode**: left click places the selected block on the face you point at (or the y=0 grid);
  right click removes a block or marker. **Select mode**: click toggles a block, Shift+click adds.
- **Selection**: Ctrl+C / Ctrl+V (pastes at the pointed cell), Ctrl+D duplicate, R rotate 90
  degrees, arrow keys / PageUp / PageDown move, Delete removes, Esc clears. Ctrl+Z / Ctrl+Y undo and
  redo (100 steps).
- **Palette**: searchable, six categories. Only the engine's surfaces exist (stone, ice, slime);
  other blocks are normal-friction full blocks that differ by colour only. Parkour blocks: **Player
  spawn** (exactly one), **Checkpoint** (numbered in placement order), **Finish**.
- **Markers / boundary / sections**: Section and Technique markers compile to non-solid signs; a
  boundary box respawns you when left; new blocks join the selected section.
- **Courses**: create, name, describe, set difficulty, duplicate, delete and reopen drafts
  (`localStorage pl_drafts`). **Publish** copies the compiled course to `pl_published`, which fills
  the **My courses** tab.
- **Playtest** runs the real `index.html` game in an overlay (same controller, physics and
  collision). Pause, then **Back to editor** keeps unsaved work.
- **Export / Import** use the compiled course JSON, which embeds an `editor` block with the integer
  voxels so it reopens for editing.

Files: `src/editor-model.js`, `editor.html`, `tests/editor-tests.js`.

## Publish with GitHub Pages

1. Create a public GitHub repository (for example `bridge-lab`).
2. Upload the contents of this folder to the repository root. Make sure `index.html` is at the
   root, not nested inside another folder.
3. Open the repository Settings → Pages.
4. Under Build and deployment, choose Deploy from a branch.
5. Select `main` and `/(root)`, then Save.
6. Wait for GitHub Pages to finish deploying. The public URL will be shown in Settings → Pages.

## Current scope and limitations

- The playable page is the existing Parkour Lab Three.js game.
- `index.html` imports `src/physics.js`, `src/courses.js`, `src/training-courses.js` and
  `src/technique-labs.js`; they are the single source of truth for movement physics and course
  data, and `npm test` exercises the same code the game runs.
- `npm test` runs the physics, course, mechanics, training, library, editor, Technique Lab,
  practice-HUD and trace-harness suites. Passing tests are useful regression checks, not proof of
  exact Minecraft Java parity. See [`docs/mc-1.18.1-parity.md`](docs/mc-1.18.1-parity.md) for what
  is source-verified, simulation-tested, or still unverified, and
  [`docs/real-client-validation.md`](docs/real-client-validation.md) for the real 1.18.1 client
  test plan. `npm run trace` drives the trace harness; `docs/validation/` holds the recorder
  reference and, once recorded, real-client evidence.
- The campaign, training and Technique Lab sets were re-authored to whole-block gaps, widths,
  rises and shifts for 1.18.1. Odd-width platforms stay centred on their lane, so their world-space
  edges can fall on half-block boundaries; the platform itself is still a whole number of blocks.
  Vanilla half-block shapes are kept where the drill needs them: the no-jump drill uses a bottom
  slab (0.5 rise), and ladders/trapdoors use their real 3/16 collision panels. The original 1.8.9
  tuple data is retained only as frozen adapter-test input. No course was deleted.
- This package does not yet contain the voxel block-placement/bridging system, PvP system,
  accounts, cloud saves, or global leaderboards.
- The page uses localStorage for local settings/progress.

## Project structure

- `index.html` — static website entry point
- `src/physics.js` — pure deterministic 1.18.1 movement/collision engine
- `src/courses.js` — the 13 campaign courses (named-property format) and the public course API
- `src/remix.js` — seeded Remix generator, slab segments, rule modifiers and the reachability validator
- `src/training-courses.js` — the 15 focused training drills, technique tags and drill metadata
- `src/technique-labs.js` — the 21 Technique Lab drills, learn briefs, guided hints and
  base/mastery course compilers
- `src/course-builder.js` — course schema documentation, validation and geometry builder
- `src/course-legacy.js` — adapter for the original positional tuple format
- `src/mechanics.js` — runtime for interactive course objects (ladder cells/panels, trapdoor
  state/shapes/interaction)
- `src/techniques.js` — technique vocabulary (ids, families, prerequisites, readiness)
- `src/dev-courses.js` — the Mechanics Lab training course (shown only at `/?dev`)
- `tests/physics-tests.js` — 1.18.1 physics regression checks
- `tests/mechanics-tests.js` — ladder, trapdoor, head-hitter and Mechanics Lab tests
- `tests/course-tests.js` — course schema and geometry tests
- `tests/training-tests.js` — training-library tests
- `tests/library-tests.js` — block-grid library and witness-replay tests
- `tests/lab-tests.js` — Technique Lab tests
- `tests/remix-tests.js` — Remix determinism, validity, mirror, slab and modifier tests
- `tests/trace-tests.js` — trace parser/replayer self-tests (synthetic, not real-client evidence)
- `tests/technique-probes.js` — technique feasibility report (`npm run probes`); not a pass/fail
  suite
- `tools/client-trace.js` — real-client JSONL trace parser, scenario replay and comparison
- `docs/validation/` — recorder reference and real-client session/trace archive
- `scripts/serve.js` — minimal local static server (`npm start`)
- `package.json` — `test`, `probes`, `trace` and `start` commands

## Advanced mechanics (course-data driven)

Open http://localhost:8080/?dev to add the **Mechanics Lab** (one station per mechanic) to the
course list.

- **Ladders** (`volumes: [{kind:'ladder', x,y,z,width,depth,height, facing}]`): a vanilla ladder
  column. Face the wall and hold Forward or Jump inside the cell to climb at the vanilla rate (0.2
  impulse, ≈0.1176 blocks/tick after gravity); releasing the keys slides down at the 0.15 blocks/tick
  clamp; Sneak holds position. There is **no jump-off** in 1.18.1. Climbing to the top steps you onto
  the ledge.
- **Head-hitters**: `kind:'ceiling'` obstacles/statics are ordinary solids; jumps are cut off at the
  underside.
- **Trapdoors** (`interactives: [{kind:'trapdoor', id, x,y,z, hinge, half?, state, width?, depth?,
  thickness?}]`): a standard trapdoor is 1 x 1 blocks and 3/16 thick. `half:'bottom'` (default) or
  `'top'` selects the 1.18.1 `HALF`; closed = a horizontal slab, open = a full-block-height 3/16
  plate on the hinge side. Both states are solid and the box that is drawn is the box that collides.
  Look at one and press **E** (rebindable, "Interact") to toggle it; there is a prompt, a short
  cooldown, and it will not toggle onto the player.
- **Wall jumps removed**: `surface:'wall-jump'` is accepted for legacy course data but behaves as a
  plain wall. There is no launch, hint or cooldown.
- **Signs and arrows** (`decor: [{kind:'sign', x,y,z,width,height,facing,title?,lines},
  {kind:'arrow', from, to, color?}]`): visual-only instructions and direction markers; never solid.
- Every mechanic object accepts `enabled:false` to turn it into plain decoration/geometry.
