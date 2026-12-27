# Parkour Lab launch notes

Run `npm start` and open http://localhost:8080. Use `npm run test:launch` for the new features and `npm test` for the full suite. Local play requires WebGL, a keyboard, a mouse and access to the Three.js CDN.

## Player guide

- Press the restart key (T by default) on the results screen to retry immediately. Trials practice repeats the same challenge. Split rows compare cumulative times with the previous best. Most time lost compares individual sections, so you can lose time on one section and still set a record.

- Settings → Run HUD switches between Standard and Minimal. Standard shows personal best, speed, falls and a medal target when available. The optional countdown shows time left to earn that medal. Minimal keeps the timer, checkpoint splits, progress and essential challenge limits. Trials keeps its challenge and scoring instructions. Press G for diagnostics and K for keystrokes by default.

- Campaign has How to play, the daily Mixed challenge, Leaderboard and Profile. The daily changes at midnight UTC. Daily results use the date at generation, even if the run finishes after midnight. The server accepts today's board only.
- Remix → Copy link includes the style, seed, difficulty, generation options and modifiers. Opening the link selects the route for generation. Shared links require the same game version. Localhost links work only for someone running a local copy.
- R returns to a checkpoint. P saves a manual practice point on a stable platform in Campaign, Remix or a custom course. This makes the current run unranked. T starts a fresh ranked attempt. These keys are rebindable. Trials uses its challenge selector. Building courses use their own checkpoints.
- Enable ghost recording before a run. Watch best ghost on the finish screen supports pause, scrub, three angles and playback speed. The recording stores runner motion for up to ten minutes. It does not record dynamic blocks or device states. Trials does not record ghosts.
- Profile shows course medals, daily clears, achievements and mode totals. New counters begin when this update is installed. Each of the first four achievements unlocks a jersey and wool palette in Settings.
- Export before clearing browser data. Profile → Save and restore covers progress, split times, Trials best, current Remix, preferences and controls. The browser keeps editor levels and IndexedDB ghosts separately. Import replaces the included categories after confirmation.
- Settings contains the graphics preset, FPS display, fullscreen, wool assistance and a landing ring. The optional ring marks the surface under your feet within five blocks during a jump. It is not a trajectory prediction. Automatic uses a lower pixel ratio on devices reporting four or fewer CPU threads or at most 4 GB of memory. The ring is disabled in Trials.

## Verified leaderboards

Run `npm start` or `npm run multiplayer`. The same-origin `/api/board` endpoint keeps the best 25 nicknames per main Campaign course and today's UTC daily. Use one server process and a persistent writable volume for `.parkour-scores.json.verified`. Legacy scores stay separate. Static hosting supports local play only for this feature.

After a finish, **Verified times** opens the board. Submit sends a public nickname, elapsed ticks and compressed movement, aim, interaction and respawn inputs. The server rebuilds the course and checks first movement through first finish in a worker. It saves only nicknames and verified times. Runs over 72,000 recorded ticks (including idle time) or 512 actions remain local. Manual practice checkpoints disable submission.

Verification checks physical reachability. It cannot establish who played or rule out scripted inputs. Matching nicknames share a record. For public hosting serve only the game assets and entry pages, put the board endpoint behind a production proxy, and keep private files out of the web root. The development server listens on loopback. Confirm distribution rights for supplied maps and media before publishing.

## Browser acceptance checks

1. Start How to play. Follow the movement prompts. Save a point, fall, and confirm the unranked finish leaves the previous best intact. Restart with T and check the ranked split display.
2. Open today's challenge, then compare its course with a copied Remix link in a fresh browser session. Try an offline leaderboard and confirm a local finish is still saved.
3. Watch a ghost across a respawn, seek to the end and switch camera views. On mobile check the Dockside clip, pause button and desktop handoff. With reduced motion or data saver enabled the video should wait for a tap. Enable reduced motion and check the menu and medal reveal.
4. Check FPS in Trials, Nightmare Mixed and Obstacles on the target laptop. Compare Performance and Balanced. Toggle bridge assist with wool already placed.
5. Export and import a backup in a separate browser profile. Verify key bindings, medals and the Trials score. Test that invalid files leave current progress unchanged.
