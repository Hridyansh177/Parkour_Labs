# Parkour Lab commercial permissions

Reviewed 30 December 2026 against commit `6225c9a`. This is a provenance review, not legal clearance. No one was contacted. Keep signed grants and source files private and record their scope, date and expiry when received.

## Release decision

**Hold monetization of the current build.** The owner confirmed that Parkour Warrior 28 was downloaded without separate written permission. Public access is already relevant. Read-only requests returned HTTP 200 for [the extracted world data](https://hridyansh177.github.io/Parkour_Labs/src/mcc28-map.js), [the Trials image](https://hridyansh177.github.io/Parkour_Labs/landing/trials.jpg) and [the landing page](https://hridyansh177.github.io/Parkour_Labs/landing.html). These checks establish availability, not exact deployed revisions.

1. Seek permission for ongoing free distribution as well as commercial use. Pending permission, the lower-risk option is to withdraw the map and dependent media from public distribution. Review public Git history, downloads and mirrors separately. A menu toggle does not withdraw the data.
2. If either rights holder declines or cannot establish authority, build an original course with a new layout, names, visual landmarks and artwork. Keep independently implemented timing, scoring and choice mechanics subject to review. Recapture the affected promotions.
3. Before launching, record the music and effects evidence below, complete dependency notices and confirm hosting terms. Ask a qualified IP lawyer to review disputed rights, especially before signing a distribution agreement.

## Map and related media

The header of `src/mcc28-map.js` identifies extraction from Parkour Warrior 28 v2.0.0 world and structure templates. The runtime in `src/mcc28.js` uses those coordinates. The [map repository](https://github.com/LightedTechnology/Parkour-Warrior-28) credits Noxcrew. I found no grant covering this port in the repository, [release notes](https://github.com/LightedTechnology/Parkour-Warrior-28/releases) or supplied archive. Neither supplied map ZIP had an obvious license file. I found no separate extraction attribution to championship-parkour.zip. See [GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

[Noxcrew's terms](https://noxcrew.com/terms-of-service) distinguish creator content and sponsorships. Their allowance for certain video advertising and donations does not establish permission to port, host or monetize the playable map. A replica author's consent alone may not cover underlying MCC material. Obtain both grants or documented authority covering all relevant rights.

| Area | What to review or replace |
| --- | --- |
| Game and server | Map module, world loader, Trials practice, menu, HUD, rewards, saves, multiplayer course selection and simulation. Check `multiplayer/course.js` and `multiplayer/simulation.js` for direct imports. Check the release manifest and public URLs after any change. Preserve existing player saves. |
| Public map references | MCC 28 and Parkour Warrior labels in `src/trials-menu.js`, `src/menus.js`, `src/run-hud.js`, `src/rewards.js` and documentation. Review map-specific fixture data and public route diagrams too. Keep required credits while anything licensed is used. |
| Gameplay images | `landing/trials.jpg`, gallery shots 04 and 09 at both resolutions, the gallery preview and any reposts. |
| Video | Hold all three `branding/parkour-lab-trailer*.mp4` cuts for review. Local trailer project files include Trials frames. The extended mix uses Stride, processed Stride and movement samples. Confirm the final track list for each cut. |
| Illustrated assets | Inspect the Trials illustration in `src/trials-menu.js`, both Discord graphics, Instagram carousel 03 and the social contact sheet. These are illustrations, not direct captures. Replace identifiable borrowed design elements if necessary. |
| Lower-risk promotion | The original harbour artwork, Dockside-only clip and still, Campaign and Remix images, and harbour-based social graphics avoid the imported Trials route. `dockside.mp4` has no audio stream. Check the destination build before promoting it. |

## Audio

The owner reports creating the music. All three deployed-source MP3 files matched their corresponding music files in both supplied asset and sound packs byte for byte by SHA-256. The packs contained no separate license text. The filenames identify Daybreak, Dusk and Stride. No separate Daydream file ships.

| Source | SHA-256 of the repository MP3 |
| --- | --- |
| Daybreak | `a064176801ea2918b4ead8eec02e05de455933d345100b810a7e4ab028a86cc9` |
| Dusk | `3cd1ff4c854347cb15b91eca921e5ca0fb4313c0971b08009186e3b0bff3d396` |
| Stride | `74e2afe256b7d3ff6dddc847d878f861b8dce25655300b464553e639ad439f8e` |

- **Owner-declared originals.** Retain dated projects or stems and confirm ownership of both compositions and recordings, including any collaborators, loops, samples and generation-tool terms. Include game distribution, public raw files, trailer synchronization and advertising. A file match establishes provenance only. See the [US Copyright Office music overview](https://www.copyright.gov/engage/musicians/).
- **Processed audio.** The local ripple bank script derives `smooth-dusk.mp3` and `smooth-stride.mp3` from those tracks. The same underlying permissions apply.
- **Effects.** Local design scripts show synthetic percussion, cue processing and reuse of the pixel bank. The grounded effects script also reads two local generated WAVs. Retain provider history, licenses and the final export chain for those inputs, `pixel.wav`, `cues.wav` and trailer effects. No independent license for every sample was established. Check the exact tool, account and then-applicable terms. [OpenAI terms](https://openai.com/policies/terms-of-use/) and [service terms](https://openai.com/policies/service-terms/) distinguish general output and restricted voice conversations. No voice conversation audio was identified.

## Other artwork and software

| Material | Finding and action |
| --- | --- |
| Player, blocks, interface, logo, wordmark, scenery | Local geometry, SVG, procedural pixels in `src/block-skins.js` and system fonts. No separate Minecraft texture pack, bundled proprietary font or third-party reference video identified in the release inventory. Preserve original design history and confirm rights to any supplied source artwork. This does not clear trademark availability or every pixel. |
| Minecraft references | Review public naming, promotion and any extracted material under the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines). Keep the project independently branded. A fan disclaimer cannot grant asset rights. |
| Three.js r128 | Game and editor use a CDN. [MIT license](https://raw.githubusercontent.com/mrdoob/three.js/r128/LICENSE) permits commercial use with notice conditions. Retain copyright and license text with any distributed copies. |
| PrismarineJS minecraft-data | The [data README](https://github.com/PrismarineJS/minecraft-data#license) declares MIT and notes upstream sources. The map header identifies Java 1.19.3 collision data. Pin the exact data revision if recoverable, preserve the MIT notice and investigate upstream provenance. The data license does not cover the course. |
| ws 8.23.0 | Only listed multiplayer runtime dependency. [MIT license](https://raw.githubusercontent.com/websockets/ws/8.23.0/LICENSE). Retain the package license in redistributed server builds. |
| Hosting | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restrict commercial hosting. Review the specific business model before adding ads, paid access or checkout. Confirm backend and portal terms separately. |

The README has credits. I did not find a consolidated third-party notice in the release. Prepare notices before distribution and verify delivery in the built package. No blanket commercial license for the full game has been established.

## Unsent permission requests

### Lighted Technology

Use the [project's GitHub contact channels](https://github.com/LightedTechnology/Parkour-Warrior-28). Do not post private contact details or contracts in a public issue.

> Hi, I'm Hridyansh Sethi, developer of Parkour Lab. I adapted world coordinates, structures and challenge layouts from your Parkour Warrior 28 v2.0.0 download for a standalone browser game. The game and extracted data have been publicly accessible on GitHub and GitHub Pages. I have credited your project and am reviewing permissions before monetization.
>
> Would you authorize the existing publication and continued worldwide use, modification, public source distribution and hosting of your contributions in Parkour Lab, including multiplayer, game portals, promotional screenshots, trailers, ads, donations and optional purchases? Please identify any limits on term, fees, attribution, naming, third-party hosting or distribution. Which elements require permission from Noxcrew or other contributors? Please let me know if you want the material taken down.

### Noxcrew

Use the [official business contact form](https://noxcrew.com/contact).

> Hi, I'm Hridyansh Sethi. My independent browser game Parkour Lab includes a playable adaptation of the MCC 28 Parkour Warrior course based on Lighted Technology's v2.0.0 recreation. It has been publicly accessible, including the extracted map data. I am seeking written permission before monetization and am contacting the recreation author separately.
>
> Can you authorize the existing publication and ongoing worldwide use of the course layout, challenge names and structures in a standalone game, including modifications, public GitHub source, multiplayer, third-party portals, promotional media, ads, donations and optional purchases? Please specify permitted references to MCC and Parkour Warrior, required credits, fees, duration and any additional rights holders. If that use is unavailable, please advise on removal requirements.
