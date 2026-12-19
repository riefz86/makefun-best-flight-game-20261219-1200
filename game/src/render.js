// render.js — painting the golden-hour archipelago with Canvas 2D.
// A pinhole projection turns the flat world (metres east/north, feet up)
// into the chase view: dusk sky, glittering sea, terraced islands, the
// coral strip, golden courier gates, boats, birds and drifting clouds.

import {
  ISLANDS, RUNWAY, LAGOON, DROP_ZONE, COURIER_RINGS, BOAT_ROUTES,
  BIRD_FLOCKS, CLOUDS, WORLD, seededRandom, clamp, lerp, headingDifferenceDeg,
} from "./world.js";

export const VIEW = { width: 1280, height: 720, focal: 780, centreX: 640, centreY: 378 };

/** Screen y of the horizon for the current pitch. */
export function horizonY(plane) {
  return VIEW.centreY - 26 + plane.pitchDeg * 7.5;
}

function cameraFrame(plane) {
  const rad = plane.headingDeg * Math.PI / 180;
  return {
    x: plane.x - Math.sin(rad) * 42,
    y: plane.y - Math.cos(rad) * 42,
    altFt: plane.altFt + 52,
    sin: Math.sin(rad), cos: Math.cos(rad),
    rollRad: -plane.bankDeg * 0.5 * Math.PI / 180,
    horizon: horizonY(plane),
  };
}

/** Project a world point to screen space; null when behind the camera. */
export function projectPoint(plane, x, y, altFt) {
  const cam = cameraFrame(plane);
  const dx = x - cam.x, dy = y - cam.y;
  const fwd = dx * cam.sin + dy * cam.cos;
  if (fwd < 24) return null;
  const right = dx * cam.cos - dy * cam.sin;
  const scale = VIEW.focal / fwd;
  let sx = VIEW.centreX + right * scale;
  let sy = cam.horizon + (cam.altFt - altFt) * 0.305 * scale;
  // The world rolls against the bank so a turn feels like a turn.
  const rx = sx - VIEW.centreX, ry = sy - VIEW.centreY;
  const cos = Math.cos(cam.rollRad), sin = Math.sin(cam.rollRad);
  sx = VIEW.centreX + rx * cos - ry * sin;
  sy = VIEW.centreY + rx * sin + ry * cos;
  return { x: sx, y: sy, scale, fwd };
}

/** Project a ground polygon, clipping it against the near plane so an
 *  island sliding under the nose never pops out of existence. */
function projectPolygon(plane, points) {
  const cam = cameraFrame(plane);
  let poly = points.map((p) => {
    const dx = p.x - cam.x, dy = p.y - cam.y;
    return {
      right: dx * cam.cos - dy * cam.sin,
      fwd: dx * cam.sin + dy * cam.cos,
      altFt: p.altFt ?? 0,
    };
  });
  const NEAR = 30;
  const clipped = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (a.fwd >= NEAR) clipped.push(a);
    if ((a.fwd >= NEAR) !== (b.fwd >= NEAR)) {
      const t = (NEAR - a.fwd) / (b.fwd - a.fwd);
      clipped.push({
        right: lerp(a.right, b.right, t),
        fwd: NEAR,
        altFt: lerp(a.altFt, b.altFt, t),
      });
    }
  }
  if (clipped.length < 3) return null;
  const cos = Math.cos(cam.rollRad), sin = Math.sin(cam.rollRad);
  return clipped.map((p) => {
    const scale = VIEW.focal / p.fwd;
    const sx = VIEW.centreX + p.right * scale;
    const sy = cam.horizon + (cam.altFt - p.altFt) * 0.305 * scale;
    const rx = sx - VIEW.centreX, ry = sy - VIEW.centreY;
    return { x: VIEW.centreX + rx * cos - ry * sin, y: VIEW.centreY + rx * sin + ry * cos };
  });
}

function tracePolygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function mixColour(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp(a >> 16, b >> 16, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}

/** Paint the whole world behind the aircraft and HUD. */
export function drawWorld(ctx, game) {
  const plane = game.plane;
  drawDuskSky(ctx, game);
  drawSunAndClouds(ctx, game);
  drawSea(ctx, game);
  drawSeaGlitter(ctx, game);

  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.y - plane.y) - Math.hypot(a.x - plane.x, a.y - plane.y));
  for (const island of sorted) drawIsland(ctx, game, island);

  drawLagoonLane(ctx, game);
  drawRunway(ctx, game);
  if (game.progress.missionIndex === 1) drawDropMeadow(ctx, game);
  drawBoats(ctx, game);
  if (game.progress.missionIndex === 0) drawCourierRings(ctx, game);
  drawBirds(ctx, game);
  if (game.progress.cargo.state === "falling" || game.progress.cargo.state === "landed") {
    drawFallingCargo(ctx, game);
  }
}

function drawDuskSky(ctx, game) {
  const horizon = horizonY(game.plane);
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon + 60, 200));
  sky.addColorStop(0, "#1d2a5e");
  sky.addColorStop(0.34, "#5b3a7d");
  sky.addColorStop(0.58, "#b34a6e");
  sky.addColorStop(0.8, "#ef7d4a");
  sky.addColorStop(1, "#ffc46b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Early stars pricking through the indigo overhead.
  ctx.fillStyle = "rgba(255,244,214,0.8)";
  for (let i = 0; i < 90; i++) {
    const x = seededRandom(7, i) * VIEW.width;
    const y = seededRandom(13, i) * horizon * 0.42;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(game.elapsed * 0.7 + i));
    ctx.globalAlpha = twinkle * (1 - y / (horizon * 0.5));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawSunAndClouds(ctx, game) {
  const plane = game.plane;
  const horizon = horizonY(plane);
  const sunDiff = headingDifferenceDeg(plane.headingDeg, WORLD.sunAzimuth);
  if (Math.abs(sunDiff) < 78) {
    const sx = VIEW.centreX + Math.tan(sunDiff * Math.PI / 180) * VIEW.focal;
    const sy = horizon - 74 + plane.pitchDeg * 2;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 330);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(0.25, "rgba(255,160,84,0.5)");
    glow.addColorStop(1, "rgba(255,120,70,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.beginPath();
    ctx.arc(sx, sy, 47, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe3a3";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#fff3cf";
    ctx.fill();
  }
  // Clouds: cream tops, violet bellies, drifting east on the trade wind.
  const drift = (game.elapsed * 14) % 9000;
  for (const cloud of CLOUDS) {
    let cx = cloud.x + drift;
    if (cx > 5200) cx -= 10400;
    const p = projectPoint(plane, cx, cloud.y, cloud.altFt);
    if (!p || p.fwd > 11000) continue;
    const w = clamp(300 * cloud.scale * p.scale, 26, 560);
    drawCloudPuffs(ctx, p.x, p.y, w, cloud.scale);
  }
}

function drawCloudPuffs(ctx, x, y, width, seedScale) {
  const puffs = 7;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1) - 0.5;
    const px = x + t * width;
    const py = y + Math.abs(t) * width * 0.1 - Math.sin(i * 2.3 + seedScale) * width * 0.03;
    const r = width * (0.16 - Math.abs(t) * 0.12);
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.34, r * 1.25, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(96,62,110,0.55)";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.2, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,205,168,0.88)";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px - r * 0.2, py - r * 0.28, r * 0.72, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,238,214,0.9)";
    ctx.fill();
  }
}

function drawSea(ctx, game) {
  const horizon = horizonY(game.plane);
  const sea = ctx.createLinearGradient(0, horizon - 4, 0, VIEW.height);
  sea.addColorStop(0, "#e8905a");
  sea.addColorStop(0.12, "#7d7f8e");
  sea.addColorStop(0.3, "#2c6e7e");
  sea.addColorStop(0.62, "#155263");
  sea.addColorStop(1, "#0a3547");
  ctx.fillStyle = sea;
  ctx.fillRect(0, Math.max(0, horizon - 2), VIEW.width, VIEW.height);
  // A bright seam where the sun kisses the water.
  ctx.fillStyle = "rgba(255,196,110,0.5)";
  ctx.fillRect(0, horizon - 2, VIEW.width, 3);
}

function drawSeaGlitter(ctx, game) {
  const plane = game.plane;
  const spacing = 330;
  const startX = Math.floor((plane.x - 5200) / spacing) * spacing;
  const startY = Math.floor((plane.y - 1200) / spacing) * spacing;
  for (let gx = startX; gx < plane.x + 5200; gx += spacing) {
    for (let gy = startY; gy < plane.y + 7600; gy += spacing) {
      const jitterSeed = Math.abs(Math.round(gx / spacing) * 131 + Math.round(gy / spacing) * 17);
      const jx = gx + (seededRandom(jitterSeed, 1) - 0.5) * spacing * 0.8;
      const jy = gy + (seededRandom(jitterSeed, 2) - 0.5) * spacing * 0.8;
      const p = projectPoint(plane, jx, jy, 0);
      if (!p || p.y < horizonY(plane) + 4 || p.y > VIEW.height + 8) continue;
      // Sparkle hardest inside the sun's glitter path.
      const bearing = Math.atan2(jx - plane.x, jy - plane.y) * 180 / Math.PI;
      const sunAlignment = Math.max(0, 1 - Math.abs(headingDifferenceDeg(bearing, WORLD.sunAzimuth)) / 26);
      const shimmer = 0.5 + 0.5 * Math.sin(game.elapsed * 2.6 + jitterSeed);
      const alpha = 0.10 + sunAlignment * 0.72 * shimmer;
      const length = clamp(36 * p.scale, 3, 110) * (0.6 + sunAlignment);
      ctx.strokeStyle = sunAlignment > 0.25
        ? `rgba(255,205,130,${alpha})` : `rgba(170,225,225,${alpha * 0.7})`;
      ctx.lineWidth = clamp(2.4 * p.scale, 1, 4);
      ctx.beginPath();
      ctx.moveTo(p.x - length / 2, p.y);
      ctx.lineTo(p.x + length / 2, p.y);
      ctx.stroke();
    }
  }
}

/** Island outline points at a contour level t (1 = shoreline, 0 = peak). */
function islandContourPoints(island, t, steps = 30) {
  const points = [];
  const altFt = island.heightFt * Math.pow(Math.cos(Math.min(t, 1) * Math.PI * 0.5), 1.35);
  for (let i = 0; i < steps; i++) {
    const angle = i / steps * Math.PI * 2;
    const wobble = 1 + 0.12 * Math.sin(angle * 3 + island.seed) + 0.07 * Math.sin(angle * 5 + island.seed * 2.1);
    const lx = Math.cos(angle) * island.rx * t * wobble;
    const ly = Math.sin(angle) * island.ry * t * wobble;
    const cos = Math.cos(island.rot), sin = Math.sin(island.rot);
    points.push({
      x: island.x + lx * cos - ly * sin,
      y: island.y + lx * sin + ly * cos,
      altFt,
    });
  }
  return points;
}

function drawIsland(ctx, game, island) {
  const plane = game.plane;
  const distance = Math.hypot(island.x - plane.x, island.y - plane.y);
  if (distance > 12500) return;
  const levels = [
    { t: 1.04, colour: "#d9b078" },  // wet sand fringe
    { t: 0.97, colour: "#f0d49a" },  // dry beach
    { t: 0.86, colour: "#7fae56" },
    { t: 0.68, colour: "#4d8f4c" },
    { t: 0.5,  colour: "#33734a" },
    { t: 0.33, colour: "#245c40" },
    { t: 0.17, colour: island.kind === "volcano" ? "#6d5a52" : "#1b4a38" },
  ];
  for (const level of levels) {
    const polygon = projectPolygon(plane, islandContourPoints(island, level.t));
    if (!polygon) continue;
    tracePolygon(ctx, polygon);
    ctx.fillStyle = level.colour;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,50,40,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (distance < 6500) drawIslandVegetation(ctx, game, island, distance);
  if (island.kind === "volcano") drawVolcanoCrown(ctx, game, island);
  if (island.kind === "town" || island.kind === "village") drawHarbourTown(ctx, game, island);
  if (island.kind === "lighthouse") drawLighthouse(ctx, game, island);
}

function drawIslandVegetation(ctx, game, island, distance) {
  const plane = game.plane;
  const treeCount = island.kind === "volcano" ? 26 : 52;
  for (let i = 0; i < treeCount; i++) {
    const angle = seededRandom(island.seed, i * 3) * Math.PI * 2;
    const factor = 0.25 + seededRandom(island.seed, i * 3 + 1) * 0.58;
    const lx = Math.cos(angle) * island.rx * factor;
    const ly = Math.sin(angle) * island.ry * factor;
    const cos = Math.cos(island.rot), sin = Math.sin(island.rot);
    const wx = island.x + lx * cos - ly * sin;
    const wy = island.y + lx * sin + ly * cos;
    const altFt = island.heightFt * Math.pow(Math.cos(factor * Math.PI * 0.5), 1.35);
    const p = projectPoint(plane, wx, wy, altFt);
    if (!p) continue;
    const size = clamp(30 * p.scale, 1.6, 17);
    if (size < 2.2) continue;
    // Canopy blob with a sunlit shoulder; palms near the beach lean.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - size * 0.55, size * 0.62, size * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = factor > 0.68 ? "#2f7d4a" : "#1e5c3a";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x - size * 0.22, p.y - size * 0.78, size * 0.34, size * 0.26, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(150,205,110,0.75)";
    ctx.fill();
    if (factor > 0.7 && size > 6) {
      ctx.strokeStyle = "#6d4c2f";
      ctx.lineWidth = Math.max(1, size * 0.12);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + size * 0.3, p.y - size * 0.6, p.x + size * 0.18, p.y - size * 1.05);
      ctx.stroke();
    }
  }
}

function drawVolcanoCrown(ctx, game, island) {
  const p = projectPoint(game.plane, island.x, island.y, island.heightFt);
  if (!p) return;
  const crater = clamp(150 * p.scale, 4, 90);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, crater, crater * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#4a3a36";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, crater * 0.55, crater * 0.18, 0, 0, Math.PI * 2);
  const lavaGlow = 0.65 + 0.35 * Math.sin(game.elapsed * 1.7);
  ctx.fillStyle = `rgba(255,${Math.round(105 + 40 * lavaGlow)},40,0.95)`;
  ctx.fill();
  // Smoke puffs curling away on the trade wind.
  for (let i = 0; i < 6; i++) {
    const rise = ((game.elapsed * 0.05 + i / 6) % 1);
    const sx = p.x + rise * crater * 2.6;
    const sy = p.y - rise * crater * 1.9;
    const r = crater * (0.34 + rise * 0.75);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(226,205,205,${0.4 * (1 - rise)})`;
    ctx.fill();
  }
}

function drawHarbourTown(ctx, game, island) {
  const plane = game.plane;
  const houses = island.kind === "town" ? 34 : 16;
  for (let i = 0; i < houses; i++) {
    const angle = seededRandom(island.seed + 5, i * 2) * Math.PI * 2;
    const factor = 0.18 + seededRandom(island.seed + 5, i * 2 + 1) * 0.42;
    const wx = island.x + Math.cos(angle) * island.rx * factor * 0.9;
    const wy = island.y + Math.sin(angle) * island.ry * factor * 0.9 - island.ry * 0.18;
    const altFt = island.heightFt * Math.pow(Math.cos(factor * Math.PI * 0.5), 1.35);
    const p = projectPoint(plane, wx, wy, altFt);
    if (!p) continue;
    const w = clamp(34 * p.scale, 2, 26);
    if (w < 3) continue;
    const h = w * 0.72;
    ctx.fillStyle = ["#f2e3c2", "#e8cfae", "#dfe8e2", "#f0d0b8"][i % 4];
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h);
    ctx.lineTo(p.x, p.y - h - w * 0.42);
    ctx.lineTo(p.x + w * 0.62, p.y - h);
    ctx.closePath();
    ctx.fillStyle = i % 3 === 0 ? "#b3502f" : "#8a5a3b";
    ctx.fill();
    // Windows coming on for the evening.
    ctx.fillStyle = "rgba(255,196,92,0.95)";
    const win = Math.max(1.4, w * 0.16);
    ctx.fillRect(p.x - w * 0.3, p.y - h * 0.62, win, win);
    ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, win, win);
  }
}

function drawLighthouse(ctx, game, island) {
  const wx = island.x + island.rx * 0.72, wy = island.y - island.ry * 0.45;
  const base = projectPoint(game.plane, wx, wy, 60);
  if (!base) return;
  const height = clamp(240 * base.scale, 8, 150);
  const width = height * 0.2;
  // Rotating beam first, so the tower stands in front of it.
  const beamAngle = game.elapsed * 0.55;
  const beamLength = height * 5.2;
  const gradient = ctx.createRadialGradient(base.x, base.y - height, 2, base.x, base.y - height, beamLength);
  gradient.addColorStop(0, "rgba(255,240,180,0.5)");
  gradient.addColorStop(1, "rgba(255,240,180,0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - height);
  ctx.lineTo(base.x + Math.cos(beamAngle) * beamLength, base.y - height + Math.sin(beamAngle) * beamLength * 0.24 - height * 0.4);
  ctx.lineTo(base.x + Math.cos(beamAngle) * beamLength, base.y - height + Math.sin(beamAngle) * beamLength * 0.24 + height * 0.4);
  ctx.closePath();
  ctx.fill();
  for (let band = 0; band < 4; band++) {
    const y0 = base.y - height * band / 4;
    const w0 = width * (1 - band * 0.13);
    ctx.fillStyle = band % 2 ? "#c94f38" : "#f6efe0";
    ctx.fillRect(base.x - w0 / 2, y0 - height / 4, w0, height / 4 + 1);
  }
  ctx.fillStyle = "#2b3540";
  ctx.fillRect(base.x - width * 0.42, base.y - height - height * 0.14, width * 0.84, height * 0.14);
  ctx.beginPath();
  ctx.arc(base.x, base.y - height - height * 0.06, Math.max(2, width * 0.3), 0, Math.PI * 2);
  ctx.fillStyle = "#ffe9a8";
  ctx.fill();
}

function drawLagoonLane(ctx, game) {
  const plane = game.plane;
  const points = [];
  for (let i = 0; i < 36; i++) {
    const angle = i / 36 * Math.PI * 2;
    points.push({ x: LAGOON.x + Math.cos(angle) * LAGOON.rx, y: LAGOON.y + Math.sin(angle) * LAGOON.ry, altFt: 2 });
  }
  const polygon = projectPolygon(plane, points);
  if (polygon) {
    tracePolygon(ctx, polygon);
    ctx.fillStyle = "rgba(64,196,196,0.20)";
    ctx.fill();
    ctx.strokeStyle = "rgba(140,240,230,0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Orange mooring buoys marking the splashdown lane.
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * Math.PI * 2;
    const p = projectPoint(plane, LAGOON.x + Math.cos(angle) * LAGOON.rx, LAGOON.y + Math.sin(angle) * LAGOON.ry, 4);
    if (!p) continue;
    const r = clamp(9 * p.scale, 1.5, 9);
    ctx.beginPath();
    ctx.arc(p.x, p.y - r * 0.4, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ff8c42";
    ctx.fill();
    ctx.fillStyle = "#fff3e0";
    ctx.fillRect(p.x - r, p.y - r * 0.55, r * 2, r * 0.34);
  }
}

function runwayCorner(along, across) {
  const rad = RUNWAY.headingDeg * Math.PI / 180;
  return {
    x: RUNWAY.x + Math.sin(rad) * along + Math.cos(rad) * across,
    y: RUNWAY.y + Math.cos(rad) * along - Math.sin(rad) * across,
    altFt: RUNWAY.elevationFt,
  };
}

function drawRunway(ctx, game) {
  const plane = game.plane;
  const halfL = RUNWAY.lengthM / 2, halfW = RUNWAY.widthM / 2;
  const apron = projectPolygon(plane, [
    runwayCorner(-halfL - 70, -halfW - 82), runwayCorner(-halfL - 70, halfW + 82),
    runwayCorner(halfL + 70, halfW + 82), runwayCorner(halfL + 70, -halfW - 82),
  ]);
  if (apron) {
    tracePolygon(ctx, apron);
    ctx.fillStyle = "#6f9a52";
    ctx.fill();
  }
  const strip = projectPolygon(plane, [
    runwayCorner(-halfL, -halfW), runwayCorner(-halfL, halfW),
    runwayCorner(halfL, halfW), runwayCorner(halfL, -halfW),
  ]);
  if (!strip) return;
  tracePolygon(ctx, strip);
  const stripGradient = ctx.createLinearGradient(0, strip[0].y, 0, strip[2].y);
  stripGradient.addColorStop(0, "#4b5560");
  stripGradient.addColorStop(1, "#2e363e");
  ctx.fillStyle = stripGradient;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Threshold piano keys, centreline dashes and the big 36.
  ctx.fillStyle = "rgba(250,250,246,0.92)";
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const bar = projectPolygon(plane, [
      runwayCorner(-halfL + 12, i * 6.4 - 1.7), runwayCorner(-halfL + 12, i * 6.4 + 1.7),
      runwayCorner(-halfL + 66, i * 6.4 + 1.7), runwayCorner(-halfL + 66, i * 6.4 - 1.7),
    ]);
    if (bar) { tracePolygon(ctx, bar); ctx.fill(); }
  }
  for (let along = -halfL + 120; along < halfL - 60; along += 92) {
    const dash = projectPolygon(plane, [
      runwayCorner(along, -1.5), runwayCorner(along, 1.5),
      runwayCorner(along + 44, 1.5), runwayCorner(along + 44, -1.5),
    ]);
    if (dash) { tracePolygon(ctx, dash); ctx.fill(); }
  }
  const numbers = projectPoint(plane, ...Object.values(runwayCorner(-halfL + 150, 0)).slice(0, 2), RUNWAY.elevationFt);
  if (numbers && numbers.scale > 0.12) {
    ctx.save();
    ctx.translate(numbers.x, numbers.y);
    ctx.font = `800 ${clamp(64 * numbers.scale, 10, 92)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(250,250,246,0.9)";
    ctx.fillText("36", 0, 0);
    ctx.restore();
  }

  // Edge lights coming on for dusk, plus PAPI glidepath lamps.
  for (let along = -halfL; along <= halfL; along += 82) {
    for (const side of [-1, 1]) {
      const corner = runwayCorner(along, side * (halfW + 7));
      const p = projectPoint(plane, corner.x, corner.y, RUNWAY.elevationFt + 3);
      if (!p) continue;
      const r = clamp(5.5 * p.scale, 1.2, 7);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,214,130,0.28)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe6ae";
      ctx.fill();
    }
  }
  const glideFt = RUNWAY.elevationFt + Math.max(0, (-halfL + 260) - (plane.y - RUNWAY.y)) * 0.0;
  for (let i = 0; i < 4; i++) {
    const corner = runwayCorner(-halfL + 240, -(halfW + 26 + i * 13));
    const p = projectPoint(plane, corner.x, corner.y, RUNWAY.elevationFt + 4);
    if (!p) continue;
    const idealAlt = RUNWAY.elevationFt + Math.max(0, (RUNWAY.y - halfL + 240 - plane.y)) * 1.75;
    const onGlide = plane.altFt > idealAlt - 90 - i * 55;
    const r = clamp(6 * p.scale, 1.4, 8);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = onGlide ? "#ffffff" : "#ff4b3e";
    ctx.fill();
  }
  drawStripBuildings(ctx, game);
}

function drawStripBuildings(ctx, game) {
  const plane = game.plane;
  // Hangar, fuel drums and a windsock beside the threshold.
  const hangarBase = runwayCorner(-RUNWAY.lengthM / 2 + 120, -(RUNWAY.widthM / 2 + 105));
  const p = projectPoint(plane, hangarBase.x, hangarBase.y, RUNWAY.elevationFt);
  if (p) {
    const w = clamp(150 * p.scale, 4, 210), h = w * 0.42;
    ctx.fillStyle = "#7d8a8c";
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - h, w / 2, h * 0.55, 0, Math.PI, 0);
    ctx.fillStyle = "#a9b6b2";
    ctx.fill();
    ctx.fillStyle = "rgba(255,196,92,0.95)";
    ctx.fillRect(p.x - w * 0.32, p.y - h * 0.55, Math.max(2, w * 0.1), Math.max(2, h * 0.22));
    ctx.fillRect(p.x + w * 0.18, p.y - h * 0.55, Math.max(2, w * 0.1), Math.max(2, h * 0.22));
  }
  const sockBase = runwayCorner(-RUNWAY.lengthM / 2 + 60, RUNWAY.widthM / 2 + 42);
  const sock = projectPoint(plane, sockBase.x, sockBase.y, RUNWAY.elevationFt);
  if (sock) {
    const pole = clamp(90 * sock.scale, 3, 110);
    ctx.strokeStyle = "#e8e2d2";
    ctx.lineWidth = Math.max(1, pole * 0.035);
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x, sock.y - pole);
    ctx.stroke();
    const flap = Math.sin(game.elapsed * 3.2) * pole * 0.05;
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - pole);
    ctx.lineTo(sock.x + pole * 0.62, sock.y - pole * 0.88 + flap);
    ctx.lineTo(sock.x, sock.y - pole * 0.76);
    ctx.closePath();
    ctx.fillStyle = "#ff8c42";
    ctx.fill();
  }
}

function drawDropMeadow(ctx, game) {
  const plane = game.plane;
  for (const ring of [
    { r: DROP_ZONE.radiusM, colour: "rgba(255,255,255,0.85)", width: 7 },
    { r: DROP_ZONE.radiusM * 0.62, colour: "rgba(255,140,66,0.9)", width: 7 },
    { r: DROP_ZONE.bullseyeM, colour: "rgba(255,214,92,0.95)", width: 9 },
  ]) {
    const points = [];
    for (let i = 0; i < 40; i++) {
      const angle = i / 40 * Math.PI * 2;
      points.push({ x: DROP_ZONE.x + Math.cos(angle) * ring.r, y: DROP_ZONE.y + Math.sin(angle) * ring.r, altFt: 128 });
    }
    const polygon = projectPolygon(plane, points);
    if (!polygon) continue;
    tracePolygon(ctx, polygon);
    ctx.strokeStyle = ring.colour;
    ctx.lineWidth = ring.width;
    ctx.stroke();
  }
  const centre = projectPoint(plane, DROP_ZONE.x, DROP_ZONE.y, 128);
  if (centre) {
    const size = clamp(60 * centre.scale, 4, 70);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.beginPath();
    ctx.moveTo(centre.x - size, centre.y); ctx.lineTo(centre.x + size, centre.y);
    ctx.moveTo(centre.x, centre.y - size * 0.4); ctx.lineTo(centre.x, centre.y + size * 0.4);
    ctx.stroke();
  }
}

function drawCourierRings(ctx, game) {
  const plane = game.plane;
  // Far gates first so the near one draws on top.
  const order = COURIER_RINGS.map((ring, index) => ({ ring, index }))
    .sort((a, b) => Math.hypot(b.ring.x - plane.x, b.ring.y - plane.y) -
                    Math.hypot(a.ring.x - plane.x, a.ring.y - plane.y));
  for (const { ring, index } of order) {
    const passed = index < game.progress.ringsPassed;
    const isNext = index === game.progress.ringsPassed;
    const p = projectPoint(plane, ring.x, ring.y, ring.altFt);
    if (!p || p.fwd > 9000) continue;
    const radius = clamp(ring.radiusM * p.scale, 6, 880);
    if (radius < 7 && !isNext) continue;
    const pulse = isNext ? 1 + Math.sin(game.elapsed * 4.2) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.94);
    if (isNext) {
      // A soft pillar of light so the eye finds the gate across the sea.
      const pillar = ctx.createLinearGradient(0, -radius * 2.6, 0, radius * 2.6);
      pillar.addColorStop(0, "rgba(255,205,92,0)");
      pillar.addColorStop(0.5, "rgba(255,205,92,0.20)");
      pillar.addColorStop(1, "rgba(255,205,92,0)");
      ctx.fillStyle = pillar;
      ctx.fillRect(-radius * 0.16, -radius * 2.6, radius * 0.32, radius * 5.2);
    }
    ctx.shadowColor = passed ? "rgba(90,255,170,0.8)" : "rgba(255,190,60,0.95)";
    ctx.shadowBlur = isNext ? 34 : 16;
    ctx.beginPath();
    ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = passed ? "rgba(110,255,180,0.75)" : isNext ? "#ffd75e" : "rgba(255,190,80,0.55)";
    ctx.lineWidth = clamp(radius * 0.075, 3, 30);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, radius * pulse * 0.93, 0, Math.PI * 2);
    ctx.strokeStyle = passed ? "rgba(220,255,235,0.8)" : "rgba(255,246,214,0.95)";
    ctx.lineWidth = clamp(radius * 0.028, 1.5, 10);
    ctx.stroke();
    // Chevrons around the rim point the way through.
    const chevrons = 8;
    for (let i = 0; i < chevrons; i++) {
      const angle = i / chevrons * Math.PI * 2 + game.elapsed * (isNext ? 0.5 : 0.12);
      const cx = Math.cos(angle) * radius * pulse, cy = Math.sin(angle) * radius * pulse;
      const dot = clamp(radius * 0.05, 2, 13);
      ctx.beginPath();
      ctx.arc(cx, cy, dot, 0, Math.PI * 2);
      ctx.fillStyle = passed ? "#b9ffd9" : "#fff0bd";
      ctx.fill();
    }
    ctx.restore();
    if (isNext && radius > 26) {
      ctx.font = `800 ${clamp(radius * 0.24, 15, 44)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,240,200,0.95)";
      ctx.fillText(String(index + 1), p.x, p.y - radius * pulse - 14);
    }
  }
}

function drawBoats(ctx, game) {
  const plane = game.plane;
  for (const route of BOAT_ROUTES) {
    const cycle = (game.elapsed * route.speed + route.phase) % 2;
    const t = cycle < 1 ? cycle : 2 - cycle;
    const x = lerp(route.x1, route.x2, t), y = lerp(route.y1, route.y2, t);
    const p = projectPoint(plane, x, y, 0);
    if (!p || p.fwd > 8000) continue;
    const size = clamp(46 * p.scale, 2, 64);
    if (size < 3) continue;
    // Wake first, then hull and cabin.
    ctx.strokeStyle = "rgba(230,248,248,0.5)";
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.beginPath();
    ctx.moveTo(p.x - size * 0.5, p.y);
    ctx.lineTo(p.x - size * 1.9, p.y + size * 0.34);
    ctx.moveTo(p.x + size * 0.5, p.y);
    ctx.lineTo(p.x + size * 1.9, p.y + size * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - size * 0.85, p.y - size * 0.24);
    ctx.lineTo(p.x + size * 0.85, p.y - size * 0.24);
    ctx.lineTo(p.x + size * 0.55, p.y + size * 0.14);
    ctx.lineTo(p.x - size * 0.55, p.y + size * 0.14);
    ctx.closePath();
    ctx.fillStyle = route.hull;
    ctx.fill();
    ctx.fillStyle = "#f6efe0";
    ctx.fillRect(p.x - size * 0.3, p.y - size * 0.58, size * 0.6, size * 0.36);
    ctx.fillStyle = "rgba(255,196,92,0.95)";
    ctx.fillRect(p.x - size * 0.18, p.y - size * 0.5, size * 0.14, size * 0.14);
    ctx.fillRect(p.x + size * 0.08, p.y - size * 0.5, size * 0.14, size * 0.14);
  }
}

function drawBirds(ctx, game) {
  const plane = game.plane;
  for (const flock of BIRD_FLOCKS) {
    for (let i = 0; i < flock.count; i++) {
      const angle = game.elapsed * flock.speed + flock.phase + i * 0.35;
      const radius = flock.radiusM * (0.7 + (i % 4) * 0.16);
      const x = flock.x + Math.cos(angle) * radius + (i % 3) * 36;
      const y = flock.y + Math.sin(angle) * radius;
      const p = projectPoint(plane, x, y, flock.altFt + Math.sin(game.elapsed + i) * 26);
      if (!p || p.fwd > 6000) continue;
      const wing = clamp(13 * p.scale, 2, 17);
      if (wing < 2.4) continue;
      const flap = Math.sin(game.elapsed * 9 + i * 1.7) * wing * 0.5;
      ctx.strokeStyle = "rgba(38,34,54,0.85)";
      ctx.lineWidth = Math.max(1, wing * 0.14);
      ctx.beginPath();
      ctx.moveTo(p.x - wing, p.y - flap);
      ctx.quadraticCurveTo(p.x - wing * 0.3, p.y + wing * 0.22, p.x, p.y);
      ctx.quadraticCurveTo(p.x + wing * 0.3, p.y + wing * 0.22, p.x + wing, p.y - flap);
      ctx.stroke();
    }
  }
}

function drawFallingCargo(ctx, game) {
  const cargo = game.progress.cargo;
  const p = projectPoint(game.plane, cargo.x, cargo.y, cargo.altFt);
  if (!p) return;
  const size = clamp(17 * p.scale, 3, 46);
  if (cargo.chuteOpen && cargo.state === "falling") {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - size * 1.7, size * 1.5, size * 0.62, 0, Math.PI, 0);
    ctx.fillStyle = "#ff8c42";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - size * 1.7, size * 0.55, size * 0.62, 0, Math.PI, 0);
    ctx.fillStyle = "#fff3e0";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,243,224,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - size * 1.45, p.y - size * 1.65); ctx.lineTo(p.x - size * 0.4, p.y - size * 0.4);
    ctx.moveTo(p.x + size * 1.45, p.y - size * 1.65); ctx.lineTo(p.x + size * 0.4, p.y - size * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
  ctx.strokeStyle = "#5e3c24";
  ctx.lineWidth = Math.max(1, size * 0.09);
  ctx.strokeRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
  ctx.beginPath();
  ctx.moveTo(p.x - size * 0.5, p.y - size * 0.5); ctx.lineTo(p.x + size * 0.5, p.y + size * 0.5);
  ctx.moveTo(p.x + size * 0.5, p.y - size * 0.5); ctx.lineTo(p.x - size * 0.5, p.y + size * 0.5);
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.arc(p.x, p.y - size * 0.62, Math.max(1.6, size * 0.13), 0, Math.PI * 2);
  ctx.fill();
}
