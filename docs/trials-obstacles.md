# Parkour Trials obstacle reference

Target Minecraft Java 1.18.1, normal player, no effects, enchants or special server movement. Research only. No runtime changes.

## 1. Inventory

I decoded the block states in the supplied Championship Parkour world (Java 1.15.2, x from -150 through 110, z from 0 through 320, y above 6). Counts are placed blocks, including scenery and machinery. They do not count required jumps. The [MCC rules](https://mcchampionship.com/pages/parkour-warrior/) and [MCC 28 recreation](https://github.com/LightedTechnology/Parkour-Warrior-28#what-is-parkour-warrior) describe the competition structure. Neither supplies a complete inventory for every event.

| Family in the scanned area | Inventory | Possible use in Trials |
|---|---|---|
| Trapdoors | 344 wooden (acacia, birch, dark oak, jungle, oak, spruce), 217 iron | Thin ledges, vertical rims, crawl entries, changing footholds |
| Climbing | 157 ladders, 4 scaffolding | Side catches, up-and-over exits, controlled descents |
| Narrow contacts | 123 iron bars, 330 stained glass panes, 294 fences, 258 wall blocks | Post jumps, connected rails, corner turns |
| Changing clearance | 861 slabs, 1,476 stairs, 4 carpets, dirt paths, doors, fence gates | Low ceilings, staggered takeoffs, overhead gates |
| Momentum | 65 slime, 246 packed ice, 2,297 blue ice | Rebounds and braking |
| Other movement | 38 soul sand, 13 cobwebs, 26 water blocks | Slow approaches, recovery, swimming if supported |
| Small geometry | Bamboo, cactus, flower pots, potted plants, heads, sea pickles, lanterns, hoppers, grindstones, bells, lecterns, stonecutters, campfires | Alternate precision landings where appropriate |
| Ordinary solids | Stone, wood, concrete, glass blocks, wool, leaves, barrels, snow blocks, barriers and other full cubes | Rings, pillars, switchbacks, wall wraps and shafts |
| Controls and decoration | Buttons, levers, observers, repeaters, comparators, redstone torches, command blocks, signs, banners, vegetation | Distinguish triggers and decoration from solid footholds |

Examples from the save include open iron at (-43,22,22), closed top iron at (-42,21,22), closed bottom iron at (-42,23,22) and open spruce at (-42,19,124). Of the 217 iron panels, 65 were open, 95 closed top and 57 closed bottom. A saved state cannot establish the timing of a moving obstacle.

## 2. Collision definitions

Dimensions below use sixteenths of one block unless labelled otherwise. Coordinates start at the lower north-west corner. Use the union of the boxes for the actual state. Never replace an entire connected shape with its outer bounding box.

[PrismarineJS version table](https://github.com/PrismarineJS/minecraft-data/blob/master/data/dataPaths.json) maps Java 1.18.1 to [1.18 block states](https://github.com/PrismarineJS/minecraft-data/blob/master/data/pc/1.18/blocks.json) and [1.17 collision data](https://github.com/PrismarineJS/minecraft-data/blob/master/data/pc/1.17/blockCollisionShapes.json). In the latter, look up the block name. For arrays use state ID minus the block's minimum state ID, then look up the resulting shape ID. The six values per box are min X/Y/Z, max X/Y/Z in blocks. See the [format](https://github.com/PrismarineJS/minecraft-data/blob/master/doc/blockCollisionShapes.md). Context-sensitive collisions need movement logic too.

| Block | Local collision geometry |
|---|---|
| Trapdoor | Closed bottom Y 0..3, closed top Y 13..16. Open spans Y 0..16. North-facing uses Z 13..16, south Z 0..3, west X 13..16, east X 0..3. Other axes fill the cell. Parkour Lab's hinge names the occupied edge, opposite vanilla facing. |
| Ladder | Same vertical panel as an open trapdoor, plus a climbable cell. |
| Pane or iron bar | Central X,Z 7..9, height 16. Extend a 2-wide strip to each connected edge. |
| Fence | Central X,Z 6..10, height 24. Each connected arm is 4 wide. |
| Wall | When present, post X,Z 4..12. Arms are 6 wide, centered 5..11. Collision height 24. Use actual connections and post state. |
| Fence gate | Closed is 4 thick across the opening and 24 high. Open has no collision. |
| Door | Two cells high, 3 thick per cell. Facing, hinge and open state select the occupied side. |
| Slab or stair | Lower slab Y 0..8, upper 8..16, double 0..16. Stairs combine a slab with one, two or three 8-wide quadrants in the opposite half for outer, straight or inner stairs. Rotate by facing. |
| Carpet, dirt path, soul sand | Full footprint, heights 1, 15 and 14 respectively. Snow blocks are full cubes. |
| Ice variants, slime, barrel, barrier | Full cube. A barrier is invisible. Glass blocks are full cubes, unlike panes. |
| Bamboo, cactus | Bamboo stem 3 by 3, height 16 with position-dependent horizontal offset. Cactus X,Z 1..15, height 15. Damage is separate. |
| Pot, floor skull, wall skull | Pot 6 by 6 by 6 centered on the floor. Floor skull 8 by 8 by 8. Wall skull occupies the attached half, centered at Y 4..12. |
| Sea pickles | One through four use centered square widths 4, 10, 12, 12 and heights 6, 6, 6, 7. |
| Lantern | Centered 6-wide body Y 0..7 with 4-wide cap Y 7..9. Hanging raises both by 1. |
| Hopper | Rim at 16, inner floor at 11, rim width 2. Use the state table for bowl and spout. |
| Lectern, stonecutter, campfire | Lectern base height 2 and central 8-wide post up to 14. Stonecutter height 9. Campfire height 7. |
| Grindstone and bell | Resolve each attachment and facing via the state table. They have multiple boxes. |
| Buttons, levers, signs, cobwebs, water | No solid foothold. Repeaters and comparators have a 2-high base. |

## 3. Movement rules

The existing [parity audit](mc-1.18.1-parity.md) distinguishes a source check from a real-client comparison. At 20 ticks per second, use the existing engine for ordinary jumps and collision. Player width is 0.6 blocks. Standing, sneak and crawl heights are 1.8, 1.5 and 0.6. Maximum automatic step is 0.6. A normal jump starts at 0.42 blocks per tick. In ordinary air after movement, vertical velocity becomes (vy - 0.08) × 0.98. Resolve collisions before drag. These are nominal constants, not a guarantee of bit-identical Java float rounding.

- **Trapdoors.** [Wooden panels](https://minecraft.wiki/w/Trapdoor) can toggle on use or redstone. Iron requires power for normal play. The collider switches state without interpolated motion. Closing an overhead panel can force crawling if the shorter pose fits. An open panel directly above a [ladder](https://minecraft.wiki/w/Ladder) with matching facing also acts as a climbable cell in Java. Do not grant that property to every vertical panel.
- **Ladders.** Check the cell at the feet. Clamp horizontal velocity on each axis to ±0.15 and downward velocity to at least -0.15. Sneaking arrests descent. When still climbable after moving, jump input or horizontal collision sets vy to 0.2 before gravity and drag. No extra push away from a wall.
- **Ice.** Surface friction values are 0.6 for ordinary ground, 0.98 for ice and packed ice, 0.989 for blue ice and 0.8 for slime. Ground horizontal retention equals 0.91 times friction. Ground acceleration also depends on friction via 0.21600002 divided by friction cubed. Preserve the existing tick order.
- **Slime.** For an unsuppressed downward player landing, reverse the incoming vertical velocity before gravity and drag. Sneaking suppresses bounce. When stepping with absolute vy below 0.1 without sneaking, multiply horizontal components by 0.4 + 0.2 × abs(vy). Holding jump can replace the rebound on the next grounded tick.
- **Soul sand and cobwebs.** Ordinary soul sand uses horizontal speed factor 0.4. A web has no solid floor. Its stuck movement factors are (0.25, 0.05, 0.25) with velocity reset on application. [Independent simulator reference](https://github.com/PrismarineJS/prismarine-physics/blob/master/index.js). Verify the precise Java tick order and contact tests before implementing.
- **Scaffolding.** [Context-dependent support](https://minecraft.wiki/w/Scaffolding) lets a player stand on top, jump to climb and sneak to descend. A fixed box or a standard ladder cannot reproduce it. Verify top and bottom collision predicates against 1.18.1.
- **Water.** [Swimming](https://minecraft.wiki/w/Swimming), fluid height, flow, submerged state, exit boosts and drag need a separate fluid model. The existing crawl pose alone does not implement water. Exact fluid formulas remain unverified here.

## 4. Application to Parkour Lab

First use fixed iron ledges, open rims, connected panes, bars and fence posts. They work with the existing spatial grid and instanced rendering. Use full physical dimensions for hidden collision above rails. Keep decorative shapes separate from collision.

Next address wooden toggles, ladder extensions and crawl entries. The current [interaction code](../src/mechanics.js) has a six-tick per-panel cooldown and rejects overlapping toggles. These are local rules. Trials currently creates no interactive objects and reserves the use key for leaving a route. Give targeted interaction priority or separate the return action. Rebuild only the affected collider and instance when a panel flips.

For future validation, compare standing, edge takeoff, side contact, head clearance, crouched movement and landing height for each state. Check both ladder-facing matches, forced crawling, iron interaction, and rotated bonus branches. Track any timed change as a course rule unless its redstone behavior is verified. No claim of exact client parity until compared against 1.18.1 traces.
