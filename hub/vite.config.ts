import { existsSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { findGames, rootPackage } from '../scripts/games.mjs';

const VIRTUAL_ID = 'virtual:site';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/**
 * Exposes `virtual:site`: the site title plus the list of games, read from the
 * root package.json and each game's package.json "game" field at build time.
 */
function siteData(): Plugin {
  return {
    name: 'site-data',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return;
      const root = rootPackage();
      const games = findGames().map(({ dir, ...game }) => {
        this.addWatchFile(join(dir, 'package.json'));
        return game;
      });
      const repo = process.env.GITHUB_REPOSITORY; // set by GitHub Actions: "owner/repo"
      const site = {
        title: root.site?.title ?? root.name ?? 'Games',
        tagline: root.site?.tagline ?? '',
        sourceUrl: repo ? `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${repo}` : null,
        games,
      };
      return `export default ${JSON.stringify(site)};`;
    },
  };
}

/** In `npm run dev`, serve `/<game>/…` from that game's dist/ if it has been built. */
function serveBuiltGames(): Plugin {
  return {
    name: 'serve-built-games',
    configureServer(server) {
      const games = findGames();
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
        const game = games.find((g) => path === `/${g.slug}` || path.startsWith(`/${g.slug}/`));
        if (!game) return next();
        if (path === `/${game.slug}`) {
          res.writeHead(302, { Location: `/${game.slug}/` }).end();
          return;
        }
        const dist = join(game.dir, 'dist');
        let rel = path.slice(game.slug.length + 2) || 'index.html';
        if (rel.endsWith('/')) rel += 'index.html';
        const file = join(dist, rel);
        if (!file.startsWith(dist + sep) || !existsSync(file)) {
          res.statusCode = 404;
          res.end(`Not built yet. Run "npm run build" first, or "npm run dev -w ${game.slug}" to work on the game.`);
          return;
        }
        const type = MIME[file.slice(file.lastIndexOf('.'))] ?? 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type }).end(readFileSync(file));
      });
    },
  };
}

const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.woff2': 'font/woff2',
};

export default defineConfig({
  base: './',
  plugins: [siteData(), serveBuiltGames()],
  server: { open: true },
  build: {
    target: 'es2022',
    outDir: '../dist',
    emptyOutDir: true,
  },
});
