const LOW_NOTE = 36;
const HIGH_NOTE = 84;
const PPQ_STEPS = 64;
const BEATS_PER_BAR = 4;
const SYNTH_SNAPSHOT_STORAGE_KEY = "marquis-mpc-synth-snapshots";
const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pentatonic: [0, 3, 5, 7, 10],
};

const GM_PRESETS = {
  0: { name: "Acoustic Grand Piano", wave: "triangle", attack: 0.006, release: 0.32, brightness: 1800 },
  4: { name: "Electric Piano", wave: "sine", attack: 0.01, release: 0.42, brightness: 2400 },
  16: { name: "Drawbar Organ", wave: "square", attack: 0.01, release: 0.18, brightness: 1600 },
  24: { name: "Nylon Guitar", wave: "triangle", attack: 0.004, release: 0.22, brightness: 2100 },
  25: { name: "Steel Guitar", wave: "sawtooth", attack: 0.003, release: 0.24, brightness: 2600 },
  33: { name: "Finger Bass", wave: "triangle", attack: 0.004, release: 0.18, brightness: 900 },
  38: { name: "Synth Bass 1", wave: "sawtooth", attack: 0.004, release: 0.2, brightness: 1200 },
  48: { name: "Strings", wave: "sawtooth", attack: 0.22, release: 0.65, brightness: 1400 },
  52: { name: "Choir Aahs", wave: "sine", attack: 0.18, release: 0.7, brightness: 1200 },
  80: { name: "Square Lead", wave: "square", attack: 0.006, release: 0.16, brightness: 3200 },
  81: { name: "Saw Lead", wave: "sawtooth", attack: 0.006, release: 0.18, brightness: 3800 },
  88: { name: "New Age Pad", wave: "sine", attack: 0.28, release: 0.9, brightness: 1000 },
};

function midiToFrequency(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

function noteName(note) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[note % 12]}${Math.floor(note / 12) - 1}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function secondsPerBeat(bpm) {
  return 60 / Math.max(40, Math.min(220, Number(bpm || 120)));
}

function secondsPerBar(bpm) {
  return secondsPerBeat(bpm) * BEATS_PER_BAR;
}

function formatBarsBeats(seconds, bpm) {
  const beat = secondsPerBeat(bpm);
  const totalBeats = Math.max(0, seconds / beat);
  const bar = Math.floor(totalBeats / BEATS_PER_BAR) + 1;
  const beatInBar = Math.floor(totalBeats % BEATS_PER_BAR) + 1;
  const tick = Math.round((totalBeats - Math.floor(totalBeats)) * 100);
  return `${bar}.${beatInBar}.${String(tick).padStart(2, "0")}`;
}

function formatMpcPosition(seconds, bpm) {
  const beat = secondsPerBeat(bpm);
  const totalBeats = Math.max(0, seconds / beat);
  const bar = Math.floor(totalBeats / BEATS_PER_BAR) + 1;
  const beatInBar = Math.floor(totalBeats % BEATS_PER_BAR) + 1;
  const tick = Math.round((totalBeats - Math.floor(totalBeats)) * 96);
  return `${bar} : ${beatInBar} : ${tick}`;
}

function formatMpcLength(seconds, bpm) {
  const beat = secondsPerBeat(bpm);
  const totalBeats = Math.max(0, seconds / beat);
  const bars = Math.floor(totalBeats / BEATS_PER_BAR);
  const beats = Math.floor(totalBeats % BEATS_PER_BAR);
  const tick = Math.round((totalBeats - Math.floor(totalBeats)) * 96);
  return `${bars} : ${beats} : ${tick}`;
}

function snapTime(value, grid) {
  return Math.max(0, Math.round(value / grid) * grid);
}

function wrapTime(value, length) {
  return ((value % length) + length) % length;
}

function choose(options) {
  return options[Math.floor(Math.random() * options.length)];
}

function chance(probability) {
  return Math.random() < probability;
}

function selectionSignature(notes, selectedIndices) {
  return [...selectedIndices]
    .map((index) => notes[index])
    .filter(Boolean)
    .map((event) => `${event.note}:${event.start}:${event.duration}:${event.velocity}`)
    .join("|");
}

function normalizeSnapshotSlots(slots) {
  return Array.from({ length: 8 }, (_, index) => slots?.[index] || null);
}

function readStoredSynthSnapshots() {
  try {
    const stored = JSON.parse(localStorage.getItem(SYNTH_SNAPSHOT_STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? normalizeSnapshotSlots(stored) : normalizeSnapshotSlots([]);
  } catch (error) {
    console.warn("Could not read synth snapshots.", error);
    return normalizeSnapshotSlots([]);
  }
}

function writeStoredSynthSnapshots(slots) {
  try {
    localStorage.setItem(SYNTH_SNAPSHOT_STORAGE_KEY, JSON.stringify(normalizeSnapshotSlots(slots)));
  } catch (error) {
    console.warn("Could not store synth snapshots.", error);
  }
}

function createVoice(context, destination, note, velocity, preset) {
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const velocityGain = clamp(velocity / 127, 0.08, 1);

  oscillator.type = preset.wave;
  oscillator.frequency.value = midiToFrequency(note);
  filter.type = "lowpass";
  filter.frequency.value = preset.brightness;
  filter.Q.value = 0.6;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22 * velocityGain, now + preset.attack + 0.004);

  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  oscillator.start(now);
  let stopped = false;

  return {
    stop(time = context.currentTime, hard = false) {
      if (stopped) return;
      stopped = true;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.0001), time);
      if (hard) {
        gain.gain.linearRampToValueAtTime(0.0001, time + 0.012);
        oscillator.stop(time + 0.018);
        return;
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, time + preset.release);
      oscillator.stop(time + preset.release + 0.03);
    },
  };
}

export function createSynthModule({
  root,
  audioContext,
  bpmInput,
  performanceState = { muted: false, solo: false },
  shouldPlay = () => true,
}) {
  if (!root) return { init() {} };

  const state = {
    context: audioContext || null,
    midiAccess: null,
    selectedInputId: "",
    recording: false,
    overdub: false,
    recordStartMs: 0,
    notes: [],
    selectedIndex: null,
    selectedIndices: new Set(),
    tool: "select",
    playing: false,
    loopTimer: null,
    activeNotes: new Map(),
    activeVoices: new Map(),
    playbackVoices: new Set(),
    playbackTimers: [],
    playbackCycle: 0,
    playbackStartedAt: 0,
    playheadFrame: null,
    externalSync: false,
    clockLoopPosition: 0,
    clockUpdatedAt: 0,
    clockStepSeconds: 0,
    snapshots: readStoredSynthSnapshots(),
  };

  const connectButton = root.querySelector(".midi-connect");
  const refreshButton = root.querySelector(".midi-refresh");
  const recordButton = root.querySelector(".midi-record");
  const playButton = root.querySelector(".midi-play");
  const overdubButton = root.querySelector(".midi-overdub");
  const clearButton = root.querySelector(".midi-clear");
  const generateButton = root.querySelector(".midi-generate");
  const quantizeButton = root.querySelector(".midi-quantize");
  const muteButton = root.querySelector(".synth-mute");
  const soloButton = root.querySelector(".synth-solo");
  const inputSelect = root.querySelector(".midi-input-select");
  const programSelect = root.querySelector(".gm-program");
  const status = root.querySelector(".midi-status");
  const pianoRoll = root.querySelector(".piano-roll");
  const ruler = root.querySelector(".midi-ruler");
  const velocityLane = root.querySelector(".velocity-lane");
  const gridArea = root.querySelector(".midi-grid-area");
  const keyboard = root.querySelector(".midi-keyboard");
  const notesList = root.querySelector(".midi-notes-list");
  const toolButtons = [...root.querySelectorAll(".midi-tool")];
  const selectedNote = root.querySelector(".midi-selected-note");
  const selectedStart = root.querySelector(".midi-selected-start");
  const selectedLength = root.querySelector(".midi-selected-length");
  const selectedVelocity = root.querySelector(".midi-selected-velocity");
  const barsInput = root.querySelector(".midi-bars");
  const loopStartInput = root.querySelector(".midi-loop-start");
  const loopEndInput = root.querySelector(".midi-loop-end");
  const snapSelect = root.querySelector(".midi-snap");
  const zoomSelect = root.querySelector(".midi-zoom");
  const vzoomSelect = root.querySelector(".midi-vzoom");
  const clipStart = root.querySelector(".midi-clip-start");
  const clipEnd = root.querySelector(".midi-clip-end");
  const clipLoopStart = root.querySelector(".midi-clip-loop-start");
  const clipLength = root.querySelector(".midi-clip-length");
  const snapshotRoot = root.querySelector(".synth-snapshots");

  function ensureAudio() {
    if (!state.context) state.context = new AudioContext();
    if (state.context.state === "suspended") state.context.resume();
  }

  function preset() {
    return GM_PRESETS[programSelect?.value] || GM_PRESETS[0];
  }

  function harmonicContext() {
    const rootSelect = document.querySelector(".bass-root");
    const scaleSelect = document.querySelector(".bass-scale");
    const rootNote = Number(rootSelect?.value || 45);
    const scaleName = scaleSelect?.value || "minor";
    return {
      rootNote,
      scaleName,
      intervals: SCALES[scaleName] || SCALES.minor,
    };
  }

  function setStatus(message) {
    if (status) status.textContent = message;
  }

  function updatePerformanceButtons() {
    muteButton?.classList.toggle("is-active", Boolean(performanceState.muted));
    soloButton?.classList.toggle("is-active", Boolean(performanceState.solo));
    muteButton?.setAttribute("aria-pressed", String(Boolean(performanceState.muted)));
    soloButton?.setAttribute("aria-pressed", String(Boolean(performanceState.solo)));
    root.classList.toggle("is-muted", Boolean(performanceState.muted));
    root.classList.toggle("is-solo", Boolean(performanceState.solo));
  }

  function createSynthSnapshot() {
    return {
      controls: {
        bars: barsInput?.value || "8",
        loopStart: loopStartInput?.value || "1",
        loopEnd: loopEndInput?.value || "3",
        snap: snapSelect?.value || "16",
        zoom: zoomSelect?.value || "1.5",
        vzoom: vzoomSelect?.value || "1",
        program: programSelect?.value || "0",
      },
      notes: state.notes.map((event) => ({
        note: clamp(Number(event.note), LOW_NOTE, HIGH_NOTE),
        velocity: clamp(Number(event.velocity || 100), 1, 127),
        start: Math.max(0, Number(event.start || 0)),
        duration: Math.max(0.01, Number(event.duration || snapGrid())),
      })),
    };
  }

  function applySynthSnapshot(snapshot) {
    if (!snapshot) return;
    const controls = snapshot.controls || {};
    if (barsInput) barsInput.value = controls.bars || "8";
    if (loopStartInput) loopStartInput.value = controls.loopStart || "1";
    if (loopEndInput) loopEndInput.value = controls.loopEnd || "3";
    if (snapSelect) snapSelect.value = controls.snap || "16";
    if (zoomSelect) zoomSelect.value = controls.zoom || "1.5";
    if (vzoomSelect) vzoomSelect.value = controls.vzoom || "1";
    if (programSelect) programSelect.value = controls.program || "0";
    clampLoopControls();
    updateZoom();
    state.notes = (snapshot.notes || []).map((event) => clampNoteToTimeline({
      note: clamp(Number(event.note || 60), LOW_NOTE, HIGH_NOTE),
      velocity: clamp(Number(event.velocity || 100), 1, 127),
      start: Math.max(0, Number(event.start || 0)),
      duration: Math.max(snapGrid(), Number(event.duration || snapGrid())),
    }));
    clearSelection();
    renderNotes();
    if (state.playing) resyncAfterTimelineChange();
    setStatus(`Loaded synth snapshot with ${state.notes.length} notes.`);
  }

  function snapGrid() {
    const divisionsPerBar = Number(snapSelect?.value || 16);
    return secondsPerBar(bpmInput?.value) / clamp(divisionsPerBar, 1, 64);
  }

  function timelineBars() {
    return clamp(Math.round(Number(barsInput?.value || 8)), 1, 16);
  }

  function clampLoopControls() {
    const bars = timelineBars();
    if (barsInput) barsInput.value = String(bars);
    const startBar = clamp(Math.round(Number(loopStartInput?.value || 1)), 1, bars);
    const endBar = clamp(Math.round(Number(loopEndInput?.value || bars + 1)), startBar + 1, bars + 1);
    if (loopStartInput) {
      loopStartInput.max = String(bars);
      loopStartInput.value = String(startBar);
    }
    if (loopEndInput) {
      loopEndInput.max = String(bars + 1);
      loopEndInput.min = String(startBar + 1);
      loopEndInput.value = String(endBar);
    }
  }

  function loopStartSeconds() {
    clampLoopControls();
    return (Number(loopStartInput?.value || 1) - 1) * secondsPerBar(bpmInput?.value);
  }

  function loopEndSeconds() {
    clampLoopControls();
    return (Number(loopEndInput?.value || timelineBars() + 1) - 1) * secondsPerBar(bpmInput?.value);
  }

  function loopLengthSeconds() {
    return Math.max(snapGrid(), loopEndSeconds() - loopStartSeconds());
  }

  function timelineLength() {
    return timelineBars() * secondsPerBar(bpmInput?.value);
  }

  function clampNoteToTimeline(event) {
    const maxEnd = timelineLength();
    event.start = clamp(event.start, 0, Math.max(0, maxEnd - snapGrid()));
    event.duration = clamp(event.duration, snapGrid(), maxEnd - event.start);
    return event;
  }

  function updateZoom() {
    const zoom = clamp(Number(zoomSelect?.value || 1), 1, 4);
    if (gridArea) gridArea.style.setProperty("--midi-zoom", String(zoom));
    const verticalZoom = clamp(Number(vzoomSelect?.value || 1), 1, 3);
    root.style.setProperty("--midi-vzoom", String(verticalZoom));
  }

  function updateClipPanel() {
    const loopStart = loopStartSeconds();
    const loopEnd = loopEndSeconds();
    if (clipStart) clipStart.textContent = formatMpcPosition(0, bpmInput?.value);
    if (clipEnd) clipEnd.textContent = formatMpcPosition(timelineLength(), bpmInput?.value);
    if (clipLoopStart) clipLoopStart.textContent = formatMpcPosition(loopStart, bpmInput?.value);
    if (clipLength) clipLength.textContent = formatMpcLength(loopEnd - loopStart, bpmInput?.value);
  }

  function ensurePlayhead() {
    if (!gridArea) return null;
    let playhead = gridArea.querySelector(".midi-playhead");
    if (!playhead) {
      playhead = document.createElement("div");
      playhead.className = "midi-playhead";
      gridArea.appendChild(playhead);
    }
    return playhead;
  }

  function setPlayheadVisible(visible) {
    const playhead = ensurePlayhead();
    if (!playhead) return;
    playhead.classList.toggle("is-visible", visible);
  }

  function updatePlayheadPosition() {
    const playhead = ensurePlayhead();
    if (!playhead || !state.playing || !state.context) {
      setPlayheadVisible(false);
      state.playheadFrame = null;
      return;
    }
    const loopStart = loopStartSeconds();
    const loopLength = loopLengthSeconds();
    const elapsed = state.externalSync
      ? Math.max(0, state.context.currentTime - state.clockUpdatedAt)
      : Math.max(0, state.context.currentTime - state.playbackStartedAt);
    const basePosition = state.externalSync ? state.clockLoopPosition : loopStart;
    const absoluteTime = loopStart + wrapTime(basePosition - loopStart + elapsed, loopLength);
    const left = (absoluteTime / timelineLength()) * 100;
    playhead.style.left = `${left}%`;
    setPlayheadVisible(true);
    state.playheadFrame = window.requestAnimationFrame(updatePlayheadPosition);
  }

  function currentTransportPosition() {
    const loopStart = loopStartSeconds();
    const loopLength = loopLengthSeconds();
    if (state.externalSync && state.context) {
      const elapsed = Math.max(0, state.context.currentTime - state.clockUpdatedAt);
      return loopStart + wrapTime(state.clockLoopPosition - loopStart + elapsed, loopLength);
    }
    const elapsed = (performance.now() - state.recordStartMs) / 1000;
    return loopStart + (elapsed % loopLength);
  }

  function startPlayhead() {
    if (state.playheadFrame) window.cancelAnimationFrame(state.playheadFrame);
    setPlayheadVisible(true);
    updatePlayheadPosition();
  }

  function stopPlayhead() {
    if (state.playheadFrame) window.cancelAnimationFrame(state.playheadFrame);
    state.playheadFrame = null;
    setPlayheadVisible(false);
  }

  function resyncAfterTimelineChange() {
    if (!state.playing) return;
    state.playbackCycle += 1;
    if (state.externalSync) {
      startPlayhead();
      return;
    }
    playRecorded();
    startPlayhead();
  }

  function setLoopBars(startBar, endBar) {
    const bars = timelineBars();
    const start = clamp(Math.round(startBar), 1, bars);
    const end = clamp(Math.round(endBar), start + 1, bars + 1);
    if (loopStartInput) loopStartInput.value = String(start);
    if (loopEndInput) loopEndInput.value = String(end);
    clampLoopControls();
    renderNotes();
    resyncAfterTimelineChange();
  }

  function bindLoopRange(loopRange) {
    loopRange.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      const rect = ruler.getBoundingClientRect();
      const originalStart = Number(loopStartInput?.value || 1);
      const originalEnd = Number(loopEndInput?.value || timelineBars() + 1);
      const loopLength = originalEnd - originalStart;
      const mode = event.target.dataset.loopHandle || "move";
      const grabOffset = Math.max(0, Math.min(loopLength - 1, pointerToBar(event) - originalStart));
      loopRange.setPointerCapture?.(event.pointerId);

      function pointerToBar(pointerEvent) {
        const ratio = clamp((pointerEvent.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
        return Math.round(ratio * timelineBars()) + 1;
      }

      function move(moveEvent) {
        const targetBar = pointerToBar(moveEvent);
        if (mode === "start") {
          setLoopBars(targetBar, originalEnd);
          return;
        }
        if (mode === "end") {
          setLoopBars(originalStart, targetBar);
          return;
        }
        const nextStart = clamp(targetBar - grabOffset, 1, timelineBars() - loopLength + 1);
        setLoopBars(nextStart, nextStart + loopLength);
      }

      function up() {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      }

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      move(event);
    });
  }

  function updateInspector() {
    const event = Number.isInteger(state.selectedIndex) ? state.notes[state.selectedIndex] : null;
    if (selectedNote) selectedNote.textContent = state.selectedIndices.size > 1 ? `${state.selectedIndices.size} notes` : event ? noteName(event.note) : "None";
    if (selectedStart) selectedStart.textContent = event ? formatBarsBeats(event.start, bpmInput?.value) : "--";
    if (selectedLength) selectedLength.textContent = event ? formatBarsBeats(event.duration, bpmInput?.value) : "--";
    if (selectedVelocity) selectedVelocity.textContent = event ? String(event.velocity) : "--";
  }

  function setTool(tool) {
    state.tool = tool;
    toolButtons.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tool === tool);
    });
  }

  function selectSingle(index) {
    state.selectedIndex = index;
    state.selectedIndices = new Set([index]);
    updateInspector();
  }

  function clearSelection() {
    state.selectedIndex = null;
    state.selectedIndices.clear();
    updateInspector();
  }

  function restoreSelection(signature) {
    const wanted = new Set(signature.split("|").filter(Boolean));
    const selected = new Set();
    state.notes.forEach((event, index) => {
      const key = `${event.note}:${event.start}:${event.duration}:${event.velocity}`;
      if (wanted.has(key)) selected.add(index);
    });
    state.selectedIndices = selected;
    state.selectedIndex = selected.size ? [...selected][0] : null;
  }

  function sortNotesKeepSelection() {
    const signature = selectionSignature(state.notes, state.selectedIndices);
    state.notes.sort((a, b) => a.start - b.start || a.note - b.note);
    restoreSelection(signature);
  }

  function renderKeyboard() {
    if (!keyboard) return;
    keyboard.innerHTML = "";
    for (let note = HIGH_NOTE; note >= LOW_NOTE; note -= 1) {
      const key = document.createElement("div");
      key.className = `midi-key${[1, 3, 6, 8, 10].includes(note % 12) ? " is-black" : ""}`;
      key.textContent = note % 12 === 0 ? noteName(note) : "";
      keyboard.appendChild(key);
    }
  }

  function renderSnapshots() {
    if (!snapshotRoot) return;
    snapshotRoot.innerHTML = "";
    state.snapshots.forEach((snapshot, slotIndex) => {
      const button = document.createElement("button");
      button.className = `snapshot-slot${snapshot ? " is-saved" : ""}`;
      button.type = "button";
      button.textContent = String(slotIndex + 1);
      button.title = snapshot
        ? `Load synth snapshot ${slotIndex + 1}. Shift-click overwrites. Alt-click clears.`
        : `Save synth snapshot ${slotIndex + 1}`;
      button.addEventListener("click", (event) => {
        if (event.altKey) {
          state.snapshots[slotIndex] = null;
          writeStoredSynthSnapshots(state.snapshots);
          renderSnapshots();
          setStatus(`Synth snapshot ${slotIndex + 1} cleared.`);
          return;
        }
        if (!state.snapshots[slotIndex] || event.shiftKey) {
          state.snapshots[slotIndex] = createSynthSnapshot();
          writeStoredSynthSnapshots(state.snapshots);
          renderSnapshots();
          setStatus(`Synth snapshot ${slotIndex + 1} saved.`);
          return;
        }
        applySynthSnapshot(state.snapshots[slotIndex]);
      });
      snapshotRoot.appendChild(button);
    });
  }

  function renderNotes() {
    if (!pianoRoll || !notesList) return;
    pianoRoll.innerHTML = "";
    if (ruler) ruler.innerHTML = "";
    if (velocityLane) velocityLane.innerHTML = "";
    notesList.innerHTML = "";
    const maxEnd = timelineLength();
    const snapPercent = (snapGrid() / maxEnd) * 100;
    const barPercent = (secondsPerBar(bpmInput?.value) / maxEnd) * 100;
    pianoRoll.style.setProperty("--snap-width", `${snapPercent}%`);
    pianoRoll.style.setProperty("--bar-width", `${barPercent}%`);
    velocityLane?.style.setProperty("--snap-width", `${snapPercent}%`);
    velocityLane?.style.setProperty("--bar-width", `${barPercent}%`);

    if (ruler) {
      const totalBeats = timelineBars() * BEATS_PER_BAR;
      const loopRange = document.createElement("div");
      loopRange.className = "midi-loop-range";
      loopRange.style.left = `${(loopStartSeconds() / maxEnd) * 100}%`;
      loopRange.style.width = `${((loopEndSeconds() - loopStartSeconds()) / maxEnd) * 100}%`;
      const startHandle = document.createElement("div");
      startHandle.className = "midi-loop-handle is-start";
      startHandle.dataset.loopHandle = "start";
      const endHandle = document.createElement("div");
      endHandle.className = "midi-loop-handle is-end";
      endHandle.dataset.loopHandle = "end";
      loopRange.append(startHandle, endHandle);
      bindLoopRange(loopRange);
      ruler.appendChild(loopRange);
      for (let beat = 0; beat <= totalBeats; beat += 1) {
        const bar = Math.floor(beat / BEATS_PER_BAR) + 1;
        const beatInBar = beat % BEATS_PER_BAR;
        const marker = document.createElement("span");
        marker.className = beatInBar === 0 ? "is-bar" : "is-beat";
        marker.style.left = `${(beat / totalBeats) * 100}%`;
        marker.textContent = beatInBar === 0 ? String(bar) : `${bar}.${beatInBar + 1}`;
        ruler.appendChild(marker);
      }
    }
    updateClipPanel();

    for (let note = HIGH_NOTE; note >= LOW_NOTE; note -= 1) {
      const row = document.createElement("div");
      row.className = "piano-row";
      pianoRoll.appendChild(row);
    }

    state.notes.forEach((event, index) => {
      const noteRange = HIGH_NOTE - LOW_NOTE;
      const top = ((HIGH_NOTE - event.note) / noteRange) * 100;
      const left = (event.start / maxEnd) * 100;
      const width = Math.max(1.2, (event.duration / maxEnd) * 100);
      const block = document.createElement("button");
      block.className = `midi-note-block${state.selectedIndices.has(index) ? " is-selected" : ""}`;
      block.type = "button";
      block.dataset.index = String(index);
      block.style.top = `${top}%`;
      block.style.left = `${left}%`;
      block.style.width = `${width}%`;
      block.textContent = noteName(event.note);
      block.title = "Drag moves note. Drag right edge resizes. Alt-click removes.";
      const handle = document.createElement("span");
      handle.className = "midi-note-resize";
      block.appendChild(handle);
      block.addEventListener("click", (clickEvent) => {
        selectSingle(index);
        if (!clickEvent.altKey && state.tool !== "erase") return;
        state.notes.splice(index, 1);
        clearSelection();
        renderNotes();
      });
      block.addEventListener("pointerdown", (pointerEvent) => {
        if (pointerEvent.altKey || state.tool === "erase") return;
        if (!state.selectedIndices.has(index)) {
          selectSingle(index);
        } else {
          state.selectedIndex = index;
          updateInspector();
        }
        if (state.tool !== "select") return;
        pointerEvent.preventDefault();
        const rect = pianoRoll.getBoundingClientRect();
        const startX = pointerEvent.clientX;
        const startY = pointerEvent.clientY;
        const original = { ...event };
        const groupOriginals = [...state.selectedIndices].map((selectedIndex) => ({
          index: selectedIndex,
          note: state.notes[selectedIndex].note,
          start: state.notes[selectedIndex].start,
        }));
        const resizing = pointerEvent.target.closest(".midi-note-resize");
        block.setPointerCapture?.(pointerEvent.pointerId);

        function move(moveEvent) {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          const secondsPerPixel = maxEnd / Math.max(1, rect.width);
          if (resizing) {
            event.duration = Math.max(snapGrid(), snapTime(original.duration + dx * secondsPerPixel, snapGrid()));
            clampNoteToTimeline(event);
          } else {
            const notePerPixel = (HIGH_NOTE - LOW_NOTE) / Math.max(1, rect.height);
            const timeDelta = snapTime(original.start + dx * secondsPerPixel, snapGrid()) - original.start;
            const noteDelta = Math.round(-dy * notePerPixel);
            groupOriginals.forEach((item) => {
              const target = state.notes[item.index];
              if (!target) return;
              target.start = Math.max(0, item.start + timeDelta);
              target.note = clamp(item.note + noteDelta, LOW_NOTE, HIGH_NOTE);
              clampNoteToTimeline(target);
            });
          }
          renderNotes();
          updateInspector();
        }

        function up() {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        }

        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      });
      pianoRoll.appendChild(block);

      const item = document.createElement("button");
      item.className = `midi-note-item${state.selectedIndices.has(index) ? " is-selected" : ""}`;
      item.type = "button";
      item.textContent = `${noteName(event.note)}  ${formatBarsBeats(event.start, bpmInput?.value)}  len ${formatBarsBeats(event.duration, bpmInput?.value)}`;
      item.addEventListener("click", () => {
        selectSingle(index);
        playSingleNote(event);
        renderNotes();
      });
      notesList.appendChild(item);

      if (velocityLane) {
        const velocity = document.createElement("button");
        velocity.className = `velocity-bar${state.selectedIndices.has(index) ? " is-selected" : ""}`;
        velocity.type = "button";
        velocity.style.left = `${left}%`;
        velocity.style.height = `${Math.max(8, (event.velocity / 127) * 100)}%`;
        velocity.title = "Drag up/down changes velocity.";
        velocity.addEventListener("pointerdown", (pointerEvent) => {
          pointerEvent.preventDefault();
          selectSingle(index);
          const rect = velocityLane.getBoundingClientRect();
          function move(moveEvent) {
            const amount = 1 - clamp((moveEvent.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
            event.velocity = Math.round(clamp(amount * 127, 1, 127));
            renderNotes();
            updateInspector();
          }
          function up() {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
          }
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
          move(pointerEvent);
        });
        velocityLane.appendChild(velocity);
      }
    });
    updateInspector();
  }

  function playSingleNote(event, delay = 0) {
    ensureAudio();
    window.setTimeout(() => {
      const voice = createVoice(state.context, state.context.destination, event.note, event.velocity, preset());
      window.setTimeout(() => voice.stop(), Math.max(1, event.duration * 1000));
    }, Math.max(0, delay * 1000));
  }

  function noteFromPointer(pointerEvent) {
    const rect = pianoRoll.getBoundingClientRect();
    const noteRange = HIGH_NOTE - LOW_NOTE;
    const start = snapTime(((pointerEvent.clientX - rect.left) / Math.max(1, rect.width)) * timelineLength(), snapGrid());
    const note = clamp(Math.round(HIGH_NOTE - ((pointerEvent.clientY - rect.top) / Math.max(1, rect.height)) * noteRange), LOW_NOTE, HIGH_NOTE);
    return { note, start };
  }

  function addNoteFromPointer(pointerEvent) {
    const { note, start } = noteFromPointer(pointerEvent);
    state.notes.push({
      note,
      velocity: 100,
      start,
      duration: snapGrid(),
    });
    state.notes.sort((a, b) => a.start - b.start || a.note - b.note);
    state.selectedIndex = state.notes.findIndex((item) => item.note === note && item.start === start);
    state.selectedIndices = new Set([state.selectedIndex]);
    renderNotes();
  }

  function selectNotesInRect(selectionRect) {
    const maxEnd = timelineLength();
    const noteRange = HIGH_NOTE - LOW_NOTE;
    const selected = new Set();
    state.notes.forEach((event, index) => {
      const noteTop = ((HIGH_NOTE - event.note) / noteRange) * selectionRect.hostHeight;
      const noteLeft = (event.start / maxEnd) * selectionRect.hostWidth;
      const noteWidth = Math.max(22, (event.duration / maxEnd) * selectionRect.hostWidth);
      const noteHeight = selectionRect.hostHeight * 0.0205;
      const overlaps = noteLeft < selectionRect.right
        && noteLeft + noteWidth > selectionRect.left
        && noteTop < selectionRect.bottom
        && noteTop + noteHeight > selectionRect.top;
      if (overlaps) selected.add(index);
    });
    state.selectedIndices = selected;
    state.selectedIndex = selected.size ? [...selected][0] : null;
    setStatus(selected.size ? `${selected.size} MIDI notes selected.` : "No MIDI notes selected.");
    renderNotes();
  }

  function nudgeSelection({ time = 0, pitch = 0 }) {
    if (!state.selectedIndices.size) return;
    state.selectedIndices.forEach((index) => {
      const event = state.notes[index];
      if (!event) return;
      event.start = Math.max(0, event.start + time);
      event.note = clamp(event.note + pitch, LOW_NOTE, HIGH_NOTE);
      clampNoteToTimeline(event);
    });
    sortNotesKeepSelection();
    renderNotes();
  }

  function noteOn(note, velocity) {
    ensureAudio();
    if (shouldPlay()) {
      const voice = createVoice(state.context, state.context.destination, note, velocity, preset());
      const voices = state.activeVoices.get(note) || [];
      voices.push(voice);
      state.activeVoices.set(note, voices);
    }
    if (state.recording) {
      const activeEvents = state.activeNotes.get(note) || [];
      activeEvents.push({
        note,
        velocity,
        start: currentTransportPosition(),
      });
      state.activeNotes.set(note, activeEvents);
    }
  }

  function noteOff(note) {
    const voices = state.activeVoices.get(note) || [];
    const voice = voices.shift();
    voice?.stop();
    if (voices.length) {
      state.activeVoices.set(note, voices);
    } else {
      state.activeVoices.delete(note);
    }
    if (!state.recording || !state.activeNotes.has(note)) return;
    const activeEvents = state.activeNotes.get(note) || [];
    const started = activeEvents.shift();
    if (activeEvents.length) {
      state.activeNotes.set(note, activeEvents);
    } else {
      state.activeNotes.delete(note);
    }
    if (!started) return;
    const end = currentTransportPosition();
    const loopStart = loopStartSeconds();
    const loopEnd = loopEndSeconds();
    const duration = end >= started.start ? end - started.start : (loopEnd - started.start) + (end - loopStart);
    state.notes.push(clampNoteToTimeline({
      note,
      velocity: started.velocity,
      start: snapTime(started.start, snapGrid()),
      duration: Math.max(snapGrid(), snapTime(duration, snapGrid())),
    }));
    renderNotes();
  }

  function handleMidiMessage(message) {
    const [statusByte, note, velocity] = message.data;
    const command = statusByte & 0xf0;
    if (command === 0x90 && velocity > 0) noteOn(note, velocity);
    if (command === 0x80 || (command === 0x90 && velocity === 0)) noteOff(note);
  }

  function bindInput() {
    if (!state.midiAccess) return;
    [...state.midiAccess.inputs.values()].forEach((input) => {
      input.onmidimessage = input.id === state.selectedInputId ? handleMidiMessage : null;
    });
  }

  function refreshInputs() {
    if (!inputSelect || !state.midiAccess) return;
    inputSelect.innerHTML = "";
    const inputs = [...state.midiAccess.inputs.values()];
    inputSelect.appendChild(new Option(inputs.length ? "Choose input" : "No MIDI input", ""));
    inputs.forEach((input) => inputSelect.appendChild(new Option(input.name, input.id)));
    if (inputs.length && !inputs.some((input) => input.id === state.selectedInputId)) {
      state.selectedInputId = inputs[0].id;
    }
    inputSelect.value = state.selectedInputId;
    bindInput();
    setStatus(state.selectedInputId
      ? `MIDI input ready: ${inputSelect.selectedOptions[0]?.textContent || "selected input"}`
      : "No MIDI input found. Check cable, power, DAW/MPC exclusive access, then press Refresh.");
  }

  async function connectMidi() {
    if (!navigator.requestMIDIAccess) {
      setStatus("WebMIDI is not available in this browser.");
      return;
    }
    setStatus("Requesting MIDI access...");
    try {
      state.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      state.midiAccess.onstatechange = refreshInputs;
      refreshInputs();
    } catch (error) {
      console.error(error);
      setStatus(`MIDI access denied or blocked: ${error?.message || error?.name || "unknown error"}`);
    }
  }

  function toggleRecord() {
    ensureAudio();
    state.recording = !state.recording;
    recordButton?.classList.toggle("is-active", state.recording);
    root.classList.toggle("is-armed", state.recording);
    if (state.recording) {
      state.recordStartMs = performance.now();
      state.activeNotes.clear();
      if (!state.overdub) {
        const loopStart = loopStartSeconds();
        const loopEnd = loopEndSeconds();
        state.notes = state.notes.filter((event) => event.start < loopStart || event.start >= loopEnd);
        clearSelection();
        renderNotes();
      }
      setStatus(state.overdub ? "Overdub recording MIDI..." : "Recording MIDI. Loop range replaced.");
    } else {
      [...state.activeNotes.entries()].forEach(([note, activeEvents]) => {
        while (activeEvents.length) noteOff(note);
      });
      setStatus(`${state.notes.length} MIDI notes recorded.`);
    }
  }

  function toggleOverdub() {
    state.overdub = !state.overdub;
    overdubButton?.classList.toggle("is-active", state.overdub);
    overdubButton?.setAttribute("aria-pressed", String(state.overdub));
    setStatus(state.overdub ? "Overdub on. Recording will add notes." : "Overdub off. Recording replaces loop range.");
  }

  function stopPlaybackVoices() {
    state.playbackVoices.forEach((voice) => voice.stop(state.context?.currentTime || undefined, true));
    state.playbackVoices.clear();
  }

  function stopActiveVoicesHard() {
    state.activeVoices.forEach((voices) => {
      voices.forEach((voice) => voice.stop(state.context?.currentTime || undefined, true));
    });
    state.activeVoices.clear();
  }

  function clearPlayback() {
    state.playbackTimers.forEach((timer) => window.clearTimeout(timer));
    state.playbackTimers = [];
    window.clearTimeout(state.loopTimer);
    state.loopTimer = null;
    stopPlaybackVoices();
    stopPlayhead();
  }

  function playRecorded() {
    ensureAudio();
    clearPlayback();
    if (!state.notes.length || state.externalSync) return;
    const cycle = state.playbackCycle;
    const loopStart = loopStartSeconds();
    const loopEnd = loopEndSeconds();
    const loopLength = loopLengthSeconds();
    state.notes
      .filter((event) => event.start < loopEnd && event.start + event.duration > loopStart)
      .forEach((event) => {
        const noteOnTimer = window.setTimeout(() => {
          if (!state.playing || state.playbackCycle !== cycle) return;
          if (!shouldPlay()) return;
          const voice = createVoice(state.context, state.context.destination, event.note, event.velocity, preset());
          state.playbackVoices.add(voice);
          const clippedDuration = Math.min(event.duration, loopEnd - Math.max(event.start, loopStart));
          const noteOffTimer = window.setTimeout(() => {
            if (state.playbackCycle === cycle) voice.stop();
            state.playbackVoices.delete(voice);
          }, Math.max(1, Math.max(snapGrid() * 0.5, clippedDuration) * 1000));
          state.playbackTimers.push(noteOffTimer);
        }, Math.max(0, event.start - loopStart) * 1000);
        state.playbackTimers.push(noteOnTimer);
      });
    state.loopTimer = window.setTimeout(() => {
      if (state.playing && state.playbackCycle === cycle) playRecorded();
    }, loopLength * 1000);
  }

  function stopPlayback() {
    state.playing = false;
    state.externalSync = false;
    state.playbackCycle += 1;
    clearPlayback();
    stopActiveVoicesHard();
    if (playButton) {
      playButton.textContent = "▶ Play";
      playButton.classList.remove("is-active");
    }
    setStatus("MIDI loop stopped.");
  }

  function startPlayback() {
    if (state.playing) return;
    ensureAudio();
    state.externalSync = false;
    state.playing = true;
    state.playbackCycle += 1;
    state.playbackStartedAt = state.context?.currentTime || 0;
    if (playButton) {
      playButton.textContent = "■ Stop";
      playButton.classList.add("is-active");
    }
    setStatus(state.notes.length ? "MIDI loop playing." : "MIDI playhead running. No notes in clip.");
    playRecorded();
    startPlayhead();
  }

  function startSyncedPlayback() {
    ensureAudio();
    if (state.playing && state.externalSync) return;
    state.playing = true;
    state.externalSync = true;
    state.playbackCycle += 1;
    clearPlayback();
    if (playButton) {
      playButton.textContent = "■ Stop";
      playButton.classList.add("is-active");
    }
    setStatus(state.notes.length ? "MIDI synced to master clock." : "MIDI playhead synced. No notes in clip.");
    startPlayhead();
  }

  function eventInClockWindow(eventStart, windowStart, windowEnd, loopStart, loopEnd) {
    if (windowEnd <= loopEnd) return eventStart >= windowStart && eventStart < windowEnd;
    return (eventStart >= windowStart && eventStart < loopEnd) || (eventStart >= loopStart && eventStart < (loopStart + (windowEnd - loopEnd)));
  }

  function clockStep(_step, options = {}) {
    if (!state.playing || !state.externalSync) return;
    ensureAudio();
    const stepSeconds = Number(options.stepSeconds || snapGrid());
    const loopStart = loopStartSeconds();
    const loopEnd = loopEndSeconds();
    const loopLength = loopEnd - loopStart;
    const absoluteStep = Number(options.absoluteStep || 0);
    const stepPosition = loopStart + ((absoluteStep * stepSeconds) % loopLength);
    const windowStart = stepPosition;
    const windowEnd = stepPosition + stepSeconds;
    const scheduledTime = Number(options.scheduledTime || state.context.currentTime);
    const clockUpdateDelay = Math.max(0, scheduledTime - state.context.currentTime);
    const clockTimer = window.setTimeout(() => {
      if (!state.playing || !state.externalSync) return;
      state.clockLoopPosition = stepPosition;
      state.clockUpdatedAt = scheduledTime;
      state.clockStepSeconds = stepSeconds;
    }, clockUpdateDelay * 1000);
    state.playbackTimers.push(clockTimer);
    state.clockStepSeconds = stepSeconds;

    state.notes
      .filter((event) => eventInClockWindow(event.start, windowStart, windowEnd, loopStart, loopEnd))
      .forEach((event) => {
        const rawOffset = event.start >= windowStart ? event.start - windowStart : (loopEnd - windowStart) + (event.start - loopStart);
        const delay = Math.max(0, rawOffset + Number(options.delay || 0));
        const duration = Math.max(snapGrid() * 0.5, Math.min(event.duration, loopEnd - event.start));
        const noteOnTimer = window.setTimeout(() => {
          if (!state.playing || !state.externalSync) return;
          if (!shouldPlay()) return;
          const voice = createVoice(state.context, state.context.destination, event.note, event.velocity, preset());
          state.playbackVoices.add(voice);
          const noteOffTimer = window.setTimeout(() => {
            voice.stop();
            state.playbackVoices.delete(voice);
          }, Math.max(1, duration * 1000));
          state.playbackTimers.push(noteOffTimer);
        }, Math.max(0, delay * 1000));
        state.playbackTimers.push(noteOnTimer);
      });
  }

  function togglePlayback() {
    if (state.playing) {
      stopPlayback();
      return;
    }
    startPlayback();
  }

  function quantizeNotes() {
    state.notes = state.notes.map((event) => ({
      ...event,
      start: snapTime(event.start, snapGrid()),
      duration: Math.max(snapGrid(), snapTime(event.duration, snapGrid())),
    })).map(clampNoteToTimeline);
    sortNotesKeepSelection();
    renderNotes();
  }

  function scaleNote(rootNote, intervals, degree, octave = 0) {
    const scaleSize = intervals.length;
    const normalizedDegree = ((degree % scaleSize) + scaleSize) % scaleSize;
    const octaveOffset = Math.floor(degree / scaleSize) + octave;
    return rootNote + intervals[normalizedDegree] + octaveOffset * 12;
  }

  function generateMidiPhrase() {
    const { rootNote, scaleName, intervals } = harmonicContext();
    const grid = snapGrid();
    const bar = secondsPerBar(bpmInput?.value);
    const loopStart = loopStartSeconds();
    const loopEnd = loopEndSeconds();
    const selectedProgram = Number(programSelect?.value || 0);
    const isBassSound = selectedProgram === 33 || selectedProgram === 38;
    const isPadSound = [48, 52, 88].includes(selectedProgram);
    const phraseLength = Math.max(grid, loopEnd - loopStart);
    const phraseNotes = [];
    const motifs = [
      [0, 2, 4, 2, 0, 3, 4, 5],
      [0, 4, 2, 5, 4, 2, 1, 0],
      [0, 1, 2, 4, 2, 0, 5, 4],
      [0, 2, 3, 5, 4, 2, 0, 2],
    ];
    const motif = choose(motifs);
    const baseOctave = isBassSound ? 0 : isPadSound ? 3 : 2;
    const root = isBassSound ? rootNote : rootNote + 12;

    for (let position = 0; position < phraseLength - grid / 2; position += grid) {
      const stepIndex = Math.round(position / grid);
      const beatIndex = Math.floor(position / (bar / BEATS_PER_BAR));
      const strongBeat = stepIndex % 4 === 0;
      const shouldPlay = isPadSound ? stepIndex % 8 === 0 : strongBeat || chance(isBassSound ? 0.38 : 0.68);
      if (!shouldPlay) continue;

      const degree = strongBeat
        ? choose([0, 0, 2, 4])
        : motif[stepIndex % motif.length];
      const velocity = strongBeat ? 108 : Math.round(74 + Math.random() * 28);
      const duration = isPadSound
        ? Math.min(bar, phraseLength - position)
        : Math.min(grid * choose([1, 1, 2]), phraseLength - position);

      if (isPadSound) {
        const chordDegrees = scaleName === "major" ? [0, 2, 4] : [0, 2, 4];
        chordDegrees.forEach((offset, chordIndex) => {
          phraseNotes.push(clampNoteToTimeline({
            note: clamp(scaleNote(root, intervals, degree + offset, baseOctave), LOW_NOTE, HIGH_NOTE),
            velocity: velocity - chordIndex * 8,
            start: loopStart + position,
            duration,
          }));
        });
        continue;
      }

      phraseNotes.push(clampNoteToTimeline({
        note: clamp(scaleNote(root, intervals, degree, baseOctave + (beatIndex > 3 && !isBassSound && chance(0.34) ? 1 : 0)), LOW_NOTE, HIGH_NOTE),
        velocity,
        start: loopStart + position,
        duration,
      }));
    }

    if (!phraseNotes.length) {
      phraseNotes.push(clampNoteToTimeline({
        note: clamp(scaleNote(root, intervals, 0, baseOctave), LOW_NOTE, HIGH_NOTE),
        velocity: 104,
        start: loopStart,
        duration: Math.min(bar, phraseLength),
      }));
    }

    state.notes = phraseNotes;
    state.selectedIndices.clear();
    state.selectedIndex = null;
    sortNotesKeepSelection();
    renderNotes();
    setStatus(`Generated ${phraseNotes.length} MIDI notes in ${scaleName}.`);
  }

  function init() {
    clampLoopControls();
    updateZoom();
    updatePerformanceButtons();
    renderKeyboard();
    renderSnapshots();
    renderNotes();
    muteButton?.addEventListener("click", () => {
      performanceState.muted = !performanceState.muted;
      if (performanceState.muted) {
        stopActiveVoicesHard();
        stopPlaybackVoices();
      }
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    soloButton?.addEventListener("click", () => {
      performanceState.solo = !performanceState.solo;
      updatePerformanceButtons();
      window.dispatchEvent(new CustomEvent("moduleperformancechange"));
    });
    toolButtons.forEach((button) => {
      button.addEventListener("click", () => setTool(button.dataset.tool));
    });
    pianoRoll?.addEventListener("click", (event) => {
      if (event.target.closest(".midi-note-block")) return;
      if (state.tool !== "draw") return;
      addNoteFromPointer(event);
    });
    pianoRoll?.addEventListener("pointerdown", (event) => {
      if (state.tool !== "select" || event.target.closest(".midi-note-block")) return;
      event.preventDefault();
      const rect = pianoRoll.getBoundingClientRect();
      const startX = event.clientX;
      const startY = event.clientY;
      const box = document.createElement("div");
      box.className = "midi-selection-box";
      pianoRoll.appendChild(box);

      function draw(moveEvent) {
        const left = Math.min(startX, moveEvent.clientX) - rect.left;
        const top = Math.min(startY, moveEvent.clientY) - rect.top;
        const width = Math.abs(moveEvent.clientX - startX);
        const height = Math.abs(moveEvent.clientY - startY);
        box.style.left = `${left}px`;
        box.style.top = `${top}px`;
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
      }

      function up(upEvent) {
        const left = Math.min(startX, upEvent.clientX) - rect.left;
        const top = Math.min(startY, upEvent.clientY) - rect.top;
        const right = Math.max(startX, upEvent.clientX) - rect.left;
        const bottom = Math.max(startY, upEvent.clientY) - rect.top;
        box.remove();
        window.removeEventListener("pointermove", draw);
        window.removeEventListener("pointerup", up);
        if (Math.abs(right - left) < 4 && Math.abs(bottom - top) < 4) {
          clearSelection();
          renderNotes();
          return;
        }
        selectNotesInRect({
          left,
          top,
          right,
          bottom,
          hostWidth: rect.width,
          hostHeight: rect.height,
        });
      }

      window.addEventListener("pointermove", draw);
      window.addEventListener("pointerup", up);
      draw(event);
    });
    pianoRoll?.addEventListener("dblclick", (event) => {
      if (event.target.closest(".midi-note-block")) return;
      if (state.tool === "erase") return;
      addNoteFromPointer(event);
    });
    connectButton?.addEventListener("click", connectMidi);
    refreshButton?.addEventListener("click", () => {
      if (state.midiAccess) {
        refreshInputs();
      } else {
        connectMidi();
      }
    });
    recordButton?.addEventListener("click", toggleRecord);
    overdubButton?.addEventListener("click", toggleOverdub);
    playButton?.addEventListener("click", togglePlayback);
    clearButton?.addEventListener("click", () => {
      state.notes = [];
      state.activeNotes.clear();
      renderNotes();
      setStatus("MIDI notes cleared.");
    });
    generateButton?.addEventListener("click", generateMidiPhrase);
    quantizeButton?.addEventListener("click", quantizeNotes);
    [barsInput, loopStartInput, loopEndInput, snapSelect, bpmInput].forEach((control) => {
      control?.addEventListener("change", () => {
        clampLoopControls();
        state.notes.forEach(clampNoteToTimeline);
        renderNotes();
        resyncAfterTimelineChange();
      });
    });
    [zoomSelect, vzoomSelect].forEach((control) => control?.addEventListener("change", () => {
      updateZoom();
      renderNotes();
    }));
    inputSelect?.addEventListener("change", () => {
      state.selectedInputId = inputSelect.value;
      bindInput();
    });
    window.addEventListener("keydown", (event) => {
      if (!state.selectedIndices.size) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      if (event.target?.matches?.("input, select, textarea")) return;
      event.preventDefault();
      const step = snapGrid() * (event.shiftKey ? 4 : 1);
      if (event.key === "ArrowLeft") nudgeSelection({ time: -step });
      if (event.key === "ArrowRight") nudgeSelection({ time: step });
      if (event.key === "ArrowUp") nudgeSelection({ pitch: event.shiftKey ? 12 : 1 });
      if (event.key === "ArrowDown") nudgeSelection({ pitch: event.shiftKey ? -12 : -1 });
    });
  }

  return {
    init,
    play: startPlayback,
    playSynced: startSyncedPlayback,
    clockStep,
    silence: () => {
      stopActiveVoicesHard();
      stopPlaybackVoices();
    },
    stop: stopPlayback,
    isPlaying: () => state.playing,
    hasNotes: () => state.notes.length > 0,
  };
}
