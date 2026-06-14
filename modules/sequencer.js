import { bindSampleDrop } from "./dragdrop.js";
import { STEP_COUNT, TRACKS } from "./tracks.js";

const VISIBLE_STEPS = 16;
const STEP_LENGTH_OPTIONS = [8, 12, 16, 24, 32, 48, 64];
const TRACK_SNAPSHOT_STORAGE_KEY = "marquis-mpc-track-snapshots";
const GLOBAL_DRUM_SNAPSHOT_STORAGE_KEY = "marquis-mpc-global-drum-snapshots";
const TRIPLETS_PER_BEAT = 3;
const NORMAL_STEPS_PER_BEAT = 4;
const SCHEDULER_LOOKAHEAD_MS = 25;
const SCHEDULER_AHEAD_SECONDS = 0.12;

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

function stepMs(bpm) {
  return 60000 / Math.max(40, Math.min(220, bpm)) / 4;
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

function generatedSequence(trackId, density = 60) {
  const activeSteps = new Set();
  const stepParams = emptyStepParams();
  const bars = [0, 16, 32, 48];
  const amount = densityAmount(density);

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

  return { activeSteps, stepParams };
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
  globalSnapshotRoot,
  stepPageButtons,
  rulerSteps,
  audioEngine,
  performanceState = { muted: false, solo: false },
  shouldPlay = () => true,
  onStep,
  onPlay,
  onStop,
}) {
  const audio = audioEngine;
  const muteButton = document.querySelector(".drums-mute");
  const soloButton = document.querySelector(".drums-solo");
  const storedTrackSnapshots = readStoredTrackSnapshots();
  const state = {
    tracks: TRACKS.map((track) => ({
      ...track,
      buffer: null,
      fileName: "drop sample",
      level: track.level,
      muted: false,
      solo: false,
      quantize: "sixteenth",
      stepLength: defaultStepLength(track.id),
      stepParams: emptyStepParams(),
      activeSteps: defaultPattern(track.id),
      tripletSteps: new Set(),
      fillSteps: new Set(),
      fillStepBackups: new Map(),
      patternSnapshots: normalizeSnapshotSlots(storedTrackSnapshots[track.id]),
    })),
    step: 0,
    loopCount: 0,
    snareRepeatFx: 0.5,
    visiblePage: 0,
    globalSnapshots: readStoredGlobalDrumSnapshots(),
    timer: null,
    nextStepTime: 0,
    activeVoices: [],
    openHatVoices: [],
    uiTimers: [],
    playing: false,
  };
  let paintState = null;
  let pitchDrag = null;
  let ratchetDrag = null;
  let snareRollDrag = null;
  let velocityDrag = null;

  function visibleStart() {
    return state.visiblePage * VISIBLE_STEPS;
  }

  function updateRuler() {
    if (!rulerSteps) return;
    const start = visibleStart();
    rulerSteps.innerHTML = "";
    for (let offset = 0; offset < VISIBLE_STEPS; offset += 4) {
      const label = String(start + offset + 1).padStart(2, "0");
      const item = document.createElement("span");
      item.textContent = label;
      rulerSteps.appendChild(item);
    }
    stepPageButtons?.forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.page) === state.visiblePage);
    });
  }

  function setStepState(track, button, step, active) {
    if (step < 0 || step >= STEP_COUNT) return;
    if (step >= track.stepLength) return;
    if (active) {
      track.activeSteps.add(step);
    } else {
      track.activeSteps.delete(step);
    }
    const visibleButton = document.querySelector(`.track-row[data-track="${track.id}"] .step[data-step="${step}"]`);
    if (visibleButton) visibleButton.classList.toggle("is-active", active);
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

  function createGlobalDrumSnapshot() {
    return {
      savedAt: new Date().toISOString(),
      tracks: state.tracks.map((track) => ({
        id: track.id,
        level: track.level,
        muted: track.muted,
        solo: track.solo,
        quantize: track.quantize,
        stepLength: track.stepLength,
        activeSteps: [...track.activeSteps],
        tripletSteps: [...track.tripletSteps],
        fillSteps: [...track.fillSteps],
        stepParams: track.stepParams.map((params) => ({ ...params })),
      })),
    };
  }

  function applyGlobalDrumSnapshot(snapshot) {
    if (!snapshot?.tracks?.length) return;
    snapshot.tracks.forEach((savedTrack) => {
      const track = state.tracks.find((item) => item.id === savedTrack.id);
      if (!track) return;
      track.level = Number.isFinite(savedTrack.level) ? savedTrack.level : track.level;
      track.muted = Boolean(savedTrack.muted);
      track.solo = Boolean(savedTrack.solo);
      track.quantize = savedTrack.quantize || "sixteenth";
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
    render();
    paintPlayhead();
  }

  function renderGlobalSnapshots() {
    if (!globalSnapshotRoot) return;
    globalSnapshotRoot.innerHTML = "";
    state.globalSnapshots.forEach((snapshot, slotIndex) => {
      const button = document.createElement("button");
      button.className = `global-snapshot-slot${snapshot ? " is-saved" : ""}`;
      button.type = "button";
      button.textContent = String(slotIndex + 1);
      button.title = snapshot
        ? `Load global drum snapshot ${slotIndex + 1}. Shift-click overwrites. Alt-click clears.`
        : `Save global drum snapshot ${slotIndex + 1}`;
      button.addEventListener("click", (event) => {
        if (event.altKey) {
          state.globalSnapshots[slotIndex] = null;
          writeStoredGlobalDrumSnapshots(state.globalSnapshots);
          renderGlobalSnapshots();
          return;
        }
        if (!state.globalSnapshots[slotIndex] || event.shiftKey) {
          state.globalSnapshots[slotIndex] = createGlobalDrumSnapshot();
          writeStoredGlobalDrumSnapshots(state.globalSnapshots);
          renderGlobalSnapshots();
          return;
        }
        applyGlobalDrumSnapshot(state.globalSnapshots[slotIndex]);
      });
      globalSnapshotRoot.appendChild(button);
    });
  }

  function updateSnareFxKnob(knob) {
    if (!knob) return;
    const value = Math.round(state.snareRepeatFx * 100);
    knob.style.setProperty("--knob-angle", `${-135 + state.snareRepeatFx * 270}deg`);
    knob.style.setProperty("--knob-level", `${state.snareRepeatFx * 75}%`);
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
      row.classList.toggle("has-sample", Boolean(track.buffer));
      row.classList.toggle("is-muted", track.muted);
      row.classList.toggle("is-solo", track.solo);

      const head = document.createElement("div");
      head.className = "track-head";
      const kickHint = track.id === 1 ? "<em>Ctrl-drag=velocity</em>" : "";
      const clapHint = track.id === 3 ? "<em>Ctrl-drag=velocity</em>" : "";
      const hatHint = track.id === 4
        ? "<em>Drag=pitch / Ctrl-drag=velocity / Alt-drag=ratchet / Shift+Alt=mode</em>"
        : track.id === 5
          ? "<em>Ctrl-drag=velocity</em>"
          : "";
      const snareHint = track.id === 2 ? "<em>Drag=tune / Ctrl-drag=velocity / Alt-drag=roll / Shift-click=flam</em>" : "";
      head.innerHTML = `
        <span class="track-number">${String(track.id).padStart(2, "0")}</span>
        <button class="track-audition" type="button" aria-label="${track.name} sample spielen">▶</button>
        <div>
          <strong>${track.name}</strong>
          <small>${track.pad}</small>
          ${kickHint}
          ${clapHint}
          ${hatHint}
          ${snareHint}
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
      sampleTools.append(drop, generateButton, clearSequenceButton);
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
      for (let visibleIndex = 0; visibleIndex < VISIBLE_STEPS; visibleIndex += 1) {
        const index = start + visibleIndex;
        const isOutsideLength = index >= track.stepLength;
        const button = document.createElement("button");
        button.className = `step${track.activeSteps.has(index) && !isOutsideLength ? " is-active" : ""}${isOutsideLength ? " is-disabled" : ""}`;
        button.type = "button";
        button.dataset.step = String(index);
        button.disabled = isOutsideLength;
        button.setAttribute("aria-label", `${track.name} step ${index + 1}`);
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
      for (let beatIndex = 0; beatIndex < 4; beatIndex += 1) {
        const group = document.createElement("div");
        group.className = "triplet-group";
        for (let tripletIndex = 0; tripletIndex < TRIPLETS_PER_BEAT; tripletIndex += 1) {
          const index = visibleTripletStart + beatIndex * TRIPLETS_PER_BEAT + tripletIndex;
          const isOutsideLength = index >= tripletLength;
          const button = document.createElement("button");
          button.className = `triplet-step${track.tripletSteps.has(index) && !isOutsideLength ? " is-active" : ""}${isOutsideLength ? " is-disabled" : ""}`;
          button.type = "button";
          button.dataset.tripletStep = String(index);
          button.disabled = isOutsideLength;
          button.setAttribute("aria-label", `${track.name} triplet ${index + 1}`);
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
        snapshotButton.className = `snapshot-slot${track.patternSnapshots[slotIndex] ? " is-saved" : ""}`;
        snapshotButton.type = "button";
        snapshotButton.textContent = String(slotIndex + 1);
        snapshotButton.title = track.patternSnapshots[slotIndex]
          ? `Load ${track.name} snapshot ${slotIndex + 1}. Shift-click overwrites.`
          : `Save ${track.name} snapshot ${slotIndex + 1}`;
        snapshotButton.addEventListener("click", (event) => {
          if (event.altKey) {
            track.patternSnapshots[slotIndex] = null;
            writeStoredTrackSnapshots(state.tracks);
            snapshotButton.classList.remove("is-saved");
            snapshotButton.title = `Save ${track.name} snapshot ${slotIndex + 1}`;
            return;
          }
          if (!track.patternSnapshots[slotIndex] || event.shiftKey) {
            track.patternSnapshots[slotIndex] = createTrackSnapshot(track);
            writeStoredTrackSnapshots(state.tracks);
            snapshotButton.classList.add("is-saved");
            snapshotButton.title = `Load ${track.name} snapshot ${slotIndex + 1}. Shift-click overwrites.`;
            return;
          }
          loadTrackSnapshot(track, track.patternSnapshots[slotIndex]);
          render();
          paintPlayhead();
        });
        snapshotSlots.appendChild(snapshotButton);
      }

      const controls = document.createElement("div");
      controls.className = "row-controls";
      controls.innerHTML = `
        <label>
          <span>Quantize</span>
          <select class="quantize-select">
            <option value="quarter">4tel</option>
            <option value="eighth">8tel</option>
            <option value="sixteenth" selected>16tel</option>
            <option value="triplet">Triplet</option>
          </select>
        </label>
        <label>
          <span>Length</span>
          <select class="length-select">
            ${STEP_LENGTH_OPTIONS.map((length) => `<option value="${length}">${length}</option>`).join("")}
          </select>
        </label>
        <label>
          <span>Level</span>
          <input class="level-slider" type="range" min="0" max="100" value="${Math.round(track.level * 100)}">
        </label>
      `;

      row.append(head, trackSwitches, sampleTools, stepStack, snapshotSlots, controls);
      trackList.appendChild(row);
      row.querySelector(".quantize-select").value = track.quantize;
      row.querySelector(".length-select").value = String(track.stepLength);

      row.querySelector(".track-audition").addEventListener("click", () => audio.trigger(track.buffer, track.level));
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
        const sequence = generatedSequence(track.id, densityInput?.value);
        track.activeSteps = sequence.activeSteps;
        track.tripletSteps = new Set();
        track.stepParams = sequence.stepParams;
        track.fillSteps = new Set();
        track.fillStepBackups = new Map();
        track.stepLength = STEP_COUNT;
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
      row.querySelector(".level-slider").addEventListener("input", (event) => {
        track.level = Number(event.target.value) / 100;
      });
      row.querySelector(".quantize-select").addEventListener("change", (event) => {
        track.quantize = event.target.value;
      });
      row.querySelector(".length-select").addEventListener("change", (event) => {
        track.stepLength = Number(event.target.value);
        render();
        paintPlayhead();
      });
      steps.addEventListener("pointerdown", (event) => {
        const button = event.target.closest(".step");
        if (!button || button.disabled) return;
        event.preventDefault();
        const rawStep = Number(button.dataset.step);
        const step = quantizedStep(rawStep, track.quantize, track.stepLength);
        if (step >= track.stepLength) return;
        if (track.id === 2 && event.shiftKey) {
          const params = track.stepParams[step];
          params.flam = !normalizeFlam(params.flam);
          track.activeSteps.add(step);
          const targetButton = document.querySelector(`.track-row[data-track="${track.id}"] .step[data-step="${step}"]`);
          if (targetButton) {
            targetButton.dataset.flam = String(params.flam);
          }
          setStepState(track, targetButton || button, step, true);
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
          const targetButton = document.querySelector(`.track-row[data-track="${track.id}"] .step[data-step="${step}"]`);
          if (targetButton) {
            targetButton.dataset.pitch = String(next);
            targetButton.dataset.pitchLabel = pitchLabel(next);
          }
          track.activeSteps.add(step);
          setStepState(track, targetButton || button, step, true);
          return;
        }
        const nextActive = !track.activeSteps.has(step);
        paintState = { track, active: nextActive };
        setStepState(track, button, step, nextActive);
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
        const step = quantizedStep(Number(button.dataset.step), track.quantize, track.stepLength);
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
      });
    });
  }

  function applyGeneratedFill({ renderAfter = true } = {}) {
    state.tracks.forEach((track) => {
      clearGeneratedFills(track);
      const fill = generatedFill(track.id, densityInput?.value, fillStartForTrack(track));
      fill.activeSteps.forEach((step) => {
        if (step < track.stepLength) {
          if (!track.fillStepBackups.has(step)) {
            track.fillStepBackups.set(step, {
              wasActive: track.activeSteps.has(step),
              params: { ...track.stepParams[step] },
            });
          }
          track.activeSteps.add(step);
          track.fillSteps.add(step);
          track.stepParams[step] = { ...track.stepParams[step], ...fill.stepParams[step] };
        }
      });
    });
    if (renderAfter) {
      render();
      paintPlayhead();
    }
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
    state.tracks.forEach((track) => clearGeneratedFills(track));
    render();
    paintPlayhead();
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
    if (stepIndex === 48) {
      const autoFillEvery = autoFillSelect?.value === "off" ? 0 : Number(autoFillSelect?.value || 0);
      if (autoFillEvery && (loopCount + 1) % autoFillEvery === 0) {
        applyGeneratedFill();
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
        const openHatActive = openHatCanPlay && openHat.activeSteps.has(trackStep(stepIndex, openHat));
        const closedHatCanPlay = closedHat && (!hasSolo || closedHat.solo) && !closedHat.muted;
        if (track.id === 4 && openHatActive) return;
        if (track.activeSteps.has(localStep) && track.id === 4) {
          chokeOpenHat(scheduleLead + swingDelay);
          const params = track.stepParams[localStep];
          const ratchet = normalizeRatchet(params.ratchet);
          const mode = normalizeRatchetMode(params.ratchetMode);
          const velocity = normalizeVelocity(params.velocity);
          for (let hit = 0; hit < ratchet; hit += 1) {
            const hatDrift = 2 ** (((Math.random() * 0.36) - 0.18) / 12);
            triggerDrum(track.buffer, (track.level * velocity) / Math.sqrt(ratchet), {
              delay: scheduleLead + swingDelay + ratchetDelaySeconds(hit, ratchet, currentStepMs / 1000, mode),
              playbackRate: pitchRate(normalizePitch(params.pitch) + ratchetPitchOffset(hit, ratchet, mode)) * hatDrift,
            });
          }
        } else if (track.activeSteps.has(localStep) && track.id === 5) {
          const params = track.stepParams[localStep];
          const velocity = normalizeVelocity(params.velocity);
          const voice = triggerDrum(track.buffer, track.level * velocity, {
            delay: scheduleLead + swingDelay,
            timeHumanize: true,
            onended: () => {
              state.openHatVoices = state.openHatVoices.filter((item) => item !== voice);
            },
          });
          if (voice) state.openHatVoices.push(voice);
        } else if (track.activeSteps.has(localStep) && track.id === 2) {
          const params = track.stepParams[localStep];
          const roll = normalizeSnareRoll(params.snareRoll);
          const velocity = normalizeVelocity(params.velocity);
          if (roll > 1) {
            for (let hit = 0; hit < roll; hit += 1) {
              const rollHumanize = snareRollHumanize(hit, roll, currentStepMs / 1000, velocity);
              triggerDrum(track.buffer, track.level * snareRollVelocity(hit, roll, velocity) * rollHumanize.levelTrim, {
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
              delay: scheduleLead + swingDelay,
              playbackRate: 2 ** ((normalizePitch(params.pitch) - 0.7) / 12),
              timeHumanize: false,
            });
            triggerDrum(track.buffer, track.level * velocity, {
              delay: scheduleLead + swingDelay + flamDelaySeconds(currentStepMs / 1000),
              playbackRate: 2 ** ((normalizePitch(params.pitch) + 0.35) / 12),
              timeHumanize: false,
            });
          } else {
            const previousStep = (localStep - 1 + track.stepLength) % track.stepLength;
            const previousTwoStep = (localStep - 2 + track.stepLength) % track.stepLength;
            const nextStep = (localStep + 1) % track.stepLength;
            const nextTwoStep = (localStep + 2) % track.stepLength;
            const fastRepeat = track.activeSteps.has(previousStep) || track.activeSteps.has(previousTwoStep);
            const repeatContinues = track.activeSteps.has(nextStep) || track.activeSteps.has(nextTwoStep);
            const repeatHumanize = fastRepeat ? snareFastRepeatHumanize(currentStepMs / 1000, velocity, repeatContinues, state.snareRepeatFx) : null;
            triggerDrum(track.buffer, track.level * velocity * (repeatHumanize?.levelTrim || 1), {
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
        } else if (track.activeSteps.has(localStep)) {
          const params = track.stepParams[localStep];
          const velocity = track.id === 1 || track.id === 3 ? normalizeVelocity(params.velocity) : 1;
          triggerDrum(track.buffer, track.level * velocity, {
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
                delay: tripletDelay,
                playbackRate: 1,
                onended: () => {
                  state.openHatVoices = state.openHatVoices.filter((item) => item !== voice);
                },
              });
              if (voice) state.openHatVoices.push(voice);
            } else {
              triggerDrum(track.buffer, track.level * 0.92 * (track.id === 4 ? normalizeVelocity(params.velocity) : 1), {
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
    playButton.textContent = "Playing";
    onPlay?.();
    schedulerTick();
    state.timer = window.setInterval(schedulerTick, SCHEDULER_LOOKAHEAD_MS);
  }

  function triggerDrum(buffer, level, options = {}) {
    const onended = options.onended;
    let voice = null;
    voice = audio.trigger(buffer, level, {
      ...options,
      onended: () => {
        state.activeVoices = state.activeVoices.filter((item) => item !== voice);
        onended?.();
      },
    });
    if (voice) state.activeVoices.push(voice);
    return voice;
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
    silence();
    playButton.textContent = "Play";
    onStop?.();
    document.querySelectorAll(".step.is-current").forEach((step) => step.classList.remove("is-current"));
    document.querySelectorAll(".triplet-step.is-current").forEach((step) => step.classList.remove("is-current"));
  }

  function init() {
    render();
    renderGlobalSnapshots();
    updatePerformanceButtons();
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
    playButton.addEventListener("click", play);
    stopButton.addEventListener("click", stop);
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
        muted: track.muted,
        solo: track.solo,
        quantize: track.quantize,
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
      track.muted = Boolean(savedTrack.muted);
      track.solo = Boolean(savedTrack.solo);
      track.quantize = savedTrack.quantize || "sixteenth";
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

  return { getKit, init, loadKit, play, resetMute, resetSolo, silence, stop };
}
