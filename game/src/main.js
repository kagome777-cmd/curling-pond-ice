// main.js — Pond Ice game loop and state machine.
// Phases: title → aim → power → sliding → resolving → (aim | endSummary) → matchEnd.
// Demo mode (?demo=1) plays AI vs AI with a fixed seed; ?ff=<seconds> fast-forwards
// the simulation at load so screenshots show real played-through states;
// ?hold=aim|end|slide freezes the game at that phase for a staged screenshot.
// 'slide' freezes mid-slide with the stone partway up the sheet (sweepers
// working when the AI is sweeping).

import { VIEW, SHEET, STONE, PHYSICS, RULES, TEAMS, weightLabel } from './config.js';
import { mulberry32 } from './rng.js';
import { createWind, updateWind, createSnowPatches, createSnowfall, updateSnowfall } from './weather.js';
import { makeStone, stepStone, collideAll, predictPath, distanceToButton, inHouse, inFreeGuardZone, stoneSpeed } from './physics.js';
import { scoreEnd, nextHammer, throwOrder } from './scoring.js';
import { pickShot, aiWantsSweep } from './ai-skip.js';
import { createInput } from './input.js';
import { draw } from './render.js';
import { createSound } from './sound.js';

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1';
const FF_SECONDS = Math.min(600, Math.max(0, Number(params.get('ff') || 0)));
const HOLD = params.get('hold') || ''; // 'aim' | 'end' | ''
// The hold only engages once this much simulated time has passed, so a staged
// shot freezes mid-game (stones on the sheet) instead of at the first aim.
const HOLD_AFTER = Math.max(0, Number(params.get('holdAfter') || 0));
const TIME_SCALE = Math.min(8, Math.max(1, Number(params.get('speed') || 1)));
const SEED = Number(params.get('seed') || (DEMO ? 20261230 : (Date.now() % 2147483647)));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sound = createSound();

const game = {
  phase: 'title',
  end: 1,
  endsTotal: RULES.endsPerMatch,
  extraEnd: false,
  stones: [],
  order: [],
  stonesThrown: 0,
  throwingTeam: 'red',
  hammer: 'red',
  score: { red: 0, yellow: 0 },
  stonesLeft: { red: 8, yellow: 8 },
  wind: null,
  patches: [],
  flakes: [],
  rng: mulberry32(SEED),
  time: 0,
  delivered: null,       // the stone currently sliding (or just thrown)
  deliveredTeam: null,
  guardSnapshot: [],     // opponent guards before the shot (free-guard rule)
  stonesThrownBefore: 0,
  aiThink: 0,            // seconds until the AI throws
  aiShot: null,          // the AI's chosen shot (drawn as the aim line when held)
  pendingShot: null,     // a human shot released this frame
  sweeping: false,
  swishTimer: 0,
  message: '',
  messageSub: '',
  messageTimer: 0,
  summary: null,
  frozen: false,
  shotLabel: '',
  turnLabel: '',
  // Diagnostics (exposed via window.__pond): why stones leave the sheet.
  stats: { out: 0, hogged: 0, fgzRestored: 0 },
};

function setMessage(text, sub = '', seconds = 2.5) {
  game.message = text;
  game.messageSub = sub;
  game.messageTimer = seconds;
}

function startEnd(endNumber) {
  game.end = endNumber;
  game.stones = [];
  game.order = throwOrder(game.hammer, RULES.stonesPerTeamPerEnd);
  game.stonesThrown = 0;
  game.stonesLeft = { red: 8, yellow: 8 };
  game.rng = mulberry32(SEED + endNumber * 7919);
  game.wind = createWind(game.rng);
  game.patches = createSnowPatches(game.rng, endNumber);
  game.delivered = null;
  game.aiShot = null;
  game.phase = 'aim';
  game.throwingTeam = game.order[0];
  game.aiThink = DEMO ? 0.4 : 0.9;
  // A button held over from the title click or the end-summary click must not
  // start charging the first stone of this end (see input.clearMouse).
  input.clearMouse();
  setMessage('', '');
}

function startMatch() {
  game.score = { red: 0, yellow: 0 };
  game.hammer = 'red';
  game.extraEnd = false;
  startEnd(1);
}

function throwStone(team, angle, speed, turn) {
  const s = makeStone(team, SHEET.centreX, SHEET.hackY);
  s.vx = Math.sin(angle) * speed;
  s.vy = -Math.cos(angle) * speed;
  s.turn = turn;
  s.moving = true;
  game.stones.push(s);
  game.delivered = s;
  game.deliveredTeam = team;
  game.stonesLeft[team]--;
  // Snapshot the opponent's guards for the free-guard-zone rule.
  const opp = team === 'red' ? 'yellow' : 'red';
  game.guardSnapshot = game.stones
    .filter(st => st.team === opp && inFreeGuardZone(st))
    .map(st => ({ stone: st, x: st.x, y: st.y }));
  game.stonesThrownBefore = game.stonesThrown;
  game.stonesThrown++;
  game.phase = 'sliding';
  game.sweeping = false;
}

function resolveShot() {
  // The delivered stone stopped, was hogged, or went out — remove the dead ones.
  const removed = [];
  game.stones = game.stones.filter(s => {
    if (s.removed) { removed.push(s); return false; }
    return true;
  });

  // Free-guard zone: a guard removed by the opponent before the 5th stone of the
  // end is delivered is restored, and the delivered stone is removed.
  if (game.stonesThrownBefore < RULES.fgzProtectedUntilStones - 1 && game.delivered) {
    const restored = [];
    for (const g of game.guardSnapshot) {
      if (!game.stones.includes(g.stone)) {
        const back = makeStone(g.stone.team, g.x, g.y);
        game.stones.push(back);
        restored.push(back);
      }
    }
    if (restored.length > 0) {
      game.stones = game.stones.filter(s => s !== game.delivered);
      game.stats.fgzRestored += restored.length;
      setMessage('FREE-GUARD!', 'The guard goes back — too early to take it out.', 3);
      game.delivered = null;
    }
  }

  if (game.delivered && game.delivered.removed) game.delivered = null;

  // Next throw, or the end is over.
  if (game.stonesThrown >= RULES.stonesPerTeamPerEnd * 2) {
    endEnd();
    return;
  }
  game.throwingTeam = game.order[game.stonesThrown];
  game.phase = 'aim';
  game.aiThink = DEMO ? 0.4 : 0.9;
  game.aiShot = null;
  // A button still held from sweeping the stone that just stopped must not
  // start charging the next stone (see input.clearMouse).
  input.clearMouse();
}

function endEnd() {
  const result = scoreEnd(game.stones);
  game.score.red += result.red;
  game.score.yellow += result.yellow;
  const winner = result.winner;
  const next = nextHammer(winner, game.hammer);
  game.summary = {
    end: game.end,
    winner,
    points: result.red + result.yellow,
    score: { ...game.score },
    next: '',
  };
  // In demo mode the end summary auto-advances after a short pause (there is no
  // one to click); in a human game it waits for a click.
  game.summaryTimer = 2;
  sound.chime();
  if (game.end >= game.endsTotal) {
    if (game.score.red === game.score.yellow && !game.extraEnd) {
      game.extraEnd = true;
      game.summary.next = 'Tied after 8 ends — one extra end decides it. Click to continue.';
      game.phase = 'endSummary';
      game.hammer = next;
      return;
    }
    game.phase = 'matchEnd';
    game.summaryTimer = 3;
    return;
  }
  game.summary.next = 'Click to continue to the next end.';
  game.phase = 'endSummary';
  game.hammer = next;
}

function isAiTurn() {
  return DEMO || game.throwingTeam === 'yellow';
}

function aiThrow() {
  const shot = pickShot(
    {
      stones: game.stones, team: game.throwingTeam,
      stonesThrown: game.stonesThrown, hammer: game.hammer,
      env: { wind: game.wind, patches: game.patches, sweeping: false },
    },
    game.rng,
  );
  game.aiShot = shot;
  if (HOLD === 'aim' && DEMO && game.time >= HOLD_AFTER) {
    // Freeze at the aim phase with the AI's chosen shot drawn as the aim line.
    game.frozen = true;
    return;
  }
  throwStone(game.throwingTeam, shot.angle, shot.speed, shot.turn);
  game.shotLabel = shot.kind === 'takeout' ? 'TAKEOUT' : shot.kind === 'guard' ? 'GUARD' : 'DRAW';
  game.turnLabel = shot.turn > 0 ? 'Curl: right (clockwise)' : 'Curl: left (counter-clockwise)';
}

// Advance past an end summary (human click, or the demo's auto-advance).
function advanceEnd() {
  sound.unlock();
  if (game.extraEnd && game.end >= game.endsTotal) startEnd(game.endsTotal + 1);
  else startEnd(game.end + 1);
}

function update(dt) {
  game.time += dt;
  if (game.wind) updateWind(game.wind, dt, game.rng);
  updateSnowfall(game.flakes, dt, game.time);
  if (game.messageTimer > 0) {
    game.messageTimer -= dt;
    if (game.messageTimer <= 0) { game.message = ''; game.messageSub = ''; }
  }
  if (game.frozen) return;

  input.update(dt, game.phase);

  if (game.phase === 'title') {
    if (input.mouseDown) { sound.unlock(); startMatch(); }
    return;
  }
  if (game.phase === 'matchEnd') {
    if (DEMO) {
      game.summaryTimer -= dt;
      if (game.summaryTimer <= 0) { startMatch(); }
      return;
    }
    if (input.mouseDown) { sound.unlock(); startMatch(); }
    return;
  }
  if (game.phase === 'endSummary') {
    if (HOLD === 'end' && DEMO && game.time >= HOLD_AFTER) { game.frozen = true; return; }
    if (DEMO) {
      game.summaryTimer -= dt;
      if (game.summaryTimer <= 0) { advanceEnd(); }
      return;
    }
    if (input.mouseDown) { advanceEnd(); }
    return;
  }

  if (game.phase === 'aim') {
    if (isAiTurn()) {
      game.aiThink -= dt;
      if (game.aiThink <= 0) aiThrow();
    } else {
      // Human turn: mouse held charges power (phase flips to 'power'); release
      // throws. The mouseup handler captures the released shot.
      if (input.releasedShot) {
        const shot = input.releasedShot;
        input.releasedShot = null;
        sound.unlock();
        throwStone('red', shot.angle, input.shotSpeed(), shot.turn);
        game.shotLabel = weightLabel(input.shotSpeed());
        game.turnLabel = shot.turn > 0 ? 'Curl: right (clockwise)' : 'Curl: left (counter-clockwise)';
      }
      if (input.mouseDown) game.phase = 'power';
    }
    return;
  }

  if (game.phase === 'power') {
    if (!input.mouseDown && input.releasedShot) {
      const shot = input.releasedShot;
      input.releasedShot = null;
      sound.unlock();
      throwStone('red', shot.angle, input.shotSpeed(), shot.turn);
      game.shotLabel = weightLabel(input.shotSpeed());
      game.turnLabel = shot.turn > 0 ? 'Curl: right (clockwise)' : 'Curl: left (counter-clockwise)';
    }
    return;
  }

  if (game.phase === 'sliding') {
    const d = game.delivered;
    if (!d) { resolveShot(); return; }
    // Sweeping: the player holds SPACE/mouse; the AI sweeps its own stone.
    let sweeping = false;
    if (game.deliveredTeam === 'red' && !DEMO) sweeping = input.isSweeping('sliding');
    else if (game.aiShot) sweeping = aiWantsSweep(d, game.aiShot.targetY, { wind: game.wind, patches: game.patches });
    game.sweeping = sweeping;
    if (sweeping) {
      game.swishTimer -= dt;
      if (game.swishTimer <= 0) { sound.swish(); game.swishTimer = 0.55; }
    }
    const env = { wind: game.wind, patches: game.patches, sweeping };
    // Staged screenshot: freeze mid-slide with the stone partway up the sheet.
    // Prefer a moment the sweepers are working (sweeping on); fall back to any
    // mid-sheet moment 60 sim-seconds past the hold time so it always freezes.
    if (HOLD === 'slide' && DEMO && game.time >= HOLD_AFTER && d.moving) {
      const midSheet = d.y < 650 && d.y > 350;
      if (midSheet && (game.sweeping || game.time >= HOLD_AFTER + 60)) {
        game.frozen = true;
        return;
      }
    }
    if (!d.removed) {
      const result = stepStone(d, dt, env);
      if (result === 'out') { d.removed = true; game.stats.out++; setMessage('OUT!', 'The stone left the sheet.', 2); }
      if (result === 'hogged') { d.removed = true; game.stats.hogged++; setMessage('HOGGED!', 'It stopped before the far hog line.', 2); }
    }
    // Other stones only move when hit; resolve collisions between all stones.
    const moving = game.stones.filter(s => s.moving && s !== d && !s.removed);
    for (const s of moving) {
      const r = stepStone(s, dt, { wind: game.wind, patches: game.patches, sweeping: false });
      if (r === 'out') { s.removed = true; game.stats.out++; }
      if (r === 'hogged') { s.removed = true; game.stats.hogged++; }
    }
    const inPlay = game.stones.filter(s => !s.removed);
    if (collideAll(inPlay)) sound.knock(0.4);
    // Stones that left play are gone at once (a hogged stone is removed immediately).
    game.stones = inPlay;
    // All stones at rest → resolve the shot.
    const anyMoving = game.stones.some(s => s.moving);
    if (!anyMoving) resolveShot();
  }
}

function drawFrame() {
  const extras = {
    wind: game.wind || createWind(mulberry32(1)),
    patches: game.patches,
    flakes: game.flakes,
    time: game.time,
    message: game.message,
    messageSub: game.messageSub,
    aimPoints: null,
    turn: input.turn,
    power: input.power,
    speed: input.shotSpeed(),
    sweepingStone: null,
  };
  // Aim line: the player's predicted path (draw weight when not charging), or the
  // AI's chosen shot when held at the aim phase.
  if (game.phase === 'aim' || game.phase === 'power') {
    const env = { wind: extras.wind, patches: game.patches, sweeping: false };
    if (game.aiShot && (DEMO || game.throwingTeam === 'yellow')) {
      extras.aimPoints = predictPath(SHEET.centreX, SHEET.hackY, game.aiShot.angle, game.aiShot.speed, game.aiShot.turn, env);
      extras.turn = game.aiShot.turn;
    } else if (!isAiTurn()) {
      const speed = input.charging ? input.shotSpeed() : Math.sqrt(2 * PHYSICS.iceDecel * (SHEET.hackY - SHEET.houseY)) * 1.03;
      extras.aimPoints = predictPath(SHEET.centreX, SHEET.hackY, input.aimAngle, speed, input.turn, env);
    }
  }
  // Sweepers follow the delivered stone down the ice on every slide (they are
  // part of the scene); the brooms only bite while someone is sweeping.
  if (game.phase === 'sliding' && game.delivered) {
    extras.sweepingStone = game.delivered;
  }
  draw(ctx, game, extras);
}

function loop() {
  const dt = (1 / 60) * TIME_SCALE;
  update(dt);
  drawFrame();
  // Signal to screenshot tooling that the first frame has rendered.
  if (!window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(loop);
}

// Boot.
game.flakes = createSnowfall(mulberry32(SEED ^ 0x5f3a), 90);
// Debug/inspection hook for screenshot tooling (phase, stones, score).
window.__pond = game;
if (DEMO) {
  startMatch();
  // Fast-forward: play the demo at load so the first render is a real played state.
  const steps = Math.floor(FF_SECONDS * 60);
  for (let i = 0; i < steps && !game.frozen; i++) update(1 / 60);
  // If the fast-forward froze the game (hold=aim/end), stay frozen.
  if (game.phase === 'title') startMatch();
} else {
  game.wind = createWind(mulberry32(SEED));
  game.patches = createSnowPatches(mulberry32(SEED + 1), 1);
}
requestAnimationFrame(loop);
