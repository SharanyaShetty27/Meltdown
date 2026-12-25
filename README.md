# Meltdown

**Write it, then burn it.** A private brain-dump app for a short break at work. Type out what is stressing you, then shred, burn, wash away or toss the page.

**Live demo:** https://meltdown-app.netlify.app/

![Meltdown: a page of worries burning beside Wick, the candle mascot](preview.png)

## Features

- **Four ways to destroy a page**, each animated on HTML5 Canvas
- **Nothing saved:** no accounts, database, cookies, browser storage or analytics
- **Generated sound:** every effect is synthesized with the Web Audio API, with no audio files
- **Keep one next step:** a sticky note that survives while the rest is destroyed
- **Two scenes:** a room at golden hour and the same room by candlelight
- **Wick**, a candle mascot who says hello, watches your pointer, melts as you type and comments on each effect
- **Accessible by design:** keyboard-friendly controls, a skip option and support for reduced-motion settings
- **No dependencies:** plain HTML, CSS and JavaScript with no build tools

## Effects

![The shred, burn, wash and toss effects](docs/effects.jpg)

| Effect | How it works |
| --- | --- |
| Shred | The page is cut into 18 strips, then crosswise into pieces that curl, fall and pile up |
| Burn | A noise-based fire front spreads across a grid, leaving char, embers, smoke and ash |
| Wash | Raindrops wet the page, and a small fluid simulation makes the ink blur and run |
| Toss | A 3D mesh folds the page into a ball, which you can flick into a bin |

You can join in: tap a burning page to start another fire, drag across wet ink to smear it, tap falling strips to scatter them, or throw the paper ball yourself.

## Run locally

Clone or download this repository and open `index.html` in a browser. There is nothing to install.

To use a local server instead:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Project structure

```text
index.html             Page structure
netlify.toml           Deployment settings and security headers
css/style.css          Layout, controls and all colour themes
css/scene.css          The room behind the paper
js/
  helpers.js           Maths and canvas helpers
  sound.js             Web Audio sound effects
  mascot.js            Wick
  paper.js             Writing sheet and text-to-canvas capture
  app.js               Controls, animation loop and reset
  effects/             One file per effect, plus shared drawing tools
fonts/                 Kalam and Figtree
```

## Technical notes

- **Matching text:** line breaks are read from the browser's own layout, so the canvas copy wraps exactly like the text you typed.
- **Performance:** drawing supports high-density screens and drops to a lower resolution if the frame rate falls.
- **Adding an effect:** an effect is a function that returns `step(dt)`, `draw(context)`, `pointer(x, y)`, `stop()` and `done`. Start from `js/effects/fade.js`, add its script tag and button to `index.html`, then register it in `destroy()` in `js/app.js`.

## Tests

The tests open the site in Chromium and check that no request is sent while you type or destroy a page, that nothing is stored, and that the text is gone afterwards. GitHub runs them on every push.

To run them yourself, you need Python 3.11 or newer. The app itself needs nothing installed.

```bash
pip install -r tests/requirements.txt
python -m playwright install chromium
python -m pytest tests -q
```

## Privacy

Text exists only in the open tab. It is removed from the editor when an effect starts, and the page is cleared when you leave it. A content security policy stops the page's scripts from sending data to a server.

The app cannot control browser extensions or monitoring software installed on a device.

## Deployment

The site deploys to Netlify from the `main` branch. `netlify.toml` contains all the settings. It also works on any static host, although link previews then need the full image address set in the `og:image` tag in `index.html`.

## Browser support

Tested in Chrome on desktop and phone-sized screens. Safari and Firefox have not been formally tested.

## Credits

[Kalam](https://fonts.google.com/specimen/Kalam) by Indian Type Foundry and [Figtree](https://github.com/erikdkennedy/figtree) by Erik Kennedy, both under the SIL Open Font License. Licence texts are in [`licenses/`](licenses).

## License

The code is under the [MIT License](LICENSE). The fonts keep their own SIL Open Font License.
