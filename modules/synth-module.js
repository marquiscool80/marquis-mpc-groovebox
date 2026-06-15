const LOW_NOTE = 36;
const HIGH_NOTE = 84;
const PPQ_STEPS = 64;
const BEATS_PER_BAR = 4;
const SYNTH_OUTPUT_GAIN = 1.85;
const SYNTH_SNAPSHOT_STORAGE_KEY = "marquis-mpc-synth-snapshots";
const USER_PCM_PROGRAM = "900";
const USER_PCM_DB = "marquis-mpc-user-pcm";
const USER_PCM_STORE = "samples";
const USER_PCM_KEY = "latest";
const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pentatonic: [0, 3, 5, 7, 10],
};

const GM_PRESETS = {
  0: {
    name: "Acoustic Grand Piano",
    oscillators: [{ wave: "triangle", gain: 0.78 }, { wave: "sine", detune: 7, gain: 0.28 }],
    attack: 0.004,
    decay: 0.34,
    sustain: 0.16,
    release: 0.42,
    brightness: 3600,
    filterType: "lowpass",
    q: 0.42,
    env: 0.55,
    noise: 0.018,
    gain: 0.26,
  },
  4: {
    name: "Electric Piano",
    oscillators: [{ wave: "sine", gain: 0.86 }, { wave: "triangle", detune: -5, gain: 0.34 }],
    attack: 0.008,
    decay: 0.46,
    sustain: 0.28,
    release: 0.56,
    brightness: 2800,
    filterType: "lowpass",
    q: 0.55,
    env: 0.28,
    drive: 0.12,
    gain: 0.24,
  },
  7: {
    name: "Clavinet",
    oscillators: [{ wave: "sawtooth", gain: 0.58 }, { wave: "square", detune: 2, gain: 0.34 }],
    attack: 0.002,
    decay: 0.22,
    sustain: 0.08,
    release: 0.16,
    brightness: 4200,
    filterType: "bandpass",
    q: 2.1,
    env: 0.75,
    drive: 0.24,
    noise: 0.01,
    gain: 0.2,
  },
  11: {
    name: "Vibraphone",
    oscillators: [{ wave: "sine", gain: 0.8 }, { wave: "triangle", detune: 12, gain: 0.24 }],
    attack: 0.008,
    decay: 0.62,
    sustain: 0.18,
    release: 0.72,
    brightness: 2200,
    filterType: "lowpass",
    q: 0.75,
    env: 0.22,
    tremolo: 5.8,
    gain: 0.23,
  },
  16: {
    name: "Drawbar Organ",
    oscillators: [{ wave: "sine", gain: 0.72 }, { wave: "sine", octave: 1, gain: 0.24 }, { wave: "square", octave: -1, gain: 0.16 }],
    attack: 0.012,
    decay: 0.08,
    sustain: 0.92,
    release: 0.16,
    brightness: 1900,
    filterType: "lowpass",
    q: 0.35,
    vibrato: 4.9,
    vibratoDepth: 5,
    drive: 0.1,
    gain: 0.2,
  },
  24: {
    name: "Nylon Guitar",
    oscillators: [{ wave: "triangle", gain: 0.76 }, { wave: "sine", octave: 1, gain: 0.22 }],
    attack: 0.003,
    decay: 0.28,
    sustain: 0.12,
    release: 0.24,
    brightness: 2500,
    filterType: "lowpass",
    q: 0.7,
    env: 0.44,
    noise: 0.026,
    gain: 0.22,
  },
  25: {
    name: "Steel Guitar",
    oscillators: [{ wave: "sawtooth", gain: 0.46 }, { wave: "triangle", detune: -8, gain: 0.38 }],
    attack: 0.002,
    decay: 0.36,
    sustain: 0.16,
    release: 0.3,
    brightness: 4600,
    filterType: "lowpass",
    q: 0.82,
    env: 0.62,
    noise: 0.018,
    gain: 0.18,
  },
  33: {
    name: "Finger Bass",
    oscillators: [{ wave: "triangle", gain: 0.78 }, { wave: "sine", octave: -1, gain: 0.34 }],
    attack: 0.004,
    decay: 0.22,
    sustain: 0.42,
    release: 0.16,
    brightness: 880,
    filterType: "lowpass",
    q: 0.75,
    env: 0.4,
    drive: 0.18,
    gain: 0.3,
  },
  38: {
    name: "Synth Bass 1",
    oscillators: [{ wave: "sawtooth", gain: 0.68 }, { wave: "square", detune: -7, gain: 0.32 }],
    attack: 0.003,
    decay: 0.24,
    sustain: 0.52,
    release: 0.18,
    brightness: 1250,
    filterType: "lowpass",
    q: 1.15,
    env: 0.72,
    drive: 0.28,
    gain: 0.26,
  },
  48: {
    name: "Strings",
    oscillators: [{ wave: "sawtooth", detune: -9, gain: 0.42 }, { wave: "sawtooth", detune: 9, gain: 0.42 }, { wave: "triangle", gain: 0.2 }],
    attack: 0.24,
    decay: 0.24,
    sustain: 0.72,
    release: 0.92,
    brightness: 1450,
    filterType: "lowpass",
    q: 0.45,
    vibrato: 5.2,
    vibratoDepth: 4,
    gain: 0.17,
  },
  52: {
    name: "Choir Aahs",
    oscillators: [{ wave: "sine", gain: 0.52 }, { wave: "triangle", detune: -11, gain: 0.34 }, { wave: "triangle", detune: 11, gain: 0.34 }],
    attack: 0.2,
    decay: 0.28,
    sustain: 0.68,
    release: 0.96,
    brightness: 1150,
    filterType: "bandpass",
    q: 0.9,
    noise: 0.018,
    vibrato: 4.3,
    vibratoDepth: 3,
    gain: 0.18,
  },
  62: {
    name: "Synth Brass",
    oscillators: [{ wave: "sawtooth", gain: 0.58 }, { wave: "square", detune: 8, gain: 0.28 }],
    attack: 0.035,
    decay: 0.22,
    sustain: 0.62,
    release: 0.34,
    brightness: 2100,
    filterType: "lowpass",
    q: 1.05,
    env: 1.0,
    drive: 0.18,
    gain: 0.21,
  },
  80: {
    name: "Square Lead",
    oscillators: [{ wave: "square", gain: 0.7 }, { wave: "square", detune: 6, gain: 0.24 }],
    attack: 0.004,
    decay: 0.14,
    sustain: 0.58,
    release: 0.16,
    brightness: 3400,
    filterType: "lowpass",
    q: 0.8,
    vibrato: 5.5,
    vibratoDepth: 4,
    drive: 0.2,
    gain: 0.21,
  },
  81: {
    name: "Saw Lead",
    oscillators: [{ wave: "sawtooth", detune: -6, gain: 0.46 }, { wave: "sawtooth", detune: 6, gain: 0.46 }],
    attack: 0.004,
    decay: 0.16,
    sustain: 0.62,
    release: 0.18,
    brightness: 4400,
    filterType: "lowpass",
    q: 0.72,
    vibrato: 5.1,
    vibratoDepth: 3,
    drive: 0.18,
    gain: 0.2,
  },
  88: {
    name: "New Age Pad",
    oscillators: [{ wave: "sine", detune: -13, gain: 0.5 }, { wave: "triangle", detune: 13, gain: 0.46 }, { wave: "sawtooth", octave: 1, gain: 0.12 }],
    attack: 0.38,
    decay: 0.52,
    sustain: 0.74,
    release: 1.35,
    brightness: 1050,
    filterType: "lowpass",
    q: 0.5,
    vibrato: 3.7,
    vibratoDepth: 5,
    gain: 0.17,
  },
  90: {
    name: "VSCO Upright Piano",
    samples: [
      { path: "assets/pcm/vsco/piano-000.wav", root: 21 },
      { path: "assets/pcm/vsco/piano-012.wav", root: 33 },
      { path: "assets/pcm/vsco/piano-024.wav", root: 45 },
      { path: "assets/pcm/vsco/piano-036.wav", root: 57 },
      { path: "assets/pcm/vsco/piano-044.wav", root: 65 },
    ],
    attack: 0.003,
    decay: 0.48,
    sustain: 0.18,
    release: 0.72,
    brightness: 4300,
    filterType: "lowpass",
    q: 0.42,
    env: 0.14,
    gain: 0.36,
  },
  91: {
    name: "VSCO Harp",
    samples: [
      { path: "assets/pcm/vsco/harp-c3.wav", root: 48 },
      { path: "assets/pcm/vsco/harp-c5.wav", root: 72 },
      { path: "assets/pcm/vsco/harp-a6.wav", root: 93 },
    ],
    attack: 0.002,
    decay: 0.62,
    sustain: 0.12,
    release: 1.1,
    brightness: 5200,
    filterType: "lowpass",
    q: 0.48,
    gain: 0.34,
  },
  92: {
    name: "VSCO String Ensemble",
    samples: [
      { path: "assets/pcm/vsco/contrabass-e0.wav", root: 16 },
      { path: "assets/pcm/vsco/cello-c1.wav", root: 24 },
      { path: "assets/pcm/vsco/viola-c2.wav", root: 36 },
      { path: "assets/pcm/vsco/violin-g3.wav", root: 55 },
      { path: "assets/pcm/vsco/violin-c5.wav", root: 72 },
      { path: "assets/pcm/vsco/violin-c6.wav", root: 84 },
    ],
    attack: 0.022,
    decay: 0.18,
    sustain: 0.78,
    release: 0.92,
    brightness: 2500,
    filterType: "lowpass",
    q: 0.44,
    vibratoDepth: 2,
    gain: 0.36,
  },
  93: {
    name: "VSCO Violin",
    samples: [
      { path: "assets/pcm/vsco/violin-g3.wav", root: 55 },
      { path: "assets/pcm/vsco/violin-c4.wav", root: 60 },
      { path: "assets/pcm/vsco/violin-c5.wav", root: 72 },
      { path: "assets/pcm/vsco/violin-c6.wav", root: 84 },
    ],
    attack: 0.018,
    decay: 0.16,
    sustain: 0.78,
    release: 0.82,
    brightness: 2900,
    filterType: "lowpass",
    q: 0.42,
    vibratoDepth: 3,
    gain: 0.34,
  },
  94: {
    name: "VSCO Cello & Bass",
    samples: [
      { path: "assets/pcm/vsco/contrabass-e0.wav", root: 16 },
      { path: "assets/pcm/vsco/contrabass-e1.wav", root: 28 },
      { path: "assets/pcm/vsco/cello-c1.wav", root: 24 },
      { path: "assets/pcm/vsco/cello-c3.wav", root: 48 },
    ],
    attack: 0.018,
    decay: 0.18,
    sustain: 0.82,
    release: 0.65,
    brightness: 1650,
    filterType: "lowpass",
    q: 0.5,
    drive: 0.04,
    gain: 0.46,
  },
  95: {
    name: "VSCO Flute",
    samples: [
      { path: "assets/pcm/vsco/flute-c4.wav", root: 60 },
      { path: "assets/pcm/vsco/flute-c5.wav", root: 72 },
      { path: "assets/pcm/vsco/flute-c6.wav", root: 84 },
    ],
    attack: 0.018,
    decay: 0.2,
    sustain: 0.82,
    release: 0.58,
    brightness: 4200,
    filterType: "lowpass",
    q: 0.38,
    vibratoDepth: 4,
    gain: 0.32,
  },
  96: {
    name: "VSCO Oboe",
    samples: [
      { path: "assets/pcm/vsco/oboe-as2.wav", root: 46 },
      { path: "assets/pcm/vsco/oboe-d4.wav", root: 62 },
      { path: "assets/pcm/vsco/oboe-f5.wav", root: 77 },
    ],
    attack: 0.022,
    decay: 0.18,
    sustain: 0.8,
    release: 0.62,
    brightness: 3600,
    filterType: "lowpass",
    q: 0.5,
    vibratoDepth: 3,
    gain: 0.34,
  },
  97: {
    name: "VSCO Clarinet",
    samples: [
      { path: "assets/pcm/vsco/clarinet-d2.wav", root: 38 },
      { path: "assets/pcm/vsco/clarinet-d3.wav", root: 50 },
      { path: "assets/pcm/vsco/clarinet-d4.wav", root: 62 },
    ],
    attack: 0.02,
    decay: 0.2,
    sustain: 0.82,
    release: 0.6,
    brightness: 3200,
    filterType: "lowpass",
    q: 0.46,
    vibratoDepth: 2,
    gain: 0.35,
  },
  98: {
    name: "VSCO Bassoon",
    samples: [
      { path: "assets/pcm/vsco/bassoon-c2.wav", root: 36 },
      { path: "assets/pcm/vsco/bassoon-c3.wav", root: 48 },
      { path: "assets/pcm/vsco/bassoon-c4.wav", root: 60 },
    ],
    attack: 0.024,
    decay: 0.22,
    sustain: 0.82,
    release: 0.62,
    brightness: 2100,
    filterType: "lowpass",
    q: 0.5,
    drive: 0.03,
    gain: 0.4,
  },
  99: {
    name: "VSCO Brass",
    samples: [
      { path: "assets/pcm/vsco/horn-c1.wav", root: 24 },
      { path: "assets/pcm/vsco/horn-c3.wav", root: 48 },
      { path: "assets/pcm/vsco/trumpet-d4.wav", root: 62 },
      { path: "assets/pcm/vsco/trumpet-c5.wav", root: 72 },
    ],
    attack: 0.022,
    decay: 0.18,
    sustain: 0.82,
    release: 0.56,
    brightness: 2300,
    filterType: "lowpass",
    q: 0.6,
    drive: 0.07,
    gain: 0.42,
  },
  100: {
    name: "VSCO Trumpet",
    samples: [
      { path: "assets/pcm/vsco/trumpet-c3.wav", root: 48 },
      { path: "assets/pcm/vsco/trumpet-d4.wav", root: 62 },
      { path: "assets/pcm/vsco/trumpet-c5.wav", root: 72 },
    ],
    attack: 0.012,
    decay: 0.18,
    sustain: 0.78,
    release: 0.48,
    brightness: 3400,
    filterType: "lowpass",
    q: 0.58,
    drive: 0.07,
    gain: 0.36,
  },
  101: {
    name: "VSCO Horn",
    samples: [
      { path: "assets/pcm/vsco/horn-c1.wav", root: 24 },
      { path: "assets/pcm/vsco/horn-c3.wav", root: 48 },
      { path: "assets/pcm/vsco/horn-f4.wav", root: 65 },
    ],
    attack: 0.026,
    decay: 0.18,
    sustain: 0.84,
    release: 0.62,
    brightness: 1900,
    filterType: "lowpass",
    q: 0.56,
    drive: 0.04,
    gain: 0.43,
  },
  102: {
    name: "VSCO Mallets",
    samples: [
      { path: "assets/pcm/vsco/marimba-c2.wav", root: 36 },
      { path: "assets/pcm/vsco/marimba-c4.wav", root: 60 },
      { path: "assets/pcm/vsco/marimba-c6.wav", root: 84 },
      { path: "assets/pcm/vsco/glock-c5.wav", root: 72 },
      { path: "assets/pcm/vsco/glock-c6.wav", root: 84 },
      { path: "assets/pcm/vsco/xylo-c5.wav", root: 72 },
    ],
    attack: 0.002,
    decay: 0.72,
    sustain: 0.08,
    release: 0.86,
    brightness: 6200,
    filterType: "lowpass",
    q: 0.55,
    gain: 0.36,
  },
  103: {
    name: "VSCO Timpani",
    samples: [
      { path: "assets/pcm/vsco-test/timpani-hit.wav", root: 41 },
    ],
    attack: 0.001,
    decay: 1.0,
    sustain: 0.04,
    release: 1.15,
    brightness: 2100,
    filterType: "lowpass",
    q: 0.6,
    drive: 0.08,
    gain: 0.5,
  },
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
    .map((event) => `${event.note}:${event.start}:${event.duration}:${event.velocity}:${clamp(Number(event.probability ?? 100), 0, 100)}`)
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

function openUserPcmDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = indexedDB.open(USER_PCM_DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(USER_PCM_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open PCM storage"));
  });
}

async function saveStoredUserPcm(sample) {
  const db = await openUserPcmDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(USER_PCM_STORE, "readwrite");
    const store = transaction.objectStore(USER_PCM_STORE);
    const id = sample.id || `pcm-${Date.now()}`;
    const storedSample = { ...sample, id };
    store.put(storedSample, `sample:${id}`);
    store.put({ id }, USER_PCM_KEY);
    transaction.oncomplete = () => {
      db.close();
      resolve(storedSample);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Could not save user PCM"));
    };
  });
}

async function readStoredUserPcm() {
  const db = await openUserPcmDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(USER_PCM_STORE, "readonly");
    const store = transaction.objectStore(USER_PCM_STORE);
    const request = store.get(USER_PCM_KEY);
    request.onsuccess = () => {
      const latest = request.result;
      if (!latest?.id) {
        resolve(latest?.arrayBuffer ? latest : null);
        return;
      }
      const sampleRequest = store.get(`sample:${latest.id}`);
      sampleRequest.onsuccess = () => resolve(sampleRequest.result || null);
      sampleRequest.onerror = () => reject(sampleRequest.error || new Error("Could not read user PCM"));
    };
    request.onerror = () => reject(request.error || new Error("Could not read user PCM"));
    transaction.oncomplete = () => db.close();
  });
}

async function listStoredUserPcms() {
  const db = await openUserPcmDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(USER_PCM_STORE, "readonly");
    const store = transaction.objectStore(USER_PCM_STORE);
    const request = store.getAllKeys();
    request.onsuccess = () => {
      const sampleKeys = request.result.filter((key) => String(key).startsWith("sample:"));
      if (!sampleKeys.length) {
        resolve([]);
        return;
      }
      const samples = [];
      let pending = sampleKeys.length;
      sampleKeys.forEach((key) => {
        const sampleRequest = store.get(key);
        sampleRequest.onsuccess = () => {
          if (sampleRequest.result) {
            const { arrayBuffer, ...metadata } = sampleRequest.result;
            samples.push(metadata);
          }
          pending -= 1;
          if (pending === 0) {
            samples.sort((a, b) => String(a.fileName || "").localeCompare(String(b.fileName || "")));
            resolve(samples);
          }
        };
        sampleRequest.onerror = () => reject(sampleRequest.error || new Error("Could not list user PCM"));
      });
    };
    request.onerror = () => reject(request.error || new Error("Could not list user PCM"));
    transaction.oncomplete = () => db.close();
  });
}

async function readStoredUserPcmById(id) {
  if (!id) return null;
  const db = await openUserPcmDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(USER_PCM_STORE, "readonly");
    const request = transaction.objectStore(USER_PCM_STORE).get(`sample:${id}`);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Could not read user PCM"));
    transaction.oncomplete = () => db.close();
  });
}

async function deleteStoredUserPcm(id) {
  if (!id) return;
  const db = await openUserPcmDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(USER_PCM_STORE, "readwrite");
    const store = transaction.objectStore(USER_PCM_STORE);
    store.delete(`sample:${id}`);
    const latestRequest = store.get(USER_PCM_KEY);
    latestRequest.onsuccess = () => {
      if (latestRequest.result?.id === id) store.delete(USER_PCM_KEY);
    };
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error("Could not delete user PCM"));
    };
  });
}

function makeSaturationCurve(amount = 0) {
  const driveAmount = clamp(amount, 0, 1);
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let index = 0; index < samples; index += 1) {
    const x = (index / (samples - 1)) * 2 - 1;
    if (driveAmount <= 0.001) {
      curve[index] = x;
    } else {
      const drive = 1 + driveAmount * 18;
      curve[index] = Math.tanh(x * drive) / Math.tanh(drive);
    }
  }
  return curve;
}

function makeReverbImpulse(context, seconds = 4.2, decay = 4.8) {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
    const data = impulse.getChannelData(channel);
    let smoothed = 0;
    for (let index = 0; index < length; index += 1) {
      const position = index / length;
      const noise = Math.random() * 2 - 1;
      smoothed = smoothed * 0.72 + noise * 0.28;
      const bloom = Math.sin(position * Math.PI) ** 0.35;
      data[index] = smoothed * bloom * ((1 - position) ** decay);
    }
  }
  return impulse;
}

function createSynthFxBus(context) {
  const input = context.createGain();
  const leveler = context.createDynamicsCompressor();
  const output = context.createGain();
  const transgate = context.createGain();
  const limiter = context.createDynamicsCompressor();
  const dry = context.createGain();
  const reverb = context.createConvolver();
  const reverbGain = context.createGain();
  const delay = context.createDelay(1.6);
  const delayTone = context.createBiquadFilter();
  const delayDrive = context.createWaveShaper();
  const delayFeedback = context.createGain();
  const delayGain = context.createGain();
  const adaDelay = context.createDelay(0.04);
  const adaFeedback = context.createGain();
  const adaGain = context.createGain();
  const adaLfo = context.createOscillator();
  const adaDepth = context.createGain();
  const lowpass = context.createBiquadFilter();
  const lowpassGain = context.createGain();
  const junoDelayA = context.createDelay(0.04);
  const junoDelayB = context.createDelay(0.04);
  const junoGain = context.createGain();
  const junoLfo = context.createOscillator();
  const junoDepthA = context.createGain();
  const junoDepthB = context.createGain();

  dry.gain.value = 1;
  leveler.threshold.value = -18;
  leveler.knee.value = 18;
  leveler.ratio.value = 3.5;
  leveler.attack.value = 0.012;
  leveler.release.value = 0.18;
  output.gain.value = 0.92;
  transgate.gain.value = 1;
  limiter.threshold.value = -2.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  reverb.buffer = makeReverbImpulse(context);
  reverbGain.gain.value = 0;
  delay.delayTime.value = 0.34;
  delayTone.type = "lowpass";
  delayTone.frequency.value = 4200;
  delayTone.Q.value = 0.55;
  delayDrive.curve = makeSaturationCurve(0.18);
  delayDrive.oversample = "2x";
  delayFeedback.gain.value = 0;
  delayGain.gain.value = 0;
  adaDelay.delayTime.value = 0.0038;
  adaFeedback.gain.value = 0.08;
  adaGain.gain.value = 0;
  adaLfo.type = "sine";
  adaLfo.frequency.value = 0.18;
  adaDepth.gain.value = 0;
  lowpass.type = "lowpass";
  lowpass.frequency.value = 16000;
  lowpass.Q.value = 0.72;
  lowpassGain.gain.value = 0;
  junoDelayA.delayTime.value = 0.009;
  junoDelayB.delayTime.value = 0.013;
  junoGain.gain.value = 0;
  junoLfo.type = "triangle";
  junoLfo.frequency.value = 0.82;
  junoDepthA.gain.value = 0;
  junoDepthB.gain.value = 0;

  input.connect(leveler);
  leveler.connect(transgate);
  transgate.connect(dry).connect(output);
  transgate.connect(reverb).connect(reverbGain).connect(output);
  transgate.connect(delay);
  delay.connect(delayTone);
  delayTone.connect(delayGain).connect(output);
  delayTone.connect(delayDrive).connect(delayFeedback).connect(delay);
  transgate.connect(adaDelay);
  adaDelay.connect(adaFeedback).connect(adaDelay);
  adaDelay.connect(adaGain).connect(output);
  adaLfo.connect(adaDepth).connect(adaDelay.delayTime);
  transgate.connect(lowpass).connect(lowpassGain).connect(output);
  transgate.connect(junoDelayA).connect(junoGain);
  transgate.connect(junoDelayB).connect(junoGain);
  junoGain.connect(output);
  output.connect(limiter).connect(context.destination);
  junoLfo.connect(junoDepthA).connect(junoDelayA.delayTime);
  junoLfo.connect(junoDepthB).connect(junoDelayB.delayTime);
  adaLfo.start();
  junoLfo.start();

  return {
    input,
    leveler,
    output,
    transgate,
    limiter,
    dry,
    reverb,
    reverbGain,
    delay,
    delayTone,
    delayDrive,
    delayFeedback,
    delayGain,
    adaDelay,
    adaFeedback,
    adaGain,
    adaLfo,
    adaDepth,
    lowpass,
    lowpassGain,
    junoGain,
    junoLfo,
    junoDepthA,
    junoDepthB,
    reverbSeconds: 4.2,
  };
}

function makeNoiseBuffer(context) {
  const frameCount = Math.max(1, Math.floor(context.sampleRate * 0.8));
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let index = 0; index < frameCount; index += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.78 + white * 0.22;
    data[index] = last;
  }
  return buffer;
}

function makePcmAttackBuffer(context, type, frequency, velocityGain) {
  const duration = type === "choir" ? 0.42 : type === "bell" ? 0.56 : type === "hit" ? 0.34 : 0.18;
  const frameCount = Math.max(64, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);
  const sampleRate = context.sampleRate;
  const partialSets = {
    piano: [
      [1, 0.92, 0],
      [2.01, 0.32, 0.21],
      [3.02, 0.18, 0.33],
      [5.03, 0.08, 0.47],
    ],
    bell: [
      [1, 0.58, 0],
      [2.71, 0.46, 0.18],
      [4.18, 0.24, 0.39],
      [5.43, 0.16, 0.57],
    ],
    choir: [
      [1, 0.48, 0],
      [1.49, 0.22, 0.12],
      [2.02, 0.18, 0.24],
      [2.97, 0.12, 0.35],
    ],
    pick: [
      [1, 0.76, 0],
      [2, 0.42, 0.1],
      [4.02, 0.22, 0.32],
      [7.01, 0.1, 0.51],
    ],
    hit: [
      [0.5, 0.42, 0],
      [1, 0.58, 0.13],
      [1.5, 0.38, 0.25],
      [2, 0.26, 0.37],
      [3, 0.18, 0.49],
    ],
  };
  const partials = partialSets[type] || partialSets.piano;

  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = frame / sampleRate;
    const position = frame / frameCount;
    const attack = Math.min(1, time / 0.006);
    const decay = Math.exp(-position * (type === "bell" ? 3.4 : type === "choir" ? 1.5 : type === "hit" ? 4.2 : 5.2));
    const bite = Math.exp(-position * 28) * (Math.random() * 2 - 1) * (type === "choir" ? 0.02 : 0.12);
    let sample = 0;
    partials.forEach(([ratio, level, phase]) => {
      const flutter = 1 + Math.sin(time * 19 + ratio) * 0.0009;
      sample += Math.sin(2 * Math.PI * frequency * ratio * flutter * time + phase * Math.PI * 2) * level;
    });
    if (type === "hit") {
      sample += Math.sin(2 * Math.PI * frequency * 0.25 * time) * 0.38;
    }
    data[frame] = Math.tanh((sample + bite) * 1.3) * attack * decay * velocityGain * 0.55;
  }

  return buffer;
}

function nearestSample(note, sampleBuffers = []) {
  return sampleBuffers
    .filter((sample) => sample.buffer)
    .sort((a, b) => Math.abs(note - a.root) - Math.abs(note - b.root))[0] || null;
}

function createSampleVoice(context, destination, note, velocity, preset, sampleBuffers, outputLevel = 1) {
  const sample = nearestSample(note, sampleBuffers);
  if (!sample) return null;

  const now = context.currentTime;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const shaper = context.createWaveShaper();
  const gain = context.createGain();
  const velocityGain = clamp(velocity / 127, 0.08, 1);
  const attack = Math.max(0.001, preset.attack ?? 0.006);
  const decay = Math.max(0.01, preset.decay ?? 0.2);
  const sustain = clamp(preset.sustain ?? 0.3, 0.02, 1);
  const release = Math.max(0.025, preset.release ?? 0.32);
  const peak = (preset.gain ?? 0.26) * velocityGain * SYNTH_OUTPUT_GAIN * outputLevel;
  const sustainLevel = Math.max(0.0001, peak * sustain);
  const filterBase = clamp(preset.brightness ?? 2400, 80, 12000);
  const filterPeak = clamp(filterBase * (1 + (preset.env ?? 0.22) * 1.8), 90, 16000);
  const baseRate = 2 ** ((note - sample.root) / 12);

  source.buffer = sample.buffer;
  source.playbackRate.setValueAtTime(baseRate, now);
  source.loop = Boolean(preset.loopSamples || (preset.sustain > 0.3 && sample.buffer.duration > 0.7));
  if (source.loop && preset.loopSamples) {
    source.loopStart = 0;
    source.loopEnd = sample.buffer.duration;
  } else if (source.loop) {
    source.loopStart = Math.min(sample.buffer.duration * 0.26, 0.35);
    source.loopEnd = Math.max(source.loopStart + 0.08, sample.buffer.duration * 0.86);
  }

  filter.type = preset.filterType || "lowpass";
  filter.frequency.setValueAtTime(filterPeak, now);
  filter.frequency.exponentialRampToValueAtTime(filterBase, now + Math.max(0.012, decay));
  filter.Q.setValueAtTime(clamp(preset.q ?? 0.6, 0.05, 8), now);
  shaper.curve = makeSaturationCurve(preset.drive || 0);
  shaper.oversample = "2x";
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + attack);
  gain.gain.exponentialRampToValueAtTime(sustainLevel, now + attack + decay);

  source.connect(filter);
  filter.connect(shaper);
  shaper.connect(gain);
  gain.connect(destination);
  source.start(now);
  let stopped = false;
  let pitchBendInitialized = false;

  return {
    setPitchBend(semitones = 0, time = context.currentTime) {
      const targetRate = baseRate * 2 ** (semitones / 12);
      source.playbackRate.cancelScheduledValues(time);
      if (!pitchBendInitialized || time <= now + 0.02) {
        source.playbackRate.setValueAtTime(targetRate, time);
        pitchBendInitialized = true;
        return;
      }
      source.playbackRate.setTargetAtTime(targetRate, time, 0.008);
    },
    setModWheel(amount = 0, time = context.currentTime) {
      const normalized = clamp(amount, 0, 1);
      filter.frequency.cancelScheduledValues(time);
      filter.frequency.setTargetAtTime(filterBase * (1 + normalized * 1.4), time, 0.025);
      filter.Q.setTargetAtTime(clamp((preset.q ?? 0.6) + normalized * 1.1, 0.05, 8), time, 0.025);
    },
    tapeStop({ time = context.currentTime, duration = 0.8, depth = 28, curve = 0.6 } = {}) {
      if (stopped) return;
      stopped = true;
      const stopDuration = Math.max(0.08, duration);
      const hold = clamp(curve, 0, 1) * stopDuration * 0.48;
      const dropStart = time + hold;
      const end = time + stopDuration;
      const finalRate = Math.max(0.0001, baseRate * 2 ** (-Math.max(1, depth) / 12));
      source.playbackRate.cancelScheduledValues(time);
      source.playbackRate.setValueAtTime(Math.max(0.0001, source.playbackRate.value || baseRate), time);
      source.playbackRate.setTargetAtTime(finalRate, dropStart, Math.max(0.02, (end - dropStart) * 0.3));
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || sustainLevel), time);
      gain.gain.setTargetAtTime(0.0001, dropStart, Math.max(0.02, (end - dropStart) * 0.34));
      source.stop(end + 0.08);
    },
    stop(time = context.currentTime, hard = false) {
      if (stopped) return;
      stopped = true;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.0001), time);
      const fade = hard ? 0.012 : release;
      gain.gain.exponentialRampToValueAtTime(0.0001, time + fade);
      source.stop(time + fade + 0.03);
    },
  };
}

function createVoice(context, destination, note, velocity, preset, sampleBuffers = [], outputLevel = 1) {
  if (preset.samples) {
    const sampleVoice = createSampleVoice(context, destination, note, velocity, preset, sampleBuffers, outputLevel);
    if (sampleVoice) return sampleVoice;
  }

  const now = context.currentTime;
  const oscillators = [];
  const oscillatorDetunes = [];
  const modulationGains = [];
  const sources = [];
  const filter = context.createBiquadFilter();
  const attackFilter = context.createBiquadFilter();
  const shaper = context.createWaveShaper();
  const gain = context.createGain();
  const velocityGain = clamp(velocity / 127, 0.08, 1);
  const baseFrequency = midiToFrequency(note);
  const attack = Math.max(0.001, preset.attack ?? 0.006);
  const decay = Math.max(0.01, preset.decay ?? 0.2);
  const sustain = clamp(preset.sustain ?? 0.3, 0.02, 1);
  const release = Math.max(0.025, preset.release ?? 0.32);
  const peak = (preset.gain ?? 0.22) * velocityGain * SYNTH_OUTPUT_GAIN * outputLevel;
  const sustainLevel = Math.max(0.0001, peak * sustain);
  const filterBase = clamp(preset.brightness ?? 2200, 80, 12000);
  const filterPeak = clamp(filterBase * (1 + (preset.env ?? 0.35) * 2.6), 90, 16000);

  (preset.oscillators || [{ wave: preset.wave || "sine", gain: 1 }]).forEach((definition) => {
    const oscillator = context.createOscillator();
    const oscillatorGain = context.createGain();
    const octave = Number(definition.octave || 0);
    const baseDetune = Number(definition.detune || 0);
    oscillator.type = definition.wave || "sine";
    oscillator.frequency.setValueAtTime(baseFrequency * 2 ** octave, now);
    oscillator.detune.setValueAtTime(baseDetune, now);
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(preset.vibrato || 5.1, now);
    lfoGain.gain.setValueAtTime(preset.vibratoDepth || 0, now);
    lfo.connect(lfoGain);
    lfoGain.connect(oscillator.detune);
    lfo.start(now);
    sources.push(lfo);
    modulationGains.push(lfoGain);
    oscillatorGain.gain.setValueAtTime(Number(definition.gain || 1), now);
    oscillator.connect(oscillatorGain);
    oscillatorGain.connect(filter);
    oscillator.start(now);
    oscillators.push(oscillator);
    oscillatorDetunes.push({ oscillator, baseDetune });
  });

  if (preset.pcmAttack) {
    const attackSource = context.createBufferSource();
    const attackGain = context.createGain();
    attackSource.buffer = makePcmAttackBuffer(context, preset.pcmAttack, baseFrequency, velocityGain);
    attackFilter.type = "lowpass";
    attackFilter.frequency.setValueAtTime(clamp(filterPeak * 1.25, 140, 18000), now);
    attackFilter.Q.setValueAtTime(clamp((preset.q ?? 0.6) * 0.8, 0.05, 6), now);
    attackGain.gain.setValueAtTime(0.88, now);
    attackGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.1, preset.pcmAttack === "bell" ? 0.7 : 0.26));
    attackSource.connect(attackFilter);
    attackFilter.connect(attackGain);
    attackGain.connect(shaper);
    attackSource.start(now);
    sources.push(attackSource);
  }

  if (preset.noise) {
    const noise = context.createBufferSource();
    const noiseGain = context.createGain();
    noise.buffer = makeNoiseBuffer(context);
    noise.loop = true;
    noiseGain.gain.setValueAtTime(Math.max(0, preset.noise) * velocityGain, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.035, decay * 0.55));
    noise.connect(noiseGain);
    noiseGain.connect(filter);
    noise.start(now);
    sources.push(noise);
  }

  filter.type = preset.filterType || "lowpass";
  filter.frequency.setValueAtTime(filterPeak, now);
  filter.frequency.exponentialRampToValueAtTime(filterBase, now + Math.max(0.012, decay));
  filter.Q.setValueAtTime(clamp(preset.q ?? 0.6, 0.05, 8), now);
  shaper.curve = makeSaturationCurve(preset.drive || 0);
  shaper.oversample = "2x";
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + attack);
  gain.gain.exponentialRampToValueAtTime(sustainLevel, now + attack + decay);

  filter.connect(shaper);
  shaper.connect(gain);
  gain.connect(destination);

  let tremolo = null;
  if (preset.tremolo) {
    const tremoloLfo = context.createOscillator();
    const tremoloGain = context.createGain();
    tremoloLfo.type = "sine";
    tremoloLfo.frequency.setValueAtTime(preset.tremolo, now);
    tremoloGain.gain.setValueAtTime(peak * 0.12, now);
    tremoloLfo.connect(tremoloGain);
    tremoloGain.connect(gain.gain);
    tremoloLfo.start(now);
    tremolo = tremoloLfo;
  }

  let stopped = false;

  return {
    setPitchBend(semitones = 0, time = context.currentTime) {
      oscillatorDetunes.forEach(({ oscillator, baseDetune }) => {
        oscillator.detune.cancelScheduledValues(time);
        oscillator.detune.setTargetAtTime(baseDetune + semitones * 100, time, 0.008);
      });
    },
    setModWheel(amount = 0, time = context.currentTime) {
      const normalized = clamp(amount, 0, 1);
      const presetDepth = preset.vibratoDepth || 0;
      modulationGains.forEach((lfoGain) => {
        lfoGain.gain.cancelScheduledValues(time);
        lfoGain.gain.setTargetAtTime(presetDepth + normalized * 42, time, 0.018);
      });
      filter.frequency.cancelScheduledValues(time);
      filter.frequency.setTargetAtTime(filterBase * (1 + normalized * 1.45), time, 0.025);
      filter.Q.setTargetAtTime(clamp((preset.q ?? 0.6) + normalized * 1.2, 0.05, 8), time, 0.025);
    },
    tapeStop({ time = context.currentTime, duration = 0.8, depth = 28, curve = 0.6 } = {}) {
      if (stopped) return;
      stopped = true;
      const stopDuration = Math.max(0.08, duration);
      const hold = clamp(curve, 0, 1) * stopDuration * 0.48;
      const dropStart = time + hold;
      const end = time + stopDuration;
      const finalDetune = -Math.max(1, depth) * 100;
      oscillatorDetunes.forEach(({ oscillator, baseDetune }) => {
        oscillator.detune.cancelScheduledValues(time);
        oscillator.detune.setValueAtTime(baseDetune, time);
        oscillator.detune.setTargetAtTime(baseDetune + finalDetune, dropStart, Math.max(0.02, (end - dropStart) * 0.3));
      });
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || sustainLevel), time);
      gain.gain.setTargetAtTime(0.0001, dropStart, Math.max(0.02, (end - dropStart) * 0.34));
      [...oscillators, ...sources, tremolo].filter(Boolean).forEach((source) => source.stop(end + 0.08));
    },
    stop(time = context.currentTime, hard = false) {
      if (stopped) return;
      stopped = true;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.0001), time);
      if (hard) {
        gain.gain.linearRampToValueAtTime(0.0001, time + 0.012);
        [...oscillators, ...sources, tremolo].filter(Boolean).forEach((source) => source.stop(time + 0.018));
        return;
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, time + release);
      [...oscillators, ...sources, tremolo].filter(Boolean).forEach((source) => source.stop(time + release + 0.03));
    },
  };
}

export function createSynthModule({
  root,
  audioContext,
  bpmInput,
  performanceState = { muted: false, solo: false },
  shouldPlay = () => true,
  bassContextProvider = () => null,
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
    clipboardNotes: [],
    insertTime: 0,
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
    pitchBendSemitones: 0,
    modWheel: 0,
    userPcmPreset: null,
    userPcmLibrary: [],
    fx: null,
    fxLfoTimer: null,
    fxLfoStartedAt: 0,
    fxReverbResizeTimer: null,
    pcmBuffers: new Map(),
    pcmLoading: new Map(),
    snapshots: readStoredSynthSnapshots(),
    activeSnapshotSlot: null,
    previousSnapshotSlot: null,
    controllerLane: "velocity",
  };

  const connectButton = root.querySelector(".midi-connect");
  const refreshButton = root.querySelector(".midi-refresh");
  const recordButton = root.querySelector(".midi-record");
  const playButton = root.querySelector(".midi-play");
  const overdubButton = root.querySelector(".midi-overdub");
  const clearButton = root.querySelector(".midi-clear");
  const generateButton = root.querySelector(".midi-generate");
  const quantizeButton = root.querySelector(".midi-quantize");
  const forceChordButton = root.querySelector(".midi-force-chord");
  const applyGrooveButton = root.querySelector(".midi-apply-groove");
  const muteButton = document.querySelector(".synth-mute");
  const soloButton = document.querySelector(".synth-solo");
  const inputSelect = root.querySelector(".midi-input-select");
  const programSelect = root.querySelector(".gm-program");
  const generateOctaveSelect = root.querySelector(".midi-generate-octave");
  const chordTypeSelect = root.querySelector(".midi-chord-type");
  const chordInversionSelect = root.querySelector(".midi-chord-inversion");
  const grooveTemplateSelect = root.querySelector(".midi-groove-template");
  const grooveAmountInput = root.querySelector(".midi-groove-amount");
  const synthLevelInput = root.querySelector(".synth-level");
  const synthCompressorInput = root.querySelector(".synth-compressor");
  const synthLimiterInput = root.querySelector(".synth-limiter");
  const synthCutoffInput = root.querySelector(".synth-cutoff");
  const synthResonanceInput = root.querySelector(".synth-resonance");
  const synthDriveInput = root.querySelector(".synth-drive");
  const synthAttackInput = root.querySelector(".synth-attack");
  const synthReleaseInput = root.querySelector(".synth-release");
  const synthReverbInput = root.querySelector(".synth-reverb");
  const synthReverbSizeInput = root.querySelector(".synth-reverb-size");
  const synthDelayInput = root.querySelector(".synth-delay");
  const synthTapeSpeedInput = root.querySelector(".synth-tape-speed");
  const synthDelayFeedbackInput = root.querySelector(".synth-delay-feedback");
  const synthAdaFlangerInput = root.querySelector(".synth-ada-flanger");
  const synthLowpassInput = root.querySelector(".synth-lowpass");
  const synthJunoChorusInput = root.querySelector(".synth-juno-chorus");
  const synthTransgateInput = root.querySelector(".synth-transgate");
  const synthTransgatePatternSelect = root.querySelector(".synth-transgate-pattern");
  const synthTransgateSyncSelect = root.querySelector(".synth-transgate-sync");
  const synthTapeStopEnable = root.querySelector(".synth-tape-stop-enable");
  const synthTapeStopTimeInput = root.querySelector(".synth-tape-stop-time");
  const synthTapeStopDepthInput = root.querySelector(".synth-tape-stop-depth");
  const synthTapeStopCurveInput = root.querySelector(".synth-tape-stop-curve");
  const synthLfoRows = [...root.querySelectorAll(".synth-lfo-row")];
  const lfoControlledInputs = [
    synthLevelInput,
    synthCompressorInput,
    synthLimiterInput,
    synthCutoffInput,
    synthResonanceInput,
    synthDriveInput,
    synthAttackInput,
    synthReleaseInput,
    synthReverbInput,
    synthReverbSizeInput,
    synthDelayInput,
    synthTapeSpeedInput,
    synthDelayFeedbackInput,
    synthAdaFlangerInput,
    synthLowpassInput,
    synthJunoChorusInput,
    synthTransgateInput,
  ].filter(Boolean);
  const lfoVisualTargets = [
    ["synthLevel", synthLevelInput, 0, 1.5],
    ["synthCompressor", synthCompressorInput, 0, 1],
    ["synthLimiter", synthLimiterInput, 0, 1],
    ["synthCutoff", synthCutoffInput, 0.2, 1.6],
    ["synthResonance", synthResonanceInput, 0, 2],
    ["synthDrive", synthDriveInput, 0, 2],
    ["synthAttack", synthAttackInput, 0, 2],
    ["synthRelease", synthReleaseInput, 0.2, 2.4],
    ["reverb", synthReverbInput, 0, 1],
    ["reverbSize", synthReverbSizeInput, 0, 1],
    ["delay", synthDelayInput, 0, 1],
    ["tapeSpeed", synthTapeSpeedInput, 0, 1],
    ["feedback", synthDelayFeedbackInput, 0, 1],
    ["ada", synthAdaFlangerInput, 0, 1],
    ["lowpass", synthLowpassInput, 0, 1],
    ["juno", synthJunoChorusInput, 0, 1],
    ["transgate", synthTransgateInput, 0, 1],
  ].filter(([, control]) => control);
  const userPcmInput = root.querySelector(".user-pcm-input");
  const userPcmDropZone = root.querySelector(".pcm-drop-zone");
  const userPcmName = root.querySelector(".user-pcm-name");
  const userPcmSelect = root.querySelector(".user-pcm-select");
  const userPcmDeleteButton = root.querySelector(".user-pcm-delete");
  const status = root.querySelector(".midi-status");
  const pianoRoll = root.querySelector(".piano-roll");
  const ruler = root.querySelector(".midi-ruler");
  const velocityLane = root.querySelector(".velocity-lane");
  const controllerLaneSelect = root.querySelector(".midi-controller-lane");
  const midiEditor = root.querySelector(".midi-editor");
  const gridArea = root.querySelector(".midi-grid-area");
  const keyboard = root.querySelector(".midi-keyboard");
  const toolButtons = [...root.querySelectorAll(".midi-tool")];
  const selectedNote = root.querySelector(".midi-selected-note");
  const selectedStart = root.querySelector(".midi-selected-start");
  const selectedLength = root.querySelector(".midi-selected-length");
  const selectedVelocity = root.querySelector(".midi-selected-velocity");
  const selectedProbability = root.querySelector(".midi-selected-probability");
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
    if (!state.fx) {
      state.fx = createSynthFxBus(state.context);
      scheduleReverbImpulseUpdate(true);
      updateSynthFx();
    }
    startSynthLfoClock();
    if (state.context.state === "suspended") state.context.resume();
  }

  function synthDestination() {
    ensureAudio();
    return state.fx?.input || state.context.destination;
  }

  function preset() {
    if (programSelect?.value === USER_PCM_PROGRAM && state.userPcmPreset) return state.userPcmPreset;
    return GM_PRESETS[programSelect?.value] || GM_PRESETS[0];
  }

  function controlBaseRaw(control, fallback = 0) {
    if (!control) return fallback;
    if (!control.dataset.lfoBaseValue) control.dataset.lfoBaseValue = control.value || String(fallback);
    return Number(control.dataset.lfoBaseValue || fallback);
  }

  function controlBaseNormalized(control, fallback = 0, min = 0, max = 1) {
    return clamp(controlBaseRaw(control, fallback) / 100, min, max);
  }

  function modulatedControlValue(control, fallback, mods, target, min = 0, max = 1) {
    return modulatedFxValue(controlBaseNormalized(control, fallback, min, max), mods, target, min, max);
  }

  function activePreset() {
    const base = preset();
    const mods = readFxLfoModulation();
    const cutoff = modulatedControlValue(synthCutoffInput, 100, mods, "synthCutoff", 0.2, 1.6);
    const resonance = modulatedControlValue(synthResonanceInput, 100, mods, "synthResonance", 0, 2);
    const drive = modulatedControlValue(synthDriveInput, 100, mods, "synthDrive", 0, 2);
    const attack = modulatedControlValue(synthAttackInput, 100, mods, "synthAttack", 0, 2);
    const release = modulatedControlValue(synthReleaseInput, 100, mods, "synthRelease", 0.2, 2.4);
    return {
      ...base,
      brightness: clamp((base.brightness ?? 2200) * cutoff, 80, 14000),
      q: clamp((base.q ?? 0.6) * resonance, 0.05, 10),
      drive: clamp((base.drive ?? 0.08) * drive, 0, 1),
      attack: Math.max(0.001, (base.attack ?? 0.006) * attack),
      release: Math.max(0.012, (base.release ?? 0.32) * release),
    };
  }

  function synthLevel() {
    const mods = readFxLfoModulation();
    return modulatedControlValue(synthLevelInput, 100, mods, "synthLevel", 0, 1.5) * presetLevelCompensation(activePreset());
  }

  function presetLevelCompensation(currentPreset) {
    const baseGain = Number(currentPreset?.gain ?? (currentPreset?.samples ? 0.34 : 0.24));
    const target = currentPreset?.samples ? 0.34 : 0.24;
    return clamp(target / Math.max(0.08, baseGain), 0.62, 1.72);
  }

  function transgateAmount() {
    const mods = readFxLfoModulation();
    return modulatedControlValue(synthTransgateInput, 0, mods, "transgate", 0, 1);
  }

  function transgatePatternValue(stepIndex) {
    const sync = synthTransgateSyncSelect?.value || "sixteenth";
    const divisor = transgateSyncDivisor(sync);
    const step = ((Math.floor(Math.round(stepIndex) / divisor) % 16) + 16) % 16;
    const patterns = {
      pulse: [1, 0.16, 0.82, 0.16, 1, 0.2, 0.72, 0.18, 1, 0.16, 0.82, 0.16, 1, 0.24, 0.6, 0.18],
      offbeat: [0.18, 1, 0.24, 0.86, 0.18, 1, 0.24, 0.76, 0.18, 1, 0.24, 0.86, 0.18, 1, 0.3, 0.7],
      chop: [1, 0.08, 0.12, 0.08, 0.9, 0.08, 0.55, 0.08, 1, 0.08, 0.12, 0.08, 0.8, 0.08, 0.48, 0.08],
      syncopate: [1, 0.12, 0.56, 0.92, 0.16, 0.86, 0.18, 0.68, 1, 0.14, 0.5, 0.9, 0.16, 0.78, 0.36, 0.14],
    };
    const selected = patterns[synthTransgatePatternSelect?.value || "pulse"] || patterns.pulse;
    return selected[step] ?? 1;
  }

  function transgateSyncDivisor(sync = synthTransgateSyncSelect?.value || "sixteenth") {
    if (sync === "quarter") return 4;
    if (sync === "eighth") return 2;
    return 1;
  }

  function applyTransgateStep(stepIndex, scheduledTime = state.context?.currentTime || 0) {
    if (!state.fx?.transgate || !state.context) return;
    const amount = transgateAmount();
    const target = 1 - amount * (1 - transgatePatternValue(stepIndex));
    const time = Math.max(state.context.currentTime, scheduledTime);
    state.fx.transgate.gain.cancelScheduledValues(time);
    state.fx.transgate.gain.setTargetAtTime(clamp(target, 0.035, 1), time, 0.006 + (1 - amount) * 0.018);
  }

  function lfoRateMultiplier(rate) {
    if (rate === "twoBars") return 0.125;
    if (rate === "whole") return 0.25;
    if (rate === "half") return 0.5;
    if (rate === "eighth") return 2;
    if (rate === "sixteenth") return 4;
    return 1;
  }

  function readFxLfoModulation() {
    const mods = {
      reverb: 0,
      reverbSize: 0,
      delay: 0,
      tapeSpeed: 0,
      feedback: 0,
      ada: 0,
      lowpass: 0,
      juno: 0,
      synthCutoff: 0,
      synthResonance: 0,
      synthDrive: 0,
      synthCompressor: 0,
      synthLimiter: 0,
      synthLevel: 0,
      synthAttack: 0,
      synthRelease: 0,
      transgate: 0,
    };
    if (!state.context) return mods;
    const bpm = clamp(Number(bpmInput?.value || 120), 40, 220);
    const beatHz = bpm / 60;
    const elapsed = Math.max(0, state.context.currentTime - state.fxLfoStartedAt);
    synthLfoRows.forEach((row, index) => {
      const target = row.querySelector(".synth-lfo-target")?.value || "off";
      if (target === "off" || !(target in mods)) return;
      const depth = clamp(Number(row.querySelector(".synth-lfo-depth")?.value || 0) / 100, 0, 1);
      if (depth <= 0) return;
      const rate = row.querySelector(".synth-lfo-rate")?.value || "quarter";
      const phase = elapsed * beatHz * lfoRateMultiplier(rate) * Math.PI * 2 + index * 0.37;
      mods[target] += Math.sin(phase) * depth * 0.45;
    });
    Object.keys(mods).forEach((key) => {
      mods[key] = clamp(mods[key], -0.85, 0.85);
    });
    return mods;
  }

  function modulatedFxValue(input, mods, target, min = 0, max = 1) {
    return clamp(input + (mods[target] || 0), min, max);
  }

  function lfoTargetIsActive(target) {
    return synthLfoRows.some((row) => {
      const selectedTarget = row.querySelector(".synth-lfo-target")?.value || "off";
      const depth = Number(row.querySelector(".synth-lfo-depth")?.value || 0);
      return selectedTarget === target && depth > 0;
    });
  }

  function updateLfoControlledFaders(mods) {
    lfoVisualTargets.forEach(([target, control, min, max]) => {
      if (!control) return;
      const active = lfoTargetIsActive(target);
      control.classList.toggle("is-lfo-moving", active);
      if (!active) return;
      const base = controlBaseNormalized(control, Number(control.value || 0), min, max);
      const value = modulatedFxValue(base, mods, target, min, max);
      control.value = String(Math.round(value * 100));
    });
  }

  function startSynthLfoClock() {
    if (state.fxLfoTimer) return;
    state.fxLfoStartedAt = state.context?.currentTime || 0;
    state.fxLfoTimer = window.setInterval(() => {
      if (!state.fx || !state.context) return;
      updateSynthFx();
    }, 33);
  }

  function scheduleReverbImpulseUpdate(immediate = false) {
    if (!state.fx || !state.context) return;
    window.clearTimeout(state.fxReverbResizeTimer);
    const update = () => {
      if (!state.fx || !state.context) return;
      const reverbSize = clamp(Number(synthReverbSizeInput?.value || 55) / 100, 0, 1);
      const reverbSeconds = 2.4 + reverbSize * 8.8;
      if (Math.abs(reverbSeconds - state.fx.reverbSeconds) <= 0.25) return;
      state.fx.reverb.buffer = makeReverbImpulse(state.context, reverbSeconds, 3.6 + reverbSize * 4.8);
      state.fx.reverbSeconds = reverbSeconds;
    };
    if (immediate) {
      update();
      return;
    }
    state.fxReverbResizeTimer = window.setTimeout(update, 520);
  }

  function updateSynthFx() {
    if (!state.fx || !state.context) return;
    const now = state.context.currentTime;
    const mods = readFxLfoModulation();
    updateLfoControlledFaders(mods);
    const reverb = modulatedControlValue(synthReverbInput, 0, mods, "reverb");
    const reverbSizeMotion = mods.reverbSize || 0;
    const delayMix = modulatedControlValue(synthDelayInput, 0, mods, "delay");
    const tapeSpeed = modulatedControlValue(synthTapeSpeedInput, 58, mods, "tapeSpeed");
    const feedback = modulatedControlValue(synthDelayFeedbackInput, 0, mods, "feedback");
    const ada = modulatedControlValue(synthAdaFlangerInput, 0, mods, "ada");
    const lowpassOpen = modulatedControlValue(synthLowpassInput, 100, mods, "lowpass");
    const juno = modulatedControlValue(synthJunoChorusInput, 0, mods, "juno");
    const gate = modulatedControlValue(synthTransgateInput, 0, mods, "transgate");
    const compressorAmount = modulatedControlValue(synthCompressorInput, 45, mods, "synthCompressor");
    const limiterAmount = modulatedControlValue(synthLimiterInput, 70, mods, "synthLimiter");
    const delayTime = 0.62 * (0.16 / 0.62) ** tapeSpeed;
    state.fx.leveler.threshold.setTargetAtTime(-8 - compressorAmount * 24, now, 0.04);
    state.fx.leveler.knee.setTargetAtTime(24 - compressorAmount * 14, now, 0.04);
    state.fx.leveler.ratio.setTargetAtTime(1.4 + compressorAmount * 6.6, now, 0.04);
    state.fx.leveler.attack.setTargetAtTime(0.018 - compressorAmount * 0.014, now, 0.04);
    state.fx.leveler.release.setTargetAtTime(0.22 - compressorAmount * 0.12, now, 0.04);
    state.fx.output.gain.setTargetAtTime(1 - compressorAmount * 0.1 - limiterAmount * 0.08, now, 0.04);
    state.fx.limiter.threshold.setTargetAtTime(-0.5 - limiterAmount * 8.5, now, 0.035);
    state.fx.limiter.knee.setTargetAtTime(8 - limiterAmount * 8, now, 0.035);
    state.fx.limiter.ratio.setTargetAtTime(4 + limiterAmount * 28, now, 0.035);
    state.fx.limiter.attack.setTargetAtTime(0.008 - limiterAmount * 0.0065, now, 0.035);
    state.fx.limiter.release.setTargetAtTime(0.14 - limiterAmount * 0.085, now, 0.035);
    state.fx.reverbGain.gain.setTargetAtTime(clamp(reverb + reverbSizeMotion * 0.16, 0, 1) * 0.74, now, 0.03);
    state.fx.delay.delayTime.setTargetAtTime(clamp(delayTime, 0.16, 0.62), now, 0.72);
    state.fx.delayTone.frequency.setTargetAtTime(1350 + tapeSpeed * 3300, now, 0.14);
    state.fx.delayDrive.curve = makeSaturationCurve(0.1 + feedback * 0.32);
    state.fx.delayFeedback.gain.setTargetAtTime(feedback * 0.58, now, 0.12);
    state.fx.delayGain.gain.setTargetAtTime(delayMix * 0.56, now, 0.03);
    state.fx.adaDelay.delayTime.setTargetAtTime(0.003 + ada * 0.004, now, 0.04);
    state.fx.adaLfo.frequency.setTargetAtTime(0.12 + ada * 0.48, now, 0.04);
    state.fx.adaDepth.gain.setTargetAtTime(ada * 0.0038, now, 0.04);
    state.fx.adaFeedback.gain.setTargetAtTime(0.06 + ada * 0.52, now, 0.04);
    state.fx.adaGain.gain.setTargetAtTime(ada * 0.5, now, 0.03);
    const lowpassAmount = 1 - lowpassOpen;
    const lowpassFrequency = 240 * (18000 / 240) ** lowpassOpen;
    state.fx.dry.gain.setTargetAtTime(1 - lowpassAmount * 0.88, now, 0.035);
    state.fx.lowpass.frequency.setTargetAtTime(clamp(lowpassFrequency, 180, 18000), now, 0.045);
    state.fx.lowpass.Q.setTargetAtTime(0.58 + lowpassAmount * 2.1, now, 0.045);
    state.fx.lowpassGain.gain.setTargetAtTime(lowpassAmount * 0.88, now, 0.035);
    state.fx.junoLfo.frequency.setTargetAtTime(0.55 + juno * 1.35, now, 0.05);
    state.fx.junoDepthA.gain.setTargetAtTime(juno * 0.0045, now, 0.05);
    state.fx.junoDepthB.gain.setTargetAtTime(juno * -0.0038, now, 0.05);
    state.fx.junoGain.gain.setTargetAtTime(juno * 0.44, now, 0.03);
    if (gate <= 0.001) state.fx.transgate.gain.setTargetAtTime(1, now, 0.03);
  }

  function generateOctaveOffset() {
    return Math.max(-4, Math.min(2, Number(generateOctaveSelect?.value || -1)));
  }

  function generateDensityAmount() {
    return 0.6;
  }

  function sampleBuffersForPreset(targetPreset = preset()) {
    if (!targetPreset.samples) return [];
    return targetPreset.samples.map((sample) => ({
      ...sample,
      buffer: state.pcmBuffers.get(sample.path),
    }));
  }

  async function loadPcmSample(sample) {
    if (state.pcmBuffers.has(sample.path)) return state.pcmBuffers.get(sample.path);
    if (state.pcmLoading.has(sample.path)) return state.pcmLoading.get(sample.path);
    ensureAudio();
    const loading = fetch(sample.path)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((arrayBuffer) => state.context.decodeAudioData(arrayBuffer))
      .then((buffer) => {
        state.pcmBuffers.set(sample.path, buffer);
        state.pcmLoading.delete(sample.path);
        return buffer;
      })
      .catch((error) => {
        state.pcmLoading.delete(sample.path);
        throw error;
      });
    state.pcmLoading.set(sample.path, loading);
    return loading;
  }

  async function loadPcmPreset(targetPreset = preset()) {
    if (!targetPreset.samples) return;
    const unloaded = targetPreset.samples.filter((sample) => !state.pcmBuffers.has(sample.path));
    if (!unloaded.length) return;
    setStatus(`Loading ${targetPreset.name} samples...`);
    try {
      await Promise.all(unloaded.map(loadPcmSample));
      setStatus(`${targetPreset.name} samples ready.`);
    } catch (error) {
      console.warn("Could not load PCM samples.", error);
      setStatus(`PCM load failed: ${error?.message || "unknown error"}`);
    }
  }

  function ensureUserPcmOption(name = "User PCM") {
    if (!programSelect) return;
    let option = [...programSelect.options].find((item) => item.value === USER_PCM_PROGRAM);
    if (!option) {
      option = document.createElement("option");
      option.value = USER_PCM_PROGRAM;
      programSelect.appendChild(option);
    }
    option.textContent = name;
  }

  function setUserPcmPreset({ fileName, samplePath, buffer }) {
    state.pcmBuffers.set(samplePath, buffer);
    state.userPcmPreset = {
      name: `User PCM: ${fileName}`,
      samples: [{ path: samplePath, root: 60 }],
      loopSamples: buffer.duration < 0.25,
      attack: 0.003,
      decay: buffer.duration < 0.25 ? 0.12 : 0.42,
      sustain: buffer.duration < 0.25 ? 0.72 : 0.28,
      release: buffer.duration < 0.25 ? 0.18 : 0.54,
      brightness: 5200,
      filterType: "lowpass",
      q: 0.55,
      env: 0.18,
      gain: buffer.duration < 0.25 ? 0.17 : 0.32,
    };
    ensureUserPcmOption(`User PCM: ${fileName.replace(/\.[^.]+$/, "")}`);
    if (programSelect) programSelect.value = USER_PCM_PROGRAM;
    if (userPcmName) userPcmName.textContent = fileName;
  }

  async function refreshUserPcmLibrary(selectedId = "") {
    try {
      state.userPcmLibrary = await listStoredUserPcms();
      if (!userPcmSelect) return;
      userPcmSelect.innerHTML = "";
      userPcmSelect.appendChild(new Option(state.userPcmLibrary.length ? "Choose PCM" : "No saved PCM", ""));
      state.userPcmLibrary.forEach((sample) => {
        userPcmSelect.appendChild(new Option(sample.fileName || "User PCM", sample.id));
      });
      if (selectedId && state.userPcmLibrary.some((sample) => sample.id === selectedId)) {
        userPcmSelect.value = selectedId;
      }
    } catch (error) {
      console.warn("Could not refresh user PCM library.", error);
    }
  }

  async function loadUserPcmRecord(stored, messagePrefix = "Loaded") {
    if (!stored?.arrayBuffer || !stored.fileName) return null;
    ensureAudio();
    const buffer = await state.context.decodeAudioData(stored.arrayBuffer.slice(0));
    const samplePath = stored.samplePath || `user-pcm:stored:${stored.id || Date.now()}:${stored.fileName}`;
    setUserPcmPreset({ fileName: stored.fileName, samplePath, buffer });
    if (userPcmSelect && stored.id) userPcmSelect.value = stored.id;
    setStatus(`${messagePrefix} User PCM: ${stored.fileName}. Root note: C4.`);
    return stored;
  }

  async function restoreUserPcm() {
    try {
      await refreshUserPcmLibrary();
      const stored = await readStoredUserPcm();
      if (!stored) return;
      ensureUserPcmOption(stored.fileName ? `User PCM: ${stored.fileName.replace(/\.[^.]+$/, "")}` : "User PCM");
      if (userPcmSelect && stored.id) userPcmSelect.value = stored.id;
      if (userPcmName) userPcmName.textContent = stored.fileName || "Saved User PCM";
      setStatus(`Saved User PCM ready: ${stored.fileName || "sample"}. Select it to load.`);
    } catch (error) {
      console.warn("Could not restore user PCM.", error);
    }
  }

  async function loadUserPcmFile(file) {
    if (!file) return;
    if (!file.type.startsWith("audio/") && !/\.(wav|aif|aiff|mp3|ogg|flac)$/i.test(file.name)) {
      setStatus("User PCM rejected: audio file required.");
      return;
    }
    ensureAudio();
    setStatus(`Loading user PCM: ${file.name}...`);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = await state.context.decodeAudioData(arrayBuffer.slice(0));
      const sampleId = `pcm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const samplePath = `user-pcm:${sampleId}:${file.name}`;
      setUserPcmPreset({ fileName: file.name, samplePath, buffer });
      const storedSample = await saveStoredUserPcm({
        id: sampleId,
        fileName: file.name,
        samplePath,
        type: file.type || "audio/*",
        savedAt: new Date().toISOString(),
        arrayBuffer,
      });
      await refreshUserPcmLibrary(storedSample.id);
      setStatus(`${file.name} loaded and saved as User PCM. Root note: C4.`);
    } catch (error) {
      console.warn("Could not load user PCM.", error);
      setStatus(`User PCM load failed: ${error?.message || "unknown error"}`);
    }
  }

  async function loadSelectedUserPcm() {
    const id = userPcmSelect?.value;
    if (!id) return;
    try {
      const stored = await readStoredUserPcmById(id);
      if (!stored) return;
      await saveStoredUserPcm(stored);
      await loadUserPcmRecord(stored);
    } catch (error) {
      console.warn("Could not load selected user PCM.", error);
      setStatus(`PCM load failed: ${error?.message || "unknown error"}`);
    }
  }

  async function deleteSelectedUserPcm() {
    const id = userPcmSelect?.value;
    if (!id) return;
    try {
      await deleteStoredUserPcm(id);
      state.userPcmPreset = null;
      if (programSelect?.value === USER_PCM_PROGRAM) programSelect.value = "0";
      if (userPcmName) userPcmName.textContent = "Drop WAV/AIFF";
      await refreshUserPcmLibrary();
      setStatus("Selected User PCM deleted.");
    } catch (error) {
      console.warn("Could not delete selected user PCM.", error);
      setStatus(`PCM delete failed: ${error?.message || "unknown error"}`);
    }
  }

  function harmonicContext() {
    const bassContext = typeof bassContextProvider === "function" ? bassContextProvider() : null;
    const rootSelect = document.querySelector(".bass-root");
    const scaleSelect = document.querySelector(".bass-scale");
    const rootNote = Number(bassContext?.rootNote ?? rootSelect?.value ?? 45);
    const scaleName = bassContext?.scaleName || scaleSelect?.value || "minor";
    return {
      rootNote,
      scaleName,
      intervals: SCALES[scaleName] || SCALES.minor,
    };
  }

  function generationBassContext() {
    const bassContext = typeof bassContextProvider === "function" ? bassContextProvider() : null;
    const pattern = Array.isArray(bassContext?.pattern) ? bassContext.pattern : [];
    const stepCount = Math.max(1, Number(bassContext?.stepCount || pattern.length || 16));
    const activeSteps = pattern.filter((step) => step.active);
    if (!activeSteps.length) {
      return { hasBass: false, stepCount, active: new Map(), answerSteps: new Set(), counterSteps: new Set(), avoidSteps: new Set(), accents: new Set() };
    }
    const active = new Map();
    const answerSteps = new Set();
    const counterSteps = new Set();
    const avoidSteps = new Set();
    const accents = new Set();
    activeSteps.forEach((step) => {
      const index = ((Number(step.index) % stepCount) + stepCount) % stepCount;
      const degree = Number.isFinite(Number(step.degree)) ? Number(step.degree) : 0;
      active.set(index, {
        degree,
        accent: Boolean(step.accent),
        tie: Boolean(step.tie),
      });
      if (step.accent) accents.add(index);
      if (!step.accent) avoidSteps.add(index);
      answerSteps.add((index + 1) % stepCount);
      answerSteps.add((index + 2) % stepCount);
      counterSteps.add(index);
      counterSteps.add((index + 1) % stepCount);
      counterSteps.add((index + 3) % stepCount);
      counterSteps.add((index + Math.floor(stepCount / 2)) % stepCount);
    });
    return { hasBass: true, stepCount, active, answerSteps, counterSteps, avoidSteps, accents };
  }

  function existingLoopContext(loopStart, loopEnd, grid) {
    const notes = state.notes.filter((event) => event.start >= loopStart - 0.001 && event.start < loopEnd - 0.001);
    if (!notes.length) return { hasLoop: false, steps: new Set(), averageNote: null, densityHint: 0 };
    const steps = new Set();
    let totalNote = 0;
    notes.forEach((event) => {
      const localStart = Math.max(0, event.start - loopStart);
      steps.add(Math.round(localStart / grid) % 16);
      totalNote += Number(event.note || 60);
    });
    return {
      hasLoop: true,
      steps,
      averageNote: totalNote / notes.length,
      densityHint: clamp(notes.length / Math.max(1, Math.round((loopEnd - loopStart) / grid)), 0, 1),
    };
  }

  function contextualRhythmStep(stepIndex, bassContext, loopContext) {
    const bassStep = stepIndex % bassContext.stepCount;
    const loopStep = stepIndex % 16;
    return {
      bassHit: bassContext.active.get(bassStep) || null,
      bassAnswer: bassContext.answerSteps.has(bassStep),
      bassCounter: bassContext.counterSteps.has(bassStep),
      bassAvoid: bassContext.avoidSteps.has(bassStep),
      bassAccent: bassContext.accents.has(bassStep),
      loopHit: loopContext.steps.has(loopStep),
    };
  }

  function nearestBassDegree(stepIndex, bassContext) {
    if (!bassContext.hasBass || !bassContext.active.size) return 0;
    let bestDistance = Infinity;
    let bestDegree = 0;
    bassContext.active.forEach((step, index) => {
      const forward = (stepIndex - index + bassContext.stepCount) % bassContext.stepCount;
      const backward = (index - stepIndex + bassContext.stepCount) % bassContext.stepCount;
      const distance = Math.min(forward, backward);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestDegree = step.degree;
      }
    });
    return bestDegree;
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
        level: synthLevelInput?.value || "100",
        compressor: synthCompressorInput?.value || "45",
        limiter: synthLimiterInput?.value || "70",
        transgate: synthTransgateInput?.value || "0",
        transgatePattern: synthTransgatePatternSelect?.value || "pulse",
        transgateSync: synthTransgateSyncSelect?.value || "sixteenth",
        tapeStopEnable: synthTapeStopEnable?.value || "off",
        tapeStopTime: synthTapeStopTimeInput?.value || "45",
        tapeStopDepth: synthTapeStopDepthInput?.value || "28",
        tapeStopCurve: synthTapeStopCurveInput?.value || "62",
      },
      notes: state.notes.map((event) => ({
        note: clamp(Number(event.note), LOW_NOTE, HIGH_NOTE),
        velocity: clamp(Number(event.velocity || 100), 1, 127),
        probability: noteProbability(event),
        start: Math.max(0, Number(event.start || 0)),
        duration: Math.max(0.01, Number(event.duration || snapGrid())),
      })),
    };
  }

  function applySynthSnapshot(snapshot, slotIndex = null) {
    if (!snapshot) return;
    const controls = snapshot.controls || {};
    if (barsInput) barsInput.value = controls.bars || "8";
    if (loopStartInput) loopStartInput.value = controls.loopStart || "1";
    if (loopEndInput) loopEndInput.value = controls.loopEnd || "3";
    if (snapSelect) snapSelect.value = controls.snap || "16";
    if (zoomSelect) zoomSelect.value = controls.zoom || "1.5";
    if (vzoomSelect) vzoomSelect.value = controls.vzoom || "1";
    if (programSelect) programSelect.value = controls.program || "0";
    if (synthLevelInput) synthLevelInput.value = controls.level || "100";
    if (synthCompressorInput) synthCompressorInput.value = controls.compressor || "45";
    if (synthLimiterInput) synthLimiterInput.value = controls.limiter || "70";
    if (synthTransgateInput) synthTransgateInput.value = controls.transgate || "0";
    if (synthTransgatePatternSelect) synthTransgatePatternSelect.value = controls.transgatePattern || "pulse";
    if (synthTransgateSyncSelect) synthTransgateSyncSelect.value = controls.transgateSync || "sixteenth";
    if (synthTapeStopEnable) synthTapeStopEnable.value = controls.tapeStopEnable || "off";
    if (synthTapeStopTimeInput) synthTapeStopTimeInput.value = controls.tapeStopTime || "45";
    if (synthTapeStopDepthInput) synthTapeStopDepthInput.value = controls.tapeStopDepth || "28";
    if (synthTapeStopCurveInput) synthTapeStopCurveInput.value = controls.tapeStopCurve || "62";
    clampLoopControls();
    updateZoom();
    state.notes = (snapshot.notes || []).map((event) => clampNoteToTimeline({
      note: clamp(Number(event.note || 60), LOW_NOTE, HIGH_NOTE),
      velocity: clamp(Number(event.velocity || 100), 1, 127),
      probability: noteProbability(event),
      start: Math.max(0, Number(event.start || 0)),
      duration: Math.max(snapGrid(), Number(event.duration || snapGrid())),
    }));
    clearSelection();
    renderNotes();
    if (state.playing) resyncAfterTimelineChange();
    if (Number.isFinite(slotIndex) && state.activeSnapshotSlot !== slotIndex) {
      state.previousSnapshotSlot = state.activeSnapshotSlot;
    }
    state.activeSnapshotSlot = Number.isFinite(slotIndex) ? slotIndex : null;
    renderSnapshots();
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

  function noteProbability(event) {
    return clamp(Number(event?.probability ?? 100), 0, 100);
  }

  function noteShouldPlay(event) {
    return Math.random() * 100 < noteProbability(event);
  }

  function controllerLaneMode() {
    const mode = controllerLaneSelect?.value || state.controllerLane || "velocity";
    return ["velocity", "probability", "duration"].includes(mode) ? mode : "velocity";
  }

  function controllerLaneLabel(mode = controllerLaneMode()) {
    if (mode === "probability") return "Probability";
    if (mode === "duration") return "Length";
    return "Velocity";
  }

  function controllerLaneValue(event, mode = controllerLaneMode()) {
    if (mode === "probability") return noteProbability(event);
    if (mode === "duration") {
      return clamp(Math.round((event.duration / Math.max(0.0001, snapGrid())) * 100) / 100, 1, 16);
    }
    return clamp(Number(event.velocity || 100), 1, 127);
  }

  function controllerLaneNormalized(event, mode = controllerLaneMode()) {
    if (mode === "probability") return noteProbability(event) / 100;
    if (mode === "duration") {
      const steps = controllerLaneValue(event, "duration");
      return clamp((steps - 1) / 15, 0, 1);
    }
    return clamp(Number(event.velocity || 100) / 127, 0, 1);
  }

  function controllerLaneText(event, mode = controllerLaneMode()) {
    if (mode === "probability") return `${Math.round(noteProbability(event))}%`;
    if (mode === "duration") return `${controllerLaneValue(event, "duration")}x`;
    return String(Math.round(controllerLaneValue(event, "velocity")));
  }

  function setControllerLaneValue(event, amount, mode = controllerLaneMode()) {
    if (mode === "probability") {
      event.probability = Math.round(clamp(amount * 100, 0, 100));
      return;
    }
    if (mode === "duration") {
      const steps = clamp(Math.round((1 + amount * 15) * 4) / 4, 1, 16);
      event.duration = Math.max(snapGrid(), steps * snapGrid());
      clampNoteToTimeline(event);
      return;
    }
    event.velocity = Math.round(clamp(amount * 127, 1, 127));
  }

  function clampNoteToTimeline(event) {
    const maxEnd = timelineLength();
    event.start = clamp(event.start, 0, Math.max(0, maxEnd - snapGrid()));
    event.duration = clamp(event.duration, snapGrid(), maxEnd - event.start);
    event.probability = noteProbability(event);
    return event;
  }

  function updateZoom() {
    const zoom = clamp(Number(zoomSelect?.value || 1), 1, 4);
    if (gridArea) gridArea.style.setProperty("--midi-zoom", String(zoom));
    const verticalZoom = clamp(Number(vzoomSelect?.value || 1), 1, 3);
    root.style.setProperty("--midi-vzoom", String(verticalZoom));
  }

  function stepMidiZoom(direction) {
    if (!zoomSelect) return false;
    const options = [...zoomSelect.options].map((option) => Number(option.value)).filter(Number.isFinite);
    if (!options.length) return false;
    const current = Number(zoomSelect.value || options[0]);
    const currentIndex = Math.max(0, options.findIndex((value) => value === current));
    const nextIndex = clamp(currentIndex + direction, 0, options.length - 1);
    if (nextIndex === currentIndex) return true;
    const beforeLeft = midiEditor?.scrollLeft || 0;
    const beforeWidth = gridArea?.scrollWidth || 1;
    const centerRatio = (beforeLeft + (midiEditor?.clientWidth || 0) / 2) / beforeWidth;
    zoomSelect.value = String(options[nextIndex]);
    updateZoom();
    renderNotes();
    if (midiEditor && gridArea) {
      const nextWidth = gridArea.scrollWidth || beforeWidth;
      midiEditor.scrollLeft = Math.max(0, centerRatio * nextWidth - midiEditor.clientWidth / 2);
    }
    setStatus(`MIDI zoom ${zoomSelect.selectedOptions[0]?.textContent || `${options[nextIndex]}x`}.`);
    return true;
  }

  function stepMidiVerticalZoom(direction) {
    if (!vzoomSelect) return false;
    const options = [...vzoomSelect.options].map((option) => Number(option.value)).filter(Number.isFinite);
    if (!options.length) return false;
    const current = Number(vzoomSelect.value || options[0]);
    const currentIndex = Math.max(0, options.findIndex((value) => value === current));
    const nextIndex = clamp(currentIndex + direction, 0, options.length - 1);
    if (nextIndex === currentIndex) return true;
    const beforeTop = midiEditor?.scrollTop || 0;
    const beforeHeight = gridArea?.scrollHeight || 1;
    const centerRatio = (beforeTop + (midiEditor?.clientHeight || 0) / 2) / beforeHeight;
    vzoomSelect.value = String(options[nextIndex]);
    updateZoom();
    renderNotes();
    if (midiEditor && gridArea) {
      const nextHeight = gridArea.scrollHeight || beforeHeight;
      midiEditor.scrollTop = Math.max(0, centerRatio * nextHeight - midiEditor.clientHeight / 2);
    }
    setStatus(`MIDI vertical zoom ${vzoomSelect.selectedOptions[0]?.textContent || `${options[nextIndex]}x`}.`);
    return true;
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

  function ensureInsertLine() {
    if (!gridArea) return null;
    let line = gridArea.querySelector(".midi-insert-line");
    if (!line) {
      line = document.createElement("div");
      line.className = "midi-insert-line";
      gridArea.appendChild(line);
    }
    return line;
  }

  function setInsertTime(time, visible = true) {
    state.insertTime = clamp(snapTime(Number(time || 0), snapGrid()), 0, timelineLength());
    const line = ensureInsertLine();
    if (!line) return;
    line.style.left = `${(state.insertTime / timelineLength()) * 100}%`;
    line.classList.toggle("is-visible", visible);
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
    if (selectedProbability) selectedProbability.textContent = event ? `${Math.round(noteProbability(event))}%` : "--";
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
      const key = `${event.note}:${event.start}:${event.duration}:${event.velocity}:${noteProbability(event)}`;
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
      button.className = `snapshot-slot${snapshot ? " is-saved" : ""}${state.activeSnapshotSlot === slotIndex ? " is-active" : ""}${state.previousSnapshotSlot === slotIndex ? " is-previous" : ""}`;
      button.type = "button";
      button.textContent = String(slotIndex + 1);
      button.title = snapshot
        ? `Load synth snapshot ${slotIndex + 1}. Shift-click overwrites. Alt-click clears.`
        : `Save synth snapshot ${slotIndex + 1}`;
      button.addEventListener("click", (event) => {
        if (event.altKey) {
          state.snapshots[slotIndex] = null;
          if (state.activeSnapshotSlot === slotIndex) state.activeSnapshotSlot = null;
          if (state.previousSnapshotSlot === slotIndex) state.previousSnapshotSlot = null;
          writeStoredSynthSnapshots(state.snapshots);
          renderSnapshots();
          setStatus(`Synth snapshot ${slotIndex + 1} cleared.`);
          return;
        }
        if (!state.snapshots[slotIndex] || event.shiftKey) {
          state.snapshots[slotIndex] = createSynthSnapshot();
          if (state.activeSnapshotSlot !== slotIndex) state.previousSnapshotSlot = state.activeSnapshotSlot;
          state.activeSnapshotSlot = slotIndex;
          writeStoredSynthSnapshots(state.snapshots);
          renderSnapshots();
          setStatus(`Synth snapshot ${slotIndex + 1} saved.`);
          return;
        }
        applySynthSnapshot(state.snapshots[slotIndex], slotIndex);
      });
      snapshotRoot.appendChild(button);
    });
  }

  function renderNotes() {
    if (!pianoRoll) return;
    pianoRoll.innerHTML = "";
    if (ruler) ruler.innerHTML = "";
    if (velocityLane) velocityLane.innerHTML = "";
    const maxEnd = timelineLength();
    const snapPercent = (snapGrid() / maxEnd) * 100;
    const barPercent = (secondsPerBar(bpmInput?.value) / maxEnd) * 100;
    pianoRoll.style.setProperty("--snap-width", `${snapPercent}%`);
    pianoRoll.style.setProperty("--bar-width", `${barPercent}%`);
    if (velocityLane) {
      const mode = controllerLaneMode();
      velocityLane.style.setProperty("--snap-width", `${snapPercent}%`);
      velocityLane.style.setProperty("--bar-width", `${barPercent}%`);
      velocityLane.dataset.mode = mode;
      velocityLane.dataset.label = controllerLaneLabel(mode);
    }
    setInsertTime(state.insertTime, true);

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
      block.title = "Drag moves note. Drag right edge resizes. Ctrl-click cuts. Alt-drag pans.";
      const handle = document.createElement("span");
      handle.className = "midi-note-resize";
      block.appendChild(handle);
      block.addEventListener("click", (clickEvent) => {
        if (clickEvent.ctrlKey || clickEvent.metaKey) {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
          splitNoteAtPointer(index, clickEvent);
          return;
        }
        selectSingle(index);
        if (state.tool !== "erase") return;
        state.notes.splice(index, 1);
        clearSelection();
        renderNotes();
      });
      block.addEventListener("pointerdown", (pointerEvent) => {
        if (pointerEvent.ctrlKey || pointerEvent.metaKey) return;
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

      if (velocityLane) {
        const mode = controllerLaneMode();
        const bar = document.createElement("button");
        const normalized = controllerLaneNormalized(event, mode);
        bar.className = `velocity-bar controller-bar controller-${mode}${state.selectedIndices.has(index) ? " is-selected" : ""}`;
        bar.type = "button";
        bar.style.left = `${left}%`;
        bar.style.height = `${Math.max(10, normalized * 100)}%`;
        bar.dataset.value = controllerLaneText(event, mode);
        bar.title = `${controllerLaneLabel(mode)}: drag up/down to edit.`;
        bar.addEventListener("pointerdown", (pointerEvent) => {
          pointerEvent.preventDefault();
          selectSingle(index);
          const rect = velocityLane.getBoundingClientRect();
          function move(moveEvent) {
            const amount = 1 - clamp((moveEvent.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
            setControllerLaneValue(event, amount, mode);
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
        velocityLane.appendChild(bar);
      }
    });
    updateInspector();
  }

  function playSingleNote(event, delay = 0) {
    ensureAudio();
    window.setTimeout(() => {
      const currentPreset = activePreset();
      if (currentPreset.samples) loadPcmPreset(currentPreset);
      const voice = createVoice(state.context, synthDestination(), event.note, event.velocity, currentPreset, sampleBuffersForPreset(currentPreset), synthLevel());
      voice.setPitchBend(state.pitchBendSemitones, state.context.currentTime);
      if (state.modWheel > 0.001) voice.setModWheel(state.modWheel, state.context.currentTime);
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

  function timeFromPointer(pointerEvent) {
    const rect = pianoRoll.getBoundingClientRect();
    return snapTime(((pointerEvent.clientX - rect.left) / Math.max(1, rect.width)) * timelineLength(), snapGrid());
  }

  function splitNoteAtPointer(index, pointerEvent) {
    const event = state.notes[index];
    if (!event) return;
    const grid = snapGrid();
    if (event.duration < grid * 2) {
      setStatus("Note too short to cut.");
      return;
    }
    const splitAt = clamp(timeFromPointer(pointerEvent), event.start + grid, event.start + event.duration - grid);
    if (splitAt <= event.start || splitAt >= event.start + event.duration) {
      setStatus("Note too short to cut at this position.");
      return;
    }
    const firstDuration = splitAt - event.start;
    const secondDuration = event.duration - firstDuration;
    if (firstDuration < grid || secondDuration < grid) {
      setStatus("Cut needs at least one grid step on both sides.");
      return;
    }
    event.duration = firstDuration;
    state.notes.push({
      note: event.note,
      velocity: event.velocity,
      probability: noteProbability(event),
      start: splitAt,
      duration: secondDuration,
    });
    sortNotesKeepSelection();
    const rightIndex = state.notes.findIndex((item) => item.note === event.note && item.start === splitAt && item.duration === secondDuration);
    state.selectedIndex = rightIndex >= 0 ? rightIndex : index;
    state.selectedIndices = new Set([state.selectedIndex]);
    renderNotes();
    setStatus(`Cut ${noteName(event.note)} at ${formatBarsBeats(splitAt, bpmInput?.value)}.`);
  }

  function bindEditorPan() {
    if (!midiEditor) return;
    midiEditor.addEventListener("pointerdown", (event) => {
      if (!event.altKey || event.button !== 0) return;
      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      const startLeft = midiEditor.scrollLeft;
      const startTop = midiEditor.scrollTop;
      midiEditor.classList.add("is-panning");
      midiEditor.setPointerCapture?.(event.pointerId);

      function move(moveEvent) {
        moveEvent.preventDefault();
        midiEditor.scrollLeft = startLeft - (moveEvent.clientX - startX);
        midiEditor.scrollTop = startTop - (moveEvent.clientY - startY);
      }

      function up() {
        midiEditor.classList.remove("is-panning");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      }

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
  }

  function updateEditorModifierCursor(event = {}) {
    const editingText = document.activeElement?.matches?.("input, select, textarea");
    midiEditor?.classList.toggle("is-cutting", Boolean((event.ctrlKey || event.metaKey) && !editingText));
  }

  function addNoteFromPointer(pointerEvent) {
    const { note, start } = noteFromPointer(pointerEvent);
    state.notes.push({
      note,
      velocity: 100,
      probability: 100,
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

  function resizeSelection(delta) {
    if (!state.selectedIndices.size) return;
    state.selectedIndices.forEach((index) => {
      const event = state.notes[index];
      if (!event) return;
      event.duration = Math.max(snapGrid(), event.duration + delta);
      clampNoteToTimeline(event);
    });
    renderNotes();
  }

  function deleteSelection() {
    if (!state.selectedIndices.size) return;
    state.notes = state.notes.filter((_, index) => !state.selectedIndices.has(index));
    clearSelection();
    renderNotes();
    setStatus("Selected MIDI notes deleted.");
  }

  function selectedNotesSorted() {
    return [...state.selectedIndices]
      .map((index) => state.notes[index])
      .filter(Boolean)
      .sort((a, b) => a.start - b.start || a.note - b.note);
  }

  function copySelection() {
    const selected = selectedNotesSorted();
    if (!selected.length) return false;
    const minStart = Math.min(...selected.map((event) => event.start));
    state.clipboardNotes = selected.map((event) => ({
      note: event.note,
      velocity: event.velocity,
      probability: noteProbability(event),
      startOffset: event.start - minStart,
      duration: event.duration,
    }));
    setInsertTime(minStart, true);
    setStatus(`Copied ${state.clipboardNotes.length} MIDI note${state.clipboardNotes.length === 1 ? "" : "s"}.`);
    return true;
  }

  function selectInsertedNotes(insertedKeys) {
    const wanted = new Set(insertedKeys);
    const selected = new Set();
    state.notes.forEach((event, index) => {
      const key = `${event.note}:${event.start}:${event.duration}:${event.velocity}:${noteProbability(event)}`;
      if (wanted.has(key)) selected.add(index);
    });
    state.selectedIndices = selected;
    state.selectedIndex = selected.size ? [...selected][0] : null;
    updateInspector();
  }

  function pasteClipboard(targetTime = state.insertTime) {
    if (!state.clipboardNotes.length) return false;
    const pasteStart = clamp(snapTime(targetTime, snapGrid()), 0, timelineLength());
    const insertedKeys = [];
    state.clipboardNotes.forEach((clip) => {
      const event = clampNoteToTimeline({
        note: clamp(clip.note, LOW_NOTE, HIGH_NOTE),
        velocity: clamp(Number(clip.velocity || 100), 1, 127),
        probability: noteProbability(clip),
        start: pasteStart + clip.startOffset,
        duration: Math.max(snapGrid(), clip.duration),
      });
      state.notes.push(event);
      insertedKeys.push(`${event.note}:${event.start}:${event.duration}:${event.velocity}:${noteProbability(event)}`);
    });
    sortNotesKeepSelection();
    selectInsertedNotes(insertedKeys);
    const span = Math.max(...state.clipboardNotes.map((event) => event.startOffset + event.duration), snapGrid());
    setInsertTime(pasteStart + span, true);
    renderNotes();
    setStatus(`Pasted ${state.clipboardNotes.length} MIDI note${state.clipboardNotes.length === 1 ? "" : "s"}.`);
    if (state.playing) resyncAfterTimelineChange();
    return true;
  }

  function duplicateSelection() {
    const selected = selectedNotesSorted();
    if (!selected.length) return false;
    const maxEnd = Math.max(...selected.map((event) => event.start + event.duration));
    copySelection();
    return pasteClipboard(maxEnd);
  }

  function nearestScaleDegreeForNote(note, rootNote, intervals) {
    let bestDegree = 0;
    let bestDistance = Infinity;
    const scaleSize = intervals.length;
    for (let degree = -scaleSize * 3; degree <= scaleSize * 5; degree += 1) {
      const pitch = scaleNote(rootNote, intervals, degree, 0);
      const distance = Math.abs(pitch - note);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestDegree = degree;
      }
    }
    return bestDegree;
  }

  function chordShapeForTransform(type, scaleName, density = 0.64) {
    if (type === "triad") return [0, 2, 4];
    if (type === "seventh") return [0, 2, 4, 6];
    if (type === "sus") return [0, 3, 4];
    if (type === "add9") return [0, 2, 4, 8];
    return harmonyVoicing(0, scaleName, { density, isPad: true }).shape.slice(0, 4);
  }

  function chordPitchesFromSource(sourceNote, rootNote, intervals, shape, inversion) {
    const scaleSize = intervals.length;
    const sourceDegree = nearestScaleDegreeForNote(sourceNote, rootNote, intervals);
    const maxInversion = Math.max(0, shape.length - 1);
    const safeInversion = clamp(Math.round(Number(inversion) || 0), -maxInversion, maxInversion);
    const rotated = shape.map((offset, index) => {
      let moved = offset;
      if (safeInversion > 0 && index < safeInversion) moved += scaleSize;
      if (safeInversion < 0 && index >= shape.length + safeInversion) moved -= scaleSize;
      return sourceDegree + moved;
    });
    const pitches = rotated.map((degree) => {
      let pitch = scaleNote(rootNote, intervals, degree, 0);
      while (pitch < sourceNote - 7) pitch += 12;
      while (pitch > sourceNote + 17) pitch -= 12;
      return clamp(pitch, LOW_NOTE, HIGH_NOTE);
    });
    return [...new Set(pitches)].sort((a, b) => a - b);
  }

  function forceSelectionToChord() {
    const selectedEntries = [...state.selectedIndices]
      .map((index) => ({ index, event: state.notes[index] }))
      .filter((item) => item.event)
      .sort((a, b) => a.event.start - b.event.start || a.event.note - b.event.note);
    if (!selectedEntries.length) {
      setStatus("Select MIDI notes before forcing chords.");
      return;
    }
    const { rootNote, scaleName, intervals } = harmonicContext();
    const shape = chordShapeForTransform(chordTypeSelect?.value || "auto", scaleName, generateDensityAmount());
    const inversion = clamp(Math.round(Number(chordInversionSelect?.value || 0)), -Math.max(0, shape.length - 1), Math.max(0, shape.length - 1));
    const selectedIndexes = new Set(selectedEntries.map((item) => item.index));
    const grouped = new Map();
    selectedEntries.forEach(({ event }) => {
      const key = String(snapTime(event.start, snapGrid()));
      const current = grouped.get(key);
      if (!current) {
        grouped.set(key, { ...event, start: snapTime(event.start, snapGrid()) });
        return;
      }
      current.note = Math.min(current.note, event.note);
      current.velocity = Math.max(current.velocity || 0, event.velocity || 0);
      current.duration = Math.max(current.duration || snapGrid(), event.duration || snapGrid());
    });
    const chordEvents = [];
    [...grouped.values()].forEach((event) => {
      const duration = Math.max(snapGrid(), event.duration);
      const pitches = chordPitchesFromSource(event.note, rootNote, intervals, shape, inversion);
      pitches.forEach((note, chordIndex) => {
        chordEvents.push(clampNoteToTimeline({
          note,
          velocity: clamp(Math.round((event.velocity || 96) - chordIndex * 7), 38, 127),
          probability: noteProbability(event),
          start: snapTime(event.start, snapGrid()),
          duration,
        }));
      });
    });
    state.notes = state.notes.filter((_, index) => !selectedIndexes.has(index));
    const insertedKeys = [];
    chordEvents.forEach((event) => {
      state.notes.push(event);
      insertedKeys.push(`${event.note}:${event.start}:${event.duration}:${event.velocity}:${noteProbability(event)}`);
    });
    sortNotesKeepSelection();
    selectInsertedNotes(insertedKeys);
    renderNotes();
    if (state.playing) resyncAfterTimelineChange();
    setStatus(`Forced ${grouped.size} selected onset${grouped.size === 1 ? "" : "s"} into ${shape.length}-note chord voicings.`);
  }

  function grooveOffsetForStep(template, stepIndex, grid) {
    const barStep = stepIndex % 16;
    if (template === "swing16") return barStep % 2 === 1 ? grid * 0.28 : 0;
    if (template === "laidback") return [2, 3, 6, 7, 10, 11, 14, 15].includes(barStep) ? grid * 0.18 : grid * 0.04;
    if (template === "broken") return [3, 7, 11, 15].includes(barStep) ? -grid * 0.16 : [5, 9, 13].includes(barStep) ? grid * 0.14 : 0;
    if (template === "triplet") return barStep % 4 === 1 ? grid * 0.18 : barStep % 4 === 2 ? -grid * 0.1 : 0;
    return barStep % 2 === 1 ? grid * 0.16 : [4, 8, 12].includes(barStep) ? -grid * 0.035 : 0;
  }

  function grooveVelocityForStep(template, stepIndex, baseVelocity, amount) {
    const barStep = stepIndex % 16;
    let accent = 0;
    if ([0, 4, 8, 12].includes(barStep)) accent = 12;
    if ([3, 7, 11, 15].includes(barStep)) accent = template === "broken" ? -18 : -9;
    if (template === "laidback" && [2, 6, 10, 14].includes(barStep)) accent -= 8;
    if (template === "triplet" && barStep % 3 === 0) accent += 6;
    return clamp(Math.round(baseVelocity + accent * amount), 1, 127);
  }

  function applyGrooveToSelection() {
    const selectedEntries = [...state.selectedIndices]
      .map((index) => ({ index, event: state.notes[index] }))
      .filter((item) => item.event);
    if (!selectedEntries.length) {
      setStatus("Select MIDI notes before applying groove.");
      return;
    }
    const template = grooveTemplateSelect?.value || "mpc";
    const amount = clamp(Number(grooveAmountInput?.value || 55) / 100, 0, 1);
    const grid = snapGrid();
    selectedEntries.forEach(({ event }) => {
      const stepIndex = Math.round(event.start / grid);
      const quantizedStart = snapTime(event.start, grid);
      event.start = clamp(quantizedStart + grooveOffsetForStep(template, stepIndex, grid) * amount, 0, timelineLength() - grid);
      event.velocity = grooveVelocityForStep(template, stepIndex, event.velocity || 96, amount);
      clampNoteToTimeline(event);
    });
    sortNotesKeepSelection();
    renderNotes();
    if (state.playing) resyncAfterTimelineChange();
    setStatus(`Applied ${template} groove to ${selectedEntries.length} selected MIDI note${selectedEntries.length === 1 ? "" : "s"}.`);
  }

  function noteOn(note, velocity) {
    ensureAudio();
    if (shouldPlay()) {
      const currentPreset = activePreset();
      if (currentPreset.samples) loadPcmPreset(currentPreset);
      const voice = createVoice(state.context, synthDestination(), note, velocity, currentPreset, sampleBuffersForPreset(currentPreset), synthLevel());
      voice.setPitchBend(state.pitchBendSemitones, state.context.currentTime);
      if (state.modWheel > 0.001) voice.setModWheel(state.modWheel, state.context.currentTime);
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

  function applyToActiveVoices(callback) {
    state.activeVoices.forEach((voices) => {
      voices.forEach((voice) => callback(voice));
    });
    state.playbackVoices.forEach((voice) => callback(voice));
  }

  function setPitchBendFromMidi(lsb, msb) {
    const value = ((Number(msb || 0) << 7) | Number(lsb || 0)) - 8192;
    state.pitchBendSemitones = (value / 8192) * 2;
    const now = state.context?.currentTime || 0;
    applyToActiveVoices((voice) => voice.setPitchBend?.(state.pitchBendSemitones, now));
    setStatus(`Pitchbend ${state.pitchBendSemitones >= 0 ? "+" : ""}${state.pitchBendSemitones.toFixed(2)} st`);
  }

  function setModWheelFromMidi(value) {
    state.modWheel = clamp(Number(value || 0) / 127, 0, 1);
    const now = state.context?.currentTime || 0;
    applyToActiveVoices((voice) => voice.setModWheel?.(state.modWheel, now));
    setStatus(`Modwheel ${Math.round(state.modWheel * 100)}%`);
  }

  function handleMidiMessage(message) {
    const [statusByte, data1, data2] = message.data;
    const command = statusByte & 0xf0;
    if (command === 0x90 && data2 > 0) noteOn(data1, data2);
    if (command === 0x80 || (command === 0x90 && data2 === 0)) noteOff(data1);
    if (command === 0xb0 && data1 === 1) setModWheelFromMidi(data2);
    if (command === 0xe0) setPitchBendFromMidi(data1, data2);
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

  function tapeStopSettings() {
    return {
      enabled: synthTapeStopEnable?.value === "on",
      duration: 0.16 + (Number(synthTapeStopTimeInput?.value || 45) / 100) * 1.9,
      depth: Number(synthTapeStopDepthInput?.value || 28),
      curve: Number(synthTapeStopCurveInput?.value || 62) / 100,
    };
  }

  function tapeStopPlaybackVoices() {
    const settings = tapeStopSettings();
    if (!settings.enabled || !state.playbackVoices.size) {
      stopPlaybackVoices();
      return false;
    }
    const time = state.context?.currentTime || 0;
    state.playbackVoices.forEach((voice) => {
      if (typeof voice.tapeStop === "function") {
        voice.tapeStop({ time, duration: settings.duration, depth: settings.depth, curve: settings.curve });
      } else {
        voice.stop(time, false);
      }
    });
    const clearTimer = window.setTimeout(() => {
      state.playbackVoices.clear();
    }, Math.ceil((settings.duration + 0.16) * 1000));
    state.playbackTimers.push(clearTimer);
    return true;
  }

  function stopActiveVoicesHard() {
    state.activeVoices.forEach((voices) => {
      voices.forEach((voice) => voice.stop(state.context?.currentTime || undefined, true));
    });
    state.activeVoices.clear();
  }

  function clearPlayback({ keepVoices = false } = {}) {
    state.playbackTimers.forEach((timer) => window.clearTimeout(timer));
    state.playbackTimers = [];
    window.clearTimeout(state.loopTimer);
    state.loopTimer = null;
    if (!keepVoices) stopPlaybackVoices();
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
          if (!noteShouldPlay(event)) return;
          const currentPreset = activePreset();
          if (currentPreset.samples) loadPcmPreset(currentPreset);
          const voice = createVoice(state.context, synthDestination(), event.note, event.velocity, currentPreset, sampleBuffersForPreset(currentPreset), synthLevel());
          voice.setPitchBend(state.pitchBendSemitones, state.context.currentTime);
          if (state.modWheel > 0.001) voice.setModWheel(state.modWheel, state.context.currentTime);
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
    scheduleTransgateLoop(cycle, loopLength);
    state.loopTimer = window.setTimeout(() => {
      if (state.playing && state.playbackCycle === cycle) playRecorded();
    }, loopLength * 1000);
  }

  function scheduleTransgateLoop(cycle, loopLength) {
    if (transgateAmount() <= 0.001) {
      applyTransgateStep(0, state.context.currentTime);
      return;
    }
    const stepSeconds = snapGrid() * transgateSyncDivisor();
    const stepCount = Math.max(1, Math.ceil(loopLength / stepSeconds));
    for (let index = 0; index < stepCount; index += 1) {
      const timer = window.setTimeout(() => {
        if (!state.playing || state.externalSync || state.playbackCycle !== cycle) return;
        applyTransgateStep(index * transgateSyncDivisor(), state.context.currentTime);
      }, Math.max(0, index * stepSeconds * 1000));
      state.playbackTimers.push(timer);
    }
  }

  function stopPlayback() {
    state.playing = false;
    state.externalSync = false;
    state.playbackCycle += 1;
    const tapeStopped = tapeStopSettings().enabled && state.playbackVoices.size > 0;
    clearPlayback({ keepVoices: tapeStopped });
    if (tapeStopped) tapeStopPlaybackVoices();
    stopActiveVoicesHard();
    if (playButton) {
      playButton.textContent = "▶ Play";
      playButton.classList.remove("is-active");
    }
    setStatus(tapeStopped ? "MIDI loop tape-stopped." : "MIDI loop stopped.");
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
    state.clockLoopPosition = loopStartSeconds();
    state.clockUpdatedAt = state.context.currentTime;
    state.clockStepSeconds = snapGrid();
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
      state.clockUpdatedAt = state.context.currentTime;
      state.clockStepSeconds = stepSeconds;
      applyTransgateStep(absoluteStep, state.context.currentTime);
      startPlayhead();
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
          if (!noteShouldPlay(event)) return;
          const currentPreset = activePreset();
          if (currentPreset.samples) loadPcmPreset(currentPreset);
          const voice = createVoice(state.context, synthDestination(), event.note, event.velocity, currentPreset, sampleBuffersForPreset(currentPreset), synthLevel());
          voice.setPitchBend(state.pitchBendSemitones, state.context.currentTime);
          if (state.modWheel > 0.001) voice.setModWheel(state.modWheel, state.context.currentTime);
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

  function pushGeneratedNote(target, root, intervals, degree, octave, velocity, start, duration) {
    target.push(clampNoteToTimeline({
      note: clamp(scaleNote(root, intervals, degree, octave), LOW_NOTE, HIGH_NOTE),
      velocity,
      start,
      duration,
    }));
  }

  function constrainedMelodicNote(root, intervals, degree, octave, previousPitch, { maxLeap = 7, allowWideLeap = false, degreeFlex = 1 } = {}) {
    if (!Number.isFinite(previousPitch)) {
      return clamp(scaleNote(root, intervals, degree, octave), LOW_NOTE, HIGH_NOTE);
    }
    const scaleSize = intervals.length;
    const strictLeap = allowWideLeap ? 12 : maxLeap;
    const candidates = [];
    for (let offset = -degreeFlex; offset <= degreeFlex; offset += 1) {
      for (let octaveShift = -2; octaveShift <= 2; octaveShift += 1) {
        const candidateDegree = degree + offset + octaveShift * scaleSize;
        const pitch = clamp(scaleNote(root, intervals, candidateDegree, octave), LOW_NOTE, HIGH_NOTE);
        const leap = Math.abs(pitch - previousPitch);
        let voiceLeadingPenalty = 0;
        if (leap === 0) voiceLeadingPenalty -= 28;
        else if (leap <= 2) voiceLeadingPenalty -= 24;
        else if (leap <= 3) voiceLeadingPenalty -= 6;
        else if (leap <= 4) voiceLeadingPenalty += 28;
        else if (leap <= 5) voiceLeadingPenalty += 62;
        else if (leap <= 7) voiceLeadingPenalty += 110;
        else voiceLeadingPenalty += 180;
        const directionPenalty = leap > strictLeap ? 160 : 0;
        const stepPenalty = Math.abs(offset) * (degreeFlex <= 0 ? 999 : 18);
        const octavePenalty = Math.abs(octaveShift) * 8;
        candidates.push({
          pitch,
          score: leap * 5 + voiceLeadingPenalty + stepPenalty + octavePenalty + directionPenalty,
        });
      }
    }
    candidates.sort((a, b) => a.score - b.score || Math.abs(a.pitch - previousPitch) - Math.abs(b.pitch - previousPitch));
    return candidates[0]?.pitch ?? clamp(scaleNote(root, intervals, degree, octave), LOW_NOTE, HIGH_NOTE);
  }

  function pushGeneratedMelodicNote(target, root, intervals, degree, octave, velocity, start, duration, contour) {
    const maxLeap = contour.forceStepMotion ? 2 : contour.maxLeap;
    const note = constrainedMelodicNote(root, intervals, degree, octave, contour.previousPitch, {
      maxLeap,
      allowWideLeap: contour.allowWideLeap,
      degreeFlex: contour.degreeFlex,
    });
    target.push(clampNoteToTimeline({
      note,
      velocity,
      start,
      duration,
    }));
    const leap = Number.isFinite(contour.previousPitch) ? Math.abs(note - contour.previousPitch) : 0;
    contour.previousPitch = note;
    contour.forceStepMotion = leap >= 3;
    contour.allowWideLeap = false;
  }

  function functionalProgressions(scaleName, bassDegrees = []) {
    const progressions = {
      major: [
        [0, 4, 5, 3], // I V vi IV
        [0, 5, 3, 4], // I vi IV V
        [0, 3, 1, 4], // I IV ii V
        [5, 3, 0, 4], // vi IV I V
        [0, 2, 5, 4], // I iii vi V
      ],
      minor: [
        [0, 5, 3, 4], // i VI iv V/v
        [0, 6, 5, 4], // i VII VI V
        [0, 2, 5, 4], // i III VI V
        [0, 3, 4, 0], // i iv v i
        [5, 3, 0, 4], // VI iv i v
      ],
      dorian: [
        [0, 3, 4, 0],
        [0, 5, 3, 4],
        [0, 1, 3, 4],
        [0, 6, 3, 0],
      ],
      phrygian: [
        [0, 1, 3, 0],
        [0, 5, 1, 0],
        [0, 3, 1, 4],
        [1, 0, 5, 1],
      ],
      pentatonic: [
        [0, 3, 2, 4],
        [0, 4, 3, 2],
        [0, 2, 3, 0],
        [3, 0, 4, 2],
      ],
    };
    const palette = progressions[scaleName] || progressions.minor;
    if (bassDegrees.length >= 2 && chance(0.52)) {
      const guided = bassDegrees
        .slice(0, 4)
        .map((degree) => ((Math.round(degree) % (SCALES[scaleName] || SCALES.minor).length) + (SCALES[scaleName] || SCALES.minor).length) % (SCALES[scaleName] || SCALES.minor).length);
      while (guided.length < 4) guided.push(palette[0][guided.length % palette[0].length]);
      return [guided, ...palette];
    }
    return palette;
  }

  function chordFunction(degree, scaleName) {
    const normalized = ((Math.round(degree) % 7) + 7) % 7;
    if (normalized === 0) return "tonic";
    if (normalized === 4) return "dominant";
    if (normalized === 3 || normalized === 5 || normalized === 1) return "subdominant";
    if (scaleName === "phrygian" && normalized === 1) return "color";
    return "passing";
  }

  function harmonyVoicing(degree, scaleName, { density = 0.5, isPad = false, barIndex = 0 } = {}) {
    const role = chordFunction(degree, scaleName);
    let shape;
    if (role === "dominant") {
      shape = chance(0.62 + density * 0.24) ? [0, 2, 4, 6] : [0, 2, 4];
      if (!isPad && chance(0.24 + density * 0.24)) shape = [0, 3, 4, 6];
    } else if (role === "tonic") {
      shape = chance(isPad ? 0.48 : 0.28) ? [0, 2, 4, 8] : [0, 2, 4];
      if (density > 0.68 && chance(0.34)) shape = [0, 2, 4, 6, 8];
    } else if (role === "subdominant") {
      shape = chance(0.34 + density * 0.22) ? [0, 2, 5] : [0, 2, 4];
      if (!isPad && chance(0.22)) shape = [0, 3, 4];
    } else if (role === "color") {
      shape = choose([[0, 2, 4], [0, 1, 4], [0, 3, 5]]);
    } else {
      shape = choose([[0, 2, 4], [0, 2, 4, 6], [0, 3, 4]]);
    }
    const inversion = barIndex % 2 === 1 && role !== "tonic"
      ? choose([1, 1, 2])
      : chance(0.2 + density * 0.18)
        ? choose([1, 2])
        : 0;
    return { shape, inversion, role };
  }

  function normalizedDegree(degree, scaleName) {
    const scaleSize = (SCALES[scaleName] || SCALES.minor).length;
    return ((Math.round(Number(degree) || 0) % scaleSize) + scaleSize) % scaleSize;
  }

  function bassDegreeNearStep(stepIndex, bassContext) {
    return bassContext.hasBass ? nearestBassDegree(stepIndex, bassContext) : 0;
  }

  function phraseBarCount(phraseLength, bar) {
    return Math.max(1, Math.ceil(phraseLength / Math.max(0.001, bar)));
  }

  function pickProgression(scaleName, bassContext, barCount, density) {
    const bassDegrees = Array.from(bassContext.active.values()).map((step) => step.degree);
    const candidates = functionalProgressions(scaleName, bassDegrees);
    const base = choose(candidates).slice();
    const progression = [];
    for (let barIndex = 0; barIndex < barCount; barIndex += 1) {
      let degree = base[barIndex % base.length] ?? 0;
      if (bassContext.hasBass) {
        const bassStep = Math.round((barIndex * bassContext.stepCount) / barCount);
        const bassDegree = bassDegreeNearStep(bassStep, bassContext);
        if (chance(0.42 + density * 0.2)) {
          degree = bassDegree + choose([0, 2, 4, -3, -1]);
        }
      }
      if (barIndex > 0 && normalizedDegree(degree, scaleName) === normalizedDegree(progression[barIndex - 1], scaleName) && chance(0.68)) {
        degree += choose([2, 4, -1]);
      }
      if (barIndex === barCount - 1 && chance(0.62)) degree = choose([0, base[0] ?? 0, 4]);
      progression.push(degree);
    }
    return progression;
  }

  function pitchForDegreeNear(root, intervals, degree, octave, targetPitch, rangeMin, rangeMax) {
    const scaleSize = intervals.length;
    const candidates = [];
    for (let octaveShift = -3; octaveShift <= 3; octaveShift += 1) {
      const pitch = scaleNote(root, intervals, degree + octaveShift * scaleSize, octave);
      if (pitch < rangeMin || pitch > rangeMax) continue;
      const target = Number.isFinite(targetPitch) ? targetPitch : (rangeMin + rangeMax) / 2;
      candidates.push({ pitch, score: Math.abs(pitch - target) });
    }
    candidates.sort((a, b) => a.score - b.score);
    return candidates[0]?.pitch ?? clamp(scaleNote(root, intervals, degree, octave), rangeMin, rangeMax);
  }

  function voiceChord(root, intervals, chordDegree, shape, octave, previousChord, { inversion = 0, rangeMin = 48, rangeMax = 84 } = {}) {
    const scaleSize = intervals.length;
    const safeInversion = clamp(Math.round(Number(inversion) || 0), 0, Math.max(0, shape.length - 1));
    const baseTargets = previousChord?.length
      ? previousChord
      : shape.map((_, index) => rangeMin + 7 + index * 5);
    const pitches = shape.map((offset, index) => {
      const moved = chordDegree + offset + (index < safeInversion ? scaleSize : 0);
      return pitchForDegreeNear(root, intervals, moved, octave - (index < safeInversion ? 1 : 0), baseTargets[Math.min(index, baseTargets.length - 1)], rangeMin, rangeMax);
    });
    return [...new Set(pitches)].sort((a, b) => a - b);
  }

  function synthRhythmTemplate(mode, density, bassContext) {
    const sparse = density < 0.36;
    if (mode === "chords") {
      return sparse
        ? choose([[0, 9], [0, 6, 13], [0, 10]])
        : choose([[0, 5, 11], [0, 3, 8, 13], [0, 6, 10, 14], [1, 4, 9, 12, 15]]);
    }
    if (mode === "arp") {
      return sparse
        ? choose([[0, 4, 7, 12], [0, 5, 9, 14], [1, 6, 10, 13]])
        : choose([[0, 2, 5, 7, 9, 12, 14], [1, 3, 6, 8, 11, 13, 15], [0, 3, 5, 6, 10, 12, 15], [0, 2, 4, 7, 11, 14, 15]]);
    }
    if (mode === "hybrid") {
      return choose([[0, 4, 7, 10, 14], [0, 3, 8, 11, 15], [0, 2, 6, 8, 12, 14], [1, 4, 6, 9, 13, 15]]);
    }
    if (bassContext.hasBass) {
      const answers = Array.from(bassContext.answerSteps).filter((step) => step >= 0 && step < 16);
      const active = Array.from(bassContext.active.keys()).map((step) => step % 16);
      if (answers.length >= 3 && chance(0.88)) return Array.from(new Set([
        0,
        4,
        8,
        12,
        ...active.map((step) => (step + 1) % 16),
        ...answers.slice(0, 8),
      ])).sort((a, b) => a - b);
    }
    return sparse
      ? choose([[0, 3, 7, 11], [1, 4, 8, 14], [2, 5, 9, 13]])
      : choose([[0, 2, 5, 7, 10, 14], [1, 3, 4, 8, 11, 15], [0, 3, 6, 9, 12, 15], [2, 4, 7, 10, 13, 15]]);
  }

  function addHumanizedEchoStep(steps, density) {
    const result = [...steps];
    if (density < 0.42 || !steps.length) return result;
    const anchors = steps.filter((step) => step < 14 && !result.includes(step + 1));
    if (anchors.length && chance(0.35 + density * 0.28)) {
      result.push(choose(anchors) + 1);
    }
    if (density > 0.72) {
      const late = steps.filter((step) => step >= 8 && step < 15 && !result.includes(step + 1));
      if (late.length && chance(0.42)) result.push(choose(late) + 1);
    }
    return Array.from(new Set(result)).sort((a, b) => a - b);
  }

  function chooseSynthMode({ isPadSound, isBassSound, density, bassContext }) {
    if (isBassSound) return "bass";
    if (bassContext.hasBass) return choose(density > 0.58 ? ["counter", "counter", "counter", "arp"] : ["counter", "counter", "arp"]);
    return choose(density > 0.58 ? ["counter", "arp", "arp"] : ["counter", "arp"]);
  }

  function generateVelocity(step, base, density, accent = false) {
    const strong = [0, 4, 8, 12].includes(step % 16);
    const off = [3, 7, 11, 15].includes(step % 16);
    return clamp(Math.round(base + (strong ? 12 : 0) + (accent ? 10 : 0) - (off ? 9 : 0) + (Math.random() - 0.5) * (16 + density * 12)), 34, 127);
  }

  function generatedNoteDuration(grid, phraseLength, position, density, role = "line", step = 0, nextStep = null) {
    const remaining = Math.max(grid * 0.5, phraseLength - position);
    const strong = [0, 4, 8, 12].includes(step % 16);
    const pickup = [3, 7, 11, 15].includes(step % 16);
    const syncopated = [2, 5, 6, 9, 10, 13, 14].includes(step % 16);
    const untilNext = Number.isFinite(nextStep) && nextStep > step
      ? Math.max(grid * 0.45, (nextStep - step) * grid)
      : remaining;
    let multiplier;
    if (role === "bass") {
      multiplier = strong
        ? choose([1.5, 2, 2.5, 3, 4])
        : pickup
          ? choose([0.45, 0.65, 0.8, 1])
          : choose([0.75, 1, 1.25, 1.5, 2]);
    } else if (role === "arp") {
      multiplier = pickup
        ? choose([0.28, 0.35, 0.5])
        : syncopated
          ? choose([0.4, 0.55, 0.75, 0.9])
          : choose([0.45, 0.65, 0.8, 1, 1.25]);
    } else {
      multiplier = strong
        ? choose([1, 1.5, 2, density < 0.5 ? 3 : 1.25])
        : pickup
          ? choose([0.35, 0.5, 0.65])
          : choose([0.5, 0.75, 1, 1.25, 1.5, density < 0.45 ? 2.5 : 0.75]);
    }
    const gap = role === "arp" || pickup ? grid * choose([0.08, 0.12, 0.18]) : grid * choose([0.12, 0.18, 0.25]);
    const maxBeforeNext = Math.max(grid * 0.25, untilNext - gap);
    return Math.min(grid * multiplier, maxBeforeNext, remaining);
  }

  function generationHitProbability(mode, step, hitIndex, density, bassContext) {
    if (hitIndex === 0 || step === 0) return 1;
    const normalizedStep = step % 16;
    const strong = [0, 4, 8, 12].includes(normalizedStep);
    const offbeat = [2, 6, 10, 14].includes(normalizedStep);
    const pickup = [3, 7, 11, 15].includes(normalizedStep);
    let probability = 0.52 + density * 0.42;
    if (strong) probability += 0.18;
    if (offbeat) probability += 0.05;
    if (pickup) probability -= 0.18;
    if (mode === "bass") probability += strong ? 0.1 : -0.04;
    if (mode === "arp") probability += offbeat ? 0.07 : -0.03;
    if (mode === "counter" && bassContext.hasBass) {
      probability -= bassContext.active.has(normalizedStep) ? 0.16 : -0.08;
    }
    return clamp(probability, 0.22, 0.98);
  }

  function applyRhythmProbability(steps, mode, density, bassContext) {
    const source = Array.from(new Set(steps)).sort((a, b) => a - b);
    const kept = source.filter((step, hitIndex) => chance(generationHitProbability(mode, step, hitIndex, density, bassContext)));
    if (!kept.includes(0)) kept.unshift(0);
    const minHits = density < 0.36 ? 3 : density < 0.68 ? 4 : 5;
    const strongFallbacks = source.filter((step) => [0, 4, 8, 12].includes(step % 16));
    while (kept.length < Math.min(minHits, source.length)) {
      const candidate = strongFallbacks.find((step) => !kept.includes(step))
        ?? source.find((step) => !kept.includes(step));
      if (!Number.isFinite(candidate)) break;
      kept.push(candidate);
    }
    return kept.sort((a, b) => a - b);
  }

  function forceRootStart(notes, root, intervals, octave, loopStart, fallbackDuration) {
    const rootNote = clamp(scaleNote(root, intervals, 0, octave), LOW_NOTE, HIGH_NOTE);
    const atStart = notes.filter((event) => Math.abs(event.start - loopStart) < 0.0001);
    if (!atStart.length) {
      notes.push(clampNoteToTimeline({
        note: rootNote,
        velocity: 108,
        start: loopStart,
        duration: fallbackDuration,
      }));
      return;
    }
    const lowest = atStart.reduce((best, event) => (event.note < best.note ? event : best), atStart[0]);
    lowest.note = rootNote;
    lowest.velocity = Math.max(lowest.velocity || 0, 104);
  }

  function constrainGeneratedNotesToOctave(notes, root, intervals, octave) {
    const rootNote = clamp(scaleNote(root, intervals, 0, octave), LOW_NOTE, HIGH_NOTE);
    const minNote = rootNote;
    const maxNote = Math.min(HIGH_NOTE, rootNote + 11);
    notes.forEach((event) => {
      let note = Number(event.note || rootNote);
      while (note < minNote) note += 12;
      while (note > maxNote) note -= 12;
      event.note = clamp(note, minNote, maxNote);
    });
  }

  function enforceMonophonicLine(notes, grid) {
    const grouped = new Map();
    notes.forEach((event) => {
      const key = String(Math.round(event.start / Math.max(0.0001, grid)));
      const current = grouped.get(key);
      if (!current || event.velocity > current.velocity || (event.velocity === current.velocity && event.note < current.note)) {
        grouped.set(key, event);
      }
    });
    const sorted = [...grouped.values()].sort((a, b) => a.start - b.start || a.note - b.note);
    for (let index = 0; index < sorted.length; index += 1) {
      const current = sorted[index];
      const next = sorted[index + 1];
      if (next) current.duration = Math.min(current.duration, Math.max(grid * 0.5, next.start - current.start));
    }
    notes.length = 0;
    sorted.forEach((event) => notes.push(event));
  }

  function replaceNotesInsideLoop(generatedNotes, loopStart, loopEnd) {
    const preserved = state.notes.filter((event) => event.start < loopStart || event.start >= loopEnd);
    state.notes = [...preserved, ...generatedNotes].map(clampNoteToTimeline);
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
    const octaveOffset = generateOctaveOffset();
    const density = generateDensityAmount();
    const phraseLength = Math.max(grid, loopEnd - loopStart);
    const bassContext = generationBassContext();
    const phraseNotes = [];
    const barCount = phraseBarCount(phraseLength, bar);
    const progression = pickProgression(scaleName, bassContext, barCount, Math.min(1, density + (bassContext.hasBass ? 0.18 : 0)));
    const mode = chooseSynthMode({ isPadSound, isBassSound, density, bassContext });
    const stepDuration = bar / 16;
    const root = isBassSound ? rootNote : rootNote + 12;
    const chordRoot = rootNote;
    const baseOctave = (isBassSound ? 0 : isPadSound ? 2 : 1) + octaveOffset;
    const chordOctave = (isPadSound ? 1 : 2) + octaveOffset;
    const melodicContour = {
      previousPitch: null,
      maxLeap: 7,
      allowWideLeap: false,
      degreeFlex: isBassSound ? 0 : 1,
      wideLeapChance: 0,
      forceStepMotion: false,
    };
    let previousChord = null;

    if (mode === "bass") {
      const bassRhythms = density < 0.45
        ? [[0, 4, 8, 12], [0, 3, 8, 11], [0, 6, 10, 14]]
        : [[0, 2, 4, 7, 8, 11, 14], [0, 3, 5, 8, 10, 12, 15], [0, 2, 6, 8, 9, 12, 14]];
      for (let barStart = 0; barStart < phraseLength - grid / 2; barStart += bar) {
        const barIndex = Math.floor(barStart / bar);
        const chordDegree = progression[barIndex % progression.length] ?? 0;
        const rhythm = applyRhythmProbability(choose(bassRhythms), "bass", density, bassContext);
        rhythm.forEach((step, hitIndex) => {
          const position = barStart + step * stepDuration;
          if (position >= phraseLength - grid / 2) return;
          const degree = hitIndex === 0 ? chordDegree : chordDegree + choose([0, 0, 2, -1, 4]);
          const duration = generatedNoteDuration(grid, phraseLength, position, density, "bass", step, rhythm[hitIndex + 1] ?? null);
          pushGeneratedMelodicNote(phraseNotes, root, intervals, degree, baseOctave, generateVelocity(step, 86, density, hitIndex === 0), loopStart + position, duration, melodicContour);
        });
      }
    } else {
      for (let barStart = 0; barStart < phraseLength - grid / 2; barStart += bar) {
        const barIndex = Math.floor(barStart / bar);
        const chordDegree = progression[barIndex % progression.length] ?? 0;
        const { shape, inversion, role } = harmonyVoicing(chordDegree, scaleName, { density, isPad: isPadSound, barIndex });
        const chordPitches = voiceChord(chordRoot, intervals, chordDegree, shape.slice(0, isPadSound ? 4 : 3), chordOctave, previousChord, {
          inversion,
          rangeMin: isPadSound ? 48 : 55,
          rangeMax: isPadSound ? 78 : 86,
        });
        previousChord = chordPitches;
        const rhythm = applyRhythmProbability(addHumanizedEchoStep(synthRhythmTemplate(mode, density, bassContext), density), mode, density, bassContext);

        if (mode === "arp") {
          const arpOrder = choose([[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 3, 2, 1], [1, 0, 2, 1]]);
          rhythm.forEach((step, hitIndex) => {
            const position = barStart + step * stepDuration;
            if (position >= phraseLength - grid / 2) return;
            if (hitIndex > 3 && density < 0.4 && chance(0.5)) return;
            const chordIndex = arpOrder[hitIndex % arpOrder.length] % chordPitches.length;
            phraseNotes.push(clampNoteToTimeline({
              note: chordPitches[chordIndex],
              velocity: generateVelocity(step, 78, density, hitIndex === 0),
              start: loopStart + position,
              duration: generatedNoteDuration(grid, phraseLength, position, density, "arp", step, rhythm[hitIndex + 1] ?? null),
            }));
          });
        }

        if (mode === "counter") {
          const rhythmSteps = applyRhythmProbability(synthRhythmTemplate("counter", density, bassContext), "counter", density, bassContext);
          const contourDegrees = choose([[0, 2, 4, 2, 1, 0], [2, 4, 5, 4, 2, 0], [4, 2, 0, 1, 2, 4], [0, -1, 1, 2, 4, 2]]);
          rhythmSteps.forEach((step, hitIndex) => {
            const position = barStart + step * stepDuration;
            if (position >= phraseLength - grid / 2) return;
            const bassStep = Math.round(((barStart + step * stepDuration) / grid)) % Math.max(1, bassContext.stepCount || 16);
            if (bassContext.hasBass && bassContext.active.has(bassStep) && ![0, 4, 8, 12].includes(step) && chance(0.55 - density * 0.25)) return;
            const bassDegree = bassDegreeNearStep(bassStep, bassContext);
            const targetDegree = bassContext.hasBass
              ? bassDegree + choose([2, 2, 2, 4, 4, -1])
              : chordDegree + contourDegrees[hitIndex % contourDegrees.length];
            const duration = generatedNoteDuration(grid, phraseLength, position, density, "line", step, rhythmSteps[hitIndex + 1] ?? null);
            pushGeneratedMelodicNote(phraseNotes, root, intervals, targetDegree, baseOctave, generateVelocity(step, 82, density, hitIndex === 0), loopStart + position, duration, melodicContour);
          });
        }

        if (!isPadSound && density > 0.52 && chance(role === "dominant" ? 0.5 : 0.28)) {
          const fillStart = barStart + choose([12, 13, 14]) * stepDuration;
          const fillDegrees = role === "dominant" ? [4, 5, 6, 4] : [2, 1, 0, 2];
          fillDegrees.forEach((offset, index) => {
            const position = fillStart + index * grid * 0.5;
            if (position >= phraseLength - grid / 4) return;
            if (index > 0 && !chance(0.42 + density * 0.4)) return;
            pushGeneratedMelodicNote(phraseNotes, root, intervals, chordDegree + offset, baseOctave, 58 + index * 7, loopStart + position, generatedNoteDuration(grid * 0.5, phraseLength, position, density, "arp", index, index + 1), melodicContour);
          });
        }
      }
    }

    if (!phraseNotes.length) {
      phraseNotes.push(clampNoteToTimeline({
        note: clamp(scaleNote(root, intervals, 0, baseOctave), LOW_NOTE, HIGH_NOTE),
        velocity: 104,
        start: loopStart,
        duration: Math.min(bar, phraseLength),
      }));
    }
    enforceMonophonicLine(phraseNotes, grid);
    constrainGeneratedNotesToOctave(phraseNotes, root, intervals, baseOctave);
    forceRootStart(phraseNotes, root, intervals, baseOctave, loopStart, Math.min(bar, phraseLength));

    replaceNotesInsideLoop(phraseNotes, loopStart, loopEnd);
    state.selectedIndices.clear();
    state.selectedIndex = null;
    sortNotesKeepSelection();
    renderNotes();
    const contextLabel = bassContext.hasBass ? " using bassline + key" : " using key";
    setStatus(`Generated ${phraseNotes.length} ${mode} notes${contextLabel} in ${scaleName}, octave ${octaveOffset >= 0 ? "+" : ""}${octaveOffset}.`);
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
      setInsertTime(timeFromPointer(event), true);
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
          setInsertTime(timeFromPointer(upEvent), true);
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
    forceChordButton?.addEventListener("click", forceSelectionToChord);
    applyGrooveButton?.addEventListener("click", applyGrooveToSelection);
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
    controllerLaneSelect?.addEventListener("change", () => {
      state.controllerLane = controllerLaneMode();
      renderNotes();
      setStatus(`${controllerLaneLabel()} lane selected.`);
    });
    [
      synthLevelInput,
      synthCompressorInput,
      synthLimiterInput,
      synthCutoffInput,
      synthResonanceInput,
      synthDriveInput,
      synthAttackInput,
      synthReleaseInput,
      synthReverbInput,
      synthReverbSizeInput,
      synthDelayInput,
      synthTapeSpeedInput,
      synthDelayFeedbackInput,
      synthAdaFlangerInput,
      synthLowpassInput,
      synthJunoChorusInput,
      synthTransgateInput,
      synthTransgatePatternSelect,
      synthTransgateSyncSelect,
      ...synthLfoRows.flatMap((row) => [
        row.querySelector(".synth-lfo-target"),
        row.querySelector(".synth-lfo-rate"),
        row.querySelector(".synth-lfo-depth"),
      ]),
    ].forEach((control) => control?.addEventListener("input", () => {
      if (lfoControlledInputs.includes(control)) control.dataset.lfoBaseValue = control.value;
      ensureAudio();
      if (control === synthReverbSizeInput) scheduleReverbImpulseUpdate(false);
      updateSynthFx();
    }));
    synthReverbSizeInput?.addEventListener("change", () => {
      ensureAudio();
      scheduleReverbImpulseUpdate(true);
      updateSynthFx();
    });
    synthLfoRows.forEach((row) => {
      [row.querySelector(".synth-lfo-target"), row.querySelector(".synth-lfo-rate")].forEach((control) => {
        control?.addEventListener("change", () => {
          ensureAudio();
          updateSynthFx();
        });
      });
    });
    inputSelect?.addEventListener("change", () => {
      state.selectedInputId = inputSelect.value;
      bindInput();
    });
    programSelect?.addEventListener("change", () => {
      loadPcmPreset(preset());
    });
    userPcmInput?.addEventListener("change", (event) => {
      loadUserPcmFile(event.target.files?.[0]);
      event.target.value = "";
    });
    userPcmDropZone?.addEventListener("dragover", (event) => {
      event.preventDefault();
      userPcmDropZone.classList.add("is-dragging");
    });
    userPcmDropZone?.addEventListener("dragleave", () => {
      userPcmDropZone.classList.remove("is-dragging");
    });
    userPcmDropZone?.addEventListener("drop", (event) => {
      event.preventDefault();
      userPcmDropZone.classList.remove("is-dragging");
      loadUserPcmFile(event.dataTransfer?.files?.[0]);
    });
    userPcmSelect?.addEventListener("change", loadSelectedUserPcm);
    userPcmDeleteButton?.addEventListener("click", deleteSelectedUserPcm);
    bindEditorPan();
    if (userPcmName) userPcmName.textContent = "Drop WAV/AIFF";
    setStatus("User PCM library is idle. Drop a C4 WAV/AIFF or choose a saved PCM when needed.");
    window.addEventListener("keydown", (event) => {
      updateEditorModifierCursor(event);
      if (event.target?.matches?.("input, select, textarea")) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "c") {
        if (copySelection()) event.preventDefault();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === "v") {
        if (pasteClipboard()) event.preventDefault();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === "d") {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (event.key === "+" || event.key === "=" || event.code === "NumpadAdd") {
        if (event.ctrlKey || event.metaKey) return;
        if (event.altKey ? stepMidiVerticalZoom(1) : stepMidiZoom(1)) event.preventDefault();
        return;
      }
      if (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract") {
        if (event.ctrlKey || event.metaKey) return;
        if (event.altKey ? stepMidiVerticalZoom(-1) : stepMidiZoom(-1)) event.preventDefault();
        return;
      }
      if (!state.selectedIndices.size) return;
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const step = snapGrid() * (event.shiftKey ? 4 : 1);
      if (event.shiftKey && event.key === "ArrowRight") {
        resizeSelection(snapGrid());
        return;
      }
      if (event.shiftKey && event.key === "ArrowLeft") {
        resizeSelection(-snapGrid());
        return;
      }
      if (event.key === "ArrowLeft") nudgeSelection({ time: -step });
      if (event.key === "ArrowRight") nudgeSelection({ time: step });
      if (event.key === "ArrowUp") nudgeSelection({ pitch: event.shiftKey ? 12 : 1 });
      if (event.key === "ArrowDown") nudgeSelection({ pitch: event.shiftKey ? -12 : -1 });
    });
    window.addEventListener("keyup", updateEditorModifierCursor);
    window.addEventListener("blur", () => updateEditorModifierCursor());
    root.addEventListener("focusin", () => updateEditorModifierCursor());
  }

  return {
    getSnapshot: createSynthSnapshot,
    init,
    loadSnapshot: applySynthSnapshot,
    play: startPlayback,
    playSynced: startSyncedPlayback,
    clockStep,
    resetMute: () => {
      performanceState.muted = false;
      updatePerformanceButtons();
    },
    resetSolo: () => {
      performanceState.solo = false;
      updatePerformanceButtons();
    },
    silence: () => {
      stopActiveVoicesHard();
      stopPlaybackVoices();
    },
    stop: stopPlayback,
    isPlaying: () => state.playing,
    hasNotes: () => state.notes.length > 0,
  };
}
