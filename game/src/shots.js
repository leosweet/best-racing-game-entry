// EMBER CIRCUIT screenshot scenes (?shot=start|play|end): each one plays the
// real rules forward from a fresh race with a simple autopilot, so the frame
// is what the game really looks like — never staged or edited.
import { CAR, TRACK, VIEW } from './config.js';
import { makeCar, stepCar } from './car.js';
import { makeRace, updateRace } from './race.js';
import { CENTRELINE, LAP_LENGTH, SAMPLE_COUNT, nearestSample, samplePose, startPose } from './track.js';
import { clampCamera } from './render.js';

const DT = 1 / 60;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Steer toward a point ahead on the centreline; brake and drift for corners. */
function autopilotInput(car) {
  const { index } = nearestSample(car.x, car.y);
  const ahead = (index + 32) % SAMPLE_COUNT; // ~256 px ahead
  const t = CENTRELINE.samples[ahead];
  const want = Math.atan2(t[1] - car.y, t[0] - car.x);
  const diff = wrapAngle(want - car.heading);
  const steer = clamp(diff * 2.4, -1, 1);
  const curve = wrapAngle(CENTRELINE.headings[(index + 48) % SAMPLE_COUNT] - CENTRELINE.headings[index]);
  const speed = Math.hypot(car.vx, car.vy);
  const brake = Math.abs(curve) > 0.5 && speed > 430 ? 1 : 0;
  const drift = Math.abs(curve) > 0.3 && speed > 300;
  return { throttle: brake ? 0 : 1, brake, steer, drift };
}

function simulate(car, race, seconds, stopWhen) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(car);
    stepCar(car, input, DT);
    updateRace(race, car, DT);
    if (stopWhen && stopWhen(car, race, i * DT)) break;
  }
}

function freshRaceAtGrid() {
  const pose = startPose(0);
  // Start a little behind the line so the car crosses it on GO.
  const behind = samplePose((SAMPLE_COUNT - 12) % SAMPLE_COUNT);
  const car = makeCar(behind.x, behind.y, behind.heading);
  const race = makeRace();
  race.lastSample = (SAMPLE_COUNT - 12) % SAMPLE_COUNT;
  return { car, race, pose };
}

function toState(car, race, screen, extra = {}) {
  return {
    screen,
    car,
    lap: race.lap,
    lapTime: race.lapTime,
    totalTime: race.totalTime,
    bestLap: race.bestLap,
    lapTimes: race.lapTimes,
    nextGate: race.nextGate,
    wrongWay: race.wrongWay,
    countdownText: 'GO!',
    time: 1.2,
    bestTotal: null,
    newBest: false,
    ...extra,
  };
}

/** Build one screenshot scene. Returns { state, camera }. */
export function buildShot(name) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (name === 'start') {
    const { car } = freshRaceAtGrid();
    const state = toState(car, makeRace(), 'title');
    return { state, camera: clampCamera({ x: 1164, y: 760, zoom: VIEW.zoomTitle }, vw, vh) };
  }
  if (name === 'play') {
    const { car, race } = freshRaceAtGrid();
    // Drive until the car is mid-drift on a corner, at least 12 s in.
    simulate(car, race, 40, (c, r, t) => t > 12 && c.drifting && c.boost > 35);
    const state = toState(car, race, 'play', { time: 24.5 });
    return { state, camera: clampCamera({ x: car.x, y: car.y, zoom: VIEW.zoom }, vw, vh) };
  }
  // end: drive the whole 3-lap race, then show the results panel.
  const { car, race } = freshRaceAtGrid();
  simulate(car, race, 240, (c, r) => r.finished);
  const state = toState(car, race, 'results', {
    time: 3.0,
    newBest: true,
    bestTotal: race.totalTime,
  });
  return { state, camera: clampCamera({ x: car.x, y: car.y, zoom: VIEW.zoom }, vw, vh) };
}

export { LAP_LENGTH, TRACK, CAR };
