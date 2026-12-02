// EMBER CIRCUIT car: arcade physics with drift and a boost meter.
// The car has a heading and a velocity; grip pulls the velocity toward the
// heading. While drifting the grip drops, the tail steps out and the boost
// meter fills; releasing the drift key spends it as a burst of speed.
import { CAR, TRACK } from './config.js';
import { nearestSample } from './track.js';

export function makeCar(x, y, heading) {
  return {
    x, y,
    heading, // where the nose points
    vx: 0, vy: 0, // velocity vector
    speed: 0, // signed forward speed (px/s)
    steer: 0, // smoothed steering input -1..1
    drifting: false,
    boost: 0, // meter 0..100
    boostTime: 0, // seconds of boost left
    offTrack: false,
    sparks: [], // drift sparks: {x, y, vx, vy, life}
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** One fixed physics step. `input` is {throttle, brake, steer, drift}. */
export function stepCar(car, input, dt) {
  const trackInfo = nearestSample(car.x, car.y);
  car.offTrack = trackInfo.distance > TRACK.width / 2 + 6;

  const boosting = car.boostTime > 0;
  if (boosting) car.boostTime = Math.max(0, car.boostTime - dt);

  const maxSpeed = (car.offTrack ? CAR.offTrackMax : CAR.maxSpeed) + (boosting ? CAR.boostMaxBonus : 0);

  // Steering: full lock at low speed, less authority as speed rises.
  const speedFactor = clamp(Math.abs(car.speed) / CAR.maxSpeed, 0, 1);
  const steerAuthority = CAR.steerRate * (1 - (1 - CAR.steerAtSpeed) * speedFactor);
  const targetSteer = clamp(input.steer, -1, 1);
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const turning = car.speed >= 0 ? 1 : -1;
  car.heading += car.steer * steerAuthority * turning * dt * clamp(Math.abs(car.speed) / 120, 0, 1);

  // Throttle / brake / reverse.
  const accel = CAR.accel + (boosting ? CAR.boostAccel : 0);
  if (input.throttle > 0) car.speed += accel * dt;
  if (input.brake > 0) {
    if (car.speed > 30) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.brake * 0.55 * dt; // reverse
  }
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - CAR.brake * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (input.throttle === 0 && input.brake === 0) {
    car.speed -= car.speed * CAR.drag * dt * 0.6; // coast
  }
  car.speed -= car.speed * CAR.drag * dt * 0.35; // rolling drag
  if (Math.abs(car.speed) < 4 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  // Drift: Shift + steering + speed. Tail steps out, meter fills.
  const wantDrift = input.drift && Math.abs(car.steer) > 0.25 && Math.abs(car.speed) > 240;
  car.drifting = wantDrift;
  if (wantDrift) {
    car.boost = Math.min(100, car.boost + CAR.driftBoostRate * dt);
    if (Math.random() < dt * 40) {
      const bx = car.x - Math.cos(car.heading) * 22;
      const by = car.y - Math.sin(car.heading) * 22;
      car.sparks.push({ x: bx, y: by, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, life: 0.5 });
    }
  } else if (car.boost > 0 && car.boostTime <= 0 && input.drift === false && car.boost >= 25) {
    // Released after a real drift: spend the meter as boost.
    car.boostTime = car.boost * CAR.boostSecondsPerPoint;
    car.boost = 0;
  }

  // Velocity follows the heading, at grip rate; drift loosens the grip so
  // the car slides sideways while the nose stays pointed into the corner.
  const grip = wantDrift ? CAR.driftGrip : CAR.grip;
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  const targetVx = hx * car.speed;
  const targetVy = hy * car.speed;
  const k = Math.min(1, grip * dt);
  car.vx += (targetVx - car.vx) * k;
  car.vy += (targetVy - car.vy) * k;
  // Off-track sand scrubs sideways speed hard.
  if (car.offTrack) {
    car.vx *= Math.max(0, 1 - dt * 1.4);
    car.vy *= Math.max(0, 1 - dt * 1.4);
  }
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Keep the car inside the world.
  car.x = clamp(car.x, 40, 3560);
  car.y = clamp(car.y, 40, 2460);

  for (const s of car.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
  }
  car.sparks = car.sparks.filter((s) => s.life > 0);
  return car;
}

/** True speed over ground, px/s. */
export function groundSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}
