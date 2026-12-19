# CLAUDE.md

Template monorepo of small browser games (Three.js + Vite + TypeScript). It is meant to be **forked**;
each fork develops its own games here. Every push to `main` publishes all games to GitHub Pages behind
an animated index page ("hub").

## Language rule

- **Everything a player sees is Latvian**: in-game text, HUD, buttons, toasts, start/end screens,
  `<title>`, `aria-label`/`title` attributes, the hub page, and each game's `"game"` metadata
  (title, description, tags shown on the hub). Pages use `<html lang="lv">`.
- Code, identifiers, comments, commit messages and READMEs stay **English**.
- Mind Latvian grammar: noun forms change with numbers (`1, 21 punkts` / `2, 11 punkti`; `1 spēle` /
  `2 spēles`, see `pointsWord` in `pet-care/src/game/ui.ts` and `gamesWord` in `hub/src/main.ts`), and
  names change case in sentences (`pet-care` keeps `petName.nom/acc/dat` in its config).

## Layout

```
package.json            npm workspaces list + "site" { title, tagline } for the hub
hub/                    GitHub Pages index page (Vite + TS, no framework); lists games automatically
<game>/                 one folder per game at the repo root (walking-game/, pet-care/, …)
scripts/games.mjs       finds games: workspaces whose package.json has a "game" field
scripts/build-site.mjs  builds every game, then the hub, into dist/ (hub at /, games at /<folder>/)
.github/workflows/      deploy.yml: npm ci + npm run build, uploads dist/ to Pages
```

Games are **independent**: each has its own package.json, dependencies, vite.config.ts, tsconfig.json,
src/ and public/. Never import code from one game into another or from the hub. Only the root
lockfile is shared.

## Commands (run from the repo root)

```sh
npm install                       # all workspaces
npm run dev -w <game>             # work on one game
npm run dev                       # hub dev server (also serves already-built games under /<game>/)
npm run build                     # typecheck + build everything into dist/
npm run preview                   # serve dist/ exactly as GitHub Pages will
npm run typecheck                 # all workspaces
npm install <pkg> -w <game>       # add a dependency to one game
```

Run `npm run typecheck` and `npm run build` before considering a change done.

## Adding a game

1. New folder at the root, lowercase letters, digits and dashes (it becomes the URL path; not `assets`).
   Copying an existing game is the fastest start.
2. Its `package.json`: unique `"name"`, scripts `dev` / `build` (`tsc --noEmit && vite build`) /
   `typecheck`, and a `"game"` field (Latvian text):
   `{ "title", "description", "icon", "colors": [1–3 hex], "tags": [] }`.
   `icon` is an emoji or an image file name in the game's `public/` (e.g. `"favicon.svg"`).
   A `public/cover.(webp|png|jpg|svg)` replaces the icon on the hub card with a picture.
3. `vite.config.ts` must keep `base: './'`; reference assets with relative URLs (`./models/x.glb`),
   because the game is served from `/<repo>/<game>/`.
4. Add a `← Visas spēles` link to `../` in the HUD.
5. Add the folder to `"workspaces"` in the root `package.json`, run `npm install`.
6. Add a row to the games table in `README.md` and a short `README.md` in the game folder.

The hub and deploy need no changes: the new game appears as a card automatically.

## Conventions in the existing games

- `src/main.ts` sets up renderer, scene, camera, input and the loop; game logic lives in `src/game/*.ts`.
- `src/game/config.ts` holds all tuning knobs (speeds, timings, colors, points). Put new numbers there.
- Loop uses `THREE.Timer` with `timer.connect(document)` and clamps `dt` to `1/20`.
- Shadows use `THREE.PCFShadowMap` (PCFSoftShadowMap is deprecated in this three version).
- In dev builds, main objects are exposed on `window` for console debugging (`import.meta.env.DEV`).
- Original content only: build original games or genre-inspired ones, never recreations of existing
  commercial games, characters or art.

## Verifying visually

Headless Chrome works for screenshots and scripted play (Chrome is at
`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on the original dev machine):

- WebGL needs `--use-angle=swiftshader --enable-unsafe-swiftshader`.
- The hub's endless canvas animation stalls `--virtual-time-budget`; add `--force-prefers-reduced-motion`
  to capture the settled layout.
- Headless windows have a minimum width of about 500px; narrower screenshots look cut off but are not.
- `window.game` in a **production** build is the `<canvas id="game">` element (browsers expose ids as
  globals); debug objects exist only in the dev server.

### Playing a game with Playwright

Use Playwright to actually play: click buttons, press keys, drag on 3D objects, read the HUD and
catch JS errors. Install `playwright-core` (no bundled browsers) in a **scratch folder outside the
repo** and drive the local Chrome; never add it to the repo's dependencies.

```sh
npm run build && npx vite preview --outDir dist --port 4789 &   # or: npm run dev -w <game>
mkdir -p <scratch>/pw && cd <scratch>/pw && npm init -y && npm i playwright-core
```

```js
// play.mjs: run with `node play.mjs`
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], // WebGL in headless
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto('http://localhost:4789/pet-care/');
await page.click('.cta');                 // start screen button
await page.keyboard.press('3');           // pick a tool
await page.mouse.move(640, 470);          // drag across the 3D object
await page.mouse.down();
for (let i = 0; i < 40; i++) await page.mouse.move(640 + Math.cos(i) * 70, 470 + Math.sin(i) * 40, { steps: 2 });
await page.mouse.up();
console.log('score', await page.textContent('#score'), 'errors', errors);
await page.screenshot({ path: 'after.png' }); // then look at the image
await browser.close();
```

- Check outcomes, not only that it ran: read HUD values before/after each action, and view the screenshots.
- To test timed or late-game states quickly, run the game's **dev server** and change state through
  the debug globals, e.g. `await page.evaluate(() => { window.game.timeLeft = 0.5 })` in pet-care.
- Software rendering makes each scripted step slow while in-game timers keep running in real time;
  keep scripts short (a pet-care round lost about a minute to one play-through script).
- If Chrome is elsewhere (Linux/CI), install a browser with `npx playwright install chromium` and drop
  `executablePath`.

## Forks

- Change `site.title` / `site.tagline` in the root `package.json`, replace or remove the example games.
- Pages needs **Settings → Pages → Source: GitHub Actions**; forks must enable workflows in the Actions tab.
- Live URL: `https://<user>.github.io/<repo>/`; the hub's "Pirmkods" link is filled from `GITHUB_REPOSITORY` in CI.
