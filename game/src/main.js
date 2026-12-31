// Hammer & House — match flow and input. Aurora (you) against the Ember
// AI over a set of ends: alternate stones, hammer throws last, closest
// stone scores. Mouse aims and sweeps; keyboard does everything too.
import {
  CENTRE_Y, DIFFICULTIES, HOG_X, HOUSE_X, POWER_MAX, POWER_MIN, SHEET,
  SHOT_CALLS, STONES_PER_END, TEAMS, VIEW, clamp,
} from './config.js';
import { anyMoving, createStone, scoreEnd, simulateShot, stepStones, stoneSpeed } from './physics.js';
import { planAiShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { drawScene } from './render.js';
import { applyShotScene } from './shots.js';
import { makeRng, seedFromQuery } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').style.display = 'none';
const audio = new RinkAudio();
const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);

const state = {
  phase: 'title', time: 0, paused: false, frozen: false,
  stones: [], scores: [0, 0], endScores: [], end: 1, totalEnds: 4,
  hammer: 0, stonesLeft: [STONES_PER_END, STONES_PER_END], turnTeam: 1,
  movingStone: null, sweeping: false, brushTrail: [], banner: null,
  hint: '', aimTarget: { x: HOUSE_X, y: CENTRE_Y - 52 }, aimPath: [],
  spin: 1, power: SHOT_CALLS[0].power, shotCall: 'draw',
  difficulty: DIFFICULTIES[1], buttons: [], countingIds: new Set(),
  lastEndResult: { team: -1, points: 0 }, rng: makeRng(seed * 7919 + 13),
  chargeDir: 1, aiTimer: 0, swishTimer: 0, trailTimer: 0, thrownStone: null,
};

function banner(text, seconds = 2.4) {
  state.banner = { text, until: state.time + seconds };
}
function refreshCounting() {
  state.countingIds = new Set(scoreEnd(state.stones).counting.map((s) => s.id));
}
function aimAngle() {
  return Math.atan2(state.aimTarget.y - CENTRE_Y, state.aimTarget.x - 196);
}
function refreshAimPath() {
  if (state.phase !== 'aim' && state.phase !== 'charge') { state.aimPath = []; return; }
  state.aimPath = simulateShot(state.stones, 0, aimAngle(), state.power, state.spin).path;
}

function buildButtons() {
  const buttons = [];
  SHOT_CALLS.forEach((call, i) => {
    buttons.push({
      id: 'call-' + call.id, zone: 'bar', label: `${i + 1} ${call.label}`,
      x: 66 + i * 104, y: 670, w: 96, h: 34, active: state.shotCall === call.id,
    });
  });
  buttons.push({
    id: 'curl', zone: 'bar', label: state.spin > 0 ? '↷ In-turn' : '↶ Out-turn',
    x: 378, y: 670, w: 104, h: 34, active: false,
  });
  buttons.push({ id: 'help', zone: 'bar', label: 'H Help', x: 922, y: 670, w: 84, h: 34 });
  buttons.push({ id: 'sound', zone: 'bar', label: audio.muted ? 'M Muted' : 'M Sound', x: 1014, y: 670, w: 92, h: 34 });
  buttons.push({ id: 'pause', zone: 'bar', label: state.paused ? '▶ Resume' : 'P Pause', x: 1114, y: 670, w: 96, h: 34 });
  if (state.phase === 'title') {
    DIFFICULTIES.forEach((d, i) => buttons.push({
      id: 'diff-' + d.id, zone: 'panel', label: d.label,
      x: 430 + i * 148, y: 372, w: 136, h: 42, active: state.difficulty.id === d.id,
    }));
    [2, 4, 6].forEach((ends, i) => buttons.push({
      id: 'ends-' + ends, zone: 'panel', label: ends + ' ends',
      x: 430 + i * 148, y: 462, w: 136, h: 42, active: state.totalEnds === ends,
    }));
    buttons.push({ id: 'start', zone: 'panel', label: '▶  START MATCH', x: 500, y: 516, w: 280, h: 50, primary: true });
  }
  if (state.phase === 'help') {
    buttons.push({ id: 'close-help', zone: 'panel', label: 'Back to the ice', x: 540, y: 556, w: 200, h: 44, primary: true });
  }
  if (state.phase === 'endScore') {
    const last = state.end >= state.totalEnds;
    buttons.push({
      id: 'next-end', zone: 'panel', label: last ? 'Final result →' : `Start end ${state.end + 1} →`,
      x: 520, y: 462, w: 240, h: 48, primary: true,
    });
  }
  if (state.phase === 'matchEnd') {
    buttons.push({ id: 'rematch', zone: 'panel', label: '↻ Rematch', x: 440, y: 492, w: 190, h: 48, primary: true });
    buttons.push({ id: 'to-title', zone: 'panel', label: 'Title screen', x: 650, y: 492, w: 190, h: 48 });
  }
  state.buttons = buttons;
}

function startMatch() {
  state.scores = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.hammer = state.rng() < 0.5 ? 0 : 1;
  startEnd();
  banner(state.hammer === 0 ? 'You hold the hammer — last stone!' : 'Ember holds the hammer', 2.8);
}
function startEnd() {
  state.stones = [];
  state.brushTrail = [];
  state.stonesLeft = [STONES_PER_END, STONES_PER_END];
  state.turnTeam = 1 - state.hammer;
  state.movingStone = null;
  state.thrownStone = null;
  refreshCounting();
  beginTurn();
}
function beginTurn() {
  refreshCounting();
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) { finishEnd(); return; }
  if (state.turnTeam === 0) {
    state.phase = 'aim';
    const call = SHOT_CALLS.find((c) => c.id === state.shotCall) || SHOT_CALLS[0];
    state.power = call.power;
    state.aimTarget = { x: HOUSE_X - 8, y: CENTRE_Y - state.spin * 52 };
    state.hint = `${call.label}: ${call.hint}. Aim, hold to charge, release to deliver.`;
  } else {
    state.phase = 'aiThink';
    state.aiTimer = 1.0;
    state.hint = 'Ember skip is reading the house…';
  }
  refreshAimPath();
  buildButtons();
}

function throwStone(team, angle, power, spin) {
  const stone = createStone(team, 196, CENTRE_Y, Math.cos(angle) * power, Math.sin(angle) * power, spin);
  state.stones.push(stone);
  state.stonesLeft[team] -= 1;
  state.movingStone = stone;
  state.thrownStone = stone;
  state.phase = 'sliding';
  state.sweeping = false;
  audio.release();
  audio.startSlide();
  state.hint = team === 0
    ? 'Hold mouse / SPACE / S to sweep — farther and straighter!'
    : 'Ember stone away — watch the curl…';
  buildButtons();
}

function finishThrow() {
  audio.stopSlide();
  const thrown = state.thrownStone;
  state.movingStone = null;
  state.sweeping = false;
  if (thrown && !thrown.removed && thrown.x < HOG_X && !thrown.touched) {
    thrown.removed = true;
    banner('Hogged! Short of the hog line — stone removed', 2.6);
  }
  state.thrownStone = null;
  refreshCounting();
  const standing = scoreEnd(state.stones);
  if (standing.team >= 0) {
    state.hint = `${TEAMS[standing.team].name} lying ${standing.points}.`;
  }
  state.turnTeam = 1 - state.turnTeam;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    state.scores[result.team] += result.points;
    state.hammer = 1 - result.team;
  }
  state.endScores[state.end - 1] = row;
  refreshCounting();
  state.phase = 'endScore';
  state.hint = '';
  audio.fanfare(result.team === 0);
  buildButtons();
}
function nextEnd() {
  if (state.end >= state.totalEnds) {
    state.phase = 'matchEnd';
    audio.fanfare(state.scores[0] > state.scores[1]);
  } else {
    state.end += 1;
    startEnd();
    banner(`End ${state.end} — ${TEAMS[state.hammer].name} has the hammer`, 2.6);
    return;
  }
  buildButtons();
}

// ---- per-frame update -------------------------------------------------
function update(dt) {
  state.time += dt;
  for (const mark of state.brushTrail) mark.life -= dt;
  state.brushTrail = state.brushTrail.filter((m) => m.life > 0);
  if (state.frozen || state.paused) return;
  if (state.phase === 'charge') {
    state.power += state.chargeDir * dt * 210;
    if (state.power >= POWER_MAX) { state.power = POWER_MAX; state.chargeDir = -1; }
    if (state.power <= POWER_MIN) { state.power = POWER_MIN; state.chargeDir = 1; }
    refreshAimPath();
  }
  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const plan = planAiShot(state, state.rng);
      banner(plan.callLabel, 1.8);
      throwStone(1, plan.angle, plan.power, plan.spin);
    }
    return;
  }
  if (state.phase !== 'sliding') return;
  const moving = state.movingStone;
  // The Ember sweepers work when their stone looks light.
  if (moving && moving.team === 1) {
    const speed = stoneSpeed(moving);
    state.sweeping = speed > 40 && speed < 205 && moving.x < HOUSE_X - 40;
  }
  const sweepId = state.sweeping && moving ? moving.id : -1;
  const events = [];
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  for (let i = 0; i < steps; i++) stepStones(state.stones, dt / steps, sweepId, events);
  for (const event of events) {
    if (event.type === 'clack') audio.clack(event.force);
    if (event.type === 'out') banner('Stone out of play!', 1.6);
  }
  if (moving && !moving.removed) {
    audio.slideLevel(stoneSpeed(moving));
    state.trailTimer -= dt;
    if (state.trailTimer <= 0 && stoneSpeed(moving) > 30) {
      state.trailTimer = 0.055;
      moving.trail.push({ x: moving.x, y: moving.y });
      if (moving.trail.length > 42) moving.trail.shift();
    }
    if (state.sweeping && stoneSpeed(moving) > 35) {
      const speed = stoneSpeed(moving);
      const ux = moving.vx / speed, uy = moving.vy / speed;
      state.brushTrail.push({
        x: moving.x + ux * 58, y: moving.y + uy * 58,
        angle: Math.atan2(uy, ux), life: 2.4,
      });
      if (state.brushTrail.length > 90) state.brushTrail.shift();
      state.swishTimer -= dt;
      if (state.swishTimer <= 0) { state.swishTimer = 0.34; audio.swish(); }
    }
  }
  if (!anyMoving(state.stones)) finishThrow();
}

// ---- input ------------------------------------------------------------
const keys = new Set();
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}
function buttonAt(point) {
  return [...state.buttons].reverse().find((b) =>
    point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
}
function pressButton(button) {
  audio.ensure(); audio.click();
  const id = button.id;
  if (id.startsWith('call-')) setShotCall(id.slice(5));
  else if (id === 'curl') { state.spin *= -1; state.aimTarget.y = CENTRE_Y - state.spin * 52; refreshAimPath(); }
  else if (id === 'help') { state.phaseBeforeHelp = state.phase; state.phase = 'help'; }
  else if (id === 'close-help') state.phase = state.phaseBeforeHelp || 'title';
  else if (id === 'sound') audio.toggleMute();
  else if (id === 'pause') state.paused = !state.paused;
  else if (id.startsWith('diff-')) state.difficulty = DIFFICULTIES.find((d) => d.id === id.slice(5));
  else if (id.startsWith('ends-')) state.totalEnds = Number(id.slice(5));
  else if (id === 'start' || id === 'rematch') startMatch();
  else if (id === 'next-end') nextEnd();
  else if (id === 'to-title') { state.phase = 'title'; state.stones = []; }
  buildButtons();
}
function setShotCall(id) {
  const call = SHOT_CALLS.find((c) => c.id === id);
  if (!call) return;
  state.shotCall = id;
  state.power = call.power;
  if (state.phase === 'aim') state.hint = `${call.label}: ${call.hint}. Aim, hold to charge, release to deliver.`;
  refreshAimPath();
  buildButtons();
}
function beginCharge() {
  if (state.phase !== 'aim' || state.paused) return;
  state.phase = 'charge';
  state.chargeDir = 1;
  audio.ensure();
}
function releaseThrow() {
  if (state.phase !== 'charge') return;
  throwStone(0, aimAngle(), state.power, state.spin);
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  if ((state.phase === 'aim' || state.phase === 'charge') && !state.paused) {
    state.aimTarget = {
      x: clamp(point.x, SHEET.left + 160, SHEET.right - 30),
      y: clamp(point.y, SHEET.top + 24, SHEET.bottom - 24),
    };
    refreshAimPath();
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const point = canvasPoint(event);
  const button = buttonAt(point);
  if (button) { pressButton(button); return; }
  audio.ensure();
  if (state.phase === 'aim') beginCharge();
  else if (state.phase === 'sliding' && state.movingStone && state.movingStone.team === 0) {
    state.sweeping = true;
  }
});
window.addEventListener('pointerup', () => {
  if (state.phase === 'charge') releaseThrow();
  else if (state.movingStone && state.movingStone.team === 0 && !keys.has('Space') && !keys.has('KeyS')) {
    state.sweeping = false;
  }
});
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Space') event.preventDefault();
  audio.ensure();
  const code = event.code;
  if (code === 'Digit1') setShotCall('draw');
  else if (code === 'Digit2') setShotCall('guard');
  else if (code === 'Digit3') setShotCall('takeout');
  else if (code === 'KeyQ') { state.spin = -1; refreshAimPath(); buildButtons(); }
  else if (code === 'KeyE') { state.spin = 1; refreshAimPath(); buildButtons(); }
  else if (code === 'ArrowLeft' || code === 'KeyA') { state.aimTarget.y -= 5; refreshAimPath(); }
  else if (code === 'ArrowRight' || code === 'KeyD') { state.aimTarget.y += 5; refreshAimPath(); }
  else if (code === 'ArrowUp' || code === 'KeyW') { state.power = clamp(state.power + 5, POWER_MIN, POWER_MAX); refreshAimPath(); }
  else if (code === 'ArrowDown') { state.power = clamp(state.power - 5, POWER_MIN, POWER_MAX); refreshAimPath(); }
  else if (code === 'Space' || code === 'Enter') {
    if (state.phase === 'title') { startMatch(); buildButtons(); }
    else if (state.phase === 'endScore') nextEnd();
    else if (state.phase === 'matchEnd') { startMatch(); buildButtons(); }
    else if (state.phase === 'aim') beginCharge();
    else if (state.phase === 'sliding' && state.movingStone && state.movingStone.team === 0) state.sweeping = true;
  } else if (code === 'KeyS' && state.phase === 'sliding' && state.movingStone && state.movingStone.team === 0) {
    state.sweeping = true;
  } else if (code === 'KeyP') { state.paused = !state.paused; buildButtons(); }
  else if (code === 'KeyM') { audio.toggleMute(); buildButtons(); }
  else if (code === 'KeyH') {
    if (state.phase === 'help') state.phase = state.phaseBeforeHelp || 'title';
    else { state.phaseBeforeHelp = state.phase; state.phase = 'help'; }
    buildButtons();
  } else if (code === 'KeyR' && state.phase !== 'title') { startMatch(); buildButtons(); }
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
  if (event.code === 'Space' && state.phase === 'charge') releaseThrow();
  if ((event.code === 'Space' || event.code === 'KeyS') &&
      state.movingStone && state.movingStone.team === 0 &&
      !keys.has('Space') && !keys.has('KeyS')) {
    state.sweeping = false;
  }
});

// ---- boot -------------------------------------------------------------
const shot = params.get('shot');
if (shot) {
  applyShotScene(state, shot);
  refreshAimPath();
} else {
  state.hint = 'Choose difficulty and ends, then start the match.';
}
buildButtons();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
