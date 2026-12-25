// Every number worth tuning lives here. Durations in seconds, distances in metres.
export const TUNING = {
  // R1-R5
  laneTime: 0.15,
  jumpTime: 0.5,
  jumpBuffer: 0.15,
  slideTime: 0.5,
  immuneTime: 1.0,
  /** Lane units: a body closer than this to a lane centre touches what is in that lane. */
  laneReach: 0.6,
  /** Metres before and after an obstacle centre where the body touches it. */
  hitDepth: 0.5,
  swipePixels: 24,

  // R6
  coinDepth: 0.6,
  multipliers: [1, 2, 4],

  // Rooms (16 rows = 4 hand-made chunks of 4)
  chunksPerRoom: 4,
  openingChunks: 2,
  roomsPerFloor: 3,
  /** Obstacle-free time between the last row and the door line, and after the door line. */
  doorBefore: 1.5,
  doorAfter: 1.5,
  density: { safe: 0.4, treasure: 0.8, cursed: 0.6 },
  /** Coins laid along each `o` cell. */
  coinsPerCell: { safe: 1, treasure: 3, cursed: 1 },
  coinSpacing: 1.2,
  maxAttempts: 20,

  // Doors
  /** Coins added to a door's bounty each time it is passed over for treasure or cursed. */
  bountyPerSkip: 15,
  hordeOnEnter: { safe: -1, treasure: 1, cursed: 0 },

  // Zombies (R10-R13)
  /** Zombies per 16 rows, by horde level on entering the room. */
  zombies: [5, 7, 9],
  /** The most coins one smash adds, and the smashes in a row that earn a shield. */
  chainCap: 10,
  shieldEvery: 10,
  /** From this floor on, every new floor brings the horde one level closer. */
  hordeFromFloor: 4,

  // Lesson (R14): empty road before its row, when the prompt shows, and when time stops. All before the row.
  lessonRun: 3,
  lessonCue: 1,
  lessonStop: 0.35,

  // Chapters (R15-R18), on trial.
  /** R15: how long the lights warn before they go out. */
  lampCue: 1,
  /** R17: a hop lasts this long, and the last one ends this long before the player reaches the row. */
  hopTime: 0.2,
  hopLand: 0.4,
  /** R18, before the player reaches the ink: the shadow appears, the lane locks. After the lock: the pen comes down, then draws. */
  penShadow: 2.2,
  penLock: 1.2,
  penDrop: 0.3,
  penDraw: 0.5,
  penRows: 3,

  // Path checker: how early it presses jump or slide, and slack it leaves for timing.
  pressLead: 0.15,
  pressMargin: 0.05,

  // Relics
  longSlideTime: 0.9,
  baitDensity: 0.2,
  maxDensity: 0.9,
  leakShare: 0.1,
  leakCoinFactor: 2,
  darkSight: 1.5,
  doorSight: 3,
};

export const STEP = 1 / 60;
export const steps = (seconds: number) => Math.round(seconds / STEP);

export const gapFor = (floor: number) => Math.max(0.6, 0.9 - 0.1 * (floor - 1));
export const speedFor = (floor: number) => Math.min(16, 10 + 1.5 * (floor - 1));
