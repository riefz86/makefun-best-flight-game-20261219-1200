// physics.js — the flight model for the little amphibian courier.
// Deliberately forgiving arcade physics with honest consequences: throttle
// discipline, bank-to-turn, stall, overspeed, gusts, fuel burn, and
// touchdown quality all come from here. Units: knots, feet, degrees.

import { clamp, terrainHeightFt, runwayLocal, RUNWAY, insideLagoon } from "./world.js";
import { isDown, mouse } from "./input.js";

export const FLIGHT_LIMITS = {
  stallKt: 52,          // clean stall; flaps shave 9 kt off this
  flapStallKt: 43,
  overspeedKt: 168,
  maxThrottle: 1,
  fuelBurnPerSecond: 0.55, // percent at full throttle
};

/** A fresh aircraft state at a mission start point. */
export function createAircraft(start) {
  return {
    x: start.x, y: start.y, altFt: start.altFt,
    headingDeg: start.headingDeg, speedKt: start.speedKt,
    pitchDeg: 0, bankDeg: 0, verticalFpm: 0,
    throttle: start.throttle ?? 0.62,
    fuelPct: start.fuelPct ?? 100,
    damagePct: 0,
    flapsDown: false, gearDown: true, airbrake: false,
    stalled: false, overspeed: false,
    grounded: false, splashed: false,
    windKt: 8, gustPhase: Math.random() * 10,
    propAngle: 0,
  };
}

/**
 * Advance the aircraft one step. `events` collects one-shot happenings
 * (touchdown, crash, stall) for main.js to score and sonify.
 */
export function updateFlightPhysics(plane, dt, elapsed, events) {
  readThrottleInput(plane, dt);
  const pitchCommand = readPitchCommand(plane);
  const bankCommand = readBankCommand(plane);
  plane.airbrake = isDown(" ");

  // --- attitude: pitch and bank chase the pilot's command, with lag ---
  const targetPitch = pitchCommand * 16;
  plane.pitchDeg += (targetPitch - plane.pitchDeg) * Math.min(1, dt * 2.6);
  const targetBank = bankCommand * 52;
  plane.bankDeg += (targetBank - plane.bankDeg) * Math.min(1, dt * 2.2);

  // --- stall: too slow for the pitch being asked; the nose drops ---
  const stallSpeed = plane.flapsDown ? FLIGHT_LIMITS.flapStallKt : FLIGHT_LIMITS.stallKt;
  plane.stalled = plane.speedKt < stallSpeed + Math.max(0, plane.pitchDeg) * 0.55 && !plane.grounded;
  if (plane.stalled) {
    plane.pitchDeg -= dt * 26;
    plane.bankDeg += Math.sin(elapsed * 7) * dt * 14;
    events.stall = true;
  }

  // --- speed: thrust vs drag, gravity along the flight path ---
  const dragKt = 34 + (plane.flapsDown ? 13 : 0) + (plane.gearDown ? 5 : 0) + (plane.airbrake ? 30 : 0);
  const thrustKt = plane.fuelPct > 0 ? plane.throttle * 128 : 0;
  const gravityKt = -plane.pitchDeg * 1.55;
  const targetSpeed = clamp(dragKt * 0.35 + thrustKt + gravityKt, 24, 205);
  plane.speedKt += (targetSpeed - plane.speedKt) * Math.min(1, dt * (plane.airbrake ? 1.1 : 0.42));
  plane.overspeed = plane.speedKt > FLIGHT_LIMITS.overspeedKt;
  if (plane.overspeed) plane.damagePct = Math.min(100, plane.damagePct + dt * 1.6);

  // --- heading: bank turns the nose; rudder trims it ---
  const turnRate = Math.tan(plane.bankDeg * Math.PI / 180) * 1091 / Math.max(45, plane.speedKt) * 10;
  plane.headingDeg = (plane.headingDeg + clamp(turnRate, -21, 21) * dt + 360) % 360;
  if (isDown("q")) plane.headingDeg = (plane.headingDeg - 7 * dt + 360) % 360;
  if (isDown("e")) plane.headingDeg = (plane.headingDeg + 7 * dt) % 360;

  // --- climb: pitch and excess speed, minus stall sink ---
  const liftFpm = plane.pitchDeg * plane.speedKt * 4.6;
  const sinkFpm = plane.stalled ? -1450 : (plane.speedKt < stallSpeed + 6 ? -420 : 0);
  const flapLift = plane.flapsDown ? 60 : 0;
  // Trim: below half throttle she settles into a glide, above it she
  // climbs even hands-off — throttle is altitude, pitch is speed.
  const powerTrimFpm = (plane.throttle - 0.52) * 1500;
  plane.verticalFpm += ((liftFpm + sinkFpm + flapLift + powerTrimFpm) - plane.verticalFpm) * Math.min(1, dt * 1.8);
  plane.altFt += plane.verticalFpm / 60 * dt;

  // --- wind: a steady trade wind plus slow gusts that shove the nose ---
  plane.windKt = 8 + Math.sin(elapsed * 0.35 + plane.gustPhase) * 3.5;
  const gustDeg = Math.sin(elapsed * 0.9 + plane.gustPhase * 2) * 1.6;
  plane.bankDeg += gustDeg * dt * 2.2;

  // --- move through the world ---
  const speedMs = plane.speedKt * 0.514;
  const rad = plane.headingDeg * Math.PI / 180;
  plane.x += Math.sin(rad) * speedMs * dt;
  plane.y += Math.cos(rad) * speedMs * dt;
  plane.propAngle += dt * (6 + plane.throttle * 46);

  // --- fuel: the courier's clock ---
  if (plane.fuelPct > 0) {
    plane.fuelPct = Math.max(0, plane.fuelPct - plane.throttle * FLIGHT_LIMITS.fuelBurnPerSecond * dt);
  }

  resolveGroundContact(plane, events);
}

/** W/S (or Shift/Ctrl) walk the throttle lever; it stays where left. */
function readThrottleInput(plane, dt) {
  if (isDown("w", "shift")) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (isDown("s", "control")) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);
}

/** ArrowUp/Down or mouse height commands pitch. Up means climb here —
 *  friendly arcade convention, stated on the title screen. */
function readPitchCommand(plane) {
  let command = 0;
  if (isDown("arrowup")) command += 1;
  if (isDown("arrowdown")) command -= 1;
  if (command === 0 && mouse.active && mouse.down) {
    command = clamp((360 - mouse.y) / 190, -1, 1);
  }
  if (plane.grounded) command = Math.max(0, command);
  return command;
}

/** Left/Right arrows or A/D command bank; the mouse steers while held. */
function readBankCommand(plane) {
  let command = 0;
  if (isDown("arrowleft", "a")) command -= 1;
  if (isDown("arrowright", "d")) command += 1;
  if (command === 0 && mouse.active && mouse.down) {
    command = clamp((mouse.x - 640) / 330, -1, 1);
  }
  return command;
}

/**
 * Ground and water contact. Gentle arrivals on the strip or the lagoon
 * are landings; everything else is damage or a crash. Sets events:
 * { touchdown: {quality, surface, sinkFpm, speedKt}, crashed: reason }
 */
function resolveGroundContact(plane, events) {
  const groundFt = terrainHeightFt(plane.x, plane.y);
  const strip = runwayLocal(plane.x, plane.y);
  const onStrip = Math.abs(strip.along) < RUNWAY.lengthM / 2 && Math.abs(strip.across) < RUNWAY.widthM / 2;
  const surfaceFt = onStrip ? RUNWAY.elevationFt : groundFt;
  const overWater = groundFt < 4;

  if (plane.altFt > surfaceFt + 2) { plane.grounded = false; return; }

  const sinkFpm = plane.verticalFpm;
  const gentle = sinkFpm > -520 && Math.abs(plane.bankDeg) < 16;
  const survivable = sinkFpm > -1150 && Math.abs(plane.bankDeg) < 34;

  if (onStrip || (overWater && insideLagoon(plane.x, plane.y))) {
    if (gentle && plane.speedKt < 118) {
      plane.altFt = surfaceFt;
      plane.verticalFpm = 0;
      plane.pitchDeg = Math.max(0, plane.pitchDeg * 0.4);
      if (!plane.grounded) {
        events.touchdown = {
          surface: onStrip ? "runway" : "lagoon",
          sinkFpm, speedKt: plane.speedKt,
          alignmentDeg: Math.abs(((plane.headingDeg - RUNWAY.headingDeg + 540) % 360) - 180),
          centrelineM: Math.abs(strip.across),
          gearDown: plane.gearDown,
        };
      }
      plane.grounded = true;
      plane.splashed = !onStrip;
      // Roll out: friction and water drag bleed the speed away.
      plane.speedKt = Math.max(0, plane.speedKt - (onStrip ? 16 : 26) * 0.016 * 4);
      if (plane.throttle > 0.72 && plane.speedKt > 58) plane.grounded = false; // touch-and-go
      return;
    }
    if (!survivable) {
      events.crashed = onStrip ? "You slammed the coral strip." : "You hit the lagoon far too hard.";
      plane.altFt = surfaceFt;
      return;
    }
    plane.damagePct = Math.min(100, plane.damagePct + 34);
    events.hardArrival = true;
    plane.altFt = surfaceFt + 26;
    plane.verticalFpm = 420;
    plane.speedKt *= 0.82;
    return;
  }

  if (overWater) {
    // Open-sea splashdown: the pontoons forgive a gentle arrival anywhere,
    // but only the lagoon counts as a scored landing.
    if (gentle && plane.speedKt < 105) {
      plane.altFt = 0;
      plane.verticalFpm = 0;
      if (!plane.grounded) {
        events.touchdown = { surface: "sea", sinkFpm, speedKt: plane.speedKt, alignmentDeg: 0, centrelineM: 0, gearDown: plane.gearDown };
      }
      plane.grounded = true;
      plane.splashed = true;
      plane.speedKt = Math.max(0, plane.speedKt - 1.1);
      return;
    }
    events.crashed = "The sea does not forgive a steep arrival.";
    plane.altFt = 0;
    return;
  }

  events.crashed = "You flew into the island hillside.";
  plane.altFt = groundFt;
}

/**
 * Score a touchdown out of 1000: softness first, then speed, alignment
 * and centreline discipline. Returns { points, verdict }.
 */
export function scoreLanding(touchdown) {
  const softness = clamp(1 - Math.abs(touchdown.sinkFpm) / 560, 0, 1);
  const speedScore = clamp(1 - Math.abs(touchdown.speedKt - 62) / 55, 0, 1);
  const alignment = clamp(1 - touchdown.alignmentDeg / 38, 0, 1);
  const centre = touchdown.surface === "runway" ? clamp(1 - touchdown.centrelineM / 26, 0, 1) : 0.8;
  const gearBonus = touchdown.surface === "runway" && touchdown.gearDown ? 1 : 0.82;
  const points = Math.round((softness * 460 + speedScore * 200 + alignment * 190 + centre * 150) * gearBonus);
  const verdict =
    points >= 880 ? "Butter. The harbourmaster applauds." :
    points >= 700 ? "A tidy arrival, courier." :
    points >= 480 ? "Down safely, if not prettily." :
    "Any landing you walk away from...";
  return { points, verdict };
}
