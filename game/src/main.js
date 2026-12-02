// EMBER CIRCUIT main: game loop, screens, countdown, pause, restart and the
// deterministic screenshot scenes behind ?shot=start|play|end.
import { CAR, RACE, TRACK, VIEW } from './config.js';
import { makeCar, stepCar, groundSpeed } from './car.js';
import { makeRace, updateRace } from './race.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { render, clampCamera } from './render.js';
import { buildShot } from './shots.js';
import { SAMPLE_COUNT, samplePose } from './track.js';

const BEST_KEY = 'ember-circuit-best-total';
const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();

let vw = 0;
let vh = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function loadBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
function saveBest(total) {
  try {
    window.localStorage.setItem(BEST_KEY, String(total));
  } catch {
    // Private mode: best time just is not kept.
  }
}

function newRaceState() {
  const behind = samplePose((SAMPLE_COUNT - 12) % SAMPLE_COUNT);
  const car = makeCar(behind.x, behind.y, behind.heading);
  const race = makeRace();
  race.lastSample = (SAMPLE_COUNT - 12) % SAMPLE_COUNT;
  return {
    screen: 'title',
    car,
    race,
    lap: 1,
    lapTime: 0,
    totalTime: 0,
    bestLap: Infinity,
    lapTimes: [],
    nextGate: 0,
    wrongWay: false,
    countdownText: '3',
    countdownLeft: RACE.countdownSeconds,
    time: 0,
    bestTotal: loadBest(),
    newBest: false,
    startButton: null,
    restartButton: null,
    camera: { x: 0, y: 0, zoom: VIEW.zoomTitle },
    finishCoast: 0,
  };
}

let state = newRaceState();
state.camera.x = 1164;
state.camera.y = 760;

function setStatus(text) {
  statusEl.textContent = text;
}

function syncRaceFields() {
  const r = state.race;
  state.lap = r.lap;
  state.lapTime = r.lapTime;
  state.totalTime = r.totalTime;
  state.bestLap = r.bestLap;
  state.lapTimes = r.lapTimes;
  state.nextGate = r.nextGate;
  state.wrongWay = r.wrongWay;
}

function startCountdown() {
  const fresh = newRaceState();
  fresh.screen = 'countdown';
  fresh.bestTotal = state.bestTotal;
  state = fresh;
  setStatus('Get ready. Three, two, one, go.');
  audio.unlock();
  audio.countdownBeep(false);
}

function toResults() {
  state.screen = 'results';
  const total = state.race.totalTime;
  state.newBest = state.bestTotal === null || total < state.bestTotal;
  if (state.newBest) {
    state.bestTotal = total;
    saveBest(total);
  }
  setStatus(`Finished! Total time ${total.toFixed(3)} seconds.`);
  audio.finish();
}

function clampCameraLocal(cam) {
  clampCamera(cam, vw, vh);
}

function update(dt) {
  state.time += dt;
  input.poll();

  if (input.wasPressed('pause') && (state.screen === 'play' || state.screen === 'paused')) {
    state.screen = state.screen === 'play' ? 'paused' : 'play';
    setStatus(state.screen === 'paused' ? 'Paused.' : 'Racing.');
  }
  if (input.wasPressed('restart') && state.screen !== 'title') {
    startCountdown();
    return;
  }

  if (state.screen === 'title') {
    // Camera drifts slowly over the start straight behind the title panel.
    state.camera.x = 1164 + Math.sin(state.time * 0.1) * 90;
    state.camera.y = 760 + Math.cos(state.time * 0.13) * 50;
    state.camera.zoom = VIEW.zoomTitle;
    if (input.wasPressed('confirm')) {
      startCountdown();
      return;
    }
    if (input.pointer.down && state.startButton) {
      const b = state.startButton;
      if (input.pointer.x >= b.x && input.pointer.x <= b.x + b.w && input.pointer.y >= b.y && input.pointer.y <= b.y + b.h) {
        input.pointer.down = false;
        startCountdown();
        return;
      }
    }
    audio.update(0, false, false);
    return;
  }

  if (state.screen === 'results') {
    if (input.wasPressed('confirm') || input.wasPressed('restart')) {
      startCountdown();
      return;
    }
    if (input.pointer.down && state.restartButton) {
      const b = state.restartButton;
      if (input.pointer.x >= b.x && input.pointer.x <= b.x + b.w && input.pointer.y >= b.y && input.pointer.y <= b.y + b.h) {
        input.pointer.down = false;
        startCountdown();
        return;
      }
    }
    return;
  }

  if (state.screen === 'countdown') {
    state.countdownLeft -= dt;
    const n = Math.ceil(state.countdownLeft);
    const text = state.countdownLeft <= 0 ? 'GO!' : String(Math.max(1, n));
    if (text !== state.countdownText) {
      state.countdownText = text;
      audio.countdownBeep(text === 'GO!');
    }
    if (state.countdownLeft <= -0.55) {
      state.screen = 'play';
      setStatus('Racing. Lap 1 of 3.');
    }
    state.camera.zoom = VIEW.zoom;
    state.camera.x = state.car.x;
    state.camera.y = state.car.y;
    clampCameraLocal(state.camera);
    return;
  }

  if (state.screen !== 'play') return; // paused: freeze the world

  // Mouse steering: hold the left button and the car steers toward the pointer.
  let steer = input.steer;
  let throttle = input.throttle;
  if (input.pointer.down) {
    const wx = state.camera.x + (input.pointer.x - vw / 2) / state.camera.zoom;
    const wy = state.camera.y + (input.pointer.y - vh / 2) / state.camera.zoom;
    const want = Math.atan2(wy - state.car.y, wx - state.car.x);
    let diff = want - state.car.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    throttle = 1;
  }

  const wasBoosting = state.car.boostTime > 0;
  stepCar(state.car, { throttle, brake: input.brake, steer, drift: input.drift }, dt);
  if (!wasBoosting && state.car.boostTime > 0) audio.boost();
  const events = updateRace(state.race, state.car, dt);
  syncRaceFields();
  for (const e of events) {
    if (e === 'gate') audio.checkpoint();
    if (e === 'lap') {
      audio.lap();
      setStatus(`Lap ${Math.min(state.lap, 3)} of 3.`);
    }
    if (e === 'finish') {
      state.finishCoast = RACE.finishSlowdown;
      toResults();
      return;
    }
  }
  audio.update(Math.min(1, groundSpeed(state.car) / CAR.maxSpeed), state.car.drifting, true);

  // Camera follows the car, easing toward it.
  const cam = state.camera;
  cam.zoom = VIEW.zoom;
  cam.x += (state.car.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (state.car.y - cam.y) * Math.min(1, dt * 5);
  clampCameraLocal(cam);
}

// Debug handle for automated playtests (read-only snapshot of race state).
window.__emberState = function __emberState() {
  return {
    screen: state.screen,
    lap: state.lap,
    lapTime: state.lapTime,
    totalTime: state.totalTime,
    speedKmh: Math.round(groundSpeed(state.car) * CAR.kmhFactor),
    heading: state.car.heading,
    x: Math.round(state.car.x),
    y: Math.round(state.car.y),
    offTrack: state.car.offTrack,
    boost: Math.round(state.car.boost),
    nextGate: state.nextGate,
    lapTimes: state.lapTimes,
  };
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, state, state.camera, vw, vh);
  requestAnimationFrame(frame);
}

// Screenshot scenes: render one frozen frame of the real game, no loop.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  const scene = buildShot(shot);
  // One deterministic frame: embers and title pulse read state.time.
  render(ctx, scene.state, scene.camera, vw, vh);
  setStatus(`EMBER CIRCUIT screenshot scene: ${shot}.`);
  window.__shotReady = true;
} else {
  setStatus('EMBER CIRCUIT. Press Enter or click to start the engine.');
  requestAnimationFrame(frame);
}
