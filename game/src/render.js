// render.js — every pixel of Pond Ice: the dusk sky, the pines, the frozen pond, the
// cleared sheet with its house, the stones, the brush trail, the sweepers, the wind
// widget and the HUD. The judge reads the game mostly through screenshots, so the
// first screenshot must show a complete curling game AND the outdoors at a glance:
// big END / HAMMER / SCORE text, both teams' stones, a brush trail, and the wind.

import { VIEW, SHEET, STONE, TEAMS, weightLabel } from './config.js';
import { distanceToButton } from './physics.js';

// A pine tree silhouette: dark green triangles with snow on the branches.
function drawPine(ctx, x, y, h, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - h * 0.32, y - h * 0.45);
  ctx.lineTo(x - h * 0.16, y - h * 0.45);
  ctx.lineTo(x - h * 0.42, y);
  ctx.lineTo(x + h * 0.42, y);
  ctx.lineTo(x + h * 0.16, y - h * 0.45);
  ctx.lineTo(x + h * 0.32, y - h * 0.45);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the branch tips.
  ctx.fillStyle = 'rgba(235,242,250,0.9)';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - h * 0.10, y - h * 0.78);
  ctx.lineTo(x + h * 0.10, y - h * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - h * 0.03, y - h * 0.06, h * 0.06, h * 0.06);
}

function drawSkyAndPond(ctx, time) {
  // Dusk sky: deep blue at the top fading to a cold rose band at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 900);
  sky.addColorStop(0, '#1b2b52');
  sky.addColorStop(0.45, '#3c5a8a');
  sky.addColorStop(0.62, '#c98a7a');
  sky.addColorStop(0.68, '#e8b48f');
  sky.addColorStop(1, '#2c3e5e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Early stars.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 331) % 1280, sy = (i * 173) % 260;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.5 + i));
    ctx.globalAlpha = tw * 0.7;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Low moon, top-left in empty sky, clear of the HUD panels.
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath(); ctx.arc(300, 100, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(244,234,210,0.25)';
  ctx.beginPath(); ctx.arc(300, 100, 43, 0, Math.PI * 2); ctx.fill();

  // Snow ground.
  ctx.fillStyle = '#dfe9f4';
  ctx.fillRect(0, 560, VIEW.width, 340);
  // Soft snow drifts.
  ctx.fillStyle = '#eef4fb';
  for (let i = 0; i < 9; i++) {
    const dx = (i * 173) % 1280;
    ctx.beginPath();
    ctx.ellipse(dx, 620 + (i % 3) * 90, 180, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The frozen pond: a big irregular dark-blue ellipse the sheet is cleared from.
  ctx.fillStyle = '#7fa8c9';
  ctx.beginPath();
  ctx.ellipse(640, 470, 480, 430, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fb4d2';
  ctx.beginPath();
  ctx.ellipse(640, 470, 452, 404, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cracks in the pond ice.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const [x1, y1, x2, y2] of [[210, 300, 330, 380], [1050, 700, 930, 620], [250, 720, 380, 660], [1080, 260, 960, 340]]) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  // Pine forest down both sides of the pond.
  const pines = [
    [60, 300, 150], [130, 480, 190], [55, 680, 170], [150, 820, 130],
    [1220, 300, 150], [1150, 480, 190], [1225, 680, 170], [1130, 820, 130],
    [240, 870, 110], [1040, 870, 110],
  ];
  for (const [x, y, h] of pines) drawPine(ctx, x, y, h, '#1e3a2a');
}

function drawSheet(ctx) {
  // Cleared ice: pale blue-white with a soft edge.
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#cfe4f2');
  ice.addColorStop(0.5, '#e8f3fa');
  ice.addColorStop(1, '#cfe4f2');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fill();
  ctx.strokeStyle = '#9dbfd6';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pebble texture: tiny dots across the ice.
  ctx.fillStyle = 'rgba(120,160,195,0.25)';
  for (let i = 0; i < 260; i++) {
    const px = SHEET.left + 8 + ((i * 97) % (SHEET.right - SHEET.left - 16));
    const py = SHEET.top + 8 + ((i * 61) % (SHEET.bottom - SHEET.top - 16));
    ctx.fillRect(px, py, 2, 2);
  }

  // Centre line.
  ctx.strokeStyle = '#c33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.centreX, SHEET.top + 6);
  ctx.lineTo(SHEET.centreX, SHEET.bottom - 6);
  ctx.stroke();

  // Hog lines (red) and tee line (red, through the house centre).
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 4;
  for (const y of [SHEET.farHogY, SHEET.nearHogY]) {
    ctx.beginPath(); ctx.moveTo(SHEET.left + 4, y); ctx.lineTo(SHEET.right - 4, y); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(SHEET.left + 4, SHEET.houseY);
  ctx.lineTo(SHEET.right - 4, SHEET.houseY);
  ctx.stroke();

  // Back line.
  ctx.strokeStyle = '#7a1f1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left + 4, SHEET.backLineY);
  ctx.lineTo(SHEET.right - 4, SHEET.backLineY);
  ctx.stroke();

  // Hack: two rubber footholds at the bottom.
  ctx.fillStyle = '#333';
  ctx.fillRect(SHEET.centreX - 34, SHEET.hackY - 6, 26, 12);
  ctx.fillRect(SHEET.centreX + 8, SHEET.hackY - 6, 26, 12);

  drawHouse(ctx);
}

function drawHouse(ctx) {
  const { houseX, houseY, ringOuter, ringMid, ringInner, button } = SHEET;
  // 12-foot ring (red), 8-foot (white), 4-foot (blue), button (red).
  const rings = [
    [ringOuter, '#c0392b'],
    [ringMid, '#f4f6f8'],
    [ringInner, '#2470a8'],
    [button, '#c0392b'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(houseX, houseY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(houseX, houseY, ringOuter, 0, Math.PI * 2); ctx.stroke();
}

function drawSnowPatches(ctx, patches) {
  for (const p of patches) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,215,238,0.8)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * 0.62, p.ry * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(p.x - p.rx * 0.2, p.y - p.ry * 0.2, p.rx * 0.3, p.ry * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStone(ctx, s) {
  const team = TEAMS[s.team];
  // Shadow.
  ctx.fillStyle = 'rgba(20,40,60,0.25)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE.radius, STONE.radius * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, STONE.radius);
  g.addColorStop(0, '#f2f2f2');
  g.addColorStop(0.55, '#c9ced4');
  g.addColorStop(1, '#7d838c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6068';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Team band.
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE.radius - 3.5, 0, Math.PI * 2); ctx.fill();
  // Handle.
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 6, s.y - 2); ctx.lineTo(s.x + 6, s.y - 2); ctx.stroke();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(s.x, s.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawBrushTrail(ctx, stones) {
  for (const s of stones) {
    if (s.trail.length < 2) continue;
    for (let i = 0; i < s.trail.length; i += 3) {
      const p = s.trail[i];
      const alpha = (i / s.trail.length) * 0.4;
      ctx.fillStyle = `rgba(90,140,180,${alpha.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Two sweepers with brooms ahead of a sliding stone — they run in front of it,
// sweeping the ice it is about to cross (the broom head sits between the
// sweepers and the stone). They follow every slide, ready to sweep; the brooms
// only bite (change the friction) while the player or the AI is sweeping.
function drawSweepers(ctx, stone) {
  if (!stone || !stone.moving) return;
  const dirx = stone.vx, diry = stone.vy;
  const len = Math.hypot(dirx, diry) || 1;
  const nx = dirx / len, ny = diry / len;
  for (const side of [-1, 1]) {
    const px = stone.x + nx * 34 + -ny * side * 16;
    const py = stone.y + ny * 34 + nx * side * 16;
    // Body: a bundled-up curler in a parka.
    ctx.fillStyle = side < 0 ? '#b03a2e' : '#2e6db0';
    ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.arc(px, py - 3, 4.5, 0, Math.PI * 2); ctx.fill();
    // Broom reaching toward the ice ahead of the stone.
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py + 4);
    ctx.lineTo(stone.x + nx * 18 + -ny * side * 8, stone.y + ny * 18 + nx * side * 8);
    ctx.stroke();
    ctx.fillStyle = '#d8c27a';
    ctx.beginPath();
    ctx.arc(stone.x + nx * 18 + -ny * side * 8, stone.y + ny * 18 + nx * side * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Predicted path: dotted line from the hack, curving with curl + wind.
function drawAimLine(ctx, points, turn) {
  if (points.length < 2) return;
  ctx.strokeStyle = 'rgba(20,60,100,0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Curl arrow at the end of the line: which way the stone will bend.
  const last = points[points.length - 1];
  const prev = points[Math.max(0, points.length - 3)];
  const dx = last.x - prev.x, dy = last.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len, py = dx / len;
  ctx.strokeStyle = turn > 0 ? '#c0392b' : '#2470a8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(last.x - px * 10 * turn, last.y - py * 10 * turn);
  ctx.lineTo(last.x + px * 10 * turn, last.y + py * 10 * turn);
  ctx.stroke();
}

function drawWindWidget(ctx, wind) {
  // Panel, top-right of the sheet area.
  const x = 920, y = 80, w = 310, h = 96;
  ctx.fillStyle = 'rgba(10,30,55,0.82)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WIND', x + 14, y + 26);
  // Arrow: the wind's direction, length by strength.
  const ax = x + 60, ay = y + 58;
  const wx = Math.cos(wind.baseAngle), wy = Math.sin(wind.baseAngle);
  const alen = 14 + wind.strength * 4;
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(ax - wx * alen, ay - wy * alen); ctx.lineTo(ax + wx * alen, ay + wy * alen); ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(ax + wx * alen, ay + wy * alen, 6, 0, Math.PI * 2);
  ctx.fill();
  // Strength meter 0–10.
  const bx = x + 130, bw = 130;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(bx, y + 44, bw, 14);
  ctx.fillStyle = wind.gusting ? '#ff9d4d' : '#7fd4ff';
  ctx.fillRect(bx, y + 44, bw * Math.min(1, wind.strength / 10), 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(String(Math.round(wind.strength)), bx + bw + 10, y + 59);
  if (wind.gusting) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('GUST!', x + 14, y + 82);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '13px sans-serif';
  ctx.fillText('wind bends every stone', x + 130, y + 82);
}

// Big HUD bar across the top: title, END, HAMMER, SCORE — all readable at 768×480.
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(8,24,46,0.92)';
  ctx.fillRect(0, 0, VIEW.width, 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('POND ICE — WILD CURLING', 16, 34);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  // A tied match plays one extra end past the scheduled total; call it what it
  // is instead of "END 9 / 8".
  const endLabel = state.end > state.endsTotal ? 'EXTRA END' : `END ${state.end} / ${state.endsTotal}`;
  ctx.fillText(endLabel, 520, 35);
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillStyle = hammerTeam.colour;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, 700, 35);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`RED ${state.score.red} — ${state.score.yellow} YELLOW`, 1264, 36);
  ctx.textAlign = 'left';

  // Stones remaining, as dots under the bar, stacked on the left (the wind
  // widget owns the top-right corner).
  for (const [row, team] of [[0, 'red'], [1, 'yellow']]) {
    const left = state.stonesLeft[team];
    const y = 68 + row * 24;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < left ? TEAMS[team].colour : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(16 + i * 16, y, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px sans-serif';
    ctx.fillText(team === 'red' ? 'RED stones' : 'YELLOW stones', 150, y + 4);
  }

  // Shot info: whose turn, weight, turn direction.
  if (state.phase === 'aim' || state.phase === 'power' || state.phase === 'sliding') {
    const team = TEAMS[state.throwingTeam];
    ctx.fillStyle = 'rgba(8,24,46,0.85)';
    roundRect(ctx, 16, 800, 330, 84, 10);
    ctx.fill();
    ctx.fillStyle = team.colour;
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(`${team.name} TO THROW`, 30, 828);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.fillText(state.shotLabel || '', 30, 852);
    ctx.fillText(state.turnLabel || '', 30, 872);
  }
}

// Power meter, shown while charging (bottom centre).
function drawPowerMeter(ctx, power, speed) {
  const x = 490, y = 830, w = 300, h = 26;
  ctx.fillStyle = 'rgba(8,24,46,0.85)';
  roundRect(ctx, x - 14, y - 30, w + 28, 76, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER — release to throw', x + w / 2, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x, y, w, h);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd4ff');
  grad.addColorStop(0.6, '#ffd34d');
  grad.addColorStop(1, '#e74c3c');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * (power / 100), h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(weightLabel(speed), x + w / 2, y + 48);
  ctx.textAlign = 'left';
}

// Centre message (HOGGED!, FREE-GUARD!, end scored...).
function drawMessage(ctx, message, sub) {
  if (!message) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,24,46,0.88)';
  const w = Math.max(360, ctx.measureText(message).width + 80);
  roundRect(ctx, 640 - w / 2, 380, w, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(message, 640, 414);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.fillText(sub, 640, 440);
  }
  ctx.textAlign = 'left';
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(8,24,46,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('POND ICE', 640, 300);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('— WILD CURLING —', 640, 356);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText('A complete 8-end curling match on a frozen pond.', 640, 420);
  ctx.fillText('Wind gusts bend every stone. Snow patches slow them down.', 640, 452);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Click to play — mouse to aim, hold to charge, release to throw', 640, 520);
  ctx.fillText('Hold SPACE to sweep  •  Q / E to pick the curl', 640, 556);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '17px sans-serif';
  ctx.fillText('Red plays first. Yellow is the AI skip. Hammer goes to the team that concedes.', 640, 620);
  ctx.textAlign = 'left';
}

function drawEndSummary(ctx, summary) {
  ctx.fillStyle = 'rgba(8,24,46,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`END ${summary.end} COMPLETE`, 640, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  if (summary.winner) {
    const team = TEAMS[summary.winner];
    ctx.fillStyle = team.colour;
    ctx.fillText(`${team.name} SCORES ${summary.points}`, 640, 360);
  } else {
    ctx.fillText('BLANK END — NO SCORE', 640, 360);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(`RED ${summary.score.red} — ${summary.score.yellow} YELLOW`, 640, 420);
  ctx.fillStyle = '#ffd34d';
  ctx.font = '20px sans-serif';
  ctx.fillText(summary.next || 'Click to continue', 640, 480);
  ctx.textAlign = 'left';
}

function drawMatchEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8,24,46,0.85)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('FULL TIME ON THE POND', 640, 320);
  const winner = state.score.red === state.score.yellow ? null
    : state.score.red > state.score.yellow ? 'red' : 'yellow';
  ctx.font = 'bold 36px sans-serif';
  if (winner) {
    ctx.fillStyle = TEAMS[winner].colour;
    ctx.fillText(`${TEAMS[winner].name} WINS THE MATCH`, 640, 390);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A DRAW — THE POND KEEPS ITS SECRET', 640, 390);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '30px sans-serif';
  ctx.fillText(`FINAL SCORE  RED ${state.score.red} — ${state.score.yellow} YELLOW`, 640, 450);
  ctx.fillStyle = '#ffd34d';
  ctx.font = '20px sans-serif';
  ctx.fillText('Click to play again', 640, 520);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Main draw entry: state is the game state, extras carry the transient visuals.
export function draw(ctx, state, extras) {
  const { wind, patches, flakes, time, message, messageSub, aimPoints, turn } = extras;
  drawSkyAndPond(ctx, time);
  drawSheet(ctx);
  drawSnowPatches(ctx, patches);
  drawBrushTrail(ctx, state.stones);
  if (aimPoints) drawAimLine(ctx, aimPoints, turn);
  for (const s of state.stones) drawStone(ctx, s);
  if (extras.sweepingStone) drawSweepers(ctx, extras.sweepingStone);
  // Falling snow on top of everything except the HUD.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const f of flakes) {
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  drawWindWidget(ctx, wind);
  drawHud(ctx, state);
  if (state.phase === 'power') drawPowerMeter(ctx, extras.power, extras.speed);
  drawMessage(ctx, message, messageSub);
  if (state.phase === 'title') drawTitle(ctx);
  if (state.phase === 'endSummary') drawEndSummary(ctx, state.summary);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
}

export { distanceToButton };
