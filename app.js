import { createAudioEngine } from "./modules/audio-engine.js?v=drumcut-knob1";
import { createBassModule } from "./modules/bass-module.js?v=drumcut-knob1";
import { createKitStorage } from "./modules/kit-storage.js?v=drumcut-knob1";
import { createMixModule } from "./modules/mix-module.js?v=drumcut-knob1";
import { createSequencer } from "./modules/sequencer.js?v=balance-dblclick1";
import { createSynthModule } from "./modules/synth-module.js?v=drumcut-knob1";

const audioEngine = createAudioEngine();
const modulePerformance = {
  drums: { muted: false, solo: false },
  bass: { muted: false, solo: false },
  synth: { muted: false, solo: false },
};

function hasModuleSolo() {
  return modulePerformance.drums.solo || modulePerformance.bass.solo || modulePerformance.synth.solo;
}

function moduleCanPlay(name) {
  const moduleState = modulePerformance[name];
  if (!moduleState || moduleState.muted) return false;
  return !hasModuleSolo() || moduleState.solo;
}

const bassModule = createBassModule({
  root: document.querySelector("#bassModule"),
  bpmInput: document.querySelector("#bpmInput"),
  audioContext: audioEngine.context,
  performanceState: modulePerformance.bass,
  shouldPlay: () => moduleCanPlay("bass"),
});

const synthModule = createSynthModule({
  root: document.querySelector("#synthModule"),
  audioContext: audioEngine.context,
  bpmInput: document.querySelector("#bpmInput"),
  performanceState: modulePerformance.synth,
  shouldPlay: () => moduleCanPlay("synth"),
  bassContextProvider: () => bassModule.getPatternContext?.(),
});

window.addEventListener("moduleperformancechange", () => {
  if (!moduleCanPlay("drums")) sequencer.silence?.();
  if (!moduleCanPlay("bass")) bassModule.silence?.();
  if (!moduleCanPlay("synth")) synthModule.silence?.();
});

const sequencer = createSequencer({
  trackList: document.querySelector("#trackList"),
  playButton: document.querySelector("#playButton"),
  stopButton: document.querySelector("#stopButton"),
  bpmInput: document.querySelector("#bpmInput"),
  swingSelect: document.querySelector("#swingSelect"),
  densityInput: document.querySelector("#densityInput"),
  autoFillSelect: document.querySelector("#autoFillSelect"),
  drawQuantizeSelect: document.querySelector("#drumDrawQuantize"),
  inspectorName: document.querySelector("#drumInspectorName"),
  inspectorSample: document.querySelector("#drumInspectorSample"),
  inspectorPlayButton: document.querySelector("#drumInspectorPlay"),
  inspectorWaveform: document.querySelector("#drumInspectorWaveform"),
  inspectorEnvelopeReadout: document.querySelector("#drumEnvelopeReadout"),
  inspectorDecayLogButton: document.querySelector("#drumDecayLogButton"),
  inspectorDecayLinButton: document.querySelector("#drumDecayLinButton"),
  inspectorDecayExpButton: document.querySelector("#drumDecayExpButton"),
  inspectorStartInput: null,
  inspectorAttackInput: null,
  inspectorHoldInput: null,
  inspectorDecayInput: null,
  inspectorBalanceInput: document.querySelector("#drumBalanceInput"),
  inspectorBalanceValue: document.querySelector("#drumBalanceValue"),
  inspectorInsertToneInput: document.querySelector("#drumInsertToneInput"),
  inspectorInsertDriveInput: document.querySelector("#drumInsertDriveInput"),
  inspectorInsertPunchInput: document.querySelector("#drumInsertPunchInput"),
  inspectorLevelInput: document.querySelector("#drumLevelInput"),
  inspectorLevelValue: document.querySelector("#drumLevelValue"),
  inspectorMeter: document.querySelector("#drumInspectorMeter"),
  inspectorLfoAmountInput: document.querySelector("#drumLfoAmountInput"),
  inspectorLfoTargetSelect: document.querySelector("#drumLfoTargetSelect"),
  inspectorLfoRateSelect: document.querySelector("#drumLfoRateSelect"),
  globalSnapshotRoot: document.querySelector("#globalDrumSnapshots"),
  stepPageButtons: [...document.querySelectorAll(".page-button")],
  rulerSteps: document.querySelector(".ruler-steps"),
  audioEngine,
  performanceState: modulePerformance.drums,
  shouldPlay: () => moduleCanPlay("drums"),
  onStep: (step, options) => {
    bassModule.triggerStep(step, options);
    synthModule.clockStep(step, options);
  },
  onPlay: () => synthModule.playSynced(),
  onStop: () => {
    bassModule.reset();
    synthModule.stop();
  },
  onTransitionState: (active) => setTransitionActive(active),
});

const kitStorage = createKitStorage();
const densityInput = document.querySelector("#densityInput");
const densityValue = document.querySelector("#densityValue");
const kitSaveForm = document.querySelector("#kitSaveForm");
const kitNameInput = document.querySelector("#kitNameInput");
const kitSelect = document.querySelector("#kitSelect");
const kitLoadButton = document.querySelector("#kitLoadButton");
const kitFolderButton = document.querySelector("#kitFolderButton");
const kitDeleteButton = document.querySelector("#kitDeleteButton");
const kitExportButton = document.querySelector("#kitExportButton");
const kitImportButton = document.querySelector("#kitImportButton");
const kitImportInput = document.querySelector("#kitImportInput");
const kitStatus = document.querySelector("#kitStatus");
const projectSaveForm = document.querySelector("#projectSaveForm");
const projectNameInput = document.querySelector("#projectNameInput");
const projectSelect = document.querySelector("#projectSelect");
const projectLoadButton = document.querySelector("#projectLoadButton");
const projectFolderButton = document.querySelector("#projectFolderButton");
const projectDuplicateButton = document.querySelector("#projectDuplicateButton");
const projectDeleteButton = document.querySelector("#projectDeleteButton");
const sequenceExportButton = document.querySelector("#sequenceExportButton");
const projectStatus = document.querySelector("#projectStatus");
const muteResetButton = document.querySelector("#muteResetButton");
const soloResetButton = document.querySelector("#soloResetButton");
const uiModeButton = document.querySelector("#uiModeButton");
const breakToggleButton = document.querySelector("#breakToggleButton");
const transitionButton = document.querySelector("#transitionButton");
const transitionSweepInput = document.querySelector("#transitionSweepInput");
const transitionLevelInput = document.querySelector("#transitionLevelInput");
const transitionSampleSlots = [...document.querySelectorAll(".transition-sample-drop")];
const drumCutoffInput = document.querySelector("#drumCutoffInput");
const drumCutoffValue = document.querySelector("#drumCutoffValue");
const moduleNavButtons = [...document.querySelectorAll(".module-nav-button")];
const appPages = [...document.querySelectorAll(".app-page")];
let kitDirectoryHandle = null;
let projectDirectoryHandle = null;
const transitionSamples = Array.from({ length: 4 }, () => ({ buffer: null, name: "" }));
let breakEnabled = true;
const transitionSampleInputs = transitionSamples.map(() => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "audio/*";
  return input;
});

const UI_MODE_STORAGE_KEY = "marquis-mpc-ui-mode";

const mixModule = createMixModule({ root: document.querySelector("#mixModule") });

function drumCutoffFrequency(value) {
  const normalized = Math.max(0, Math.min(100, Number(value || 0))) / 100;
  return 220 * (20000 / 220) ** normalized;
}

function formatDrumCutoff(value) {
  const frequency = drumCutoffFrequency(value);
  if (frequency >= 10000) return `${Math.round(frequency / 1000)}k`;
  if (frequency >= 1000) return `${(frequency / 1000).toFixed(1)}k`;
  return `${Math.round(frequency)}`;
}

function updateDrumCutoff(value) {
  const normalized = Math.max(0, Math.min(100, Number(value || 0)));
  const angle = -135 + normalized * 2.7;
  const frameY = `${Math.round(normalized) * -58}px`;
  audioEngine.setDrumCutoff?.(normalized);
  drumCutoffValue.textContent = formatDrumCutoff(normalized);
  drumCutoffInput?.style.setProperty("--fader-fill", `${normalized}%`);
  drumCutoffInput?.closest(".drum-cutoff-control")?.style.setProperty("--knob-angle", `${angle}deg`);
  drumCutoffInput?.closest(".drum-cutoff-control")?.style.setProperty("--knob-frame-y", frameY);
}

function initModuleSafely(name, initFn) {
  try {
    initFn();
  } catch (error) {
    console.error(`${name} init failed.`, error);
    setProjectStatus(`${name} init failed. Check console.`);
  }
}

function flashResetButton(button) {
  button?.classList.add("is-confirmed");
  window.setTimeout(() => button?.classList.remove("is-confirmed"), 260);
}

function setTransitionActive(active) {
  transitionButton?.classList.toggle("is-active", Boolean(active));
  transitionButton?.setAttribute("aria-pressed", String(Boolean(active)));
}

function setBreakEnabled(enabled) {
  breakEnabled = Boolean(enabled);
  breakToggleButton?.classList.toggle("is-active", breakEnabled);
  breakToggleButton?.setAttribute("aria-pressed", String(breakEnabled));
  if (breakToggleButton) breakToggleButton.textContent = breakEnabled ? "Fill On" : "Fill Off";
}

function transitionDuration() {
  return Math.max(0.8, Math.min(6, Number(transitionSweepInput?.value || 2600) / 1000));
}

function transitionLevel() {
  return Math.max(0, Math.min(1, Number(transitionLevelInput?.value || 42) / 100));
}

function updateTransitionSampleSlot(index) {
  const button = transitionSampleSlots[index];
  const sample = transitionSamples[index];
  if (!button || !sample) return;
  const label = button.querySelector("span");
  const armed = Boolean(sample.buffer);
  button.classList.toggle("has-sample", armed);
  button.title = armed ? `${sample.name} - click to preview, Alt-click to clear` : `Load transition FX ${index + 1}`;
  if (label) label.textContent = armed ? (sample.name.replace(/\.[^.]+$/, "").slice(0, 10) || `FX ${index + 1}`) : `FX ${index + 1}`;
}

async function loadTransitionSample(index, file) {
  if (!file || !transitionSamples[index]) return;
  transitionSamples[index].buffer = await audioEngine.decodeFile(file);
  transitionSamples[index].name = file.name;
  updateTransitionSampleSlot(index);
  setKitStatus(`Transition FX ${index + 1} loaded: ${file.name}`);
}

function clearTransitionSample(index) {
  if (!transitionSamples[index]) return;
  transitionSamples[index] = { buffer: null, name: "" };
  if (transitionSampleInputs[index]) transitionSampleInputs[index].value = "";
  updateTransitionSampleSlot(index);
  setKitStatus(`Transition FX ${index + 1} cleared.`);
}

function resetAllMutes() {
  sequencer.resetMute?.();
  bassModule.resetMute?.();
  synthModule.resetMute?.();
  window.dispatchEvent(new CustomEvent("moduleperformancechange"));
  flashResetButton(muteResetButton);
  setKitStatus("All mute states cleared.");
}

function resetAllSolos() {
  sequencer.resetSolo?.();
  bassModule.resetSolo?.();
  synthModule.resetSolo?.();
  window.dispatchEvent(new CustomEvent("moduleperformancechange"));
  flashResetButton(soloResetButton);
  setKitStatus("All solo states cleared.");
}

function setUiMode(mode) {
  const nextMode = mode === "hardware" ? "hardware" : "logic";
  document.body.dataset.uiMode = nextMode;
  try {
    localStorage.setItem(UI_MODE_STORAGE_KEY, nextMode);
  } catch (error) {
    console.warn("Could not store UI mode.", error);
  }
  if (uiModeButton) {
    uiModeButton.textContent = nextMode === "hardware" ? "Logic UI" : "Hardware UI";
    uiModeButton.setAttribute("aria-pressed", String(nextMode === "hardware"));
  }
}

function initUiMode() {
  const requestedMode = new URLSearchParams(window.location.search).get("ui");
  if (requestedMode === "hardware" || requestedMode === "logic") {
    setUiMode(requestedMode);
    return;
  }

  let storedMode = "logic";
  try {
    storedMode = localStorage.getItem(UI_MODE_STORAGE_KEY) || "logic";
  } catch (error) {
    console.warn("Could not read UI mode.", error);
  }
  setUiMode(storedMode);
}

muteResetButton?.addEventListener("click", resetAllMutes);
soloResetButton?.addEventListener("click", resetAllSolos);
uiModeButton?.addEventListener("click", () => {
  setUiMode(document.body.dataset.uiMode === "hardware" ? "logic" : "hardware");
});
breakToggleButton?.addEventListener("click", () => {
  setBreakEnabled(!breakEnabled);
  setKitStatus(breakEnabled ? "Transition sequence fill enabled." : "Transition sequence fill disabled. FX sweep only.");
});
transitionButton?.addEventListener("click", () => {
  const level = transitionLevel();
  audioEngine.triggerTransitionNoise?.({ duration: transitionDuration(), level: level * 0.68 });
  if (breakEnabled) sequencer.triggerTransition?.();
  transitionButton.classList.add("is-triggered");
  window.setTimeout(() => transitionButton.classList.remove("is-triggered"), 360);
  setKitStatus(breakEnabled ? "Transition fill armed for the current loop." : "Transition FX sweep triggered.");
});

transitionSampleSlots.forEach((button, index) => {
  const input = transitionSampleInputs[index];
  input?.addEventListener("change", () => {
    if (input.files?.[0]) loadTransitionSample(index, input.files[0]);
  });
  button.addEventListener("click", (event) => {
    event.preventDefault();
    if (event.altKey) {
      clearTransitionSample(index);
      return;
    }
    const sample = transitionSamples[index];
    if (sample?.buffer) {
      audioEngine.triggerTransitionSample?.(sample.buffer, { level: transitionLevel() });
      setKitStatus(`Preview transition FX ${index + 1}.`);
      return;
    }
    input?.click();
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    button.addEventListener(eventName, (event) => {
      event.preventDefault();
      button.classList.add("is-dragging");
      event.dataTransfer.dropEffect = "copy";
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    button.addEventListener(eventName, (event) => {
      event.preventDefault();
      button.classList.remove("is-dragging");
    });
  });
  button.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (file) loadTransitionSample(index, file);
  });
  updateTransitionSampleSlot(index);
});

function setKitStatus(message) {
  if (kitStatus) kitStatus.textContent = message;
}

function setProjectStatus(message) {
  if (projectStatus) projectStatus.textContent = message;
}

function updateDensityValue() {
  if (densityInput && densityValue) densityValue.textContent = densityInput.value;
}

function showAppPage(pageId) {
  appPages.forEach((page) => {
    const active = page.id === pageId;
    page.hidden = !active;
    page.classList.toggle("is-active", active);
  });
  moduleNavButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.targetPage === pageId);
  });
}

async function protectBrowserStorage() {
  if (!navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return navigator.storage.persist();
  } catch (error) {
    console.warn("Persistent browser storage is unavailable.", error);
    return false;
  }
}

async function refreshKitList(selectedName = "") {
  const kits = await kitStorage.listKits();
  kitSelect.innerHTML = "";
  kitSelect.appendChild(new Option(kits.length ? "Choose kit" : "No saved kits", ""));
  kits.forEach((kit) => {
    const label = kit.savedAt
      ? `${kit.name} · ${new Date(kit.savedAt).toLocaleDateString()}`
      : kit.name;
    kitSelect.appendChild(new Option(label, kit.name));
  });
  if (selectedName && [...kitSelect.options].some((option) => option.value === selectedName)) {
    kitSelect.value = selectedName;
  }
  updateMemoryButtonStates();
}

async function refreshProjectList(selectedName = "") {
  const projects = await kitStorage.listProjects();
  projectSelect.innerHTML = "";
  projectSelect.appendChild(new Option(projects.length ? "Choose project" : "No saved projects", ""));
  projects.forEach((project) => {
    const label = project.savedAt
      ? `${project.name} · ${new Date(project.savedAt).toLocaleDateString()}`
      : project.name;
    projectSelect.appendChild(new Option(label, project.name));
  });
  if (selectedName && [...projectSelect.options].some((option) => option.value === selectedName)) {
    projectSelect.value = selectedName;
  }
  updateMemoryButtonStates();
}

function updateMemoryButtonStates() {
  const hasProject = Boolean(projectSelect?.value);
  const hasKit = Boolean(kitSelect?.value);
  [projectLoadButton, projectDuplicateButton, projectDeleteButton].forEach((button) => {
    if (button) button.disabled = !hasProject;
  });
  [kitLoadButton, kitDeleteButton, kitExportButton].forEach((button) => {
    if (button) button.disabled = !hasKit;
  });
}

async function createProjectSnapshot(name) {
  return {
    fileType: "mc-sq01-project",
    version: 1,
    name,
    createdWith: "MC-SQ01 Prototype",
    savedAt: new Date().toISOString(),
    uiMode: document.body.dataset.uiMode || "logic",
    performance: {
      bass: { ...modulePerformance.bass },
      synth: { ...modulePerformance.synth },
    },
    drums: await sequencer.getKit(),
    bass: bassModule.getSnapshot?.() || null,
    synth: synthModule.getSnapshot?.() || null,
  };
}

function downloadJsonFile(fileName, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createSequencingExport() {
  const name = String(projectNameInput?.value || projectSelect?.value || "mc-sq01-sketch").trim() || "mc-sq01-sketch";
  return {
    fileType: "mc-sq01-sequencing",
    version: 1,
    name,
    createdWith: "MC-SQ01 Prototype",
    exportedAt: new Date().toISOString(),
    timing: {
      bpm: Number(bpmInput.value || 120),
      ppq: 480,
      drumStep: "1/16",
    },
    modules: {
      drums: sequencer.getPatternExport?.() || null,
      bass: bassModule.getSnapshot?.() || null,
      synth: synthModule.getSnapshot?.() || null,
    },
  };
}

function exportSequencingData() {
  const data = createSequencingExport();
  downloadJsonFile(`${safeFileName(data.name)}.mc-seq.json`, data);
  setProjectStatus(`Sequencing exportiert: ${data.name}`);
}

async function saveProject(name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    setProjectStatus("Bitte einen Projektnamen eingeben.");
    return;
  }
  setProjectStatus(`Projekt "${cleanName}" wird gespeichert...`);
  const project = await createProjectSnapshot(cleanName);
  const savedAt = await kitStorage.saveProject(cleanName, project);
  await refreshProjectList(cleanName);
  setProjectStatus(`Projekt "${cleanName}" gespeichert · ${new Date(savedAt).toLocaleString()}`);
}

async function loadProject(name) {
  if (!name) {
    setProjectStatus("Bitte zuerst ein Projekt wählen.");
    return;
  }
  const project = await kitStorage.loadProject(name);
  if (!project) {
    setProjectStatus(`Projekt "${name}" nicht gefunden.`);
    await refreshProjectList();
    return;
  }
  sequencer.stop?.();
  await sequencer.loadKit(project.drums);
  bassModule.loadSnapshot?.(project.bass);
  synthModule.loadSnapshot?.(project.synth);
  sequencer.resetMute?.();
  sequencer.resetSolo?.();
  bassModule.resetMute?.();
  bassModule.resetSolo?.();
  synthModule.resetMute?.();
  synthModule.resetSolo?.();
  if (project.uiMode) setUiMode(project.uiMode);
  updateDensityValue();
  window.dispatchEvent(new CustomEvent("moduleperformancechange"));
  await refreshProjectList(name);
  setProjectStatus(`Projekt "${name}" geladen.`);
}

async function duplicateProject(name) {
  if (!name) {
    setProjectStatus("Bitte zuerst ein Projekt wählen.");
    return;
  }
  const project = await kitStorage.loadProject(name);
  if (!project) {
    setProjectStatus(`Projekt "${name}" nicht gefunden.`);
    return;
  }
  const duplicateName = `${name} Copy`;
  await kitStorage.saveProject(duplicateName, {
    ...project,
    name: duplicateName,
    duplicatedFrom: name,
    savedAt: new Date().toISOString(),
  });
  await refreshProjectList(duplicateName);
  setProjectStatus(`Projekt als "${duplicateName}" dupliziert.`);
}

async function deleteProject(name) {
  if (!name) {
    setProjectStatus("Bitte zuerst ein Projekt wählen.");
    return;
  }
  await kitStorage.deleteProject(name);
  await refreshProjectList();
  setProjectStatus(`Projekt "${name}" gelöscht.`);
}

async function deleteKit(name) {
  if (!name) {
    setKitStatus("Bitte zuerst ein Kit wählen.");
    return;
  }
  await kitStorage.deleteKit(name);
  await refreshKitList();
  setKitStatus(`Kit "${name}" gelöscht.`);
}

function safeFileName(value) {
  return String(value || "drumkit")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "drumkit";
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

function kitToExportFile(kit) {
  return {
    fileType: "marquis-mpc-kit",
    version: 1,
    exportedAt: new Date().toISOString(),
    kit: {
      ...kit,
      tracks: kit.tracks.map((track) => ({
        ...track,
        buffer: track.buffer?.data
          ? {
              ...track.buffer,
              encoding: "base64",
              data: arrayBufferToBase64(track.buffer.data),
            }
          : track.buffer,
      })),
    },
  };
}

function kitFromExportFile(fileData) {
  if (fileData?.fileType !== "marquis-mpc-kit" || !fileData.kit?.tracks) {
    throw new Error("Invalid kit file.");
  }
  return {
    ...fileData.kit,
    tracks: fileData.kit.tracks.map((track) => ({
      ...track,
      buffer: track.buffer?.encoding === "base64"
        ? {
            ...track.buffer,
            encoding: undefined,
            data: base64ToArrayBuffer(track.buffer.data),
          }
        : track.buffer,
    })),
  };
}

async function directoryIsWritable(directoryHandle) {
  if (!directoryHandle) return false;
  if ((await directoryHandle.queryPermission({ mode: "readwrite" })) === "granted") return true;
  return (await directoryHandle.requestPermission({ mode: "readwrite" })) === "granted";
}

async function restoreKitDirectory() {
  if (!("showDirectoryPicker" in window)) return;
  kitDirectoryHandle = await kitStorage.loadSetting("kitDirectoryHandle");
  if (kitDirectoryHandle) {
    setKitStatus(`Kit Folder bereit: ${kitDirectoryHandle.name}`);
  }
}

async function restoreProjectDirectory() {
  if (!("showDirectoryPicker" in window)) return;
  projectDirectoryHandle = await kitStorage.loadSetting("projectDirectoryHandle");
  if (projectDirectoryHandle) {
    setProjectStatus(`Project Folder bereit: ${projectDirectoryHandle.name}`);
  }
}

async function chooseKitDirectory() {
  if (!("showDirectoryPicker" in window)) {
    setKitStatus("Dieser Browser unterstützt keinen direkten Kit-Ordner. Export landet im Download-Ordner.");
    return null;
  }
  const directoryHandle = await window.showDirectoryPicker({ mode: "readwrite" });
  if (!(await directoryIsWritable(directoryHandle))) {
    setKitStatus("Kein Schreibzugriff auf den Kit Folder.");
    return null;
  }
  kitDirectoryHandle = directoryHandle;
  await kitStorage.saveSetting("kitDirectoryHandle", directoryHandle);
  setKitStatus(`Kit Folder gesetzt: ${directoryHandle.name}`);
  return kitDirectoryHandle;
}

async function chooseProjectDirectory() {
  if (!("showDirectoryPicker" in window)) {
    setProjectStatus("Dieser Browser unterstützt keinen direkten Project Folder.");
    return null;
  }
  const directoryHandle = await window.showDirectoryPicker({ mode: "readwrite" });
  if (!(await directoryIsWritable(directoryHandle))) {
    setProjectStatus("Kein Schreibzugriff auf den Project Folder.");
    return null;
  }
  projectDirectoryHandle = directoryHandle;
  await kitStorage.saveSetting("projectDirectoryHandle", directoryHandle);
  setProjectStatus(`Project Folder gesetzt: ${directoryHandle.name}`);
  return projectDirectoryHandle;
}

async function writeKitToDirectory(kit) {
  if (!kitDirectoryHandle) {
    setKitStatus("Bitte zuerst Kit Folder wählen.");
    return false;
  }
  if (!(await directoryIsWritable(kitDirectoryHandle))) {
    setKitStatus("Bitte Kit Folder erneut bestätigen.");
    return false;
  }
  const exportData = kitToExportFile(kit);
  const fileHandle = await kitDirectoryHandle.getFileHandle(`${safeFileName(kit.name)}.mc-kit`, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(new Blob([JSON.stringify(exportData)], { type: "application/json" }));
  await writable.close();
  return true;
}

async function openKitFileFromDirectory() {
  if (!("showOpenFilePicker" in window)) return null;
  const options = {
    multiple: false,
    types: [{
      description: "MC-SQ01 Kit",
      accept: {
        "application/json": [".json", ".mc-kit"],
      },
    }],
  };
  if (kitDirectoryHandle) options.startIn = kitDirectoryHandle;
  const [fileHandle] = await window.showOpenFilePicker(options);
  return fileHandle.getFile();
}

async function importKitFile(file) {
  if (!file) return;
  setKitStatus(`Kit "${file.name}" wird importiert...`);
  const fileData = JSON.parse(await file.text());
  const kit = kitFromExportFile(fileData);
  const name = kit.name || file.name.replace(/\.mc-kit$/i, "");
  await protectBrowserStorage();
  await kitStorage.saveKit(name, kit);
  await refreshKitList(name);
  setKitStatus(`Kit "${name}" importiert.`);
}

densityInput?.addEventListener("input", updateDensityValue);
updateDensityValue();

moduleNavButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showAppPage(button.dataset.targetPage);
  });
});

projectSelect?.addEventListener("change", updateMemoryButtonStates);
kitSelect?.addEventListener("change", updateMemoryButtonStates);

projectSaveForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await protectBrowserStorage();
    await saveProject(projectNameInput.value);
  } catch (error) {
    console.error(error);
    setProjectStatus("Projekt konnte nicht gespeichert werden.");
  }
});

projectLoadButton?.addEventListener("click", async () => {
  try {
    await loadProject(projectSelect.value);
  } catch (error) {
    console.error(error);
    setProjectStatus("Projekt konnte nicht geladen werden.");
  }
});

projectDuplicateButton?.addEventListener("click", async () => {
  try {
    await duplicateProject(projectSelect.value);
  } catch (error) {
    console.error(error);
    setProjectStatus("Projekt konnte nicht dupliziert werden.");
  }
});

projectDeleteButton?.addEventListener("click", async () => {
  try {
    await deleteProject(projectSelect.value);
  } catch (error) {
    console.error(error);
    setProjectStatus("Projekt konnte nicht gelöscht werden.");
  }
});

sequenceExportButton?.addEventListener("click", exportSequencingData);

projectFolderButton?.addEventListener("click", async () => {
  try {
    await chooseProjectDirectory();
  } catch (error) {
    if (error?.name !== "AbortError") {
      console.error(error);
      setProjectStatus("Project Folder konnte nicht gesetzt werden.");
    }
  }
});

kitFolderButton?.addEventListener("click", async () => {
  try {
    await chooseKitDirectory();
  } catch (error) {
    if (error?.name !== "AbortError") {
      console.error(error);
      setKitStatus("Kit Folder konnte nicht gesetzt werden.");
    }
  }
});

kitSaveForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = kitNameInput.value.trim();
  if (!name) {
    setKitStatus("Bitte zuerst einen Kit-Namen eingeben.");
    kitNameInput.focus();
    return;
  }
  setKitStatus(`Kit "${name}" wird gespeichert...`);
  try {
    const persistent = await protectBrowserStorage();
    await kitStorage.saveKit(name, await sequencer.getKit());
    await refreshKitList(name);
    setKitStatus(persistent
      ? `Kit "${name}" gespeichert. Browser-Speicher ist geschützt.`
      : `Kit "${name}" gespeichert. Nicht manuell Browserdaten löschen.`);
  } catch (error) {
    console.error(error);
    setKitStatus("Kit konnte nicht gespeichert werden. Nutze kurze Drum-Samples, keine langen Loops.");
  }
});

kitExportButton?.addEventListener("click", async () => {
  const name = kitSelect.value;
  if (!name) {
    setKitStatus("Bitte zuerst ein gespeichertes Kit auswählen.");
    return;
  }
  setKitStatus(`Kit "${name}" wird exportiert...`);
  try {
    const kit = await kitStorage.loadKit(name);
    if (!kit) {
      setKitStatus("Kit wurde nicht gefunden.");
      await refreshKitList();
      return;
    }
    const savedToFolder = await writeKitToDirectory(kit);
    if (savedToFolder) {
      setKitStatus(`Kit "${name}" in "${kitDirectoryHandle.name}" exportiert.`);
    } else {
      setKitStatus("Export abgebrochen. Bitte zuerst Kit Folder wählen.");
    }
  } catch (error) {
    console.error(error);
    setKitStatus("Kit konnte nicht exportiert werden.");
  }
});

kitImportButton?.addEventListener("click", async () => {
  try {
    const file = await openKitFileFromDirectory();
    if (file) {
      await importKitFile(file);
    } else if (kitImportInput) {
      kitImportInput.click();
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (kitImportInput) {
      kitImportInput.click();
      return;
    }
    console.error(error);
    setKitStatus("Kit-Datei konnte nicht geöffnet werden.");
  }
});

kitImportInput?.addEventListener("change", async () => {
  const file = kitImportInput.files?.[0];
  if (!file) return;
  try {
    await importKitFile(file);
  } catch (error) {
    console.error(error);
    setKitStatus("Kit-Datei konnte nicht importiert werden.");
  } finally {
    kitImportInput.value = "";
  }
});

kitLoadButton?.addEventListener("click", async () => {
  const name = kitSelect.value;
  if (!name) {
    setKitStatus("Bitte ein gespeichertes Kit auswählen.");
    return;
  }
  setKitStatus(`Kit "${name}" wird geladen...`);
  try {
    const kit = await kitStorage.loadKit(name);
    if (!kit) {
      setKitStatus("Kit wurde nicht gefunden.");
      await refreshKitList();
      return;
    }
    await sequencer.loadKit(kit);
    updateDensityValue();
    setKitStatus(`Kit "${name}" geladen.`);
  } catch (error) {
    console.error(error);
    setKitStatus("Kit konnte nicht geladen werden.");
  }
});

kitDeleteButton?.addEventListener("click", async () => {
  try {
    await deleteKit(kitSelect.value);
  } catch (error) {
    console.error(error);
    setKitStatus("Kit konnte nicht gelöscht werden.");
  }
});

initUiMode();
updateDrumCutoff(drumCutoffInput?.value || 100);
drumCutoffInput?.addEventListener("input", () => updateDrumCutoff(drumCutoffInput.value));
initModuleSafely("Drum sequencer", () => sequencer.init());
initModuleSafely("Bass module", () => bassModule.init());
initModuleSafely("Synth module", () => synthModule.init());
initModuleSafely("Mix module", () => mixModule.init());
Promise.all([restoreKitDirectory(), restoreProjectDirectory(), refreshProjectList(), protectBrowserStorage()])
  .then(async ([, , , persistent]) => {
    await refreshKitList();
    if (persistent) {
      setKitStatus("Kit-Speicher bereit. Browser-Speicher ist geschützt.");
      setProjectStatus("Project Memory bereit. Browser-Speicher ist geschützt.");
    }
  })
  .catch(() => {
    setKitStatus("Kit-Speicher konnte nicht geöffnet werden.");
    setProjectStatus("Project Memory konnte nicht geöffnet werden.");
  });
