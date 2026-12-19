// aircraft.js — drawing "Arus", the little high-wing amphibian courier.
// Chase view shows her cream-and-teal hull, twin pontoons, blurred prop
// and blinking nav lights; cockpit view puts the pilot behind the panel.
// One job: make the aeroplane look built, flown and loved.

import { clamp, terrainHeightFt } from "./world.js";
import { projectPoint, VIEW } from "./render.js";

const HULL = "#f6ead2";
const TEAL = "#177e89";
const TEAL_DARK = "#0f5a66";
const ORANGE = "#ff8c42";
const INK = "rgba(24,38,48,0.55)";

/** Draw the aircraft in whichever camera the pilot selected. */
export function drawAircraft(ctx, game) {
  if (game.cameraMode === "cockpit") {
    drawCockpitView(ctx, game);
  } else {
    drawGroundShadow(ctx, game);
    drawChaseView(ctx, game);
  }
}

function drawGroundShadow(ctx, game) {
  const plane = game.plane;
  const surfaceFt = Math.max(0, terrainHeightFt(plane.x, plane.y));
  const heightFt = plane.altFt - surfaceFt;
  if (heightFt > 1500) return;
  const p = projectPoint(plane, plane.x + 26, plane.y + 10, surfaceFt);
  if (!p) return;
  const size = clamp(210 * p.scale, 8, 240);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-plane.bankDeg * Math.PI / 180 * 0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(8,30,40,${clamp(0.42 - heightFt / 4200, 0.08, 0.42)})`;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, size * 0.06, size * 0.32, size * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChaseView(ctx, game) {
  const plane = game.plane;
  const offsetX = game.planeScreenOffsetX ?? 0;
  const bobY = Math.sin(game.elapsed * 2.1) * 3;
  const cx = VIEW.centreX + offsetX;
  const cy = 512 - plane.pitchDeg * 4.6 + bobY;
  const scale = game.planeScale ?? 1;

  drawSprayAndVortices(ctx, game, cx, cy, scale);
  drawLandingLightBeam(ctx, game, cx, cy, scale);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bankDeg * 0.55 * Math.PI / 180);
  ctx.scale(scale, scale);

  drawPontoonsAndStruts(ctx, plane);
  drawTailFeathers(ctx, plane);
  drawMainWing(ctx, game);
  drawFuselage(ctx, game);
  drawPropellerBlur(ctx, game);
  drawNavigationLights(ctx, game);
  ctx.restore();

  drawExhaustPuffs(ctx, game, cx, cy, scale);
}

function drawPontoonsAndStruts(ctx, plane) {
  for (const side of [-1, 1]) {
    const px = side * 92;
    // Struts from hull and wing down to the float.
    ctx.strokeStyle = TEAL_DARK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 30, -28); ctx.lineTo(px, 66);
    ctx.moveTo(side * 34, 58); ctx.lineTo(px, 92);
    ctx.moveTo(side * 150, -66); ctx.lineTo(px, 40);
    ctx.stroke();
    // The float itself: a long teardrop with an orange cheatline.
    const floatGradient = ctx.createLinearGradient(px - 20, 0, px + 20, 0);
    floatGradient.addColorStop(0, "#d9c9a8");
    floatGradient.addColorStop(0.45, HULL);
    floatGradient.addColorStop(1, "#b7a37f");
    ctx.beginPath();
    ctx.moveTo(px, -16);
    ctx.quadraticCurveTo(px + 21, 18, px + 17, 84);
    ctx.quadraticCurveTo(px + 14, 138, px, 152);
    ctx.quadraticCurveTo(px - 14, 138, px - 17, 84);
    ctx.quadraticCurveTo(px - 21, 18, px, -16);
    ctx.closePath();
    ctx.fillStyle = floatGradient;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 16, 44);
    ctx.quadraticCurveTo(px, 56, px + 16, 44);
    ctx.lineTo(px + 15, 66);
    ctx.quadraticCurveTo(px, 78, px - 15, 66);
    ctx.closePath();
    ctx.fillStyle = ORANGE;
    ctx.fill();
    if (plane.gearDown) {
      // Little wheels poking from the floats for the coral strip.
      ctx.beginPath();
      ctx.arc(px, 104, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#232a30";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, 104, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#c8cfd2";
      ctx.fill();
    }
  }
}

function drawTailFeathers(ctx, plane) {
  // Horizontal stabiliser with orange tips.
  ctx.beginPath();
  ctx.moveTo(-118, 132);
  ctx.lineTo(-30, 112);
  ctx.lineTo(30, 112);
  ctx.lineTo(118, 132);
  ctx.lineTo(104, 150);
  ctx.lineTo(-104, 150);
  ctx.closePath();
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.fillRect(-118, 130, 26, 17);
  ctx.fillRect(92, 130, 26, 17);
  // Fin rising toward the camera, rudder hinge line and registration.
  ctx.beginPath();
  ctx.moveTo(-9, 150);
  ctx.quadraticCurveTo(-12, 74, 0, 58);
  ctx.quadraticCurveTo(12, 74, 9, 150);
  ctx.closePath();
  const finGradient = ctx.createLinearGradient(-12, 0, 12, 0);
  finGradient.addColorStop(0, TEAL_DARK);
  finGradient.addColorStop(0.5, TEAL);
  finGradient.addColorStop(1, TEAL_DARK);
  ctx.fillStyle = finGradient;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 96, 7.5, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = ORANGE;
  ctx.fill();
}

function drawMainWing(ctx, game) {
  const plane = game.plane;
  const wingGradient = ctx.createLinearGradient(0, -104, 0, -34);
  wingGradient.addColorStop(0, "#fdf6e3");
  wingGradient.addColorStop(0.55, HULL);
  wingGradient.addColorStop(1, "#d8c49c");
  ctx.beginPath();
  ctx.moveTo(-292, -52);
  ctx.quadraticCurveTo(-296, -84, -262, -90);
  ctx.lineTo(-44, -102);
  ctx.lineTo(44, -102);
  ctx.lineTo(262, -90);
  ctx.quadraticCurveTo(296, -84, 292, -52);
  ctx.lineTo(238, -40);
  ctx.lineTo(-238, -40);
  ctx.closePath();
  ctx.fillStyle = wingGradient;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Teal leading-edge band and orange wingtips.
  ctx.beginPath();
  ctx.moveTo(-262, -90); ctx.lineTo(-44, -102); ctx.lineTo(44, -102); ctx.lineTo(262, -90);
  ctx.lineTo(258, -84); ctx.lineTo(-258, -84);
  ctx.closePath();
  ctx.fillStyle = TEAL;
  ctx.fill();
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(-292, -52); ctx.quadraticCurveTo(-296, -84, -262, -90); ctx.lineTo(-238, -88); ctx.lineTo(-240, -42); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(292, -52); ctx.quadraticCurveTo(296, -84, 262, -90); ctx.lineTo(238, -88); ctx.lineTo(240, -42); ctx.closePath();
  ctx.fill();
  // Panel lines, registration, ailerons that answer the bank, and flaps.
  ctx.strokeStyle = "rgba(24,38,48,0.28)";
  ctx.lineWidth = 1.6;
  for (const x of [-190, -120, 120, 190]) {
    ctx.beginPath();
    ctx.moveTo(x, -94 + Math.abs(x) * 0.03);
    ctx.lineTo(x, -44);
    ctx.stroke();
  }
  ctx.font = "800 25px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(15,90,102,0.85)";
  ctx.fillText("PK-ARUS", -158, -52);
  const aileron = clamp(plane.bankDeg * 0.22, -11, 11);
  for (const side of [-1, 1]) {
    const drop = side * aileron;
    ctx.beginPath();
    ctx.moveTo(side * 196, -42);
    ctx.lineTo(side * 284, -48);
    ctx.lineTo(side * 282, -34 + drop);
    ctx.lineTo(side * 196, -28 - drop * 0.4);
    ctx.closePath();
    ctx.fillStyle = "#e4d2ab";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  if (plane.flapsDown) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 52, -40);
      ctx.lineTo(side * 188, -42);
      ctx.lineTo(side * 186, -16);
      ctx.lineTo(side * 54, -14);
      ctx.closePath();
      ctx.fillStyle = "#cdb586";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  // Wing struts down to the hull.
  ctx.strokeStyle = TEAL_DARK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-168, -52); ctx.lineTo(-36, 34);
  ctx.moveTo(168, -52); ctx.lineTo(36, 34);
  ctx.stroke();
}

function drawFuselage(ctx, game) {
  const plane = game.plane;
  const hullGradient = ctx.createLinearGradient(-46, 0, 46, 0);
  hullGradient.addColorStop(0, "#c9b48c");
  hullGradient.addColorStop(0.32, HULL);
  hullGradient.addColorStop(0.52, "#fff8e8");
  hullGradient.addColorStop(0.78, "#e2d0aa");
  hullGradient.addColorStop(1, "#b39d74");
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.quadraticCurveTo(40, -158, 45, -104);
  ctx.quadraticCurveTo(48, -30, 40, 46);
  ctx.quadraticCurveTo(33, 116, 14, 152);
  ctx.lineTo(-14, 152);
  ctx.quadraticCurveTo(-33, 116, -40, 46);
  ctx.quadraticCurveTo(-48, -30, -45, -104);
  ctx.quadraticCurveTo(-40, -158, 0, -168);
  ctx.closePath();
  ctx.fillStyle = hullGradient;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Teal cheatline sweeping to the tail, orange pinstripe above it.
  for (const [colour, width, lift] of [[TEAL, 13, 0], [ORANGE, 4, -11]]) {
    ctx.beginPath();
    ctx.moveTo(-44, -58 + lift);
    ctx.quadraticCurveTo(-47, 30 + lift, -22, 128 + lift);
    ctx.lineTo(22, 128 + lift);
    ctx.quadraticCurveTo(47, 30 + lift, 44, -58 + lift);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  // Cabin glazing: windscreen and side windows with dusk reflections.
  ctx.beginPath();
  ctx.moveTo(-34, -118);
  ctx.quadraticCurveTo(0, -134, 34, -118);
  ctx.lineTo(37, -82);
  ctx.quadraticCurveTo(0, -70, -37, -82);
  ctx.closePath();
  const glass = ctx.createLinearGradient(0, -134, 0, -70);
  glass.addColorStop(0, "#ffd9a0");
  glass.addColorStop(0.45, "#7fb6bd");
  glass.addColorStop(1, "#2c5a68");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(24,38,48,0.6)";
  ctx.beginPath();
  ctx.moveTo(0, -130); ctx.lineTo(0, -76);
  ctx.stroke();
  // The pilot's silhouette, scarf and all.
  ctx.beginPath();
  ctx.arc(-13, -96, 9, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30,34,48,0.85)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-13, -80, 11, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -88);
  ctx.quadraticCurveTo(8, -84 + Math.sin(game.elapsed * 6) * 3, 16, -76);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 41, -52, 7, 17, side * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#3d7482";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 39, 2, 6, 14, side * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = "#356a78";
    ctx.fill();
    ctx.stroke();
  }
  // Cargo pod under the belly; the crate rides here on mission two.
  ctx.beginPath();
  ctx.moveTo(-27, 34);
  ctx.quadraticCurveTo(0, 24, 27, 34);
  ctx.quadraticCurveTo(24, 84, 0, 96);
  ctx.quadraticCurveTo(-24, 84, -27, 34);
  ctx.closePath();
  ctx.fillStyle = game.progress.cargo.state === "loaded" ? "#a96f3e" : TEAL_DARK;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (game.progress.cargo.state === "loaded") {
    ctx.strokeStyle = "rgba(60,36,18,0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, 40); ctx.lineTo(22, 88);
    ctx.moveTo(24, 40); ctx.lineTo(-22, 88);
    ctx.stroke();
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "800 15px \"Trebuchet MS\", sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MED", 0, 68);
  }
  // Exhaust stub and a sooty kiss behind it.
  ctx.fillStyle = "#4a4038";
  ctx.fillRect(38, -96, 12, 8);
  ctx.beginPath();
  ctx.ellipse(46, -72, 7, 22, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,52,44,0.28)";
  ctx.fill();
  void plane;
}

function drawPropellerBlur(ctx, game) {
  const plane = game.plane;
  const spin = plane.propAngle;
  ctx.save();
  ctx.translate(0, -166);
  // Translucent disc, brighter at the rim where the tips bite.
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, 92);
  disc.addColorStop(0, "rgba(240,230,210,0.05)");
  disc.addColorStop(0.75, "rgba(240,230,210,0.13)");
  disc.addColorStop(0.96, "rgba(255,244,214,0.34)");
  disc.addColorStop(1, "rgba(255,244,214,0)");
  ctx.beginPath();
  ctx.ellipse(0, 0, 94, 27, 0, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  // Three ghost blades chasing each other around the hub.
  for (let blade = 0; blade < 3; blade++) {
    const angle = spin + blade * Math.PI * 2 / 3;
    const bx = Math.cos(angle) * 88, by = Math.sin(angle) * 25;
    ctx.strokeStyle = "rgba(52,44,38,0.5)";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(bx * 0.86, by * 0.86);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawNavigationLights(ctx, game) {
  const blink = (game.elapsed % 1.4) < 0.14;
  const lights = [
    { x: -292, y: -58, colour: "#ff4b3e" },  // port red
    { x: 292, y: -58, colour: "#3eff7a" },   // starboard green
  ];
  for (const light of lights) {
    const glow = ctx.createRadialGradient(light.x, light.y, 1, light.x, light.y, 26);
    glow.addColorStop(0, light.colour);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = glow;
    ctx.fillRect(light.x - 27, light.y - 27, 54, 54);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = light.colour;
    ctx.fill();
  }
  if (blink) {
    const strobe = ctx.createRadialGradient(0, 148, 1, 0, 148, 34);
    strobe.addColorStop(0, "rgba(255,255,255,0.95)");
    strobe.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = strobe;
    ctx.fillRect(-35, 113, 70, 70);
  }
  // Red anti-collision beacon pulsing on the fin.
  const beacon = 0.35 + 0.65 * Math.abs(Math.sin(game.elapsed * 2.6));
  ctx.beginPath();
  ctx.arc(0, 62, 5, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,70,50,${beacon})`;
  ctx.fill();
}

function drawSprayAndVortices(ctx, game, cx, cy, scale) {
  const plane = game.plane;
  const surfaceFt = Math.max(0, terrainHeightFt(plane.x, plane.y));
  const lowOverWater = plane.altFt - surfaceFt < 110 && surfaceFt < 4 && plane.speedKt > 42;
  if (lowOverWater) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const t = ((game.elapsed * 1.9 + i / 9) % 1);
        const sx = side * (92 + t * 120);
        const sy = 128 + t * 96 - Math.sin(t * Math.PI) * 44;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 8 + t * 30, 4 + t * 11, side * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235,250,250,${0.5 * (1 - t)})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Wingtip vortices when she is banked hard or hauling on the stick.
  if (Math.abs(plane.bankDeg) > 26 || plane.pitchDeg > 11) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.bankDeg * 0.55 * Math.PI / 180);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "rgba(255,246,230,0.4)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 290, -56);
      ctx.quadraticCurveTo(side * 330, 30, side * 356, 150);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLandingLightBeam(ctx, game, cx, cy, scale) {
  const plane = game.plane;
  if (!plane.gearDown || plane.altFt > 900) return;
  const beam = ctx.createLinearGradient(cx, cy - 150 * scale, cx, cy - 430 * scale);
  beam.addColorStop(0, "rgba(255,240,190,0.30)");
  beam.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - 26 * scale, cy - 150 * scale);
  ctx.lineTo(cx + 26 * scale, cy - 150 * scale);
  ctx.lineTo(cx + 150 * scale, cy - 440 * scale);
  ctx.lineTo(cx - 150 * scale, cy - 440 * scale);
  ctx.closePath();
  ctx.fill();
}

function drawExhaustPuffs(ctx, game, cx, cy, scale) {
  const plane = game.plane;
  for (let i = 0; i < 5; i++) {
    const t = ((game.elapsed * (0.7 + plane.throttle) + i / 5) % 1);
    const px = cx + (52 + t * 60) * scale;
    const py = cy + (-84 + t * 190) * scale;
    ctx.beginPath();
    ctx.ellipse(px, py, (6 + t * 22) * scale, (4 + t * 13) * scale, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(210,200,190,${0.16 * (1 - t) * (0.4 + plane.throttle)})`;
    ctx.fill();
  }
}

/** Cockpit: glareshield, nose, prop arc, round dials and the yoke. */
function drawCockpitView(ctx, game) {
  const plane = game.plane;
  // Prop arc sweeping the top of the windscreen.
  ctx.save();
  ctx.translate(VIEW.centreX, 300 - plane.pitchDeg * 5);
  ctx.rotate(plane.bankDeg * 0.35 * Math.PI / 180);
  const disc = ctx.createRadialGradient(0, 0, 40, 0, 0, 330);
  disc.addColorStop(0, "rgba(240,230,210,0.02)");
  disc.addColorStop(0.85, "rgba(240,230,210,0.10)");
  disc.addColorStop(0.98, "rgba(255,244,214,0.26)");
  disc.addColorStop(1, "rgba(255,244,214,0)");
  ctx.beginPath();
  ctx.ellipse(0, 0, 335, 300, 0, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  for (let blade = 0; blade < 3; blade++) {
    const angle = plane.propAngle + blade * Math.PI * 2 / 3;
    ctx.strokeStyle = "rgba(52,44,38,0.34)";
    ctx.lineWidth = 17;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * 322, Math.sin(angle) * 288);
    ctx.stroke();
  }
  ctx.restore();

  // Engine cowling nose below the windscreen centre.
  ctx.beginPath();
  ctx.moveTo(512, 720);
  ctx.quadraticCurveTo(548, 548, 640, 538);
  ctx.quadraticCurveTo(732, 548, 768, 720);
  ctx.closePath();
  const cowl = ctx.createLinearGradient(512, 0, 768, 0);
  cowl.addColorStop(0, TEAL_DARK);
  cowl.addColorStop(0.5, TEAL);
  cowl.addColorStop(1, TEAL_DARK);
  ctx.fillStyle = cowl;
  ctx.fill();
  ctx.fillStyle = ORANGE;
  ctx.fillRect(632, 542, 16, 178);

  // Window pillars.
  ctx.fillStyle = "#20303a";
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 240); ctx.lineTo(88, 720); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 720); ctx.lineTo(1280, 240); ctx.lineTo(1192, 720); ctx.closePath(); ctx.fill();
  ctx.fillRect(630, 0, 20, 120);

  // Instrument panel with three honest round dials.
  ctx.beginPath();
  ctx.moveTo(120, 720);
  ctx.lineTo(150, 592);
  ctx.quadraticCurveTo(640, 548, 1130, 592);
  ctx.lineTo(1160, 720);
  ctx.closePath();
  const panel = ctx.createLinearGradient(0, 548, 0, 720);
  panel.addColorStop(0, "#2b3d47");
  panel.addColorStop(1, "#141f27");
  ctx.fillStyle = panel;
  ctx.fill();
  ctx.strokeStyle = "rgba(127,231,220,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundDial(ctx, 330, 656, 52, plane.speedKt / 180, `${Math.round(plane.speedKt)}`, "KT");
  drawRoundDial(ctx, 640, 648, 56, ((plane.headingDeg % 360) / 360), `${String(Math.round(plane.headingDeg)).padStart(3, "0")}°`, "HDG");
  drawRoundDial(ctx, 950, 656, 52, clamp(plane.altFt / 3000, 0, 1), `${Math.round(plane.altFt)}`, "FT");

  // Yoke that leans with the bank.
  ctx.save();
  ctx.translate(640, 706);
  ctx.rotate(plane.bankDeg * 0.5 * Math.PI / 180);
  ctx.strokeStyle = "#0d151b";
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-86, -8);
  ctx.quadraticCurveTo(0, 26, 86, -8);
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.arc(0, 12, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundDial(ctx, x, y, radius, fraction, value, label) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#0c171f";
  ctx.fill();
  ctx.strokeStyle = "rgba(127,231,220,0.7)";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const angle = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = "rgba(220,245,240,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * radius * 0.8, y + Math.sin(angle) * radius * 0.8);
    ctx.lineTo(x + Math.cos(angle) * radius * 0.93, y + Math.sin(angle) * radius * 0.93);
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffd75e";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * radius * 0.78, y + Math.sin(needle) * radius * 0.78);
  ctx.stroke();
  ctx.fillStyle = "#eafffa";
  ctx.font = "800 21px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(value, x, y + radius * 0.52);
  ctx.font = "700 12px \"Trebuchet MS\", sans-serif";
  ctx.fillStyle = "#8fd8d2";
  ctx.fillText(label, x, y + radius * 0.52 + 17);
}
