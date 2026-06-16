import { bindSampleDrop } from "./dragdrop.js";
import { STEP_COUNT, TRACKS } from "./tracks.js?v=track-color1";

const VISIBLE_STEPS = 16;
const TRACK_SNAPSHOT_STORAGE_KEY = "marquis-mpc-track-snapshots";
const GLOBAL_DRUM_SNAPSHOT_STORAGE_KEY = "marquis-mpc-global-drum-snapshots";
const TRIPLETS_PER_BEAT = 3;
const NORMAL_STEPS_PER_BEAT = 4;
const SCHEDULER_LOOKAHEAD_MS = 25;
const SCHEDULER_AHEAD_SECONDS = 0.12;
const AHD_ATTACK_MAX = 0.08;
const AHD_HOLD_MAX = 3.0;
const AHD_DECAY_MAX = 1.4;
const FALLBACK_TRACK_COLOR = "#55f0a7";

function readStoredTrackSnapshots() {
  try {
    const stored = JSON.parse(localStorage.getItem(TRACK_SNAPSHOT_STORAGE_KEY) || "{}");
    return stored && typeof stored === "object" ? stored : {};
  } catch (error) {
    console.warn("Could not read track snapshots.", error);
    return {};
  }
}

function normalizeSnapshotSlots(slots) {
  return Array.from({ length: 8 }, (_, index) => slots?.[index] || null);
}

function writeStoredTrackSnapshots(tracks) {
  try {
    const stored = {};
    tracks.forEach((track) => {
      stored[track.id] = normalizeSnapshotSlots(track.patternSnapshots);
    });
    localStorage.setItem(TRACK_SNAPSHOT_STORAGE_KEY, JSON.stringify(stored));
  } catch (error) {
    console.warn("Could not store track snapshots.", error);
  }
}

function readStoredGlobalDrumSnapshots() {
  try {
    const stored = JSON.parse(localStorage.getItem(GLOBAL_DRUM_SNAPSHOT_STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? normalizeSnapshotSlots(stored) : normalizeSnapshotSlots([]);
  } catch (error) {
    console.warn("Could not read global drum snapshots.", error);
    return normalizeSnapshotSlots([]);
  }
}

function writeStoredGlobalDrumSnapshots(slots) {
  try {
    localStorage.setItem(GLOBAL_DRUM_SNAPSHOT_STORAGE_KEY, JSON.stringify(normalizeSnapshotSlots(slots)));
  } catch (error) {
    console.warn("Could not store global drum snapshots.", error);
  }
}

function defaultPattern(trackId) {
  const active = new Set();
  if (trackId === 1) active.add(0);
  if (trackId === 2) active.add(4);
  if (trackId === 4) Array.from({ length: STEP_COUNT / 4 }, (_, index) => index * 4).forEach((step) => active.add(step));
  return active;
}

function defaultStepLength(trackId) {
  return trackId === 1 || trackId === 2 ? 8 : STEP_COUNT;
}

function defaultEnvelope(trackId) {
  if (trackId === 1) return { start: 0, attack: 0, hold: 8, decay: 42, decayCurve: "log" };
  if (trackId === 4) return { start: 0, attack: 0, hold: 3, decay: 18, decayCurve: "log" };
  if (trackId === 5) return { start: 0, attack: 0, hold: 22, decay: 58, decayCurve: "log" };
  return { start: 0, attack: 0, hold: 10, decay: 36, decayCurve: "log" };
}

function normalizeTrackColor(color, fallback = FALLBACK_TRACK_COLOR) {
  const value = String(color || "").trim();
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

function hexToRgb(color) {
  const value = normalizeTrackColor(color).slice(1);
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

  function trackColorVars(color) {
    const normalized = normalizeTrackColor(color);
    const { r, g, b } = hexToRgb(normalized);
    return {
      color: normalized,
    rgb: `${r}, ${g}, ${b}`,
      dark: `rgb(${Math.round(r * 0.36)}, ${Math.round(g * 0.36)}, ${Math.round(b * 0.36)})`,
    };
  }

function applyTrackColorVars(element, color) {
  if (!element) return;
  const colorVars = trackColorVars(color);
  element.style.setProperty("--track-color", colorVars.color);
  element.style.setProperty("--track-color-rgb", colorVars.rgb);
  element.style.setProperty("--track-color-dark", colorVars.dark);
}

function stepMs(bpm) {
  return 60000 / Math.max(40, Math.min(220, bpm)) / 4;
}

function secondsPerBar(bpm) {
  return (60 / Math.max(40, Math.min(220, bpm))) * 4;
}

function swingDelaySeconds(step, stepSeconds, swingValue) {
  const swing = Math.max(50, Math.min(66, Number(swingValue || 50)));
  if (swing <= 50 || step % 2 === 0) return 0;
  return stepSeconds * ((swing - 50) / 50);
}

function emptyStepParams() {
  return Array.from({ length: STEP_COUNT }, () => ({
    ratchet: 1,
    ratchetMode: "even",
    pitch: 0,
    flam: false,
    velocity: 1,
    snareRoll: 1,
  }));
}

function defaultStepParam() {
  return {
    ratchet: 1,
    ratchetMode: "even",
    pitch: 0,
    flam: false,
    velocity: 1,
    snareRoll: 1,
  };
}

function addSteps(activeSteps, steps, probability = 1) {
  steps.forEach((step) => {
    if (step >= 0 && step < STEP_COUNT && Math.random() <= probability) {
      activeSteps.add(step);
    }
  });
}

function everyStep(interval, offset = 0) {
  return Array.from({ length: Math.ceil((STEP_COUNT - offset) / interval) }, (_, index) => offset + index * interval)
    .filter((step) => step >= 0 && step < STEP_COUNT);
}

function densityProbability(baseProbability, density, floor = 0) {
  const amount = Math.max(0, Math.min(100, Number(density || 60))) / 100;
  return Math.max(floor, Math.min(1, baseProbability * (0.28 + amount * 1.35)));
}

function densityAmount(density) {
  return Math.max(0, Math.min(100, Number(density || 60))) / 100;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function choose(options) {
  return options[Math.floor(Math.random() * options.length)];
}

function humanFillVelocity(index, total, low = 0.66, high = 1.08) {
  const ramp = total <= 1 ? 1 : index / (total - 1);
  return Math.max(0.25, Math.min(1.25, low + ramp * (high - low) + randomBetween(-0.07, 0.06)));
}

function addSnareHit(activeSteps, stepParams, step, velocity = 1, options = {}) {
  if (step < 0 || step >= STEP_COUNT) return;
  activeSteps.add(step);
  stepParams[step].velocity = normalizeVelocity(velocity);
  if (options.flam) stepParams[step].flam = true;
  if (options.roll) stepParams[step].snareRoll = normalizeSnareRoll(options.roll);
}

function addHatHit(activeSteps, stepParams, step, velocity = 1, options = {}) {
  if (step < 0 || step >= STEP_COUNT) return;
  activeSteps.add(step);
  stepParams[step].velocity = normalizeVelocity(velocity);
  if (options.ratchet) stepParams[step].ratchet = normalizeRatchet(options.ratchet);
  if (options.ratchetMode) stepParams[step].ratchetMode = normalizeRatchetMode(options.ratchetMode);
  if (Number.isFinite(options.pitch)) stepParams[step].pitch = normalizePitch(options.pitch);
}

function addBasicHit(activeSteps, stepParams, step, velocity = 1) {
  if (step < 0 || step >= STEP_COUNT) return;
  activeSteps.add(step);
  stepParams[step].velocity = normalizeVelocity(velocity);
}

function patternStep(step, patternLength) {
  const length = Math.max(1, Math.min(STEP_COUNT, Math.round(Number(patternLength || STEP_COUNT))));
  if (length >= STEP_COUNT) return step;
  const barStep = ((step % 16) + 16) % 16;
  return Math.min(length - 1, Math.round((barStep / 16) * length));
}

function generatedSequence(trackId, density = 60, stepLength = STEP_COUNT) {
  const activeSteps = new Set();
  const stepParams = emptyStepParams();
  const patternLength = Math.max(1, Math.min(STEP_COUNT, Math.round(Number(stepLength || STEP_COUNT))));
  const bars = Array.from({ length: Math.ceil(patternLength / 16) }, (_, index) => index * 16).filter((step) => step < patternLength);
  const amount = densityAmount(density);
  const finalizeSequence = () => {
    const finalSteps = new Set();
    const finalParams = emptyStepParams();
    activeSteps.forEach((step) => {
      const wrapped = patternStep(step, patternLength);
      finalSteps.add(wrapped);
      finalParams[wrapped] = { ...finalParams[wrapped], ...stepParams[step] };
    });
    return { activeSteps: finalSteps, stepParams: finalParams };
  };

  if (trackId === 1) {
    everyStep(16, 0).forEach((step) => addBasicHit(activeSteps, stepParams, step, randomBetween(1.08, 1.18)));
    everyStep(16, 8).forEach((step) => {
      if (Math.random() < densityProbability(0.72, density, 0.12)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.88, 1.06));
      }
    });
    [14, 30, 46, 60].forEach((step) => {
      if (Math.random() < densityProbability(0.45, density)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.74, 0.96));
      }
    });
    [3, 19, 35, 51].forEach((step) => {
      if (Math.random() < densityProbability(0.18, density)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.62, 0.84));
      }
    });
  } else if (trackId === 2) {
    [16, 48].forEach((step) => addSnareHit(activeSteps, stepParams, step, randomBetween(1.02, 1.16)));
    [4, 36].forEach((step) => {
      if (Math.random() < densityProbability(0.36, density, 0.04)) {
        addSnareHit(activeSteps, stepParams, step, randomBetween(0.48, 0.68));
      }
    });
    [23, 31, 44, 55].forEach((step) => {
      if (Math.random() < densityProbability(0.42, density, 0.04)) {
        addSnareHit(activeSteps, stepParams, step, randomBetween(0.5, 0.82), {
          flam: Math.random() < 0.22 + amount * 0.24,
        });
      }
    });
    [13, 29, 45, 61].forEach((step) => {
      if (Math.random() < densityProbability(0.3, density)) {
        addSnareHit(activeSteps, stepParams, step, randomBetween(0.34, 0.58));
      }
    });
    if (amount > 0.58) {
      [8, 24, 40, 56].forEach((step) => {
        if (Math.random() < densityProbability(0.24 + amount * 0.22, density)) {
          addSnareHit(activeSteps, stepParams, step, randomBetween(0.38, 0.64));
        }
      });
    }
    if (amount > 0.76) {
      [14, 15, 30, 47, 62, 63].forEach((step, index) => {
        if (Math.random() < densityProbability(0.5 + amount * 0.24, density, 0.08)) {
          addSnareHit(activeSteps, stepParams, step, humanFillVelocity(index, 6, 0.38, 0.82), {
            roll: step % 16 >= 14 ? choose([2, 3]) : 1,
            flam: step % 16 === 15 && Math.random() < 0.46,
          });
        }
      });
    }
  } else if (trackId === 3) {
    everyStep(32, 16).forEach((step) => {
      if (Math.random() < densityProbability(0.75, density, 0.18)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.92, 1.08));
      }
    });
    everyStep(32, 48).forEach((step) => {
      if (Math.random() < densityProbability(0.95, density, 0.55)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.96, 1.14));
      }
    });
    [15, 47].forEach((step) => {
      if (Math.random() < densityProbability(0.38, density)) {
        addBasicHit(activeSteps, stepParams, step, randomBetween(0.62, 0.86));
      }
    });
  } else if (trackId === 4) {
    everyStep(4, 0).forEach((step, index) => {
      if (Math.random() < densityProbability(0.98, density, 0.5)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(index % 2 === 0 ? 0.86 : 0.78, index % 2 === 0 ? 1.0 : 0.92));
      }
    });
    everyStep(4, 2).forEach((step) => {
      if (Math.random() < densityProbability(0.9, density, 0.1)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(0.66, 0.84), { pitch: choose([-1, 0]) });
      }
    });
    everyStep(2, 1).forEach((step) => {
      if (Math.random() < densityProbability(0.34, density)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(0.58, 0.74), { pitch: choose([-1, 0]) });
      }
    });
    everyStep(8, 6).forEach((step) => {
      if (Math.random() < densityProbability(0.65, density)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(0.68, 0.84), {
          ratchet: amount > 0.72 ? 3 : 2,
        });
      }
    });
    [14, 30, 46, 62].forEach((step) => {
      if (Math.random() < densityProbability(0.48, density)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(0.72, 0.92), {
          ratchet: amount > 0.82 ? 4 : 3,
          ratchetMode: Math.random() < 0.5 ? "triple" : "pitch-up",
          pitch: 2,
        });
      }
    });
    everyStep(8, 0).forEach((step) => {
      stepParams[step].pitch = Math.random() < 0.5 ? -1 : 0;
    });
  } else if (trackId === 5) {
    bars.forEach((barStart, barIndex) => {
      [barStart + 6, barStart + 14].forEach((step, index) => {
        if (Math.random() < densityProbability(0.82, density, 0.08)) {
          addHatHit(activeSteps, stepParams, step, randomBetween(index === 0 ? 0.72 : 0.82, index === 0 ? 0.92 : 1.04), {
            pitch: barIndex % 2 === 0 ? 0 : -1,
          });
        }
      });
    });
    [31, 63].forEach((step) => {
      if (Math.random() < densityProbability(0.55, density)) {
        addHatHit(activeSteps, stepParams, step, randomBetween(0.9, 1.08), { pitch: 1 });
      }
    });
  } else if (trackId === 6) {
    bars.forEach((barStart) => addSteps(activeSteps, [barStart + 3, barStart + 10, barStart + 13], densityProbability(0.62, density)));
  } else if (trackId === 7) {
    bars.forEach((barStart) => addSteps(activeSteps, [barStart + 5, barStart + 11, barStart + 15], densityProbability(0.52, density)));
    addSteps(activeSteps, [24, 56], densityProbability(0.45, density));
  } else if (trackId === 8) {
    addSteps(activeSteps, [0, 32], densityProbability(0.48, density));
    addSteps(activeSteps, [15, 31, 47, 63], densityProbability(0.5, density));
  }

  return finalizeSequence();
}

function generatedFill(trackId, density = 60, fillStart = 48) {
  const activeSteps = new Set();
  const stepParams = emptyStepParams();
  const amount = densityAmount(density);
  const steps = (...offsets) => offsets.map((offset) => fillStart + offset).filter((step) => step >= 0 && step < STEP_COUNT);

  if (trackId === 1) {
    addSteps(activeSteps, steps(0, 8), 1);
    addSteps(activeSteps, choose([[10, 14], [7, 12, 14], [11, 15]]).map((offset) => fillStart + offset), densityProbability(0.62, density, 0.12));
    addSteps(activeSteps, steps(3, 6, 12), densityProbability(0.28, density));
    activeSteps.forEach((step) => {
      const offset = step - fillStart;
      stepParams[step].velocity = offset === 0 ? 1.14 : offset === 8 ? 0.98 : randomBetween(0.72, 1.04);
      if ([14, 15].includes(offset) && Math.random() < densityProbability(0.36, density)) {
        stepParams[step].pitch = -1;
      }
    });
  } else if (trackId === 2) {
    const rollOffsets = amount > 0.74
      ? choose([[0, 4, 8, 10, 12, 13, 14, 15], [0, 6, 8, 11, 12, 14, 15], [0, 8, 9, 11, 13, 14, 15]])
      : choose([[0, 8, 10, 12, 14, 15], [0, 7, 11, 14, 15], [0, 8, 12, 15]]);
    rollOffsets.forEach((offset, index) => {
      if (Math.random() > densityProbability(index > 3 ? 0.86 : 0.72, density, 0.22)) return;
      const step = fillStart + offset;
      if (step < 0 || step >= STEP_COUNT) return;
      activeSteps.add(step);
      stepParams[step].velocity = humanFillVelocity(index, rollOffsets.length, 0.46, offset >= 10 ? 0.9 : 1.04);
      stepParams[step].snareRoll = offset >= 14 ? choose([3, 4, 5]) : offset >= 10 ? choose([2, 3]) : 1;
      if (stepParams[step].snareRoll > 1) {
        stepParams[step].velocity = Math.min(stepParams[step].velocity, offset >= 14 ? 0.86 : 0.94);
      }
      stepParams[step].flam = offset === 15 || (offset >= 12 && Math.random() < densityProbability(0.3, density));
    });
  } else if (trackId === 3) {
    addSteps(activeSteps, choose([[7, 11, 15], [6, 10, 14, 15], [3, 8, 12, 15]]).map((offset) => fillStart + offset), densityProbability(0.76, density, 0.18));
  } else if (trackId === 4) {
    steps(0, 2, 4, 6, 8, 10, 12, 14).forEach((step, index) => {
      if (Math.random() < densityProbability(0.95, density, 0.5)) {
        addHatHit(activeSteps, stepParams, step, humanFillVelocity(index, 8, 0.48, 0.92), {
          pitch: index % 2 === 0 ? 0 : -1,
        });
      }
    });
    choose([[11, 13, 15], [10, 12, 14, 15], [9, 11, 13, 14, 15]]).map((offset) => fillStart + offset).forEach((step, index) => {
      if (Math.random() < densityProbability(0.78, density)) {
        activeSteps.add(step);
        stepParams[step].velocity = humanFillVelocity(index, 4, 0.62, 1.05);
        stepParams[step].ratchet = amount > 0.78 ? choose([4, 5, 6]) : choose([2, 3, 4]);
        stepParams[step].ratchetMode = choose(["triple", "pitch-up", "pitch-down"]);
        stepParams[step].pitch = stepParams[step].ratchetMode === "pitch-up" ? choose([3, 4, 5]) : stepParams[step].ratchetMode === "pitch-down" ? choose([-4, -3, -2]) : choose([-1, 0, 1]);
      }
    });
  } else if (trackId === 5) {
    addSteps(activeSteps, steps(6, 10, 14), densityProbability(0.74, density, 0.12));
  } else if (trackId === 6) {
    addSteps(activeSteps, steps(1, 4, 9, 12, 15), densityProbability(0.7, density));
  } else if (trackId === 7) {
    addSteps(activeSteps, steps(2, 5, 11, 14), densityProbability(0.66, density));
  } else if (trackId === 8) {
    addSteps(activeSteps, steps(0, 15), densityProbability(0.8, density, 0.15));
  }

  if (trackId !== 2 && trackId !== 4) {
    [...activeSteps].forEach((step, index) => {
      if (!stepParams[step].velocity || stepParams[step].velocity === 1) {
        stepParams[step].velocity = humanFillVelocity(index, activeSteps.size, 0.7, 1.06);
      }
      if (Math.random() < densityProbability(0.22, density)) {
        stepParams[step].pitch = choose([-2, -1, 1, 2]);
      }
    });
  }

  return { activeSteps, stepParams };
}

function normalizePitch(value) {
  if (value === "low") return -3;
  if (value === "high") return 3;
  const pitch = Number(value || 0);
  return Math.max(-12, Math.min(12, Number.isFinite(pitch) ? pitch : 0));
}

function pitchRate(semitones) {
  return 2 ** (normalizePitch(semitones) / 12);
}

function pitchLabel(value) {
  const pitch = normalizePitch(value);
  if (pitch > 0) return `+${pitch}`;
  return String(pitch);
}

function snareStepLabel(params = {}) {
  const velocity = Math.round(normalizeVelocity(params.velocity) * 100);
  const pitch = normalizePitch(params.pitch);
  return pitch === 0 ? `V${velocity}` : `V${velocity} T${pitchLabel(pitch)}`;
}

function nextPitch(value, direction = 1) {
  const pitch = normalizePitch(value);
  const next = pitch + direction;
  if (next > 12) return -12;
  if (next < -12) return 12;
  return next;
}

function normalizeRatchet(value) {
  const ratchet = Number(value || 1);
  return Math.max(1, Math.min(8, Number.isFinite(ratchet) ? Math.round(ratchet) : 1));
}

function normalizeRatchetMode(value) {
  if (["triple", "pitch-up", "pitch-down"].includes(value)) return value;
  return "even";
}

function nextRatchetMode(value) {
  const modes = ["even", "triple", "pitch-up", "pitch-down"];
  return modes[(modes.indexOf(normalizeRatchetMode(value)) + 1) % modes.length];
}

function ratchetLabel(params) {
  const ratchet = normalizeRatchet(params?.ratchet);
  if (ratchet <= 1) return "";
  const mode = normalizeRatchetMode(params?.ratchetMode);
  if (mode === "triple") return `T${ratchet}`;
  if (mode === "pitch-up") return `U${ratchet}`;
  if (mode === "pitch-down") return `D${ratchet}`;
  return `R${ratchet}`;
}

function ratchetDelaySeconds(hit, ratchet, stepSeconds, mode) {
  if (mode === "triple") {
    const base = stepSeconds / ratchet;
    const tripletPush = hit % 2 === 1 ? base * 0.33 : 0;
    return Math.min(stepSeconds * 0.96, base * hit + tripletPush);
  }
  return (stepSeconds / ratchet) * hit;
}

function ratchetPitchOffset(hit, ratchet, mode) {
  if (ratchet <= 1) return 0;
  const amount = Math.round((hit / (ratchet - 1)) * 7);
  if (mode === "pitch-up") return amount;
  if (mode === "pitch-down") return -amount;
  return 0;
}

function normalizeFlam(value) {
  return value === true || value === "true" || value === 1;
}

function normalizeVelocity(value) {
  const velocity = Number(value ?? 1);
  return Math.max(0.25, Math.min(1.25, Number.isFinite(velocity) ? velocity : 1));
}

function normalizeSnareRoll(value) {
  const roll = Number(value || 1);
  return Math.max(1, Math.min(6, Number.isFinite(roll) ? Math.round(roll) : 1));
}

function snareRollDelaySeconds(hit, roll, stepSeconds) {
  return (stepSeconds / roll) * hit;
}

function snareRollVelocity(hit, roll, velocity) {
  if (roll <= 1) return normalizeVelocity(velocity);
  const ramp = hit / (roll - 1);
  return normalizeVelocity(velocity) * (0.52 + ramp * 0.36);
}

function snareRollHumanize(hit, roll, stepSeconds, velocity) {
  const ramp = roll <= 1 ? 1 : hit / (roll - 1);
  const ghost = hit < roll - 1;
  const density = Math.max(0, Math.min(1, (roll - 2) / 4));
  return {
    sampleOffset: randomBetween(0.0015, ghost ? 0.014 : 0.006),
    attack: randomBetween(ghost ? 0.0025 : 0.0006, ghost ? 0.008 : 0.0024),
    duration: ghost
      ? Math.max(0.028, Math.min(stepSeconds * 0.82, stepSeconds / Math.max(1, roll) * randomBetween(1.45, 2.25)))
      : 0,
    release: ghost ? randomBetween(0.004, 0.012) : 0.018,
    filterFrequency: ghost
      ? randomBetween(3200 - density * 900, 6200 - density * 1200)
      : randomBetween(5600, 9200),
    filterQ: randomBetween(0.38, 0.72),
    playbackRate: 2 ** (((ramp * 0.28 - 0.12) + randomBetween(-0.055, 0.065)) / 12),
    levelTrim: (ghost ? randomBetween(0.82, 0.96) : randomBetween(0.96, 1.05)) * (0.92 + normalizeVelocity(velocity) * 0.08),
  };
}

function snareFastRepeatHumanize(stepSeconds, velocity, shouldShorten = true, amount = 0.5) {
  const fx = Math.max(0, Math.min(1, Number(amount || 0)));
  if (fx <= 0.001) {
    return {
      sampleOffset: 0,
      attack: 0,
      duration: 0,
      release: 0.008,
      filterFrequency: 0,
      filterQ: 0.55,
      playbackRate: 1,
      levelTrim: 1,
    };
  }
  return {
    sampleOffset: randomBetween(0.0004, 0.0055) * fx,
    attack: randomBetween(0.0002, 0.0022) * fx,
    duration: shouldShorten ? Math.max(0.07, Math.min(stepSeconds * (1.65 - fx * 0.35), randomBetween(0.16 - fx * 0.04, 0.3 - fx * 0.08))) : 0,
    release: shouldShorten ? randomBetween(0.014, 0.026) : 0.022,
    filterFrequency: randomBetween(12000 - fx * 5200, 18000 - fx * 6000),
    filterQ: randomBetween(0.2, 0.36 + fx * 0.12),
    playbackRate: 2 ** (randomBetween(-0.035, 0.04) * fx / 12),
    levelTrim: 1 + randomBetween(-0.02, 0.04) * fx + (normalizeVelocity(velocity) - 1) * 0.02 * fx,
  };
}

function flamDelaySeconds(stepSeconds) {
  return Math.min(0.052, Math.max(0.024, stepSeconds * 0.46));
}

function nearestStep(step, candidates) {
  return candidates.reduce((best, candidate) => (
    Math.abs(candidate - step) < Math.abs(best - step) ? candidate : best
  ), candidates[0]);
}

function quantizedStep(step, mode, maxSteps = STEP_COUNT) {
  const max = Math.max(1, Math.min(STEP_COUNT, Number(maxSteps || STEP_COUNT)));
  if (mode === "quarter") {
    return nearestStep(step, Array.from({ length: Math.ceil(max / 4) }, (_, index) => index * 4).filter((candidate) => candidate < max));
  }
  if (mode === "eighth") {
    return nearestStep(step, Array.from({ length: Math.ceil(max / 2) }, (_, index) => index * 2).filter((candidate) => candidate < max));
  }
  if (mode === "triplet") {
    const barStart = Math.floor(step / 16) * 16;
    const candidates = [0, 5, 11].map((offset) => barStart + offset).filter((candidate) => candidate < max);
    return nearestStep(step, candidates.length ? candidates : [max - 1]);
  }
  return Math.min(step, max - 1);
}

function trackStep(globalStep, track) {
  return globalStep % Math.max(1, Math.min(STEP_COUNT, Number(track.stepLength || STEP_COUNT)));
}

function tripletStep(globalStep, track, offset = 0) {
  const trackLength = Math.max(1, Math.min(STEP_COUNT, Number(track.stepLength || STEP_COUNT)));
  const beatCount = Math.ceil(trackLength / NORMAL_STEPS_PER_BEAT);
  const localBeat = Math.floor(globalStep / NORMAL_STEPS_PER_BEAT) % beatCount;
  return localBeat * TRIPLETS_PER_BEAT + offset;
}

function trackTripletLength(track) {
  const trackLength = Math.max(1, Math.min(STEP_COUNT, Number(track.stepLength || STEP_COUNT)));
  return Math.ceil(trackLength / NORMAL_STEPS_PER_BEAT) * TRIPLETS_PER_BEAT;
}

function fillStartForTrack(track) {
  return Math.max(0, Math.min(STEP_COUNT - 1, Number(track.stepLength || STEP_COUNT)) - 16);
}

export function createSequencer({
  trackList,
  playButton,
  stopButton,
  bpmInput,
  swingSelect,
  densityInput,
  autoFillSelect,
  drawQuantizeSelect,
  inspectorName,
  inspectorSample,
  inspectorPlayButton,
  inspectorWaveform,
  inspectorEnvelopeReadout,
  inspectorDecayLogButton,
  inspectorDecayLinButton,
  inspectorDecayExpButton,
  inspectorStartInput,
  inspectorAttackInput,
  inspectorHoldInput,
  inspectorDecayInput,
  inspectorBalanceInput,
  inspectorBalanceValue,
  inspectorInsertToneInput,
  inspectorInsertDriveInput,
  inspectorInsertPunchInput,
  inspectorLevelInput,
  inspectorLevelValue,
  inspectorMeter,
  inspectorLfoAmountInput,
  inspectorLfoTargetSelect,
  inspectorLfoRateSelect,
  globalSnapshotRoot,
  stepPageButtons,
  rulerSteps,
  audioEngine,
  performanceState = { muted: false, solo: false },
  shouldPlay = () => true,
  onStep,
  onPlay,
  onStop,
  onTransitionState,
}) {
  const audio = audioEngine;
  const muteButton = document.querySelector(".drums-mute");
  const soloButton = document.querySelector(".drums-solo");
  const storedTrackSnapshots = readStoredTrackSnapshots();
  let transportBound = false;
  const state = {
    tracks: TRACKS.map((track) => ({
      ...track,
      buffer: null,
      fileName: "drop sample",
      level: track.level,
      color: normalizeTrackColor(track.color),
      balance: 0,
      muted: false,
      solo: false,
      quantize: "sixteenth",
      envelope: defaultEnvelope(track.id),
      lfo: defaultTrackLfo(),
      inserts: defaultTrackInserts(),
      stepLength: defaultStepLength(track.id),
      stepParams: emptyStepParams(),
      activeSteps: defaultPattern(track.id),
      tripletSteps: new Set(),
      fillSteps: new Set(),
      fillStepBackups: new Map(),
      patternSnapshots: normalizeSnapshotSlots(storedTrackSnapshots[track.id]),
      activeSnapshotSlot: null,
      previousSnapshotSlot: null,
    })),
    step: 0,
    loopCount: 0,
    snareRepeatFx: 0.5,
    visiblePage: 0,
    globalSnapshots: readStoredGlobalDrumSnapshots(),
    activeGlobalSnapshotSlot: null,
    previousGlobalSnapshotSlot: null,
    autoFillPatterns: new Map(),
    selectedTrackId: 1,
    drawQuantize: "sixteenth",
    timer: null,
    nextStepTime: 0,
    activeVoices: [],
    openHatVoices: [],
    uiTimers: [],
    meterAnimation: null,
    playing: false,
    eraseStepsHeld: false,
  };
  let paintState = null;
  let pitchDrag = null;
  let ratchetDrag = null;
  let snareRollDrag = null;
  let velocityDrag = null;

  function visibleStart() {
    return state.visiblePage * VISIBLE_STEPS;
  }

  function isEditableTarget(target) {
    return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
  }

  function selectedTrack() {
    return state.tracks.find((track) => track.id === state.selectedTrackId) || state.tracks[0];
  }

  function defaultTrackLfo() {
    return { amount: 0, target: "off", rate: "quarter" };
  }

  function normalizeTrackLfo(lfo = {}) {
    const targets = ["off", "level", "pitch", "pan", "start", "decay"];
    const rates = ["bar", "half", "quarter", "eighth", "sixteenth"];
    return {
      amount: Math.max(0, Math.min(100, Number(lfo.amount || 0))),
      target: targets.includes(lfo.target) ? lfo.target : "off",
      rate: rates.includes(lfo.rate) ? lfo.rate : "quarter",
    };
  }

  function defaultTrackInserts() {
    return { tone: 100, drive: 0, punch: 0 };
  }

  function normalizeTrackInserts(inserts = {}) {
    return {
      tone: Math.max(0, Math.min(100, Number(inserts.tone ?? 100))),
      drive: Math.max(0, Math.min(100, Number(inserts.drive || 0))),
      punch: Math.max(0, Math.min(100, Number(inserts.punch || 0))),
    };
  }

  function trackInsertOptions(track) {
    const inserts = normalizeTrackInserts(track.inserts);
    const tone = inserts.tone / 100;
    return {
      insertFilterFrequency: 180 * (20000 / 180) ** tone,
      insertDrive: inserts.drive / 100,
      insertPunch: inserts.punch / 100,
    };
  }

  function lfoRateHz(rate) {
    const barSeconds = secondsPerBar(Number(bpmInput.value || 120));
    const divisors = {
      bar: 1,
      half: 2,
      quarter: 4,
      eighth: 8,
      sixteenth: 16,
    };
    return Math.max(0.01, (divisors[rate] || 4) / barSeconds);
  }

  function trackLfoValue(track, scheduledTime = audio.context.currentTime) {
    const lfo = normalizeTrackLfo(track.lfo);
    if (lfo.target === "off" || lfo.amount <= 0) return 0;
    const phase = scheduledTime * lfoRateHz(lfo.rate) * Math.PI * 2;
    return Math.sin(phase) * (lfo.amount / 100);
  }

  function applyTrackLfo(track, level, options = {}) {
    const lfo = normalizeTrackLfo(track.lfo);
    const triggerTime = audio.context.currentTime + Math.max(0, Number(options.delay || 0));
    const value = trackLfoValue(track, triggerTime);
    const nextOptions = { ...options };
    let nextLevel = level;
    if (lfo.target === "level") nextLevel *= Math.max(0.08, 1 + value * 0.72);
    if (lfo.target === "pitch") nextOptions.playbackRate = Number(nextOptions.playbackRate || 1) * 2 ** ((value * 7) / 12);
    if (lfo.target === "pan") nextOptions.pan = Math.max(-1, Math.min(1, Number(nextOptions.pan || 0) + value * 0.85));
    if (lfo.target === "start" && track.buffer) {
      const offset = Math.max(0, value) * track.buffer.duration * 0.12;
      nextOptions.sampleOffset = Math.max(0, Math.min(track.buffer.duration - 0.001, Number(nextOptions.sampleOffset || 0) + offset));
    }
    if (lfo.target === "decay") nextOptions.decay = Math.max(0.004, Number(nextOptions.decay || 0.04) * Math.max(0.18, 1 + value * 1.15));
    return { level: nextLevel, options: nextOptions };
  }

  function envelopeOptions(track, overrides = {}) {
    const envelope = { ...defaultEnvelope(track.id), ...(track.envelope || {}), ...overrides };
    const start = Math.max(0, Math.min(99.8, Number(envelope.start || 0))) / 100;
    const attack = Math.max(0, Math.min(100, Number(envelope.attack || 0))) / 100;
    const hold = Math.max(0, Math.min(100, Number(envelope.hold || 0))) / 100;
    const decay = Math.max(0, Math.min(100, Number(envelope.decay || 36))) / 100;
    const decayCurve = ["lin", "exp"].includes(envelope.decayCurve) ? envelope.decayCurve : "log";
    return {
      sampleOffset: track.buffer ? Math.min(track.buffer.duration - 0.001, track.buffer.duration * start) : 0,
      attack: attack * AHD_ATTACK_MAX,
      hold: hold * AHD_HOLD_MAX,
      decay: 0.004 + decay * AHD_DECAY_MAX,
      decayCurve,
      pan: Math.max(-1, Math.min(1, Number(track.balance || 0) / 100)),
      ...trackInsertOptions(track),
      meterTrack: track,
      lfoTrack: track,
    };
  }

  function envelopeGeometry(track, width, height) {
    const envelope = { ...defaultEnvelope(track.id), ...(track.envelope || {}) };
    const start = Math.max(0, Math.min(99.8, Number(envelope.start || 0))) / 100;
    const attack = Math.max(0, Math.min(100, Number(envelope.attack || 0))) / 100;
    const hold = Math.max(0, Math.min(100, Number(envelope.hold || 0))) / 100;
    const decay = Math.max(0, Math.min(100, Number(envelope.decay || 36))) / 100;
    const decayCurve = ["lin", "exp"].includes(envelope.decayCurve) ? envelope.decayCurve : "log";
    const left = 0;
    const right = 0;
    const usableWidth = Math.max(24, width - left - right);
    const duration = Math.max(0.001, track.buffer?.duration || 0.3);
    const attackSeconds = attack * AHD_ATTACK_MAX;
    const holdSeconds = hold * AHD_HOLD_MAX;
    const decaySeconds = 0.004 + decay * AHD_DECAY_MAX;
    const startX = Math.min(width - right, left + start * usableWidth);
    const attackX = Math.min(width - right - 24, startX + (attackSeconds / duration) * usableWidth);
    const holdX = Math.min(width - right - 16, attackX + (holdSeconds / duration) * usableWidth);
    const decayX = Math.min(width - right, holdX + (decaySeconds / duration) * usableWidth);
    function envelopeAt(x) {
      if (x < startX) return 0;
      if (x > decayX) return 0;
      if (x < attackX) return Math.max(0.001, (x - startX) / Math.max(1, attackX - startX));
      if (x < holdX) {
        return 1;
      }
      const decayPosition = Math.max(0, Math.min(1, (x - holdX) / Math.max(1, decayX - holdX)));
      if (decayCurve === "lin") return Math.max(0, 1 - decayPosition);
      if (decayCurve === "exp") return Math.max(0, (1 - decayPosition) ** 2.45);
      const curve = 5.2;
      const floor = Math.exp(-curve);
      return Math.max(0, (Math.exp(-curve * decayPosition) - floor) / (1 - floor));
    }
    const yFor = (x) => height - 8 - envelopeAt(x) * (height - 18);
    return {
      left,
      right,
      usableWidth,
      start,
      attack,
      hold,
      decay,
      decayCurve,
      duration,
      startX,
      attackX,
      holdX,
      decayX,
      startPoint: { x: startX, y: height - 8 },
      attackPoint: { x: attackX, y: yFor(attackX) },
      holdPoint: { x: holdX, y: yFor(holdX) },
      decayPoint: { x: decayX, y: yFor(decayX) },
      envelopeAt,
    };
  }

  function drawInspectorWaveform(track) {
    if (!inspectorWaveform) return;
    const canvas = inspectorWaveform;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = canvas.width;
    const height = canvas.height;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "rgba(5, 8, 9, 0.92)";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "rgba(85, 240, 167, 0.18)";
    context.beginPath();
    context.moveTo(0, height / 2);
    context.lineTo(width, height / 2);
    context.stroke();
    const geometry = envelopeGeometry(track, width, height);
    if (track?.buffer) {
      const data = track.buffer.getChannelData(0);
      const samplesPerPixel = Math.max(1, Math.floor(data.length / width));
      const drawWaveform = (gainForX, strokeStyle, lineWidth) => {
        context.strokeStyle = strokeStyle;
        context.lineWidth = lineWidth;
        context.beginPath();
        for (let x = 0; x < width; x += 1) {
          let min = 1;
          let max = -1;
          const start = x * samplesPerPixel;
          for (let index = 0; index < samplesPerPixel && start + index < data.length; index += 1) {
            const value = data[start + index];
            if (value < min) min = value;
            if (value > max) max = value;
          }
          const gain = gainForX(x);
          context.moveTo(x, (1 - max * gain) * height * 0.5);
          context.lineTo(x, (1 - min * gain) * height * 0.5);
        }
        context.stroke();
      };
      drawWaveform(() => 1, "rgba(143, 164, 158, 0.28)", 1);
      drawWaveform((x) => geometry.envelopeAt(x), "rgba(105, 167, 255, 0.96)", 1.45);
      context.fillStyle = "rgba(255, 200, 87, 0.72)";
      context.font = "800 8px sans-serif";
      context.fillText("original", 7, 11);
      context.fillStyle = "rgba(105, 167, 255, 0.92)";
      context.fillText("shaped", 7, 23);
    } else {
      context.fillStyle = "rgba(143, 164, 158, 0.72)";
      context.font = "800 10px sans-serif";
      context.fillText("drop a sample", 10, height / 2 + 4);
    }
    context.strokeStyle = "rgba(255, 200, 87, 0.68)";
    context.lineWidth = 1.2;
    context.beginPath();
    for (let x = 0; x <= width - geometry.right; x += 2) {
      const y = height - 8 - geometry.envelopeAt(x) * (height - 18);
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
    [
      ["St", geometry.startPoint],
      ["A", geometry.attackPoint],
      ["H", geometry.holdPoint],
      ["D", geometry.decayPoint],
    ].forEach(([label, point]) => {
      context.beginPath();
      context.fillStyle = "rgba(255, 200, 87, 0.95)";
      context.strokeStyle = "rgba(5, 8, 9, 0.92)";
      context.lineWidth = 2;
      context.arc(point.x, point.y, 6, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = "#070a0b";
      context.font = "800 7px sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, point.x, point.y + 0.5);
    });
  }

  function updateInspector() {
    const track = selectedTrack();
    if (!track) return;
    const inspectorPlate = inspectorName?.closest(".inspector-track");
    if (inspectorPlate) {
      applyTrackColorVars(inspectorPlate, track.color);
    }
    if (inspectorName) inspectorName.textContent = track.name;
    if (inspectorSample) inspectorSample.textContent = track.fileName === "drop sample" ? "No sample" : track.fileName;
    if (inspectorEnvelopeReadout) {
      const envelope = { ...defaultEnvelope(track.id), ...(track.envelope || {}) };
      inspectorEnvelopeReadout.textContent = `St ${Math.round(envelope.start)} · A ${Math.round(envelope.attack)} · H ${Math.round(envelope.hold)} · D ${Math.round(envelope.decay)}`;
      if (inspectorStartInput) inspectorStartInput.value = String(Math.round(envelope.start));
      if (inspectorAttackInput) inspectorAttackInput.value = String(Math.round(envelope.attack));
      if (inspectorHoldInput) inspectorHoldInput.value = String(Math.round(envelope.hold));
      if (inspectorDecayInput) inspectorDecayInput.value = String(Math.round(envelope.decay));
      inspectorDecayLogButton?.classList.toggle("is-active", !["lin", "exp"].includes(envelope.decayCurve));
      inspectorDecayLinButton?.classList.toggle("is-active", envelope.decayCurve === "lin");
      inspectorDecayExpButton?.classList.toggle("is-active", envelope.decayCurve === "exp");
    }
    if (inspectorBalanceInput) inspectorBalanceInput.value = String(Math.round(Number(track.balance || 0)));
    setBalanceKnobAngle(track.balance || 0);
    if (inspectorBalanceValue) {
      const balance = Math.round(Number(track.balance || 0));
      inspectorBalanceValue.textContent = balance === 0 ? "C" : balance < 0 ? `L ${Math.abs(balance)}` : `R ${balance}`;
    }
    const inserts = normalizeTrackInserts(track.inserts);
    if (inspectorInsertToneInput) inspectorInsertToneInput.value = String(Math.round(inserts.tone));
    if (inspectorInsertDriveInput) inspectorInsertDriveInput.value = String(Math.round(inserts.drive));
    if (inspectorInsertPunchInput) inspectorInsertPunchInput.value = String(Math.round(inserts.punch));
    const level = Math.max(0, Math.min(100, Math.round(Number(track.level || 0) * 100)));
    if (inspectorLevelInput) {
      inspectorLevelInput.value = String(level);
      inspectorLevelInput.closest(".drum-level-control")?.style.setProperty("--level-thumb-y", `${Math.round(30 + (100 - level) * 0.84)}px`);
    }
    if (inspectorLevelValue) inspectorLevelValue.textContent = `VOL ${level}`;
    const lfo = normalizeTrackLfo(track.lfo);
    if (inspectorLfoAmountInput) {
      inspectorLfoAmountInput.value = String(Math.round(lfo.amount));
      inspectorLfoAmountInput.style.setProperty("--knob-level", `${Math.round(lfo.amount * 0.75)}%`);
      inspectorLfoAmountInput.style.setProperty("--knob-frame-y", `${Math.round(lfo.amount) * -34}px`);
    }
    if (inspectorLfoTargetSelect) inspectorLfoTargetSelect.value = lfo.target;
    if (inspectorLfoRateSelect) inspectorLfoRateSelect.value = lfo.rate;
    updateInspectorMeter(state.playing ? (track.meterLevel || 0) * 100 : 0);
    drawInspectorWaveform(track);
  }

  function updateInspectorMeter(level) {
    if (!inspectorMeter) return;
    const normalized = Math.max(0, Math.min(100, Number(level || 0))) / 100;
    const db = normalized <= 0.0001 ? -30 : Math.max(-30, Math.min(0, 20 * Math.log10(normalized)));
    const frame = Math.max(0, Math.min(50, Math.round(((db + 30) / 30) * 50)));
    inspectorMeter.style.setProperty("--vu-frame-y", `${frame * -78}px`);
  }

  function setBalanceKnobAngle(value) {
    const normalized = Math.max(-100, Math.min(100, Number(value || 0)));
    const frame = Math.round(((normalized + 100) / 200) * 100);
    const frameY = `${frame * -52}px`;
    inspectorBalanceInput?.closest(".drum-balance-control")?.style.setProperty("--balance-frame-y", frameY);
  }

  function updateSelectedTrackLevel(value) {
    const track = selectedTrack();
    if (!track) return;
    const level = Math.max(0, Math.min(100, Number(value || 0)));
    track.level = level / 100;
    inspectorLevelInput?.closest(".drum-level-control")?.style.setProperty("--level-thumb-y", `${Math.round(30 + (100 - level) * 0.84)}px`);
    if (inspectorLevelValue) inspectorLevelValue.textContent = `VOL ${Math.round(level)}`;
  }

  function selectTrack(trackId, { renderRows = true } = {}) {
    state.selectedTrackId = trackId;
    if (renderRows) {
      document.querySelectorAll(".track-row").forEach((row) => {
        row.classList.toggle("is-selected", Number(row.dataset.track) === trackId);
      });
    }
    updateInspector();
  }

  function clampVisiblePage() {
    state.visiblePage = Math.max(0, Math.min(Math.ceil(STEP_COUNT / VISIBLE_STEPS) - 1, Number(state.visiblePage || 0)));
  }

  function updateRuler() {
    if (!rulerSteps) return;
    clampVisiblePage();
    const start = visibleStart();
    rulerSteps.innerHTML = "";
    for (let offset = 0; offset < VISIBLE_STEPS; offset += 4) {
      const label = String(start + offset + 1).padStart(2, "0");
      const item = document.createElement("span");
      item.textContent = label;
      rulerSteps.appendChild(item);
    }
    stepPageButtons?.forEach((button) => {
      const page = Number(button.dataset.page || 0);
      button.classList.toggle("is-active", page === state.visiblePage);
      button.classList.remove("is-disabled");
      button.disabled = false;
    });
  }

  function setStepState(track, button, step, active) {
    if (step < 0 || step >= STEP_COUNT) return;
    if (step >= track.stepLength) return;
    if (active) {
      track.activeSteps.add(step);
    } else {
      track.activeSteps.delete(step);
      track.stepParams[step] = defaultStepParam();
    }
    document.querySelectorAll(`.track-row[data-track="${track.id}"] .step[data-step="${step}"]`).forEach((visibleButton) => {
      visibleButton.classList.toggle("is-active", active);
      if (!active) {
        delete visibleButton.dataset.ratchet;
        delete visibleButton.dataset.ratchetMode;
        delete visibleButton.dataset.ratchetLabel;
        delete visibleButton.dataset.pitch;
        delete visibleButton.dataset.pitchLabel;
        delete visibleButton.dataset.flam;
        delete visibleButton.dataset.snareRoll;
        delete visibleButton.dataset.snareLabel;
        delete visibleButton.dataset.velocity;
        delete visibleButton.dataset.velocityLabel;
      }
    });
  }

  function updateVisibleStepButtons(track, step, updater) {
    document.querySelectorAll(`.track-row[data-track="${track.id}"] .step[data-step="${step}"]`).forEach(updater);
  }

  function createTrackSnapshot(track) {
    return {
      savedAt: new Date().toISOString(),
      quantize: track.quantize,
      stepLength: track.stepLength,
      activeSteps: [...track.activeSteps],
      tripletSteps: [...track.tripletSteps],
      fillSteps: [...track.fillSteps],
      stepParams: track.stepParams.map((params) => ({ ...params })),
    };
  }

  function loadTrackSnapshot(track, snapshot) {
    if (!snapshot) return;
    track.quantize = snapshot.quantize || "sixteenth";
    track.stepLength = Number(snapshot.stepLength || STEP_COUNT);
    track.activeSteps = new Set(snapshot.activeSteps || []);
    track.tripletSteps = new Set(snapshot.tripletSteps || []);
    track.fillSteps = new Set(snapshot.fillSteps || []);
    track.fillStepBackups = new Map();
    track.stepParams = Array.from({ length: STEP_COUNT }, (_, index) => ({
      ratchet: normalizeRatchet(snapshot.stepParams?.[index]?.ratchet),
      ratchetMode: normalizeRatchetMode(snapshot.stepParams?.[index]?.ratchetMode),
      pitch: normalizePitch(snapshot.stepParams?.[index]?.pitch),
      flam: normalizeFlam(snapshot.stepParams?.[index]?.flam),
      velocity: normalizeVelocity(snapshot.stepParams?.[index]?.velocity),
      snareRoll: normalizeSnareRoll(snapshot.stepParams?.[index]?.snareRoll),
    }));
  }

  function cloneStepParam(params = {}) {
    return {
      ratchet: normalizeRatchet(params.ratchet),
      ratchetMode: normalizeRatchetMode(params.ratchetMode),
      pitch: normalizePitch(params.pitch),
      flam: normalizeFlam(params.flam),
      velocity: normalizeVelocity(params.velocity),
      snareRoll: normalizeSnareRoll(params.snareRoll),
    };
  }

  function cloneStepParams(stepParams = []) {
    return Array.from({ length: STEP_COUNT }, (_, index) => cloneStepParam(stepParams[index]));
  }

  function duplicateTrackPatternForward(track) {
    const currentLength = Math.max(1, Math.min(STEP_COUNT, Number(track.stepLength || STEP_COUNT)));
    const sourceStart = currentLength >= STEP_COUNT ? visibleStart() : 0;
    const span = currentLength >= STEP_COUNT ? VISIBLE_STEPS : currentLength;
    const destinationStart = sourceStart + span;
    if (destinationStart >= STEP_COUNT) return false;
    const nextLength = Math.max(currentLength, Math.min(STEP_COUNT, destinationStart + span));

    for (let offset = 0; offset < span && destinationStart + offset < STEP_COUNT; offset += 1) {
      const sourceStep = sourceStart + offset;
      const destinationStep = destinationStart + offset;
      if (track.activeSteps.has(sourceStep)) {
        track.activeSteps.add(destinationStep);
      } else {
        track.activeSteps.delete(destinationStep);
      }
      track.stepParams[destinationStep] = cloneStepParam(track.stepParams[sourceStep]);
    }

    const sourceTripletStart = Math.floor(sourceStart / NORMAL_STEPS_PER_BEAT) * TRIPLETS_PER_BEAT;
    const tripletSpan = Math.ceil(span / NORMAL_STEPS_PER_BEAT) * TRIPLETS_PER_BEAT;
    const destinationTripletStart = sourceTripletStart + tripletSpan;
    const maxTripletLength = Math.ceil(STEP_COUNT / NORMAL_STEPS_PER_BEAT) * TRIPLETS_PER_BEAT;
    for (let offset = 0; offset < tripletSpan; offset += 1) {
      const sourceTriplet = sourceTripletStart + offset;
      const destinationTriplet = destinationTripletStart + offset;
      if (destinationTriplet >= maxTripletLength) break;
      if (track.tripletSteps.has(sourceTriplet)) {
        track.tripletSteps.add(destinationTriplet);
      } else {
        track.tripletSteps.delete(destinationTriplet);
      }
    }

    track.stepLength = nextLength;
    track.fillSteps.clear();
    track.fillStepBackups.clear();
    state.autoFillPatterns.delete(track.id);
    return true;
  }

  function createGlobalDrumSnapshot() {
    return {
      savedAt: new Date().toISOString(),
      tracks: state.tracks.map((track) => ({
        id: track.id,
        level: track.level,
        color: normalizeTrackColor(track.color),
        balance: track.balance,
        muted: track.muted,
        solo: track.solo,
        quantize: track.quantize,
        envelope: { ...defaultEnvelope(track.id), ...(track.envelope || {}) },
        lfo: normalizeTrackLfo(track.lfo),
        inserts: normalizeTrackInserts(track.inserts),
        stepLength: track.stepLength,
        activeSteps: [...track.activeSteps],
        tripletSteps: [...track.tripletSteps],
        fillSteps: [...track.fillSteps],
        stepParams: track.stepParams.map((params) => ({ ...params })),
      })),
    };
  }

  function applyGlobalDrumSnapshot(snapshot, slotIndex = null) {
    if (!snapshot?.tracks?.length) return;
    snapshot.tracks.forEach((savedTrack) => {
      const track = state.tracks.find((item) => item.id === savedTrack.id);
      if (!track) return;
      track.level = Number.isFinite(savedTrack.level) ? savedTrack.level : track.level;
      track.color = normalizeTrackColor(savedTrack.color, track.color);
      track.balance = Number.isFinite(savedTrack.balance) ? savedTrack.balance : 0;
      track.muted = Boolean(savedTrack.muted);
      track.solo = Boolean(savedTrack.solo);
      track.quantize = savedTrack.quantize || "sixteenth";
      track.envelope = { ...defaultEnvelope(track.id), ...(savedTrack.envelope || {}) };
      track.lfo = normalizeTrackLfo(savedTrack.lfo);
      track.inserts = normalizeTrackInserts(savedTrack.inserts);
      track.stepLength = Number(savedTrack.stepLength || STEP_COUNT);
      track.activeSteps = new Set(savedTrack.activeSteps || []);
      track.tripletSteps = new Set(savedTrack.tripletSteps || []);
      track.fillSteps = new Set(savedTrack.fillSteps || []);
      track.fillStepBackups = new Map();
      track.stepParams = Array.from({ length: STEP_COUNT }, (_, index) => ({
        ratchet: normalizeRatchet(savedTrack.stepParams?.[index]?.ratchet),
        ratchetMode: normalizeRatchetMode(savedTrack.stepParams?.[index]?.ratchetMode),
        pitch: normalizePitch(savedTrack.stepParams?.[index]?.pitch),
        flam: normalizeFlam(savedTrack.stepParams?.[index]?.flam),
        velocity: normalizeVelocity(savedTrack.stepParams?.[index]?.velocity),
        snareRoll: normalizeSnareRoll(savedTrack.stepParams?.[index]?.snareRoll),
      }));
    });
    if (Number.isFinite(slotIndex) && state.activeGlobalSnapshotSlot !== slotIndex) {
      state.previousGlobalSnapshotSlot = state.activeGlobalSnapshotSlot;
    }
    state.activeGlobalSnapshotSlot = Number.isFinite(slotIndex) ? slotIndex : null;
    render();
    paintPlayhead();
    renderGlobalSnapshots();
    updateInspector();
  }

  function renderGlobalSnapshots() {
    if (!globalSnapshotRoot) return;
    globalSnapshotRoot.innerHTML = "";
    state.globalSnapshots.forEach((snapshot, slotIndex) => {
      const button = document.createElement("button");
      button.className = `global-snapshot-slot${snapshot ? " is-saved" : ""}${state.activeGlobalSnapshotSlot === slotIndex ? " is-active" : ""}${state.previousGlobalSnapshotSlot === slotIndex ? " is-previous" : ""}`;
      button.type = "button";
      button.textContent = String(slotIndex + 1);
      button.title = snapshot
        ? `Load global drum snapshot ${slotIndex + 1}. Shift-click overwrites. Alt-click clears.`
        : `Save global drum snapshot ${slotIndex + 1}`;
      button.addEventListener("click", (event) => {
        if (event.altKey) {
          state.globalSnapshots[slotIndex] = null;
          if (state.activeGlobalSnapshotSlot === slotIndex) state.activeGlobalSnapshotSlot = null;
          if (state.previousGlobalSnapshotSlot === slotIndex) state.previousGlobalSnapshotSlot = null;
          writeStoredGlobalDrumSnapshots(state.globalSnapshots);
          renderGlobalSnapshots();
          return;
        }
        if (!state.globalSnapshots[slotIndex] || event.shiftKey) {
          state.globalSnapshots[slotIndex] = createGlobalDrumSnapshot();
          if (state.activeGlobalSnapshotSlot !== slotIndex) state.previousGlobalSnapshotSlot = state.activeGlobalSnapshotSlot;
          state.activeGlobalSnapshotSlot = slotIndex;
          writeStoredGlobalDrumSnapshots(state.globalSnapshots);
          renderGlobalSnapshots();
          return;
        }
        applyGlobalDrumSnapshot(state.globalSnapshots[slotIndex], slotIndex);
      });
      globalSnapshotRoot.appendChild(button);
    });
  }

  function updateSnareFxKnob(knob) {
    if (!knob) return;
    const value = Math.round(state.snareRepeatFx * 100);
    knob.style.setProperty("--knob-angle", `${-135 + state.snareRepeatFx * 270}deg`);
    knob.style.setProperty("--knob-level", `${state.snareRepeatFx * 75}%`);
    knob.style.setProperty("--knob-frame-y", `${Math.round(state.snareRepeatFx * 100) * -28}px`);
    knob.dataset.value = String(value);
    knob.setAttribute("aria-valuenow", String(value));
    knob.querySelector(".snare-fx-value").textContent = String(value);
  }

  function render() {
    trackList.innerHTML = "";
    updateRuler();
    const start = visibleStart();
    state.tracks.forEach((track) => {
      const row = document.createElement("article");
      row.className = "track-row";
      row.dataset.track = String(track.id);
      applyTrackColorVars(row, track.color);
      row.classList.toggle("has-sample", Boolean(track.buffer));
      row.classList.toggle("is-muted", track.muted);
      row.classList.toggle("is-solo", track.solo);
      row.classList.toggle("is-selected", track.id === state.selectedTrackId);

      const head = document.createElement("div");
      head.className = "track-head";
      head.innerHTML = `
          <span class="track-number">${String(track.id).padStart(2, "0")}</span>
          <div>
            <strong>${track.name}</strong>
            <small>${track.pad}</small>
            <label class="track-color-control" title="${track.name} color">
              <input type="color" value="${normalizeTrackColor(track.color)}" aria-label="${track.name} color">
            </label>
          </div>
      `;
      const trackSwitches = document.createElement("div");
      trackSwitches.className = "track-switches";
      const muteButton = document.createElement("button");
      muteButton.className = "track-toggle mute-toggle";
      muteButton.type = "button";
      muteButton.textContent = "M";
      muteButton.title = `${track.name} mute`;
      const soloButton = document.createElement("button");
      soloButton.className = "track-toggle solo-toggle";
      soloButton.type = "button";
      soloButton.textContent = "S";
      soloButton.title = `${track.name} solo`;
      muteButton.classList.toggle("is-active", track.muted);
      soloButton.classList.toggle("is-active", track.solo);
      trackSwitches.append(muteButton, soloButton);

      const drop = document.createElement("label");
      drop.className = "sample-drop";
      drop.title = track.fileName === "drop sample" ? "Drop sample" : track.fileName;
      drop.innerHTML = `
        <input type="file" accept="audio/*">
        <span>${track.fileName === "drop sample" ? "drop<br>sample" : ""}</span>
      `;

      const sampleTools = document.createElement("div");
      sampleTools.className = "sample-tools";
      const generateButton = document.createElement("button");
      generateButton.className = "generate-sample";
      generateButton.type = "button";
      generateButton.textContent = "Gen Seq";
      const clearSequenceButton = document.createElement("button");
      clearSequenceButton.className = "clear-sequence";
      clearSequenceButton.type = "button";
      clearSequenceButton.textContent = "Clear Seq";
      const clearAutomationButton = document.createElement("button");
      clearAutomationButton.className = "clear-automation";
      clearAutomationButton.type = "button";
      clearAutomationButton.textContent = track.stepParamsUndo ? "Undo Auto" : "Clear Auto";
      clearAutomationButton.title = `${track.name} automation reset. Double-click restores the last cleared automation.`;
      clearAutomationButton.classList.toggle("has-undo", Boolean(track.stepParamsUndo));
      sampleTools.append(drop, generateButton, clearSequenceButton, clearAutomationButton);
      if (track.id === 2) {
        const snareFxKnob = document.createElement("button");
        snareFxKnob.className = "snare-fx-knob";
        snareFxKnob.type = "button";
        snareFxKnob.setAttribute("role", "slider");
        snareFxKnob.setAttribute("aria-label", "Snare envelope intensity");
        snareFxKnob.setAttribute("aria-valuemin", "0");
        snareFxKnob.setAttribute("aria-valuemax", "100");
        snareFxKnob.innerHTML = `
          <span class="snare-fx-dial" aria-hidden="true"></span>
          <span class="snare-fx-label">Snare Env</span>
          <span class="snare-fx-value">50</span>
        `;
        updateSnareFxKnob(snareFxKnob);
        sampleTools.appendChild(snareFxKnob);
      }

      const steps = document.createElement("div");
      steps.className = "steps";
      const trackLength = Math.max(1, Math.min(STEP_COUNT, Number(track.stepLength || STEP_COUNT)));
      const showReferencePage = start >= trackLength;
      for (let visibleIndex = 0; visibleIndex < VISIBLE_STEPS; visibleIndex += 1) {
        const index = showReferencePage ? visibleIndex : start + visibleIndex;
        const isOutsideLength = index >= trackLength;
        const button = document.createElement("button");
        button.className = `step${track.activeSteps.has(index) && !isOutsideLength ? " is-active" : ""}${isOutsideLength ? " is-disabled" : ""}${showReferencePage && !isOutsideLength ? " is-reference" : ""}`;
        button.type = "button";
        button.dataset.step = String(index);
        button.disabled = isOutsideLength;
        button.setAttribute("aria-label", `${track.name} step ${index + 1}${showReferencePage ? " reference" : ""}`);
        if (track.id === 4) {
          button.dataset.ratchet = String(normalizeRatchet(track.stepParams[index]?.ratchet));
          button.dataset.ratchetMode = normalizeRatchetMode(track.stepParams[index]?.ratchetMode);
          button.dataset.ratchetLabel = ratchetLabel(track.stepParams[index]);
        }
        if (track.id === 2 || track.id === 4) {
          button.dataset.pitch = String(normalizePitch(track.stepParams[index]?.pitch));
          button.dataset.pitchLabel = pitchLabel(track.stepParams[index]?.pitch);
        }
        if (track.id === 1 || track.id === 2 || track.id === 3 || track.id === 4 || track.id === 5) {
          const velocityValue = Math.round(normalizeVelocity(track.stepParams[index]?.velocity) * 100);
          if (track.id === 2 || velocityValue !== 100) {
            button.dataset.velocity = String(velocityValue);
            button.dataset.velocityLabel = `${velocityValue}`;
          }
        }
        if (track.id === 2) {
          button.dataset.flam = String(normalizeFlam(track.stepParams[index]?.flam));
          button.dataset.snareRoll = String(normalizeSnareRoll(track.stepParams[index]?.snareRoll));
          button.dataset.snareLabel = snareStepLabel(track.stepParams[index]);
        }
        steps.appendChild(button);
      }

      const tripletSteps = document.createElement("div");
      tripletSteps.className = "triplet-steps";
      const visibleTripletStart = state.visiblePage * 4 * TRIPLETS_PER_BEAT;
      const tripletLength = trackTripletLength(track);
      const showTripletReferencePage = visibleTripletStart >= tripletLength;
      for (let beatIndex = 0; beatIndex < 4; beatIndex += 1) {
        const group = document.createElement("div");
        group.className = "triplet-group";
        for (let tripletIndex = 0; tripletIndex < TRIPLETS_PER_BEAT; tripletIndex += 1) {
          const index = showTripletReferencePage
            ? beatIndex * TRIPLETS_PER_BEAT + tripletIndex
            : visibleTripletStart + beatIndex * TRIPLETS_PER_BEAT + tripletIndex;
          const isOutsideLength = index >= tripletLength;
          const button = document.createElement("button");
          button.className = `triplet-step${track.tripletSteps.has(index) && !isOutsideLength ? " is-active" : ""}${isOutsideLength ? " is-disabled" : ""}${showTripletReferencePage && !isOutsideLength ? " is-reference" : ""}`;
          button.type = "button";
          button.dataset.tripletStep = String(index);
          button.disabled = isOutsideLength;
          button.setAttribute("aria-label", `${track.name} triplet ${index + 1}${showTripletReferencePage ? " reference" : ""}`);
          group.appendChild(button);
        }
        tripletSteps.appendChild(group);
      }

      const stepStack = document.createElement("div");
      stepStack.className = "step-stack";
      stepStack.append(steps, tripletSteps);

      const snapshotSlots = document.createElement("div");
      snapshotSlots.className = "track-snapshots";
      for (let slotIndex = 0; slotIndex < 8; slotIndex += 1) {
        const snapshotButton = document.createElement("button");
        snapshotButton.className = `snapshot-slot${track.patternSnapshots[slotIndex] ? " is-saved" : ""}${track.activeSnapshotSlot === slotIndex ? " is-active" : ""}${track.previousSnapshotSlot === slotIndex ? " is-previous" : ""}`;
        snapshotButton.type = "button";
        snapshotButton.textContent = String(slotIndex + 1);
        snapshotButton.title = track.patternSnapshots[slotIndex]
          ? `Load ${track.name} snapshot ${slotIndex + 1}. Shift overwrites. Double-click duplicates pattern. Alt clears.`
          : `Save ${track.name} snapshot ${slotIndex + 1}. Double-click duplicates pattern.`;
        snapshotButton.addEventListener("click", (event) => {
          if (event.altKey) {
            track.patternSnapshots[slotIndex] = null;
            if (track.activeSnapshotSlot === slotIndex) track.activeSnapshotSlot = null;
            if (track.previousSnapshotSlot === slotIndex) track.previousSnapshotSlot = null;
            writeStoredTrackSnapshots(state.tracks);
            snapshotButton.classList.remove("is-saved");
            snapshotButton.classList.remove("is-active");
            snapshotButton.title = `Save ${track.name} snapshot ${slotIndex + 1}`;
            return;
          }
          if (!track.patternSnapshots[slotIndex] || event.shiftKey) {
            track.patternSnapshots[slotIndex] = createTrackSnapshot(track);
            if (track.activeSnapshotSlot !== slotIndex) track.previousSnapshotSlot = track.activeSnapshotSlot;
            track.activeSnapshotSlot = slotIndex;
            writeStoredTrackSnapshots(state.tracks);
            render();
            snapshotButton.title = `Load ${track.name} snapshot ${slotIndex + 1}. Shift overwrites. Double-click duplicates pattern. Alt clears.`;
            return;
          }
          loadTrackSnapshot(track, track.patternSnapshots[slotIndex]);
          if (track.activeSnapshotSlot !== slotIndex) track.previousSnapshotSlot = track.activeSnapshotSlot;
          track.activeSnapshotSlot = slotIndex;
          render();
          paintPlayhead();
        });
        snapshotButton.addEventListener("dblclick", (event) => {
          event.preventDefault();
          if (duplicateTrackPatternForward(track)) {
            render();
            paintPlayhead();
          }
        });
        snapshotSlots.appendChild(snapshotButton);
      }

      const controls = document.createElement("div");
      controls.className = "row-controls";
      controls.innerHTML = `
        <label>
          <span>Length</span>
          <span class="length-control">
            <input class="length-input" type="number" min="1" max="${STEP_COUNT}" step="1" value="${track.stepLength}">
            <span class="length-quick-buttons" aria-label="${track.name} quick sequence length">
              <button type="button" data-length="4">4</button>
              <button type="button" data-length="8">8</button>
              <button type="button" data-length="16">16</button>
              <button type="button" data-length="32">32</button>
              <button type="button" data-length="64">64</button>
            </span>
          </span>
        </label>
      `;

      row.append(head, trackSwitches, sampleTools, stepStack, snapshotSlots, controls);
      trackList.appendChild(row);
      row.querySelector(".length-input").value = String(track.stepLength);

      row.addEventListener("pointerdown", () => selectTrack(track.id));
      row.querySelector(".track-color-control input")?.addEventListener("input", (event) => {
        track.color = normalizeTrackColor(event.target.value, track.color);
        applyTrackColorVars(row, track.color);
        if (track.id === state.selectedTrackId) {
          applyTrackColorVars(inspectorName?.closest(".inspector-track"), track.color);
        }
      });
      row.querySelector(".snare-fx-knob")?.addEventListener("pointerdown", (event) => {
        const knob = event.currentTarget;
        event.preventDefault();
        const startY = event.clientY;
        const startValue = state.snareRepeatFx;
        let changed = false;
        knob.setPointerCapture?.(event.pointerId);
        const move = (moveEvent) => {
          if (moveEvent.pointerId !== event.pointerId) return;
          const delta = (startY - moveEvent.clientY) / 120;
          state.snareRepeatFx = Math.max(0, Math.min(1, startValue + delta));
          changed = true;
          updateSnareFxKnob(knob);
        };
        const up = (upEvent) => {
          if (upEvent.pointerId !== event.pointerId) return;
          knob.removeEventListener("pointermove", move);
          knob.removeEventListener("pointerup", up);
          knob.removeEventListener("pointercancel", up);
          if (!changed && state.snareRepeatFx <= 0.001) {
            state.snareRepeatFx = 0.5;
            updateSnareFxKnob(knob);
          }
        };
        knob.addEventListener("pointermove", move);
        knob.addEventListener("pointerup", up);
        knob.addEventListener("pointercancel", up);
      });
      muteButton.addEventListener("click", () => {
        track.muted = !track.muted;
        muteButton.classList.toggle("is-active", track.muted);
        row.classList.toggle("is-muted", track.muted);
      });
      soloButton.addEventListener("click", () => {
        track.solo = !track.solo;
        soloButton.classList.toggle("is-active", track.solo);
        row.classList.toggle("is-solo", track.solo);
      });
      generateButton.addEventListener("click", () => {
        const sequence = generatedSequence(track.id, densityInput?.value, track.stepLength);
        track.activeSteps = sequence.activeSteps;
        track.tripletSteps = new Set();
        track.stepParams = sequence.stepParams;
        track.fillSteps = new Set();
        track.fillStepBackups = new Map();
        render();
        paintPlayhead();
      });
      clearSequenceButton.addEventListener("click", () => {
        track.activeSteps.clear();
        track.tripletSteps.clear();
        track.fillSteps.clear();
        track.fillStepBackups.clear();
        track.stepParams = emptyStepParams();
        render();
        paintPlayhead();
      });
      let clearAutomationTimer = null;
      clearAutomationButton.addEventListener("click", (event) => {
        if (event.detail > 1) return;
        if (track.stepParamsUndo) return;
        clearAutomationTimer = window.setTimeout(() => {
          track.stepParamsUndo = cloneStepParams(track.stepParams);
          track.stepParams = emptyStepParams();
          clearAutomationTimer = null;
          render();
          paintPlayhead();
        }, 180);
      });
      clearAutomationButton.addEventListener("dblclick", (event) => {
        event.preventDefault();
        if (clearAutomationTimer) {
          window.clearTimeout(clearAutomationTimer);
          clearAutomationTimer = null;
        }
        if (!track.stepParamsUndo) return;
        track.stepParams = cloneStepParams(track.stepParamsUndo);
        track.stepParamsUndo = null;
        render();
        paintPlayhead();
      });
      row.querySelector(".length-input").addEventListener("change", (event) => {
        track.stepLength = Math.max(1, Math.min(STEP_COUNT, Math.round(Number(event.target.value || STEP_COUNT))));
        event.target.value = String(track.stepLength);
        render();
        paintPlayhead();
      });
      row.querySelectorAll(".length-quick-buttons button").forEach((button) => {
        button.addEventListener("click", () => {
          track.stepLength = Math.max(1, Math.min(STEP_COUNT, Number(button.dataset.length || track.stepLength)));
          render();
          paintPlayhead();
        });
      });
      steps.addEventListener("pointerdown", (event) => {
        const button = event.target.closest(".step");
        if (!button || button.disabled) return;
        event.preventDefault();
        const rawStep = Number(button.dataset.step);
        const step = quantizedStep(rawStep, state.drawQuantize, track.stepLength);
        if (step >= track.stepLength) return;
        if (state.eraseStepsHeld && !event.ctrlKey && !event.altKey && !event.shiftKey) {
          paintState = { track, active: false };
          setStepState(track, button, step, false);
          return;
        }
        if (track.id === 2 && event.shiftKey) {
          const params = track.stepParams[step];
          params.flam = !normalizeFlam(params.flam);
          track.activeSteps.add(step);
          updateVisibleStepButtons(track, step, (targetButton) => {
            targetButton.dataset.flam = String(params.flam);
          });
          setStepState(track, button, step, true);
          paintState = null;
          return;
        }
        if (((track.id === 1 || track.id === 2 || track.id === 3) && event.ctrlKey) || ((track.id === 4 || track.id === 5) && event.ctrlKey)) {
          velocityDrag = {
            button,
            changed: false,
            pointerId: event.pointerId,
            startVelocity: normalizeVelocity(track.stepParams[step].velocity),
            startActive: track.activeSteps.has(step),
            startY: event.clientY,
            step,
            track,
          };
          button.setPointerCapture?.(event.pointerId);
          paintState = null;
          return;
        }
        if (track.id === 2 && event.altKey) {
          snareRollDrag = {
            button,
            pointerId: event.pointerId,
            startRoll: normalizeSnareRoll(track.stepParams[step].snareRoll),
            startY: event.clientY,
            step,
            track,
            changed: false,
          };
          track.activeSteps.add(step);
          button.dataset.snareRoll = String(normalizeSnareRoll(track.stepParams[step].snareRoll));
          button.classList.add("is-active");
          button.setPointerCapture?.(event.pointerId);
          paintState = null;
          return;
        }
        if (track.id === 4 && event.altKey) {
          ratchetDrag = {
            button,
            pointerId: event.pointerId,
            startRatchet: normalizeRatchet(track.stepParams[step].ratchet),
            startY: event.clientY,
            step,
            track,
            changed: false,
            modeChanged: event.shiftKey,
          };
          if (event.shiftKey) {
            track.stepParams[step].ratchetMode = nextRatchetMode(track.stepParams[step].ratchetMode);
          }
          track.activeSteps.add(step);
          button.dataset.ratchet = String(normalizeRatchet(track.stepParams[step].ratchet));
          button.dataset.ratchetMode = normalizeRatchetMode(track.stepParams[step].ratchetMode);
          button.dataset.ratchetLabel = ratchetLabel(track.stepParams[step]);
          button.classList.add("is-active");
          button.setPointerCapture?.(event.pointerId);
          paintState = null;
          return;
        }
        if (track.id === 2 || track.id === 4) {
          pitchDrag = {
            button,
            pointerId: event.pointerId,
            startPitch: normalizePitch(track.stepParams[step].pitch),
            startY: event.clientY,
            step,
            track,
          };
          button.setPointerCapture?.(event.pointerId);
        }
        if (track.id === 4 && event.shiftKey) {
          const next = nextPitch(track.stepParams[step].pitch, event.altKey ? -1 : 1);
          track.stepParams[step].pitch = next;
          updateVisibleStepButtons(track, step, (targetButton) => {
            targetButton.dataset.pitch = String(next);
            targetButton.dataset.pitchLabel = pitchLabel(next);
          });
          track.activeSteps.add(step);
          setStepState(track, button, step, true);
          return;
        }
        paintState = { track, active: true };
        setStepState(track, button, step, true);
      });
      steps.addEventListener("pointermove", (event) => {
        if (ratchetDrag && ratchetDrag.track === track && ratchetDrag.pointerId === event.pointerId && event.buttons === 1) {
          const dragDistance = ratchetDrag.startY - event.clientY;
          const ratchetOffset = Math.trunc(dragDistance / 12);
          if (ratchetOffset === 0) return;
          const next = Math.max(1, Math.min(8, ratchetDrag.startRatchet + ratchetOffset));
          ratchetDrag.changed = true;
          track.stepParams[ratchetDrag.step].ratchet = next;
          track.activeSteps.add(ratchetDrag.step);
          ratchetDrag.button.dataset.ratchet = String(next);
          ratchetDrag.button.dataset.ratchetMode = normalizeRatchetMode(track.stepParams[ratchetDrag.step].ratchetMode);
          ratchetDrag.button.dataset.ratchetLabel = ratchetLabel(track.stepParams[ratchetDrag.step]);
          ratchetDrag.button.classList.add("is-active");
          paintState = null;
          return;
        }
        if (velocityDrag && velocityDrag.track === track && velocityDrag.pointerId === event.pointerId && event.buttons === 1) {
          const dragDistance = velocityDrag.startY - event.clientY;
          const velocityOffset = Math.trunc(dragDistance / 7) * 0.05;
          if (velocityOffset === 0) return;
          const next = normalizeVelocity(velocityDrag.startVelocity + velocityOffset);
          velocityDrag.changed = true;
          track.stepParams[velocityDrag.step].velocity = next;
          track.activeSteps.add(velocityDrag.step);
          const velocityLabel = Math.round(next * 100);
          if (track.id === 2 || velocityLabel !== 100) {
            velocityDrag.button.dataset.velocity = String(velocityLabel);
            velocityDrag.button.dataset.velocityLabel = `${velocityLabel}`;
          } else {
            delete velocityDrag.button.dataset.velocity;
            delete velocityDrag.button.dataset.velocityLabel;
          }
          if (track.id === 2) {
            velocityDrag.button.dataset.snareLabel = snareStepLabel(track.stepParams[velocityDrag.step]);
          }
          velocityDrag.button.classList.add("is-active");
          paintState = null;
          return;
        }
        if (snareRollDrag && snareRollDrag.track === track && snareRollDrag.pointerId === event.pointerId && event.buttons === 1) {
          const dragDistance = snareRollDrag.startY - event.clientY;
          const rollOffset = Math.trunc(dragDistance / 12);
          if (rollOffset === 0) return;
          const next = Math.max(1, Math.min(6, snareRollDrag.startRoll + rollOffset));
          snareRollDrag.changed = true;
          track.stepParams[snareRollDrag.step].snareRoll = next;
          track.activeSteps.add(snareRollDrag.step);
          snareRollDrag.button.dataset.snareRoll = String(next);
          snareRollDrag.button.classList.add("is-active");
          paintState = null;
          return;
        }
        if (!pitchDrag || pitchDrag.track !== track || pitchDrag.pointerId !== event.pointerId || event.buttons !== 1) return;
        const dragDistance = pitchDrag.startY - event.clientY;
        const pitchOffset = Math.trunc(dragDistance / 9);
        if (pitchOffset === 0) return;
        const next = Math.max(-12, Math.min(12, pitchDrag.startPitch + pitchOffset));
        track.stepParams[pitchDrag.step].pitch = next;
        track.activeSteps.add(pitchDrag.step);
        pitchDrag.button.dataset.pitch = String(next);
        pitchDrag.button.dataset.pitchLabel = pitchLabel(next);
        if (track.id === 2) {
          pitchDrag.button.dataset.snareLabel = snareStepLabel(track.stepParams[pitchDrag.step]);
        }
        pitchDrag.button.classList.add("is-active");
        paintState = null;
      });
      steps.addEventListener("pointerover", (event) => {
        if (!paintState || paintState.track !== track || event.buttons !== 1) return;
        const button = event.target.closest(".step");
        if (!button || button.disabled) return;
        const step = quantizedStep(Number(button.dataset.step), state.drawQuantize, track.stepLength);
        setStepState(track, button, step, paintState.active);
      });
      steps.addEventListener("pointerup", (event) => {
        if (velocityDrag && velocityDrag.track === track && velocityDrag.pointerId === event.pointerId && !velocityDrag.changed) {
          setStepState(track, velocityDrag.button, velocityDrag.step, !velocityDrag.startActive);
        }
        if (ratchetDrag && ratchetDrag.track === track && ratchetDrag.pointerId === event.pointerId && !ratchetDrag.changed) {
          const params = track.stepParams[ratchetDrag.step];
          if (!ratchetDrag.modeChanged) {
            params.ratchet = normalizeRatchet(params.ratchet) >= 8 ? 1 : normalizeRatchet(params.ratchet) + 1;
          }
          ratchetDrag.button.dataset.ratchet = String(normalizeRatchet(params.ratchet));
          ratchetDrag.button.dataset.ratchetMode = normalizeRatchetMode(params.ratchetMode);
          ratchetDrag.button.dataset.ratchetLabel = ratchetLabel(params);
          ratchetDrag.button.classList.add("is-active");
        }
        if (snareRollDrag && snareRollDrag.track === track && snareRollDrag.pointerId === event.pointerId && !snareRollDrag.changed) {
          const params = track.stepParams[snareRollDrag.step];
          params.snareRoll = normalizeSnareRoll(params.snareRoll) >= 6 ? 1 : normalizeSnareRoll(params.snareRoll) + 1;
          snareRollDrag.button.dataset.snareRoll = String(normalizeSnareRoll(params.snareRoll));
          snareRollDrag.button.classList.add("is-active");
        }
        paintState = null;
        pitchDrag = null;
        ratchetDrag = null;
        snareRollDrag = null;
        velocityDrag = null;
      });
      steps.addEventListener("dblclick", (event) => {
        const button = event.target.closest(".step");
        if (!button || button.disabled) return;
        event.preventDefault();
        const step = quantizedStep(Number(button.dataset.step), state.drawQuantize, track.stepLength);
        setStepState(track, button, step, false);
      });
      steps.addEventListener("pointerleave", (event) => {
        if (event.buttons !== 1) paintState = null;
      });
      tripletSteps.addEventListener("click", (event) => {
        const button = event.target.closest(".triplet-step");
        if (!button || button.disabled) return;
        const step = Number(button.dataset.tripletStep);
        if (step < 0 || step >= trackTripletLength(track)) return;
        if (track.tripletSteps.has(step)) {
          track.tripletSteps.delete(step);
          button.classList.remove("is-active");
        } else {
          track.tripletSteps.add(step);
          button.classList.add("is-active");
        }
      });
      if (track.id === 4) {
        steps.addEventListener("contextmenu", (event) => {
          event.preventDefault();
        });
      }
      bindSampleDrop({
        zone: drop,
        input: drop.querySelector("input"),
        onFile: async (file) => {
          track.buffer = await audio.decodeFile(file);
          track.fileName = file.name;
          drop.title = file.name;
          drop.querySelector("span").textContent = "";
          row.classList.add("has-sample");
          selectTrack(track.id);
        },
      });
      drop.addEventListener("click", (event) => {
        if (!event.altKey) return;
        event.preventDefault();
        track.buffer = null;
        track.fileName = "drop sample";
        drop.title = "Drop sample";
        drop.querySelector("span").innerHTML = "drop<br>sample";
        row.classList.remove("has-sample");
        updateInspector();
      });
    });
  }

  function applyGeneratedFill({ renderAfter = true } = {}) {
    state.autoFillPatterns.clear();
    state.tracks.forEach((track) => {
      clearGeneratedFills(track);
      const fill = generatedFill(track.id, densityInput?.value, fillStartForTrack(track));
      const activeSteps = new Set();
      const stepParams = emptyStepParams();
      fill.activeSteps.forEach((step) => {
        if (step < track.stepLength) {
          activeSteps.add(step);
          stepParams[step] = { ...fill.stepParams[step] };
        }
      });
      state.autoFillPatterns.set(track.id, { activeSteps, stepParams });
    });
    if (renderAfter) {
      paintPlayhead();
    }
    onTransitionState?.(true);
  }

  function clearGeneratedFills(track) {
    track.fillSteps.forEach((step) => {
      const backup = track.fillStepBackups.get(step);
      if (backup?.wasActive) {
        track.activeSteps.add(step);
      } else {
        track.activeSteps.delete(step);
      }
      if (backup?.params) {
        track.stepParams[step] = { ...backup.params };
      }
    });
    track.fillSteps.clear();
    track.fillStepBackups.clear();
  }

  function clearAllGeneratedFills() {
    state.autoFillPatterns.clear();
    state.tracks.forEach((track) => clearGeneratedFills(track));
    render();
    paintPlayhead();
    onTransitionState?.(false);
  }

  function triggerTransition() {
    applyGeneratedFill({ renderAfter: true });
    if (!state.playing) {
      paintPlayhead();
    }
  }

  function activeFillForTrack(track) {
    return state.autoFillPatterns.get(track.id) || null;
  }

  function stepIsActive(track, step) {
    return track.activeSteps.has(step) || Boolean(activeFillForTrack(track)?.activeSteps.has(step));
  }

  function paramsForStep(track, step) {
    const fill = activeFillForTrack(track);
    if (fill?.activeSteps.has(step)) {
      return { ...track.stepParams[step], ...fill.stepParams[step] };
    }
    return track.stepParams[step];
  }

  function paintPlayhead(stepIndex = state.step) {
    document.querySelectorAll(".step.is-current").forEach((step) => step.classList.remove("is-current"));
    document.querySelectorAll(".triplet-step.is-current").forEach((step) => step.classList.remove("is-current"));
    state.tracks.forEach((track) => {
      const localStep = trackStep(stepIndex, track);
      document.querySelectorAll(`.track-row[data-track="${track.id}"] .step[data-step="${localStep}"]`).forEach((step) => {
        step.classList.add("is-current");
      });
      if (stepIndex % NORMAL_STEPS_PER_BEAT === 0) {
        const localTripletStart = tripletStep(stepIndex, track);
        for (let offset = 0; offset < TRIPLETS_PER_BEAT; offset += 1) {
          document.querySelectorAll(`.track-row[data-track="${track.id}"] .triplet-step[data-triplet-step="${localTripletStart + offset}"]`).forEach((step) => {
            step.classList.add("is-current");
          });
        }
      }
    });
  }

  function scheduleStep(stepIndex, loopCount, scheduledTime) {
    const hasSolo = state.tracks.some((track) => track.solo);
    const currentStepMs = stepMs(Number(bpmInput.value || 120));
    const scheduleLead = Math.max(0, scheduledTime - audio.context.currentTime);
    const swingDelay = swingDelaySeconds(stepIndex, currentStepMs / 1000, swingSelect?.value);
    if (stepIndex === 0) {
      state.autoFillPatterns.clear();
      onTransitionState?.(false);
    }
    if (stepIndex === 48) {
      const autoFillEvery = autoFillSelect?.value === "off" ? 0 : Number(autoFillSelect?.value || 0);
      if (autoFillEvery && (loopCount + 1) % autoFillEvery === 0) {
        applyGeneratedFill({ renderAfter: false });
      }
    }
    if (shouldPlay()) {
      const openHat = state.tracks.find((track) => track.id === 5);
      const closedHat = state.tracks.find((track) => track.id === 4);
      const chokeOpenHat = (delay = 0) => {
        const stopAt = audio.context.currentTime + Math.max(0, Number(delay || 0));
        state.openHatVoices.forEach((voice) => voice.stop?.(stopAt, 0.01));
        state.openHatVoices = [];
      };
      state.tracks.forEach((track) => {
        if (hasSolo && !track.solo) return;
        if (!hasSolo && track.muted) return;
        const localStep = trackStep(stepIndex, track);
        const openHatCanPlay = openHat && (!hasSolo || openHat.solo) && !openHat.muted;
        const openHatActive = openHatCanPlay && stepIsActive(openHat, trackStep(stepIndex, openHat));
        const closedHatCanPlay = closedHat && (!hasSolo || closedHat.solo) && !closedHat.muted;
        if (track.id === 4 && openHatActive) return;
        if (stepIsActive(track, localStep) && track.id === 4) {
          chokeOpenHat(scheduleLead + swingDelay);
          const params = paramsForStep(track, localStep);
          const ratchet = normalizeRatchet(params.ratchet);
          const mode = normalizeRatchetMode(params.ratchetMode);
          const velocity = normalizeVelocity(params.velocity);
          for (let hit = 0; hit < ratchet; hit += 1) {
            const hatDrift = 2 ** (((Math.random() * 0.36) - 0.18) / 12);
            triggerDrum(track.buffer, (track.level * velocity) / Math.sqrt(ratchet), {
              ...envelopeOptions(track),
              delay: scheduleLead + swingDelay + ratchetDelaySeconds(hit, ratchet, currentStepMs / 1000, mode),
              playbackRate: pitchRate(normalizePitch(params.pitch) + ratchetPitchOffset(hit, ratchet, mode)) * hatDrift,
            });
          }
        } else if (stepIsActive(track, localStep) && track.id === 5) {
          const params = paramsForStep(track, localStep);
          const velocity = normalizeVelocity(params.velocity);
          const voice = triggerDrum(track.buffer, track.level * velocity, {
            ...envelopeOptions(track),
            delay: scheduleLead + swingDelay,
            timeHumanize: true,
            onended: () => {
              state.openHatVoices = state.openHatVoices.filter((item) => item !== voice);
            },
          });
          if (voice) state.openHatVoices.push(voice);
        } else if (stepIsActive(track, localStep) && track.id === 2) {
          const params = paramsForStep(track, localStep);
          const roll = normalizeSnareRoll(params.snareRoll);
          const velocity = normalizeVelocity(params.velocity);
          if (roll > 1) {
            for (let hit = 0; hit < roll; hit += 1) {
              const rollHumanize = snareRollHumanize(hit, roll, currentStepMs / 1000, velocity);
              triggerDrum(track.buffer, track.level * snareRollVelocity(hit, roll, velocity) * rollHumanize.levelTrim, {
                ...envelopeOptions(track),
                delay: scheduleLead + swingDelay + snareRollDelaySeconds(hit, roll, currentStepMs / 1000),
                playbackRate: pitchRate(params.pitch) * rollHumanize.playbackRate,
                sampleOffset: rollHumanize.sampleOffset,
                attack: rollHumanize.attack,
                duration: rollHumanize.duration,
                release: rollHumanize.release,
                filterFrequency: rollHumanize.filterFrequency,
                filterQ: rollHumanize.filterQ,
                timeHumanize: false,
              });
            }
          } else if (normalizeFlam(params.flam)) {
            triggerDrum(track.buffer, track.level * 0.62 * velocity, {
              ...envelopeOptions(track),
              delay: scheduleLead + swingDelay,
              playbackRate: 2 ** ((normalizePitch(params.pitch) - 0.7) / 12),
              timeHumanize: false,
            });
            triggerDrum(track.buffer, track.level * velocity, {
              ...envelopeOptions(track),
              delay: scheduleLead + swingDelay + flamDelaySeconds(currentStepMs / 1000),
              playbackRate: 2 ** ((normalizePitch(params.pitch) + 0.35) / 12),
              timeHumanize: false,
            });
          } else {
            const previousStep = (localStep - 1 + track.stepLength) % track.stepLength;
            const previousTwoStep = (localStep - 2 + track.stepLength) % track.stepLength;
            const nextStep = (localStep + 1) % track.stepLength;
            const nextTwoStep = (localStep + 2) % track.stepLength;
            const fastRepeat = stepIsActive(track, previousStep) || stepIsActive(track, previousTwoStep);
            const repeatContinues = stepIsActive(track, nextStep) || stepIsActive(track, nextTwoStep);
            const repeatHumanize = fastRepeat ? snareFastRepeatHumanize(currentStepMs / 1000, velocity, repeatContinues, state.snareRepeatFx) : null;
            triggerDrum(track.buffer, track.level * velocity * (repeatHumanize?.levelTrim || 1), {
              ...envelopeOptions(track),
              delay: scheduleLead + swingDelay,
              playbackRate: pitchRate(params.pitch) * (repeatHumanize?.playbackRate || 1),
              sampleOffset: repeatHumanize?.sampleOffset || 0,
              attack: repeatHumanize?.attack || 0,
              duration: repeatHumanize?.duration || 0,
              release: repeatHumanize?.release || 0.008,
              filterFrequency: repeatHumanize?.filterFrequency || 0,
              filterQ: repeatHumanize?.filterQ || 0.55,
              timeHumanize: false,
            });
          }
        } else if (stepIsActive(track, localStep)) {
          const params = paramsForStep(track, localStep);
          const velocity = track.id === 1 || track.id === 3 ? normalizeVelocity(params.velocity) : 1;
          triggerDrum(track.buffer, track.level * velocity, {
            ...envelopeOptions(track),
            delay: scheduleLead + swingDelay,
            timeHumanize: track.id > 3,
          });
        }
        if (stepIndex % NORMAL_STEPS_PER_BEAT === 0) {
          const beatSeconds = (currentStepMs / 1000) * NORMAL_STEPS_PER_BEAT;
          const params = track.stepParams[localStep] || { pitch: 0 };
          for (let offset = 0; offset < TRIPLETS_PER_BEAT; offset += 1) {
            const localTriplet = tripletStep(stepIndex, track, offset);
            if (!track.tripletSteps.has(localTriplet)) continue;
            const tripletDelay = scheduleLead + (beatSeconds / TRIPLETS_PER_BEAT) * offset;
            if (track.id === 4 && openHatCanPlay) {
              const openTriplet = tripletStep(stepIndex, openHat, offset);
              if (openHat.tripletSteps.has(openTriplet)) continue;
            }
            if (track.id === 4) chokeOpenHat(tripletDelay);
            if (track.id === 5) {
              const voice = triggerDrum(track.buffer, track.level * 0.92 * normalizeVelocity(params.velocity), {
                ...envelopeOptions(track),
                delay: tripletDelay,
                playbackRate: 1,
                onended: () => {
                  state.openHatVoices = state.openHatVoices.filter((item) => item !== voice);
                },
              });
              if (voice) state.openHatVoices.push(voice);
            } else {
              triggerDrum(track.buffer, track.level * 0.92 * (track.id === 4 ? normalizeVelocity(params.velocity) : 1), {
                ...envelopeOptions(track),
                delay: tripletDelay,
                playbackRate: track.id === 4 ? pitchRate(params.pitch) : 1,
              });
            }
          }
        }
      });
    }
    onStep?.(stepIndex, {
      absoluteStep: loopCount * STEP_COUNT + stepIndex,
      delay: scheduleLead + swingDelay,
      scheduledTime,
      stepSeconds: currentStepMs / 1000,
    });
    const paintTimer = window.setTimeout(() => paintPlayhead(stepIndex), Math.max(0, scheduleLead * 1000));
    state.uiTimers.push(paintTimer);
  }

  function advanceStep(stepSeconds) {
    state.nextStepTime += stepSeconds;
    state.step = (state.step + 1) % STEP_COUNT;
    if (state.step === 0) state.loopCount += 1;
  }

  function schedulerTick() {
    if (!state.playing) return;
    while (state.nextStepTime < audio.context.currentTime + SCHEDULER_AHEAD_SECONDS) {
      const currentStepMs = stepMs(Number(bpmInput.value || 120));
      scheduleStep(state.step, state.loopCount, state.nextStepTime);
      advanceStep(currentStepMs / 1000);
    }
  }

  function play() {
    if (state.playing) return;
    audio.resume();
    state.playing = true;
    state.nextStepTime = audio.context.currentTime + 0.035;
    playButton.textContent = "Stop";
    playButton.classList.add("is-playing");
    playButton.setAttribute("aria-pressed", "true");
    onPlay?.();
    schedulerTick();
    state.timer = window.setInterval(schedulerTick, SCHEDULER_LOOKAHEAD_MS);
  }

  function triggerDrum(buffer, level, options = {}) {
    const onended = options.onended;
    const { meterTrack, lfoTrack, ...audioOptions } = options;
    const modulated = lfoTrack ? applyTrackLfo(lfoTrack, level, audioOptions) : { level, options: audioOptions };
    let voice = null;
    voice = audio.trigger(buffer, modulated.level, {
      ...modulated.options,
      onended: () => {
        state.activeVoices = state.activeVoices.filter((item) => item !== voice);
        onended?.();
      },
    });
    if (voice) {
      state.activeVoices.push(voice);
      pushTrackMeter(meterTrack, modulated.level);
    }
    return voice;
  }

  function pushTrackMeter(track, level) {
    if (!track) return;
    const normalized = Math.max(0, Math.min(1, Number(level || 0)));
    track.meterLevel = Math.max(Number(track.meterLevel || 0), normalized);
    if (selectedTrack()?.id === track.id) updateInspectorMeter(track.meterLevel * 100);
    startMeterDecay();
  }

  function startMeterDecay() {
    if (state.meterAnimation) return;
    let previousTime = performance.now();
    const tick = (time) => {
      const deltaSeconds = Math.max(0.001, (time - previousTime) / 1000);
      previousTime = time;
      let hasSignal = false;
      state.tracks.forEach((track) => {
        const current = Number(track.meterLevel || 0);
        const next = Math.max(0, current - deltaSeconds * 1.8);
        track.meterLevel = next;
        if (next > 0.002) hasSignal = true;
      });
      const selected = selectedTrack();
      if (selected) updateInspectorMeter((selected.meterLevel || 0) * 100);
      if (hasSignal) {
        state.meterAnimation = window.requestAnimationFrame(tick);
      } else {
        state.meterAnimation = null;
      }
    };
    state.meterAnimation = window.requestAnimationFrame(tick);
  }

  function clearTrackMeters() {
    state.tracks.forEach((track) => {
      track.meterLevel = 0;
    });
    updateInspectorMeter(0);
  }

  function updatePerformanceButtons() {
    muteButton?.classList.toggle("is-active", Boolean(performanceState.muted));
    soloButton?.classList.toggle("is-active", Boolean(performanceState.solo));
    muteButton?.classList.toggle("is-muted", Boolean(performanceState.muted));
    soloButton?.classList.toggle("is-solo", Boolean(performanceState.solo));
    muteButton?.setAttribute("aria-pressed", String(Boolean(performanceState.muted)));
    soloButton?.setAttribute("aria-pressed", String(Boolean(performanceState.solo)));
    trackList?.classList.toggle("is-muted", Boolean(performanceState.muted));
    trackList?.classList.toggle("is-solo", Boolean(performanceState.solo));
  }

  function silence() {
    state.activeVoices.forEach((voice) => voice.stop?.(audio.context.currentTime, 0.008));
    state.activeVoices = [];
    state.openHatVoices.forEach((voice) => voice.stop?.(audio.context.currentTime, 0.006));
    state.openHatVoices = [];
  }

  function stop() {
    state.playing = false;
    window.clearInterval(state.timer);
    state.timer = null;
    state.uiTimers.forEach((timer) => window.clearTimeout(timer));
    state.uiTimers = [];
    state.step = 0;
    state.loopCount = 0;
    state.autoFillPatterns.clear();
    onTransitionState?.(false);
    silence();
    clearTrackMeters();
    playButton.textContent = "Play";
    playButton.classList.remove("is-playing");
    playButton.setAttribute("aria-pressed", "false");
    onStop?.();
    document.querySelectorAll(".step.is-current").forEach((step) => step.classList.remove("is-current"));
    document.querySelectorAll(".triplet-step.is-current").forEach((step) => step.classList.remove("is-current"));
  }

  function togglePlayback() {
    if (state.playing) {
      stop();
      return;
    }
    play();
  }

  function canvasPoint(event, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }

  function nearestEnvelopeHandle(point, geometry) {
    const handles = [
      ["start", geometry.startPoint],
      ["attack", geometry.attackPoint],
      ["hold", geometry.holdPoint],
      ["decay", geometry.decayPoint],
    ];
    let best = null;
    handles.forEach(([name, handle]) => {
      const distance = Math.hypot(point.x - handle.x, point.y - handle.y);
      if (!best || distance < best.distance) best = { name, distance };
    });
    return best?.distance <= 24 ? best.name : null;
  }

  function setEnvelopeFromPoint(track, handle, point, canvas) {
    const base = defaultEnvelope(track.id);
    const envelope = { ...base, ...(track.envelope || {}) };
    const geometry = envelopeGeometry(track, canvas.width, canvas.height);
    if (handle === "start") {
      envelope.start = Math.max(0, Math.min(99.8, ((point.x - geometry.left) / Math.max(1, geometry.usableWidth)) * 100));
    }
    if (handle === "attack") {
      const startSeconds = Math.max(0, Math.min(99.8, Number(envelope.start || 0))) / 100 * geometry.duration;
      const seconds = Math.max(0, ((point.x - geometry.left) / Math.max(1, geometry.usableWidth)) * geometry.duration - startSeconds);
      envelope.attack = Math.max(0, Math.min(100, (seconds / AHD_ATTACK_MAX) * 100));
    }
    if (handle === "hold") {
      const startSeconds = Math.max(0, Math.min(99.8, Number(envelope.start || 0))) / 100 * geometry.duration;
      const attackSeconds = Math.max(0, Math.min(100, Number(envelope.attack || 0))) / 100 * AHD_ATTACK_MAX;
      const seconds = Math.max(0, ((point.x - geometry.left) / Math.max(1, geometry.usableWidth)) * geometry.duration - startSeconds - attackSeconds);
      envelope.hold = Math.max(0, Math.min(100, (seconds / AHD_HOLD_MAX) * 100));
    }
    if (handle === "decay") {
      const startSeconds = Math.max(0, Math.min(99.8, Number(envelope.start || 0))) / 100 * geometry.duration;
      const attackSeconds = Math.max(0, Math.min(100, Number(envelope.attack || 0))) / 100 * AHD_ATTACK_MAX;
      const holdSeconds = Math.max(0, Math.min(100, Number(envelope.hold || 0))) / 100 * AHD_HOLD_MAX;
      const seconds = Math.max(0.004, ((point.x - geometry.left) / Math.max(1, geometry.usableWidth)) * geometry.duration - startSeconds - attackSeconds - holdSeconds);
      envelope.decay = Math.max(0, Math.min(100, ((seconds - 0.004) / AHD_DECAY_MAX) * 100));
    }
    track.envelope = envelope;
    updateInspector();
  }

  function init() {
    if (!transportBound) {
      playButton?.addEventListener("click", togglePlayback);
      stopButton?.addEventListener("click", stop);
      inspectorPlayButton?.addEventListener("click", () => {
        const track = selectedTrack();
        if (!track) return;
        triggerDrum(track.buffer, track.level, envelopeOptions(track));
      });
      transportBound = true;
    }
    render();
    renderGlobalSnapshots();
    updatePerformanceButtons();
    try {
      updateInspector();
    } catch (error) {
      console.error("Drum inspector update failed.", error);
    }
    drawQuantizeSelect?.addEventListener("change", () => {
      state.drawQuantize = drawQuantizeSelect.value || "sixteenth";
      state.tracks.forEach((track) => {
        track.quantize = state.drawQuantize;
      });
    });
    inspectorWaveform?.addEventListener("pointerdown", (event) => {
      const track = selectedTrack();
      if (!track) return;
      const point = canvasPoint(event, inspectorWaveform);
      const handle = nearestEnvelopeHandle(point, envelopeGeometry(track, inspectorWaveform.width, inspectorWaveform.height));
      if (!handle) return;
      event.preventDefault();
      inspectorWaveform.setPointerCapture?.(event.pointerId);
      setEnvelopeFromPoint(track, handle, point, inspectorWaveform);
      const move = (moveEvent) => {
        if (moveEvent.pointerId !== event.pointerId) return;
        setEnvelopeFromPoint(track, handle, canvasPoint(moveEvent, inspectorWaveform), inspectorWaveform);
      };
      const up = (upEvent) => {
        if (upEvent.pointerId !== event.pointerId) return;
        inspectorWaveform.removeEventListener("pointermove", move);
        inspectorWaveform.removeEventListener("pointerup", up);
        inspectorWaveform.removeEventListener("pointercancel", up);
      };
      inspectorWaveform.addEventListener("pointermove", move);
      inspectorWaveform.addEventListener("pointerup", up);
      inspectorWaveform.addEventListener("pointercancel", up);
    });
    inspectorBalanceInput?.addEventListener("input", () => {
      const track = selectedTrack();
      if (!track) return;
      track.balance = Math.max(-100, Math.min(100, Number(inspectorBalanceInput.value || 0)));
      setBalanceKnobAngle(track.balance);
      updateInspector();
    });
    inspectorBalanceInput?.addEventListener("pointerdown", (event) => {
      const track = selectedTrack();
      if (!track) return;
      event.preventDefault();
      const startY = event.clientY;
      const startValue = Number(track.balance || 0);
      inspectorBalanceInput.setPointerCapture?.(event.pointerId);
      const move = (moveEvent) => {
        if (moveEvent.pointerId !== event.pointerId) return;
        const next = Math.max(-100, Math.min(100, startValue + (startY - moveEvent.clientY) * 1.4));
        track.balance = next;
        inspectorBalanceInput.value = String(Math.round(next));
        setBalanceKnobAngle(next);
        updateInspector();
      };
      const up = (upEvent) => {
        if (upEvent.pointerId !== event.pointerId) return;
        inspectorBalanceInput.removeEventListener("pointermove", move);
        inspectorBalanceInput.removeEventListener("pointerup", up);
        inspectorBalanceInput.removeEventListener("pointercancel", up);
      };
      inspectorBalanceInput.addEventListener("pointermove", move);
      inspectorBalanceInput.addEventListener("pointerup", up);
      inspectorBalanceInput.addEventListener("pointercancel", up);
    });
    inspectorBalanceInput?.addEventListener("dblclick", (event) => {
      const track = selectedTrack();
      if (!track) return;
      event.preventDefault();
      track.balance = 0;
      inspectorBalanceInput.value = "0";
      setBalanceKnobAngle(0);
      updateInspector();
    });
    inspectorLevelInput?.addEventListener("input", () => {
      updateSelectedTrackLevel(inspectorLevelInput.value);
    });
    [
      ["tone", inspectorInsertToneInput],
      ["drive", inspectorInsertDriveInput],
      ["punch", inspectorInsertPunchInput],
    ].forEach(([key, control]) => {
      control?.addEventListener("input", () => {
        const track = selectedTrack();
        if (!track) return;
        track.inserts = {
          ...defaultTrackInserts(),
          ...(track.inserts || {}),
          [key]: Math.max(0, Math.min(100, Number(control.value || 0))),
        };
      });
    });
    inspectorLfoAmountInput?.addEventListener("input", () => {
      const track = selectedTrack();
      if (!track) return;
      track.lfo = { ...defaultTrackLfo(), ...(track.lfo || {}), amount: Math.max(0, Math.min(100, Number(inspectorLfoAmountInput.value || 0))) };
      inspectorLfoAmountInput.style.setProperty("--knob-level", `${Math.round(Number(inspectorLfoAmountInput.value || 0) * 0.75)}%`);
      inspectorLfoAmountInput.style.setProperty("--knob-frame-y", `${Math.round(Number(inspectorLfoAmountInput.value || 0)) * -34}px`);
    });
    inspectorLfoTargetSelect?.addEventListener("change", () => {
      const track = selectedTrack();
      if (!track) return;
      track.lfo = { ...defaultTrackLfo(), ...(track.lfo || {}), target: inspectorLfoTargetSelect.value || "off" };
      updateInspector();
    });
    inspectorLfoRateSelect?.addEventListener("change", () => {
      const track = selectedTrack();
      if (!track) return;
      track.lfo = { ...defaultTrackLfo(), ...(track.lfo || {}), rate: inspectorLfoRateSelect.value || "quarter" };
      updateInspector();
    });
    [
      ["log", inspectorDecayLogButton],
      ["lin", inspectorDecayLinButton],
      ["exp", inspectorDecayExpButton],
    ].forEach(([curve, button]) => {
      button?.addEventListener("click", () => {
        const track = selectedTrack();
        if (!track) return;
        track.envelope = { ...defaultEnvelope(track.id), ...(track.envelope || {}), decayCurve: curve };
        updateInspector();
      });
    });
    [
      ["start", inspectorStartInput],
      ["attack", inspectorAttackInput],
      ["hold", inspectorHoldInput],
      ["decay", inspectorDecayInput],
    ].forEach(([key, control]) => {
      control?.addEventListener("input", () => {
        const track = selectedTrack();
        if (!track) return;
        track.envelope = { ...defaultEnvelope(track.id), ...(track.envelope || {}), [key]: Math.max(0, Math.min(100, Number(control.value || 0))) };
        updateInspector();
      });
    });
    muteButton?.addEventListener("click", () => {
      performanceState.muted = !performanceState.muted;
      if (performanceState.muted) silence();
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    soloButton?.addEventListener("click", () => {
      performanceState.solo = !performanceState.solo;
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    autoFillSelect?.addEventListener("change", () => {
      if (autoFillSelect.value === "off") clearAllGeneratedFills();
    });
    window.addEventListener("keydown", (event) => {
      if (isEditableTarget(event.target)) return;
      if (event.key?.toLowerCase() !== "e") return;
      state.eraseStepsHeld = true;
    });
    window.addEventListener("keyup", (event) => {
      if (event.key?.toLowerCase() !== "e") return;
      state.eraseStepsHeld = false;
      paintState = null;
    });
    window.addEventListener("blur", () => {
      state.eraseStepsHeld = false;
      paintState = null;
    });
    stepPageButtons?.forEach((button) => {
      button.addEventListener("click", () => {
        state.visiblePage = Number(button.dataset.page || 0);
        render();
        paintPlayhead();
      });
    });
    window.addEventListener("pointerup", () => {
      paintState = null;
      pitchDrag = null;
      ratchetDrag = null;
      snareRollDrag = null;
    });
  }

  async function getKit() {
    return {
      bpm: Number(bpmInput.value || 120),
      swing: Number(swingSelect?.value || 50),
      density: Number(densityInput?.value || 60),
      autoFill: autoFillSelect?.value || "off",
      tracks: await Promise.all(state.tracks.map(async (track) => ({
        id: track.id,
        name: track.name,
        pad: track.pad,
        fileName: track.fileName,
        level: track.level,
        color: normalizeTrackColor(track.color),
        balance: track.balance,
        muted: track.muted,
        solo: track.solo,
        quantize: track.quantize,
        envelope: { ...defaultEnvelope(track.id), ...(track.envelope || {}) },
        stepLength: track.stepLength,
        activeSteps: [...track.activeSteps],
        tripletSteps: [...track.tripletSteps],
        fillSteps: [...track.fillSteps],
        patternSnapshots: track.patternSnapshots,
        stepParams: track.stepParams.map((params) => ({ ...params })),
        buffer: await audio.serializeBuffer(track.buffer),
        bufferInfo: audio.bufferInfo(track.buffer),
      }))),
    };
  }

  function getPatternExport() {
    return {
      bpm: Number(bpmInput.value || 120),
      swing: Number(swingSelect?.value || 50),
      density: Number(densityInput?.value || 60),
      autoFill: autoFillSelect?.value || "off",
      stepCount: STEP_COUNT,
      stepsPerBeat: NORMAL_STEPS_PER_BEAT,
      visibleStepPage: state.visiblePage,
      tracks: state.tracks.map((track) => ({
        id: track.id,
        name: track.name,
        pad: track.pad,
        fileName: track.fileName === "drop sample" ? "" : track.fileName,
        level: track.level,
        color: normalizeTrackColor(track.color),
        balance: track.balance,
        muted: track.muted,
        solo: track.solo,
        quantize: track.quantize,
        stepLength: track.stepLength,
        events: [...track.activeSteps]
          .filter((step) => step < track.stepLength)
          .sort((a, b) => a - b)
          .map((step) => ({
            step,
            beat: step / NORMAL_STEPS_PER_BEAT,
            velocity: normalizeVelocity(track.stepParams[step]?.velocity),
            pitch: normalizePitch(track.stepParams[step]?.pitch),
            ratchet: normalizeRatchet(track.stepParams[step]?.ratchet),
            ratchetMode: normalizeRatchetMode(track.stepParams[step]?.ratchetMode),
            flam: normalizeFlam(track.stepParams[step]?.flam),
            snareRoll: normalizeSnareRoll(track.stepParams[step]?.snareRoll),
          })),
        tripletEvents: [...track.tripletSteps]
          .filter((step) => step < trackTripletLength(track))
          .sort((a, b) => a - b)
          .map((step) => ({
            step,
            beat: Math.floor(step / TRIPLETS_PER_BEAT) + (step % TRIPLETS_PER_BEAT) / TRIPLETS_PER_BEAT,
          })),
      })),
    };
  }

  async function loadKit(kit) {
    if (!kit?.tracks?.length) return;
    if (kit.bpm) bpmInput.value = kit.bpm;
    if (kit.swing && swingSelect) swingSelect.value = String(kit.swing);
    if (Number.isFinite(kit.density) && densityInput) densityInput.value = String(kit.density);
    if (kit.autoFill && autoFillSelect) autoFillSelect.value = String(kit.autoFill);
    await Promise.all(kit.tracks.map(async (savedTrack) => {
      const track = state.tracks.find((item) => item.id === savedTrack.id);
      if (!track) return;
      track.buffer = await audio.deserializeBuffer(savedTrack.buffer);
      track.fileName = savedTrack.fileName || "drop sample";
      track.level = Number.isFinite(savedTrack.level) ? savedTrack.level : track.level;
      track.color = normalizeTrackColor(savedTrack.color, track.color);
      track.balance = Number.isFinite(savedTrack.balance) ? savedTrack.balance : 0;
      track.muted = Boolean(savedTrack.muted);
      track.solo = Boolean(savedTrack.solo);
      track.quantize = savedTrack.quantize || "sixteenth";
      track.envelope = { ...defaultEnvelope(track.id), ...(savedTrack.envelope || {}) };
      track.stepLength = Number(savedTrack.stepLength || STEP_COUNT);
      track.activeSteps = new Set(savedTrack.activeSteps || []);
      track.tripletSteps = new Set(savedTrack.tripletSteps || []);
      track.fillSteps = new Set(savedTrack.fillSteps || []);
      track.patternSnapshots = Array.from({ length: 8 }, (_, index) => savedTrack.patternSnapshots?.[index] || null);
      track.stepParams = Array.from({ length: STEP_COUNT }, (_, index) => ({
        ratchet: normalizeRatchet(savedTrack.stepParams?.[index]?.ratchet),
        ratchetMode: normalizeRatchetMode(savedTrack.stepParams?.[index]?.ratchetMode),
        pitch: normalizePitch(savedTrack.stepParams?.[index]?.pitch),
        flam: normalizeFlam(savedTrack.stepParams?.[index]?.flam),
        velocity: normalizeVelocity(savedTrack.stepParams?.[index]?.velocity),
        snareRoll: normalizeSnareRoll(savedTrack.stepParams?.[index]?.snareRoll),
      }));
    }));
    writeStoredTrackSnapshots(state.tracks);
    render();
    paintPlayhead();
    updateInspector();
  }

  function resetMute() {
    performanceState.muted = false;
    state.tracks.forEach((track) => {
      track.muted = false;
    });
    updatePerformanceButtons();
    render();
    paintPlayhead();
  }

  function resetSolo() {
    performanceState.solo = false;
    state.tracks.forEach((track) => {
      track.solo = false;
    });
    updatePerformanceButtons();
    render();
    paintPlayhead();
  }

  return { getKit, getPatternExport, init, loadKit, play, resetMute, resetSolo, silence, stop, triggerTransition };
}
