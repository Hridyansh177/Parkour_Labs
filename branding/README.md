# Parkour Lab

![Parkour Lab](../wordmark.svg)

The gold square is the player. The three green steps give it a route. Keep both visible when the icon stands alone.

## Artwork

| Use | File | Placement |
| --- | --- | --- |
| Browser tab and avatar | [Original icon](../icon.svg) | Square, preferably 32, 64 or 128 px. Keep the dark rounded tile. |
| Game title | [Pixel wordmark](../wordmark.svg) | On a quiet, dark background. Use the supplied lettering at 184 px wide or larger. |
| Horizontal promotion | [Illustrated lockup](parkour-lab-lockup.svg) | Use the complete artwork when space allows. |
| Channel header | [Banner](parkour-lab-banner.png) | Keep the title visible when cropping. |

Leave at least one gold square of clear space around the icon and half the letter height around the wordmark. Preserve the artwork's proportions, pixel edges, colors and built-in shadows. At small sizes, use the icon alone.

## Color

| Role | Color |
| --- | --- |
| Icon tile | `#122B23` |
| Block face and top | `#4C9776` and `#ACF774` |
| Player | `#FFD779` |
| PARKOUR and LAB | `#FFF7DE` and `#FFCF5A` |
| Menu panel and text | `#172622` and `#F7F3DF` |
| Primary action and secondary highlight | `#FFCE54` and `#A3E6C9` |

Use dark text on gold buttons. Pair color with a label or shape for checkpoints, awards and errors. Let each course keep its own palette.

## Type and spacing

Write **Parkour Lab** in prose. Reserve the pixel wordmark for the title. Use system sans for menus and instructions, and monospace with stable digit widths for times and splits. Start at 14–16 px for body copy. Use a 4 px spacing grid, with 8 px between related items, 16 px between groups and 24 px around panels.

## Motion

On startup the square drops onto the first block, then jumps up the other two. The blocks and lettering stay still. The 2.25-second loop ends as soon as the game is ready. Reduced motion shows the resting icon. Keep the inline loading artwork in `index.html` aligned with [icon.svg](../icon.svg) when updating the mark.
