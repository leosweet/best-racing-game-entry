// EMBER CIRCUIT — every tuning number for the race lives here.
// Units: pixels, seconds, radians. Speeds are px/s; the HUD converts to km/h.

export const TRACK = {
  width: 190, // asphalt width in px
  worldWidth: 3600,
  worldHeight: 2500,
  // Control points of the closed loop, in world coordinates. The shape is an
  // original asymmetric circuit: a long start straight, a fast right kink, a
  // hairpin, an S-curve and a sweeping final corner back onto the straight.
  controlPoints: [
    [560, 640],
    [1420, 430],
    [2280, 480],
    [2960, 830],
    [3050, 1420],
    [2560, 1780],
    [2620, 2140],
    [1760, 2220],
    [1080, 2080],
    [560, 1760],
    [380, 1150],
  ],
  checkpointCount: 8, // gates per lap; all must be passed in order to count
  sampleStep: 8, // px between samples on the baked centreline
};

export const CAR = {
  length: 54,
  width: 28,
  accel: 460, // px/s^2 on throttle
  brake: 720, // px/s^2 on brake / reverse
  reverseMax: 200,
  maxSpeed: 640, // px/s on tarmac
  offTrackMax: 260, // soft sand drags the car down to this
  drag: 0.35, // per-second proportional drag
  steerRate: 2.6, // rad/s at full lock, scaled down as speed rises
  steerAtSpeed: 1.15, // steering authority left at top speed
  grip: 8.5, // how fast velocity aligns to heading (per second)
  driftGrip: 2.2, // grip while drifting: the tail steps out
  driftBoostRate: 34, // boost meter (0..100) gained per drifting second
  boostSecondsPerPoint: 0.022, // boost time earned per meter point
  boostAccel: 520, // extra accel while boosting
  boostMaxBonus: 190, // extra top speed while boosting
  kmhFactor: 0.32, // px/s -> km/h shown on the speedometer
};

export const RACE = {
  laps: 3,
  countdownSeconds: 3,
  wrongWaySeconds: 1.2, // sustained backwards driving before the warning
  finishSlowdown: 1.6, // seconds the car coasts after crossing the line
};

export const VIEW = {
  zoom: 1.0, // camera scale at race speed
  zoomTitle: 0.55, // pulled-back view on the title screen
  minimapWidth: 218,
  minimapHeight: 150,
};

export const COLORS = {
  sand: '#c98d4e',
  sandDark: '#b57a3e',
  sandLight: '#e0a866',
  asphalt: '#33363e',
  asphaltEdge: '#26282e',
  curbRed: '#d84a35',
  curbWhite: '#f2ead8',
  grassTuft: '#7d8a3a',
  rock: '#8a6f56',
  cactus: '#4d7a3f',
  ember: '#ff7a2a',
  flame: '#ffb03a',
  carBody: '#e8442e',
  carDark: '#8f1d12',
  carStripe: '#ffd23e',
  hudPanel: 'rgba(12, 8, 6, 0.72)',
  hudText: '#ffe9c4',
  hudAccent: '#ffb03a',
};
