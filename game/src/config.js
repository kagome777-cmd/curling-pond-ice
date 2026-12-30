// config.js — every tunable constant for Pond Ice, in one place.
// The sheet is drawn vertically: the hack sits at the bottom, the house at the top.

export const VIEW = { width: 1280, height: 900 };

// Sheet geometry (top-down view). The pond is bigger than the sheet; the sheet is the
// cleared ice in the middle of it.
export const SHEET = {
  left: 410, right: 870, top: 60, bottom: 860,
  // Centre line runs down the middle of the sheet.
  centreX: 640,
  // House (tee) centre and ring radii.
  houseX: 640, houseY: 170,
  ringOuter: 72, ringMid: 48, ringInner: 26, button: 10,
  // Back line (stones past it are out) and hog lines.
  backLineY: 108,
  farHogY: 300,
  nearHogY: 690,
  // Hack (where stones are thrown from).
  hackY: 800,
  // Free-guard zone: between the far hog line and the house rings.
  fgzTop: 242, fgzBottom: 300,
};

export const STONE = {
  radius: 13,
  // How fast a stone must still be moving to count as sliding.
  stopSpeed: 4,
};

// Physics, in px and seconds. A draw from the hack to the button travels ~630 px.
export const PHYSICS = {
  // Friction deceleration on clean ice.
  iceDecel: 26,
  // Extra deceleration while a stone crosses a snow patch.
  snowDecel: 62,
  // Friction while the sweepers are working (sweeping makes the stone run longer
  // and curl less — the two real effects of sweeping).
  sweepDecel: 12,
  // Lateral acceleration from curl, at full speed, per turn direction.
  curlAccel: 9,
  // Lateral acceleration from wind, per unit of wind strength (0–10).
  windAccel: 2.4,
  // Restitution of stone-on-stone collisions.
  restitution: 0.86,
  // Initial speed for a power of 0..100: v = 100 + power * 5.2 (100..620 px/s).
  speedBase: 100,
  speedPerPower: 5.2,
};

// Wind: strength 0–10, gusts come and go. Direction is mostly across the sheet
// (a crosswind bends the line sideways, which the player must read and allow for).
export const WEATHER = {
  minStrength: 1,
  maxStrength: 6,
  gustMax: 9,
  gustSeconds: 2.5,
  calmSeconds: 6,
  // Snow patches per end (seeded).
  patchesPerEnd: 4,
  patchRadiusMin: 26,
  patchRadiusMax: 52,
};

export const RULES = {
  endsPerMatch: 8,
  stonesPerTeamPerEnd: 8,
  // A guard in the free-guard zone may not be removed before this many stones
  // have been thrown in the end (real free-guard-zone rule, simplified).
  fgzProtectedUntilStones: 5,
};

export const TEAMS = {
  red: { name: 'RED', colour: '#d6262c', dark: '#8f1418', handle: '#7a0e12' },
  yellow: { name: 'YELLOW', colour: '#f2b705', dark: '#a67c00', handle: '#8a6500' },
};

// Weight labels for the power meter, by initial speed.
export function weightLabel(speed) {
  if (speed < 175) return 'HACK WEIGHT';
  if (speed < 265) return 'DRAW';
  if (speed < 380) return 'NORMAL';
  if (speed < 480) return 'TAKEOUT';
  return 'PEEL';
}
