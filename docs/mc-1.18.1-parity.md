# Minecraft Java Edition 1.18.1 movement parity

This document records what `src/physics.js` implements, where each rule comes from, and where the
simulator deliberately differs from vanilla. The target is **Minecraft Java Edition 1.18.1 only**
(not Bedrock/Pocket, not 1.8.9, not 1.19+). The authoritative reference is the decompiled
1.18.1 source (Mojang mappings) and controlled traces from the real 1.18.1 client.

## Status legend

| Tag | Meaning |
| --- | --- |
| **SOURCE** | Checked against the decompiled 1.18.1 classes. The simulator follows the source formula. |
| **SIM** | Pinned by deterministic regression tests in this repository against the current engine. |
| **GAME** | Verified by a controlled trace from the real Java 1.18.1 client. |
| **UNVERIFIED** | Implemented from source but not yet compared with a real-client trace. |
| **NOT MODELLED** | Out of scope for the current engine; listed so the gap is explicit. |

No rule below is marked **GAME** yet. The current verification is decompiled-source based plus
deterministic regression tests. The real-client protocol is in
[`real-client-validation.md`](real-client-validation.md); until those traces exist, movement must be
described as source-audited, not as proven vanilla parity.

## Constants (`PROFILE`)

All values are per tick (20 TPS) unless stated. `src/physics.js` is the single source of truth.

| Key | Value | Meaning | Source anchor | Status |
| --- | --- | --- | --- | --- |
| `jumpV` | `0.42` | jump impulse | `LivingEntity.jumpFromGround` | SOURCE |
| `grav` | `0.08` | gravity per tick | `LivingEntity.travel` | SOURCE |
| `vdrag` | `0.98` | vertical drag | `LivingEntity.travel` | SOURCE |
| `adrag` | `0.91` | air friction | `LivingEntity.travel` | SOURCE |
| `slip` | `0.6` | default block slipperiness | `BlockBehaviour` default friction | SOURCE |
| `ice` | `0.98` | ice slipperiness | `IceBlock` | SOURCE |
| `blueIce` | `0.989` | blue ice slipperiness | `BlueIceBlock` | SOURCE |
| `slime` | `0.8` | slime slipperiness | `SlimeBlock` | SOURCE |
| `gAcc` | `0.1` | ground `movementSpeed` | `Player` / `LivingEntity.getFrictionInfluencedSpeed` | SOURCE |
| `aAcc` | `0.02` | air `flyingSpeed` | `Player` | SOURCE |
| `sprintM` | `1.3` | sprint movement-speed multiplier | `LivingEntity` sprint attribute modifier | SOURCE |
| `sneakM` | `0.3` | sneak input multiplier | `LocalPlayer` / `KeyboardInput` | SOURCE |
| `boost` | `0.2` | sprint-jump forward boost | `LivingEntity.jumpFromGround` | SOURCE |
| `jumpCD` | `10` | `noJumpDelay` | `LivingEntity` | SOURCE |
| `thr` | `0.003` | start-of-tick motion zeroing (`MIN_MOVEMENT_DISTANCE`) | `LivingEntity.aiStep` | SOURCE |
| `w` | `0.6` | player width | `Player` bounding box | SOURCE |
| `h` | `1.8` | standing height | `Player.POSES` / `EntityDimensions` | SOURCE |
| `crouchH` | `1.5` | crouching height | `Player.POSES` | SOURCE |
| `swimH` | `0.6` | swimming/crawling height | `Player.POSES` | SOURCE |
| `stepH` | `0.6` | `maxUpStep` | `Player` entity type | SOURCE |
| `sneakProbe` | `0.6` | sneak edge probe depth (`-maxUpStep`) | `Entity.maybeBackOffFromEdge` | SOURCE |
| `sneakStep` | `0.05` | sneak guard reduction step | same | SOURCE |
| `ladderUp` | `0.2` | ladder climb impulse | `LivingEntity.handleOnClimbable` | SOURCE |
| `ladderDown` | `0.15` | ladder clamp (horizontal and downward) | same | SOURCE |
| `ladderThickness` | `3/16` | vanilla `LadderBlock` collision panel | `LadderBlock.getShape` | SOURCE |
| `voidY` | `-25` | fall-out height | game rule | game rule |
| `landEventSpeed` | `0.25` | minimum impact for a `landed` event | game event only, not physics | game rule |

## Algorithms

### 1. Input and acceleration — SOURCE

`KeyboardInput.tick` produces raw `±1`; while `isMovingSlowly()` (sneaking or unable to stand) both
axes are multiplied by `0.3`; `LivingEntity.aiStep` then multiplies both axes by `0.98`. The engine
reproduces that order before converting the input to world space. `Entity.moveRelative` normalises by
`max(hypot(x,z), 1)`, so a cardinal input accelerates by `f5` and a diagonal input is normalised
rather than boosted.

Ground acceleration is `f5 = movementSpeed * f` with `f = 0.21600002 / (f4^3)` and
`f4 = slipperiness * 0.91`; in the air `f5 = flyingSpeed` (`0.02`, or `0.026` sprinting). The
`0.21600002 / slip^3` form is algebraically identical to the old `0.16277136 / (slip*0.91)^3`, so
the ground acceleration itself did not change between 1.8.9 and 1.18.1. Each tick stores
`v = (v + f5*input) * f4`; the stored value is post-drag, so a per-tick displacement uses the
previous (pre-drag) value.

Measured steady-state ground speeds (100 ticks, measured displacement):

| Movement | Speed |
| --- | --- |
| walk | 4.3172 blocks/s |
| sprint | 5.6123 blocks/s |
| diagonal walk | 4.405 blocks/s |

### 2. Start-of-tick motion threshold — SOURCE

`LivingEntity.aiStep` zeroes any component with `|v| < 0.003` before input and travel. This is what
makes the 1.18.1 jump apex **1.252203**, not the 1.8.9 **1.249187**. The jump impulse itself is
still `0.42`; do not retune the jump height.

### 3. Jump — SOURCE

`LivingEntity.aiStep` jumps only when `jumping && onGround && noJumpDelay == 0`, then sets
`delta.y = 0.42` and `noJumpDelay = 10`. Releasing jump resets the delay to 0. There is no air jump.
A sprinting jump adds `-sin(yaw)*0.2` / `-cos(yaw)*0.2` in this engine's yaw convention. There is no
jump buffer; a press released before landing is discarded.

Measured: apex `1.252203`, flat-jump airtime `12` ticks including the take-off tick.

### 4. Gravity, drag, terminal velocity — SOURCE

After movement: `delta.y = (delta.y - 0.08) * 0.98`, and horizontal motion is multiplied by `f4`.
The engine does not impose an artificial terminal clamp; terminal fall speed approaches `-3.92`
blocks/tick from the formula. A vertical collision does not itself zero `delta.y`; the default
`Block.updateEntityAfterFallOn` does, while slime negates it.

### 5. `Entity.move` collision — SOURCE

`src/physics.js` ports `Entity.move` / `collide` / `collideWithShapes`:

1. **Sneak edge guard** (`maybeBackOffFromEdge`): only while sneaking and `isAboveGround`; the move
   is reduced in `0.05` steps until a probe box `-maxUpStep` (0.6) below the body finds ground.
2. **Axis order**: Y first, then X→Z when `|dx| >= |dz|`, otherwise Z→X. Collision offsets use the
   strict `>` / `<` overlap tests and only clamp when the box is already on the correct side.
3. **0.6 step-up** (`Entity.collide`): when the entity was grounded (or clipped while moving down)
   and X or Z was reduced, the 1.18.1 three-candidate step search is used: raise→move→drop,
   move→raise→drop, and the plain move. The candidate with the larger horizontal displacement wins;
   the plain move is kept if it went at least as far.
4. **Collision flags**: `onGround = verticalCollision && delta.y < 0`; a horizontal collision zeroes
   the corresponding velocity component. `Block.updateEntityAfterFallOn` handles the vertical
   response (slime bounce, otherwise zero).

The engine stores the body as centre-X / feet-Y / centre-Z and converts to a strict AABB for each
query. World boxes use a top-surface `y`, converted to `[y-th, y]`.

### 6. Ground surface sampling — SOURCE

`Entity.getOnPos` samples the block at `feet - 0.2`; friction samples the block below that affects
movement at `feet - 0.5000001`. The engine exposes `onPos()` and `frictionBlock()` with those
offsets. Surface type controls friction and slime behaviour. The finish/checkpoint code uses the
same `onPos` result, so a one-block-thick platform is detected when the player's feet are on it.

### 7. Slime — SOURCE

`SlimeBlock.updateEntityAfterFallOn` / `bounceUp`: a non-sneaking downward landing has `delta.y`
negated. `SlimeBlock.stepOn`: while `|delta.y| < 0.1` and not sneaking, horizontal motion is
multiplied by `0.4 + |delta.y|*0.2`. There is no artificial minimum-impact threshold.

### 8. Sprint — SOURCE

`LocalPlayer.aiStep` starts sprint when forward input is held, the player is not moving slowly
(crouching scales input to `0.3`, so a crouched player cannot start sprinting), and the sprint key
or double-tap is active. An already-sprinting player keeps sprint while crouching, but sprint is
cancelled on a **non-minor** horizontal collision. `isHorizontalCollisionMinor` compares the input
vector with the actual horizontal movement; an angle below `0.13962634` radians (8°) is minor and
does not cancel sprint. A larger head-on or angled impact cancels it.

### 9. Ladders — SOURCE

A ladder is a real block-sized climbable cell with a `3/16` collision panel on the wall side
(`LadderBlock.getShape`). `LivingEntity.onClimbable` samples the block at the player's feet.

- horizontal motion is clamped to `±0.15`; downward motion is clamped to `-0.15`;
- sneaking zeroes downward motion (`delta.y < 0 → 0`);
- holding jump or pushing into the ladder sets `delta.y = 0.2` before movement;
- gravity/drag then apply, so the steady climb is `(0.2 - 0.08) * 0.98 = 0.1176` blocks/tick;
- releasing the keys slides down at up to `0.15` blocks/tick;
- there is **no ladder jump-off**: pressing jump while on a ladder either climbs (if still on the
  ladder) or does nothing; it never adds a sideways push.

Top-out is natural: once the feet clear the ladder top there is no climbable block, forward motion
carries the player over the ledge, and they land on it.

### 10. Trapdoors — SOURCE shapes, game interaction

A trapdoor is a real block shape: closed = a `3/16` slab in the chosen half
(`HALF=BOTTOM` by default); open = a full-block-height `3/16` plate on the hinge side. Both states
are solid, and the collision box is the drawn box. Interaction cooldown, reach and the
"do not embed the player" check are game rules, not vanilla mechanics. `FACING` points away from the
plate, so the engine's `hinge` names the plate side (`hinge N` ↔ `FACING S`).

### 11. Poses — SOURCE

`Player.updatePlayerPose` runs at the **end** of the player tick, after `aiStep`/`travel`.
Movement in a tick therefore uses the previous tick's pose, while crouch input scaling uses the
current tick's `crouching` flag. Standing is `1.8` high, crouching `1.5`, swimming/crawling `0.6`;
eye heights are `1.62`, `1.27` and `0.4`. The engine updates the pose at the end of `tick` and uses
the stored pose for the next tick's collision box.

### 12. Removed non-vanilla mechanics

The 1.8.9 assists were deleted, not hidden behind a profile:

- no wall jump (`surface:'wall-jump'` is an inert plain wall kept only for legacy data);
- no ladder jump-off or ladder re-grab cooldown;
- no jump buffer;
- no sprint-slide / "keep sprint through any scrape" override;
- no selectable physics profile.

## Not modelled (explicit gaps)

- Water, lava, cobwebs, powder snow, honey, scaffolding, vines and other climbable/climb-adjacent
  blocks beyond the ladder and trapdoor rules above.
- Potion effects (Jump Boost, Speed, Slow Falling), food/saturation, attributes other than movement
  speed.
- Entity-to-entity collision and pushing, boats, minecarts, elytra, riptide.
- Server-side movement correction and latency; the simulator is the client-side local player.
- World generation, block updates, redstone, fluids and explosions.
- 1.19+ changes (new pose/step behaviour, chat/signing, etc.).

## Content migration

The campaign (13), training drills (15), library (15), Technique Labs (21) and the dev Mechanics
Lab all compile to the same course schema and run through the same `tick`. The migration rechecked
every course against the 1.18.1 engine:

- gaps, rises, landing sizes and ceilings are validated by the physics tests and the per-course
  feasibility searches;
- ladders are vanilla climbable cells (`3/16` panel) with no jump-off requirement;
- trapdoors are vanilla-shaped slabs/plates;
- `surface:'wall-jump'` is kept as plain geometry so old course data still loads, but no wall-jump
  behaviour exists;
- saved 1.8.9 progress and custom/published courses are reset once on first 1.18.1 load, because
  times and geometry from the old engine are not comparable. The cleared progress and settings are
  written immediately, so closing the page before the first run cannot restore old progress. Key
  bindings and display settings are kept.

The library is authored on the integer block grid (`src/block-grid.js`). The campaign (13),
training (15), Technique Labs (21) and the dev Mechanics Lab were re-authored to whole-block
`gap` / `width` / `rise` / `shift` / `length` units. Gaps that were tuned around 1.8.9 assists or
sub-block margins were quantised deliberately (for example `3.25` and `3.5` became `3`; `1.5`
became `1`), then every consecutive campaign jump was checked with an engine search for a reachable
sprint-jump line. No course was deleted for needing adjustment.

Two conventions matter when reading the geometry:

- Odd-width platforms are centred on their authored lane, so their world-space edges can land on
  half-block boundaries even though the platform is a whole number of blocks. This is a block-grid
  build whose origin is offset by half a block, not arbitrary sub-block authoring.
- Vanilla half-block shapes are kept only where the drill is about that shape: the no-jump
  head-hitter uses a bottom slab (`0.5` rise, below the `0.6` step height), and ladders/trapdoors
  use their real `3/16` panels. Those are block shapes, not platform authoring.

The frozen 1.8.9 campaign tuples remain in `src/course-legacy.js` and
`tests/fixtures/legacy-geometry.json` as adapter-test input only. The playable campaign uses the
migrated definitions in `src/courses.js`.

## Box world

The runtime no longer scans the world as one array on every collision query. `src/box-world.js`
clips each source solid into unit cells (the same idea as `VoxelShape`), stores the pieces in a
`Map` keyed by `(ix,iz)` and `iy`, and `query` / `columnPieces` / `raycast` visit only the cells an
AABB, a point column or a ray touches. Sources over 4,096 cells (the huge ground planes) are kept
unclipped in an `oversized` list and tested directly, so loading stays bounded.

`src/physics.js` keeps the array path byte-for-byte as the oracle. Internal adapters select it with
`Array.isArray(world)`; for a `BoxWorld`, `boxesIn` merges the pieces of one source back into a
single box (spec 7.3 rule 6) so a sweep that starts inside a large solid still behaves like the
whole solid, and `supportIn` applies the point rules to `columnPieces`: half-open x/z, lowest `seq`
wins a containing piece, otherwise the highest top at or below with earliest `seq` on ties. The
returned support is always `piece.src`, never a piece.

Clipping arithmetic is limited to `Math.min`/`Math.max` against integer cell edges. Every piece edge
is therefore bit-identical to a source edge or an integer. A platform centred on an integer
coordinate can split into half-block cells, so the parity gate includes `x = 0.0 / 0.5 / 1.0` and
every platform edge, not only ordinary starts.

`tests/box-world-tests.js` pins the index (clipping, strict queries, half-open columns, raycast,
removal, oversized loading). `tests/box-parity-tests.js` is the gate: 101 worlds (campaign,
library, training, dev, 15 Remix, every Technique Lab base/mastery) are driven for 1,500 ticks from
the start and every checkpoint with identical seeded input; every numeric state field is
`Object.is`-equal every tick, `state.on` matches by id and `solids.indexOf`, and
`{jumped,landed,landSpeed,bounced,fell}` matches every tick. It also fuzzes 5,000 sweeps on the five
largest worlds, runs the seam starts, requires at least 60% of compared ticks above the void line,
and checks that a BoxWorld tick is not more than 3x the array tick on the largest course.

## Verification and tests

`npm test` runs the whole suite against the same code the game runs:

- `tests/physics-tests.js` — resting, apex/airtime, held-jump cooldown, no air jump, no jump
  buffer, step height, sneak probe, collision, terminal velocity, gap envelope, sprint
  cancellation/minor collisions, sprint + crouch, slime, ice/blue ice, threshold, axis order.
- `tests/course-tests.js` — schema, whole-block campaign geometry, per-gap reachability, legacy
  adapter, technique tags/drill metadata.
- `tests/mechanics-tests.js` — 1.18.1 constants, walk/sprint/diagonal speeds, head-hitters, ladder
  cells/panel/climb/slide/sneak/top-out/no-jump-off, trapdoor shapes/halves/interaction, Mechanics
  Lab integration.
- `tests/training-tests.js` — the 15 training courses, metadata, overlap, technique coverage,
  head-hitter cap, ladder ascent, 4-block clearability, per-gap route feasibility.
- `tests/library-tests.js` — the 15 block-grid library courses, geometry/labels, and replay of one
  stored start-to-finish input sequence per course through the current engine.
- `tests/editor-tests.js`, `tests/practice-hud-tests.js` — editor and HUD regression.
- `tests/trace-tests.js` — parser/replayer self-tests on synthetic traces. This is harness
  determinism, not real-client evidence.
- `tests/box-world-tests.js` — BoxWorld clipping, strict queries, half-open column lookups, free
  cells, raycast, removal and oversized-source loading.
- `tests/box-parity-tests.js` — array-vs-BoxWorld parity over every course, 5,000-sweep fuzzing per
  large course, seam starts, void-line coverage and tick performance.
- `npm run probes` — a report (not a pass/fail suite) of what the engine can currently do per
  technique.

The real-client side is [`tools/client-trace.js`](../tools/client-trace.js) plus the recorder
reference and session archive in [`validation/`](validation/README.md). It replays a JSONL trace of
per-tick client states through the same engine and reports the first divergent tick. No session has
been recorded yet, so nothing has moved from **SIM** to **GAME**.

Current state (2026-12-10): all suites pass (1,174 checks). The library analysis fixture was
regenerated against the current engine; every stored start-to-finish witness replays, including the
six courses whose 1.8.9-era witnesses no longer matched. That is SIM evidence only.

The numbers that pin the port to 1.18.1 rather than 1.8.9 are:

| Check | 1.18.1 value | Why it differs from 1.8.9 |
| --- | --- | --- |
| jump apex | `1.252203` | 1.18.1 uses the `0.003` threshold → the final 0.003016 tick survives |
| flat jump airtime | `12` ticks | same threshold change |
| walk / sprint / diagonal | `4.3172 / 5.6123 / 4.405` b/s | pinned acceleration port |
| minor-collision threshold | `0.13962634` rad (8°) | 1.18.1 keeps sprint through a minor scrape; 1.8.9 cancels on any collision |
| sneak edge probe | `0.6` | 1.18.1 uses `-maxUpStep`; 1.8.9 used `-1.0` |
| crouch height | `1.5` | 1.18.1 pose height; 1.8.9 crouch hitbox stayed `1.8` |
| ladder panel | `3/16` | 1.18.1; 1.8.9 used `2/16` |
| step height | `0.6` | client `Player` value; 1.8.9 client also `0.6` |

## Source files consulted (1.18.1, Mojang mappings)

- `LivingEntity.java` — `travel`, `aiStep`, `jumpFromGround`, `handleOnClimbable`,
  `getFrictionInfluencedSpeed`, `isSuppressingSlidingDownLadder`.
- `Entity.java` — `move`, `collide`, `collideWithShapes`, `maybeBackOffFromEdge`, `getOnPos`.
- `LocalPlayer.java` — `aiStep`, `isHorizontalCollisionMinor`, sprint start/cancel.
- `Player.java` — `POSES`, `getStandingEyeHeight`, `updatePlayerPose`, `flyingSpeed`.
- `KeyboardInput.java` / `Input.java` — raw input and `isMovingSlowly`.
- `SlimeBlock.java`, `LadderBlock.java`, `TrapDoorBlock.java`, `IceBlock.java`,
  `BlueIceBlock.java`.
- `BlockBehaviour.java` — default friction and collision shape queries.
- `EntityDimensions.java` / `Pose.java` — body sizes and eye heights.

Where a mapping name is ambiguous, the rule is recorded in `src/physics.js` next to the code and
marked UNVERIFIED if a real-client trace has not confirmed it.
