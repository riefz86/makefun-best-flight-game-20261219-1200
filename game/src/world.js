// world.js — the Langit Arus archipelago: island geography, the courier
// route, mission landmarks, and deterministic scenery placement. One job:
// describe where everything in the tropical chain sits. No drawing here.

export const WORLD = {
  // Sun azimuth (degrees, 0 = north). Golden hour: low in the north-west,
  // so a northbound courier flies toward the light and its sea glitter.
  sunAzimuth: 338,
  sunElevation: 0.16,
  seaLevelFt: 0,
  ceilingFt: 4200,
};

// Each island is a rotated ellipse with a peak height in feet. `kind`
// drives decoration in render.js: volcano, town, palms, lighthouse, strip.
export const ISLANDS = [
  { name: "Pulau Awal",    x: -1500, y: -3900, rx: 950,  ry: 620,  rot: -0.4, heightFt: 380, kind: "palms",     seed: 11 },
  { name: "Karang Kecil",  x: 1250,  y: -3100, rx: 520,  ry: 380,  rot: 0.5,  heightFt: 240, kind: "palms",     seed: 23 },
  { name: "Pulau Mercu",   x: -2100, y: -1500, rx: 780,  ry: 560,  rot: 0.25, heightFt: 520, kind: "lighthouse", seed: 37 },
  { name: "Pulau Kota",    x: 2300,  y: -900,  rx: 1250, ry: 820,  rot: -0.2, heightFt: 640, kind: "town",      seed: 41 },
  { name: "Gunung Arus",   x: -2600, y: 700,   rx: 1350, ry: 1050, rot: 0.15, heightFt: 1600, kind: "volcano",  seed: 53 },
  { name: "Pulau Paket",   x: 1850,  y: 1150,  rx: 980,  ry: 700,  rot: 0.35, heightFt: 300, kind: "village",   seed: 67 },
  { name: "Karang Timur",  x: 3600,  y: 2100,  rx: 640,  ry: 460,  rot: -0.5, heightFt: 340, kind: "palms",     seed: 71 },
  { name: "Pulau Senja",   x: -650,  y: 4300,  rx: 1500, ry: 1050, rot: 0.08, heightFt: 260, kind: "airstrip",  seed: 83 },
  { name: "Pulau Jauh",    x: 2100,  y: 3900,  rx: 1100, ry: 760,  rot: -0.3, heightFt: 760, kind: "palms",     seed: 97 },
  { name: "Batu Utara",    x: -900,  y: 6400,  rx: 900,  ry: 640,  rot: 0.4,  heightFt: 680, kind: "palms",     seed: 103 },
  { name: "Pulau Barat",   x: -4300, y: 2600,  rx: 1050, ry: 800,  rot: 0.2,  heightFt: 860, kind: "palms",     seed: 109 },
  { name: "Karang Selatan", x: 300,  y: -5600, rx: 820,  ry: 540,  rot: -0.15, heightFt: 300, kind: "palms",    seed: 127 },
  { name: "Pulau Sela",    x: -1550, y: 250,   rx: 780,  ry: 560,  rot: 0.3,  heightFt: 560, kind: "palms",     seed: 131 },
  { name: "Pulau Rami",    x: 1280,  y: 120,   rx: 720,  ry: 520,  rot: -0.35, heightFt: 480, kind: "village",  seed: 137 },
  { name: "Pulau Layar",   x: -1780, y: 2380,  rx: 820,  ry: 600,  rot: 0.18, heightFt: 640, kind: "palms",     seed: 139 },
  { name: "Pulau Candra",  x: 1780,  y: 3080,  rx: 700,  ry: 520,  rot: -0.22, heightFt: 520, kind: "palms",    seed: 149 },
];

// The airstrip on Pulau Senja: a north-facing coral strip with edge lights,
// threshold markings and a small apron. Heading 0 = land toward the north.
export const RUNWAY = {
  name: "Senja Strip 36",
  x: -650, y: 4300, headingDeg: 0, lengthM: 980, widthM: 52, elevationFt: 46,
};

// The lagoon beside the strip: the amphibian alternative. Splash down
// gently inside the buoyed lane if the coral strip looks unkind.
export const LAGOON = { x: 620, y: 4050, rx: 620, ry: 900, headingDeg: 0 };

// Mission 1: eight golden courier gates threading the chain northward.
// Altitudes step up and down so throttle and pitch discipline both matter.
export const COURIER_RINGS = [
  { x: 0,     y: -2700, altFt: 650,  radiusM: 95 },
  { x: -620,  y: -1750, altFt: 820,  radiusM: 92 },
  { x: 480,   y: -800,  altFt: 980,  radiusM: 90 },
  { x: -420,  y: 250,   altFt: 760,  radiusM: 88 },
  { x: 760,   y: 1250,  altFt: 900,  radiusM: 86 },
  { x: -180,  y: 2250,  altFt: 1080, radiusM: 84 },
  { x: 520,   y: 3200,  altFt: 860,  radiusM: 82 },
  { x: -650,  y: 3950,  altFt: 640,  radiusM: 86 },
];

// Mission 2: the medicine crate goes to the painted drop meadow on
// Pulau Paket. Bullseye rings score the fall.
export const DROP_ZONE = { x: 1850, y: 1150, radiusM: 260, bullseyeM: 70 };

// Boats putter between islands; birds ride the evening thermals. Both are
// pure life — positions are functions of elapsed time, computed in render.
export const BOAT_ROUTES = [
  { x1: -900, y1: -2600, x2: 1500, y2: -1500, speed: 0.011, phase: 0.2, hull: "#c94f38" },
  { x1: 900,  y1: 300,   x2: 2600, y2: 2600,  speed: 0.009, phase: 0.65, hull: "#2e7f9e" },
  { x1: -1900, y1: 2400, x2: 300,  y2: 3500,  speed: 0.008, phase: 0.45, hull: "#e0a33e" },
  { x1: 2800, y1: -2400, x2: 1200, y2: -3800, speed: 0.010, phase: 0.85, hull: "#7a4f9e" },
];

export const BIRD_FLOCKS = [
  { x: -700, y: -1200, altFt: 900,  radiusM: 420, count: 9,  speed: 0.05, phase: 0.0 },
  { x: 1400, y: 1900,  altFt: 1150, radiusM: 520, count: 11, speed: 0.04, phase: 2.1 },
  { x: -300, y: 3100,  altFt: 780,  radiusM: 380, count: 7,  speed: 0.06, phase: 4.0 },
];

// Clouds drift slowly east on the trade wind. altFt keeps them above the
// courier route but below the ceiling, so you can brush their bellies.
export const CLOUDS = [
  { x: -3200, y: -2400, altFt: 2100, scale: 1.5 }, { x: 900, y: -3600, altFt: 2400, scale: 1.1 },
  { x: 3000, y: -600, altFt: 1950, scale: 1.7 },   { x: -1400, y: 300, altFt: 2300, scale: 1.2 },
  { x: 1600, y: 2600, altFt: 2150, scale: 1.4 },   { x: -3600, y: 4200, altFt: 2500, scale: 1.8 },
  { x: 600, y: 5600, altFt: 2050, scale: 1.3 },    { x: -800, y: -5200, altFt: 2600, scale: 1.6 },
  { x: 4200, y: 3600, altFt: 2350, scale: 1.2 },   { x: -4800, y: 900, altFt: 2200, scale: 1.5 },
  { x: -900, y: -700, altFt: 1720, scale: 1.7 },   { x: 1500, y: 650, altFt: 1860, scale: 1.9 },
  { x: -2300, y: 1850, altFt: 1920, scale: 1.8 },  { x: 950, y: 2850, altFt: 1740, scale: 1.6 },
  { x: -500, y: 4600, altFt: 1980, scale: 1.7 },   { x: 2400, y: -1900, altFt: 1800, scale: 1.6 },
];

/** Deterministic pseudo-random in [0,1) from an integer seed + index. */
export function seededRandom(seed, index) {
  let n = (seed * 374761393 + index * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

/** Signed ellipse distance factor: <1 inside the island footprint. */
export function islandFactor(island, x, y) {
  const dx = x - island.x, dy = y - island.y;
  const cos = Math.cos(-island.rot), sin = Math.sin(-island.rot);
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  return Math.hypot(lx / island.rx, ly / island.ry);
}

/**
 * Terrain elevation in feet at a world point. A smooth dome per island,
 * flattened at the airstrip so the coral strip sits on honest ground.
 */
export function terrainHeightFt(x, y) {
  let best = 0;
  for (const island of ISLANDS) {
    const f = islandFactor(island, x, y);
    if (f < 1) {
      const dome = Math.pow(Math.cos(f * Math.PI * 0.5), 1.35);
      best = Math.max(best, island.heightFt * dome);
    }
  }
  // Flatten the strip, its shoulders and the final-approach funnel to
  // runway elevation, so a honest glidepath never meets a hillside.
  const strip = runwayLocal(x, y);
  if (Math.abs(strip.along) < RUNWAY.lengthM * 0.95 && Math.abs(strip.across) < RUNWAY.widthM * 3.4) {
    const blend = Math.min(1, Math.max(0,
      (RUNWAY.widthM * 3.4 - Math.abs(strip.across)) / (RUNWAY.widthM * 2.2)));
    best = best * (1 - blend) + RUNWAY.elevationFt * blend;
  }
  // The painted drop meadow on Pulau Paket is a flattened clearing.
  const meadowDist = Math.hypot(x - DROP_ZONE.x, y - DROP_ZONE.y);
  if (meadowDist < DROP_ZONE.radiusM * 1.7) {
    const blend = Math.min(1, Math.max(0,
      (DROP_ZONE.radiusM * 1.7 - meadowDist) / (DROP_ZONE.radiusM * 0.9)));
    best = best * (1 - blend) + 128 * blend;
  }
  return best;
}

/** Coordinates relative to the runway centre: along (+north) and across. */
export function runwayLocal(x, y) {
  const rad = RUNWAY.headingDeg * Math.PI / 180;
  const dx = x - RUNWAY.x, dy = y - RUNWAY.y;
  return {
    along: dx * Math.sin(rad) + dy * Math.cos(rad),
    across: dx * Math.cos(rad) - dy * Math.sin(rad),
  };
}

/** True when the point is over the buoyed lagoon splashdown lane. */
export function insideLagoon(x, y) {
  const dx = (x - LAGOON.x) / LAGOON.rx, dy = (y - LAGOON.y) / LAGOON.ry;
  return dx * dx + dy * dy < 1;
}

/** Compass label for a heading in degrees (N, NE, E, ...). */
export function compassLabel(headingDeg) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8];
}

/** Smallest signed turn from one heading to another, in degrees. */
export function headingDifferenceDeg(fromDeg, toDeg) {
  let d = (toDeg - fromDeg) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Bearing from one world point to another, degrees clockwise from north. */
export function bearingDeg(fromX, fromY, toX, toY) {
  return (Math.atan2(toX - fromX, toY - fromY) * 180 / Math.PI + 360) % 360;
}

export function distanceM(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
