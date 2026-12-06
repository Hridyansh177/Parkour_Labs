# Real-client validation artifacts

This directory holds **evidence** from real Minecraft Java Edition 1.18.1 clients. It is currently
empty of sessions: no trace has been recorded, so no rule is `GAME`-verified yet.

- `harness/` — the recorder side of the trace harness: what to log, and a reference Fabric client
  recorder. The repository-side parser/replayer is [`tools/client-trace.js`](../../tools/client-trace.js).
- `traces/` — raw `.jsonl` client traces, one file per scenario run.
- `media/` — video/screenshots referenced by a session.
- `1.18.1-YYYY-MM-DD.md` — one session report per recording day (template below).

The protocol that defines the tests (V01–V23), tolerances and promotion rules is
[`../real-client-validation.md`](../real-client-validation.md).

## Session template

```markdown
# 1.18.1 validation — YYYY-MM-DD

- Client: Minecraft Java 1.18.1, official launcher
- Recorder: <mod name / version / sha256>, or "manual F3 + video"
- Options: FOV 70, FOV Effects OFF, vsync OFF, 60 fps cap
- World seed / superflat preset:
- Sprint input: sprint key / double-tap W

| ID | Verdict | Measured | Delta vs engine | Evidence | Notes |
|----|---------|----------|-----------------|----------|-------|
| V04 | | | | | |

Calibration: V04 airtime = ___ frames at 60 fps (must be 36).
Second-run agreement: yes / no / not done.
```

## Promoting a rule

Only after the session report exists, the trace replays within tolerance, and a second independent
run agrees, update the status column in [`../mc-1.18.1-parity.md`](../mc-1.18.1-parity.md) and cite
the session file and test ID. A trace that passes `tools/client-trace.js replay` is still **SIM**
agreement until the client/version/options are recorded and archived here.
