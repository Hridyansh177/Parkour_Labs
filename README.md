# Parkour Lab — public browser beta

This package publishes the current Parkour Lab experience as a static website. It is a starting point for BRIDGE LAB, not yet the complete bridging/PvP platform.

## Run locally

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run `npm test` to execute the physics, course, mechanics and training test suites.
4. Run `npm start`, then open http://localhost:8080/ (set `PORT=3000` to change the port).

The game loads `src/physics.js`, `src/courses.js` and `src/training-courses.js` as ES modules, and browsers block module loading from `file://`. Do not open `index.html` by double-clicking it; use `npm start` (or any static server, such as `npx serve .`).

The page loads Three.js r128 from cdnjs, so an internet connection is required when opening the game.

## Training library

The main menu has two tabs: **Campaign** (the 13-course progression) and **Training** (15 focused drills, always unlocked). The training tab filters by difficulty and technique, shows each drill's objective, and tracks a personal best and completion per course.

- **Beginner (5):** Gap Basics, Sprint Launch, Diagonal Drift, Upward Bound, Ladder Ascent.
- **Intermediate (5):** Three-Block Line, Neo Intro, Corner Cut, Low Ceiling, Momentum Line.
- **Advanced (5):** Double Neo, Four-Block Window, Quad Run, Ice Chain, Final Mix.

Every drill has a checkpoint and drill metadata. Press **R** to return to the last checkpoint, **T** to restart the whole course, and **Esc** for the pause menu. The training courses are separate from the campaign, so campaign progression and saved progress are unchanged.

Technique coverage and honest limits:

- **4-block jumps** are real but run-up dependent. Four-Block Window uses long runways; Quad Run uses short fixed runways and four consecutive 4-block gaps. The `quad` tag is a training label; the registry still marks `quad` unproven as a separate technique.
- **Neo / corner** drills use the verified airborne per-axis collision. The registry keeps these `unproven` because no real-client GAME evidence exists yet.
- **Ladder Ascent** practices the ladder climb and top-out only. The non-vanilla jump-off push is not required, so the course is not tagged `ladder`; that technique stays `blocked`.

## Menu tabs

| Tab | What it holds |
|---|---|
| Campaign | The 13-course progression (unchanged) |
| Training | 15 focused drills with technique filters (`src/training-courses.js`) |
| Library | 15 block-grid courses in three tiers, unlocked in order (`src/library-courses.js`, `src/block-grid.js`) |
| My courses | Courses you built and published in the Course Builder |

The tabs use separate id spaces (43 unique ids), so progress and personal bests never collide. The **Library** courses are authored in integer block coordinates and compiled into the existing `platforms`/`statics` schema; `tools/library-planner.js` and `tests/fixtures/library-analysis.json` record one start-to-finish input sequence per course, which `tests/library-tests.js` replays through the current physics. Re-generate after editing a course with `node tools/library-check.js --out tests/fixtures/library-analysis.json`. This is simulation feasibility, not proof of vanilla parity; see `docs/mc-1.8.9-parity.md` for known engine differences.

## Course Builder (`editor.html`)

Open http://localhost:8080/editor.html (or use the link in the game menu). It is a level editor, not a game mode.

- **Camera**: hold right mouse and drag to look; WASD fly, Space up, Shift down, Ctrl faster, wheel dollies.
- **Build mode**: left click places the selected block on the face you point at (or the y=0 grid); right click removes a block or marker. **Select mode**: click toggles a block, Shift+click adds.
- **Selection**: Ctrl+C / Ctrl+V (pastes at the pointed cell), Ctrl+D duplicate, R rotate 90 degrees, arrow keys / PageUp / PageDown move, Delete removes, Esc clears. Ctrl+Z / Ctrl+Y undo and redo (100 steps).
- **Palette**: searchable, six categories. Only the engine's surfaces exist (stone, ice, slime); other blocks are normal-friction full blocks that differ by colour only. Parkour blocks: **Player spawn** (exactly one), **Checkpoint** (numbered in placement order), **Finish**.
- **Markers / boundary / sections**: Section and Technique markers compile to non-solid signs; a boundary box respawns you when left; new blocks join the selected section.
- **Courses**: create, name, describe, set difficulty, duplicate, delete and reopen drafts (`localStorage pl_drafts`). **Publish** copies the compiled course to `pl_published`, which fills the **My courses** tab.
- **Playtest** runs the real `index.html` game in an overlay (same controller, physics and collision). Pause, then **Back to editor** keeps unsaved work.
- **Export / Import** use the compiled course JSON, which embeds an `editor` block with the integer voxels so it reopens for editing.

Files: `src/editor-model.js`, `editor.html`, `tests/editor-tests.js`.

## Publish with GitHub Pages

1. Create a public GitHub repository (for example `bridge-lab`).
2. Upload the contents of this folder to the repository root. Make sure `index.html` is at the root, not nested inside another folder.
3. Open the repository Settings → Pages.
4. Under Build and deployment, choose Deploy from a branch.
5. Select `main` and `/(root)`, then Save.
6. Wait for GitHub Pages to finish deploying. The public URL will be shown in Settings → Pages.

## Current scope and limitations

- The playable page is the existing Parkour Lab Three.js game.
- `index.html` imports `src/physics.js`, `src/courses.js` and `src/training-courses.js`; they are the single source of truth for movement physics and course data, and `npm test` exercises the same code the game runs.
- `npm test` runs the 56-check physics script, the 101-check course script (schema, geometry regression, legacy adapter, technique tags/drill metadata), the 114-check mechanics script (ladders, head-hitters, trapdoors, wall jumps, source-verified constants and walk/sprint/diagonal speeds) and the 59-check training script (15 drills, metadata, geometry sanity, 4-block clearability and per-gap route feasibility). Passing tests are useful regression checks, not proof of exact Minecraft Java parity. See [`docs/mc-1.8.9-parity.md`](docs/mc-1.8.9-parity.md) for what is source-verified, tested in-game, or an approximation/assist, and [`docs/real-client-validation.md`](docs/real-client-validation.md) for the real 1.8.9 client test plan.
- This package does not yet contain the voxel block-placement/bridging system, PvP system, accounts, cloud saves, or global leaderboards.
- The page uses localStorage for local settings/progress.

## Project structure

- `index.html` — static website entry point
- `src/physics.js` — modular movement physics implementation
- `src/courses.js` — the 13 campaign courses (named-property format) and the public course API
- `src/training-courses.js` — the 15 focused training drills (5 Beginner / 5 Intermediate / 5 Advanced), technique tags and drill metadata
- `src/course-builder.js` — course schema documentation, validation and geometry builder (turns, vertical layouts, ceilings, walls, sections)
- `src/course-legacy.js` — adapter for the original positional tuple format
- `src/mechanics.js` — runtime for interactive course objects (ladder env, trapdoor state/interaction); physics for ladders and wall jumps lives in `src/physics.js`
- `src/techniques.js` — technique vocabulary (ids, families, prerequisites, readiness) used for course tags and future drills
- `src/dev-courses.js` — the Mechanics Lab training course (shown only at `/?dev`)
- `tests/physics-tests.js` — physics regression checks
- `tests/mechanics-tests.js` — mechanics tests; `tests/fixtures/physics-stage2.js` is the frozen pre-parity engine, kept only as a historical reference (no longer compared)
- `tests/course-tests.js` — course schema and geometry tests (`tests/fixtures/` holds the frozen Stage 1 geometry and the original tuple courses)
- `tests/training-tests.js` — training-library tests (metadata, overlap, technique coverage, head-hitter cap, ladder ascent, 4-block clearability)
- `tests/technique-probes.js` — technique feasibility report (`npm run probes`); not a pass/fail suite
- `scripts/serve.js` — minimal local static server (`npm start`)
- `package.json` — `test`, `probes` and `start` commands

## Advanced mechanics (course-data driven)

Open http://localhost:8080/?dev to add the **Mechanics Lab** (one station per mechanic) to the course list.

- **Ladders** (`volumes: [{kind:'ladder', x,y,z,width,depth,height, facing}]`): face the wall and hold Forward inside the ladder zone to grab it. Forward climbs at the vanilla rate (0.2 impulse, ≈0.1176 blocks/tick after gravity), releasing the keys slides down at the vanilla 0.15 blocks/tick clamp, Sneak holds position, Back pushes away and leaves the ladder, and Space jumps off away from the wall. Climbing to the top steps you onto the ledge.
- **Head-hitters**: `kind:'ceiling'` obstacles/statics are ordinary solids; jumps are cut off at the underside.
- **Trapdoors** (`interactives: [{kind:'trapdoor', id, x,y,z, hinge, state, width?, depth?, thickness?, openHeight?}]`): a standard trapdoor is 1 x 1 blocks and 0.1875 thick. Closed = a horizontal slab; open = the slab swung up about its hinge edge (`N/E/S/W`) into a thin vertical plate. Both states are solid and the box that is drawn is the box that collides. Look at one and press **E** (rebindable, "Interact") to toggle it; there is a prompt, a short cooldown, and it will not toggle onto the player.
- **Wall jumps** (`surface:'wall-jump'` on a wall/block/obstacle; shown purple with bright edges): jump at the wall, and while airborne and touching (or within 0.2 blocks of) it press Space again. You are launched up and away, keeping your sideways speed. A `[Space] WALL JUMP` hint appears when it is available. Short cooldown; consecutive wall jumps need a different wall (landing resets).
- **Signs and arrows** (`decor: [{kind:'sign', x,y,z,width,height,facing,title?,lines}, {kind:'arrow', from, to, color?}]`): visual-only instructions and direction markers; never solid.
- Every mechanic object accepts `enabled:false` to turn it into plain decoration/geometry.
