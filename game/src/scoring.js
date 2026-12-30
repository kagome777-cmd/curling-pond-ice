// scoring.js — end scoring, hammer, and match state. Pure functions over the stone
// list so the tests can score a board without running the game.

import { SHEET } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

// Score one end: the team with the stone closest to the button scores one point per
// stone that is closer than the opponent's closest stone. Only stones in the house
// can score. Returns { red, yellow } (points scored this end) and the winning team.
export function scoreEnd(stones) {
  const reds = stones.filter(s => s.team === 'red' && inHouse(s));
  const yellows = stones.filter(s => s.team === 'yellow' && inHouse(s));
  if (reds.length === 0 && yellows.length === 0) return { red: 0, yellow: 0, winner: null };
  const closestRed = reds.length ? Math.min(...reds.map(distanceToButton)) : Infinity;
  const closestYellow = yellows.length ? Math.min(...yellows.map(distanceToButton)) : Infinity;
  if (closestRed === closestYellow) return { red: 0, yellow: 0, winner: null };
  if (closestRed < closestYellow) {
    const n = reds.filter(s => distanceToButton(s) < closestYellow).length;
    return { red: n, yellow: 0, winner: 'red' };
  }
  const n = yellows.filter(s => distanceToButton(s) < closestRed).length;
  return { red: 0, yellow: n, winner: 'yellow' };
}

// The hammer (last stone) goes to the team that did NOT score the previous end.
// A blank end keeps the hammer with the team that had it.
export function nextHammer(lastWinner, hammer) {
  if (!lastWinner) return hammer;
  return lastWinner === 'red' ? 'yellow' : 'red';
}

// Who throws first in an end: the team WITHOUT the hammer.
export function firstThrower(hammer) {
  return hammer === 'red' ? 'yellow' : 'red';
}

// Order of throws in an end: alternating, starting with the non-hammer team.
export function throwOrder(hammer, stonesPerTeam) {
  const first = firstThrower(hammer);
  const second = first === 'red' ? 'yellow' : 'red';
  const order = [];
  for (let i = 0; i < stonesPerTeam; i++) {
    order.push(first, second);
  }
  return order;
}

// Distance from a stone to the button, for the HUD ("closest stone" readout).
export function closestStone(stones, team) {
  const mine = stones.filter(s => s.team === team && inHouse(s));
  if (!mine.length) return null;
  return Math.min(...mine.map(distanceToButton));
}

export { SHEET };
