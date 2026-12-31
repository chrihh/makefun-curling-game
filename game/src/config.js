// Hammer & House — shared rink geometry, teams and tuning constants.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 64, right: 1216, top: 148, bottom: 652 };
export const CENTRE_Y = (SHEET.top + SHEET.bottom) / 2;
export const HACK_X = 152;
export const HOG_X = 566;
export const HOUSE_X = 1018;
export const BACK_X = 1164;
export const HOUSE_RADII = [134, 90, 46, 17];
export const STONE_R = 17;
export const STONES_PER_END = 6;
export const DEFAULT_ENDS = 4;
export const FRICTION = 72;          // px/s^2 of ice drag on a sliding stone
export const SWEEP_FRICTION = 46;    // drag while the sweepers are working
export const CURL_ACCEL = 15.5;      // peak sideways acceleration from rotation
export const RESTITUTION = 0.94;     // granite-on-granite bounciness
export const MIN_SPEED = 7;          // below this a stone is at rest
export const POWER_MIN = 185;
export const POWER_MAX = 478;
export const TEAMS = [
  { id: 0, name: 'Aurora', skip: 'You', colour: '#12b5c9', dark: '#0a6d7d', light: '#b8f2f8' },
  { id: 1, name: 'Ember', skip: 'Ember AI', colour: '#f2603c', dark: '#9c3418', light: '#ffd9c9' },
];
export const DIFFICULTIES = [
  { id: 'rookie', label: 'Rookie', aimError: 0.011, powerError: 17, candidates: 90 },
  { id: 'club', label: 'Club', aimError: 0.0055, powerError: 9, candidates: 170 },
  { id: 'champion', label: 'Champion', aimError: 0.0024, powerError: 4.5, candidates: 280 },
];
export const SHOT_CALLS = [
  { id: 'draw', label: 'Draw', hint: 'Soft weight, curls into the house', power: 345 },
  { id: 'guard', label: 'Guard', hint: 'Stops short, shielding the house', power: 301 },
  { id: 'takeout', label: 'Takeout', hint: 'Firm weight, removes a stone', power: 425 },
];
export function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
