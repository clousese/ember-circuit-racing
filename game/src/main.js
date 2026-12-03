// Ember Circuit — the game loop. Phases: title, countdown, racing,
// paused, finished. Lap counting runs on checkpoints: a lap only counts
// once every gate has been crossed in order, so cutting a corner gains
// nothing. A read-only test handle (window.__emberCircuit) exposes the
// state for play-testing; it cannot change the game.
import { GAME, COLORS, RIVALS, SHOTS } from './config.js';
import { SAMPLES, CHECKPOINTS, nearestSample } from './track.js';
import { makePlayerCar, resetPlayerCar, updatePlayerCar, updateRivals, makeRivals, speedKmh } from './car.js';
import { makeInput, wasPressed, endFrame, driveIntent } from './input.js';
import { drawBackground, drawTrack, drawCar, drawHud, drawTitle, drawCountdown, drawPaused, drawFinished } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME.width;
canvas.height = GAME.height;

const input = makeInput(canvas);
const car = makePlayerCar();
let rivals = makeRivals();

const N = SAMPLES.length;
const race = {
  phase: 'title', // title | countdown | racing | paused | finished
  lap: 1,
  progress: 0, // unwrapped sample index along the loop
  lastIndex: 0,
  checkpointsHit: new Set(),
  wrongWay: false,
  countdownAt: 0,
  startedAt: 0,
  raceMs: 0,
  lapStartMs: 0,
  lapTimes: [],
  bestLapMs: null,
  totalMs: null,
  resumePhase: 'racing',
};

function startCountdown() {
  resetPlayerCar(car);
  rivals = makeRivals();
  race.lap = 1;
  race.progress = 0;
  race.lastIndex = 0;
  race.checkpointsHit = new Set();
  race.wrongWay = false;
  race.lapTimes = [];
  race.bestLapMs = null;
  race.totalMs = null;
  race.raceMs = 0;
  race.lapStartMs = 0;
  race.phase = 'countdown';
  race.countdownAt = performance.now();
}

function beginRace(now) {
  race.phase = 'racing';
  race.startedAt = now;
  race.lapStartMs = 0;
}

function finishRace() {
  race.phase = 'finished';
  race.totalMs = race.raceMs;
}

// Advance the unwrapped progress from the car's nearest sample index.
// Forward steps count; a sharp step backwards means the car turned around.
function advanceProgress() {
  const near = nearestSample(car.x, car.y, race.lastIndex);
  let delta = near.index - race.lastIndex;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  if (delta < -12) {
    race.wrongWay = true;
    return;
  }
  if (delta >= -4) race.progress += Math.max(0, delta);
  race.lastIndex = near.index;
  race.wrongWay = false;
}

function updateRace(dt, drive) {
  race.raceMs += dt * 1000;
  updatePlayerCar(car, drive, dt);
  updateRivals(rivals, race.raceMs, dt);
  advanceProgress();

  const lapStart = (race.lap - 1) * N;
  const intoLap = race.progress - lapStart;
  for (const cp of CHECKPOINTS) {
    if (intoLap >= cp && !race.checkpointsHit.has(cp)) race.checkpointsHit.add(cp);
  }
  if (intoLap >= N) {
    if (race.checkpointsHit.size === CHECKPOINTS.length) {
      const lapMs = race.raceMs - race.lapStartMs;
      race.lapTimes.push(lapMs);
      if (race.bestLapMs === null || lapMs < race.bestLapMs) race.bestLapMs = lapMs;
      race.lapStartMs = race.raceMs;
      race.lap += 1;
      race.checkpointsHit = new Set();
      if (race.lap > GAME.laps) finishRace();
    } else {
      // Crossed the line without the gates: lap does not count, keep going.
      race.progress = lapStart + (intoLap % N);
    }
  }
}

function draw() {
  drawBackground(ctx);
  drawTrack(ctx);
  for (const r of rivals) drawCar(ctx, r.x, r.y, r.angle, r.color, false);
  drawCar(ctx, car.x, car.y, car.angle, COLORS.player, true);
  const hud = {
    lap: race.lap,
    laps: GAME.laps,
    speedKmh: speedKmh(car),
    timeMs: race.phase === 'racing' ? race.raceMs : race.totalMs ?? race.raceMs,
    bestLapMs: race.bestLapMs,
    offTrack: car.offTrack && race.phase === 'racing',
    wrongWay: race.wrongWay && race.phase === 'racing',
    finalLap: race.lap === GAME.laps && race.phase === 'racing',
  };
  drawHud(ctx, hud);
  if (race.phase === 'title') drawTitle(ctx);
  else if (race.phase === 'countdown') {
    const t = (performance.now() - race.countdownAt) / 1000;
    drawCountdown(ctx, t < 0.7 ? '3' : t < 1.4 ? '2' : t < 2.1 ? '1' : 'GO!');
  } else if (race.phase === 'paused') drawPaused(ctx);
  else if (race.phase === 'finished') drawFinished(ctx, race.totalMs, race.bestLapMs);
}

// Autopilot for the ?shot=play screenshot: full throttle, steering toward
// a point a short way ahead on the racing line.
function autopilotDrive() {
  const ahead = SAMPLES[(car.sample + 28) % N];
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return { throttle: 1, brake: 0, steer: Math.max(-1, Math.min(1, diff * 2.5)) };
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;

  if (wasPressed(input, 'enter') || (wasPressed(input, ' ') && race.phase === 'title')) {
    if (race.phase === 'title' || race.phase === 'finished') startCountdown();
  }
  if (wasPressed(input, 'r')) startCountdown();
  if (wasPressed(input, 'p')) {
    if (race.phase === 'racing') { race.resumePhase = 'racing'; race.phase = 'paused'; }
    else if (race.phase === 'paused') race.phase = race.resumePhase;
  }
  if (wasPressed(input, 'mouse') && race.phase === 'title') startCountdown();
  if (wasPressed(input, 'mouse') && race.phase === 'finished') startCountdown();

  if (race.phase === 'countdown') {
    if (performance.now() - race.countdownAt >= 2100) beginRace(now);
  } else if (race.phase === 'racing') {
    // The ?shot=play screenshot seeds the car mid-race; an autopilot keeps
    // it on the racing line at speed while the screenshot is taken, so the
    // frame shows the car racing instead of coasting off the track.
    const drive = shot === 'play' ? autopilotDrive() : driveIntent(input, car);
    updateRace(dt, drive);
  }
  draw();
  endFrame(input);
  requestAnimationFrame(frame);
}
frame.last = performance.now();

// Deterministic screenshot states: ?shot=start|play|end seeds the scene
// directly, with no randomness, so the screenshots are repeatable.
const shot = new URLSearchParams(location.search).get('shot');
function seedShot() {
  if (shot === 'play') {
    const p = SHOTS.play;
    race.phase = 'racing';
    race.lap = p.lap;
    race.raceMs = p.timeMs;
    race.lapStartMs = p.bestLapMs; // lap 1 took exactly the best lap
    race.bestLapMs = p.bestLapMs;
    race.progress = (p.lap - 1) * N + Math.floor(p.progress * N);
    race.lastIndex = Math.floor(p.progress * N);
    race.checkpointsHit = new Set(CHECKPOINTS.slice(0, 2));
    const s = SAMPLES[race.lastIndex];
    car.x = s.x;
    car.y = s.y;
    car.angle = s.angle;
    car.speed = p.speedKmh / 0.62;
    car.sample = race.lastIndex;
    updateRivals(rivals, p.timeMs, 0);
  } else if (shot === 'end') {
    const p = SHOTS.end;
    race.phase = 'finished';
    race.lap = GAME.laps + 1;
    race.totalMs = p.totalMs;
    race.bestLapMs = p.bestLapMs;
    race.raceMs = p.totalMs;
    const s = SAMPLES[8];
    car.x = s.x;
    car.y = s.y;
    car.angle = s.angle;
    car.speed = 0;
    updateRivals(rivals, p.totalMs, 0);
  } else {
    race.phase = 'title';
    resetPlayerCar(car);
    updateRivals(rivals, 0, 0);
  }
}
seedShot();

// Read-only handle for play-testing: state can be read, never written.
window.__emberCircuit = {
  get phase() { return race.phase; },
  get lap() { return race.lap; },
  get timeMs() { return race.raceMs; },
  get bestLapMs() { return race.bestLapMs; },
  get totalMs() { return race.totalMs; },
  get car() { return { x: car.x, y: car.y, angle: car.angle, speed: car.speed, offTrack: car.offTrack, sample: car.sample }; },
  get progress() { return race.progress; },
  get checkpointsHit() { return [...race.checkpointsHit]; },
  get wrongWay() { return race.wrongWay; },
  get rivals() { return rivals.map((r) => ({ x: r.x, y: r.y, s: r.s })); },
};

requestAnimationFrame(frame);
