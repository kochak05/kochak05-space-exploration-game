// The game's rules and state, with no drawing and no browser in it: the survey
// ship, the star system, asteroids, fuel and hull, scanning, surveying, the
// discovery log, and winning and losing. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except log strings.
import {
  ASTEROIDS, DOCK, FIELD, FUEL_MAX, FUEL_LOW, HULL_MAX, SCAN, SHIP, SITES,
  STRANDED_SECONDS, SUN, SURVEY, SURVEY_TARGETS,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SURVEY = 2;
export const EVENT_SCAN = 4;
export const EVENT_DOCK = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_FUEL_LOW = 64;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function createWorld(random) {
  const station = SITES[0];
  const ship = { x: station.x + 70, y: station.y, vx: 0, vy: 0, angle: 0, invulnerable: 0 };

  // Planets carry their survey state; surface details are seeded once here.
  const planets = SITES.map((site) => ({
    ...site,
    surveyed: false,
    detail: Array.from({ length: 5 }, () => random()),
  }));

  // Three parallax star layers, denser and dimmer the further back.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 - layer * 22;
    for (let i = 0; i < count; i += 1) {
      stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.6 + random() * (1.6 - layer * 0.4), layer, tw: random() * Math.PI * 2 });
    }
  }
  const nebulas = [
    { x: 180, y: 130, r: 220, color: 0 },
    { x: 1050, y: 620, r: 240, color: 1 },
    { x: 980, y: 90, r: 180, color: 2 },
    { x: 420, y: 640, r: 190, color: 0 },
  ];

  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const speed = ASTEROIDS.minSpeed + random() * (ASTEROIDS.maxSpeed - ASTEROIDS.minSpeed);
    let x = random() * FIELD.width;
    let y = random() * FIELD.height;
    // Keep the spawn clear of the station and the sun.
    if (dist(x, y, station.x, station.y) < 120 || dist(x, y, SUN.x, SUN.y) < 120) { x = 60 + random() * 200; y = 60 + random() * 120; }
    const verts = Array.from({ length: 8 }, (_, k) => ({ a: (k / 8) * Math.PI * 2, r: 0.75 + random() * 0.45 }));
    asteroids.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      verts, rot: random() * Math.PI * 2, rotSpeed: (random() - 0.5) * 0.8,
    });
  }

  const cargo = { Ferum: 0, Kristal: 0, Biomassa: 0, 'Es Bahan Bakar': 0, Artefak: 0 };
  const state = {
    ship, planets, asteroids, stars, nebulas, cargo,
    fuel: FUEL_MAX, hull: HULL_MAX, credits: 0, time: 0,
    surveyedCount: 0, log: [], scanCooldown: 0,
    scanPing: null, scanTargetId: null, surveyTargetId: null, surveyProgress: 0,
    docked: false, strandedTimer: 0, status: 'playing', loseReason: null,
    fuelLowAnnounced: false, thrusting: false,
  };

  function addLog(text) {
    state.log.push({ text, t: state.time });
    if (state.log.length > 6) state.log.shift();
  }

  function reset() {
    ship.x = station.x + 70;
    ship.y = station.y;
    ship.vx = 0; ship.vy = 0; ship.angle = 0; ship.invulnerable = 0;
    for (const planet of planets) planet.surveyed = false;
    for (const key of Object.keys(cargo)) cargo[key] = 0;
    state.fuel = FUEL_MAX;
    state.hull = HULL_MAX;
    state.credits = 0;
    state.time = 0;
    state.surveyedCount = 0;
    state.log = [];
    state.scanCooldown = 0;
    state.scanPing = null;
    state.scanTargetId = null;
    state.surveyTargetId = null;
    state.surveyProgress = 0;
    state.docked = false;
    state.strandedTimer = 0;
    state.status = 'playing';
    state.loseReason = null;
    state.fuelLowAnnounced = false;
    state.thrusting = false;
    addLog('Misi dimulai. Survei 7 situs, lalu kembali ke Pelabuhan.');
    addLog('W/↑ dorong · A/D putar · E survei · Q pindai · klik = navigasi.');
  }

  function nearestUnsurveyed() {
    let best = null;
    let bestDist = Infinity;
    for (const planet of planets) {
      if (planet.kind === 'station' || planet.surveyed) continue;
      const d = dist(ship.x, ship.y, planet.x, planet.y);
      if (d < bestDist) { bestDist = d; best = planet; }
    }
    return best === null ? null : { planet: best, distance: bestDist };
  }

  function damage(amount, events) {
    state.hull = Math.max(0, state.hull - amount);
    ship.invulnerable = 1.2;
    return events | EVENT_HIT;
  }

  function bounceOff(cx, cy, radius, events, damageOnHardHit) {
    const dx = ship.x - cx;
    const dy = ship.y - cy;
    const d = Math.hypot(dx, dy) || 0.001;
    const nx = dx / d;
    const ny = dy / d;
    const minDist = radius + SHIP.radius;
    if (d >= minDist) return events;
    ship.x = cx + nx * minDist;
    ship.y = cy + ny * minDist;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      const impact = -into;
      ship.vx -= 1.5 * into * nx;
      ship.vy -= 1.5 * into * ny;
      if (damageOnHardHit && impact > ASTEROIDS.planetBounceSpeed && ship.invulnerable === 0) {
        addLog(`Benturan keras di ${'permukaan'} — lambung -${ASTEROIDS.planetBounceDamage}.`);
        events = damage(ASTEROIDS.planetBounceDamage, events);
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` is { thrust, left, right, brake, survey, scan,
   * navX, navY, navActive }. With `harmless` set (the title screen's backdrop)
   * asteroids drift and nothing can hurt or score.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (state.scanPing) {
      state.scanPing.age += dt;
      if (state.scanPing.age > 1.2) state.scanPing = null;
    }

    // Asteroids always drift, even on the title screen.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.rotSpeed * dt;
      if (rock.x < -40) rock.x += FIELD.width + 80;
      if (rock.x > FIELD.width + 40) rock.x -= FIELD.width + 80;
      if (rock.y < -40) rock.y += FIELD.height + 80;
      if (rock.y > FIELD.height + 40) rock.y -= FIELD.height + 80;
    }
    if (harmless) return events;
    if (state.status !== 'playing') return events;

    // --- Steering: keyboard rotate, or mouse navigation steers for you. ---
    let wantThrust = input.thrust;
    if (input.navActive) {
      const dx = input.navX - ship.x;
      const dy = input.navY - ship.y;
      const targetAngle = Math.atan2(dy, dx);
      let diff = targetAngle - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-1, Math.min(1, diff * 2.2));
      ship.angle += turn * SHIP.turn * dt;
      const d = Math.hypot(dx, dy);
      wantThrust = d > 46 && Math.abs(diff) < 0.7;
      if (d < 60 && speedOf(ship) > 60) {
        ship.vx *= Math.exp(-2.2 * dt);
        ship.vy *= Math.exp(-2.2 * dt);
      }
    } else {
      if (input.left) ship.angle -= SHIP.turn * dt;
      if (input.right) ship.angle += SHIP.turn * dt;
    }

    // --- Thrust, brake and drag. ---
    state.thrusting = false;
    if (wantThrust && state.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      state.thrusting = true;
    }
    if (input.brake) {
      ship.vx *= Math.exp(-3 * dt);
      ship.vy *= Math.exp(-3 * dt);
    } else {
      ship.vx *= Math.exp(-SHIP.drag * dt);
      ship.vy *= Math.exp(-SHIP.drag * dt);
    }
    const speed = speedOf(ship);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // --- Collisions: sun, planets and asteroids. ---
    events = bounceOff(SUN.x, SUN.y, SUN.radius, events, false);
    for (const planet of planets) events = bounceOff(planet.x, planet.y, planet.radius, events, true);
    for (const rock of asteroids) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius && ship.invulnerable === 0) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        addLog(`Asteroid menghantam lambung! -${ASTEROIDS.hitDamage} lambung.`);
        events = damage(ASTEROIDS.hitDamage, events);
      }
    }

    // --- Scanning: Q pings the nearest uncharted site in range. ---
    if (input.scan && state.scanCooldown === 0 && state.fuel >= SHIP.scanCost) {
      state.fuel -= SHIP.scanCost;
      state.scanCooldown = SCAN.cooldown;
      const found = nearestUnsurveyed();
      if (found && found.distance <= SCAN.range + found.planet.radius) {
        state.scanTargetId = found.planet.id;
        state.scanPing = { x: found.planet.x, y: found.planet.y, age: 0 };
        addLog(`Pindai: sinyal ${found.planet.resource} di ${found.planet.name}, ${Math.round(found.distance)} km.`);
      } else if (found) {
        state.scanTargetId = found.planet.id;
        addLog(`Pindai: situs terdekat ${found.planet.name}, ${Math.round(found.distance)} km — di luar jangkauan pindai.`);
      } else {
        addLog('Pindai: semua situs sudah tersurvei.');
      }
      events |= EVENT_SCAN;
    }

    // --- Surveying: hold E, slow, inside a site's survey ring. ---
    let surveying = null;
    const shipSpeed = speedOf(ship);
    for (const planet of planets) {
      if (planet.kind === 'station' || planet.surveyed) continue;
      const d = dist(ship.x, ship.y, planet.x, planet.y);
      if (d < planet.radius + SURVEY.range && shipSpeed < SURVEY.maxSpeed) { surveying = planet; break; }
    }
    if (surveying && input.survey && state.fuel > 0) {
      if (state.surveyTargetId !== surveying.id) {
        state.surveyTargetId = surveying.id;
        state.surveyProgress = 0;
      }
      state.surveyProgress += dt;
      state.fuel = Math.max(0, state.fuel - SHIP.surveyCost * dt);
      if (state.surveyProgress >= SURVEY.seconds) {
        surveying.surveyed = true;
        state.surveyedCount += 1;
        state.surveyProgress = 0;
        state.surveyTargetId = null;
        cargo[surveying.resource] += surveying.yield;
        state.credits += surveying.credits;
        if (surveying.resource === 'Es Bahan Bakar') {
          state.fuel = Math.min(FUEL_MAX, state.fuel + 35);
          addLog('Es dicairkan jadi bahan bakar: tangki +35.');
        }
        addLog(`${surveying.name} tersurvei! +${surveying.yield} ${surveying.resource}, +${surveying.credits} kredit.`);
        addLog(surveying.blurb);
        events |= EVENT_SURVEY;
      }
    } else {
      state.surveyTargetId = null;
      state.surveyProgress = Math.max(0, state.surveyProgress - dt * 2);
    }

    // --- Docking at the station: refuel, repair, and victory when done. ---
    const dockDist = dist(ship.x, ship.y, station.x, station.y);
    const wasDocked = state.docked;
    state.docked = dockDist < DOCK.range && shipSpeed < DOCK.maxSpeed;
    if (state.docked) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + DOCK.fuelPerSecond * dt);
      state.hull = Math.min(HULL_MAX, state.hull + DOCK.hullPerSecond * dt);
      if (!wasDocked) {
        events |= EVENT_DOCK;
        if (state.surveyedCount >= SURVEY_TARGETS) addLog('Survei lengkap! Laporan akhir dikirim ke Pelabuhan.');
        else addLog('Docking di Pelabuhan — bahan bakar dan lambung terisi.');
      }
      if (state.surveyedCount >= SURVEY_TARGETS) {
        state.status = 'won';
        return events | EVENT_WIN;
      }
    }

    // --- Losing: hull gone, or out of fuel and adrift too long. ---
    if (state.hull <= 0) {
      state.status = 'lost';
      state.loseReason = 'destroyed';
      addLog('Lambung hancur. Kapal hilang di sabuk.');
      return events | EVENT_OVER;
    }
    if (state.fuel <= 0 && !state.docked) {
      state.strandedTimer += dt;
      if (state.strandedTimer >= STRANDED_SECONDS) {
        state.status = 'lost';
        state.loseReason = 'stranded';
        addLog('Bahan bakar habis. Kapal terdampar tanpa daya.');
        return events | EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }
    if (state.fuel <= FUEL_LOW && !state.fuelLowAnnounced) {
      state.fuelLowAnnounced = true;
      addLog('Peringatan: bahan bakar menipis! Kembali ke Pelabuhan atau cari Es Bahan Bakar.');
      events |= EVENT_FUEL_LOW;
    } else if (state.fuel > FUEL_LOW + 10) {
      state.fuelLowAnnounced = false;
    }

    return events;
  }

  reset();
  return { state, reset, step, nearestUnsurveyed };
}
