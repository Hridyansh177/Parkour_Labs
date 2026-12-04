# Real-client validation: Minecraft Java Edition 1.8.9

This document is the reproducible test plan for converting the engine's **SOURCE**-verified rules
(see `mc-1.8.9-parity.md`) into **GAME**-verified ones. Nothing here has been run against a real
client yet. A rule becomes GAME only through the procedure in §5.

Target: vanilla **Java Edition 1.8.9** (official launcher profile). Not Bedrock, not 1.9+.

The "engine expectation" column is the current deterministic output of `src/physics.js` at 20 TPS.
It is the value under test, not a claim about vanilla.

---

## 1. Harness

### 1.1 Client

- Official launcher, version **1.8.9**, no OptiFine, no mods, default resource pack.
- Options: FOV 70, **FOV Effects OFF**, vsync OFF, framerate limit 60, smooth lighting irrelevant.
- Sprint with the **sprint key** (default Left Ctrl), not double-tap W. Record which was used.
- Single-player only (integrated server tick is the client tick).

### 1.2 World

Superflat, creative for building, survival for testing.

```
/gamemode 1
/gamerule doDaylightCycle false
/gamerule doMobSpawning false
/gamerule doFireTick false
/gamerule doTileDrops false
/difficulty peaceful
/time set 6000
```

**Base**: stone, top surface exactly `y = 4`, so a standing player reads `Y: 4.000` on F3.
`/fill` is capped at 32,768 blocks in 1.8.9, so build in quarters:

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
- **Tick counter**: 1.8.9 has no tick command and a true 20 Hz redstone clock is not buildable
  (minimum repeater period is 2 ticks). A 10 Hz clock (two 1-tick repeaters facing each other)
  feeding `scoreboard players add @p t 1` gives 2-tick resolution, enough for 12- and 2-tick
  airtimes.
- **Readout**: F3 in 1.8.9 shows 3 decimals. Treat ±0.001 as the floor. F3 `Y` is the feet
  position.

### 1.4 Measurement rules

- Speeds are measured **after** the acceleration ramp: begin timing 20 ticks after movement starts.
- Jump distance = **takeoff position → first landing position**, not platform edge to platform edge.
- Gap tests are binary: a technique that clears gap `g` must fail gap `g + 1`.
- One test, one record. Never merge two runs into one row.
- If a result is not reproducible on a second run, the verdict is `INCONCLUSIVE`, not `PASS`.

---

## 2. P0 — gate tests

These must pass before any technique content is authored.

### V01 · Walk speed

| | |
| --- | --- |
| Setup | speed strip; marker block at `x = 0` and `x = 200` |
| Start | `/tp @p 0 4 0`, face east (`Facing: east (+X)` on F3) |
| Input | hold `W` 20 s, timing starts when you pass `x = 2` |
| Engine expectation | **4.317 b/s** → 86.3 blocks in 20 s |
| Record | `x` at start and end of the timed window, duration from video |
| Tolerance | ±1% (86.3 ± 0.9 blocks) |

### V02 · Sprint speed

Same as V01 with `Ctrl + W` held.

| | |
| --- | --- |
| Engine expectation | **5.612 b/s** → 112.2 blocks in 20 s |
| Tolerance | ±1% |

### V04 · Jump apex and airtime

| | |
| --- | --- |
| Setup | flat ground, standing still |
| Input | tap `Space` for one tick |
| Engine expectation | apex `Y = 5.249` (from 4.000, i.e. **+1.249**); airtime **12 ticks**; the apex value appears on **two consecutive ticks** |
| Record | frame of takeoff / each apex tick / landing; F3 `Y` at apex |
| Tolerance | apex ±0.003, airtime ±1 tick |

The 2-tick apex hang is the signature of the 1.8.9 `0.005` motion threshold. 1.9+ reaches `1.252`
and does not hang. If you measure `1.252`, stop: the client is not 1.8.9.

### V05 · Sprint jump gap

| | |
| --- | --- |
| Setup | lanes at gap **3**, **4**, **5** |
| Start | sprint from `z = 5.5`, `x = 0` |
| Input | sprint, jump on the last tick before the edge |
| Engine expectation | air distance **3.629**; **clears 4**, **fails 5** |
| Record | pass/fail per lane; landing `z` on the 3-gap lane |
| Tolerance | binary |

A 4-gap requires the takeoff to happen on the last possible tick. If 4 fails, retry the timing
before recording FAIL — see V08.

### V09 · Sneak edge

| | |
| --- | --- |
| Setup | platform whose leading edge is at `z = 0`, 1-block drop beyond it |
| Input | hold `Shift + W` for 3 s |
| Engine expectation | stops with F3 `z ≈ -0.29` (edge + 0.29); `y` never leaves 4.000 |
| Record | final `z`, final `y`, whether you fell |
| Tolerance | ±0.03 |

Repeat facing all four compass directions. The stop distance must be the same.

### V12 · Ladder climb, slide and hold

| | |
| --- | --- |
| Setup | wall at `z = -2` (`y 4..12`); ladder blocks at `z = -1`, `y 4..11`, facing south; floor top `y = 4` |
| Input | (a) `W` into the ladder 20 ticks; (b) release 20 ticks; (c) `Shift` 20 ticks |
| Engine expectation | (a) **+2.352** (0.1176 b/t); (b) 2 ticks still rise (+0.154 total), then **-0.15 b/t**; (c) holds after the residual rise |
| Record | `y` at each phase boundary |
| Tolerance | ±0.02 per phase |

Also confirm you can grab from the floor and top-out onto the ledge above.

### V13 · Step-up

| | |
| --- | --- |
| Setup | 0.5 slab (top `y = 4.5`), 1.0 block (top `y = 5`) |
| Input | walk into each; then sprint into each |
| Engine expectation | slab steps up (y = 4.5) walking **and** sprinting; the 1.0 block stops you |
| Record | final `y`, whether forward motion stopped |
| Tolerance | binary |

The exact `0.6` threshold cannot be tested with vanilla blocks; only 0.5 (works) and 1.0 (blocks)
are testable. The threshold itself stays SOURCE.

---

## 3. P1 — should pass

| ID | Test | Setup / input | Engine expectation | Tolerance |
| --- | --- | --- | --- | --- |
| V03 | Diagonal speed | flat, hold `W + A` | **4.405 b/s** total, 3.115 per axis (2% faster than straight — real 1.8.9 quirk) | ±1% |
| V06 | Walk jump gap | lanes 1/2/3, walk and edge-jump | air **2.035**; clears 2, fails 3 | binary |
| V07 | Sprint jump +1 | 1-block rise, lanes 2/3/4 | clears 3, fails 4 | binary |
| V08 | Edge fall + late jump | 1-block drop; walk off, then jump one tick late | stays at `y = 4` until the box clears the edge; the late jump still works | qualitative |
| V10 | Slime bounce | `minecraft:slime` top `y = 4`; drop from +2 / +5 / +10 | apex **+1.299 / +3.529 / +6.332**; `Shift` → **no bounce** | ±0.05 |
| V14 | Head-hitter | 2-high ceiling; jump under it | rise **0.200**, airtime **3 ticks** (jump tick + 2), sprint preserved; a 3-gap under the ceiling is **not** clearable | ±0.01 / ±1 tick |
| V15 | Sprint cancel | sprint head-on into a wall, then a glancing hit | sprint ends on any horizontal collision | binary |

V08 is qualitative because a 1-tick-late jump is not reliably reproducible by hand. Record the
attempt count and mark `INCONCLUSIVE` if it cannot be repeated.

---

## 4. P2 — optional / lore check

| ID | Test | Engine expectation | Note |
| --- | --- | --- | --- |
| V11 | Slime damping | after landing with no input: 0.034, 0.025, 0.009, 0.007 → stop in ~4 ticks | stone for comparison: 0.153, 0.084, 0.046, 0.025, 0.014, 0.007 |
| V16 | Ice | sprint ≈ **5.40–5.52**, slightly *below* stone 5.61 | contradicts the common "ice is faster" belief; the advantage is in sprint-jump chains, not ground speed |
| V17 | Ledge reach | 1.0 reached; 1.25 / 1.5 / 2.0 not reached | 1.25 is not buildable; use 1.5 (slab on a block) |

---

## 5. Recording and promotion

One file per session: `docs/validation/1.8.9-YYYY-MM-DD.md`; media in `docs/validation/media/`.

```
| ID | Verdict | Measured | Delta vs engine | Evidence | Notes |
|----|---------|----------|-----------------|----------|-------|
| V04 | PASS | 1.249 / 12t | 0.000 | v04.mp4 | 2-tick apex hang confirmed |
```

Verdicts: `PASS`, `FAIL`, `INCONCLUSIVE`.

Promotion to **GAME** requires all four:

1. vanilla 1.8.9 client, harness from §1;
2. measured value inside the tolerance;
3. evidence linked in the session file;
4. a second independent run agreeing.

Then update the matching row in `docs/mc-1.8.9-parity.md` from `SOURCE` to `GAME` and cite the
test ID. No rule is promoted on a single run, and none is promoted from a video that failed the
V04 frame calibration.

---

## 6. What vanilla blocks cannot verify

- The exact **0.6** step threshold — no 0.6-high block exists.
- The **0.005** motion threshold directly — only its 2-tick apex signature.
- The step-up candidate-A/B tie-break — internal to `Entity.moveEntity`.
- The sneak probe depth (`1.0`) — only the resulting stop position is observable.
- Anything the engine does not model: water/lava, cobweb, soul sand, potions, entity pushing,
  stairs/fences/walls/panes collision, real `BlockLadder` shapes.

These stay SOURCE or NOT MODELLED and are listed as gaps rather than silently accepted.

---

## 7. Session checklist

1. Version shows `1.8.9` on the F3 line and the title screen.
2. V04 frame calibration passes (36 frames for 12 ticks).
3. All P0 tests recorded, one row each.
4. Any FAIL re-run once before it is written down.
5. `docs/mc-1.8.9-parity.md` updated only for PASS rows with evidence.
6. Technique work stays blocked while any P0 test is FAIL or INCONCLUSIVE.


## Neo reference values (from the supplied 1.8.9 tutorial video)

Read caption by caption (OCR plus frame review of the 160 s neo tutorial). These are claims from the video; the engine does not use them. An earlier version of this table put the triple neo's numbers on the single neo; this is the corrected mapping.

| Neo | What the video says |
|---|---|
| Z-facing single | Go right up to the corner. Look almost straight ahead but slightly outward, then jump. HH timing is not necessary. After jumping you can start facing back inward. |
| Z-facing double | Same first steps (very corner, face slightly outward). The difference: use headhitter (HH) timing when you jump. |
| Z-facing triple | Start on the 3x3 platform. Go outward from the border between two blocks until X ends in .863 or .137. Look right next to the neo at F3 yaw ±168.5° or ±11.5°. Use HH timing; do not start turning before the third jump. |
| X-facing single | Almost exactly like the Z-facing single; move slightly away from the corner so you do not hit it. |
| X-facing double | Same as the Z-facing double, but move away from the corner before you jump. Use HH timing. |
| X-facing triple | Go to the very corner of the 3x3 platform. Face F3 yaw ±68.5° or ±111.5°. The rest is the same as the Z-facing triple. |
| All | Do not press A or D while you jump (it slows you down). Minecraft can register two presses within about 50 ms as simultaneous; that is luck. |

Engine check (see tests/lab-tests.js):
- With a 1-wide landing and a run-up of about 1.5 blocks, the engine clears the single and double neos from a short run-in: edge offset 0.363 from the line centre, camera 11.5° (Z) or 21.5° (X) off the line, jump at the wall, turn back after take-off. Those are engine-tested starting values, not the video's single/double numbers (the video gives numbers only for the triple).
- **Open discrepancy:** a standing start pressed against the wall ("go right up to the corner") clears none of the six neos in the engine, in any timing from a Jam to HH 3, over a wide sweep of offsets and angles. If the real game clears a neo from a standing start, the engine's corner handling differs. Only a real-client trace can settle this.
- The triples are not cleared on a 1-wide landing, and the lab triple is a simplified wall, not the tutorial's 3x3-platform setup.
- HH timing cannot be tested from the run-in, because Forward is held throughout.

Caveats:
- Real F3 yaw 0 faces +Z; this engine's yaw 0 faces -Z. The listed yaws are symmetric, so they map to "degrees off the line".
- OCR of 640x360 frames is noisy; where a caption was garbled it was cross-checked against the frames, but a missed caption is possible.
- No 4-block jump data appears in either video, so the 4-block jump is still unproven.

## Practice overlay (Technique Lab)

Labs now show an F3-style overlay (toggle with G by default, rebindable in Controls as "Practice overlay (labs)"; the setting is remembered. F3 is not used because browsers reserve it for Find): X / Y / Z to 5 decimals, F3 yaw with the facing axis, the last jump timing, and the held keys.

- Yaw is converted to the real F3 convention (F3 yaw = 180 - engine yaw), so numbers from tutorials can be compared directly.
- In neo labs the across-line coordinate is shifted by 0.5 so block edges sit on whole numbers; a 0.363 offset from the line centre then reads as X ending in .863 (or .137), as in the tutorial.
- Timing names implemented (definitions from the fundamentals video captions): `Jam` (movement key and Jump on the same tick), `HH n Ticks` (movement key n x 50 ms before Jump), `Pessi -n Ticks` and `Max Pessi` (Jump first, movement key n ticks later; Max Pessi is -1 tick), `FMM n Ticks` and `Max FMM` (sprint pressed n ticks after a Jam/HH jump made without sprint; Max FMM is 1 tick), and the `BW` prefix when the Back key is used (`BWJam`, `BWHH n`). Milliseconds are ticks x 50; real ms are not measured. `Unshift Tap` appears in the video but its definition was not confirmed, so it is not implemented.
- The overlay is display-only and never feeds the physics. Logic and tests live in `src/practice-hud.js` and `tests/practice-hud-tests.js`.

## Keystroke display (all modes)

A W / A S D / Sneak Sprint / Space display sits bottom-right in every mode (campaign, training, library, labs, custom courses) while playing. Toggle with K by default (rebindable as "Keystroke display"). It reads the same key state the physics samples each tick.
