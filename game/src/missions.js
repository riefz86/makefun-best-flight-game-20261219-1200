// missions.js — the courier's evening: three linked jobs across the
// archipelago. Ring Run teaches the route, Cargo Drop tests judgement,
// Dusk Landing brings her home before dark. Definitions + progress rules.

import { COURIER_RINGS, DROP_ZONE, RUNWAY, distanceM, clamp } from "./world.js";
import { scoreLanding } from "./physics.js";

export const MISSIONS = [
  {
    id: "ring-run",
    title: "1 · RING RUN",
    brief: "Thread the eight golden courier gates north through the chain. " +
      "The next gate pulses; the arrow on your compass points the way. " +
      "Clean gates build a combo — the hills do not forgive.",
    start: { x: 0, y: -3600, altFt: 620, headingDeg: 4, speedKt: 96, throttle: 0.66, fuelPct: 100 },
    timeLimitS: 300,
  },
  {
    id: "cargo-drop",
    title: "2 · CARGO DROP",
    brief: "A medicine crate for Pulau Paket rides in the pod. Line up on the " +
      "painted meadow, mind your speed and the trade wind, and press X to drop. " +
      "Closer to the bullseye, bigger the fee.",
    start: { x: -400, y: 1150, altFt: 950, headingDeg: 90, speedKt: 102, throttle: 0.64, fuelPct: 88 },
    timeLimitS: 240,
  },
  {
    id: "dusk-landing",
    title: "3 · DUSK LANDING",
    brief: "Home to Senja Strip before the light goes. Land on the coral " +
      "runway (gear down, flaps out, gentle sink) — or splash the lagoon " +
      "lane on your pontoons. Softness is money.",
    start: { x: -650, y: 1500, altFt: 1150, headingDeg: 2, speedKt: 104, throttle: 0.6, fuelPct: 64 },
    timeLimitS: 240,
  },
];

/** Fresh progress record for one mission attempt. */
export function createMissionProgress(missionIndex) {
  return {
    missionIndex,
    ringsPassed: 0,
    combo: 0,
    cargo: { state: missionIndex === 1 ? "loaded" : "none", x: 0, y: 0, altFt: 0, vx: 0, vy: 0, fallFpm: 0, chuteOpen: false },
    dropErrorM: null,
    landing: null,
    points: 0,
    finished: false,
    failed: false,
    failReason: "",
    message: "",
    messageUntil: 0,
  };
}

/** The current objective point for the compass arrow and minimap route. */
export function currentObjective(progress, plane) {
  if (progress.missionIndex === 0) {
    const ring = COURIER_RINGS[Math.min(progress.ringsPassed, COURIER_RINGS.length - 1)];
    return { x: ring.x, y: ring.y, altFt: ring.altFt, label: `GATE ${progress.ringsPassed + 1}/8` };
  }
  if (progress.missionIndex === 1) {
    return { x: DROP_ZONE.x, y: DROP_ZONE.y, altFt: 700, label: "DROP MEADOW" };
  }
  return { x: RUNWAY.x, y: RUNWAY.y - RUNWAY.lengthM / 2, altFt: RUNWAY.elevationFt, label: "SENJA 36" };
}

/**
 * Per-frame mission rules. Mutates progress, returns event flags for
 * sound and banners: { ringPassed, cargoLanded, missionComplete }.
 */
export function updateMission(progress, plane, dt, elapsed, events) {
  const fired = {};
  if (progress.finished || progress.failed) return fired;

  if (progress.missionIndex === 0) updateRingRun(progress, plane, elapsed, fired);
  if (progress.missionIndex === 1) updateCargoDrop(progress, plane, dt, elapsed, fired);
  if (progress.missionIndex === 2) updateDuskLanding(progress, plane, elapsed, events, fired);

  if (plane.damagePct >= 100 && !progress.failed) {
    progress.failed = true;
    progress.failReason = "The airframe gave up. Too much damage.";
  }
  return fired;
}

function updateRingRun(progress, plane, elapsed, fired) {
  const ring = COURIER_RINGS[progress.ringsPassed];
  if (!ring) return;
  const horizontal = distanceM(plane.x, plane.y, ring.x, ring.y);
  const verticalM = Math.abs(plane.altFt - ring.altFt) * 0.305;
  const throughGate = horizontal < ring.radiusM * 0.92 && verticalM < ring.radiusM * 0.8;
  if (throughGate) {
    progress.ringsPassed++;
    progress.combo++;
    const centreBonus = Math.round(120 * clamp(1 - horizontal / ring.radiusM, 0, 1));
    const points = 300 + progress.combo * 60 + centreBonus;
    progress.points += points;
    progress.message = `GATE ${progress.ringsPassed}/8  +${points}`;
    progress.messageUntil = elapsed + 2.2;
    fired.ringPassed = progress.combo;
    if (progress.ringsPassed >= COURIER_RINGS.length) {
      progress.finished = true;
      fired.missionComplete = true;
    }
  }
}

/** Release the crate: it keeps the aircraft's velocity, then the little
 *  orange chute blooms and the trade wind takes its share. */
export function releaseCargo(progress, plane) {
  const cargo = progress.cargo;
  if (cargo.state !== "loaded") return false;
  const rad = plane.headingDeg * Math.PI / 180;
  cargo.state = "falling";
  cargo.x = plane.x; cargo.y = plane.y; cargo.altFt = plane.altFt - 12;
  cargo.vx = Math.sin(rad) * plane.speedKt * 0.514;
  cargo.vy = Math.cos(rad) * plane.speedKt * 0.514;
  cargo.fallFpm = 0;
  cargo.chuteOpen = false;
  return true;
}

function updateCargoDrop(progress, plane, dt, elapsed, fired) {
  const cargo = progress.cargo;
  if (cargo.state !== "falling") return;
  if (!cargo.chuteOpen && cargo.fallFpm < -1900) cargo.chuteOpen = true;
  const targetFall = cargo.chuteOpen ? -2250 : -3800;
  cargo.fallFpm += (targetFall - cargo.fallFpm) * Math.min(1, dt * 1.4);
  const drag = cargo.chuteOpen ? 0.55 : 0.06;
  cargo.vx += (-cargo.vx * drag + 2.6) * dt;  // trade wind pushes east
  cargo.vy += (-cargo.vy * drag + 0.8) * dt;
  cargo.x += cargo.vx * dt;
  cargo.y += cargo.vy * dt;
  cargo.altFt += cargo.fallFpm / 60 * dt;

  if (cargo.altFt <= 130) { // meadow height on Pulau Paket
    cargo.altFt = 130;
    cargo.state = "landed";
    const error = distanceM(cargo.x, cargo.y, DROP_ZONE.x, DROP_ZONE.y);
    progress.dropErrorM = Math.round(error);
    const accuracy = clamp(1 - error / (DROP_ZONE.radiusM * 1.9), 0, 1);
    const points = Math.round(150 + accuracy * accuracy * 1350);
    progress.points += points;
    progress.message = error <= DROP_ZONE.bullseyeM
      ? `BULLSEYE! ${Math.round(error)} m  +${points}`
      : `CRATE DOWN ${Math.round(error)} m from the mark  +${points}`;
    progress.messageUntil = elapsed + 3.4;
    progress.finished = true;
    fired.cargoLanded = true;
    fired.missionComplete = true;
  }
}

function updateDuskLanding(progress, plane, elapsed, events, fired) {
  if (events.touchdown && (events.touchdown.surface === "runway" || events.touchdown.surface === "lagoon")) {
    const scored = scoreLanding(events.touchdown);
    progress.landing = { ...events.touchdown, ...scored };
    progress.points += scored.points;
    progress.message = `${events.touchdown.surface === "runway" ? "TOUCHDOWN" : "SPLASHDOWN"} +${scored.points} — ${scored.verdict}`;
    progress.messageUntil = elapsed + 4;
    progress.finished = true;
    fired.missionComplete = true;
  }
}

/** Letter grade for the whole evening's courier fees. */
export function gradeForScore(totalPoints) {
  if (totalPoints >= 5200) return "S";
  if (totalPoints >= 4200) return "A";
  if (totalPoints >= 3100) return "B";
  if (totalPoints >= 1900) return "C";
  return "D";
}

export function gradeBlurb(grade) {
  return {
    S: "Legend of the Langit Arus. The harbour lights spell your name.",
    A: "A first-class courier evening. The islands will talk.",
    B: "Honest flying. Every parcel home before dark.",
    C: "Delivered, mostly. The crate is only slightly dented.",
    D: "The sea keeps some secrets. Try the route again.",
  }[grade];
}
