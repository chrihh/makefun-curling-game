// Stone physics: ice friction, rotational curl, sweeping and collisions.
// Pure functions over plain stone objects, so the AI can simulate shots
// with exactly the same rules the live game uses.
import {
  CENTRE_Y, CURL_ACCEL, FRICTION, HOUSE_RADII, HOUSE_X, MIN_SPEED,
  RESTITUTION, SHEET, STONE_R, SWEEP_FRICTION, clamp, dist,
} from './config.js';

let nextStoneId = 1;
export function createStone(team, x, y, vx = 0, vy = 0, spin = 0) {
  return {
    id: nextStoneId++, team, x, y, vx, vy, spin,
    angle: 0, moving: Math.hypot(vx, vy) > MIN_SPEED,
    touched: false, removed: false, trail: [],
  };
}
export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}
export function stoneSpeed(stone) { return Math.hypot(stone.vx, stone.vy); }
export function anyMoving(stones) { return stones.some((s) => !s.removed && stoneSpeed(s) > MIN_SPEED); }
export function inHouse(stone) {
  return !stone.removed && dist(stone.x, stone.y, HOUSE_X, CENTRE_Y) <= HOUSE_RADII[0] + STONE_R * 0.35;
}
export function distanceToButton(stone) { return dist(stone.x, stone.y, HOUSE_X, CENTRE_Y); }

// One fixed physics step. `sweepId` is the stone being swept (or -1):
// sweeping lowers drag and straightens the curl, which is how a real
// sweeping pair carries a stone farther and holds its line.
export function stepStones(stones, dt, sweepId = -1, events = null) {
  for (const stone of stones) {
    if (stone.removed) continue;
    const speed = stoneSpeed(stone);
    if (speed <= MIN_SPEED) { stone.vx = 0; stone.vy = 0; stone.moving = false; continue; }
    stone.moving = true;
    const sweeping = stone.id === sweepId;
    const drag = sweeping ? SWEEP_FRICTION : FRICTION;
    // Curl grows as the stone slows: late break, like real pebbled ice.
    const lateFactor = clamp(1.25 - speed / 360, 0.12, 1.15);
    const curl = stone.spin * CURL_ACCEL * lateFactor * (sweeping ? 0.45 : 1);
    const px = -stone.vy / speed, py = stone.vx / speed; // left of travel
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    const newSpeed = Math.max(0, speed - drag * dt);
    const scale = speed > 0 ? newSpeed / speed : 0;
    stone.vx *= scale; stone.vy *= scale;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 0.9;
    if (stone.x > SHEET.right - 6 || stone.y < SHEET.top + 8 || stone.y > SHEET.bottom - 8) {
      stone.removed = true; stone.vx = 0; stone.vy = 0; stone.moving = false;
      if (events) events.push({ type: 'out', stone });
    }
  }
  collide(stones, events);
}

export function collide(stones, events = null) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = STONE_R * 2;
      if (d === 0 || d >= minD) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (minD - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing < 0) {
        const impulse = -(1 + RESTITUTION) * closing / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.touched = true; b.touched = true;
        a.spin *= 0.55; b.spin = a.spin * 0.4;
        if (events) events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: -closing });
      }
    }
  }
}

// Simulate a delivery without touching the live stones; used for the
// dotted aim preview and by the AI when it weighs up its options.
export function simulateShot(stones, team, angle, power, spin, seconds = 9) {
  const sim = cloneStones(stones);
  const thrown = createStone(team, 196, CENTRE_Y, Math.cos(angle) * power, Math.sin(angle) * power, spin);
  thrown.id = -999;
  sim.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) {
    stepStones(sim, dt, -1, null);
    if (path.length === 0 || dist(thrown.x, thrown.y, path[path.length - 1].x, path[path.length - 1].y) > 26) {
      path.push({ x: thrown.x, y: thrown.y });
    }
    if (!anyMoving(sim)) break;
  }
  return { stones: sim, thrown, path };
}

// Curling scoring: only the team with the stone closest to the button
// scores, one point per stone nearer than the opponents' best.
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = inPlay[0].team;
  const counting = [];
  for (const stone of inPlay) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}
export function shotStanding(stones) {
  const result = scoreEnd(stones);
  if (result.team < 0) return 'House is empty — first stone in counts';
  return result.points === 1 ? 'Lying 1' : `Lying ${result.points}`;
}
