# Cloudcatcher • The Uphill River

Design review only. This proposal supersedes the layout in the earlier HTML sketch. All routes are original. No geometry or movement changes have shipped with this review.

[Illustrated world](cloudcatcher-world.png) · [All 37 changes](cloudcatcher-audit.png) · [Storm Crown blueprint](storm-crown-plan.png)

## Why a good runner can coast

I paired the 37 practice IDs in the local MCC 28 port with Cloudcatcher. The table measures horizontal displacement between successive start markers, using the junction or portal for the last section. Height change is measured separately. These are distances between markers. Actual jump count, travel distance, trigger radius, time and failure rate are different measures.

| Cohort | MCC 28 mean span | Cloudcatcher mean span | Longer in MCC |
|---|---:|---:|---:|
| First three zones, 18 challenges | 43.6 | 29.8 | 17 of 18 |
| Last two zones, 12 challenges | 39.9 | 45.0 | 3 of 12 |
| Endings, 7 challenges | 36.9 | 45.7 | 1 of 7 |

The current build gives the first three zones much less room to develop. All twelve later challenges use exactly 45 blocks of horizontal displacement. Eight sections in the reference finish below their start, compared with zero here. Local drops still exist in Cloudcatcher. They tend to climb back to the same elevation or higher before the next checkpoint. The proposed profile deliberately loses altitude at the mill outlet, orchard roots, aqueduct, dam, pump exhaust and two summit approaches.

The hardest example is the last tower. In the local port it gains 18 blocks in 30 across. Eye of the Storm gains five in 45. Much of its last stretch is a running drop and rebound. The proposed motor housing gives the player a visible destination and a persistent climbing problem. The top-down grids govern the intended jumps. The elevation illustration is schematic.

I also inspected the loaded block shapes in the local port. The Drooping Chains contains 3/16-wide chain sections, The Concave Twist contains 1/8-thick pane segments, and The Final Tower uses vertical iron trapdoors. These are component dimensions. They do not establish which surfaces players land on. In Cloudcatcher a lot of the difficulty comes from steering between full cubes, even where the visual material changes. The horizontal hatches in particular still give a full square of standing area. Use a few real partial landing surfaces, backed by visible solid brackets, where foot placement is the skill.

## Design decisions

1. **One water system.** The crown catches rain, pipes pressurise it, the dam stores it, the viaduct carries it, the orchard uses it and the mill turns. Follow that water uphill. Fold the world into switchbacks around a gorge. Show the next landmark at each fork, a glimpse of the last one below, and a cheap distant crown silhouette throughout. Keep the main and bonus routes physically distinct.
2. **One recognisable problem per room.** Show a clean version, mirror the approach, change the exit, then chain two variations. The same beam, fin or tooth must explain where you jump. Remove decorative clutter near catches. Use one material for load-bearing parts, a different one for usable edges and a bright mark only where the line changes.
3. **Control how often a player can reset.** Give the main route breaks between sets. Bronze introduces the hard line, Silver links two moves and Gold asks for three or four linked solves with no full deck between them. A missed final move costs that challenge. Retain the last earned medal. Preserve all existing branches, the 15-minute clock, free ending switches, multipliers and 37 practice entries.
4. **Make the exit matter.** A clean catch should naturally set up the next jump. A sloppy catch should cost a correction, an extra beat or a retry. Keep difficult landings visible before takeoff. No crouch gates, blind guesses, altered friction, hidden boosts or invisible blockers.
5. **Keep the stakes legible.** On the summit, display projected points and remaining time. A 36-point runner can bank 45 with Easy, 54 with Medium or 72 with Hard. Running out of time leaves 36. The player can see the climb they are betting on.

## Evidence and limits

- The [official event rules](https://mcchampionship.com/pages/parkour-warrior/) put the pressure on optional medals and choosing an ending while the main path stays accessible. The [Island Dojo](https://mcchampionship.com/pages/mcci-parkour-warrior-dojo/) also separates individual practice from challenge runs. Keep the distinction.
- The supplied Purpled video was sampled locally at 40 evenly spaced timestamps. Around 1:13–1:27, the camera repeatedly turns around the same structure. Around 3:19–4:15 the red-and-white tower dominates the view. The foreground edges and repeated wall pattern make progress readable. These are observations from an edited clip, not a count of attempts or a race timer.
- The [MCC 26 stage breakdown](https://www.reddit.com/r/MinecraftChampionship/comments/yb1kb7), [MCC 32 discussion](https://www.reddit.com/r/MinecraftChampionship/comments/150n0rw) and [MCC 34 ending discussion](https://www.reddit.com/r/MinecraftChampionship/comments/16pvf2a) informed the focus on choices and mastery. The [Builders Guild discussion](https://www.reddit.com/r/MinecraftChampionship/comments/1nib7m2) also illustrates the risk of a steep opening and a soft finish. These are community observations. Only the local MCC 28 port was measured. The scores and routes of other events were not independently reconstructed.

## Approval and validation

Start with the motor housing in isolation, then one main room and one Gold room at the mill. These three reveal whether the new skill range works before rebuilding the other 34. The first tower lap should teach the line through its shape, with four corner rests and no intermediate respawn. The 16 rises are a proposal. Check every jump from rest and at speed, especially the second face's outward diagonal. If the trajectory clips a fin, move the fin. If players bypass a quadrant, adjust the architecture. Ensure the finish portal is only reachable after the top landing.

For a first human review, record attempts, where falls happen, time to first clear and the best clean repeat. Aim for a skilled returning player to read the first main room within two attempts, need several attempts for Gold, and spend a meaningful part of a run learning the summit. If stopping on every landing always works on Gold, tighten the transitions. If players cannot see why they failed, improve the sightline first.

Keep static scenery in existing tile batches. Reuse the warning and timing system. Compare frame times at forks, the moving piers and summit against the current build at both detail settings. No live FPS, difficulty or jump-reach claims are implied by this plan.

## Route studies from the additional footage

[Six illustrated sequences](cloudcatcher-route-studies.png) show selected moves. The numbered dots identify targets. Dashed lines show order only. The schematic does not prescribe coordinates or jump arcs.

| Supplied clip | Sample | Design decision |
|---|---|---|
| MCC 28 remake | 0:49–0:54 | Graft Line repeats the ladder transfer three times. Shorten the branch after each catch so the exit matters. |
| Expert speedruns | 15:31–15:35 | Sight Glass alternates banks. A player should see the next shelf past the projecting rib before committing. |
| Expert Dojo, December | 2:10–2:14 | Give each small target a structural role. The wheel teeth and valve flanges belong to the machinery. |
| Fruitberries MCC BG | 5:48–5:55 | Keep open space behind precision catches. Frame the dam ladder with vertical seams so it stands out against the ice. |
| Fruitberries perfect run | 3:41–3:48 | Keep the motor recognisable on every turn. Change the lip offset on each face and reserve full rests for the corners. |

These are selected frames from successful runs. They show approach lines and obstacle shapes. They cannot tell us how often players fail. For the first playable review, compare Missing Paddle, Graft Line and Eye of the Storm to test the gap between main, Gold and Hard.

## Revision 05 — build the route out of the machinery

This replaces the generic gold shelves in the six studies. Gold is a diagram colour only. The visible surface must match the standing area. Use existing collision shapes and behaviours from trials.js and physics.js where supported. Confirm integration with Cloudcatcher before treating any prop as playable.

| Section | First move | Variation | Final test |
|---|---|---|---|
| Missing Paddle | Climb broad stair teeth | Step onto a half-height slab tooth | Jump past a missing paddle onto a flat iron hatch over the axle |
| Graft Line | Catch a trunk ladder and turn onto a planter pot | Mirror the transfer onto a fence post | Launch from the post to a bamboo tip and catch the last ladder |
| Sight Glass | Land on a stone wall cap | Cross onto a connected pane running lengthwise | Switch walls onto a crosswise pane and turn out past the rib |
| Spill Lip | Carry one short ice slide into a side ladder | Turn onto the rim of an upright iron trapdoor | Cross a second rim at a different height and exit onto a stair |
| Pressure Lock | Climb inside a scaffold and exit onto a valve | Step around the pipe on an iron bar | Read two timed hatches from the bar and cross on one opening |
| Eye of the Storm | Climb four upright hatch rims on face one | Mirror around fins on face two, then alternate bars and rims on face three | Link a ladder dismount and three offset rim catches on face four. Keep corner rests and one base reset |

Give other routes their own signature. Try a honey slide down the inside of a spill basket, a line of lantern caps under the canal arches and carved heads as the weights of the mill balance arm. Reserve slime for deliberate rebounds. Keep webs off the racing line and avoid crouch gates. Teach each narrow target on a safe approach before chaining it. Test whether the scaffold offers a bypass and whether short catches can be seen from the preceding launch.
