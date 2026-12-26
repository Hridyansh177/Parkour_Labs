# Parkour Lab launch roadmap

Start with the HUD. A first-time player should be able to see the next landing, understand the target and retry a missed jump without opening a menu.

Unchecked items include playtests for features already available. Check them off when the described result works in a release build.

## Before public beta

### 1. Gameplay HUD

- [ ] Keep the timer, checkpoint count and next medal target readable without covering a landing. Test at 1280×720 and 1920×1080.
- [x] Add a minimal HUD and optional medal countdown. Keep coordinates, timing diagnostics and keystrokes available on demand.

### 2. Finish and retry

- [x] Show the medal, time gained or lost against the personal best and the most costly split. Handle a first clear without a previous time.
- [x] Make retry immediate from the keyboard. Check that skipping the medal animation and enabling reduced motion both work.

### 3. First run and settings

- [ ] Play How to play and Dockside Dash with a new profile. Teach movement as needed, dismiss learned prompts and respect rebound keys.
- [ ] Verify graphics presets and fullscreen. Evaluate an FPS cap, render distance, scalable text and cues that work without color.

### 4. Daily challenge and sharing

- [ ] Verify the same daily Mixed route in two fresh sessions, including the UTC rollover.
- [ ] Test copied Remix links on another device. Add an optional target time and explain incompatible versions.

### 5. Save protection

- [ ] Round-trip progress, controls, cosmetics and records through export and import. Reject damaged files without losing the current save.
- [ ] Add automatic recovery from the last good save. Explain which editor levels and ghost recordings need separate backups.

### 6. Performance and release checks

- [ ] Record frame times and memory on a low-end laptop in Campaign, Mixed Nightmare, Trials and Obstacles. Repeat after 20 level switches and rapid restarts.
- [ ] Run `npm test`, `npm run test:resources` and the [browser checks](LAUNCH.md#browser-acceptance-checks) against a fresh build.
- [ ] Review third-party credits and redistribution permissions. Verify that the deployed build excludes scores, drafts and development tools.

### 7. Public beta

- [ ] Invite first-time and experienced players. Collect the mode, course or seed, browser, device and reproduction steps with each report.
- [ ] Prioritize lost saves, unfinishable routes, loading failures and repeatable frame drops before widening access.

## Replay value and personality

- [ ] Feature a weekly challenge with a cosmetic reward.
- [ ] Expand mastery goals with flawless runs, clear streaks and technique challenges.
- [ ] Add playtime, favorite courses, jumps, falls and a personal improvement history to Profile.
- [ ] Hide cosmetic unlocks behind discoverable achievements.
- [ ] Unify menus, medal artwork and prestige badges. Try a campaign backdrop and skippable level introductions.
- [ ] Prototype lightweight themed particles with a strict cap and reduced-motion support.
- [ ] Add occasional death messages and achievement callbacks that never delay a retry.

## After launch

- [ ] Expand local boards into hosted leaderboards with score validation.
- [ ] Share ghost races with friends asynchronously.
- [ ] Support community maps with version checks and reporting.
- [x] Document [private rooms and ranked multiplayer](../MULTIPLAYER.md) in Phase 0.
- [x] Build the [Phase 1 service](../multiplayer/README.md) and verify two local clients can connect without affecting solo play.
- [x] Add local private room invitations, readiness, host transfer and reconnects.
- [x] Compare multiplayer movement with solo replay inputs.
- [x] Add remote players, private races, seeded rounds, Trials and local ranked rehearsal.
- [ ] Playtest private races, then validate ranked Sprint with test accounts before enabling live ratings.
- [ ] Rotate seasonal Parkour Trials events.
