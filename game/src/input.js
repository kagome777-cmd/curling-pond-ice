// input.js — mouse and keyboard for one player: aim with the mouse, hold to charge
// power, release to throw, hold SPACE (or the mouse) to sweep. Q / E pick the turn
// (which way the stone curls). Arrow keys fine-tune the aim.

import { SHEET, PHYSICS } from './config.js';

export function createInput(canvas) {
  const input = {
    mouseX: SHEET.centreX, mouseY: SHEET.hackY - 200,
    mouseDown: false, // held while charging power
    sweepKey: false,  // SPACE held
    keys: {},
    // Aim angle, set from the mouse position relative to the hack.
    aimAngle: 0,
    // Power 0..100 while charging.
    power: 0, charging: false,
    // Turn: +1 curls right, -1 curls left. Default: in-turn (right).
    turn: 1,
    // Set by the game when a shot is released: { angle, power, turn }.
    releasedShot: null,
  };

  function updateAim() {
    const dx = input.mouseX - SHEET.centreX;
    const dy = SHEET.hackY - input.mouseY;
    input.aimAngle = Math.atan2(dx, Math.max(60, dy));
    // Clamp the aim so the stone stays on the sheet.
    input.aimAngle = Math.max(-0.42, Math.min(0.42, input.aimAngle));
  }

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    updateAim();
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    input.mouseDown = true;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button !== 0) return;
    if (input.mouseDown && input.charging) {
      input.releasedShot = {
        angle: input.aimAngle,
        power: input.power,
        turn: input.turn,
      };
    }
    input.mouseDown = false;
    input.charging = false;
    input.power = 0;
  });

  window.addEventListener('keydown', (e) => {
    input.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') { input.sweepKey = true; e.preventDefault(); }
    if (e.key.toLowerCase() === 'q') input.turn = -1;
    if (e.key.toLowerCase() === 'e') input.turn = 1;
    if (e.key === 'ArrowLeft') input.aimAngle = Math.max(-0.42, input.aimAngle - 0.008);
    if (e.key === 'ArrowRight') input.aimAngle = Math.min(0.42, input.aimAngle + 0.008);
  });

  window.addEventListener('keyup', (e) => {
    input.keys[e.key.toLowerCase()] = false;
    if (e.key === ' ') input.sweepKey = false;
  });

  // Called every frame while aiming: if the mouse is held, charge the power meter.
  // Power fills 0→100 in about 1.4 s and holds at 100.
  input.update = function update(dt, phase) {
    if ((phase === 'aim' || phase === 'power') && input.mouseDown) {
      input.charging = true;
      input.power = Math.min(100, input.power + dt * 72);
    }
  };

  input.shotSpeed = function shotSpeed() {
    return PHYSICS.speedBase + input.power * PHYSICS.speedPerPower;
  };

  // Sweeping while a stone slides: SPACE, or the mouse held down.
  input.isSweeping = function isSweeping(phase) {
    return phase === 'sliding' && (input.sweepKey || input.mouseDown);
  };

  // Forget any button held before the current phase began. A mouse held over
  // from sweeping (sliding), from the click that started the match, or from
  // the click that advanced past an end summary must NOT start a power charge
  // in the aim phase: without this, releasing that stale hold throws the next
  // stone the moment the player lets go. Call it on every transition into
  // 'aim'; a fresh mousedown after the transition charges normally.
  input.clearMouse = function clearMouse() {
    input.mouseDown = false;
    input.charging = false;
    input.power = 0;
    input.releasedShot = null;
  };

  return input;
}
