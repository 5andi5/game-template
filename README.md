# game-template

Template monorepo for browser games built with [Three.js](https://threejs.org/) + [Vite](https://vite.dev/) + TypeScript.
Every push to `main` builds all games and publishes them to GitHub Pages, behind an animated index page that links to each game.

**Play:** https://5andi5.github.io/game-template/

| Game | Folder | URL |
| --- | --- | --- |
| Kucēna kopšana (Pet Care): feed, wash, dry, brush and cuddle a puppy for points | [`pet-care/`](pet-care/) | `/pet-care/` |
| Pastaigu spēle (Walking Game): drive a cube around a procedural landscape | [`walking-game/`](walking-game/) | `/walking-game/` |

## Repository layout

```
package.json            npm workspaces + site title/tagline ("site" field)
hub/                    the index page (Vite + TS, no framework); lists games automatically
walking-game/           a game: its own package.json, deps, Vite config, tsconfig, src/, public/
scripts/build-site.mjs  builds every game + hub into dist/ (what GitHub Pages serves)
scripts/games.mjs       finds games: workspaces whose package.json has a "game" field
.github/workflows/      GitHub Pages deployment
```

All player-facing text (games and index page) is in **Latvian**; code, comments and docs are in English.

Each game is an independent Vite project with its own dependencies and source. Games share nothing
except the root lockfile; one game can upgrade Three.js (or switch to something else entirely)
without touching another.

The published site looks like this:

```
/                  hub (index page)
/walking-game/     walking-game/dist
/<next-game>/      <next-game>/dist
```

## Development

Requires Node 20.19+ (see `.nvmrc`). Run everything from the repo root:

```sh
npm install                         # installs deps for all workspaces
npm run dev -w walking-game         # work on one game, hot reload
npm run dev                         # work on the index page (serves built games under /<game>/)
npm run build                       # typecheck + build all games and the hub into dist/
npm run preview                     # serve dist/ exactly as GitHub Pages will
npm run typecheck                   # typecheck every workspace
```

Add a dependency to one game with `npm install <pkg> -w walking-game`.

## Adding a game

1. Create a folder at the repo root, e.g. `space-game/` (lowercase letters, digits, dashes: it becomes the URL path).
   Copying `walking-game/` is the quickest start; delete what you do not need.
2. In its `package.json`, set a unique `"name"` and a `"game"` field (this is what the index page shows):
   ```json
   "game": {
     "title": "Space Game",
     "description": "One or two sentences shown on the card.",
     "icon": "🚀",
     "colors": ["#7c5cff", "#ff5c8a", "#3ad0ff"],
     "tags": ["3D", "Arcade"]
   }
   ```
   `icon` is an emoji or the file name of an image in the game's `public/` folder (e.g. `"favicon.svg"`).
   `colors` (1–3) tint the card. Put a `cover.png` / `.jpg` / `.webp` / `.svg` in `public/` to show a screenshot instead of the icon.
3. The game needs a `build` script that writes `dist/index.html`, and a relative Vite `base: './'` so it works under `/<folder>/`.
   Reference assets with relative URLs (e.g. `./models/ship.glb`). A `← All games` link to `../` in the HUD is a nice touch.
4. Add the folder to `"workspaces"` in the root `package.json` and run `npm install`.

That is all: `npm run build` and the deploy pick it up, and the index page gets a new card.

## Starting your own repo from this template

1. Fork the repo (or use **Use this template** after marking it as a template in Settings) and give it a new name.
2. In the new repo go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. If you forked it, open the **Actions** tab and enable workflows (GitHub disables them on forks by default).
4. Change `site.title` / `site.tagline` in the root `package.json`, and replace or remove the example game.
5. Push to `main`; the site appears at `https://<user>.github.io/<repo-name>/`.

All Vite `base` paths are relative, so no path config is needed whatever the repo is called.
The "View source" link on the index page is filled in automatically from the GitHub Actions environment.
