export interface GameInfo {
  dir: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  colors: string[];
  tags: string[];
  cover: string | null;
}
export const rootDir: string;
export function rootPackage(): {
  name?: string;
  site?: { title?: string; tagline?: string };
  workspaces?: string[];
};
export function findGames(): GameInfo[];
