// EMBER CIRCUIT rendering: desert-dusk canvas art, the car, the HUD and the
// title / countdown / results screens. All art is drawn in code — no images.
import { CAR, COLORS, TRACK, VIEW } from './config.js';
import { CENTRELINE, LAP_LENGTH, SAMPLE_COUNT, gateOf, nearestSample } from './track.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Seeded desert dressing: speckles, rocks, cacti, tufts, mesas. */
function buildDecor() {
  const rng = mulberry32(20261203);
  const speckles = [];
  const rocks = [];
  const cacti = [];
  const tufts = [];
  for (let i = 0; i < 900; i += 1) {
    speckles.push([rng() * TRACK.worldWidth, rng() * TRACK.worldHeight, 1 + rng() * 2.2, rng()]);
  }
  function clearOfTrack(x, y, margin) {
    const { distance } = nearestSample(x, y);
    return distance > TRACK.width / 2 + margin;
  }
  for (let i = 0; i < 260 && rocks.length < 46; i += 1) {
    const x = 80 + rng() * (TRACK.worldWidth - 160);
    const y = 80 + rng() * (TRACK.worldHeight - 160);
    if (clearOfTrack(x, y, 90)) rocks.push([x, y, 8 + rng() * 22, rng()]);
  }
  for (let i = 0; i < 260 && cacti.length < 34; i += 1) {
    const x = 80 + rng() * (TRACK.worldWidth - 160);
    const y = 80 + rng() * (TRACK.worldHeight - 160);
    if (clearOfTrack(x, y, 110)) cacti.push([x, y, 0.7 + rng() * 0.7, rng()]);
  }
  for (let i = 0; i < 400 && tufts.length < 90; i += 1) {
    const x = 60 + rng() * (TRACK.worldWidth - 120);
    const y = 60 + rng() * (TRACK.worldHeight - 120);
    if (clearOfTrack(x, y, 60)) tufts.push([x, y, 0.6 + rng() * 0.9, rng()]);
  }
  return { speckles, rocks, cacti, tufts };
}

const DECOR = buildDecor();

function drawBackground(ctx) {
  // Dusk gradient sky-sand.
  const g = ctx.createLinearGradient(0, 0, TRACK.worldWidth, TRACK.worldHeight);
  g.addColorStop(0, COLORS.sandLight);
  g.addColorStop(0.5, COLORS.sand);
  g.addColorStop(1, COLORS.sandDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TRACK.worldWidth, TRACK.worldHeight);
  // Distant mesas on the horizon edges.
  ctx.fillStyle = '#a5663a';
  for (const [x, y, w, h] of [[-40, 90, 700, 150], [2900, 60, 760, 170], [300, 2260, 900, 190], [2500, 2280, 800, 170]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.15, y + h * 0.35);
    ctx.lineTo(x + w * 0.4, y);
    ctx.lineTo(x + w * 0.62, y + h * 0.3);
    ctx.lineTo(x + w * 0.85, y + h * 0.1);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  }
  // Sun glow, low in the west.
  const sun = ctx.createRadialGradient(330, 330, 10, 330, 330, 420);
  sun.addColorStop(0, 'rgba(255, 196, 110, 0.9)');
  sun.addColorStop(0.4, 'rgba(255, 140, 60, 0.35)');
  sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 900, 900);
  // Sand speckles.
  for (const [x, y, r, v] of DECOR.speckles) {
    ctx.fillStyle = v > 0.5 ? 'rgba(90, 50, 20, 0.16)' : 'rgba(255, 220, 160, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, r] of DECOR.rocks) {
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 170, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, s] of DECOR.cacti) {
    ctx.strokeStyle = COLORS.cactus;
    ctx.lineWidth = 7 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 46 * s);
    ctx.moveTo(x, y - 18 * s);
    ctx.lineTo(x - 16 * s, y - 18 * s);
    ctx.lineTo(x - 16 * s, y - 32 * s);
    ctx.moveTo(x, y - 26 * s);
    ctx.lineTo(x + 15 * s, y - 26 * s);
    ctx.lineTo(x + 15 * s, y - 40 * s);
    ctx.stroke();
  }
  for (const [x, y, s] of DECOR.tufts) {
    ctx.strokeStyle = COLORS.grassTuft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6 * s, y - 12 * s);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14 * s);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 * s, y - 11 * s);
    ctx.stroke();
  }
}

function pathCentreline(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTRELINE.samples[0][0], CENTRELINE.samples[0][1]);
  for (let i = 1; i < SAMPLE_COUNT; i += 1) ctx.lineTo(CENTRELINE.samples[i][0], CENTRELINE.samples[i][1]);
  ctx.closePath();
}

function drawTrack(ctx) {
  // Outer sand shoulder, then asphalt, then centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  pathCentreline(ctx);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK.width + 26;
  ctx.stroke();
  pathCentreline(ctx);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.width;
  ctx.stroke();
  // Red/white curbs on the outer edge.
  const curbCount = 90;
  for (let i = 0; i < curbCount; i += 1) {
    const idx = Math.floor((i / curbCount) * SAMPLE_COUNT);
    const next = CENTRELINE.samples[(idx + 6) % SAMPLE_COUNT];
    const p = CENTRELINE.samples[idx];
    const h = CENTRELINE.headings[idx];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    ctx.strokeStyle = i % 2 === 0 ? COLORS.curbRed : COLORS.curbWhite;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(p[0] + nx * (TRACK.width / 2 + 8), p[1] + ny * (TRACK.width / 2 + 8));
    ctx.lineTo(next[0] + nx * (TRACK.width / 2 + 8), next[1] + ny * (TRACK.width / 2 + 8));
    ctx.stroke();
  }
  // Centre dashed line.
  ctx.setLineDash([34, 44]);
  pathCentreline(ctx);
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.5)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.setLineDash([]);
  // Checkpoint gate posts: small ember flags around the loop.
  for (let g = 0; g < TRACK.checkpointCount; g += 1) {
    const idx = Math.floor((g / TRACK.checkpointCount) * SAMPLE_COUNT);
    const p = CENTRELINE.samples[idx];
    const h = CENTRELINE.headings[idx];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    for (const side of [-1, 1]) {
      const x = p[0] + nx * (TRACK.width / 2 - 6) * side;
      const y = p[1] + ny * (TRACK.width / 2 - 6) * side;
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.flame;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawFinishLine(ctx);
}

function drawFinishLine(ctx) {
  const p = CENTRELINE.samples[0];
  const h = CENTRELINE.headings[0];
  const nx = Math.cos(h + Math.PI / 2);
  const ny = Math.sin(h + Math.PI / 2);
  const half = TRACK.width / 2;
  const cols = 8;
  const rows = 2;
  const cellW = (half * 2) / cols;
  const cellH = 16;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const along = (c % 2 === r % 2) ? '#111111' : '#f5f0e0';
      ctx.fillStyle = along;
      const cx = p[0] + nx * (-half + c * cellW) - Math.cos(h) * (r * cellH - 8);
      const cy = p[1] + ny * (-half + c * cellW) - Math.sin(h) * (r * cellH - 8);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h + Math.PI / 2);
      ctx.fillRect(-cellW / 2, -cellH / 2, cellW, cellH);
      ctx.restore();
    }
  }
  // "START / FINISH" painted on the asphalt just past the line.
  ctx.save();
  ctx.translate(p[0] + Math.cos(h) * 46, p[1] + Math.sin(h) * 46);
  ctx.rotate(h);
  ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', 0, 9);
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  roundRect(ctx, -CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 10);
  ctx.fill();
  // Wheels (front pair steers).
  ctx.fillStyle = '#141414';
  const steerAngle = car.steer * 0.42;
  for (const [wx, wy, steer] of [
    [16, -CAR.width / 2 - 2, steerAngle],
    [16, CAR.width / 2 - 2, steerAngle],
    [-16, -CAR.width / 2 - 2, 0],
    [-16, CAR.width / 2 - 2, 0],
  ]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(steer);
    ctx.fillRect(-9, -4, 18, 8);
    ctx.restore();
  }
  // Body: ember-red with a flame stripe.
  const body = ctx.createLinearGradient(0, -CAR.width / 2, 0, CAR.width / 2);
  body.addColorStop(0, '#f2553a');
  body.addColorStop(0.5, COLORS.carBody);
  body.addColorStop(1, COLORS.carDark);
  ctx.fillStyle = body;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.carStripe;
  ctx.fillRect(-6, -4, 22, 8);
  // Cabin + windshield.
  ctx.fillStyle = '#20242e';
  roundRect(ctx, -8, -9, 18, 18, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 220, 255, 0.55)';
  ctx.fillRect(6, -8, 4, 16);
  // Headlights.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 4, 3, 6);
  ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 10, 3, 6);
  // Boost flame when boosting.
  if (car.boostTime > 0) {
    const flick = 14 + Math.random() * 12;
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(-CAR.length / 2, -8);
    ctx.lineTo(-CAR.length / 2 - flick, 0);
    ctx.lineTo(-CAR.length / 2, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Drift sparks.
  for (const s of car.sparks) {
    ctx.fillStyle = `rgba(255, ${140 + Math.floor(s.life * 120)}, 40, ${s.life * 2})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbers(ctx, time) {
  // Slow ember motes drifting over the whole circuit, for atmosphere.
  for (let i = 0; i < 46; i += 1) {
    const seed = i * 137.5;
    const x = (seed * 7.3 + time * 12) % TRACK.worldWidth;
    const y = (seed * 3.1 + Math.sin(time * 0.7 + i) * 30 + 2400) % TRACK.worldHeight;
    const a = 0.25 + 0.2 * Math.sin(time * 2 + i * 2.4);
    ctx.fillStyle = `rgba(255, 122, 42, ${Math.max(0, a)})`;
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMinimap(ctx, state, x, y, w, h) {
  const scale = Math.min(w / TRACK.worldWidth, h / TRACK.worldHeight);
  const ox = x + (w - TRACK.worldWidth * scale) / 2;
  const oy = y + (h - TRACK.worldHeight * scale) / 2;
  ctx.save();
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(CENTRELINE.samples[0][0], CENTRELINE.samples[0][1]);
  for (let i = 1; i < SAMPLE_COUNT; i += 1) ctx.lineTo(CENTRELINE.samples[i][0], CENTRELINE.samples[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#8a8f9a';
  ctx.lineWidth = 90;
  ctx.stroke();
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 10;
  ctx.stroke();
  // Finish marker.
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath();
  ctx.arc(CENTRELINE.samples[0][0], CENTRELINE.samples[0][1], 46, 0, Math.PI * 2);
  ctx.fill();
  // Car dot.
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath();
  ctx.arc(state.car.x, state.car.y, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawHUD(ctx, state, vw, vh) {
  const car = state.car;
  const speedKmh = Math.round(Math.hypot(car.vx, car.vy) * CAR.kmhFactor);
  ctx.textBaseline = 'alphabetic';
  // Lap panel, top-left.
  panel(ctx, 16, 14, 236, 86);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 30, 36);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${Math.min(state.lap, 3)} / 3`, 30, 72);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(state.lap > 3 ? 'FINISHED' : `CHECKPOINT ${state.nextGate + 1}/8`, 126, 36);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(state.lap > 3 ? '—' : `GATE ${gateOf(nearestSample(car.x, car.y).index) + 1}/8`, 126, 62);
  // Times panel, top-centre.
  const tw = 300;
  panel(ctx, vw / 2 - tw / 2, 14, tw, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LAP TIME', vw / 2 - 70, 36);
  ctx.fillText('TOTAL', vw / 2 + 70, 36);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 22px system-ui, monospace';
  ctx.fillText(formatTime(state.lapTime), vw / 2 - 70, 68);
  ctx.fillText(formatTime(state.totalTime), vw / 2 + 70, 68);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`BEST ${formatTime(state.bestLap)}`, vw / 2, 92);
  // Speedometer, bottom-right.
  panel(ctx, vw - 216, vh - 108, 200, 94);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(speedKmh), vw - 66, vh - 48);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('km/h', vw - 28, vh - 48);
  // Boost meter, bottom-centre.
  const bw = 260;
  const bx = vw / 2 - bw / 2;
  const by = vh - 46;
  panel(ctx, bx - 12, by - 26, bw + 24, 40);
  ctx.fillStyle = '#3a2a1c';
  roundRect(ctx, bx, by - 14, bw, 14, 7);
  ctx.fill();
  const fill = car.boostTime > 0 ? 1 : car.boost / 100;
  const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  bg.addColorStop(0, '#ff7a2a');
  bg.addColorStop(1, '#ffd23e');
  ctx.fillStyle = bg;
  if (fill > 0.01) {
    roundRect(ctx, bx, by - 14, Math.max(14, bw * fill), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(car.boostTime > 0 ? 'BOOST!' : car.drifting ? 'DRIFTING — RELEASE SHIFT FOR BOOST' : 'BOOST — HOLD SHIFT IN A CORNER', vw / 2, by + 8);
  // Minimap, bottom-left.
  drawMinimap(ctx, state, 24, vh - VIEW.minimapHeight - 24, VIEW.minimapWidth, VIEW.minimapHeight);
  // Off-track hint.
  if (car.offTrack && state.screen === 'play') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SAND SLOWS YOU DOWN', vw / 2, vh - 66);
  }
  // Wrong way.
  if (state.wrongWay) {
    ctx.fillStyle = '#ff5040';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ WRONG WAY ⚠', vw / 2, 150);
  }
  // Final lap banner.
  if (state.lap === 3 && state.screen === 'play' && !state.wrongWay) {
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL LAP', vw / 2, 150);
  }
  // Countdown.
  if (state.screen === 'countdown') {
    ctx.fillStyle = 'rgba(10, 6, 4, 0.45)';
    ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.countdownText, vw / 2, vh / 2 + 40);
  }
}

function drawTitle(ctx, state, vw, vh) {
  ctx.fillStyle = 'rgba(12, 6, 4, 0.55)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER CIRCUIT', vw / 2, vh / 2 - 130);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('余 烬 环 道', vw / 2, vh / 2 - 78);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f2d8ae';
  ctx.fillText('A 3-lap sunset sprint around a desert ring — drift the hairpin, bank the boost, beat the clock.', vw / 2, vh / 2 - 34);
  const lines = [
    'WASD / ARROW KEYS — drive   •   SHIFT — drift (builds boost, release to fire it)',
    'SPACE / CLICK — brake   •   R — restart   •   P — pause   •   M — mute',
    'Pass all 8 ember gates in order each lap. Cutting across the sand will not count.',
  ];
  ctx.font = '18px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, vw / 2, vh / 2 + 18 + i * 30));
  if (state.bestTotal !== null) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`BEST RACE  ${formatTime(state.bestTotal)}`, vw / 2, vh / 2 + 122);
  }
  // Start button.
  const bw = 460;
  const bh = 62;
  const bx = vw / 2 - bw / 2;
  const by = vh / 2 + 138;
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 3);
  ctx.fillStyle = `rgba(255, 122, 42, ${pulse})`;
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#1a0f0a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('START ENGINE — ENTER / CLICK', vw / 2, by + 40);
  state.startButton = { x: bx, y: by, w: bw, h: bh };
}

function drawResults(ctx, state, vw, vh) {
  ctx.fillStyle = 'rgba(12, 6, 4, 0.6)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FINISH!', vw / 2, vh / 2 - 150);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 30px system-ui, sans-serif';
  const total = formatTime(state.totalTime);
  ctx.fillText(`TOTAL  ${total}${state.newBest ? '   ★ NEW BEST!' : ''}`, vw / 2, vh / 2 - 96);
  ctx.font = '22px system-ui, monospace';
  state.lapTimes.forEach((t, i) => {
    ctx.fillText(`LAP ${i + 1}   ${formatTime(t)}${t === state.bestLap ? '   ★ best' : ''}`, vw / 2, vh / 2 - 52 + i * 34);
  });
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#f2d8ae';
  ctx.fillText('Press R or click to race again', vw / 2, vh / 2 + 72);
  state.restartButton = { x: vw / 2 - 160, y: vh / 2 + 92, w: 320, h: 54 };
  ctx.fillStyle = 'rgba(255, 122, 42, 0.9)';
  roundRect(ctx, state.restartButton.x, state.restartButton.y, 320, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#1a0f0a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN', vw / 2, vh / 2 + 127);
}

function drawPaused(ctx, vw, vh) {
  ctx.fillStyle = 'rgba(12, 6, 4, 0.55)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', vw / 2, vh / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('P / Esc to resume — R to restart', vw / 2, vh / 2 + 44);
}

/** Main entry: draw one frame. `camera` is {x, y, zoom} in world space. */
export function render(ctx, state, camera, vw, vh) {
  ctx.save();
  ctx.clearRect(0, 0, vw, vh);
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawBackground(ctx);
  drawTrack(ctx);
  drawCar(ctx, state.car);
  drawEmbers(ctx, state.time);
  ctx.restore();
  if (state.screen === 'title') drawTitle(ctx, state, vw, vh);
  else if (state.screen === 'results') drawResults(ctx, state, vw, vh);
  else {
    drawHUD(ctx, state, vw, vh);
    if (state.screen === 'paused') drawPaused(ctx, vw, vh);
  }
}

export { formatTime, LAP_LENGTH };

/** Keep a camera inside the world so no dark outside-the-world band shows. */
export function clampCamera(cam, vw, vh) {
  const halfW = vw / 2 / cam.zoom;
  const halfH = vh / 2 / cam.zoom;
  const minX = Math.min(halfW, TRACK.worldWidth / 2);
  const maxX = Math.max(TRACK.worldWidth - halfW, TRACK.worldWidth / 2);
  const minY = Math.min(halfH, TRACK.worldHeight / 2);
  const maxY = Math.max(TRACK.worldHeight - halfH, TRACK.worldHeight / 2);
  cam.x = Math.min(Math.max(cam.x, minX), maxX);
  cam.y = Math.min(Math.max(cam.y, minY), maxY);
  return cam;
}
