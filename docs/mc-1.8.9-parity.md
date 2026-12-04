# Minecraft Java Edition 1.8.9 movement parity

This document records what `src/physics.js` implements, where each rule comes from, and where the
simulator deliberately differs from vanilla. The target is **Minecraft Java Edition 1.8.9 only**
(not Bedrock/Pocket, not 1.9+). The authoritative reference is the decompiled 1.8.9 source from
[Marcelektro/MCP-919](https://github.com/Marcelektro/MCP-919) (MCP names).

## Status legend

| Tag | Meaning |
| --- | --- |
| **SOURCE** | Verified line-by-line against the decompiled 1.8.9 classes. The simulator follows the source formula. |
| **GAME** | Verified by playing the real Java 1.8.9 client. |
| **ASSIST** | Deliberately non-vanilla. Only active when the course asks for it (ladder zones, wall-jump surfaces, jump buffering). Never used to fake a vanilla movement rule. |
| **NOT MODELLED** | Out of scope for the current engine; listed so the gap is explicit. |

No rule below is marked **GAME** yet. The current verification is source-based plus deterministic
regression tests; real-client testing is still a separate step.

## Constants (`PROFILE`)

All values are per tick (20 TPS) unless stated. `src/physics.js` is the single source of truth.

| Key | Value | Meaning | Source anchor | Status |
| --- | --- | --- | --- | --- |
| `jumpV` | `0.42` | jump impulse | `EntityLivingBase.jump()` / `getJumpUpwardsMotion()` (1559-1571) | SOURCE |
| `grav` | `0.08` | gravity per tick | `EntityLivingBase.moveEntityWithHeading` (1677) | SOURCE |
| `vdrag` | `0.98` | vertical drag | same (1680) | SOURCE |
| `term` | `-3.92` | terminal fall speed | same (repeated `(v-0.08)*0.98`) | SOURCE |
| `adrag` | `0.91` | air friction | same (1610) | SOURCE |
| `slip` | `0.6` | default block slipperiness | `Block.slipperiness`; ground friction = `slipperiness*0.91` (1614) | SOURCE |
| `ice` | `0.98` | ice slipperiness | `BlockIce` | SOURCE |
| `slime` | `0.8` | slime slipperiness | `BlockSlime` | SOURCE |
| `gAcc` | `0.1` | ground `movementSpeed` | `EntityPlayer` ctor (193); `moveEntityWithHeading` (1622) | SOURCE |
| `aAcc` | `0.02` | air `jumpMovementFactor` | `EntityPlayer` (112, 627); sprint +30% (629-631) | SOURCE |
| `sprintM` | `1.3` | sprint movement-speed multiplier | `EntityLivingBase` sprint attribute modifier: +0.3 multiply-total (56-57, 1472-1479) | SOURCE |
| `sneakM` | `0.3` | sneak input multiplier | `MovementInputFromOptions.updatePlayerMoveState` (42-45) | SOURCE |
| `boost` | `0.2` | sprint-jump forward boost | `EntityLivingBase.jump()` sprint branch | SOURCE |
| `jumpCD` | `10` | `jumpTicks` auto-jump cooldown | `onLivingUpdate` (2018-2022) | SOURCE |
| `thr` | `0.005` | start-of-tick motion zeroing | `onLivingUpdate` (1974-1987) | SOURCE |
| `w` | `0.6` | player width | `EntityPlayer` bounding box | SOURCE |
| `h` | `1.8` | player height | `EntityPlayer` bounding box | SOURCE |
| `stepH` | `0.6` | step height | `EntityLivingBase.stepHeight = 0.6F` (client `EntityPlayerSP` keeps 0.6; `EntityPlayerMP` sets 0 only for its mirror) | SOURCE |
| `sneakProbe` | `1.0` | sneak edge probe depth | `Entity.moveEntity` sneak guard (626-694) | SOURCE |
| `sneakStep` | `0.05` | sneak guard reduction step | same | SOURCE |
| `jumpBufferTicks` | `0` | jump buffer window | vanilla has none | ASSIST when > 0 |
| `sprintCancelAny` | `true` | cancel sprint on any horizontal collision | `EntityPlayerSP.onLivingUpdate` (818-821) | SOURCE |
| `stepWhileFalling` | `true` | step while clipped and moving down | `Entity.moveEntity` `flag1` (705) | SOURCE |
| `voidY` | `-25` | fall-out height | game rule | ASSIST |
| `landEventSpeed` | `0.25` | minimum impact for a `landed` event | game rule (event only; not physics) | ASSIST |
| `slimeMinImpact` | `0` | kept for save compatibility | vanilla has no threshold | SOURCE (0 = no threshold) |

### Ladder / wall-jump constants

| Key | Value | Meaning | Status |
| --- | --- | --- | --- |
| `ladderUp` | `0.2` | ladder climb impulse on horizontal collision | SOURCE (climb impulse) |
| `ladderDown` | `0.15` | ladder downward clamp | SOURCE |
| `ladderJump` | `0.25` | jump-off speed away from the wall | ASSIST |
| `ladderCD` | `4` | re-grab cooldown after a jump-off | ASSIST |
| `ladderExit` | `0.12` | reserved top-out hop (not currently applied; natural top-out works) | ASSIST / unused |
| `ladderSnap` | `0.1` | max slide toward the wall per tick while pushing | ASSIST |
| `wallJumpV` | `0.42` | wall-jump vertical impulse | ASSIST |
| `wallJumpPush` | `0.32` | wall-jump normal push | ASSIST |
| `wallJumpReach` | `0.2` | max gap that still counts as wall contact | ASSIST |
| `wallJumpCD` | `6` | wall-jump cooldown | ASSIST |

## Algorithms

### 1. Input and acceleration — SOURCE

`MovementInputFromOptions` produces raw `±1`; sneaking multiplies by `0.3`; `onLivingUpdate` then
multiplies both axes by `0.98` (2031-2033). The engine reproduces that order before converting the
input to world space. `moveFlying` normalises by `max(hypot(x,z), 1)` (the source `f6`/`f7` logic),
so a cardinal input accelerates by `f5`, and a diagonal input is normalised rather than boosted.

Ground acceleration is `f5 = movementSpeed * f` with `f = 0.16277136 / (f4^3)` and
`f4 = slipperiness * 0.91`; in the air `f5 = jumpMovementFactor` (`0.02`, or `0.026` sprinting).
Each tick stores `v = (v + f5*input) * f4`. Because the stored value is post-drag, a per-tick
displacement uses the previous (pre-drag) value. This is why `state.vx` is not the speed in
blocks/tick; tests measure displacement.

Verified steady-state ground speeds (100 ticks, measured displacement):

| Movement | Speed |
| --- | --- |
| walk | 4.317 blocks/s |
| sprint | 5.612 blocks/s |
| diagonal walk | 4.405 blocks/s |

### 2. Start-of-tick motion threshold — SOURCE

`onLivingUpdate` zeroes any component with `|v| < 0.005` before input and travel (1974-1987). This
is what makes the 1.8.9 jump apex **1.249**, not the 1.9+ **1.252** (the 1.9 threshold is 0.003).
The simulator applies the threshold at the start of `tick`, before the jump and before movement.

### 3. Jump — SOURCE

`onLivingUpdate` jumps only when `isJumping && onGround && jumpTicks == 0`, then sets
`motionY = 0.42` and `jumpTicks = 10` (2018-2022). `jump()` also adds the sprint boost
`-sin(yaw)*0.2` / `-cos(yaw)*0.2` in this engine's yaw convention. Releasing jump resets
`jumpTicks` to 0. There is no air jump. The default `jumpBufferTicks: 0` means no buffer; setting it
above 0 is an assist.

Measured: apex `1.249`, flat-jump airtime `12` ticks.

### 4. Gravity, drag, terminal velocity — SOURCE

After movement: `motionY = max((motionY - 0.08) * 0.98, -3.92)`, and horizontal motion is multiplied
by `f4` (1610-1682). While grounded, `Block.onLanded` sets `motionY = 0` inside `moveEntity`, then
gravity leaves `-0.0784`; the value does **not** accumulate. Walking off an edge therefore starts
from `-0.0784`, not from a growing negative velocity.

### 5. `Entity.moveEntity` collision — SOURCE

`src/physics.js` ports the full method (598-936):

1. **Sneak edge guard** (626-694): while grounded and sneaking, the move is reduced in `0.05`
   steps until a probe box `1.0` block below the body finds ground. This prevents walking off an
   edge while sneaking.
2. **Y first, then X, then Z** using `AxisAlignedBB.calculateX/Y/ZOffset` semantics: strict
   overlap (`>` / `<`), no epsilon, and the offset clamped only when the box is already on the
   correct side.
3. **0.6 step-up** (721-813): when `stepHeight > 0`, the entity was grounded (or was clipped while
   moving down), and X or Z was reduced, two candidate paths are evaluated (raise→move→drop, and
   move→raise→drop). The candidate with the larger horizontal displacement wins; the normal move
   is kept if it went at least as far. A `0.6`-high ledge is stepped onto; a taller one blocks.
4. **Collision flags and motion zeroing** (818-854): `onGround = isCollidedVertically && d4 < 0`;
   a horizontal collision zeroes `motionX`/`motionZ`; a vertical collision calls
   `Block.onLanded` (which zeroes `motionY`, or negates it on slime).

The engine's body is stored as centre-X / feet-Y / centre-Z and converted to a strict AABB for each
query. World boxes use a top-surface `y`, converted to `[y-th, y]`.

### 6. Ground surface sampling — SOURCE

Vanilla samples the block at `posX`, `floor(minY - 0.2)`, `posZ`. The engine's `under()` finds the
platform whose top is within `1e-4` of the feet **at the player centre**, matching that rule. The
surface type controls friction and slime behaviour; overlapping a different block with the body
edge does not change it.

### 7. Slime — SOURCE

`BlockSlime.onLanded` (44-55): a non-sneaking downward landing has `motionY` negated.
`BlockSlime.onEntityCollidedWithBlock` (59-69): while `|motionY| < 0.1` and not sneaking, horizontal
motion is multiplied by `0.4 + |motionY|*0.2`. The engine applies the negated bounce first, then the
damping, exactly as the source order produces. There is no artificial minimum impact threshold;
`slimeMinImpact` is retained only so older saves/tests keep a key, and `0` means "source behaviour".

### 8. Sprint — SOURCE (default), ASSIST (`sprintCancelAny:false`)

`EntityPlayerSP.onLivingUpdate` (801-821) enables sprint when forward input is held and the sprint
key/double-tap is active, and cancels it when forward input drops, the player sneaks, or
`isCollidedHorizontally` is true. The default engine setting cancels on **any** horizontal collision.
`sprintCancelAny:false` is an explicit assist: it keeps sprint through a shallow scrape but still
cancels on a normal impact greater than `0.1` blocks/tick.

### 9. Ladders — mixed

The ladder **volume** (a course-authored zone) is an assist: vanilla uses real `BlockLadder`
collision boxes. Once attached, the physics follows `EntityLivingBase.moveEntityWithHeading`
(1637-1662):

- horizontal motion is clamped to `±0.15`; downward motion is clamped to `-0.15`;
- sneaking zeroes downward motion (`motionY < 0 → 0`);
- a horizontal collision while on the ladder sets `motionY = 0.2`;
- gravity/drag then apply, so the steady climb is `(0.2 - 0.08) * 0.98 = 0.1176` blocks/tick;
- releasing the keys slides down at up to `0.15` blocks/tick;
- `Space` jump-off, the `0.1`/tick wall snap, and the re-grab cooldown are assists (vanilla 1.8.9
  has no mid-air ladder jump).

Top-out is natural: once the feet clear the wall top there is no horizontal collision, forward
movement carries the player over the ledge, and they land on it.

### 10. Wall jumps — ASSIST

`surface:'wall-jump'` marks a solid as a wall-jump surface. A fresh jump press while airborne,
within `0.2` of a side face, and not the same wall as the last jump, replaces the normal velocity
with `0.42` up and `0.32` away (tangential speed is preserved). A short cooldown and a "different
wall" rule prevent infinite same-wall climbing. Landing resets the last wall. None of this exists in
vanilla 1.8.9; it is a training mechanic.

### 11. Trapdoors — game object, boxes are exact

Trapdoors are course-authored interactives, not a vanilla physics rule. The collision box always
equals the drawn box: a closed `1 x 1 x 0.1875` slab, or an open `0.1875`-thick vertical plate
rotated about its hinge (`N/E/S/W`). Interaction cooldown, reach and the "do not embed the player"
check are game rules.

### 12. Jump buffering and sprint-slide — ASSIST

`jumpBufferTicks > 0` remembers a jump press for a few ticks. This is not vanilla. Sprint-slide is
part of the `sprintCancelAny:false` assist. Both are off by default or opt-in per profile.

## Not modelled (explicit gaps)

- Water, lava, cobwebs, soul sand, ice/slime **entity** collisions beyond the block rules above.
- Potion effects (Jump Boost, Speed), food/saturation, attributes other than movement speed.
- Entity-to-entity collision and pushing.
- 1.9+ changes (elytra, off-hand, new jump threshold, new ladder/step behaviour).
- Real `BlockLadder`/`BlockVine` block shapes (the course uses ladder zones instead).
- Server `EntityPlayerMP` step-height mirror (`0.0`); the simulator follows the client
  `EntityPlayerSP` value (`0.6`), which is what the player experiences.

## Training content (15 drills)

The Training tab contains 15 focused courses (5 Beginner, 5 Intermediate, 5 Advanced) tagged with
technique ids from `src/techniques.js`. They are separate from the 13-course campaign and keep their
own personal bests in the same local save. The menu filters by difficulty and technique, and every
course has a checkpoint and a drill objective.

Content uses only mechanics the engine supports:

- **Jump drills** — basic / sprint / diagonal / 3-block jumps.
- **4-block drills** — "Four-Block Window" and "Quad Run" use the late-jump tick from fixed runways.
  The `quad` tag on Quad Run is a training label for four consecutive 4-block gaps; the registry
  still marks `quad` unproven as a separate technique. The courses do not claim a different mechanic.
- **Neo / corner drills** — mid-gap pillars, using the verified per-axis airborne collision. The
  registry keeps these `unproven` because there is no real-client GAME evidence yet.
- **Head-hitter drills** — 2-high ceilings; the jump is capped at the underside (0.2 rise).
- **Momentum drills** — stone / ice chains.
- **Ladder Ascent** — climb only. The non-vanilla jump-off push is not required and the course is
  not tagged `ladder`, which remains `blocked` until the vanilla jump-off model exists.

## Technique Lab (21 drills, four families)

The Technique Lab is a staged layer over the same course schema and the same `src/physics.js` engine.
It adds no movement code and no physics profile of its own. Each lab compiles to a normal course and
runs through the same collision, tick and finish path as the campaign.

Each lab has four stages: **Learn** (briefing only), **Guided Practice**, **Free Practice** and
**Mastery Challenge**. Guided adds display-only rings, a target and a recommended-yaw line (or a
free-yaw note for the neo labs); none of those objects are added to the physics world.
Mastery swaps in a harder version of the same setup
(narrower landings, shifted targets, tighter ceilings). Attempts, clears, success percentage and
best time are stored per lab *per stage* under `pl_prog.labs`; `pl_prog.best` still records the
course-level personal best.

Lab runs explicitly force the vanilla path even if the player has left the non-vanilla assists on:

- `jumpBufferTicks: 0` — no jump buffering.
- `sprintCancelAny: true` — sprint cancels on any horizontal collision (the source rule).
- No ladder jump-off push, no wall jumps, no sprint-crouch, no double jump.

Terminology used by the labs is defined in the briefings because the source labels are not
standardised:

| Label | Definition used here |
| --- | --- |
| 3 + 1 | 3-block gap with a 1-block rise onto the landing |
| 4/1 momentum | 4-block gap launched from a 1-block-deep landing pad |
| 5 − 2 | 5-block gap descending 2 blocks |
| Sub-block momentum | take-off pad 0.5 blocks deep (less than one block of runway) |
| Single / double / triple neo | 2-high wall on the line, 1 block wide and 1/2/3 blocks long along travel |
| Z-facing / X-facing | the horizontal axis the line runs along; Z-facing is the easier corner |
| Edge setup / jam | strafe to the block edge before the wall, then Sprint + Forward + Jump on one tick with the view already angled outward |

Verified by simulation in `tests/lab-tests.js`:

- every stage course compiles, has no overlapping solids and keeps the head-hitter cap;
- the momentum setups are clearable by the current engine with a sprint take-off search;
- the 3-gap +1, 5-gap −2, 1-block pad, narrow landings and no-jump step-up use the same tick
  envelope as the rest of the game;
- each neo is a 2-high wall, 1 block wide across the line and 1/2/3 blocks long along it, flush on
  a 1-wide line with the landing line collinear behind it;
- the single and double neos (Z- and X-facing) use the real layout from the tutorial and the hand-built
  test course: a 1-wide landing behind the wall and a run-up of about 1.5 blocks. A small timing sweep
  clears each of them from the tutorial's own offset (0.363 from the line centre) and angle (11.5° off the
  line for Z-facing, 21.5° for X-facing), holding the angle through take-off and turning back afterwards;
- the triple neos keep the older edge-and-jam controller and a wider landing tray (see below);
- the X-facing labs need a slightly wider edge start than the Z-facing ones, consistent with the
  community-reported 1.8.9 corner asymmetry;
- the sneak edge guard and backwards jump behave as authored.

The single and double neos now land on a 1-wide line, like the reference. The **triple neos remain an
approximation**: a search with the same controller found no clear on a 1-wide triple, so they keep a 3-wide
tray in the base stage and a 2-wide tray in mastery. That is the one place where a lab is deliberately easier
than the video. Base and mastery are identical for the single and double neos; a harder mastery variant has
not been designed yet.

Not proven by these tests: that each setup feels identical to a real 1.8.9 client, or that a human
input at 60 fps lands on the same tick. Real-client validation remains the separate step described
in `docs/real-client-validation.md`. In particular, the 2-gap-under-a-2-high-ceiling idea is
impossible in this engine and is not used by any lab; mastery head-hitters use 1.5-block gaps with
2-wide landings instead.

## Verification and tests

`npm test` runs:

- `tests/physics-tests.js` (56 checks): resting, jump apex/airtime, held-jump cooldown, no air
  jump, step height, sneak guard, collision, terminal velocity, gap limits, sprint cancellation,
  slime bounce/damping, surface sampling, course gap margins.
- `tests/course-tests.js` (101 checks): schema, geometry, legacy adapter, technique tags and drill metadata.
- `tests/mechanics-tests.js` (114 checks): source-verified constants, walk/sprint/diagonal speeds,
  head-hitters, ladder enter/climb/hold/sneak/leave/jump-off/top-out, trapdoors, wall jumps,
  Mechanics Lab integration.
- `tests/training-tests.js` (59 checks): the 15 training courses, metadata, solid overlap, technique
  coverage, head-hitter cap, ladder ascent, every authored 4-block gap clearing from its runway, and
  a per-gap sprint-jump feasibility search over take-off/landing points and jump timing.
- `tests/lab-tests.js` (134 checks): all 21 Technique Labs, four-family grouping, stage course
  validity, solid overlap, straight-jump reachability, head-hitter cap, no-jump step-up, the six
  neo line geometries and a deterministic edge/jam landing search, backwards jump and sneak edge guard.

`npm run probes` runs `tests/technique-probes.js`, a report (not a suite) of what the engine can
currently do per technique: jump/gap limits, the 4-block run-up window, head-hitters, airborne
corner behaviour, ladder numbers and momentum chains. It always exits 0 and makes no pass/fail
claims. Real-client testing is specified in `docs/real-client-validation.md`.

The numbers that pin the port to 1.8.9 rather than a later version are:

| Check | 1.8.9 value | Why it differs later |
| --- | --- | --- |
| jump apex | `1.249` | 1.9 uses a `0.003` threshold → `1.252` |
| flat jump airtime | `12` ticks | same threshold change |
| walk / sprint / diagonal | `4.317 / 5.612 / 4.405` b/s | unchanged in 1.9, but pins the acceleration port |
| ladder climb | `0.1176` b/t after the `0.2` impulse | source formula, not a per-tick `0.2` |
| ladder slide | `0.15` b/t clamp | source clamp |
| step height | `0.6` | client `EntityPlayerSP` value |

`tests/fixtures/physics-stage2.js` is the frozen pre-parity engine. It is no longer compared
bit-for-bit (the faithful port intentionally differs); it is kept only as a historical reference.

## Source files consulted

- `Entity.java` — `moveEntity` (598-936), step-up (721-813), collision flags (818-854).
- `EntityLivingBase.java` — `jump` (1559-1571), `moveEntityWithHeading` (1602-1682),
  `onLivingUpdate` (1948-2044), `isOnLadder` (1134).
- `EntityPlayer.java` — movement speed (193), sprint air factor (627-631).
- `EntityPlayerSP.java` — sprint state and cancellation (801-821).
- `MovementInputFromOptions.java` / `MovementInput.java` — raw inputs.
- `AxisAlignedBB.java` — `calculateX/Y/ZOffset`, `intersectsWith`.
- `Block.java` — `onLanded` (1116-1119).
- `BlockSlime.java` — bounce and damping (44-69).
- `BlockLadder.java`, `BlockIce.java`, `BlockSoulSand.java` — block-specific rules.
- `World.java` — collision-box queries.
