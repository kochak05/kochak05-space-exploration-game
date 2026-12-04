// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. A parallax starfield, nebulae, a glowing sun, seven
// named worlds with their own colours and surface marks, drifting asteroids,
// the survey ship with its engine flame, a full HUD (fuel, hull, credits, cargo,
// charted progress) and the discovery log down the right side.
import { FIELD, FONT, PALETTE, SUN, SURVEY, SURVEY_TARGETS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const NEBULA_COLORS = [PALETTE.nebula1, PALETTE.nebula2, PALETTE.nebula3];

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (context.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, fill, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    text(label, x + 6, y + height / 2 + 5, 12, PALETTE.text, 'left', true);
  }

  function drawSpace(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae, fixed in the sky.
    for (const neb of state.nebulas) {
      const grad = context.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      grad.addColorStop(0, NEBULA_COLORS[neb.color]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = grad;
      context.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
    // Parallax stars: they drift against the ship, further layers slower.
    const ship = state.ship;
    for (const star of state.stars) {
      const par = 0.02 * (star.layer + 1);
      let x = (star.x - ship.x * par) % FIELD.width;
      let y = (star.y - ship.y * par) % FIELD.height;
      if (x < 0) x += FIELD.width;
      if (y < 0) y += FIELD.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * 2 + star.tw);
      context.globalAlpha = twinkle * (1 - star.layer * 0.22);
      context.fillStyle = star.layer === 0 ? '#ffffff' : '#bcd0ff';
      context.beginPath();
      context.arc(x, y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Faint orbit guides from the sun through each world: this is a map.
    context.strokeStyle = 'rgba(140,170,220,0.14)';
    context.setLineDash([2, 7]);
    context.lineWidth = 1;
    for (const planet of state.planets) {
      if (planet.kind === 'station') continue;
      context.beginPath();
      context.arc(SUN.x, SUN.y, Math.hypot(planet.x - SUN.x, planet.y - SUN.y), 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
    // The sun.
    const glow = context.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 160, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    context.fillStyle = glow;
    context.fillRect(SUN.x - SUN.radius * 3.2, SUN.y - SUN.radius * 3.2, SUN.radius * 6.4, SUN.radius * 6.4);
    context.fillStyle = '#ffd678';
    context.beginPath();
    context.arc(SUN.x, SUN.y, SUN.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(SUN.x - 6, SUN.y - 6, SUN.radius * 0.55, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlanet(planet, state) {
    const { x, y, radius } = planet;
    if (planet.ring) {
      context.strokeStyle = 'rgba(242, 193, 78, 0.55)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(x, y, radius * 1.7, radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    const glow = context.createRadialGradient(x, y, radius * 0.6, x, y, radius * 1.9);
    glow.addColorStop(0, planet.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = 0.35;
    context.fillStyle = glow;
    context.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
    context.globalAlpha = 1;
    const body = context.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, planet.color);
    body.addColorStop(1, '#0a0e1e');
    context.fillStyle = body;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    // Seeded surface marks: craters on moons, bands on gas worlds.
    context.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < planet.detail.length; i += 1) {
      const d = planet.detail[i];
      if (planet.kind === 'moon') {
        context.beginPath();
        context.arc(x + (d - 0.5) * radius * 1.2, y + (planet.detail[(i + 2) % 5] - 0.5) * radius * 1.2, radius * (0.12 + d * 0.12), 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(x - radius, y + (d - 0.5) * radius * 1.4, radius * 2, radius * 0.12);
      }
    }
    // Survey ring while the ship is in range and slow enough to survey.
    if (state.surveyTargetId === planet.id) {
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 2;
      context.setLineDash([6, 5]);
      context.beginPath();
      context.arc(x, y, radius + SURVEY.range, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      const prog = state.surveyProgress / SURVEY.seconds;
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, radius + 10, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      context.stroke();
    }
    // Name, resource and surveyed mark.
    context.font = font(15, true);
    context.textAlign = 'center';
    context.fillStyle = planet.surveyed ? PALETTE.scan : PALETTE.text;
    context.fillText(`${planet.surveyed ? '✓ ' : ''}${planet.name}`, x, y - radius - 22);
    context.font = font(12, false);
    context.fillStyle = PALETTE.muted;
    context.fillText(planet.resource ? `${planet.resource}` : 'Stasiun rumah', x, y - radius - 7);
  }

  function drawStation(planet, state) {
    const { x, y, radius } = planet;
    context.strokeStyle = PALETTE.fuel;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius + 14, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#1c2a44';
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#8fd3ff';
    context.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + state.time * 0.15;
      context.beginPath();
      context.moveTo(x + Math.cos(a) * radius * 0.5, y + Math.sin(a) * radius * 0.5);
      context.lineTo(x + Math.cos(a) * (radius + 12), y + Math.sin(a) * (radius + 12));
      context.stroke();
    }
    context.fillStyle = '#e8f2ff';
    context.beginPath();
    context.arc(x, y, radius * 0.32, 0, Math.PI * 2);
    context.fill();
    context.font = font(15, true);
    context.textAlign = 'center';
    context.fillStyle = state.docked ? PALETTE.scan : PALETTE.text;
    context.fillText(state.docked ? '◈ Pelabuhan — docking' : 'Pelabuhan', x, y - radius - 22);
    context.font = font(12, false);
    context.fillStyle = PALETTE.muted;
    context.fillText('Isi bahan bakar · perbaiki lambung', x, y - radius - 7);
  }

  function drawAsteroids(state) {
    context.fillStyle = '#7a8296';
    context.strokeStyle = '#4a5266';
    context.lineWidth = 1.5;
    for (const rock of state.asteroids) {
      context.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const v = rock.verts[i];
        const a = v.a + rock.rot;
        const px = rock.x + Math.cos(a) * rock.radius * v.r;
        const py = rock.y + Math.sin(a) * rock.radius * v.r;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return; // blink while invulnerable
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (state.thrusting) {
      const flick = 14 + Math.random() * 10;
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-12, 7);
      context.lineTo(-12 - flick, 0);
      context.lineTo(-12, -7);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, 11);
    context.lineTo(-6, 0);
    context.lineTo(-12, -11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fuel;
    context.beginPath();
    context.arc(4, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Navigation target marker.
    if (state.scanTargetId) {
      const target = state.planets.find((p) => p.id === state.scanTargetId);
      if (target && !target.surveyed) {
        context.strokeStyle = PALETTE.scan;
        context.lineWidth = 2;
        context.setLineDash([5, 5]);
        context.beginPath();
        context.moveTo(ship.x, ship.y);
        context.lineTo(target.x, target.y);
        context.stroke();
        context.setLineDash([]);
      }
    }
    if (state.scanPing) {
      const age = state.scanPing.age;
      context.strokeStyle = `rgba(127, 232, 201, ${1 - age / 1.2})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(state.scanPing.x, state.scanPing.y, 10 + age * 90, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawHud(state, best) {
    // Top bar.
    context.fillStyle = 'rgba(5, 8, 18, 0.72)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = 'rgba(255,255,255,0.08)';
    context.fillRect(0, 64, FIELD.width, 1);
    const fuelColor = state.fuel <= 25 ? PALETTE.danger : PALETTE.fuel;
    bar(16, 14, 190, 18, state.fuel / 100, fuelColor, `BAHAN BAKAR ${Math.round(state.fuel)}`);
    bar(16, 38, 190, 18, state.hull / 100, state.hull <= 30 ? PALETTE.danger : PALETTE.hull, `LAMBUNG ${Math.round(state.hull)}`);
    text(`Kredit  ${state.credits}`, 230, 34, 20, PALETTE.gold, 'left', true);
    text(`Tersurvei  ${state.surveyedCount}/${SURVEY_TARGETS}  ·  ${Math.round((state.surveyedCount / SURVEY_TARGETS) * 100)}%`, 230, 56, 14, PALETTE.text, 'left');
    const cargoText = Object.entries(state.cargo).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join('  ·  ');
    text(cargoText === '' ? 'Kargo kosong — survei sebuah situs (tahan E)' : `Kargo: ${cargoText}`, 470, 34, 14, PALETTE.log, 'left');
    text(`Waktu ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}   Terbaik ${best}`, 470, 56, 14, PALETTE.muted, 'left');
    // Charted progress bar, right side.
    const px = FIELD.width - 216;
    bar(px, 14, 200, 18, state.surveyedCount / SURVEY_TARGETS, PALETTE.scan, `PETA ${Math.round((state.surveyedCount / SURVEY_TARGETS) * 100)}%`);
    text(state.scanCooldown > 0 ? `Pindai siap ${Math.ceil(state.scanCooldown)} dtk` : 'Q: pindai situs terdekat', px, 56, 14, PALETTE.muted, 'left');
    if (state.fuel <= 0 && !state.docked) {
      text(`TERDAMPAR — ${Math.ceil(12 - state.strandedTimer)} dtk sebelum kapal mati`, FIELD.width / 2, 92, 18, PALETTE.danger, 'center', true);
    }
    // Discovery log, bottom right.
    const logLines = [];
    context.font = font(13, false);
    for (const entry of state.log.slice(-4)) logLines.push(...wrapText(context, entry.text, 320));
    const logH = 30 + logLines.slice(-6).length * 17;
    const lx = FIELD.width - 356;
    const ly = FIELD.height - logH - 12;
    context.fillStyle = PALETTE.panel;
    context.fillRect(lx, ly, 344, logH);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(lx + 0.5, ly + 0.5, 344, logH);
    text('— LOG PENEMUAN —', lx + 12, ly + 20, 12, PALETTE.gold, 'left', true);
    const shown = logLines.slice(-6);
    shown.forEach((line, i) => text(line, lx + 12, ly + 40 + i * 17, 13, PALETTE.log, 'left'));
    // Survey hint when in range.
    if (state.surveyTargetId) {
      const target = state.planets.find((p) => p.id === state.surveyTargetId);
      if (target) {
        text(`Tahan E — mensurvei ${target.name}… ${Math.round((state.surveyProgress / SURVEY.seconds) * 100)}%`, FIELD.width / 2, FIELD.height - 24, 18, PALETTE.scan, 'center', true);
      }
    } else if (state.docked) {
      text('Docking — bahan bakar & lambung terisi', FIELD.width / 2, FIELD.height - 24, 16, PALETTE.scan, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 112 + i * 30, 19, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 34, 21, PALETTE.gold, 'center', true);
  }

  function drawField(state) {
    drawSpace(state);
    for (const planet of state.planets) {
      if (planet.kind === 'station') drawStation(planet, state);
      else drawPlanet(planet, state);
    }
    drawAsteroids(state);
    drawShip(state);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('VOIDFARER', [
        'Jelajah Sabuk Nusantara — survei 7 dunia, lalu pulang.',
        'W / ↑ dorong · A / D putar · S rem · E survei · Q pindai',
        'Klik & tahan di peta untuk navigasi otomatis.',
        'Hati-hati asteroid. Bahan bakar habis = terdampar.',
      ], 'Tekan Spasi atau klik untuk berangkat', PALETTE.fuel);
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Kapal melayang menunggu perintahmu.'], 'Tekan P untuk lanjut', PALETTE.fuel);
    } else if (screen === SCREEN_OVER) {
      const reason = state.loseReason === 'stranded'
        ? 'Bahan bakar habis — kapal terdampar di sabuk.'
        : 'Lambung hancur — kapal hilang di sabuk.';
      drawPanel('Misi Gagal', [
        reason,
        `Tersurvei ${state.surveyedCount}/${SURVEY_TARGETS} situs · ${state.credits} kredit`,
        `Terbaik: ${best} kredit`,
      ], 'Tekan Spasi atau klik untuk coba lagi', PALETTE.danger);
    } else if (screen === SCREEN_WIN) {
      drawPanel('SURVEI LENGKAP!', [
        `Semua ${SURVEY_TARGETS} situs tersurvei. Sabuk Nusantara kini terpeta.`,
        `${state.credits} kredit · ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')} menit`,
        `Terbaik: ${best} kredit`,
      ], 'Tekan Spasi atau klik untuk terbang lagi', PALETTE.scan);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
