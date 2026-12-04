// The screenshot scenes behind ?shot=start|play|discovery|end. Each one plays
// the real rules forward from a fresh world, steered by an autopilot that flies
// like a careful player — it picks the nearest uncharted site, matches its
// speed to the distance, brakes to survey speed, holds E to survey, and scans
// when the next site is far — so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { FIELD, STEP, SURVEY } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 34;
const DISCOVERY_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = 600;

/** The autopilot's speed cap for a given distance to its target. */
function speedCap(distance) {
  return Math.max(38, Math.min(230, distance * 0.6));
}

/** Steer toward (tx, ty) at a speed matched to the distance. */
function flyToward(state, tx, ty, input) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = speedCap(dist);
  const desiredVx = (dx / dist) * cap;
  const desiredVy = (dy / dist) * cap;
  const errX = desiredVx - ship.vx;
  const errY = desiredVy - ship.vy;
  const errMag = Math.hypot(errX, errY);
  if (speed > cap + 40 && errMag < 60) input.brake = true;
  if (errMag > 25) {
    const wantAngle = Math.atan2(errY, errX);
    let diff = wantAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > 0.12) input.right = true;
    else if (diff < -0.12) input.left = true;
    else input.thrust = true;
    if (Math.abs(diff) < 0.5) input.thrust = true;
  }
  return input;
}

function autopilot(state, lastScan) {
  const ship = state.ship;
  const input = {
    thrust: false, left: false, right: false, brake: false,
    survey: false, scan: false, navX: 0, navY: 0, navActive: false,
  };
  // Fuel management: when the tank runs low mid-survey, fly home, dock until
  // nearly full, then resume. Docking refuels and repairs at the station.
  const station = state.planets[0];
  const stationDist = Math.hypot(station.x - ship.x, station.y - ship.y);
  if (state.fuel < 38 && state.surveyedCount < 7 && !state.docked) {
    if (stationDist < 78) return { ...input, brake: true }; // drift in and dock
    return flyToward(state, station.x, station.y, input);
  }
  if (state.docked && state.fuel < 92) return { ...input, brake: true };
  let target = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.kind === 'station' || planet.surveyed) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d < bestDist) { bestDist = d; target = planet; }
  }
  if (target === null) {
    target = state.planets[0]; // all surveyed: fly home to the station
    bestDist = Math.hypot(target.x - ship.x, target.y - ship.y);
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  const inRange = bestDist < target.radius + SURVEY.range;
  // Survey when close and slow; brake down to survey speed first.
  if (target.kind !== 'station' && inRange) {
    if (speed < SURVEY.maxSpeed) input.survey = true;
    else input.brake = true;
    return input;
  }
  // Fly toward the target at a speed matched to the distance.
  flyToward(state, target.x, target.y, input);
  // Scan once in a while when the next site is far away.
  if (state.scanCooldown === 0 && state.time - lastScan > 9 && bestDist > 220 && state.fuel > 10) {
    input.scan = true;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, discovery or end; any other
 * name is start) and return the screen to draw over it and the best score.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, {}, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'discovery' ? DISCOVERY_LIMIT_SECONDS : PLAY_SECONDS;
  const wantSurveyed = name === 'discovery' ? 4 : 0;
  let lastScan = -100;
  for (let index = 0; index < limit / STEP; index += 1) {
    const input = autopilot(world.state, lastScan);
    if (input.scan) lastScan = world.state.time;
    const events = world.step(STEP, input, false);
    if (name === 'discovery' && world.state.surveyedCount >= wantSurveyed) break;
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const state = world.state;
  if (state.status === 'won') return { screen: SCREEN_WIN, best: state.credits };
  if (state.status === 'lost') return { screen: SCREEN_OVER, best: state.credits };
  return { screen: SCREEN_PLAY, best: state.credits };
}
