const STEP_COUNT = 16;
const MIN_BPM = 40;
const MAX_BPM = 220;
const BASS_SNAPSHOT_STORAGE_KEY = "marquis-mpc-bass-snapshots";
const SCALES = {
  minor: [0, 3, 5, 7, 10, 12],
  major: [0, 2, 4, 7, 9, 12],
  dorian: [0, 2, 3, 7, 9, 12],
  phrygian: [0, 1, 3, 7, 10, 12],
  pentatonic: [0, 3, 5, 7, 10, 12],
};

function stepMs(bpm) {
  return 60000 / Math.max(MIN_BPM, Math.min(MAX_BPM, Number(bpm || 120))) / 4;
}

function midiToFrequency(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

function normalizedInput(input, fallback = 0.5) {
  return Math.max(0, Math.min(1, Number(input?.value ?? fallback * 100) / 100));
}

function expRange(amount, min, max) {
  return min * (max / min) ** Math.max(0, Math.min(1, amount));
}

function makeDriveCurve(amount) {
  const drive = 1 + amount * 26;
  return (sample) => Math.tanh(sample * drive);
}

function oscillatorSample(type, phase) {
  if (type === "square") return phase < 0.5 ? 1 : -1;
  if (type === "triangle") return 1 - 4 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25));
  return 2 * phase - 1;
}

function softLimit(sample) {
  return Math.tanh(sample * 1.25) * 0.88;
}

function choose(options) {
  return options[Math.floor(Math.random() * options.length)];
}

function chance(probability) {
  return Math.random() < probability;
}

function scaleNotes(scaleName) {
  return SCALES[scaleName] || SCALES.minor;
}

function clampDegree(value, scaleName = "minor") {
  const degree = Number(value || 0);
  return Math.max(0, Math.min(scaleNotes(scaleName).length - 1, Number.isFinite(degree) ? Math.round(degree) : 0));
}

function filterCoefficient(cutoffHz, sampleRate) {
  return Math.max(0.001, Math.min(0.98, 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate)));
}

function makeOnePoleLowpass() {
  let state = 0;
  return (input, cutoffHz, sampleRate) => {
    const coefficient = filterCoefficient(cutoffHz, sampleRate);
    state += coefficient * (input - state);
    return state;
  };
}

function makeOnePoleHighpass() {
  const lowpass = makeOnePoleLowpass();
  return (input, cutoffHz, sampleRate) => input - lowpass(input, cutoffHz, sampleRate);
}

function makeModelFilter(model) {
  const lp1 = makeOnePoleLowpass();
  const lp2 = makeOnePoleLowpass();
  const lp3 = makeOnePoleLowpass();
  const lp4 = makeOnePoleLowpass();
  const hp1 = makeOnePoleHighpass();
  const hp2 = makeOnePoleHighpass();
  let feedback = 0;

  return (input, { cutoffHz, hpfHz, resonance, sampleRate }) => {
    if (model === "acid303") {
      const acidResonance = resonance * 0.92;
      const driven = Math.tanh((input - feedback * acidResonance * 0.68) * 1.34);
      const a = lp1(driven, cutoffHz * 1.08, sampleRate);
      const b = lp2(a, cutoffHz * 0.96, sampleRate);
      const c = lp3(b, cutoffHz * 0.9, sampleRate);
      feedback = c;
      return Math.tanh((c + (a - c) * 0.22) * 1.14);
    }

    if (model === "minimoog") {
      const moogResonance = resonance * 0.72;
      const driven = Math.tanh((input - feedback * moogResonance * 1.65) * 1.15);
      const a = lp1(driven, cutoffHz, sampleRate);
      const b = lp2(a, cutoffHz, sampleRate);
      const c = lp3(b, cutoffHz, sampleRate);
      const d = lp4(c, cutoffHz, sampleRate);
      feedback = d;
      return Math.tanh((d + c * 0.08) * 1.08);
    }

    const hp = hp2(hp1(input, hpfHz * 0.62, sampleRate), hpfHz * 0.48, sampleRate);
    const msResonance = resonance * 0.82;
    const driven = Math.tanh((hp - feedback * msResonance * 0.88) * 1.18);
    const a = lp1(driven, cutoffHz * 0.98, sampleRate);
    const b = lp2(a, cutoffHz * 0.78, sampleRate);
    feedback = b;
    return Math.tanh((b + hp * 0.1) * 1.08);
  };
}

function defaultPattern() {
  return Array.from({ length: STEP_COUNT }, (_, index) => ({
    active: [0, 3, 6, 8, 11, 14].includes(index),
    degree: [0, 0, 1, 0, 2, 1][index % 6] || 0,
    tune: 0,
    tie: false,
    accent: index % 8 === 0,
    cutoff: null,
  }));
}

function bassDegreeForStep(index, scaleName) {
  const scale = scaleNotes(scaleName);
  const fifthDegree = Math.min(3, scale.length - 1);
  const octaveDegree = scale.length - 1;
  const thirdDegree = Math.min(scaleName === "major" ? 2 : 1, scale.length - 1);
  const passingDegrees = [1, 2, 4].filter((degree) => degree < scale.length - 1);

  if (index === 0) return 0;
  if (index === 8) return chance(0.62) ? fifthDegree : 0;
  if (index % 4 === 0) return choose([0, fifthDegree, octaveDegree]);
  if ([3, 7, 11, 15].includes(index)) return choose(passingDegrees.length ? passingDegrees : [thirdDegree]);
  if ([6, 10, 14].includes(index)) return choose([0, thirdDegree, fifthDegree]);
  return choose([0, 0, thirdDegree, fifthDegree]);
}

function generatedPattern(scaleName = "minor", mode = "normal") {
  const pattern = Array.from({ length: STEP_COUNT }, () => ({
    active: false,
    degree: 0,
    tune: 0,
    tie: false,
    accent: false,
    cutoff: null,
  }));
  const templates = [
    [0, 3, 6, 8, 11, 14],
    [0, 4, 7, 8, 10, 14, 15],
    [0, 2, 6, 8, 12, 14],
    [0, 3, 4, 7, 8, 11, 14],
    [0, 5, 7, 8, 10, 12, 15],
  ];
  const rootOnly = mode === "root";
  const steps = new Set(choose(templates));

  [0, 8].forEach((step) => steps.add(step));
  [1, 9, 12].forEach((step) => {
    if (chance(rootOnly ? 0.42 : 0.28)) steps.add(step);
  });

  steps.forEach((index) => {
    pattern[index].active = true;
    pattern[index].degree = rootOnly ? 0 : bassDegreeForStep(index, scaleName);
    pattern[index].accent = index % 4 === 0 || chance(0.16);
  });

  [0, 4, 8, 12].forEach((index) => {
    if (!pattern[index].active || !chance(0.34)) return;
    const next = index + 1;
    if (next >= STEP_COUNT) return;
    pattern[index].tie = true;
    pattern[next].active = true;
    pattern[next].degree = pattern[index].degree;
    pattern[next].accent = false;
  });

  [3, 7, 11, 15].forEach((index) => {
    if (!rootOnly && pattern[index].active && chance(0.44)) {
      pattern[index].tune = choose([-1, 0, 0, 1]);
    }
  });

  return pattern;
}

function readStoredBassSnapshots() {
  try {
    const stored = JSON.parse(localStorage.getItem(BASS_SNAPSHOT_STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? normalizeSnapshotSlots(stored) : normalizeSnapshotSlots([]);
  } catch (error) {
    console.warn("Could not read bass snapshots.", error);
    return normalizeSnapshotSlots([]);
  }
}

function normalizeSnapshotSlots(slots) {
  return Array.from({ length: 8 }, (_, index) => slots?.[index] || null);
}

function writeStoredBassSnapshots(slots) {
  try {
    localStorage.setItem(BASS_SNAPSHOT_STORAGE_KEY, JSON.stringify(normalizeSnapshotSlots(slots)));
  } catch (error) {
    console.warn("Could not store bass snapshots.", error);
  }
}

function normalizeTune(value) {
  const tune = Number(value || 0);
  return Math.max(-12, Math.min(12, Number.isFinite(tune) ? Math.round(tune) : 0));
}

function tuneLabel(value) {
  const tune = normalizeTune(value);
  if (tune > 0) return `+${tune}`;
  return String(tune);
}

function dragInteger(dataTransfer, type) {
  const value = dataTransfer.getData(type);
  if (!/^\d+$/.test(value)) return null;
  return Number(value);
}

function tiedStepCount(pattern, startIndex) {
  let count = 1;
  let cursor = startIndex;
  while (count < STEP_COUNT) {
    const current = pattern[cursor % STEP_COUNT];
    const next = pattern[(cursor + 1) % STEP_COUNT];
    if (!current?.tie || !next?.active) break;
    count += 1;
    cursor += 1;
  }
  return count;
}

export function createBassModule({
  root,
  bpmInput,
  audioContext,
  performanceState = { muted: false, solo: false },
  shouldPlay = () => true,
}) {
  if (!root) return { init() {} };

  const state = {
    audioContext: null,
    limiter: null,
    output: null,
    activeSource: null,
    activeGain: null,
    lastFrequency: null,
    lastTriggerTime: 0,
    timer: null,
    step: 0,
    loopCount: 0,
    chainPosition: -1,
    chainSlots: [],
    cutoffDraw: false,
    playing: false,
    pattern: defaultPattern(),
    snapshots: readStoredBassSnapshots(),
    activeSnapshotSlot: null,
    previousSnapshotSlot: null,
  };
  let tuneDrag = null;
  let cutoffDrag = null;

  const patternRoot = root.querySelector(".bass-pattern");
  const rootSelect = root.querySelector(".bass-root");
  const scaleSelect = root.querySelector(".bass-scale");
  const octaveSelect = root.querySelector(".bass-octave");
  const waveSelect = root.querySelector(".bass-wave");
  const modelSelect = root.querySelector(".bass-model");
  const levelInput = root.querySelector(".bass-level");
  const subInput = root.querySelector(".bass-sub");
  const cutoffInput = root.querySelector(".bass-cutoff");
  const hpfInput = root.querySelector(".bass-hpf");
  const resonanceInput = root.querySelector(".bass-resonance");
  const decayInput = root.querySelector(".bass-decay");
  const attackInput = root.querySelector(".bass-attack");
  const driveInput = root.querySelector(".bass-drive");
  const glideInput = root.querySelector(".bass-glide");
  const lfoRateInput = root.querySelector(".bass-lfo-rate");
  const lfoAmountInput = root.querySelector(".bass-lfo-amount");
  const muteButton = document.querySelector(".bass-mute");
  const soloButton = document.querySelector(".bass-solo");
  const generateButton = root.querySelector(".bass-generate");
  const cutoffDrawButton = root.querySelector(".bass-cutoff-draw");
  const clearButton = root.querySelector(".bass-clear");
  const generateModeSelect = root.querySelector(".bass-gen-mode");
  const snapshotRoot = root.querySelector(".bass-snapshots");
  const chainRateSelect = root.querySelector(".bass-chain-rate");
  const chainSourcesRoot = root.querySelector(".bass-chain-sources");
  const chainSlotsRoot = root.querySelector(".bass-chain-slots");

  function updatePerformanceButtons() {
    muteButton?.classList.toggle("is-active", Boolean(performanceState.muted));
    soloButton?.classList.toggle("is-active", Boolean(performanceState.solo));
    muteButton?.setAttribute("aria-pressed", String(Boolean(performanceState.muted)));
    soloButton?.setAttribute("aria-pressed", String(Boolean(performanceState.solo)));
    root.classList.toggle("is-muted", Boolean(performanceState.muted));
    root.classList.toggle("is-solo", Boolean(performanceState.solo));
  }

  function createBassSnapshot() {
    return {
      controls: {
        root: rootSelect?.value || "45",
        scale: scaleSelect?.value || "minor",
        octave: octaveSelect?.value || "0",
        wave: waveSelect?.value || "sawtooth",
        model: modelSelect?.value || "minimoog",
        level: levelInput?.value || "62",
        sub: subInput?.value || "38",
        cutoff: cutoffInput?.value || "46",
        hpf: hpfInput?.value || "18",
        resonance: resonanceInput?.value || "56",
        decay: decayInput?.value || "48",
        attack: attackInput?.value || "0",
        drive: driveInput?.value || "38",
        glide: glideInput?.value || "34",
        lfoRate: lfoRateInput?.value || "24",
        lfoAmount: lfoAmountInput?.value || "0",
        cutoffDraw: state.cutoffDraw ? "1" : "0",
      },
      pattern: state.pattern.map((step) => ({
        active: Boolean(step.active),
        degree: clampDegree(step.degree, scaleSelect?.value),
        tune: normalizeTune(step.tune),
        tie: Boolean(step.tie),
        accent: Boolean(step.accent),
        cutoff: Number.isFinite(Number(step.cutoff)) ? Math.max(0, Math.min(100, Math.round(Number(step.cutoff)))) : null,
      })),
    };
  }

  function getPatternContext() {
    return {
      rootNote: Number(rootSelect?.value || 45),
      scaleName: scaleSelect?.value || "minor",
      octaveOffset: Number(octaveSelect?.value || 0),
      stepCount: STEP_COUNT,
      pattern: state.pattern.map((step, index) => ({
        index,
        active: Boolean(step.active),
        degree: clampDegree(step.degree, scaleSelect?.value),
        tune: normalizeTune(step.tune),
        tie: Boolean(step.tie),
        accent: Boolean(step.accent),
      })),
    };
  }

  function applyBassSnapshot(snapshot, slotIndex = null) {
    if (!snapshot) return;
    const controls = snapshot.controls || {};
    if (rootSelect) rootSelect.value = controls.root || "45";
    if (scaleSelect) scaleSelect.value = controls.scale || "minor";
    if (octaveSelect) octaveSelect.value = controls.octave || "0";
    if (waveSelect) waveSelect.value = controls.wave || "sawtooth";
    if (modelSelect) modelSelect.value = controls.model || "minimoog";
    if (levelInput) levelInput.value = controls.level || "62";
    if (subInput) subInput.value = controls.sub || "38";
    if (cutoffInput) cutoffInput.value = controls.cutoff || "46";
    if (hpfInput) hpfInput.value = controls.hpf || "18";
    if (resonanceInput) resonanceInput.value = controls.resonance || "56";
    if (decayInput) decayInput.value = controls.decay || "48";
    if (attackInput) attackInput.value = controls.attack || "0";
    if (driveInput) driveInput.value = controls.drive || "38";
    if (glideInput) glideInput.value = controls.glide || "34";
    if (lfoRateInput) lfoRateInput.value = controls.lfoRate || "24";
    if (lfoAmountInput) lfoAmountInput.value = controls.lfoAmount || "0";
    state.cutoffDraw = controls.cutoffDraw === "1";
    cutoffDrawButton?.classList.toggle("is-active", state.cutoffDraw);
    cutoffDrawButton?.setAttribute("aria-pressed", String(state.cutoffDraw));
    state.pattern = Array.from({ length: STEP_COUNT }, (_, index) => {
      const step = snapshot.pattern?.[index] || {};
      return {
        active: Boolean(step.active),
        degree: clampDegree(step.degree, controls.scale || scaleSelect?.value),
        tune: normalizeTune(step.tune),
        tie: Boolean(step.tie),
        accent: Boolean(step.accent),
        cutoff: Number.isFinite(Number(step.cutoff)) ? Math.max(0, Math.min(100, Math.round(Number(step.cutoff)))) : null,
      };
    });
    if (Number.isFinite(slotIndex) && state.activeSnapshotSlot !== slotIndex) {
      state.previousSnapshotSlot = state.activeSnapshotSlot;
    }
    state.activeSnapshotSlot = Number.isFinite(slotIndex) ? slotIndex : null;
    renderPattern();
    renderSnapshots();
    renderChainSlots();
  }

  function ensureAudio() {
    if (state.audioContext) return;
    state.audioContext = audioContext || new AudioContext();
    state.limiter = state.audioContext.createDynamicsCompressor();
    state.output = state.audioContext.createGain();
    state.limiter.threshold.value = -8;
    state.limiter.knee.value = 5;
    state.limiter.ratio.value = 5;
    state.limiter.attack.value = 0.003;
    state.limiter.release.value = 0.08;
    state.output.gain.value = 0.7;
    state.limiter.connect(state.output);
    state.output.connect(state.audioContext.destination);
  }

  function drawCutoffFromPointer(event) {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.(".bass-step");
    if (!target || !patternRoot?.contains(target)) return;
    const index = Number(target.dataset.step);
    const step = state.pattern[index];
    if (!step) return;
    const rect = target.getBoundingClientRect();
    const amount = Math.round((1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)))) * 100);
    step.cutoff = amount;
    step.active = true;
    target.dataset.cutoff = String(amount);
    target.style.setProperty("--cutoff-level", `${amount}%`);
    target.classList.add("is-active");
  }

  function renderPattern() {
    if (!patternRoot) return;
    patternRoot.innerHTML = "";
    state.pattern.forEach((step, index) => {
      const button = document.createElement("button");
      button.className = `bass-step${step.active ? " is-active" : ""}${step.accent ? " is-accent" : ""}`;
      button.type = "button";
      button.dataset.step = String(index);
      button.dataset.degree = String(clampDegree(step.degree, scaleSelect?.value));
      button.dataset.tune = String(normalizeTune(step.tune));
      button.dataset.tuneLabel = tuneLabel(step.tune);
      button.dataset.tie = String(Boolean(step.tie));
      button.dataset.cutoff = Number.isFinite(Number(step.cutoff)) ? String(Math.round(Number(step.cutoff))) : "";
      button.title = state.cutoffDraw
        ? "Cutoff Draw: drag up/down draws filter cutoff. Alt-click clears cutoff value."
        : "Click toggles step. Drag up/down changes tune. Shift-click toggles tie. Alt-click toggles accent.";
      button.textContent = step.active ? String(clampDegree(step.degree, scaleSelect?.value) + 1) : "";
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (state.cutoffDraw) {
          if (event.altKey) {
            step.cutoff = null;
            renderPattern();
            return;
          }
          cutoffDrag = { pointerId: event.pointerId };
          drawCutoffFromPointer(event);
          return;
        }
        if (event.shiftKey) {
          step.tie = !step.tie;
          step.active = true;
          renderPattern();
          return;
        } else if (event.altKey) {
          step.accent = !step.accent;
          step.active = true;
          renderPattern();
          return;
        }
        tuneDrag = {
          changed: false,
          index,
          pointerId: event.pointerId,
          startTune: normalizeTune(step.tune),
          startY: event.clientY,
        };
        button.setPointerCapture?.(event.pointerId);
      });
      button.addEventListener("pointermove", (event) => {
        if (!tuneDrag || tuneDrag.index !== index || tuneDrag.pointerId !== event.pointerId || event.buttons !== 1) return;
        const offset = Math.trunc((tuneDrag.startY - event.clientY) / 8);
        if (offset === 0) return;
        step.tune = normalizeTune(tuneDrag.startTune + offset);
        step.active = true;
        tuneDrag.changed = true;
        button.dataset.tune = String(step.tune);
        button.dataset.tuneLabel = tuneLabel(step.tune);
        button.classList.add("is-active");
      });
      button.addEventListener("pointerup", (event) => {
        if (!tuneDrag || tuneDrag.index !== index || tuneDrag.pointerId !== event.pointerId) return;
        if (!tuneDrag.changed) {
          step.active = !step.active;
        } else {
          step.active = true;
        }
        tuneDrag = null;
        renderPattern();
      });
      if (Number.isFinite(Number(step.cutoff))) {
        button.style.setProperty("--cutoff-level", `${Math.round(Number(step.cutoff))}%`);
      }
      patternRoot.appendChild(button);
    });
  }

  function renderSnapshots() {
    if (!snapshotRoot) return;
    snapshotRoot.innerHTML = "";
    state.snapshots.forEach((snapshot, slotIndex) => {
      const button = document.createElement("button");
      button.className = `snapshot-slot${snapshot ? " is-saved" : ""}${state.activeSnapshotSlot === slotIndex ? " is-active" : ""}${state.previousSnapshotSlot === slotIndex ? " is-previous" : ""}`;
      button.type = "button";
      button.textContent = String(slotIndex + 1);
      button.title = snapshot
        ? `Load bass snapshot ${slotIndex + 1}. Shift-click overwrites. Alt-click clears.`
        : `Save bass snapshot ${slotIndex + 1}`;
      button.addEventListener("click", (event) => {
        if (event.altKey) {
          state.snapshots[slotIndex] = null;
          if (state.activeSnapshotSlot === slotIndex) state.activeSnapshotSlot = null;
          if (state.previousSnapshotSlot === slotIndex) state.previousSnapshotSlot = null;
          writeStoredBassSnapshots(state.snapshots);
          renderSnapshots();
          renderChainSlots();
          return;
        }
        if (!state.snapshots[slotIndex] || event.shiftKey) {
          state.snapshots[slotIndex] = createBassSnapshot();
          if (state.activeSnapshotSlot !== slotIndex) state.previousSnapshotSlot = state.activeSnapshotSlot;
          state.activeSnapshotSlot = slotIndex;
          writeStoredBassSnapshots(state.snapshots);
          renderSnapshots();
          renderChainSlots();
          return;
        }
        applyBassSnapshot(state.snapshots[slotIndex], slotIndex);
      });
      snapshotRoot.appendChild(button);
    });
  }

  function loadSnapshotSlot(slotIndex) {
    const snapshot = state.snapshots[slotIndex];
    if (snapshot) applyBassSnapshot(snapshot, slotIndex);
  }

  function activeChainSlots() {
    return state.chainSlots.filter((slotIndex) => state.snapshots[slotIndex]);
  }

  function applyBassChain() {
    const slots = activeChainSlots();
    if (!slots.length) return;
    state.chainPosition = (state.chainPosition + 1) % slots.length;
    loadSnapshotSlot(slots[state.chainPosition]);
    renderChainSlots();
  }

  function renderChainSlots() {
    if (!chainSlotsRoot || !chainSourcesRoot) return;
    chainSourcesRoot.innerHTML = "";
    chainSlotsRoot.innerHTML = "";
    const activeSlots = activeChainSlots();

    for (let slotIndex = 0; slotIndex < 8; slotIndex += 1) {
      const hasSnapshot = Boolean(state.snapshots[slotIndex]);
      const button = document.createElement("button");
      button.className = `chain-source${hasSnapshot ? " has-snapshot" : ""}`;
      button.type = "button";
      button.draggable = hasSnapshot;
      button.textContent = String(slotIndex + 1);
      button.title = hasSnapshot
        ? `Drag bass snapshot ${slotIndex + 1} into the chain`
        : `No bass snapshot stored on ${slotIndex + 1}`;
      button.addEventListener("dragstart", (event) => {
        if (!hasSnapshot) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData("text/plain", String(slotIndex));
        event.dataTransfer.effectAllowed = "copy";
      });
      button.addEventListener("click", () => {
        if (!hasSnapshot) return;
        state.chainSlots = [...state.chainSlots, slotIndex];
        state.chainPosition = -1;
        renderChainSlots();
      });
      chainSourcesRoot.appendChild(button);
    }

    if (!state.chainSlots.length) {
      const empty = document.createElement("span");
      empty.className = "chain-empty";
      empty.textContent = "drop snapshots here";
      chainSlotsRoot.appendChild(empty);
    }

    state.chainSlots.forEach((slotIndex, chainIndex) => {
      const valid = Boolean(state.snapshots[slotIndex]);
      const current = state.chainSlots.length
        ? chainIndex === state.chainPosition
        : activeSlots[state.chainPosition] === slotIndex;
      const button = document.createElement("button");
      button.className = `chain-slot${valid ? " has-snapshot" : ""}${current ? " is-current" : ""}`;
      button.type = "button";
      button.draggable = true;
      button.textContent = String(slotIndex + 1);
      button.title = "Drag to reorder. Alt-click removes.";
      button.addEventListener("click", (event) => {
        if (!event.altKey) return;
        state.chainSlots.splice(chainIndex, 1);
        state.chainPosition = -1;
        renderChainSlots();
      });
      button.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("application/x-bass-chain-index", String(chainIndex));
        event.dataTransfer.effectAllowed = "move";
      });
      button.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      });
      button.addEventListener("drop", (event) => {
        event.preventDefault();
        const sourceChainIndex = dragInteger(event.dataTransfer, "application/x-bass-chain-index");
        const sourceSlot = dragInteger(event.dataTransfer, "text/plain");
        if (sourceChainIndex !== null) {
          const [moved] = state.chainSlots.splice(sourceChainIndex, 1);
          const targetIndex = sourceChainIndex < chainIndex ? chainIndex - 1 : chainIndex;
          state.chainSlots.splice(targetIndex, 0, moved);
        } else if (sourceSlot !== null && state.snapshots[sourceSlot]) {
          state.chainSlots.splice(chainIndex, 0, sourceSlot);
        }
        state.chainPosition = -1;
        renderChainSlots();
      });
      chainSlotsRoot.appendChild(button);
    });

    chainSlotsRoot.ondragover = (event) => {
      event.preventDefault();
    };
    chainSlotsRoot.ondrop = (event) => {
      event.preventDefault();
      const sourceSlot = dragInteger(event.dataTransfer, "text/plain");
      const sourceChainIndex = dragInteger(event.dataTransfer, "application/x-bass-chain-index");
      if (sourceChainIndex !== null) return;
      if (sourceSlot === null || !state.snapshots[sourceSlot]) return;
      state.chainSlots.push(sourceSlot);
      state.chainPosition = -1;
      renderChainSlots();
    };
  }

  function paintCurrentStep() {
    patternRoot?.querySelectorAll(".bass-step.is-current").forEach((button) => {
      button.classList.remove("is-current");
    });
    patternRoot?.querySelector(`.bass-step[data-step="${state.step}"]`)?.classList.add("is-current");
  }

  function triggerBass(step, delay = 0) {
    if (!step?.active) return;
    if (!shouldPlay()) return;
    ensureAudio();
    if (state.audioContext.state === "suspended") state.audioContext.resume();

    const now = state.audioContext.currentTime;
    const startAt = now + Math.max(0, Number(delay || 0));
    const rootNote = Number(rootSelect?.value || 45);
    const octave = Number(octaveSelect?.value || 0);
    const scale = scaleNotes(scaleSelect?.value);
    const degree = clampDegree(step.degree, scaleSelect?.value);
    const note = rootNote + octave + scale[degree] + normalizeTune(step.tune);
    const model = modelSelect?.value || "minimoog";
    const level = normalizedInput(levelInput, 0.62);
    const sub = normalizedInput(subInput, 0.38);
    const cutoff = normalizedInput(cutoffInput, 0.46);
    const stepCutoffValue = Number(step.cutoff);
    const hasStepCutoff = state.cutoffDraw && Number.isFinite(stepCutoffValue);
    const effectiveCutoff = hasStepCutoff ? Math.max(0, Math.min(1, stepCutoffValue / 100)) : cutoff;
    const hpf = normalizedInput(hpfInput, 0.18);
    const resonance = normalizedInput(resonanceInput, 0.42);
    const attack = 0.002 + normalizedInput(attackInput, 0) * 0.18;
    const decay = 0.09 + normalizedInput(decayInput, 0.48) * 0.42;
    const driveAmount = normalizedInput(driveInput, 0.24);
    const accent = step.accent ? 1.28 : 1;
    const ms20 = model === "ms20";
    const baseCutoff = expRange(effectiveCutoff, ms20 ? 82 : model === "acid303" ? 95 : 85, ms20 ? 2600 : model === "acid303" ? 4300 : 2800);
    const peakCutoff = Math.min(
      model === "acid303" ? 7600 : ms20 ? 5600 : 6800,
      baseCutoff * (step.accent ? (model === "acid303" ? 4.1 : ms20 ? 3.1 : 3.2) : (model === "acid303" ? 2.55 : ms20 ? 2.05 : 1.9)),
    );
    const highpassBase = expRange(hpf, 24, ms20 ? 420 : model === "acid303" ? 160 : 150);
    const frequency = midiToFrequency(note);
    const glide = normalizedInput(glideInput, 0.34);
    const lfoRate = 0.15 + normalizedInput(lfoRateInput, 0.24) * 11.85;
    const lfoAmount = state.cutoffDraw ? 0 : normalizedInput(lfoAmountInput, 0);
    const isLegato = state.lastFrequency && startAt - state.lastTriggerTime < Math.max(0.07, decay * 0.92);
    const glideTime = isLegato ? 0.018 + glide * 0.18 : 0;
    const startFrequency = isLegato ? state.lastFrequency : frequency;
    const tieSteps = tiedStepCount(state.pattern, state.step);
    const tied = tieSteps > 1;
    const source = state.audioContext.createBufferSource();
    const sourceGain = state.audioContext.createGain();
    const buffer = renderBassNote({
      accent,
      attack,
      baseCutoff,
      decay,
      driveAmount,
      frequency,
      glideTime,
      highpassBase,
      level,
      lfoAmount,
      lfoRate,
      model,
      peakCutoff,
      resonance,
      sampleRate: state.audioContext.sampleRate,
      startFrequency,
      sub,
      tied,
      tieSteps,
      wave: waveSelect?.value || "sawtooth",
    });

    if (state.activeSource) {
      try {
        const fadeTime = Math.min(0.045, Math.max(0.012, glideTime * 0.42 || 0.018));
        state.activeGain?.gain.cancelScheduledValues(startAt);
        state.activeGain?.gain.setValueAtTime(Math.max(0.0001, state.activeGain.gain.value || 1), startAt);
        state.activeGain?.gain.exponentialRampToValueAtTime(0.0001, startAt + fadeTime);
        state.activeSource.stop(startAt + fadeTime + 0.01);
      } catch (error) {
        // Source may already have ended.
      }
    }
    source.buffer = buffer;
    sourceGain.gain.setValueAtTime(0.0001, startAt);
    sourceGain.gain.exponentialRampToValueAtTime(1, startAt + 0.008);
    source.connect(sourceGain);
    sourceGain.connect(state.limiter);
    source.onended = () => {
      if (state.activeSource === source) {
        state.activeSource = null;
        state.activeGain = null;
      }
    };
    source.start(startAt);
    state.activeSource = source;
    state.activeGain = sourceGain;
    state.lastFrequency = frequency;
    state.lastTriggerTime = startAt;
  }

  function renderBassNote({
    accent,
    attack,
    baseCutoff,
    decay,
    driveAmount,
    frequency,
    glideTime,
    highpassBase,
    level,
    lfoAmount,
    lfoRate,
    model,
    peakCutoff,
    resonance,
    sampleRate,
    startFrequency,
    sub,
    tied,
    tieSteps,
    wave,
  }) {
    const stepSeconds = stepMs(bpmInput?.value) / 1000;
    const duration = (tied ? Math.max(decay, stepSeconds * tieSteps * 1.02) : decay) + 0.045;
    const releaseTime = Math.min(0.022, duration * 0.24);
    const frameCount = Math.max(64, Math.ceil(duration * sampleRate));
    const buffer = state.audioContext.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    const oversample = 2;
    const synthFilter = makeModelFilter(model);
    const driveBoost = model === "acid303" ? 1.08 : model === "minimoog" ? 0.95 : 0.84;
    const drive = makeDriveCurve(Math.min(1, driveAmount * driveBoost + (model === "ms20" ? 0.025 : 0)));
    let phase = 0;
    let subPhase = 0;

    for (let frame = 0; frame < frameCount; frame += 1) {
      let sample = 0;
      for (let os = 0; os < oversample; os += 1) {
        const time = (frame * oversample + os) / (sampleRate * oversample);
        const glideAmount = glideTime > 0 ? Math.min(1, time / glideTime) : 1;
        const safeStartFrequency = Math.max(1, startFrequency || frequency);
        const currentFrequency = safeStartFrequency * (frequency / safeStartFrequency) ** glideAmount;
        const phaseStep = currentFrequency / sampleRate / oversample;
        const subPhaseStep = currentFrequency * 0.5 / sampleRate / oversample;
        const envAttack = Math.min(1, time / attack);
        const normalDecay = Math.exp(-Math.max(0, time - 0.012) / Math.max(0.035, decay * 0.36));
        const tieSettle = Math.min(1, time / Math.max(0.026, decay * 0.24));
        const tieDecay = 1 - tieSettle * 0.34;
        const envDecay = tied ? tieDecay : normalDecay;
        const releaseFade = Math.min(1, Math.max(0, (duration - time) / releaseTime));
        const ampEnv = Math.max(0.0001, envAttack * envDecay * releaseFade * (tied ? 0.92 : 1));
        const filterEnv = Math.exp(-time / Math.max(0.03, decay * 0.42));
        const lfo = Math.sin(2 * Math.PI * lfoRate * time);
        const lfoMultiplier = 2 ** ((lfo * lfoAmount * 28) / 12);
        const cutoffHz = Math.max(45, (baseCutoff + (peakCutoff - baseCutoff) * filterEnv) * lfoMultiplier);
        const hpfHz = Math.max(18, highpassBase * (0.72 + 0.28 * filterEnv));
        const filterResonance = Math.min(0.98, model === "acid303" ? 0.16 + resonance * 0.58 : model === "minimoog" ? 0.08 + resonance * 0.62 : 0.1 + resonance * 0.46);

        const main = oscillatorSample(wave, phase);
        const subSample = oscillatorSample("square", subPhase);
        const mainGain = model === "acid303" ? 0.9 : model === "minimoog" ? 0.72 : 0.78;
        const subGain = model === "acid303" ? 0.5 : model === "minimoog" ? 0.92 : 0.76;
        const mixed = main * Math.max(0.0001, mainGain - sub * 0.22) + subSample * sub * subGain;
        const driven = drive(mixed * (model === "acid303" ? 1.18 : model === "minimoog" ? 0.98 : 1.08));
        const filtered = synthFilter(driven, {
          cutoffHz,
          hpfHz,
          resonance: filterResonance,
          sampleRate: sampleRate * oversample,
        });

        sample += filtered * ampEnv * level * 0.72 * accent;
        phase = (phase + phaseStep) % 1;
        subPhase = (subPhase + subPhaseStep) % 1;
      }

      data[frame] = softLimit(sample / oversample);
    }

    return buffer;
  }

  function tick() {
    if (!state.playing) return;
    triggerStep(state.step);
    state.step = (state.step + 1) % STEP_COUNT;
    state.timer = window.setTimeout(tick, stepMs(bpmInput?.value));
  }

  function triggerStep(globalStep, options = {}) {
    const localStep = globalStep % STEP_COUNT;
    if (localStep === 0 && state.step !== 0) {
      state.loopCount += 1;
      const chainEvery = chainRateSelect?.value === "off" ? 0 : Number(chainRateSelect?.value || 0);
      if (chainEvery && state.loopCount % chainEvery === 0) {
        applyBassChain();
      }
    }
    state.step = localStep;
    paintCurrentStep();
    const currentStep = state.pattern[state.step];
    const previousStep = state.pattern[(state.step + STEP_COUNT - 1) % STEP_COUNT];
    const isTiedContinuation = Boolean(currentStep?.active && previousStep?.active && previousStep?.tie);
    if (!isTiedContinuation) {
      triggerBass(currentStep, options.delay);
    }
  }

  function play() {
    if (state.playing) return;
    ensureAudio();
    state.playing = true;
    root.classList.add("is-armed");
    tick();
  }

  function reset() {
    state.playing = false;
    window.clearTimeout(state.timer);
    state.timer = null;
    state.step = 0;
    state.loopCount = 0;
    state.chainPosition = -1;
    state.lastFrequency = null;
    state.lastTriggerTime = 0;
    if (state.activeSource) {
      try {
        const now = state.audioContext.currentTime;
        state.activeGain?.gain.cancelScheduledValues(now);
        state.activeGain?.gain.setValueAtTime(Math.max(0.0001, state.activeGain.gain.value || 1), now);
        state.activeGain?.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
        state.activeSource.stop(now + 0.024);
      } catch (error) {
        // Source may already have ended.
      }
      state.activeSource = null;
      state.activeGain = null;
    }
    patternRoot?.querySelectorAll(".bass-step.is-current").forEach((button) => {
      button.classList.remove("is-current");
    });
  }

  function stop() {
    reset();
  }

  function stopActiveBass() {
    if (!state.activeSource || !state.audioContext) return;
    try {
      const now = state.audioContext.currentTime;
      state.activeGain?.gain.cancelScheduledValues(now);
      state.activeGain?.gain.setValueAtTime(Math.max(0.0001, state.activeGain.gain.value || 1), now);
      state.activeGain?.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      state.activeSource.stop(now + 0.024);
    } catch (error) {
      // Source may already have ended.
    }
    state.activeSource = null;
    state.activeGain = null;
  }

  function init() {
    updatePerformanceButtons();
    muteButton?.addEventListener("click", () => {
      performanceState.muted = !performanceState.muted;
      if (performanceState.muted) stopActiveBass();
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    soloButton?.addEventListener("click", () => {
      performanceState.solo = !performanceState.solo;
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    renderPattern();
    renderSnapshots();
    renderChainSlots();
    generateButton?.addEventListener("click", () => {
      state.pattern = generatedPattern(scaleSelect?.value, generateModeSelect?.value || "normal");
      renderPattern();
    });
    cutoffDrawButton?.addEventListener("click", () => {
      state.cutoffDraw = !state.cutoffDraw;
      cutoffDrawButton.classList.toggle("is-active", state.cutoffDraw);
      cutoffDrawButton.setAttribute("aria-pressed", String(state.cutoffDraw));
      renderPattern();
    });
    scaleSelect?.addEventListener("change", () => {
      state.pattern = state.pattern.map((step) => ({
        ...step,
        degree: clampDegree(step.degree, scaleSelect.value),
      }));
      renderPattern();
    });
    clearButton?.addEventListener("click", () => {
      state.pattern = state.pattern.map((step) => ({
        ...step,
        active: false,
        accent: false,
        tie: false,
        tune: 0,
        cutoff: null,
      }));
      renderPattern();
    });
    window.addEventListener("pointerup", () => {
      tuneDrag = null;
      if (cutoffDrag) {
        cutoffDrag = null;
        renderPattern();
      }
    });
    window.addEventListener("pointermove", (event) => {
      if (!cutoffDrag || cutoffDrag.pointerId !== event.pointerId || event.buttons !== 1) return;
      drawCutoffFromPointer(event);
    });
  }

  function resetMute() {
    performanceState.muted = false;
    updatePerformanceButtons();
  }

  function resetSolo() {
    performanceState.solo = false;
    updatePerformanceButtons();
  }

  return {
    getPatternContext,
    getSnapshot: createBassSnapshot,
    init,
    loadSnapshot: applyBassSnapshot,
    loadSnapshotSlot,
    play,
    reset,
    resetMute,
    resetSolo,
    silence: stopActiveBass,
    stop,
    triggerStep,
  };
}
