// hud.js — the glass cockpit: speed and altitude tapes, compass ribbon,
// artificial horizon, throttle/fuel/damage cluster, archipelago minimap,
// mission panel, warnings, and the title / briefing / debrief screens.
// Everything is sized to stay readable when the screenshot shrinks.

import {
  ISLANDS, RUNWAY, COURIER_RINGS, clamp, compassLabel, bearingDeg,
  headingDifferenceDeg, distanceM,
} from "./world.js";
import { MISSIONS, currentObjective, gradeForScore, gradeBlurb } from "./missions.js";

const PANEL = "rgba(7,28,38,0.78)";
const PANEL_EDGE = "rgba(127,231,220,0.55)";
const CYAN = "#7fe7dc";
const AMBER = "#ffd75e";
const TEXT = "#eafffa";
const MUTED = "#9fd4ce";

function roundedPanel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, colour = MUTED, size = 14, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

/** All in-flight instruments. Drawn over the world and aircraft. */
export function drawInstrumentCluster(ctx, game) {
  drawCompassRibbon(ctx, game);
  drawSpeedTape(ctx, game);
  drawAltitudeTape(ctx, game);
  drawArtificialHorizon(ctx, game);
  drawMissionPanel(ctx, game);
  drawScorePanel(ctx, game);
  drawEngineCluster(ctx, game);
  drawArchipelagoMinimap(ctx, game);
  drawObjectivePointer(ctx, game);
  drawWarnings(ctx, game);
  drawMessageBanner(ctx, game);
}

function drawCompassRibbon(ctx, game) {
  const plane = game.plane;
  const x = 410, y = 16, w = 460, h = 62;
  roundedPanel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 10);
  ctx.clip();
  const pxPerDeg = 4.6;
  for (let deg = -60; deg <= 60; deg += 5) {
    const heading = ((Math.round(plane.headingDeg / 5) * 5 + deg) % 360 + 360) % 360;
    const offset = headingDifferenceDeg(plane.headingDeg, heading);
    const sx = x + w / 2 + offset * pxPerDeg;
    if (sx < x + 8 || sx > x + w - 8) continue;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? TEXT : MUTED;
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, y + h - 8);
    ctx.lineTo(sx, y + h - (major ? 24 : 16));
    ctx.stroke();
    if (major) {
      const text = heading % 90 === 0 ? compassLabel(heading) : String(heading / 10).padStart(2, "0");
      label(ctx, text, sx, y + 26, heading % 90 === 0 ? AMBER : TEXT, heading % 90 === 0 ? 21 : 16, "center", 800);
    }
  }
  ctx.restore();
  // Lubber line + digital heading readout.
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 10, y + 4);
  ctx.lineTo(x + w / 2 + 10, y + 4);
  ctx.lineTo(x + w / 2, y + 17);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  label(ctx, `${String(Math.round(plane.headingDeg) % 360).padStart(3, "0")}° ${compassLabel(plane.headingDeg)}`,
    x + w / 2, y + h + 26, TEXT, 22, "center", 800);
}

function drawSpeedTape(ctx, game) {
  const plane = game.plane;
  const x = 18, y = 196, w = 104, h = 308;
  roundedPanel(ctx, x, y, w, h);
  label(ctx, "SPEED", x + w / 2, y + 26, MUTED, 15, "center");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 34, w - 10, h - 96, 8);
  ctx.clip();
  const pxPerKt = 2.5;
  for (let kt = 0; kt <= 200; kt += 10) {
    const sy = y + h / 2 - 16 + (plane.speedKt - kt) * pxPerKt;
    if (sy < y + 56 || sy > y + h - 64) continue;
    const stallBand = kt < (plane.flapsDown ? 43 : 52);
    ctx.strokeStyle = stallBand ? "#ff6b5e" : kt > 168 ? "#ff6b5e" : MUTED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w - 34, sy);
    ctx.lineTo(x + w - 12, sy);
    ctx.stroke();
    label(ctx, String(kt), x + 14, sy + 6, stallBand ? "#ff9a8f" : TEXT, 17, "left", 700);
  }
  ctx.restore();
  // Current value box with a pointer.
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h - 54, w - 16, 44, 9);
  ctx.fillStyle = plane.stalled ? "rgba(150,30,24,0.92)" : "rgba(10,60,72,0.95)";
  ctx.fill();
  ctx.strokeStyle = plane.stalled ? "#ff8a7a" : CYAN;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, `${Math.round(plane.speedKt)}`, x + w / 2 - 14, y + h - 22, TEXT, 32, "center", 800);
  label(ctx, "KT", x + w - 24, y + h - 22, CYAN, 16, "center", 800);
  ctx.beginPath();
  ctx.moveTo(x + w, y + h / 2 - 16);
  ctx.lineTo(x + w + 15, y + h / 2 - 25);
  ctx.lineTo(x + w + 15, y + h / 2 - 7);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
}

function drawAltitudeTape(ctx, game) {
  const plane = game.plane;
  const x = 1158, y = 196, w = 104, h = 308;
  roundedPanel(ctx, x, y, w, h);
  label(ctx, "ALTITUDE", x + w / 2, y + 26, MUTED, 15, "center");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 34, w - 10, h - 96, 8);
  ctx.clip();
  const pxPerFt = 0.24;
  for (let ft = 0; ft <= 4200; ft += 200) {
    const sy = y + h / 2 - 16 + (plane.altFt - ft) * pxPerFt;
    if (sy < y + 56 || sy > y + h - 64) continue;
    ctx.strokeStyle = MUTED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, sy);
    ctx.lineTo(x + 34, sy);
    ctx.stroke();
    label(ctx, String(ft), x + w - 10, sy + 6, TEXT, 16, "right", 700);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h - 54, w - 16, 44, 9);
  ctx.fillStyle = "rgba(10,60,72,0.95)";
  ctx.fill();
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, `${Math.round(plane.altFt)}`, x + w / 2 - 12, y + h - 22, TEXT, 30, "center", 800);
  label(ctx, "FT", x + w - 22, y + h - 22, CYAN, 15, "center", 800);
  // Vertical-speed needle beside the tape.
  const vs = clamp(plane.verticalFpm / 2200, -1, 1);
  ctx.strokeStyle = plane.verticalFpm >= 0 ? "#7dffb0" : "#ffb35e";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 14, y + h / 2 - 16);
  ctx.lineTo(x - 14, y + h / 2 - 16 - vs * 86);
  ctx.stroke();
  label(ctx, `${plane.verticalFpm >= 0 ? "+" : ""}${Math.round(plane.verticalFpm / 10) * 10}`, x - 14, y + h - 66, MUTED, 14, "center");
  label(ctx, "FPM", x - 14, y + h - 48, MUTED, 11, "center");
}

function drawArtificialHorizon(ctx, game) {
  const plane = game.plane;
  const cx = 640, cy = 150, r = 43;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bankDeg * Math.PI / 180);
  const pitchPx = plane.pitchDeg * 2.2;
  ctx.fillStyle = "#3d7ea6";
  ctx.fillRect(-r - 8, -r - 30 + pitchPx, (r + 8) * 2, r + 30);
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(-r - 8, pitchPx, (r + 8) * 2, r + 30);
  ctx.fillStyle = "#ffd75e";
  ctx.fillRect(-r - 8, pitchPx - 1.5, (r + 8) * 2, 3);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx - 10, cy + 7);
  ctx.moveTo(cx + 30, cy); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 10, cy + 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
}

function drawMissionPanel(ctx, game) {
  const mission = MISSIONS[game.progress.missionIndex];
  const x = 18, y = 16, w = 356, h = 104;
  roundedPanel(ctx, x, y, w, h);
  label(ctx, mission.title, x + 18, y + 34, AMBER, 25, "left", 800);
  const objective = currentObjective(game.progress, game.plane);
  const distKm = distanceM(game.plane.x, game.plane.y, objective.x, objective.y) / 1000;
  let line = `${objective.label} · ${distKm.toFixed(1)} km`;
  if (game.progress.missionIndex === 0) line += ` · combo ×${game.progress.combo}`;
  if (game.progress.missionIndex === 1) {
    line += game.progress.cargo.state === "loaded" ? " · crate aboard — X drops" : " · crate away!";
  }
  if (game.progress.missionIndex === 2) line += game.plane.gearDown ? " · gear down" : " · GEAR UP (G)";
  label(ctx, line, x + 18, y + 64, TEXT, 18, "left", 700);
  const mins = Math.max(0, Math.floor(game.timeLeftS / 60));
  const secs = Math.max(0, Math.floor(game.timeLeftS % 60));
  label(ctx, `DUSK IN ${mins}:${String(secs).padStart(2, "0")}`, x + 18, y + 90,
    game.timeLeftS < 45 ? "#ff9a8f" : MUTED, 16, "left", 800);
  label(ctx, `WIND ${Math.round(game.plane.windKt)} KT`, x + w - 18, y + 90, MUTED, 16, "right", 700);
}

function drawScorePanel(ctx, game) {
  const x = 918, y = 16, w = 344, h = 104;
  roundedPanel(ctx, x, y, w, h);
  label(ctx, "COURIER FEES", x + 18, y + 32, MUTED, 15, "left");
  label(ctx, `${game.totalScore + game.progress.points}`, x + w - 18, y + 44, AMBER, 40, "right", 800);
  const flags = [
    game.plane.flapsDown ? "FLAPS" : "clean",
    game.plane.gearDown ? "GEAR ↓" : "gear ↑",
    game.cameraMode === "cockpit" ? "COCKPIT" : "CHASE",
    ...(game.muted ? ["MUTED"] : []),
  ].join("  ·  ");
  label(ctx, flags, x + 18, y + 74, TEXT, 16, "left", 700);
  label(ctx, "C camera · P pause · M mute", x + 18, y + 96, MUTED, 13, "left");
}

function drawEngineCluster(ctx, game) {
  const plane = game.plane;
  const x = 18, y = 586, w = 318, h = 118;
  roundedPanel(ctx, x, y, w, h);
  // Throttle lever track.
  label(ctx, "THROTTLE", x + 16, y + 28, MUTED, 14);
  label(ctx, `${Math.round(plane.throttle * 100)}%`, x + w - 16, y + 30, TEXT, 21, "right", 800);
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 38, w - 32, 16, 8);
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  ctx.fill();
  const throttleGradient = ctx.createLinearGradient(x + 16, 0, x + w - 16, 0);
  throttleGradient.addColorStop(0, "#2e9e8f");
  throttleGradient.addColorStop(0.75, "#ffd75e");
  throttleGradient.addColorStop(1, "#ff8c42");
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 38, (w - 32) * plane.throttle, 16, 8);
  ctx.fillStyle = throttleGradient;
  ctx.fill();
  // Fuel and damage bars.
  drawGaugeBar(ctx, x + 16, y + 72, 138, "FUEL", plane.fuelPct / 100,
    plane.fuelPct < 18 ? "#ff6b5e" : "#57d9a3", `${Math.round(plane.fuelPct)}%`);
  drawGaugeBar(ctx, x + 172, y + 72, 130, "DAMAGE", plane.damagePct / 100,
    plane.damagePct > 55 ? "#ff6b5e" : "#ffb35e", `${Math.round(plane.damagePct)}%`);
}

function drawGaugeBar(ctx, x, y, w, name, fraction, colour, value) {
  label(ctx, name, x, y + 4, MUTED, 13);
  label(ctx, value, x + w, y + 4, TEXT, 15, "right", 800);
  ctx.beginPath();
  ctx.roundRect(x, y + 10, w, 13, 6);
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  ctx.fill();
  if (fraction > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x, y + 10, w * clamp(fraction, 0, 1), 13, 6);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

function drawArchipelagoMinimap(ctx, game) {
  const x = 1032, y = 520, w = 230, h = 184;
  roundedPanel(ctx, x, y, w, h);
  label(ctx, "LANGIT ARUS", x + 14, y + 24, MUTED, 13);
  label(ctx, "N ↑", x + w - 14, y + 24, AMBER, 15, "right", 800);
  const mapX = (wx) => x + 14 + (wx + 5400) / 10800 * (w - 28);
  const mapY = (wy) => y + h - 14 - (wy + 6600) / 14000 * (h - 48);
  // Sea tint inside the frame.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 32, w - 16, h - 42, 8);
  ctx.clip();
  ctx.fillStyle = "rgba(24,90,110,0.55)";
  ctx.fillRect(x + 8, y + 32, w - 16, h - 42);
  for (const island of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.y),
      Math.max(3, island.rx / 10800 * (w - 28)), Math.max(2.4, island.ry / 14000 * (h - 48)),
      -island.rot, 0, Math.PI * 2);
    ctx.fillStyle = island.kind === "volcano" ? "#8a6a52" : "#3f8f57";
    ctx.fill();
    ctx.strokeStyle = "rgba(240,212,154,0.8)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Courier route: gates as gold dots, the next one pulsing.
  if (game.progress.missionIndex === 0) {
    ctx.strokeStyle = "rgba(255,215,94,0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    COURIER_RINGS.forEach((ring, i) => {
      if (i === 0) ctx.moveTo(mapX(ring.x), mapY(ring.y));
      else ctx.lineTo(mapX(ring.x), mapY(ring.y));
    });
    ctx.stroke();
    ctx.setLineDash([]);
    COURIER_RINGS.forEach((ring, i) => {
      const isNext = i === game.progress.ringsPassed;
      ctx.beginPath();
      ctx.arc(mapX(ring.x), mapY(ring.y), isNext ? 5 + Math.sin(game.elapsed * 5) * 1.6 : 3, 0, Math.PI * 2);
      ctx.fillStyle = i < game.progress.ringsPassed ? "#7dffb0" : AMBER;
      ctx.fill();
    });
  }
  // Runway tick and objective marker.
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(mapX(RUNWAY.x), mapY(RUNWAY.y - RUNWAY.lengthM / 2));
  ctx.lineTo(mapX(RUNWAY.x), mapY(RUNWAY.y + RUNWAY.lengthM / 2));
  ctx.stroke();
  const objective = currentObjective(game.progress, game.plane);
  ctx.beginPath();
  ctx.arc(mapX(objective.x), mapY(objective.y), 7 + Math.sin(game.elapsed * 5) * 2, 0, Math.PI * 2);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
  // The courier herself: a little arrow that turns with the nose.
  const px = mapX(game.plane.x), py = mapY(game.plane.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.headingDeg * Math.PI / 180);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#0f5a66";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawObjectivePointer(ctx, game) {
  const objective = currentObjective(game.progress, game.plane);
  const bearing = bearingDeg(game.plane.x, game.plane.y, objective.x, objective.y);
  const relative = headingDifferenceDeg(game.plane.headingDeg, bearing);
  const cx = 640, cy = 260;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(relative * Math.PI / 180);
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 5);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,215,94,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(90,54,8,0.8)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  const altDelta = Math.round(objective.altFt - game.plane.altFt);
  if (Math.abs(altDelta) > 90) {
    label(ctx, altDelta > 0 ? `▲ ${altDelta} FT` : `▼ ${Math.abs(altDelta)} FT`,
      cx + 44, cy + 6, AMBER, 16, "left", 800);
  }
}

function drawWarnings(ctx, game) {
  const plane = game.plane;
  const warnings = [];
  if (plane.stalled) warnings.push("⚠ STALL — NOSE DOWN, POWER ON");
  if (plane.overspeed) warnings.push("⚠ OVERSPEED — THROTTLE BACK");
  if (plane.fuelPct <= 0) warnings.push("⚠ FUEL EMPTY — GLIDE FOR THE LAGOON");
  else if (plane.fuelPct < 15) warnings.push("⚠ LOW FUEL");
  if (game.progress.missionIndex === 2 && !plane.gearDown && plane.altFt < 700) {
    warnings.push("⚠ GEAR UP FOR THE STRIP — PRESS G");
  }
  warnings.slice(0, 2).forEach((text, i) => {
    if (Math.floor(game.elapsed * 2.4) % 2 === 1 && i === 0) return; // blink
    const y = 292 + i * 44;
    ctx.font = "800 27px \"Trebuchet MS\", sans-serif";
    const w = ctx.measureText(text).width + 44;
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, y - 32, w, 42, 10);
    ctx.fillStyle = "rgba(150,30,24,0.88)";
    ctx.fill();
    ctx.strokeStyle = "#ffb3a3";
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, text, 640, y, "#fff1ea", 27, "center", 800);
  });
}

function drawMessageBanner(ctx, game) {
  const progress = game.progress;
  if (!progress.message || game.elapsed > progress.messageUntil) return;
  let fontSize = 34;
  ctx.font = `800 ${fontSize}px "Trebuchet MS", sans-serif`;
  while (ctx.measureText(progress.message).width > 900 && fontSize > 20) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px "Trebuchet MS", sans-serif`;
  }
  const w = ctx.measureText(progress.message).width + 56;
  ctx.beginPath();
  ctx.roundRect(640 - w / 2, 330, w, 54, 13);
  ctx.fillStyle = "rgba(8,52,52,0.88)";
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  label(ctx, progress.message, 640, 368, "#fff3cf", fontSize, "center", 800);
}

/* ------------------------------------------------------------------ */
/* Screens: title, briefing, debrief, final grade, failure, pause.     */
/* ------------------------------------------------------------------ */

export function drawTitleScreen(ctx, game) {
  // A dusk-tinted veil on the left keeps the type legible over the sea.
  const veil = ctx.createLinearGradient(0, 0, 820, 0);
  veil.addColorStop(0, "rgba(6,24,38,0.88)");
  veil.addColorStop(0.78, "rgba(6,24,38,0.62)");
  veil.addColorStop(1, "rgba(6,24,38,0)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 860, 720);

  label(ctx, "✈  ARCHIPELAGO COURIER", 56, 86, CYAN, 21, "left", 800);
  ctx.font = "900 92px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff3cf";
  ctx.shadowColor = "rgba(255,140,66,0.65)";
  ctx.shadowBlur = 26;
  ctx.fillText("LANGIT", 52, 172);
  ctx.fillText("ARUS", 52, 262);
  ctx.shadowBlur = 0;
  label(ctx, "Fly the evening parcels home before the light goes.", 56, 302, TEXT, 21, "left", 600);

  MISSIONS.forEach((mission, i) => {
    const y = 330 + i * 74;
    const selected = game.selectedMission === i;
    ctx.beginPath();
    ctx.roundRect(52, y, 520, 62, 13);
    ctx.fillStyle = selected ? "rgba(255,183,71,0.92)" : "rgba(9,42,56,0.82)";
    ctx.fill();
    ctx.strokeStyle = selected ? "#fff3cf" : PANEL_EDGE;
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.stroke();
    label(ctx, mission.title, 76, y + 40, selected ? "#3a2408" : TEXT, 26, "left", 800);
    label(ctx, ["8 golden gates", "1 medicine crate", "1 dusk landing"][i],
      548, y + 40, selected ? "#6b4510" : MUTED, 18, "right", 700);
  });

  label(ctx, "↑ ↓ choose mission · ENTER fly the evening from there", 56, 578, AMBER, 19, "left", 800);
  drawControlsCard(ctx, 52, 596, 620);
}

function drawControlsCard(ctx, x, y, w) {
  roundedPanel(ctx, x, y, w, 108);
  const rows = [
    ["W / S", "throttle", "← → / A D", "bank & turn"],
    ["↑ ↓ / mouse", "pitch (hold mouse)", "Q / E", "rudder"],
    ["F flaps · G gear", "Space airbrake", "X drop crate", "C camera · P pause"],
  ];
  rows.forEach((row, r) => {
    label(ctx, row[0], x + 18, y + 34 + r * 30, AMBER, 16, "left", 800);
    label(ctx, row[1], x + 168, y + 34 + r * 30, TEXT, 16, "left", 600);
    label(ctx, row[2], x + 330, y + 34 + r * 30, AMBER, 16, "left", 800);
    label(ctx, row[3], x + 486, y + 34 + r * 30, TEXT, 16, "left", 600);
  });
}

export function drawBriefingScreen(ctx, game) {
  const mission = MISSIONS[game.progress.missionIndex];
  const x = 290, y = 428, w = 700, h = 196;
  roundedPanel(ctx, x, y, w, h, 18);
  label(ctx, mission.title, x + 30, y + 48, AMBER, 32, "left", 800);
  wrapText(ctx, mission.brief, x + 30, y + 86, w - 60, 26, TEXT, 19);
  label(ctx, "ENTER — engine start", x + w / 2, y + h - 24, CYAN, 21, "center", 800);
}

export function drawDebriefScreen(ctx, game) {
  const mission = MISSIONS[game.progress.missionIndex];
  const x = 340, y = 196, w = 600, h = 300;
  roundedPanel(ctx, x, y, w, h, 18);
  label(ctx, "MISSION COMPLETE", x + w / 2, y + 52, "#7dffb0", 30, "center", 800);
  label(ctx, mission.title, x + w / 2, y + 92, TEXT, 24, "center", 700);
  label(ctx, `+${game.progress.points}`, x + w / 2, y + 162, AMBER, 64, "center", 800);
  label(ctx, "courier fees", x + w / 2, y + 192, MUTED, 16, "center");
  if (game.progress.message) {
    label(ctx, game.progress.message, x + w / 2, y + 232, TEXT, 18, "center", 600);
  }
  const last = game.progress.missionIndex >= MISSIONS.length - 1;
  label(ctx, last ? "ENTER — the evening's verdict" : "ENTER — next job",
    x + w / 2, y + h - 30, CYAN, 21, "center", 800);
}

export function drawFinalScreen(ctx, game) {
  const grade = gradeForScore(game.totalScore);
  const x = 320, y = 150, w = 640, h = 400;
  roundedPanel(ctx, x, y, w, h, 20);
  label(ctx, "THE EVENING'S VERDICT", x + w / 2, y + 54, MUTED, 19, "center", 800);
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 168, 74, 0, Math.PI * 2);
  ctx.fillStyle = grade === "S" ? "rgba(255,183,71,0.95)" : "rgba(16,80,92,0.95)";
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.stroke();
  label(ctx, grade, x + w / 2, y + 198, grade === "S" ? "#3a2408" : "#fff3cf", 92, "center", 900);
  label(ctx, `${game.totalScore} courier fees`, x + w / 2, y + 292, AMBER, 34, "center", 800);
  wrapText(ctx, gradeBlurb(grade), x + 70, y + 330, w - 140, 26, TEXT, 19, "center");
  label(ctx, "R — fly the evening again", x + w / 2, y + h - 28, CYAN, 20, "center", 800);
}

export function drawFailedScreen(ctx, game) {
  const x = 320, y = 210, w = 640, h = 270;
  roundedPanel(ctx, x, y, w, h, 18);
  label(ctx, "DOWN IN THE ARUS", x + w / 2, y + 60, "#ff9a8f", 36, "center", 800);
  wrapText(ctx, game.failReason, x + 60, y + 112, w - 120, 28, TEXT, 20, "center");
  label(ctx, `Fees banked so far: ${game.totalScore}`, x + w / 2, y + 186, AMBER, 22, "center", 700);
  label(ctx, "R — try the evening again", x + w / 2, y + h - 32, CYAN, 20, "center", 800);
}

export function drawPauseScreen(ctx, game) {
  ctx.fillStyle = "rgba(4,16,24,0.55)";
  ctx.fillRect(0, 0, 1280, 720);
  label(ctx, "PAUSED", 640, 330, TEXT, 54, "center", 900);
  label(ctx, "The trade wind waits. P or Esc to fly on.", 640, 376, MUTED, 20, "center");
  drawControlsCard(ctx, 330, 420, 620);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, colour, size, align = "left") {
  ctx.font = `600 ${size}px "Trebuchet MS", sans-serif`;
  const words = text.split(" ");
  let line = "", lineY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      label(ctx, line, align === "center" ? x + maxWidth / 2 : x, lineY, colour, size, align, 600);
      line = word;
      lineY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) label(ctx, line, align === "center" ? x + maxWidth / 2 : x, lineY, colour, size, align, 600);
}
