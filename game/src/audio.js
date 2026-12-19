// audio.js — every sound is synthesized with WebAudio: a puttering radial
// engine whose pitch follows the throttle, slipstream wind, ring chimes,
// touchdown thuds, the stall warner, and a soft marimba-ish dusk loop.
// Nothing loads from the network; the context starts on first interaction.

let ctx = null;
let master = null;
let engineOsc = null, engineGain = null, engineFilter = null;
let windSource = null, windGain = null, windFilter = null;
let musicTimer = null, musicStep = 0;
export let muted = false;

/** Create the context on the first user gesture (browser autoplay rules). */
export function unlockAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startEngineVoice();
  startWindVoice();
  startDuskMusic();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

function startEngineVoice() {
  // Two detuned saws through a lowpass read as a small radial at idle;
  // a slow amplitude wobble gives the putter.
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  const sub = ctx.createOscillator();
  sub.type = "square";
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const putter = ctx.createOscillator();
  putter.frequency.value = 11;
  const putterDepth = ctx.createGain();
  putterDepth.gain.value = 0.35;
  putter.connect(putterDepth);
  putterDepth.connect(engineGain.gain);
  engineOsc.connect(engineFilter);
  sub.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(master);
  engineOsc.start(); sub.start(); putter.start();
  engineOsc._sub = sub;
}

function startWindVoice() {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // pinkish
    data[i] = last * 1.6;
  }
  windSource = ctx.createBufferSource();
  windSource.buffer = buffer;
  windSource.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 700;
  windFilter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  windSource.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);
  windSource.start();
}

/** Called every frame: engine pitch/gain and wind follow the flight state. */
export function updateFlightAudio(throttle, speedKt, flying) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rpm = flying ? 0.25 + throttle * 0.75 : 0;
  engineOsc.frequency.setTargetAtTime(46 + rpm * 74, t, 0.08);
  engineOsc._sub.frequency.setTargetAtTime(23 + rpm * 37, t, 0.08);
  engineFilter.frequency.setTargetAtTime(320 + rpm * 900, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.11 : 0, t, 0.12);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speedKt / 900) : 0, t, 0.2);
  windFilter.frequency.setTargetAtTime(450 + speedKt * 4.5, t, 0.2);
}

function tone(freq, startOffset, duration, gainPeak, type = "sine") {
  if (!ctx) return;
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + duration + 0.05);
}

export function playRingChime(combo) {
  const base = 660 * Math.pow(1.059, Math.min(combo, 7));
  tone(base, 0, 0.5, 0.16, "triangle");
  tone(base * 1.5, 0.07, 0.55, 0.13, "triangle");
  tone(base * 2, 0.14, 0.7, 0.09, "sine");
}

export function playCargoWhistle() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1400, t0);
  osc.frequency.exponentialRampToValueAtTime(500, t0 + 0.9);
  gain.gain.setValueAtTime(0.05, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + 1);
}

export function playThud(hardness) {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(110, t0);
  osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.28);
  gain.gain.setValueAtTime(Math.min(0.5, 0.16 + hardness * 0.4), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + 0.4);
}

export function playSplash() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const length = ctx.sampleRate * 0.7;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2400, t0);
  filter.frequency.exponentialRampToValueAtTime(500, t0 + 0.65);
  const gain = ctx.createGain();
  gain.gain.value = 0.32;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

let lastStallBeep = 0;
export function playStallWarning(nowSeconds) {
  if (!ctx || nowSeconds - lastStallBeep < 0.55) return;
  lastStallBeep = nowSeconds;
  tone(880, 0, 0.16, 0.07, "square");
  tone(880, 0.2, 0.16, 0.07, "square");
}

export function playFanfare(grade) {
  const notes = grade === "S" ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
  notes.forEach((freq, i) => tone(freq, i * 0.13, 0.65, 0.14, "triangle"));
}

export function playCrash() {
  playThud(1);
  tone(196, 0.05, 0.8, 0.16, "sawtooth");
  tone(147, 0.18, 1.0, 0.14, "sawtooth");
}

function startDuskMusic() {
  // A lazy pentatonic figure, one soft pluck every beat and a half.
  const scale = [262, 294, 330, 392, 440, 523, 587];
  const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
  musicTimer = setInterval(() => {
    if (!ctx || muted) return;
    const note = scale[pattern[musicStep % pattern.length]];
    tone(note, 0, 1.4, 0.028, "triangle");
    if (musicStep % 8 === 0) tone(131, 0, 2.6, 0.03, "sine");
    musicStep++;
  }, 640);
}
