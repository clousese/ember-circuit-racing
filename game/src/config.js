// Ember Circuit — tuning and track layout. One place for every number the
// rest of the game reads, so the track and the car can be tuned without
// touching the physics or the renderer.
export const GAME = {
  title: 'EMBER CIRCUIT',
  width: 1280,
  height: 720,
  laps: 3,
};

export const TRACK = {
  // Closed loop of control points, clockwise, in world pixels. The whole
  // circuit fits the 1280x720 frame so one screenshot shows all of it.
  points: [
    [240, 178], [520, 128], [820, 148], [1052, 222],
    [1124, 382], [982, 522], [762, 602], [522, 580],
    [338, 502], [178, 362],
  ],
  halfWidth: 47,
  // Fractions of the loop where a checkpoint gate sits; a lap only counts
  // once every gate has been crossed in order.
  checkpoints: [0.25, 0.5, 0.75],
  samples: 600,
};

export const CAR = {
  length: 36,
  width: 19,
  // px/s^2
  accel: 300,
  brake: 460,
  reverseAccel: 200,
  // px/s
  maxSpeed: 330,
  maxReverse: 130,
  // Grass (off the asphalt) punishes the car: weaker pull, lower top speed.
  grassAccel: 0.45,
  grassMaxSpeed: 140,
  // Steering: radians per second at full lock, scaled by speed.
  steerRate: 2.9,
  steerSpeed: 150,
  // Drag per second on asphalt / on grass.
  drag: 0.35,
  grassDrag: 1.15,
};

export const RIVALS = [
  { color: '#3aa7ff', name: 'AZURE', pace: 0.94, offset: -16, startGap: 26 },
  { color: '#ffd23a', name: 'GOLD', pace: 0.88, offset: 14, startGap: 52 },
  { color: '#b06bff', name: 'VIOLET', pace: 0.82, offset: -8, startGap: 78 },
];

export const COLORS = {
  grass: '#1e4d2a',
  grassDark: '#173d21',
  asphalt: '#33373d',
  asphaltEdge: '#e8e8e8',
  curbA: '#d8443c',
  curbB: '#f2f2f2',
  startLine: '#f5f5f5',
  startLineDark: '#161616',
  player: '#ff5a2a',
  playerStripe: '#ffe9d6',
  hudBg: 'rgba(8, 12, 18, 0.72)',
  hudText: '#ffffff',
  hudDim: '#aeb8c4',
  accent: '#ffb02a',
  ember: '#ff7a1a',
};

export const SHOTS = {
  // Deterministic states for ?shot=, so the screenshots are repeatable.
  play: { lap: 2, progress: 0.58, speedKmh: 214, timeMs: 34410, bestLapMs: 22410 },
  end: { totalMs: 72450, bestLapMs: 22180 },
};
