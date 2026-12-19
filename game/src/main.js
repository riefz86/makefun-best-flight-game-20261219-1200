// main.js — Langit Arus: Archipelago Courier. Wires the flight model,
// missions, world painting, aircraft and glass cockpit into one evening
// of parcel flying: title → briefing → three jobs → the verdict.
// Deterministic ?shot=cover|approach|title|landing staging poses the
// game's own scenes for screenshots; normal play never reads the query.

import { createAircraft, updateFlightPhysics } from "./physics.js";
import { MISSIONS, createMissionProgress, updateMission, releaseCargo } from "./missions.js";
import { drawWorld } from "./render.js";
import { drawAircraft } from "./aircraft.js";
import {
  drawInstrumentCluster, drawTitleScreen, drawBriefingScreen,
  drawDebriefScreen, drawFinalScreen, drawFailedScreen, drawPauseScreen,
} from "./hud.js";
import { installInput, wasPressed, clearPressed } from "./input.js";
import {
  unlockAudio, toggleMute, updateFlightAudio, playRingChime, playCargoWhistle,
  playThud, playSplash, playStallWarning, playFanfare, playCrash,
} from "./audio.js";
import { gradeForScore } from "./missions.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
installInput(canvas);

const game = {
  mode: "title",               // title | briefing | playing | paused | debrief | final | failed
  selectedMission: 0,
  plane: null,
  progress: null,
  totalScore: 0,
  lastMissionPoints: 0,
  elapsed: 0,
  timeLeftS: 0,
  cameraMode: "chase",
  muted: false,
  failReason: "",
  planeScreenOffsetX: 0,
  planeScale: 1,
  shotMode: null,
  completeTimer: 0,
  strandedTimer: 0,
};

/* ------------------------------------------------------------------ */
/* Scene staging                                                       */
/* ------------------------------------------------------------------ */

function stageCoverScene() {
  game.progress = createMissionProgress(0);
  game.progress.ringsPassed = 3;
  game.progress.combo = 3;
  game.progress.points = 1470;
  game.plane = createAircraft({ x: -385, y: -140, altFt: 772, headingDeg: 357, speedKt: 108, throttle: 0.72, fuelPct: 86 });
  game.plane.bankDeg = -9;
  game.plane.pitchDeg = 2;
  game.plane.gearDown = false;
  game.timeLeftS = 214;
  game.totalScore = 0;
}

function stageMission(missionIndex) {
  const mission = MISSIONS[missionIndex];
  game.progress = createMissionProgress(missionIndex);
  game.plane = createAircraft(mission.start);
  game.plane.gearDown = missionIndex === 2;
  game.timeLeftS = mission.timeLimitS;
  game.completeTimer = 0;
  game.strandedTimer = 0;
  game.planeScreenOffsetX = 0;
  game.planeScale = 1;
}

/** Pose one of the game's own scenes for a deterministic screenshot. */
function stageShot(shot) {
  game.shotMode = shot;
  game.elapsed = 12.34;
  if (shot === "cover") {
    stageCoverScene();
    game.mode = "playing";
    game.plane.propAngle = 0.7;
  } else if (shot === "title") {
    stageCoverScene();
    game.mode = "title";
    game.selectedMission = 0;
    game.planeScreenOffsetX = 318;
    game.planeScale = 0.9;
    game.plane.propAngle = 0.7;
  } else if (shot === "approach") {
    stageMission(2);
    game.mode = "playing";
    game.totalScore = 3380;
    game.plane.x = -955; game.plane.y = 3230; game.plane.altFt = 565;
    game.plane.headingDeg = 4; game.plane.speedKt = 79; game.plane.throttle = 0.36;
    game.plane.pitchDeg = -3; game.plane.bankDeg = 15;
    game.plane.flapsDown = true; game.plane.gearDown = true;
    game.plane.fuelPct = 41; game.plane.verticalFpm = -430;
    game.plane.propAngle = 2.1;
    game.timeLeftS = 96;
    game.progress.message = "";
    game.progress.messageUntil = 0;
  } else if (shot === "landing") {
    stageMission(2);
    game.mode = "playing";
    game.totalScore = 3380;
    game.plane.x = 618; game.plane.y = 3520; game.plane.altFt = 64;
    game.plane.headingDeg = 358; game.plane.speedKt = 63; game.plane.throttle = 0.22;
    game.plane.pitchDeg = 5; game.plane.bankDeg = -4;
    game.plane.flapsDown = true; game.plane.gearDown = false;
    game.plane.fuelPct = 29; game.plane.verticalFpm = -180;
    game.plane.propAngle = 4.0;
    game.timeLeftS = 74;
    game.progress.points = 842;
    game.progress.message = "SPLASHDOWN +842 — butter-smooth!";
    game.progress.messageUntil = game.elapsed + 99;
  }
}

/* ------------------------------------------------------------------ */
/* State transitions                                                   */
/* ------------------------------------------------------------------ */

function startEvening(fromMission) {
  game.totalScore = 0;
  stageMission(fromMission);
  game.mode = "briefing";
  clearPressed();
}

function beginMissionFlight() {
  game.mode = "playing";
  clearPressed();
}

function completeMission() {
  game.lastMissionPoints = game.progress.points;
  game.totalScore += game.progress.points;
  game.progress.points = 0;
  game.mode = "debrief";
  clearPressed();
}

function advanceAfterDebrief() {
  const next = game.progress.missionIndex + 1;
  if (next >= MISSIONS.length) {
    game.mode = "final";
    playFanfare(gradeForScore(game.totalScore));
  } else {
    stageMission(next);
    game.mode = "briefing";
  }
  clearPressed();
}

function failEvening(reason) {
  game.failReason = reason;
  game.mode = "failed";
  clearPressed();
}

/* ------------------------------------------------------------------ */
/* Per-frame update                                                    */
/* ------------------------------------------------------------------ */

function updatePlaying(dt) {
  const events = {};
  updateFlightPhysics(game.plane, dt, game.elapsed, events);
  const fired = updateMission(game.progress, game.plane, dt, game.elapsed, events);
  game.timeLeftS -= dt;

  if (fired.ringPassed) playRingChime(fired.ringPassed);
  if (events.stall) playStallWarning(game.elapsed);
  if (events.hardArrival) {
    playThud(0.85);
    game.progress.message = "HARD ARRIVAL — the airframe complains";
    game.progress.messageUntil = game.elapsed + 2.4;
  }
  if (events.touchdown) {
    if (events.touchdown.surface === "lagoon" || events.touchdown.surface === "sea") playSplash();
    else playThud(Math.min(1, Math.abs(events.touchdown.sinkFpm) / 560));
    if (game.progress.missionIndex < 2 && !game.progress.finished) {
      game.progress.message = events.touchdown.surface === "sea"
        ? "Down on the sea — throttle up and lift off again"
        : "Touchdown — throttle up for a touch-and-go";
      game.progress.messageUntil = game.elapsed + 2.6;
    }
  }
  if (fired.cargoLanded) playFanfare("B");

  if (events.crashed) {
    playCrash();
    game.plane.bankDeg = 26;
    game.plane.pitchDeg = -7;
    failEvening(events.crashed);
    return;
  }
  if (game.progress.failed) {
    playCrash();
    failEvening(game.progress.failReason);
    return;
  }
  if (game.progress.finished) {
    game.completeTimer += dt;
    if (game.completeTimer > 1.9) completeMission();
    return;
  }
  if (game.timeLeftS <= 0) {
    failEvening(game.progress.missionIndex === 2
      ? "Darkness swallowed the strip. The harbour lights stay unlit for you tonight."
      : "The light ran out before the job was done.");
    return;
  }
  // Stranded: parked on water or coral with the job unfinished.
  if (game.plane.grounded && game.plane.speedKt < 24 && game.plane.throttle < 0.35) {
    game.strandedTimer += dt;
    if (game.strandedTimer > 3.2) {
      failEvening(game.plane.fuelPct <= 0
        ? "Out of fuel and bobbing on the Arus. A fishing boat will find you by morning."
        : "You put her down and stayed down. The parcels keep their secrets.");
    }
  } else {
    game.strandedTimer = 0;
  }
}

function handleToggles() {
  if (wasPressed("m")) game.muted = toggleMute();
  if (game.mode === "playing" || game.mode === "paused") {
    if (wasPressed("c")) game.cameraMode = game.cameraMode === "chase" ? "cockpit" : "chase";
    if (wasPressed("p") || wasPressed("escape")) {
      game.mode = game.mode === "playing" ? "paused" : "playing";
    }
  }
  if (game.mode !== "playing") return;
  if (wasPressed("f")) {
    game.plane.flapsDown = !game.plane.flapsDown;
    game.progress.message = game.plane.flapsDown ? "FLAPS DOWN" : "FLAPS UP";
    game.progress.messageUntil = game.elapsed + 1.4;
  }
  if (wasPressed("g")) {
    game.plane.gearDown = !game.plane.gearDown;
    game.progress.message = game.plane.gearDown ? "GEAR DOWN — three greens" : "GEAR UP";
    game.progress.messageUntil = game.elapsed + 1.4;
  }
  if (wasPressed("x") && releaseCargo(game.progress, game.plane)) {
    playCargoWhistle();
    game.progress.message = "CRATE AWAY!";
    game.progress.messageUntil = game.elapsed + 1.8;
  }
  if (wasPressed("r")) {
    const missionIndex = game.progress.missionIndex;
    stageMission(missionIndex);
    game.mode = "briefing";
  }
}

function handleScreens() {
  if (game.mode === "title") {
    if (wasPressed("arrowup")) game.selectedMission = (game.selectedMission + MISSIONS.length - 1) % MISSIONS.length;
    if (wasPressed("arrowdown")) game.selectedMission = (game.selectedMission + 1) % MISSIONS.length;
    if (wasPressed("1")) game.selectedMission = 0;
    if (wasPressed("2")) game.selectedMission = 1;
    if (wasPressed("3")) game.selectedMission = 2;
    if (wasPressed("enter")) startEvening(game.selectedMission);
  } else if (game.mode === "briefing") {
    if (wasPressed("enter")) beginMissionFlight();
  } else if (game.mode === "debrief") {
    if (wasPressed("enter")) advanceAfterDebrief();
  } else if (game.mode === "final" || game.mode === "failed") {
    if (wasPressed("r") || wasPressed("enter")) {
      stageCoverScene();
      game.mode = "title";
      game.planeScreenOffsetX = 318;
      game.planeScale = 0.9;
      clearPressed();
    }
  }
}

/** Gentle autopilot so title/final backdrops feel alive, never dangerous. */
function driftBackdrop(dt) {
  const plane = game.plane;
  plane.propAngle += dt * 30;
  plane.bankDeg = Math.sin(game.elapsed * 0.4) * 7;
  plane.pitchDeg = Math.sin(game.elapsed * 0.55) * 2;
  const rad = plane.headingDeg * Math.PI / 180;
  plane.x += Math.sin(rad) * 40 * dt;
  plane.y += Math.cos(rad) * 40 * dt;
  if (plane.y > 900 || plane.y < -5200) stageCoverScene(), restoreTitlePose();
}

function restoreTitlePose() {
  if (game.mode === "title") {
    game.planeScreenOffsetX = 318;
    game.planeScale = 0.9;
  }
}

/* ------------------------------------------------------------------ */
/* Render + main loop                                                  */
/* ------------------------------------------------------------------ */

function render() {
  drawWorld(ctx, game);
  if (game.mode === "title") {
    drawTitleScreen(ctx, game);
    drawAircraft(ctx, game);
    return;
  }
  drawAircraft(ctx, game);
  drawInstrumentCluster(ctx, game);
  if (game.mode === "briefing") drawBriefingScreen(ctx, game);
  if (game.mode === "debrief") {
    game.progress.points = game.lastMissionPoints;
    drawDebriefScreen(ctx, game);
    game.progress.points = 0;
  }
  if (game.mode === "final") drawFinalScreen(ctx, game);
  if (game.mode === "failed") drawFailedScreen(ctx, game);
  if (game.mode === "paused") drawPauseScreen(ctx, game);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!game.shotMode) {
    game.elapsed += dt;
    handleToggles();
    handleScreens();
    if (game.mode === "playing") updatePlaying(dt);
    else if (game.mode === "title" || game.mode === "final") driftBackdrop(dt);
    else if (game.mode === "briefing" || game.mode === "debrief") {
      game.plane.propAngle += dt * 26;
    }
    updateFlightAudio(game.plane.throttle, game.plane.speedKt,
      game.mode === "playing" || game.mode === "briefing");
  }
  render();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", unlockAudio);
canvas.addEventListener("mousedown", unlockAudio);

const shot = new URLSearchParams(window.location.search).get("shot");
if (shot && ["cover", "approach", "title", "landing"].includes(shot)) {
  stageShot(shot);
} else {
  stageCoverScene();
  game.mode = "title";
  game.planeScreenOffsetX = 318;
  game.planeScale = 0.9;
}

// Exposed for automated playtests: read-only by convention.
window.__langitArus = game;
requestAnimationFrame(frame);
