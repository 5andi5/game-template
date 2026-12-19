/** Central tuning knobs: pet looks, how fast needs drop, how points are given. */
export const CONFIG = {
  /**
   * The pet's name in the Latvian cases the texts need (masculine).
   * Change all forms together if you rename the pet.
   */
  petName: {
    nom: 'Cepumiņš', // Cepumiņš nav izsalcis
    acc: 'Cepumiņu', // nosusini Cepumiņu, ar Cepumiņu
    dat: 'Cepumiņam', // Cepumiņam drupačas
  },
  /** Length of one in-game day (a round), in seconds. */
  dayLength: 150,
  /** How far the pet is turned toward the right of the screen (radians). */
  petYaw: 0.55,
  colors: {
    fur: '#d99a5b',
    furLight: '#fbead3',
    ear: '#a8683a',
    dark: '#2a1d17',
    pink: '#ff8fa3',
    collar: '#e2474b',
    tag: '#f5c542',
    tangle: '#a5693a',
    dirt: ['#6b4a2b', '#7a5533', '#57391f'],
  },
  start: { fullness: 55, happiness: 50, dirt: 3, tangles: 2 },
  /** Points lost per second. */
  decay: {
    fullness: 0.65,
    happiness: 0.45,
    /** Extra happiness loss for each need below 30. */
    unmetNeed: 0.7,
    /** Extra happiness loss while the pet is still soapy and wet. */
    wet: 0.6,
  },
  spawn: {
    dirtEvery: [8, 13],
    tangleEvery: [11, 17],
    maxDirt: 7,
    maxTangles: 6,
  },
  /** World-space radius around the pointer that a tool affects. */
  toolRadius: 0.3,
  /** Pixels of rubbing needed to clear one item. */
  effort: { dirt: 110, tangle: 90, foam: 28 },
  /** How much each remaining item lowers its need (out of 100). */
  needWeight: { dirt: 14, tangle: 16 },
  meal: { duration: 1.6, fill: 35, notHungryAbove: 85, messyChance: 0.4 },
  points: {
    dirt: 10,
    tangle: 8,
    dryBase: 5,
    dryPerDirt: 5,
    mealBase: 4,
    happyBonus: 5,
    /** One point per this much happiness gained by petting. */
    petEvery: 4,
  },
  happyBonusEvery: 6,
  /** Scores needed for 1, 2 and 3 stars at the end of the day. */
  stars: [100, 250, 400],
} as const;
