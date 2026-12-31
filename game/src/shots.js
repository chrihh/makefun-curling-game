// Deterministic screenshot scenes (?shot=cover|start|aim|end&seed=1).
// Each one is a real game state rendered by the game's own code, frozen
// mid-action so the dossier screenshots are identical on every capture.
import { CENTRE_Y, HOUSE_X } from './config.js';
import { createStone, scoreEnd } from './physics.js';

function place(state, team, x, y, angle = 0.4) {
  const stone = createStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}
function houseBattle(state) {
  place(state, 1, HOUSE_X + 18, CENTRE_Y - 34, 0.7);   // Ember shot stone
  place(state, 0, HOUSE_X - 42, CENTRE_Y + 26, 2.1);   // Aurora second
  place(state, 0, HOUSE_X + 74, CENTRE_Y + 58, 1.2);
  place(state, 1, HOUSE_X - 96, CENTRE_Y - 72, 2.8);
  place(state, 0, 790, CENTRE_Y + 96, 0.2);            // Aurora guard
  place(state, 1, 862, CENTRE_Y - 108, 1.9);           // Ember guard
  place(state, 1, HOUSE_X + 118, CENTRE_Y - 8, 0.5);
}

export function applyShotScene(state, shot) {
  state.frozen = true;
  state.scores = [3, 2];
  state.end = 2;
  state.totalEnds = 4;
  state.hammer = 0;
  state.endScores = [[2, 0]];
  if (shot === 'start') {
    state.phase = 'title';
    houseBattle(state);
    state.scores = [0, 0];
    state.end = 1;
    state.endScores = [];
    state.stonesLeft = [6, 6];
    return;
  }
  if (shot === 'aim') {
    state.phase = 'aim';
    houseBattle(state);
    state.stonesLeft = [2, 2];
    state.spin = 1;
    state.power = 345;
    state.aimTarget = { x: HOUSE_X - 10, y: CENTRE_Y - 54 };
    state.hint = 'Aim with the mouse · hold to charge the weight · release to deliver';
    return;
  }
  if (shot === 'end') {
    state.phase = 'endScore';
    place(state, 0, HOUSE_X - 6, CENTRE_Y + 4, 1.4);    // Aurora shot stone
    place(state, 0, HOUSE_X - 44, CENTRE_Y - 30, 0.6);  // Aurora second
    place(state, 0, HOUSE_X + 52, CENTRE_Y + 44, 2.2);  // Aurora third
    place(state, 1, HOUSE_X + 96, CENTRE_Y - 62, 0.9);  // Ember best, farther out
    place(state, 1, HOUSE_X - 108, CENTRE_Y + 70, 2.7);
    place(state, 0, 790, CENTRE_Y + 96, 0.2);
    place(state, 1, 862, CENTRE_Y - 108, 1.9);
    state.stonesLeft = [0, 0];
    state.scores = [5, 2];
    state.endScores = [[2, 0], [3, 0]];
    state.lastEndResult = { team: 0, points: 3 };
    state.countingIds = new Set(scoreEnd(state.stones).counting.map((s) => s.id));
    return;
  }
  // cover / play: an Aurora draw sliding in, sweepers working hard,
  // brush trail polished into the ice behind them.
  state.phase = 'sliding';
  houseBattle(state);
  state.stonesLeft = [1, 2];
  const moving = place(state, 0, 668, CENTRE_Y + 30, 0.9);
  moving.vx = 215; moving.vy = 26; moving.spin = 1; moving.moving = true;
  state.movingStone = moving;
  state.sweeping = true;
  state.hint = 'Hold mouse / SPACE / S to sweep — farther and straighter!';
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    state.brushTrail.push({
      x: 430 + t * 300, y: CENTRE_Y - 6 + Math.sin(t * 5.2) * 26 + t * 34,
      angle: 0.12 + Math.cos(t * 5.2) * 0.35, life: 0.7 + t * 1.9,
    });
    moving.trail.push({ x: 470 + t * 198, y: CENTRE_Y + 2 + t * 28 });
  }
  state.countingIds = new Set(scoreEnd(state.stones).counting.map((s) => s.id));
}
