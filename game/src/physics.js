// physics.js — stone motion on pond ice: friction, curl, wind, sweeping, snow,
// collisions, hog line and out-of-bounds. Pure functions over plain stone objects so
// the same step can be run by the game, the AI's prediction and the tests.

import { SHEET, STONE, PHYSICS } from './config.js';
import { onSnowPatch, windAccel } from './weather.js';

// A stone: { x, y, vx, vy, team, turn, moving, trail: [{x,y}...], swept }
// turn: +1 curls right (clockwise), -1 curls left. trail records the brush trail.
export function makeStone(team, x, y) {
  return { x, y, vx: 0, vy: 0, team, turn: 1, moving: false, trail: [], swept: false };
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

// One physics step (dt seconds). `env` = { wind, patches, sweeping }.
// sweeping: true while a sweeper is working on this stone (less friction, less curl).
// Returns 'sliding' | 'stopped' | 'out' | 'hogged'.
export function stepStone(s, dt, env) {
  const speed = stoneSpeed(s);
  if (speed <= STONE.stopSpeed) {
    s.vx = 0; s.vy = 0; s.moving = false;
    // A stone that comes to rest before the far hog line is hogged — even when
    // it arrives here already slow (e.g. stopped dead by a collision).
    if (s.y > SHEET.farHogY) return 'hogged';
    return 'stopped';
  }

  // Friction: clean ice, snow patch, or sweeping.
  const patch = onSnowPatch(env.patches, s.x, s.y);
  let decel = PHYSICS.iceDecel;
  if (patch) decel = PHYSICS.snowDecel;
  if (env.sweeping) decel = PHYSICS.sweepDecel;

  // Curl: lateral acceleration perpendicular to the velocity, stronger while fast.
  // Sweeping straightens the stone (less curl) — the real effect of sweeping.
  const curlMag = PHYSICS.curlAccel * (speed / 520) * (env.sweeping ? 0.45 : 1);
  const nx = -s.vy / speed, ny = s.vx / speed;
  let ax = nx * curlMag * s.turn;
  let ay = ny * curlMag * s.turn;

  // Wind: a real lateral force on every sliding stone.
  const w = windAccel(env.wind);
  ax += w.x * PHYSICS.windAccel;
  ay += w.y * PHYSICS.windAccel;

  // Snow patch nudge: a tiny sideways kick, seeded by the patch so it is stable.
  if (patch) {
    const kick = Math.sin(patch.seed * 7.3 + s.x * 0.11 + s.y * 0.07) * 3;
    ax += kick;
  }

  s.vx += ax * dt;
  s.vy += ay * dt;

  // Apply friction opposite the direction of travel.
  const v2 = stoneSpeed(s);
  if (v2 > 0) {
    const drop = decel * dt;
    const ns = Math.max(0, v2 - drop);
    s.vx = (s.vx / v2) * ns;
    s.vy = (s.vy / v2) * ns;
  }

  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // Brush trail: record the path while the stone slides (the judge must see it).
  s.trail.push({ x: s.x, y: s.y });
  if (s.trail.length > 220) s.trail.shift();

  // Out of bounds: past the side lines or the back line.
  if (s.x < SHEET.left + STONE.radius || s.x > SHEET.right - STONE.radius ||
      s.y < SHEET.backLineY) {
    return 'out';
  }
  if (stoneSpeed(s) <= STONE.stopSpeed) {
    s.vx = 0; s.vy = 0; s.moving = false;
    // A stone that stops before the far hog line is hogged and removed.
    if (s.y > SHEET.farHogY) return 'hogged';
    return 'stopped';
  }
  return 'sliding';
}

// Resolve a collision between two stones (elastic, with restitution).
// Mutates both stones' velocities and separates them so they never overlap.
export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE.radius * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist, ny = dy / dist;
  const overlap = min - dist;
  a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
  b.x += nx * overlap / 2; b.y += ny * overlap / 2;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const rel = rvx * nx + rvy * ny;
  if (rel >= 0) return true; // moving apart already
  const impulse = -(1 + PHYSICS.restitution) * rel / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = stoneSpeed(a) > STONE.stopSpeed;
  b.moving = stoneSpeed(b) > STONE.stopSpeed;
  return true;
}

// Resolve every pair in a list of stones.
export function collideAll(stones) {
  let hit = false;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (collide(stones[i], stones[j])) hit = true;
    }
  }
  return hit;
}

// Predict the path of a shot WITHOUT collisions: the dotted aim line the player
// sees. Same forces as stepStone (friction, curl, wind, snow) so the line is honest.
// Returns an array of {x, y} points, every 0.12 s, until the stone would stop or
// leave the sheet.
export function predictPath(x, y, angle, speed, turn, env, maxSeconds = 6) {
  const s = makeStone('red', x, y);
  s.vx = Math.sin(angle) * speed;
  s.vy = -Math.cos(angle) * speed;
  s.turn = turn;
  const points = [{ x, y }];
  const dt = 1 / 60;
  let t = 0;
  let steps = 0;
  while (t < maxSeconds && steps < 400) {
    const r = stepStone(s, dt, env);
    steps++;
    t += dt;
    if (steps % 7 === 0) points.push({ x: s.x, y: s.y });
    if (r === 'out' || r === 'hogged' || r === 'stopped') {
      points.push({ x: s.x, y: s.y });
      break;
    }
  }
  return points;
}

export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

export function inHouse(s) {
  return distanceToButton(s) <= SHEET.ringOuter;
}

// A guard: in the free-guard zone (between far hog line and house), not in the house.
export function inFreeGuardZone(s) {
  return !inHouse(s) && s.y >= SHEET.fgzTop && s.y <= SHEET.fgzBottom;
}
