# Real-client validation: Minecraft Java Edition 1.18.1

This is the reproducible protocol for turning **SOURCE**-verified rules (see
[`mc-1.18.1-parity.md`](mc-1.18.1-parity.md)) into **GAME**-verified rules. Nothing in this
repository has been run against a real 1.18.1 client yet. Until a trace is recorded and archived,
the engine is **source-audited and simulation-tested, not proven vanilla parity**.

Target: vanilla **Java Edition 1.18.1** (official launcher profile). Not Bedrock, not 1.8.9, not
1.19+.

The "engine expectation" column is the current deterministic output of `src/physics.js` at 20 TPS.
It is the value under test, not a claim about vanilla.

---

## 1. Harness

### 1.1 Client

- Official launcher, version **1.18.1**, no OptiFine, no gameplay mods, default resource pack.
- Options: FOV 70, **FOV Effects OFF**, vsync OFF, framerate limit 60.
- Sprint with the **sprint key** (default Left Ctrl), not double-tap W. Record which was used.
- Single-player only (integrated server tick is the client tick).
- A client-side trace recorder is acceptable (Fabric client mod or a debug logger) **only if it
  records the raw player position/velocity after each client tick and does not alter movement**.
  Record the mod name, version and hash.

### 1.2 World

Superflat, creative for building, survival for testing.

```
/gamemode creative
/gamerule doDaylightCycle false
/gamerule doMobSpawning false
/gamerule doFireTick false
/gamerule doTileDrops false
/difficulty peaceful
/time set 6000
```

**Base**: stone, top surface exactly `y = 4`, so a standing player reads `Y: 4.000` on F3.
`/fill` is capped at 32,768 blocks in 1.18.1; split large fills.

```
/fill -75 3 -75   75 3  -1 minecraft:stone
/fill -75 3   1   75 3  75 minecraft:stone
```

**Standard pieces** (all tops at `y = 4`, so every `/fill` uses `y = 3`):

```
# speed strip: 200 long, 3 wide, player runs +X
/fill 0 3 -1 200 3 1 minecraft:stone

# jump lane A: 6 wide, 6 long, leading edge at z = 0, run toward -Z
/fill -3 3 0 3 3 6 minecraft:stone

# jump lane B for a gap g: same size, leading edge at z = -g
/fill -3 3 -g-6 3 3 -g minecraft:stone

# 2-high ceiling over the lane (bottom at y = 6, i.e. 2 above the feet)
/fill -3 6 -12 3 6 0 minecraft:stone
```

Build one lane per gap width; do not reuse a lane between tests.

### 1.3 Timing and readout

- **Durations**: 60 fps video, 3 frames = 1 tick, or a stopwatch over a ≥20 s run.
- **Sub-tick events** (apex, head-hit): video frame stepping. Calibrate on V04 — a 12-tick airtime
  must be exactly 36 frames. If it is not, the recording is not tick-accurate; fix that first.
- **Tick counter**: 1.18.1 has `/tick` only in later versions; use a 10 Hz redstone clock
  (two 1-tick repeaters facing each other) feeding `scoreboard players add @p t 1`, or a
  client-side per-tick trace. A 2-tick resolution is enough for 12- and 2-tick airtimes.
- **Readout**: F3 in 1.18.1 shows 3 decimals. Treat ±0.001 as the floor. F3 `Y` is the feet
  position.

### 1.4 Measurement rules

- Speeds are measured **after** the acceleration ramp: begin timing 20 ticks after movement starts.
- Jump distance = **takeoff position → first landing position**, not platform edge to platform edge.
- Gap tests are binary: a technique that clears gap `g` must fail gap `g + 1`.
- One test, one record. Never merge two runs into one row.
- If a result is not reproducible on a second run, the verdict is `INCONCLUSIVE`, not `PASS`.

### 1.5 Tick trace harness

The repository-side harness is [`tools/client-trace.js`](../tools/client-trace.js). It parses a
JSONL trace, rebuilds one of its named scenarios with `src/physics.js` + `src/mechanics.js`, replays
the recorded inputs from the first state, and reports the maximum position/velocity/yaw difference
and the first diverging tick.

```powershell
node tools/client-trace.js scenarios
node tools/client-trace.js replay docs/validation/traces/v04.jsonl --scenario flat
node tools/client-trace.js replay docs/validation/traces/v05-gap4.jsonl --scenario jump-lane --params '{"gap":4}'
```

A recorder writes one record per client tick, plus a `meta` record:

```jsonl
{"type":"meta","format":"parkour-trace-1","mcVersion":"1.18.1","scenario":"flat","yawConvention":"minecraft","yawUnits":"deg"}
{"type":"tick","tick":0,"x":0,"y":4,"z":0,"vx":0,"vy":0,"vz":0,"yaw":0,"onGround":true,"sprint":false,"keys":{"forward":false,"jump":false,"sprint":false}}
```

`tick: 0` is the state before the first replayed input. `yaw` is the F3 yaw in degrees; the harness
converts it to the engine convention. A reference Fabric client recorder and the full field list are
in [`validation/harness/`](validation/harness/README.md). The recorder is not built by this
repository, and a trace is not `GAME` evidence until the session report in
[`validation/README.md`](validation/README.md) records the client, options, recorder hash and a
second agreeing run.

`tests/trace-tests.js` self-tests the parser/replayer on synthetic traces. It proves the harness is
deterministic; it does **not** prove vanilla parity.

---

## 2. P0 — gate tests

These must pass before any technique content is treated as verified.

### V01 · Walk speed

| | |
| --- | --- |
| Setup | speed strip; marker block at `x = 0` and `x = 200` |
| Start | `/tp @p 0 4 0`, face east (`Facing: east (+X)` on F3) |
| Input | hold `W` 20 s, timing starts when you pass `x = 2` |
| Engine expectation | **4.3172 b/s** → 86.34 blocks in 20 s |
| Record | `x` at start and end of the timed window, duration from video |
| Tolerance | ±1% |

### V02 · Sprint speed

Same as V01 with `Ctrl + W` held.

| | |
| --- | --- |
| Engine expectation | **5.6123 b/s** → 112.25 blocks in 20 s |
| Tolerance | ±1% |

### V03 · Diagonal speed

Flat ground, hold `W + A` (or `W + D`).

| | |
| --- | --- |
| Engine expectation | **4.405 b/s** total (≈3.115 per axis) |
| Tolerance | ±1% |

### V04 · Jump apex and airtime

| | |
| --- | --- |
| Setup | flat ground, standing still |
| Input | tap `Space` for one tick |
| Engine expectation | apex `Y = 4 + 1.252203 = 5.252203`; airtime **12 ticks** including the take-off tick |
| Record | frame of takeoff / each apex tick / landing; F3 `Y` at apex |
| Tolerance | apex ±0.003, airtime ±1 tick |

The 1.18.1 `0.003` motion threshold is what keeps the final small tick and produces `1.252203`.
1.8.9 reaches `1.249`; if you measure `1.249` on a supposedly 1.18.1 client, stop: the client or
the datapack is wrong.

### V05 · Sprint jump gap

| | |
| --- | --- |
| Setup | lanes at gap **3**, **4**, **5** |
| Start | sprint from `z = 5.5`, `x = 0` |
| Input | sprint, jump on the last tick before the edge |
| Engine expectation | **clears 4**, **fails 5** |
| Record | pass/fail per lane; landing `z` on the 4-gap lane |
| Tolerance | binary |

A 4-gap requires the take-off to happen on the last possible tick. If 4 fails, retry the timing
before recording FAIL.

### V06 · Walk jump gap

Lanes 1/2/3, walk and edge-jump.

| | |
| --- | --- |
| Engine expectation | **clears 2**, **fails 3** |
| Tolerance | binary |

### V07 · Sprint jump +1

1-block rise, lanes 2/3/4.

| | |
| --- | --- |
| Engine expectation | **clears 3**, **fails 4** |
| Tolerance | binary |

### V08 · Sneak edge

| | |
| --- | --- |
| Setup | 6×6 platform whose leading edge is at `z = 0`, 1-block drop beyond it |
| Input | hold `Shift + W` for 3 s |
| Engine expectation | stops with F3 `z ≈ -0.294` (edge + 0.294); `y` never leaves 4.000 |
| Record | final `z`, final `y`, whether you fell |
| Tolerance | ±0.03 |

Repeat facing all four compass directions. The stop distance must be the same.

### V09 · Step-up

| | |
| --- | --- |
| Setup | 0.5 slab (top `y = 4.5`), 1.0 block (top `y = 5`) |
| Input | walk into each; then sprint into each |
| Engine expectation | slab steps up (y = 4.5) walking **and** sprinting; the 1.0 block stops you |
| Record | final `y`, whether forward motion stopped |
| Tolerance | binary |

The exact `0.6` `maxUpStep` cannot be tested with vanilla blocks; only 0.5 (works) and 1.0
(blocks) are testable. The threshold itself stays SOURCE.

### V10 · Ladder climb, slide, hold and no jump-off

| | |
| --- | --- |
| Setup | wall at `z = -2` (`y 4..12`); ladder blocks at `z = -1`, `y 4..11`, facing south; floor top `y = 4` |
| Input | (a) `W` into the ladder 20 ticks; (b) release 20 ticks; (c) `Shift` 20 ticks; (d) `Space` 3 ticks |
| Engine expectation | (a) **+2.352** (0.1176 b/t); (b) 2 ticks still rise (+0.154 total), then **-0.15 b/t**; (c) holds after the residual rise; (d) climbs, never launches sideways |
| Record | `y` at each phase boundary; `x/z` during (d) |
| Tolerance | ±0.02 per phase |

Also confirm you can grab from the floor and top-out onto the ledge above. Record whether pressing
jump while on the ladder ever produces a sideways push (it must not).

### V11 · Trapdoor shape and interaction

| | |
| --- | --- |
| Setup | two platforms with a 1-block gap; one standard 1×1 trapdoor (`HALF=BOTTOM`, `FACING` north) in the gap, top face at the platform top |
| Input | walk across closed; aim and right-click to open; drop through; close from above |
| Engine expectation | closed slab is `3/16` thick and flush; open plate is `3/16` thick and one block high on the hinge side; both are solid; the open hole is passable |
| Record | F3 `Y` while standing on it, whether the plate blocks you, whether the hole drops you |
| Tolerance | qualitative + `Y` ±0.01 |

Repeat with `HALF=TOP`; the open plate must sit in the block below the slab.

---

## 3. P1 — should pass

| ID | Test | Setup / input | Engine expectation | Tolerance |
| --- | --- | --- | --- | --- |
| V12 | Sprint cancel (head-on) | sprint into a wall | sprint ends | binary |
| V13 | Minor scrape | sprint at a wall at ~5–7° | sprint **survives** (1.18.1 minor-collision rule) | binary |
| V14 | Sprint + crouch | start sprinting, then hold `Shift` | sprint stays active while crouched | binary |
| V15 | Head-hitter | 2-high ceiling; jump under it | rise **0.200**; horizontal momentum continues | ±0.01 |
| V16 | Ice | sprint on ice | steady speed differs from stone; record it | ±1% |
| V17 | Blue ice | sprint on blue ice | steady speed differs from ice; record it | ±1% |
| V18 | Slime bounce | `minecraft:slime` top `y = 4`; drop from +2 / +5 / +10 | upward apex equals the drop height minus drag losses; `Shift` → **no bounce** | ±0.05 |
| V19 | Trapdoor top half | `HALF=TOP` | plate occupies the block below the slab | binary |

V13 is the main 1.18.1-specific movement change in this migration. A 1.8.9 client cancels sprint
on any horizontal collision; a 1.18.1 client keeps it when the collision is minor (angle below
8°).

---

## 4. P2 — optional / lore check

| ID | Test | Engine expectation | Note |
| --- | --- | --- | --- |
| V20 | Slime damping | after landing with no input, horizontal motion decays by `0.4 + 0.2|vy|` per tick | confirms `SlimeBlock.stepOn` |
| V21 | Ledge reach | 1.0 reached; 1.252 is the measured apex; 1.5+ not reached | 1.25 is not buildable; use a slab for 1.5 |
| V22 | Ladder-to-ladder | with two facing ladders, releasing and moving across can re-grab | no jump-off is involved |
| V23 | Pose | crouch under a 1.5-high gap; swim/crawl under a 0.6-high gap | eye height changes to 1.27 / 0.4 | qualitative |

---

## 5. Recording and promotion

One file per session: `docs/validation/1.18.1-YYYY-MM-DD.md`; raw traces in
`docs/validation/traces/`; media in `docs/validation/media/`.

```
| ID | Verdict | Measured | Delta vs engine | Evidence | Notes |
|----|---------|----------|-----------------|----------|-------|
| V04 | PASS | 1.252 / 12t | 0.000 | v04.mp4, traces/v04.jsonl | threshold tick present |
```

Verdicts: `PASS`, `FAIL`, `INCONCLUSIVE`.

Promotion to **GAME** requires all four:

1. vanilla 1.18.1 client, harness from §1;
2. measured value inside the tolerance;
3. evidence linked in the session file;
4. a second independent run agreeing.

Then update the matching row in `docs/mc-1.18.1-parity.md` from `SOURCE`/`UNVERIFIED` to `GAME`
and cite the test ID. No rule is promoted on a single run, and none is promoted from a video that
failed the V04 frame calibration.

---

## 6. What vanilla blocks cannot verify

- The exact **0.6** `maxUpStep` threshold — no 0.6-high full block exists.
- The **0.003** motion threshold directly — only its apex/airtime signature.
- The step-candidate tie-break inside `Entity.collide`.
- The sneak probe depth (`0.6`) directly — only the resulting stop position is observable.
- The minor-collision angle threshold directly — only survive/cancel outcomes near 8°.
- Anything the engine does not model: water/lava, cobweb, powder snow, scaffolding, vines, potions,
  entity pushing, stairs/fences/walls/panes collision.

These stay SOURCE or NOT MODELLED and are listed as gaps rather than silently accepted.

---

## 7. Session checklist

1. Version shows `1.18.1` on the F3 line and the title screen.
2. V04 frame calibration passes (36 frames for 12 ticks).
3. All P0 tests recorded, one row each.
4. Any FAIL re-run once before it is written down.
5. `docs/mc-1.18.1-parity.md` updated only for PASS rows with evidence.
6. Technique work stays labelled `unproven` while any P0 test is FAIL or INCONCLUSIVE.
