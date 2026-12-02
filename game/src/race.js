// EMBER CIRCUIT race state: lap counting, checkpoint gates, wrong-way
// detection. Progress is the car's unwrapped distance along the centreline;
// a lap counts only after all 8 ember gates were passed in order, so
// cutting across the sand cannot fake a lap.
import { RACE, TRACK } from './config.js';
import { LAP_LENGTH, gateOf, nearestSample, sampleDelta } from './track.js';

export function makeRace() {
  return {
    lap: 1,
    lapTime: 0,
    totalTime: 0,
    lapTimes: [],
    bestLap: Infinity,
    lastSample: 0,
    progress: 0, // unwrapped distance along the current lap
    expectedGate: 0, // next gate index 0..7 that must be passed
    nextGate: 0,
    wrongWayTimer: 0,
    wrongWay: false,
    finished: false,
  };
}

/**
 * Advance the race by one step. Returns an array of events:
 * 'gate' (an ember gate was passed), 'lap' (a lap was completed),
 * 'finish' (the final lap was completed).
 */
export function updateRace(race, car, dt) {
  const events = [];
  if (race.finished) return events;
  const { index } = nearestSample(car.x, car.y);
  const d = sampleDelta(race.lastSample, index);
  race.lastSample = index;
  race.progress += d;

  if (d < -0.5) race.wrongWayTimer += dt;
  else race.wrongWayTimer = Math.max(0, race.wrongWayTimer - dt * 2);
  race.wrongWay = race.wrongWayTimer > RACE.wrongWaySeconds;

  // Gates sit at progress distances g * lapLength / 8.
  const gateDistance = LAP_LENGTH / TRACK.checkpointCount;
  while (race.expectedGate < TRACK.checkpointCount && race.progress >= (race.expectedGate + 1) * gateDistance) {
    race.expectedGate += 1;
    race.nextGate = race.expectedGate % TRACK.checkpointCount;
    events.push('gate');
  }

  race.lapTime += dt;
  race.totalTime += dt;

  if (race.progress >= LAP_LENGTH && race.expectedGate >= TRACK.checkpointCount) {
    const lapTime = race.lapTime;
    race.lapTimes.push(lapTime);
    if (lapTime < race.bestLap) race.bestLap = lapTime;
    race.progress -= LAP_LENGTH;
    race.lapTime = 0;
    race.expectedGate = 0;
    race.nextGate = 0;
    race.lap += 1;
    events.push('lap');
    if (race.lap > RACE.laps) {
      race.finished = true;
      events.push('finish');
    }
  }
  return events;
}

/** Where the car is on the lap, 0..1, for the HUD gate readout. */
export function lapFraction(race) {
  return Math.max(0, Math.min(1, race.progress / LAP_LENGTH));
}

export { gateOf };
