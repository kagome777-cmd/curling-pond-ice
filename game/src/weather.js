// weather.js — the pond's weather: wind gusts that bend stones, snow patches that
// slow them, and ambient snowfall. All of it is seeded per end so a demo game replays
// exactly. Wind is the named mechanic of Pond Ice: it must be VISIBLE (arrow + meter)
// and FELT (a real lateral force on every sliding stone).

import { SHEET, WEATHER } from './config.js';

// Wind state: direction mostly across the sheet (angle near horizontal), strength 0–10.
// strengthNow moves toward a target; gusts spike the target for a few seconds.
export function createWind(rng) {
  const dirSign = rng() < 0.5 ? -1 : 1;
  return {
    // Base direction: across the sheet, slightly up or down the sheet.
    baseAngle: dirSign * (Math.PI / 2) + (rng() - 0.5) * 0.5,
    strength: WEATHER.minStrength + rng() * 2,
    target: WEATHER.minStrength + rng() * 2,
    gustTimer: 2 + rng() * 3,
    gusting: false,
    gustLeft: 0,
  };
}

export function updateWind(wind, dt, rng) {
  wind.gustTimer -= dt;
  if (wind.gustTimer <= 0) {
    if (wind.gusting) {
      wind.gusting = false;
      wind.target = WEATHER.minStrength + rng() * 2;
      wind.gustTimer = WEATHER.calmSeconds * (0.7 + rng() * 0.6);
    } else {
      wind.gusting = true;
      wind.target = WEATHER.maxStrength + rng() * (WEATHER.gustMax - WEATHER.maxStrength);
      wind.gustLeft = WEATHER.gustSeconds * (0.8 + rng() * 0.5);
      wind.gustTimer = wind.gustLeft;
      // A gust can swing the direction a little, so the player must re-read it.
      wind.baseAngle += (rng() - 0.5) * 0.35;
    }
  }
  // Ease the strength toward its target so gusts ramp up and die away.
  const rate = wind.gusting ? 1.6 : 0.7;
  wind.strength += (wind.target - wind.strength) * Math.min(1, rate * dt);
}

// Wind acceleration vector (px/s^2) applied to a sliding stone.
// Direction matches the displayed arrow and the design: baseAngle near ±π/2
// blows ACROSS the sheet (sideways), with only a small up/down component from
// the ±0.25 rad wobble. The old (cos, sin) form blew mostly ALONG the sheet —
// a tailwind gust mid-slide then added ~100 px of travel and every draw
// overshot the back line, while the arrow pointed sideways and promised
// otherwise. Across-sheet wind bends the line (which the aim can solve for);
// along-sheet wind only corrupts the weight, which no aim can fix.
export function windAccel(wind) {
  const s = wind.strength;
  return { x: Math.sin(wind.baseAngle) * s, y: -Math.cos(wind.baseAngle) * s };
}

// Snow patches: seeded ellipses on the sheet. A stone crossing one loses speed fast
// (extra friction) and gets a tiny random sideways nudge — like real snow on pond ice.
export function createSnowPatches(rng, endNumber) {
  const patches = [];
  const n = WEATHER.patchesPerEnd;
  for (let i = 0; i < n; i++) {
    const x = SHEET.left + 50 + rng() * (SHEET.right - SHEET.left - 100);
    // Keep patches in the throwing lane (between the hog lines), never on the house.
    const y = SHEET.farHogY + 40 + rng() * (SHEET.nearHogY - SHEET.farHogY - 80);
    patches.push({
      x, y,
      rx: WEATHER.patchRadiusMin + rng() * (WEATHER.patchRadiusMax - WEATHER.patchRadiusMin),
      ry: (WEATHER.patchRadiusMin + rng() * (WEATHER.patchRadiusMax - WEATHER.patchRadiusMin)) * 0.7,
      seed: endNumber * 100 + i,
    });
  }
  return patches;
}

export function onSnowPatch(patches, x, y) {
  for (const p of patches) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy <= 1) return p;
  }
  return null;
}

// Ambient snowfall particles (visual only — they never touch the physics).
export function createSnowfall(rng, count) {
  const flakes = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: rng() * 1280, y: rng() * 900,
      r: 1 + rng() * 2.2, speed: 18 + rng() * 30, drift: (rng() - 0.5) * 14,
      phase: rng() * Math.PI * 2,
    });
  }
  return flakes;
}

export function updateSnowfall(flakes, dt, time) {
  for (const f of flakes) {
    f.y += f.speed * dt;
    f.x += (f.drift + Math.sin(time * 0.7 + f.phase) * 8) * dt;
    if (f.y > 905) { f.y = -5; f.x = Math.random() * 1280; }
    if (f.x < -5) f.x = 1285;
    if (f.x > 1285) f.x = -5;
  }
}
