# Reference Fabric recorder

This is a **reference** client mod for producing the JSONL traces consumed by
[`tools/client-trace.js`](../../../../tools/client-trace.js). It is not compiled or run by this
repository and it must not change movement, tick order or input handling.

## Build

Use Gradle **7.5.x** (Fabric Loom `0.12.56` does not support Gradle 8), JDK 17:

```powershell
cd docs/validation/harness/recorder
gradle build
```

The jar lands in `build/libs/`. Install it with Fabric Loader `0.14.25` and Fabric API
`0.46.6+1.18` for Minecraft **1.18.1**. Do not add OptiFine or any movement/gameplay mod.

## Record

1. Launch the 1.18.1 profile with the recorder and the scenario properties:

   ```text
   -Dparkour.scenario=flat
   -Dparkour.out=C:\traces\v04.jsonl
   ```

   For a parameterised scenario add `-Dparkour.params={"gap":4}` (JSON object, quoted for your
   launcher).
2. Stand still on the test platform, press **F8**, and perform the protocol input.
3. Press **F8** again to stop. The file is flushed every 20 ticks and closed on stop.
4. Replay it:

   ```powershell
   node tools/client-trace.js replay C:\traces\v04.jsonl --scenario flat
   ```

If the scenario name is not in `tools/client-trace.js`, add it there first; do not edit the trace
to fit the engine.

## Known limits

- Key states are sampled at `END_CLIENT_TICK`. Hold each key across the tick boundary so the
  sampled state is the state the game used.
- `getVelocity()` is the player's velocity after the tick; if a future mapping changes this, omit
  `vx/vy/vz` and compare positions only.
- The recorder starts on the state *before* the first replayed input (tick 0) and logs one record per
  following tick.
- This mod only reads state. Any patch that changes movement invalidates the trace.
