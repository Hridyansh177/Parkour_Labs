# Parkour Lab architecture map

Browser parkour trainer that reproduces **Minecraft Java 1.18.1** movement. Plain ES modules, **no build step, no runtime
dependencies** (Three.js is loaded from a CDN by `index.html` only). Node 18+ runs every test.

Run the game: `npm start` (serves http://localhost:8080). Run everything: `npm test`. One suite: `node tests/<name>-tests.js`.
Every suite prints `N passed, M failed` and exits non-zero on failure.

## Layering (who may import whom)

```
index.html / editor.html          (DOM + Three.js; the only files that touch the browser)
   │ imports
src/remix.js  src/patterns.js  src/practice-hud.js  src/mechanics.js
src/obstacle-run.js  src/obstacle-courses.js
   │ imports
src/hardness.js  (jump-tick measurement)      src/course-builder.js  (schema + geometry compiler)
src/physics.js  (pure engine)
```

Everything in `src/` is pure (no DOM, no Three.js) and deterministic. `physics.js` imports nothing. Keep it that way.
`src/remix.js` builds courses from `src/patterns.js`, and `patterns.js` reuses `routeReachable` from `remix.js`; that
pair is a deliberate cycle whose calls all happen at run time, so neither module may touch the other at top level.

## Core data shapes

**Solid record** (what `buildCourse(course).solids` returns and what physics collides with). All numbers in blocks.
`{ x, y, z, w, d, th?, t, kind, surface?, id?, color?, ... }`
- `x,z` = centre, `w` = size along X, `d` = size along Z, `y` = **TOP** surface, `th` = thickness (default 1, extends downward).
- `bounds(solid)` (in physics.js) = `[minX, maxX, minY, maxY, minZ, maxZ]` = `[x-w/2, x+w/2, y-(th||1), y, z-d/2, z+d/2]`.
- `t` is the surface/role tag physics and the game read: `'n'` stone, `'ice'`, `'slime'`, `'cp'` checkpoint, `'finish'`.
- `kind`: `'platform' | 'wall' | 'ceiling' | 'block'`.
- Collision is half-open in lookups (`x >= x0 && x < x1`) and strict in box overlap (touching is not a hit). Preserve both.

**Player state** `createState(x,y,z)`: `{x,y,z,vx,vy,vz,ground,on,sprint,jcd,pose,fallDistance,ladder,lastHit,lastMinor}`.
`on` is a **reference to the solid** the player stands on; the game reads `on.t` (checkpoint/finish/ice/slime). `pose` is
`'stand' | 'crouch' | 'swim'`.

**Physics call**: `tick(state, input, world, PROFILE, env)` with `input = {f,b,l,r,jump,sneak,sprintKey,yaw}`; mutates `state`,
returns events (`fell`, landing info). 20 ticks per second. `world` is currently a plain **array of solids**.

**Course** (see the big comment at the top of `src/course-builder.js`): `{id,name,difficulty,category,estimate,medals:[bronze,silver,gold],
requires,techniques?,drill?,start?,sections:[{steps|platforms|statics|volumes|interactives}]}`. Obstacles courses also carry
`mode:'obstacles'`, integer `buildBounds`, `par` and `timeLimit`. `buildCourse(c)` →
`{solids, volumes, interactives, start, finish, checkpoints, ...}`; `validateCourse(c)` → array of error strings (empty = valid).

**Runtime** `createRuntime(compiled)` (`src/mechanics.js`) → `{world, env, ladders, trapdoors, interact, prompt, tick, ...}`.
`rt.world` is what the game passes to `tick`. Trapdoors swap their collision box in/out of `rt.world` at run time.

## Source files

| File | Lines | Purpose |
|---|---|---|
| `src/physics.js` | 286 | **The engine.** 1.18.1 movement: `PROFILE`, `bounds`, `createState`, `tick`, `sweep`, `climbableAt`. Pure. Scans the world array in exactly **three** functions: `colliding` (every box query; `noCollision` and `isAboveGround` call it), `onPos` and `frictionBlock`. Most parity-critical file in the project. |
| `src/course-builder.js` | 297 | Course schema, `validateCourse`, `normalizeCourse`, `buildCourse` (turtle steps and explicit platforms → solids). |
| `src/courses.js` | 246 | The 13 campaign courses (`COURSES`), 15 library courses (`LIBRARY_COURSES`), and `ALL_COURSES`. |
| `src/library-courses.js` | 207 | Definitions for the 15 block-grid library courses. |
| `src/block-grid.js` | 70 | Integer block-coordinate authoring layer (every solid edge on a block boundary). Heading N = -Z. |
| `src/training-courses.js` | 279 | 15 focused training courses (`TRAINING_COURSES`). |
| `src/techniques.js` | 51 | Technique vocabulary (tags). |
| `src/hardness.js` | 81 | Engine-measured jump-tick hardness: `jumpTicks`, `stepSpecs`, `courseReport`. Used by patterns and the hardness report. |
| `src/patterns.js` | 348 | Seven rank windows, per-step pattern builders (flat/height/narrow/ice/slab/obstacle), walking support and `PATTERN_PACE`. Pure and seeded. |
| `src/mechanics.js` | 138 | `createRuntime`: ladders, trapdoors, crosshair targeting (`rayBox`, reach 4.5), interaction cooldown. Owns `rt.world`. |
| `src/remix.js` | 164 | Pattern-built Remix generator (seven ranks, pixel-share and technique gates), modifiers (`runRules`), reachability validator. |
| `src/editor-model.js` | 73 | Course Builder model: integer cells → course schema. Cell (x,y,z) = [x,x+1]×[y,y+1]×[z,z+1]. |
| `src/practice-hud.js` | 93 | Practice overlay helpers (F3 coords, timing readout). |
| `src/obstacle-run.js` | 46 | Pure Obstacles run state: tier clock, global countdown, 60/30 s warnings and the labelled placeholder `multiplierFor`. |
| `src/obstacle-courses.js` | 51 | Four whole-block bridging tiers (`obs-1`..`obs-4`) built with `block-grid.js`; `mode:'obstacles'`, `par`, `timeLimit`, `buildBounds`. |
| `src/course-legacy.js` | 26 | Adapter for the original positional course format. |
| `src/dev-courses.js` | 46 | Dev-only "Mechanics Lab" (`?dev`). |
| `index.html` | 590 | The game: Three.js scene, input, HUD, menus, game loop (`tick`, `frame`, `beginCourse`, `finish`, `failRun`, `remixMenu`...). Not importable by tests. |
| `editor.html` | 148 | Course Builder UI. |
| `scripts/serve.js` | 22 | Static dev server, `PORT` env var (default 8080), no-store caching. |
| `tools/client-trace.js` | 317 | Compares a recorded real-client trace with the engine. |
| `tools/library-check.js`, `tools/library-planner.js` | 40 / 146 | Library authoring checks. Slow; not part of `npm test`. |

## Tests (all in `npm test`, in this order)

`physics` (71) · `course` (114) · `mechanics` (87) · `training` (60) · `library` (357) · `editor` (13) ·
`practice-hud` (51) · `trace` (18) · `remix` (44) · `box-world` (23) · `box-parity` (223) · `building` (28) ·
`obstacles` (56) · `hardness` (22) · `patterns` (962).
`tests/patterns-tests.js` covers the seven rank windows, per-step variety, walking support and the pace table.
Plus `tests/technique-probes.js` (run by hand). A test change is only allowed
when it is a pure accessor change forced by an API move; expectations must never be weakened. See `AGENTS.md`.

## Conventions

- ES modules with `.js` extensions in imports. No TypeScript, no bundler, no new dependencies.
- Comments explain *why* and cite the Minecraft class/method being mirrored (`Entity.collide`, `maybeBackOffFromEdge`, ...).
- Code that mirrors vanilla is marked `VERIFY` when it has not been checked against a real 1.18.1 client; see
  `docs/mc-1.18.1-parity.md`.
- Determinism: no `Math.random()` or `Date.now()` in `src/` except behind an explicit seed or the one `randomSeed()` helper.
- Geometry lattice: library courses and the editor are on whole blocks. Campaign, training and Remix courses sit on a
  **half-block** lattice (odd-width platforms centred on integers, half-block slabs). Never assume integer-aligned edges
  outside code that was written for the block grid.

## Shared block rendering

- `src/block-skins.js` resolves block names, aliases and default colors. Use the existing 16 texture slots for new variants. The atlas and repeatable terrain textures use the same grayscale pixels.
- `src/block-textures.js` caches one repeatable map per requested slot for the renderer lifetime. Only the atlas belongs to a pooled material. Changing a theme tint does not regenerate pixels.
- `src/block-models.js` and `src/block-props.js` emit centered visual boxes. `src/block-library.js` batches them per course or streamed Trials tile. Both hinge poses contribute to culling bounds. Changing a door only updates its instance matrices.
- Keep the original solids in the movement runtime, including any props replaced by detailed meshes. Connected Trials fences use the map's baked shapes. Mixed posts retain their authored landing height.
- `src/editor-skins.js` translates saved Course Builder colors to the shared palette without migrating level data. Themed pads and scenery retain their own colors.

Run `npm run test:blocks` for model, palette, hinge and editor checks. Run `npm run test:resources` to include Trials streaming and disposal.
