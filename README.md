# Parkour Lab

**Multiplayer public beta** · [Play free on desktop](https://hridyansh177.github.io/Parkour_Labs/index.html?mode=multiplayer) · [Report a beta issue](https://github.com/Hridyansh177/Parkour_Labs/issues/new?template=beta.yml)

Race with 2–8 players. Enter a guest name, create a private room and share its invite with friends. Try Dockside Dash first, then race a Mixed Remix seed. The first connection can take about a minute.

A first-person browser parkour game by [Hridyansh Sethi](https://github.com/Hridyansh177). Learn a route, race your best ghost, or share a seed and see who can clear it fastest.

[Launch roadmap](docs/ROADMAP.md) · [Multiplayer plan](MULTIPLAYER.md) · [Player guide](docs/LAUNCH.md) · [Report a bug](https://github.com/Hridyansh177/Parkour_Labs/issues/new)

## Play locally

Use Node.js 22 or 24 with npm, a desktop browser with WebGL, a keyboard and a mouse. The browser loads Three.js r128 from cdnjs, so the first load needs internet access. No npm packages are required.

```sh
git clone https://github.com/Hridyansh177/Parkour_Labs.git
cd Parkour_Labs
npm start
```

Open [the game](http://localhost:8080/) and start with **Campaign → How to play**. Use the local server so the browser can load the game modules.

Use [the landing page](http://localhost:8080/landing.html) for a shareable introduction. The root URL still opens the game directly.

## First visit

First Pier teaches jumping, checkpoint recovery and sprint jumps. Try to reach the gold landing in 60 seconds, or take as long as you need. Skip the introduction from the welcome screen or pause menu. Select **How to play** to revisit it. Direct room invites and shared Remix links bypass the welcome screen.

Tutorial runs leave records, rewards and Campaign statistics alone. New profiles use a 100° field of view. Saved camera settings take precedence.

## Pick a run

| Mode | What to try |
| --- | --- |
| Campaign | Learn movement on handcrafted routes, earn medals and compare checkpoint splits. |
| Remix | Generate Classic or Mixed courses across seven difficulties. Copy a seed link or race the daily challenge. |
| Parkour Trials | Choose bonus paths and an ending against the clock, or practice individual challenges. |
| Obstacles | Bridge across seven courses from Beginner to Nightmare using unlimited wool. Adjust placement assistance in Settings. |
| [Course Builder](http://localhost:8080/editor.html) | Design and play custom courses locally. |

## Default controls

| Action | Keys |
| --- | --- |
| Move and look | WASD and mouse |
| Jump, sprint, sneak | Space, F (toggle), Left Shift |
| Interact | E |
| Respawn or restart | R or T |
| Set a practice point | P on supported courses. This makes the attempt unranked. |
| Change camera | V |
| Toggle debug data or key display | G or K |
| Leave course | Q |

Tap **F** to enable sprint while moving forward. Tap it again to walk. The toggle survives retries and clears when you return to the menu. **Settings** and **Controls** let you switch to Hold or enable double-tapping your forward key. No-sprint courses still enforce their rules.

Touch-only phones and tablets open a lightweight [mobile preview](mobile.html). **Send to computer** opens the device share sheet, with email and clipboard alternatives. Desktop links preserve shared seeds, room invites and ghosts. Sending a localhost address requires the game to be running on the receiving computer.

With ghosts enabled, finish a Campaign or Remix run under 10 minutes and choose **Share ghost**. Friends can open the link and select **Race ghost**, or paste it under **My runs → Paste ghost link** on a matching build. The link contains a compressed visual replay and the course reference. Anyone with it can view the run. Localhost links need a local copy, and some messaging apps may truncate long links. Shared times are unverified.

Rebind controls in Settings. Use **Profile → Save and restore** before clearing browser data. Ghost recordings and editor levels are stored separately from the exported profile.

## GitHub Pages

[Play Parkour Lab](https://hridyansh177.github.io/Parkour_Labs/) · [Deployment history](https://github.com/Hridyansh177/Parkour_Labs/actions/workflows/pages.yml)

Pull requests into `main` run the game and multiplayer suites and check the static build. Pushes to `main` and manual runs on `main` publish only after both jobs pass. Keep **Settings → Pages → Source** set to **GitHub Actions**. To roll back, revert the offending commit and let the checks run again.

The workflow stages only the built browser assets in a fresh `_site/` directory. [Play on GitHub Pages](https://hridyansh177.github.io/Parkour_Labs/) and choose Multiplayer → Create room to invite up to seven friends by link or code. The [Render server](multiplayer/deploy/README.md) can take about a minute to wake. Solo play and ghost links work independently. Verified scores and ranked matchmaking are unavailable on Pages.

## Development and release

| Command | Purpose |
| --- | --- |
| `npm test` | Run the main automated suite. |
| `npm run test:resources` | Check rendering resources, skins, camera and scenery. |
| `npm run test:readiness` | Run performance, launch, release and multiplayer checks after installing multiplayer dependencies. |
| `npm run test:performance` | Run automated performance checks. Measure browser FPS separately. |
| `npm run build` | Generate the release in `scripts/release/`. |
| `npm run preview` | Serve the build at [localhost:8081](http://localhost:8081/). |

For static hosting, publish the browser assets listed in the generated `scripts/assets.json` manifest relative to the release directory. After a Campaign or daily finish, choose **Verified times** to submit your recorded inputs. A worker replays the run on the same-origin `/api/board` service and checks the finish time. Static hosting alone cannot verify runs. The included Node server listens on loopback and stores scores locally. See [launch notes](docs/LAUNCH.md) for board limitations and manual checks.

## Personal runs

Open **My runs** from Campaign or Remix. Recent keeps the last 12 Campaign routes and Remix configurations. Favorite up to 60, including the exact seed and options. **Mastery** tracks gold and clean finishes separately. A mastery medal needs both on the same route.

**Weekly cup** uses three Campaign courses and resets Monday at 00:00 UTC. Solo totals combine the best time for each leg that week. Hosts can select the matching lineup in a private Grand Prix, where race points determine standings. **Weekly modifier** in Remix loads a shared seed and rule for the week.

Use **Export best ghost** on a Campaign finish screen. A friend can load the file in **My runs** and race it on the matching layout. Imports are visual opponents only. The game never copies a friend's time to your profile.

Open **Help & backups** to export progress before changing devices or hosting addresses, restore a save, or prepare a bug report. Browser storage is specific to the site address. Ghost recordings and editor maps are separate. At startup the game keeps one validated local profile snapshot for recovery if the next stored profile is unreadable.

## Multiplayer development

Try [private lobbies](multiplayer/README.md) in two tabs on the same computer. Run `npm --prefix multiplayer ci` once, then `npm run multiplayer`. Open the printed address and select Multiplayer. Regular solo play still uses `npm start`. Private races and 1v1 ranked rehearsal run locally. Public matchmaking is offline.

## Project guide

- `index.html` and `launch.css` provide the page shell, HUD markup and styles.
- `src/game.js` wires the browser controllers together once and handles course starts, retries and simulation ticks. `src/game-state.js` owns live settings, progress and mode loading.
- `src/menus.js`, `src/input.js` and `src/results.js` handle navigation, controls and finish screens.
- `src/world-renderer.js` manages Three.js scenes and resources. `src/render-loop.js` schedules frames and ticks. `src/run-hud.js` updates the HUD and `src/ghost-race.js` records and plays ghosts.
- `src/` contains movement, courses, generators, progression and shared resources.
- `scripts/` contains the server, leaderboard, generation worker and release builder.
- `tests/` and `tools/` contain replays, automated checks and analysis tools.

Movement targets Minecraft Java 1.18.1. See the [movement notes](docs/mc-1.18.1-parity.md) and [client validation guide](docs/real-client-validation.md) for differences and verification limits.

## Credits

Rendering uses [Three.js](https://threejs.org/). Trials uses map data adapted from [Parkour Warrior 28](https://github.com/LightedTechnology/Parkour-Warrior-28) and shape data from [PrismarineJS minecraft-data](https://github.com/PrismarineJS/minecraft-data). Parkour Lab is an independent fan project.
