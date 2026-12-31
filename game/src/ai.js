// The Ember skip: it reads the house, weighs draws, guards and takeouts
// by simulating candidate deliveries with the real physics, then plays
// the best one it finds — with a wobble that shrinks as difficulty rises.
import { CENTRE_Y, HOUSE_X, clamp } from './config.js';
import { distanceToButton, inHouse, scoreEnd, simulateShot } from './physics.js';

// How good a finished position is for `team`: points lying, shot stone,
// guards in front of the house, and a penalty for leaving the other
// team counting.
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3.2 + result.points * 2.4;
  if (result.team === 1 - team) value -= 3.2 + result.points * 2.4;
  for (const stone of stones) {
    if (stone.removed) continue;
    const d = distanceToButton(stone);
    const sign = stone.team === team ? 1 : -1;
    if (inHouse(stone)) value += sign * clamp(2.2 - d / 90, 0.25, 2.2);
    else if (stone.x > 700 && stone.x < HOUSE_X - 120 && Math.abs(stone.y - CENTRE_Y) < 120) {
      value += sign * 0.55; // a guard shielding the house
    }
  }
  return value;
}

export function planAiShot(state, rng) {
  const team = 1;
  const difficulty = state.difficulty;
  const standing = scoreEnd(state.stones);
  const stonesLeft = state.stonesLeft[team];
  const lastStone = stonesLeft === 1;
  let best = null;
  const tryShot = (angle, power, spin, call) => {
    const sim = simulateShot(state.stones, team, angle, power, spin);
    let value = evaluatePosition(sim.stones, team);
    // Late in the end, prefer taking the point over a pretty guard.
    if (lastStone && scoreEnd(sim.stones).team === team) value += 1.6;
    if (!lastStone && standing.team === team && call === 'guard') value += 0.5;
    if (sim.thrown.removed) value -= 0.8;
    if (!best || value > best.value) best = { angle, power, spin, call, value };
  };
  const budget = difficulty.candidates;
  for (let i = 0; i < budget; i++) {
    const kind = rng();
    const spin = rng() < 0.5 ? -1 : 1;
    if (kind < 0.45) {
      // Draw: aim at a spot in the house, soft weight, either turn.
      const targetY = CENTRE_Y + (rng() * 2 - 1) * 95 - spin * 52;
      const targetX = HOUSE_X + (rng() * 2 - 1) * 70;
      tryShot(Math.atan2(targetY - CENTRE_Y, targetX - 196), 326 + rng() * 42, spin, 'draw');
    } else if (kind < 0.72) {
      // Takeout: firm weight at the opponents' best stone, or the button.
      const targets = state.stones.filter((s) => !s.removed && s.team === 0)
        .sort((a, b) => distanceToButton(a) - distanceToButton(b));
      const target = targets[0] || { x: HOUSE_X, y: CENTRE_Y };
      const aimY = target.y - spin * 18 + (rng() * 2 - 1) * 14;
      tryShot(Math.atan2(aimY - CENTRE_Y, target.x - 196), 398 + rng() * 58, spin, 'takeout');
    } else {
      // Guard or freeze in front of the house.
      const targetY = CENTRE_Y + (rng() * 2 - 1) * 80 - spin * 50;
      tryShot(Math.atan2(targetY - CENTRE_Y, 830 - 196), 288 + rng() * 34, spin, 'guard');
    }
  }
  // The skip is human: execution error by difficulty.
  best.angle += (rng() * 2 - 1) * difficulty.aimError;
  best.power += (rng() * 2 - 1) * difficulty.powerError;
  best.callLabel = { draw: 'Ember calls a draw', guard: 'Ember calls a guard', takeout: 'Ember calls the takeout' }[best.call];
  return best;
}
