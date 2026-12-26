<a href="https://mohammed-ghanim-siddiqui.github.io/"><img src="media/readme.webp" width="100%" alt="The home page. Sheets of paper fall into a pile and then move into the project index"></a>

# Portfolio website

**[mohammed-ghanim-siddiqui.github.io](https://mohammed-ghanim-siddiqui.github.io/)**

Source code for my portfolio. The home page shows my projects as sheets of paper that can be picked up and moved, and they sort themselves into an index as you scroll. Four of the tools I built for Birkan are shown as recordings, five projects can be tried on the page, and 45 of my recent films can be played.

The site is written in plain HTML, CSS and JavaScript modules, with no framework, library or build step in the browser.

## Paper animation

The rendering code is in [`js/sheets.js`](js/sheets.js), about 250 lines of WebGL2.

1. **Layout.** One WebGL unit equals one CSS pixel. The canvas is transparent and draws only the sheets and their shadows, so the text on the page stays selectable.
2. **Bending.** The vertex shader rolls each sheet around a cylinder, once for the whole sheet and once for the curled corner, so the paper does not stretch.
3. **Shadows.** A first pass renders the height of the paper as seen from the light. Shadows are blurred more as the distance between a sheet and the surface below it increases.
4. **Overlap.** Each sheet has its own slice of the depth range, in stacking order, so sheets do not intersect.

[`js/pile.js`](js/pile.js) handles the movement: springs, pointer interaction, throwing, and the transition linked to scrolling. Nothing is redrawn while the sheets are still.

## Interactive sections

| Section | Implementation |
| --- | --- |
| Order Studio | Checks each extracted value against its source text |
| WhatsApp Sender Guard | A short simulation of message timeouts |
| Gate Attendance | Uses the actual [gate-ledger](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/gate-ledger) modules, with a switch to simulate losing the network |
| Lead Audit Desk | 60,000 points drawn on the GPU |
| Solar Gap Finder | The same readings shown with gaps kept or counted as zero |

## Film wall

The wall shows 45 films, but the browser decodes only one small video that contains all of them in a grid. [`js/films.js`](js/films.js) places a button over each film, and selecting one opens the full version with sound. There are three grid layouts, for desktop, tablet and phone.

## Recordings

The Railway Invoice Register, Order Studio, Gate Attendance and the Marketing Desk are internal tools, so the page shows recordings instead of links. They are the actual tools with sample data. The register and the attendance app were run on a private copy, with a stand-in for the server. Each video plays only while it is on screen.

## Notes

- If the device prefers reduced motion or does not support WebGL, the sheets are shown as static images.
- The canvas lowers its resolution if frames are slow.
- Birkan's code and data are private. The demos you can try are separate versions with sample data, developed with AI coding agents.
- Fonts: [Anek](https://github.com/EkType/Anek) by Ek Type and [Kalam](https://github.com/itfoundry/kalam) by Indian Type Foundry, both under the SIL Open Font License.

To run it locally, serve the folder with `python3 -m http.server` and open `localhost:8000`.
