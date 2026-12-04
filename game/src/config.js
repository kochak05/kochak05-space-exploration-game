// Voidfarer — Jelajah Sabuk Nusantara. Every tuning number, colour and world
// definition in one place. The playfield is a fixed 1280x720 logical area; the
// renderer scales it to the window, so no rule below depends on screen size.
// The whole star system fits on one map: one sun, one home station and seven
// survey sites, each with its own resource, yield and discovery story.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 260, // acceleration, px/s^2
  turn: 3.6, // radians per second
  brake: 0.9, // velocity kept per second while braking (strong damping)
  drag: 0.12, // gentle space drag per second, keeps drift readable
  maxSpeed: 340,
  fuelBurn: 4.5, // fuel per second of thrust
  scanCost: 2,
  surveyCost: 3,
};

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const FUEL_LOW = 25;
export const STRANDED_SECONDS = 12;

/** Survey: hold E inside a site's survey ring while slow. */
export const SURVEY = {
  range: 52, // extra px beyond a planet's radius
  maxSpeed: 95, // ship must be slower than this to survey
  seconds: 1.6, // hold-to-survey time
};

export const SCAN = {
  range: 460,
  cooldown: 3,
};

/** Docking at the home station refuels and repairs. */
export const DOCK = {
  range: 78,
  maxSpeed: 110,
  fuelPerSecond: 30,
  hullPerSecond: 12,
};

export const ASTEROIDS = {
  count: 14,
  minRadius: 10,
  maxRadius: 24,
  minSpeed: 14,
  maxSpeed: 42,
  hitDamage: 8,
  planetBounceDamage: 5,
  planetBounceSpeed: 170,
};

/** The sun at the heart of the system. */
export const SUN = { x: 640, y: 360, radius: 30 };

/**
 * The survey sites. `station` is home base (refuel + repair, not a survey
 * target). Every other site is one of the seven the survey must chart.
 * resource: the cargo it yields. yield: units per survey. credits: payout.
 */
export const SITES = [
  {
    id: 'pelabuhan',
    name: 'Pelabuhan',
    kind: 'station',
    x: 150, y: 360, radius: 26,
    color: '#8fd3ff', glow: '#3f8fd2',
    resource: null, yield: 0, credits: 0,
    blurb: 'Stasiun rumah. Docking di sini mengisi bahan bakar dan memperbaiki lambung.',
  },
  {
    id: 'merapi',
    name: 'Merapi',
    kind: 'planet',
    x: 372, y: 148, radius: 38,
    color: '#e2574c', glow: '#ff8a5c',
    resource: 'Ferum', yield: 6, credits: 55,
    blurb: 'Planet lava. Aliran ferum membeku di dataran basalt — bijih terbaik di sabuk ini.',
  },
  {
    id: 'rinjani',
    name: 'Rinjani',
    kind: 'moon',
    x: 648, y: 142, radius: 25,
    color: '#bfe6ff', glow: '#7fb8e8',
    resource: 'Es Bahan Bakar', yield: 5, credits: 45,
    blurb: 'Bulan es. Lapisan esnya bisa dicairkan jadi bahan bakar — isi tangki di sini.',
  },
  {
    id: 'komodo',
    name: 'Komodo',
    kind: 'planet',
    x: 928, y: 168, radius: 44,
    color: '#58b368', glow: '#8fd694',
    resource: 'Biomassa', yield: 6, credits: 60,
    blurb: 'Dunia rimba. Spora dan lumut raksasa berpendar — biomassa langka untuk lab.',
  },
  {
    id: 'banda',
    name: 'Banda',
    kind: 'planet',
    x: 1082, y: 388, radius: 36,
    color: '#3fa7c9', glow: '#6fc7e8',
    resource: 'Biomassa', yield: 4, credits: 50,
    blurb: 'Dunia samudra. Plankton bercahaya memenuhi laut dangkalnya.',
  },
  {
    id: 'krakatau',
    name: 'Krakatau',
    kind: 'planet',
    x: 884, y: 566, radius: 30,
    color: '#c98a3f', glow: '#e8b25c',
    resource: 'Kristal', yield: 5, credits: 70,
    blurb: 'Dunia vulkanik. Kristal tumbuh di kawah yang masih berasap.',
  },
  {
    id: 'toba',
    name: 'Toba',
    kind: 'planet',
    x: 556, y: 566, radius: 34,
    color: '#a78bdb', glow: '#c9aef0',
    resource: 'Artefak', yield: 3, credits: 90,
    blurb: 'Reruntuhan kuno. Menara batu yang tak dikenal usianya — artefak tak ternilai.',
  },
  {
    id: 'cendrawasih',
    name: 'Cendrawasih',
    kind: 'planet',
    x: 248, y: 572, radius: 52,
    color: '#e8a34c', glow: '#f2c14e',
    resource: 'Kristal', yield: 5, credits: 65,
    blurb: 'Raksasa gas. Kristal melayang di awan badainya, ditangkap dari cincin.',
    ring: true,
  },
];

export const SURVEY_TARGETS = SITES.filter((site) => site.kind !== 'station').length;

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0e1e',
  nebula1: 'rgba(88, 60, 160, 0.20)',
  nebula2: 'rgba(30, 110, 140, 0.16)',
  nebula3: 'rgba(180, 60, 90, 0.12)',
  panel: 'rgba(13, 20, 38, 0.88)',
  panelEdge: '#2a3a5c',
  text: '#eef1f5',
  muted: '#9aa7bd',
  dim: '#6b7a94',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#58d68d',
  danger: '#e5534b',
  log: '#c9d6ea',
  ship: '#e8f2ff',
  flame: '#ffb347',
  scan: '#7fe8c9',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best credits total is kept between visits (this browser only). */
export const BEST_KEY = 'voidfarer.best';
