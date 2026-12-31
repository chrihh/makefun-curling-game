// All drawing for Hammer & House: the arena, pebbled ice, the house,
// granite stones, sweeping pair with their brush trail, aim preview,
// scoreboard HUD and the title / help / end-of-end panels.
import {
  BACK_X, CENTRE_Y, HACK_X, HOG_X, HOUSE_RADII, HOUSE_X, POWER_MAX, POWER_MIN,
  SHEET, STONE_R, TEAMS, VIEW, clamp,
} from './config.js';
import { distanceToButton, scoreEnd } from './physics.js';
import { makeRng } from './random.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';
const pebbles = (() => {
  const rng = makeRng(20261228);
  return Array.from({ length: 900 }, () => ({
    x: SHEET.left + rng() * (SHEET.right - SHEET.left),
    y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
    r: 0.8 + rng() * 1.9, a: 0.05 + rng() * 0.12,
  }));
})();
const crowd = (() => {
  const rng = makeRng(991);
  return Array.from({ length: 260 }, () => ({
    x: rng() * VIEW.width, y: rng() * 86, r: 2 + rng() * 3,
    c: ['#ffd9a0', '#a0c8ff', '#ffb3c2', '#b8f2c9', '#e6ddff'][Math.floor(rng() * 5)],
  }));
})();

export function drawScene(ctx, state) {
  drawArena(ctx, state);
  drawIce(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'charge') drawAim(ctx, state);
  for (const stone of state.stones) if (!stone.removed) drawStoneTrail(ctx, stone);
  const sorted = [...state.stones].filter((s) => !s.removed).sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, state);
  if (state.movingStone && !state.movingStone.removed) drawSweepers(ctx, state);
  drawHud(ctx, state);
  drawControlBar(ctx, state);
  if (state.banner && state.time < state.banner.until) drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'help') drawHelp(ctx, state);
  if (state.phase === 'endScore') drawEndPanel(ctx, state);
  if (state.phase === 'matchEnd') drawMatchPanel(ctx, state);
  if (state.paused && state.phase !== 'title') drawPaused(ctx);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, colour, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawArena(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1e3a'); sky.addColorStop(0.55, '#123a63'); sky.addColorStop(1, '#0a2748');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the rink — the club's namesake.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + band * 22 + Math.sin(x / 190 + state.time * 0.35 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,190,0.20)', 'rgba(80,200,255,0.16)', 'rgba(190,120,255,0.13)'][band];
    ctx.lineWidth = 15 - band * 3; ctx.stroke();
  }
  for (const dot of crowd) {
    ctx.globalAlpha = 0.5; ctx.fillStyle = dot.c;
    ctx.beginPath(); ctx.arc(dot.x, 96 + dot.y * 0.32, dot.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Advertising boards around the sheet, all fictional local sponsors.
  const boards = ['AURORA ICE CLUB', 'PEBBLE & SONS', 'HACK TO HOUSE', 'NORTHLIGHT TEA', 'GRANITE GOODS', 'SWEEP CLEAN CO.'];
  boards.forEach((label, i) => {
    const x = 70 + i * 192;
    ctx.fillStyle = i % 2 ? '#f4f8ff' : '#173f6e';
    roundRect(ctx, x, 112, 182, 28, 5); ctx.fill();
    text(ctx, label, x + 91, 127, 15, i % 2 ? '#173f6e' : '#d9ecff', 'center', 800);
  });
}

function drawIce(ctx, state) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#eaf6ff'); ice.addColorStop(0.5, '#d7ecfb'); ice.addColorStop(1, '#c3e2f6');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.clip();
  for (const p of pebbles) {
    ctx.globalAlpha = p.a; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Lane sheen stripes.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(120,180,230,0.07)';
    ctx.fillRect(SHEET.left, SHEET.top + i * 72, SHEET.right - SHEET.left, 36);
  }
  // The house: blue, white, red rings and the button.
  const ringColours = ['#1d6fd1', '#ffffff', '#e23b3b', '#ffffff'];
  HOUSE_RADII.forEach((radius, i) => {
    ctx.beginPath(); ctx.arc(HOUSE_X, CENTRE_Y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,110,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(HOUSE_X, CENTRE_Y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#173f6e'; ctx.fill();
  // Lines: centre, tee, hog, back, hack.
  ctx.strokeStyle = 'rgba(23,63,110,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.left + 12, CENTRE_Y); ctx.lineTo(SHEET.right - 12, CENTRE_Y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(HOUSE_X, SHEET.top + 14); ctx.lineTo(HOUSE_X, SHEET.bottom - 14); ctx.stroke();
  ctx.strokeStyle = '#e23b3b'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(HOG_X, SHEET.top + 10); ctx.lineTo(HOG_X, SHEET.bottom - 10); ctx.stroke();
  text(ctx, 'HOG LINE', HOG_X, SHEET.top + 26, 15, '#b02a2a', 'center', 800);
  ctx.strokeStyle = 'rgba(23,63,110,0.7)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(BACK_X, SHEET.top + 10); ctx.lineTo(BACK_X, SHEET.bottom - 10); ctx.stroke();
  text(ctx, 'BACK LINE', BACK_X, SHEET.bottom - 24, 14, '#173f6e', 'center', 800);
  ctx.fillStyle = '#33475e';
  roundRect(ctx, HACK_X - 26, CENTRE_Y - 34, 14, 68, 4); ctx.fill();
  text(ctx, 'HACK', HACK_X - 19, CENTRE_Y + 58, 14, '#33475e', 'center', 800);
  text(ctx, 'HOUSE', HOUSE_X, CENTRE_Y - HOUSE_RADII[0] - 18, 16, '#173f6e', 'center', 800);
  // The far house at the hack end, faded under the ice like a real sheet.
  ctx.globalAlpha = 0.34;
  HOUSE_RADII.forEach((radius, i) => {
    ctx.beginPath(); ctx.arc(196, CENTRE_Y, radius * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i]; ctx.fill();
  });
  ctx.globalAlpha = 1;
  text(ctx, 'AURORA ICE CLUB', 368, CENTRE_Y + 118, 21, 'rgba(23,63,110,0.30)', 'center', 900);
  // Free-guard-zone shading in front of the house.
  ctx.fillStyle = 'rgba(255,196,64,0.10)';
  ctx.fillRect(HOG_X + 6, CENTRE_Y - HOUSE_RADII[0], HOUSE_X - HOUSE_RADII[0] - HOG_X - 6, HOUSE_RADII[0] * 2);
  ctx.strokeStyle = 'rgba(190,140,20,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
  ctx.strokeRect(HOG_X + 6, CENTRE_Y - HOUSE_RADII[0], HOUSE_X - HOUSE_RADII[0] - HOG_X - 6, HOUSE_RADII[0] * 2);
  ctx.setLineDash([]);
  text(ctx, 'FREE GUARD ZONE', (HOG_X + HOUSE_X - HOUSE_RADII[0]) / 2, CENTRE_Y + HOUSE_RADII[0] + 20, 14, 'rgba(150,105,10,0.85)', 'center', 800);
  ctx.restore();
  ctx.strokeStyle = '#8fc3e8'; ctx.lineWidth = 3;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.stroke();
}

function drawStoneTrail(ctx, stone) {
  if (!stone.trail || stone.trail.length < 2) return;
  ctx.beginPath();
  stone.trail.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.strokeStyle = TEAMS[stone.team].colour + '55';
  ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.stroke();
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(20,50,90,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, STONE_R + 2, STONE_R * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  granite.addColorStop(0, '#f2f4f7'); granite.addColorStop(0.65, '#aeb8c4'); granite.addColorStop(1, '#6e7a89');
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = '#4c5866'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(70,84,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle, rotated by the stone's turn.
  ctx.beginPath(); ctx.arc(0, 0, STONE_R * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = team.colour; ctx.lineWidth = 4; ctx.stroke();
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = team.dark; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(9, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (state && state.countingIds && state.countingIds.has(stone.id)) {
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R + 6 + Math.sin(state.time * 5) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffc440'; ctx.lineWidth = 3.5; ctx.stroke();
  }
}

function drawBrushTrail(ctx, state) {
  for (const mark of state.brushTrail) {
    const alpha = clamp(mark.life / 2.4, 0, 1) * 0.85;
    ctx.save();
    ctx.translate(mark.x, mark.y); ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(120,205,245,${alpha * 0.55})`;
    roundRect(ctx, -30, -11, 60, 22, 11); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    roundRect(ctx, -26, -7, 52, 14, 7); ctx.fill();
    ctx.strokeStyle = `rgba(40,130,200,${alpha})`; ctx.lineWidth = 2.4;
    for (let i = -20; i <= 20; i += 8) {
      ctx.beginPath(); ctx.moveTo(i, -6); ctx.lineTo(i + 5, 6); ctx.stroke();
    }
    ctx.restore();
  }
}

// Two sweepers skating ahead of the stone, brooms working the ice.
// When the player sweeps, the brooms swing wide and leave a bright
// polished trail — the visual signature of a swept stone.
function drawSweepers(ctx, state) {
  const stone = state.movingStone;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1, uy = speed > 1 ? stone.vy / speed : 0;
  const sweeping = state.sweeping;
  [-1, 1].forEach((side, index) => {
    const ahead = 46 + index * 16;
    const bx = stone.x + ux * ahead - uy * side * 30;
    const by = stone.y + uy * ahead + ux * side * 30;
    const swing = sweeping ? Math.sin(state.time * 17 + index * 2.4) * 0.55 : Math.sin(state.time * 3 + index) * 0.08;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = 'rgba(20,50,90,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 16, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Legs and skates.
    ctx.strokeStyle = '#22344c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const stride = Math.sin(state.time * 9 + index * 3 + side) * 7;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-7 + stride, 17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(8 - stride, 17); ctx.stroke();
    // Jacket in team colours.
    ctx.fillStyle = team.colour;
    roundRect(ctx, -11, -20, 22, 27, 9); ctx.fill();
    ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-11, -4, 22, 5);
    // Head with team toque.
    ctx.beginPath(); ctx.arc(0, -29, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c49b'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -33, 9.5, Math.PI, Math.PI * 2);
    ctx.fillStyle = team.dark; ctx.fill();
    ctx.fillRect(-10, -35, 20, 5);
    // Broom angled down to the ice in front of the stone.
    ctx.save();
    ctx.rotate(Math.atan2(uy, ux) + swing * side);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(6, -8); ctx.lineTo(38, 12); ctx.stroke();
    ctx.fillStyle = sweeping ? '#ffd23c' : '#e8b13c';
    roundRect(ctx, 30, 8, 26, 11, 3); ctx.fill();
    ctx.strokeStyle = '#9c7414'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(34 + i * 5, 19); ctx.lineTo(34 + i * 5, 24); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  });
  if (sweeping) {
    text(ctx, 'SWEEP! SWEEP!', stone.x + 70, stone.y - 66, 21, '#b02a2a', 'center', 900);
  }
}

function drawAim(ctx, state) {
  // The stone waiting in the hack, ready to deliver.
  drawStone(ctx, { team: 0, x: 196, y: CENTRE_Y, angle: state.spin * 0.5, id: -1 }, null);
  const path = state.aimPath || [];
  path.forEach((point, i) => {
    const t = i / Math.max(1, path.length - 1);
    ctx.beginPath(); ctx.arc(point.x, point.y, 6 - t * 2.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(226,59,59,${0.9 - t * 0.4})`; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  if (path.length > 1) {
    const end = path[path.length - 1];
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(23,63,110,0.65)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
  // The skip's broom: the target the player is aiming at.
  const tx = state.aimTarget.x, ty = state.aimTarget.y;
  ctx.save(); ctx.translate(tx, ty);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, 4); ctx.stroke();
  ctx.fillStyle = '#ffd23c'; roundRect(ctx, -17, 2, 34, 12, 3); ctx.fill();
  ctx.strokeStyle = '#9c7414'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 8, 25 + Math.sin(state.time * 4) * 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(226,59,59,0.75)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  const turn = state.spin > 0 ? 'IN-TURN ↷ curls right' : 'OUT-TURN ↶ curls left';
  text(ctx, turn, 196, CENTRE_Y - 74, 18, '#173f6e', 'left', 800);
}

function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(7,24,48,0.88)';
  roundRect(ctx, 54, 12, VIEW.width - 108, 92, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,240,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  TEAMS.forEach((team, i) => {
    const x = i === 0 ? 86 : VIEW.width - 86;
    const align = i === 0 ? 'left' : 'right';
    const dir = i === 0 ? 1 : -1;
    ctx.beginPath(); ctx.arc(x + dir * 16, 42, 15, 0, Math.PI * 2);
    ctx.fillStyle = team.colour; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, team.name.toUpperCase(), x + dir * 42, 42, 27, '#ffffff', align, 900);
    text(ctx, String(state.scores[i]), x + dir * 42, 78, 34, team.light, align, 900);
    // Stones still to throw this end, as little granite pips.
    for (let s = 0; s < 6; s++) {
      const px = x + dir * (86 + s * 24);
      ctx.beginPath(); ctx.arc(px, 78, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = s < state.stonesLeft[i] ? team.colour : 'rgba(255,255,255,0.18)';
      ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (state.hammer === i) {
      const hx = x + dir * 252;
      text(ctx, '⚒ HAMMER', hx, 42, 19, '#ffc440', align, 900);
      text(ctx, 'last stone', hx, 66, 14, '#ffe1a0', align, 600);
    }
  });
  text(ctx, `END ${state.end} / ${state.totalEnds}`, VIEW.width / 2, 40, 30, '#ffffff', 'center', 900);
  const standing = scoreEnd(state.stones);
  const standingText = standing.team < 0
    ? 'House empty'
    : `${TEAMS[standing.team].name} lying ${standing.points}`;
  text(ctx, standingText, VIEW.width / 2, 74, 19, '#bfe3ff', 'center', 700);
}

function drawControlBar(ctx, state) {
  ctx.fillStyle = 'rgba(7,24,48,0.9)';
  roundRect(ctx, 54, 662, VIEW.width - 108, 50, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,240,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  for (const button of state.buttons) {
    if (button.zone !== 'bar') continue;
    ctx.fillStyle = button.active ? '#ffc440' : 'rgba(255,255,255,0.13)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 9); ctx.fill();
    ctx.strokeStyle = button.active ? '#ffffff' : 'rgba(160,210,245,0.6)';
    ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, 16,
      button.active ? '#173f6e' : '#eaf6ff', 'center', 800);
  }
  // Power / weight meter with curling's own vocabulary.
  const meterX = 560, meterW = 330, meterY = 678;
  text(ctx, 'WEIGHT', meterX - 10, meterY + 9, 15, '#bfe3ff', 'right', 800);
  const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  grad.addColorStop(0, '#37c978'); grad.addColorStop(0.55, '#ffd23c'); grad.addColorStop(1, '#f2603c');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, meterX, meterY, meterW, 18, 9); ctx.fill();
  const frac = clamp((state.power - POWER_MIN) / (POWER_MAX - POWER_MIN), 0, 1);
  ctx.save();
  roundRect(ctx, meterX, meterY, meterW, 18, 9); ctx.clip();
  ctx.fillStyle = grad; ctx.fillRect(meterX, meterY, meterW * frac, 18);
  ctx.restore();
  [['Guard', 301], ['Draw', 345], ['Takeout', 425]].forEach(([label, power]) => {
    const x = meterX + meterW * (power - POWER_MIN) / (POWER_MAX - POWER_MIN);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, meterY - 3); ctx.lineTo(x, meterY + 21); ctx.stroke();
    text(ctx, label, x, meterY - 11, 12.5, '#d9ecff', 'center', 700);
  });
  if (state.hint) {
    ctx.fillStyle = 'rgba(7,24,48,0.82)';
    roundRect(ctx, 66, 614, Math.min(760, 30 + state.hint.length * 8.6), 34, 10); ctx.fill();
    text(ctx, state.hint, 82, 632, 16.5, '#eaf6ff', 'left', 650);
  }
}

function drawBanner(ctx, state) {
  ctx.save();
  ctx.globalAlpha = clamp((state.banner.until - state.time) / 0.5, 0, 1);
  ctx.fillStyle = 'rgba(7,24,48,0.92)';
  const w = Math.max(420, state.banner.text.length * 17);
  roundRect(ctx, VIEW.width / 2 - w / 2, 118, w, 52, 13); ctx.fill();
  ctx.strokeStyle = '#ffc440'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, state.banner.text, VIEW.width / 2, 145, 27, '#ffffff', 'center', 900);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,22,44,0.93)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,240,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
}
function drawButtons(ctx, state, zone) {
  for (const button of state.buttons) {
    if (button.zone !== zone) continue;
    ctx.fillStyle = button.active ? '#ffc440' : button.primary ? '#12b5c9' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 11); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = button.primary ? 2.5 : 1.6; ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1,
      button.primary ? 23 : 18, button.active ? '#173f6e' : '#ffffff', 'center', 900);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,18,38,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 118, 680, 484);
  text(ctx, 'HAMMER & HOUSE', VIEW.width / 2, 196, 58, '#ffffff', 'center', 900);
  text(ctx, 'Aurora Curling Club Championship', VIEW.width / 2, 242, 24, '#8fe8f2', 'center', 700);
  text(ctx, 'Draw, guard and take out against the Ember skip.', VIEW.width / 2, 282, 19, '#d9ecff', 'center', 600);
  text(ctx, 'Sweep to carry the stone and hold its line. Hammer throws last.', VIEW.width / 2, 310, 19, '#d9ecff', 'center', 600);
  text(ctx, 'DIFFICULTY', VIEW.width / 2, 352, 16, '#ffc440', 'center', 900);
  text(ctx, 'ENDS', VIEW.width / 2, 442, 16, '#ffc440', 'center', 900);
  drawButtons(ctx, state, 'panel');
  text(ctx, 'Mouse aims · hold & release throws · hold while sliding to sweep', VIEW.width / 2, 582, 16, '#a9cbe8', 'center', 600);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(5,18,38,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 250, 108, 780, 510);
  text(ctx, 'HOW TO CURL', VIEW.width / 2, 152, 38, '#ffffff', 'center', 900);
  const lines = [
    ['Aim', 'Move the mouse — the broom is your target. ← → fine-aim, Q / E set the turn.'],
    ['Weight', 'Hold mouse or SPACE to charge, release to deliver. ↑ ↓ trim the weight.'],
    ['Curl', 'The stone bends sideways as it slows. The dotted line previews the bend.'],
    ['Sweep', 'Hold mouse / SPACE / S while your stone slides: farther, and straighter.'],
    ['Calls', 'Keys 1 Draw · 2 Guard · 3 Takeout set a sensible weight to start from.'],
    ['Scoring', 'Only the closest stone’s team scores — one per stone inside the rival’s best.'],
    ['Hammer', 'Last stone of the end. Score and you give it up; blank end keeps it.'],
    ['Rules', 'A stone stopping short of the hog line without touching another is removed.'],
    ['', 'Stones leaving the sheet are out. Six stones a side, alternate throws.'],
    ['Keys', 'P pause · M sound · R restart match · H this help'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 202 + i * 36;
    text(ctx, head, 310, y, 18, '#ffc440', 'left', 900);
    text(ctx, body, 420, y, 17.5, '#eaf6ff', 'left', 600);
  });
  drawButtons(ctx, state, 'panel');
}

function scoreTable(ctx, state, cx, y) {
  const cellW = 46;
  const totalW = cellW * (state.totalEnds + 2);
  const x0 = cx - totalW / 2;
  text(ctx, 'END', x0 + cellW / 2, y, 15, '#a9cbe8', 'center', 800);
  for (let e = 0; e < state.totalEnds; e++) {
    text(ctx, String(e + 1), x0 + cellW * (e + 1.5), y, 16, '#ffffff', 'center', 800);
  }
  text(ctx, 'TOT', x0 + cellW * (state.totalEnds + 1.5), y, 15, '#ffc440', 'center', 900);
  TEAMS.forEach((team, i) => {
    const rowY = y + 38 + i * 40;
    text(ctx, team.name, x0 - 14, rowY, 19, team.light, 'right', 900);
    for (let e = 0; e < state.totalEnds; e++) {
      const value = state.endScores[e] ? state.endScores[e][i] : null;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      roundRect(ctx, x0 + cellW * (e + 1) + 3, rowY - 16, cellW - 6, 32, 6); ctx.fill();
      text(ctx, value === null ? '·' : String(value), x0 + cellW * (e + 1.5), rowY, 19, '#ffffff', 'center', 800);
    }
    text(ctx, String(state.scores[i]), x0 + cellW * (state.totalEnds + 1.5), rowY, 24, '#ffc440', 'center', 900);
  });
}

function drawEndPanel(ctx, state) {
  panel(ctx, 340, 196, 600, 330);
  const result = state.lastEndResult;
  const headline = result.team < 0 ? 'BLANK END'
    : `${TEAMS[result.team].name.toUpperCase()} SCORES ${result.points}`;
  text(ctx, headline, VIEW.width / 2, 252, 40, result.team === 0 ? '#8fe8f2' : '#ffb59d', 'center', 900);
  text(ctx, result.team < 0
    ? 'No stone in the house — the hammer stays put.'
    : result.team === 0 ? 'Your stones were counting. Ember takes the hammer.' : 'Ember was counting. You take the hammer.',
  VIEW.width / 2, 292, 18, '#d9ecff', 'center', 600);
  scoreTable(ctx, state, VIEW.width / 2 + 30, 336);
  drawButtons(ctx, state, 'panel');
}

function drawMatchPanel(ctx, state) {
  ctx.fillStyle = 'rgba(5,18,38,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 320, 168, 640, 392);
  const won = state.scores[0] > state.scores[1];
  const tied = state.scores[0] === state.scores[1];
  text(ctx, tied ? 'A TIED MATCH' : won ? 'AURORA WINS THE CLUB TITLE!' : 'EMBER TAKES THE TITLE',
    VIEW.width / 2, 232, 37, won ? '#8fe8f2' : '#ffffff', 'center', 900);
  text(ctx, `${state.scores[0]} — ${state.scores[1]}`, VIEW.width / 2, 292, 54, '#ffc440', 'center', 900);
  text(ctx, tied ? 'Honours even at the Aurora Ice Club. One more match?'
    : won ? 'The hammer, the house and the trophy are yours.' : 'The Ember skip read the ice better today. Rematch?',
  VIEW.width / 2, 338, 18, '#d9ecff', 'center', 600);
  scoreTable(ctx, state, VIEW.width / 2 + 30, 378);
  drawButtons(ctx, state, 'panel');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,18,38,0.5)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2, 34, '#ffffff', 'center', 900);
}
export { distanceToButton };
