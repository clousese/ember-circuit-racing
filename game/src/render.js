// Ember Circuit — rendering. Everything drawn on one canvas: the grass,
// the asphalt circuit with curbs and a chequered start line, the cars, and
// the HUD (lap, speed, time, best lap) plus the title / countdown /
// pause / finish overlays. All art is drawn shapes — no images, no network.
import { GAME, COLORS, TRACK } from './config.js';
import { SAMPLES, offsetPoint } from './track.js';

// Fixed-seed decoration so every render looks the same.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function trackDistance(x, y) {
  let best = Infinity;
  for (let i = 0; i < SAMPLES.length; i += 8) {
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

const DECOR = (() => {
  const rnd = mulberry32(20261203);
  const bushes = [];
  const trees = [];
  let guard = 0;
  while (bushes.length < 46 && guard < 900) {
    guard += 1;
    const x = 30 + rnd() * (GAME.width - 60);
    const y = 30 + rnd() * (GAME.height - 60);
    if (trackDistance(x, y) > TRACK.halfWidth + 34) bushes.push({ x, y, r: 5 + rnd() * 9 });
  }
  guard = 0;
  while (trees.length < 16 && guard < 600) {
    guard += 1;
    const x = 40 + rnd() * (GAME.width - 80);
    const y = 40 + rnd() * (GAME.height - 80);
    if (trackDistance(x, y) > TRACK.halfWidth + 46) trees.push({ x, y, r: 9 + rnd() * 6 });
  }
  return { bushes, trees };
})();

function pathThrough(ctx, offset) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES.length; i += 1) {
    const s = SAMPLES[i % SAMPLES.length];
    const p = offset === 0 ? s : offsetPoint(s, offset);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

export function drawBackground(ctx) {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  // Mown stripes.
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 6; i += 1) {
    if (i % 2 === 0) ctx.fillRect(0, i * 120, GAME.width, 120);
  }
  for (const b of DECOR.bushes) {
    ctx.fillStyle = 'rgba(12, 60, 26, 0.85)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const t of DECOR.trees) {
    ctx.fillStyle = 'rgba(10, 46, 20, 0.9)';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c6b34';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTrack(ctx) {
  // Outer edge, then asphalt, then the dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK.halfWidth * 2 + 12;
  pathThrough(ctx, 0);
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  pathThrough(ctx, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  pathThrough(ctx, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on both edges near the start straight.
  for (let i = -8; i < 8; i += 1) {
    const idx = ((i % SAMPLES.length) + SAMPLES.length) % SAMPLES.length;
    const s = SAMPLES[idx];
    for (const side of [-1, 1]) {
      const p = offsetPoint(s, side * (TRACK.halfWidth + 4));
      ctx.fillStyle = (i % 2 === 0) ? COLORS.curbA : COLORS.curbB;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(s.angle);
      ctx.fillRect(-4, -5, 8, 10);
      ctx.restore();
    }
  }
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const s = SAMPLES[0];
  const w = TRACK.halfWidth;
  const rows = 2;
  const cols = 8;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.startLine : COLORS.startLineDark;
      ctx.fillRect(-7 + r * 7, -w + (c * 2 * w) / cols, 7, (2 * w) / cols);
    }
  }
  ctx.restore();
}

export function drawCar(ctx, x, y, angle, color, isPlayer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Wheels.
  ctx.fillStyle = '#101010';
  ctx.fillRect(-13, -11, 9, 5);
  ctx.fillRect(5, -11, 9, 5);
  ctx.fillRect(-13, 6, 9, 5);
  ctx.fillRect(5, 6, 9, 5);
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-18, -9, 36, 18, 6);
  ctx.fill();
  // Nose and stripe.
  ctx.fillStyle = isPlayer ? COLORS.playerStripe : 'rgba(255,255,255,0.85)';
  ctx.fillRect(-2, -3, 20, 6);
  // Cockpit.
  ctx.fillStyle = '#18202c';
  ctx.beginPath();
  ctx.roundRect(-6, -6, 11, 12, 4);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = '#101418';
  ctx.fillRect(-19, -11, 4, 22);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(16, -7, 2, 3);
  ctx.fillRect(16, 4, 2, 3);
  ctx.restore();
}

export function formatTime(ms) {
  if (ms == null) return '--:--.--';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export function drawHud(ctx, state) {
  const { lap, laps, speedKmh, timeMs, bestLapMs, offTrack, wrongWay, finalLap } = state;
  // Left: best lap.
  hudPanel(ctx, 14, 12, 250, 64);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BEST LAP', 30, 32);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(formatTime(bestLapMs), 30, 62);
  // Centre: lap.
  hudPanel(ctx, GAME.width / 2 - 105, 12, 210, 64);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAP', GAME.width / 2, 32);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(`${Math.min(lap, laps)} / ${laps}`, GAME.width / 2, 62);
  // Right: speed and time.
  hudPanel(ctx, GAME.width - 264, 12, 250, 64);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SPEED km/h', GAME.width - 30, 32);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(String(speedKmh), GAME.width - 108, 62);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(formatTime(timeMs), GAME.width - 96, 60);
  // Warnings, low on the screen, off the road.
  ctx.textAlign = 'center';
  if (wrongWay) {
    ctx.fillStyle = '#ff5252';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('WRONG WAY — TURN AROUND', GAME.width / 2, GAME.height - 24);
  } else if (offTrack) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOW!', GAME.width / 2, GAME.height - 24);
  } else if (finalLap) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('FINAL LAP', GAME.width / 2, GAME.height - 24);
  }
}

function overlayBox(ctx, w, h) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.78)';
  ctx.beginPath();
  ctx.roundRect(GAME.width / 2 - w / 2, GAME.height / 2 - h / 2, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.ember;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawTitle(ctx) {
  overlayBox(ctx, 640, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ember;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('EMBER CIRCUIT', GAME.width / 2, GAME.height / 2 - 104);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('3 laps. Beat the clock. Beat the field.', GAME.width / 2, GAME.height / 2 - 58);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Up / W — accelerate      Down / S — brake & reverse', GAME.width / 2, GAME.height / 2 - 6);
  ctx.fillText('Left / Right or A / D — steer      Hold mouse to steer too', GAME.width / 2, GAME.height / 2 + 26);
  ctx.fillText('Grass slows you down — stay on the asphalt', GAME.width / 2, GAME.height / 2 + 58);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('Click or press ENTER to race', GAME.width / 2, GAME.height / 2 + 116);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('R restarts any time  •  P pauses', GAME.width / 2, GAME.height / 2 + 152);
}

export function drawCountdown(ctx, count) {
  ctx.textAlign = 'center';
  ctx.fillStyle = count === 'GO!' ? '#7CFC66' : '#ff5252';
  ctx.font = '800 120px system-ui, sans-serif';
  ctx.fillText(count, GAME.width / 2, GAME.height / 2 - 40);
}

export function drawPaused(ctx) {
  overlayBox(ctx, 420, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', GAME.width / 2, GAME.height / 2 - 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Press P to keep racing', GAME.width / 2, GAME.height / 2 + 36);
}

export function drawFinished(ctx, totalMs, bestLapMs) {
  overlayBox(ctx, 620, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 60px system-ui, sans-serif';
  ctx.fillText('FINISH', GAME.width / 2, GAME.height / 2 - 76);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('TOTAL TIME', GAME.width / 2, GAME.height / 2 - 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText(formatTime(totalMs), GAME.width / 2, GAME.height / 2 + 40);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`BEST LAP  ${formatTime(bestLapMs)}`, GAME.width / 2, GAME.height / 2 + 92);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', GAME.width / 2, GAME.height / 2 + 138);
}
