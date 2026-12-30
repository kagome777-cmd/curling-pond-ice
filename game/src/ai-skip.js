// ai-skip.js — the AI skip. It reads the board like a curler: guard early, draw to
// the button when behind, take out the opponent's closest stone when that is the
// better play, and use the hammer on the last stone. Aim error is seeded Gaussian so
// the AI misses like a club player, not like a robot.

import { SHEET, PHYSICS } from './config.js';
import { distanceToButton, inHouse, inFreeGuardZone, predictPath } from './physics.js';
import { gaussian } from './rng.js';

// The AI reads the wind: it aims by simulating the shot (predictPath, which uses
// the same friction, curl, wind and snow as the real slide) and picking the angle
// — and the weight — whose predicted end lands closest to the target. Without this
// the wind alone can push a draw 100 px sideways and off the sheet. The wind still
// changes during the slide, so the AI misses like a club player; it just no longer
// throws stones away on purpose.
// The weight range must cover both directions of the wind along the sheet: a
// tailwind means the stone needs LESS speed than the calm-ice figure (0.7–0.9),
// a headwind considerably MORE (up to 1.3). With only [1.0, 1.06, 1.12] every draw
// in a tailwind overshot the back line and every draw in a headwind was hogged.
function solveAim(targetX, targetY, speed, turn, env, rng) {
  let best = null;
  for (const scale of [0.7, 0.8, 0.9, 1.0, 1.06, 1.12, 1.2, 1.3]) {
    const v = speed * scale;
    for (let i = 0; i <= 24; i++) {
      const angle = -0.42 + (0.84 * i) / 24;
      const path = predictPath(SHEET.centreX, SHEET.hackY, angle, v, turn, env);
      const end = path[path.length - 1];
      const d = Math.hypot(end.x - targetX, end.y - targetY);
      if (!best || d < best.d) best = { angle, speed: v, d };
    }
    if (best.d < 25) break; // close enough to the target
  }
  // Club-level error on top of the solved aim.
  return {
    angle: best.angle + gaussian(rng, 0.012),
    speed: best.speed * (1 + gaussian(rng, 0.02)),
    miss: best.d,
  };
}

// Pick a shot: { targetX, targetY, speed, turn, kind }.
// kind: 'draw' | 'guard' | 'takeout' | 'peel'. turn: +1 curls right, -1 curls left.
// `env` carries the wind and snow patches so the aim compensates for the weather.
export function pickShot(state, rng) {
  const { stones, team, stonesThrown, hammer, env } = state;
  const opp = team === 'red' ? 'yellow' : 'red';
  const oppInHouse = stones.filter(s => s.team === opp && inHouse(s));
  const myInHouse = stones.filter(s => s.team === team && inHouse(s));
  const isLastStone = stonesThrown === 15;
  const house = { x: SHEET.houseX, y: SHEET.houseY };

  // Last stone with the hammer: draw to the button.
  if (isLastStone && team === hammer) {
    return drawTo(house.x, house.y, rng, env, 1.0);
  }

  // Early in the end, with the house empty: set a guard in the free-guard zone.
  if (stonesThrown < 4 && oppInHouse.length === 0 && myInHouse.length === 0) {
    const gx = SHEET.houseX + (rng() < 0.5 ? -1 : 1) * (30 + rng() * 40);
    return drawTo(gx, (SHEET.fgzTop + SHEET.fgzBottom) / 2, rng, env, 0.9, 'guard');
  }

  // Opponent sits in the house and we have nothing closer: take it out, or draw
  // around it. Takeouts are the call about a third of the time at club level —
  // more than that clears the house so often the ends end nearly empty.
  if (oppInHouse.length > 0 && myInHouse.length === 0) {
    const target = oppInHouse.reduce((a, b) =>
      distanceToButton(a) < distanceToButton(b) ? a : b);
    if (rng() < 0.30) {
      return takeoutAt(target, rng, env);
    }
    return drawTo(house.x + (rng() - 0.5) * 30, house.y + 8, rng, env, 1.0);
  }

  // We are lying shot: protect it — draw in behind, or guard the front.
  if (myInHouse.length > 0 && oppInHouse.length === 0) {
    if (rng() < 0.5) {
      return drawTo(house.x + (rng() - 0.5) * 24, house.y + 6, rng, env, 1.0);
    }
    const gx = SHEET.houseX + (rng() < 0.5 ? -1 : 1) * (36 + rng() * 30);
    return drawTo(gx, (SHEET.fgzTop + SHEET.fgzBottom) / 2, rng, env, 0.9, 'guard');
  }

  // Both teams in the house: draw to the button if we are behind, takeout if ahead.
  // (If neither team has a stone in the house, draw to the button.)
  if (myInHouse.length === 0 && oppInHouse.length === 0) {
    return drawTo(house.x + (rng() - 0.5) * 20, house.y + 4, rng, env, 1.0);
  }
  const myClosest = Math.min(...myInHouse.map(distanceToButton));
  const oppClosest = Math.min(...oppInHouse.map(distanceToButton));
  if (myClosest < oppClosest) {
    return drawTo(house.x + (rng() - 0.5) * 20, house.y + 4, rng, env, 1.0);
  }
  const target = oppInHouse.reduce((a, b) =>
    distanceToButton(a) < distanceToButton(b) ? a : b);
  if (rng() < 0.35) return takeoutAt(target, rng, env);
  return drawTo(house.x + (rng() - 0.5) * 30, house.y + 8, rng, env, 1.0);
}

// A draw: enough speed to reach the target and stop there, aimed with the wind
// solved in (solveAim) so the stone lands near the target instead of downwind.
function drawTo(tx, ty, rng, env, weightScale = 1, kind = 'draw') {
  const dist = Math.hypot(tx - SHEET.centreX, SHEET.hackY - ty);
  // v = sqrt(2 * decel * dist), plus a margin so it arrives with a little pace.
  const speed = Math.sqrt(2 * PHYSICS.iceDecel * dist) * 1.03 * weightScale;
  const turn = rng() < 0.5 ? 1 : -1;
  const solved = solveAim(tx, ty, speed, turn, env, rng);
  return {
    targetX: tx, targetY: ty,
    speed: solved.speed,
    angle: solved.angle, turn, kind,
  };
}

// A takeout: aim at the stone, with enough speed to remove it and roll on —
// the aim is solved against the wind so the shooter actually meets the target.
function takeoutAt(target, rng, env) {
  const dist = Math.hypot(target.x - SHEET.centreX, SHEET.hackY - target.y);
  const speed = Math.sqrt(2 * PHYSICS.iceDecel * dist) * 1.6;
  const turn = rng() < 0.5 ? 1 : -1;
  const solved = solveAim(target.x, target.y, Math.min(speed, 560), turn, env, rng);
  return {
    targetX: target.x, targetY: target.y,
    speed: solved.speed,
    angle: solved.angle, turn, kind: 'takeout',
  };
}

// Should the AI sweep this stone? Sweep when the stone is projected to stop short
// of its target and it is in the last half of its journey.
// Should the AI sweep the delivered stone right now? Sweep only while the stone
// would fall short of its target WITHOUT sweeping — judged by simulating the rest
// of the slide (predictPath, same forces as the real slide). The old rule swept
// whenever the clean-ice remaining distance was less than the distance to the
// target, but sweeping more than doubles the travel (decel 26 → 12), so a stone
// that was only a little short sailed straight past the back line. Re-deciding
// every frame with the simulator makes sweeping a feedback loop: it stops the
// moment the stone is projected to reach the target on its own.
export function aiWantsSweep(stone, targetY, env) {
  if (!stone.moving) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= 0) return false;
  const angle = Math.atan2(stone.vx, -stone.vy);
  const path = predictPath(stone.x, stone.y, angle, speed, stone.turn,
    { wind: env.wind, patches: env.patches, sweeping: false });
  const end = path[path.length - 1];
  // Sweep while the unswept slide would stop short of the target (8 px slack so
  // it does not chatter on the last few pixels).
  return end.y > targetY + 8;
}

// Guards in the free-guard zone (for the HUD and the FGZ rule display).
export function guardsOnSheet(stones) {
  return stones.filter(inFreeGuardZone);
}
