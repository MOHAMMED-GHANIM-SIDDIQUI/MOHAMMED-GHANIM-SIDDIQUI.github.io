<a href="https://mohammed-ghanim-siddiqui.github.io/"><img src="media/readme.webp" width="100%" alt="Sixteen sheets of paper fall into a pile, one is picked up and thrown, then all of them fly into a sorted index"></a>

# My portfolio: a pile of work, sorted

**[Open it](https://mohammed-ghanim-siddiqui.github.io/)**

My job is taking manual work off people's desks, so the page starts with a pile of it: an order slip, an attendance register, a printout of leads, a learner's homework. Pick sheets up and throw them. Scroll, and each one flies to its own place in the index. Five of the projects can be used right on the page, and 45 films can be watched.

There is no framework, no build step in the browser and no library. The whole page is HTML, CSS and a few JavaScript modules.

## How the paper works

Everything is in [`js/sheets.js`](js/sheets.js), about 250 lines of WebGL2.

1. **The page is the desk.** One unit is one CSS pixel. The canvas is see-through and paints only the sheets and their shadows, so every word on the page stays real text.
2. **Paper bends but never stretches.** The vertex shader rolls the sheet around a cylinder, once for the whole sheet and once for the corner that curls.
3. **Shadows get softer with height.** A first pass draws how high the paper is, as seen from the light. The blur then depends on the gap between a sheet and whatever is under it.
4. **Paper never pokes through paper.** Each sheet gets its own slice of the depth range, in pile order.

[`js/pile.js`](js/pile.js) moves them: springs, wind from a passing pointer, throwing, and the flight that follows your scroll. When nothing moves, nothing is drawn.

## The rooms

| Room | What runs there |
| --- | --- |
| Orders | A check that finds every value in the words it points at |
| Messages | A small game about what a timeout does not tell you |
| Gate | The real [gate-ledger](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/gate-ledger) modules, with a switch that cuts the signal |
| Leads | 60,000 points on the graphics card |
| Solar | The same readings drawn with holes, then with zeros |

## The film wall

Forty-five films play at once, but the browser decodes one small video that holds them all in a grid. [`js/films.js`](js/films.js) lays 45 real buttons over it. Pointing at one copies its square onto a canvas, and picking one opens the full film with sound. There are three grids, for wide screens, tablets and phones, and the stylesheet picks one.

## Good to know

- If your device asks for less motion, or has no WebGL, you get the same pile as plain pictures.
- Slow frames make the canvas lower its own resolution.
- The factory's code and data are private. The demos here are fresh versions with made-up data. They were written by AI coding agents under my direction.
- The typeface is [Anek](https://github.com/EkType/Anek) by Ek Type in Mumbai, and the handwriting is [Kalam](https://github.com/itfoundry/kalam) by Indian Type Foundry. Both use the SIL Open Font License.

To run it, serve the folder: `python3 -m http.server`, then open `localhost:8000`.
