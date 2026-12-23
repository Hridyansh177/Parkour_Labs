# Parkour Lab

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

## Pick a run

| Mode | What to try |
| --- | --- |
| Campaign | Learn movement on handcrafted routes, earn medals and compare checkpoint splits. |
| Remix | Generate Classic or Mixed courses across seven difficulties. Copy a seed link or race the daily challenge. |
| Parkour Trials | Choose bonus paths and an ending against the clock, or practice individual challenges. |
| Obstacles | Place wool and bridge across gaps. Adjust placement assistance in Settings. |
| [Course Builder](http://localhost:8080/editor.html) | Design and play custom courses locally. |

## Default controls

| Action | Keys |
| --- | --- |
| Move and look | WASD and mouse |
| Jump, sprint, sneak | Space, Left Ctrl, Left Shift |
| Interact | E |
| Respawn or restart | R or T |
| Set a practice point | P on supported courses. This makes the attempt unranked. |
| Change camera | V |
| Toggle debug data or key display | G or K |
| Leave course | Q |

Rebind controls in Settings. Use **Profile → Save and restore** before clearing browser data. Ghost recordings and editor levels are stored separately from the exported profile.

## Development and release

| Command | Purpose |
| --- | --- |
| `npm test` | Run the main automated suite. |
| `npm run test:resources` | Check rendering resources, skins, camera and scenery. |
| `npm run test:performance` | Run automated performance checks. Measure browser FPS separately. |
| `npm run build` | Generate the release in `scripts/release/`. |
| `npm run preview` | Serve the build at [localhost:8081](http://localhost:8081/). |

For static hosting, publish the browser assets listed in the generated `scripts/assets.json` manifest relative to the release directory. Shared leaderboards require a same-origin `/api/board` service. The included Node server listens on loopback and stores scores locally. See [launch notes](docs/LAUNCH.md) for board limitations and manual checks.

## Project guide

- `index.html` and `launch.css` contain the game shell, rendering and interface.
- `src/` contains movement, courses, generators, progression and shared resources.
- `scripts/` contains the server, leaderboard, generation worker and release builder.
- `tests/` and `tools/` contain replays, automated checks and analysis tools.

Movement targets Minecraft Java 1.18.1. See the [movement notes](docs/mc-1.18.1-parity.md) and [client validation guide](docs/real-client-validation.md) for differences and verification limits.

## Credits

Rendering uses [Three.js](https://threejs.org/). Trials uses map data adapted from [Parkour Warrior 28](https://github.com/LightedTechnology/Parkour-Warrior-28) and shape data from [PrismarineJS minecraft-data](https://github.com/PrismarineJS/minecraft-data). Parkour Lab is an independent fan project.
