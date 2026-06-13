import { createAudioEngine } from "./modules/audio-engine.js?v=pcmlibrary1";
import { createBassModule } from "./modules/bass-module.js?v=pcmlibrary1";
import { createKitStorage } from "./modules/kit-storage.js?v=pcmlibrary1";
import { createMixModule } from "./modules/mix-module.js?v=pcmlibrary1";
import { createSequencer } from "./modules/sequencer.js?v=pcmlibrary1";
import { createSynthModule } from "./modules/synth-module.js?v=pcmlibrary1";

const audioEngine = createAudioEngine();
const modulePerformance = {
  bass: { muted: false, solo: false },
  synth: { muted: false, solo: false },
};

function hasModuleSolo() {
  return modulePerformance.bass.solo || modulePerformance.synth.solo;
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
});

window.addEventListener("moduleperformancechange", () => {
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
  globalSnapshotRoot: document.querySelector("#globalDrumSnapshots"),
  stepPageButtons: [...document.querySelectorAll(".page-button")],
  rulerSteps: document.querySelector(".ruler-steps"),
  audioEngine,
  shouldPlay: () => !hasModuleSolo(),
  onStep: (step, options) => {
    bassModule.triggerStep(step, options);
    synthModule.clockStep(step, options);
  },
  onPlay: () => synthModule.playSynced(),
  onStop: () => {
    bassModule.reset();
    synthModule.stop();
  },
});

const kitStorage = createKitStorage();
const densityInput = document.querySelector("#densityInput");
const densityValue = document.querySelector("#densityValue");
const kitSaveForm = document.querySelector("#kitSaveForm");
const kitNameInput = document.querySelector("#kitNameInput");
const kitSelect = document.querySelector("#kitSelect");
const kitLoadButton = document.querySelector("#kitLoadButton");
const kitFolderButton = document.querySelector("#kitFolderButton");
const kitExportButton = document.querySelector("#kitExportButton");
const kitImportButton = document.querySelector("#kitImportButton");
const kitImportInput = document.querySelector("#kitImportInput");
const kitStatus = document.querySelector("#kitStatus");
const muteResetButton = document.querySelector("#muteResetButton");
const soloResetButton = document.querySelector("#soloResetButton");
const moduleNavButtons = [...document.querySelectorAll(".module-nav-button")];
const appPages = [...document.querySelectorAll(".app-page")];
let kitDirectoryHandle = null;

const mixModule = createMixModule({ root: document.querySelector("#mixModule") });

function flashResetButton(button) {
  button?.classList.add("is-confirmed");
  window.setTimeout(() => button?.classList.remove("is-confirmed"), 260);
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

muteResetButton?.addEventListener("click", resetAllMutes);
soloResetButton?.addEventListener("click", resetAllSolos);

function setKitStatus(message) {
  if (kitStatus) kitStatus.textContent = message;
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
      description: "Marquis MPC Kit",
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

sequencer.init();
bassModule.init();
synthModule.init();
mixModule.init();
Promise.all([refreshKitList(), protectBrowserStorage(), restoreKitDirectory()])
  .then(([, persistent]) => {
    if (persistent) {
      setKitStatus("Kit-Speicher bereit. Browser-Speicher ist geschützt.");
    }
  })
  .catch(() => {
    setKitStatus("Kit-Speicher konnte nicht geöffnet werden.");
  });
