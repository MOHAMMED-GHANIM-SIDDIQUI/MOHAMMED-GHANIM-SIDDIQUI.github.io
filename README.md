<a href="https://mohammed-ghanim-siddiqui.github.io/"><img src="media/readme.webp" width="100%" alt="The top of the page: a thick sheet of glass floats in front of the name Mohammed Ghanim Siddiqui and bends its letters"></a>

My portfolio. One day at a glass factory, told through the software I built for it.

**[Open the page](https://mohammed-ghanim-siddiqui.github.io/)**

| The sheet is cut into eight projects | At night they come back together |
| --- | --- |
| <img src="media/readme-cut.webp" width="100%" alt="Eight panes of tinted glass, one for each project"> | <img src="media/readme-end.webp" width="100%" alt="The same panes as a lit window, with contact details in the largest one"> |

## How it works

The page is a wall, and the glass floats in front of it. There are no libraries and no build step for the browser. Everything is in `site/`:

| File | What it does |
| --- | --- |
| [`glass.js`](site/glass.js) | Draws the glass with WebGL2: bending, tint, green edges, reflections, and the coloured light each pane throws on the wall |
| [`day.js`](site/day.js) | Decides where every pane and the sun are for each point of the scroll |
| [`planner.js`](site/planner.js) | The cutting planner from [glass-cut-planner](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/glass-cut-planner). It really works out how the opening sheet is cut |

```mermaid
flowchart LR
    A[Scroll position] --> B[Pose of each pane]
    B --> C[Wall colours and the big name]
    C --> D[Tinted light on the wall]
    D --> E[Glass, looking at everything behind it]
    E --> F[One picture, moved with the page]
```

A few things that took some thought:

- **Glass and text never drift apart.** A fixed canvas always lags one frame behind the scroll. This one sits inside the page, taller than the screen, and is moved along with it.
- **A pane can be seen through another pane.** The glass looks at a copy of what is behind it. Panes side by side share one copy, and a pane in front of another gets a fresh one. The first version copied for every pane and ran at 25 frames a second on my laptop with eight on screen.
- **The films sit inside the glass.** They get the same turn as the pane, worked out with the same camera.
- **It rests when you rest.** Nothing is drawn while nothing moves. If a device is slow, it tries fewer pixels, and goes back if that does not help.
- **It works without any of this.** With no WebGL you get flat glass. With reduced motion, everything is simply in place.

"Use it right here" swaps a film for the real project, running in the page.

## Honest notes

- The factory's own tools are private. The eight projects are fresh, smaller versions with made-up data.
- I built this by directing AI coding agents, and tested it on wide, laptop, tablet and phone sizes, with and without 3D.

The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo), under the [Open Font License](site/archivo-LICENSE.txt). The code is under the MIT licence.
