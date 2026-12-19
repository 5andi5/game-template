declare module 'virtual:site' {
  export interface Game {
    slug: string;
    title: string;
    description: string;
    /** An emoji, or the file name of an image in the game's public/ folder. */
    icon: string;
    colors: string[];
    tags: string[];
    /** File name of a cover image in the game's public/ folder, if any. */
    cover: string | null;
  }
  const site: {
    title: string;
    tagline: string;
    sourceUrl: string | null;
    games: Game[];
  };
  export default site;
}
