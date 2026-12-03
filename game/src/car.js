// Ember Circuit — cars. The player's arcade physics (accelerate, brake,
// steer scaled by speed, grass punishment) and the three rival cars that
// follow the racing line at their own pace.
import { CAR, GAME } from './config.js';
import { SAMPLES, TRACK_LENGTH, nearestSample, offsetPoint, sampleAt } from './track.js';

// --- Player car -----------------------------------------------------------

export function makePlayerCar() {
  const start = SAMPLES[0];
  return {
    x: start.x,
    y: start.y,
    angle: start.angle,
    speed: 0, // px/s along the car's heading; negative = reversing
    sample: 0,
    offTrack: false,
    steer: 0,
  };
}

export function resetPlayerCar(car) {
  const start = SAMPLES[0];
  car.x = start.x - Math.cos(start.angle) * 40;
  car.y = start.y - Math.sin(start.angle) * 40;
  car.angle = start.angle;
  car.speed = 0;
  car.sample = 0;
  car.offTrack = false;
  car.steer = 0;
}

// One physics step. `drive` is { throttle, brake, steer } in [-1, 1].
export function updatePlayerCar(car, drive, dt) {
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.distance > 47;

  const grip = car.offTrack ? CAR.grassAccel : 1;
  const top = car.offTrack ? CAR.grassMaxSpeed : CAR.maxSpeed;
  if (drive.throttle > 0) car.speed += CAR.accel * grip * drive.throttle * dt;
  if (drive.brake > 0) {
    if (car.speed > 5) car.speed -= CAR.brake * drive.brake * dt;
    else car.speed -= CAR.reverseAccel * grip * drive.brake * dt;
  }
  if (car.speed > top) car.speed = top;
  if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;

  // Drag: stronger on grass, so running wide really costs time.
  const drag = car.offTrack ? CAR.grassDrag : CAR.drag;
  car.speed -= car.speed * drag * dt;
  if (Math.abs(car.speed) < 1.5 && drive.throttle === 0 && drive.brake === 0) car.speed = 0;

  // Steering bites only when the car is moving, and flips in reverse.
  const speedFactor = Math.min(Math.abs(car.speed) / CAR.steerSpeed, 1);
  const dir = car.speed >= 0 ? 1 : -1;
  car.angle += drive.steer * CAR.steerRate * speedFactor * dir * dt;
  car.steer = drive.steer;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  // Stay inside the frame.
  car.x = Math.max(14, Math.min(GAME.width - 14, car.x));
  car.y = Math.max(14, Math.min(GAME.height - 14, car.y));
}

export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}

// --- Rival cars -----------------------------------------------------------
// Each rival drives the racing line at its own pace, weaving gently so the
// three cars do not sit in a row. They exist to be chased and overtaken.

export function makeRivals() {
  return [
    { pace: 0.94, offset: -16, s: -26, wobble: 0.0, color: '#3aa7ff' },
    { pace: 0.88, offset: 14, s: -52, wobble: 2.1, color: '#ffd23a' },
    { pace: 0.82, offset: -8, s: -78, wobble: 4.4, color: '#b06bff' },
  ];
}

export function updateRivals(rivals, timeMs, dt) {
  const n = SAMPLES.length;
  const pxPerSample = TRACK_LENGTH / n;
  for (const r of rivals) {
    // Rival speed in px/s, breathing a little with time, then samples/s.
    const wob = 1 + 0.05 * Math.sin(timeMs / 2400 + r.wobble);
    const speed = CAR.maxSpeed * r.pace * wob;
    r.s = (r.s + (speed / pxPerSample) * dt + n) % n;
    const p = offsetPoint(sampleAt(r.s), r.offset + 5 * Math.sin(timeMs / 1700 + r.wobble));
    r.x = p.x;
    r.y = p.y;
    r.angle = sampleAt(r.s).angle;
  }
}
