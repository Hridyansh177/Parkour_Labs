# Client trace recorder (Minecraft Java 1.18.1)

The repository side of the harness is [`tools/client-trace.js`](../../../tools/client-trace.js). It
parses a JSONL trace, rebuilds the same scenario with the 1.18.1 engine and replays the recorded
inputs tick by tick. A recorder that logs the player after every client tick is enough; the recorder
must not change movement.

> Status: reference implementation, **not compiled or run in this repository**. A trace becomes
> `GAME` evidence only after the session report in [`../README.md`](../README.md) is completed.

## 1. What to record

One JSON object per client tick, plus one `meta` record first:

```jsonl
{"type":"meta","format":"parkour-trace-1","mcVersion":"1.18.1","modVersion":"recorder 1.0","scenario":"flat","scenarioParams":{},"yawConvention":"minecraft","yawUnits":"deg"}
{"type":"tick","tick":0,"x":0.5,"y":4.0,"z":0.5,"vx":0,"vy":0,"vz":0,"yaw":0,"pitch":0,"onGround":true,"sprint":false,"sneak":false,"keys":{"forward":false,"back":false,"left":false,"right":false,"jump":false,"sneak":false,"sprint":false}}
{"type":"tick","tick":1,"x":0.5,"y":4.0,"z":0.5,"vx":0,"vy":0,"vz":0,"yaw":0,"pitch":0,"onGround":true,"sprint":false,"sneak":false,"keys":{"forward":true,"back":false,"left":false,"right":false,"jump":false,"sneak":false,"sprint":true}}
```

- `tick` starts at 0 for the state **before** the first replayed input. Tick `n` is the state after
  applying tick `n`'s keys.
- `x/y/z` are the player's feet position (`Entity.getX()` etc.). `yaw` is the F3 yaw in degrees
  (Minecraft convention), `pitch` is F3 pitch.
- `vx/vy/vz` may be omitted if the recorder cannot read velocity; replay then checks positions only.
- `keys` are the **vanilla key bindings**, not raw WASD: forward/back/left/right/jump/sneak/sprint.
  Record them as sampled at the end of the tick and hold each key across the tick boundary.
- `sprint` is the actual sprint state (`player.isSprinting()`), which can differ from the sprint key
  after a wall hit; it is used to initialise replay.
- Start recording only after the player is standing still, and record at least two ticks.

Minecraft yaw is converted by the replays with `engineYaw = 180 - yaw` (see
[`../../../docs/real-client-validation.md`](../../../docs/real-client-validation.md) §1.1). A trace
must say `yawConvention: "minecraft"`; the engine convention exists only for synthetic tests.

## 2. Reference Fabric recorder

`recorder/src/main/java/lab/parkour/trace/ParkourTraceRecorder.java` is a minimal client-only Fabric
mod. It:

- writes `parkour-trace.jsonl` in the run directory;
- starts/stops recording with **F8** (rebindable);
- reads `-Dparkour.scenario=<name>` and `-Dparkour.params=<json>` for the meta record;
- logs at `ClientTickEvents.END_CLIENT_TICK`, i.e. after movement and collisions for that tick.

Suggested project files (`build.gradle`, `gradle.properties`, `fabric.mod.json`) are in the same
directory. Versions are era-matched to 1.18.1: Loom 0.12.56, loader 0.14.25, Yarn 1.18.1+build.22,
Fabric API 0.46.6+1.18. Compile and run the mod outside this repository; do not add gameplay
changes.

## 3. Replay

```powershell
node tools/client-trace.js scenarios
node tools/client-trace.js replay docs/validation/traces/v04.jsonl --scenario flat
node tools/client-trace.js replay docs/validation/traces/v05-4.jsonl --scenario jump-lane --params '{"gap":4}'
```

`replay` prints the maximum per-axis position/velocity/yaw difference and the first diverging tick.
Default tolerances are `0.01` blocks, `0.02` b/t and `0.05°`; use `--pos-tol`, `--vel-tol`,
`--yaw-tol` or `--json`. A pass means the engine agrees with the trace; it is not proof of vanilla
parity unless the trace is archived and the session report says which client/options/run produced
it.

Use `compare` to diff two traces (for example a replay exported as JSONL) without rebuilding a
scenario:

```powershell
node tools/client-trace.js compare client.jsonl engine.jsonl
```

`tests/trace-tests.js` self-tests the parser/replayer with synthetic traces; it does not claim that a
real client has been recorded.
