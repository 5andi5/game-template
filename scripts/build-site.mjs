// Builds the whole GitHub Pages site into ./dist:
//   dist/index.html       the hub (game list)
//   dist/<game-folder>/   each game's own production build
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { findGames, rootDir } from './games.mjs';

const run = (cmd) => execSync(cmd, { cwd: rootDir, stdio: 'inherit' });
const outDir = join(rootDir, 'dist');

const games = findGames();
if (games.length === 0) throw new Error('No games found (workspaces with a "game" field in package.json).');

for (const game of games) {
  console.log(`\n▶ Building ${game.slug}`);
  run(`npm run build --workspace=${relative(rootDir, game.dir)}`);
}

console.log('\n▶ Building hub');
rmSync(outDir, { recursive: true, force: true });
run('npm run build --workspace=hub');

for (const game of games) {
  const gameDist = join(game.dir, 'dist');
  if (!existsSync(join(gameDist, 'index.html'))) throw new Error(`${game.slug}: build produced no dist/index.html`);
  cpSync(gameDist, join(outDir, game.slug), { recursive: true });
}

console.log(`\n✔ Site built in dist/ with ${games.length} game(s): ${games.map((g) => g.slug).join(', ')}`);
