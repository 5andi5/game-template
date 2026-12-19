// Finds the games in this monorepo: every workspace listed in the root
// package.json whose own package.json has a "game" field.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

export const rootDir = resolve(import.meta.dirname, '..');

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

export function rootPackage() {
  return readJson(join(rootDir, 'package.json'));
}

/** Expands workspace entries; supports plain paths and a trailing "/*". */
function workspaceDirs() {
  const dirs = [];
  for (const entry of rootPackage().workspaces ?? []) {
    if (entry.endsWith('/*')) {
      const parent = join(rootDir, entry.slice(0, -2));
      if (!existsSync(parent)) continue;
      for (const child of readdirSync(parent, { withFileTypes: true })) {
        if (child.isDirectory()) dirs.push(join(parent, child.name));
      }
    } else {
      dirs.push(join(rootDir, entry));
    }
  }
  return dirs.filter((dir) => existsSync(join(dir, 'package.json')));
}

const COVER_FILES = ['cover.webp', 'cover.png', 'cover.jpg', 'cover.svg'];

/**
 * @returns {{ dir: string, slug: string, title: string, description: string,
 *   icon: string, colors: string[], tags: string[], cover: string | null }[]}
 */
export function findGames() {
  const games = [];
  for (const dir of workspaceDirs()) {
    const pkg = readJson(join(dir, 'package.json'));
    if (!pkg.game) continue;
    const slug = basename(dir);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug) || slug === 'assets') {
      throw new Error(`Game folder "${slug}" must be lowercase letters, digits and dashes (and not "assets").`);
    }
    const g = pkg.game;
    games.push({
      dir,
      slug,
      title: g.title ?? slug,
      description: g.description ?? '',
      icon: g.icon ?? '🎮',
      colors: Array.isArray(g.colors) && g.colors.length ? g.colors : ['#7c5cff', '#ff5c8a', '#3ad0ff'],
      tags: Array.isArray(g.tags) ? g.tags : [],
      cover: COVER_FILES.find((f) => existsSync(join(dir, 'public', f))) ?? null,
    });
  }
  return games.sort((a, b) => a.title.localeCompare(b.title));
}
