function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function noiseSample() {
  return Math.random() * 2 - 1;
}

function clamp(value, min = -1, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function softClip(value, drive = 1) {
  return Math.tanh(value * drive);
}

function decay(time, seconds, curve = 1) {
  return Math.pow(Math.exp(-time / Math.max(0.001, seconds)), curve);
}

function makeOnePoleLowpass(cutoff, sampleRate) {
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sampleRate);
  let state = 0;
  return (input) => {
    state += alpha * (input - state);
    return state;
  };
}

function makeOnePoleHighpass(cutoff, sampleRate) {
  const lowpass = makeOnePoleLowpass(cutoff, sampleRate);
  return (input) => input - lowpass(input);
}

export function createDrumSynth(audioContext) {
  const sampleRate = audioContext.sampleRate;

  function makeBuffer(seconds, renderer) {
    const length = Math.max(1, Math.floor(seconds * sampleRate));
    const buffer = audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let peak = 0;

    for (let index = 0; index < length; index += 1) {
      const time = index / sampleRate;
      const position = index / length;
      const fadeIn = Math.min(1, index / Math.max(1, sampleRate * 0.0015));
      const fadeOut = Math.min(1, (length - index) / Math.max(1, sampleRate * 0.006));
      const sample = renderer(time, position, index) * fadeIn * fadeOut;
      data[index] = clamp(sample);
      peak = Math.max(peak, Math.abs(data[index]));
    }

    if (peak > 0.98) {
      const gain = 0.98 / peak;
      for (let index = 0; index < length; index += 1) data[index] *= gain;
    }

    return buffer;
  }

  function kick() {
    const length = randomBetween(0.42, 0.72);
    const base = randomBetween(42, 54);
    const start = randomBetween(105, 155);
    const sweepTime = randomBetween(0.026, 0.055);
    const ampDecay = randomBetween(0.16, 0.26);
    const clickCut = randomBetween(2500, 5200);
    const clickLevel = randomBetween(0.08, 0.18);
    const drive = randomBetween(1.15, 1.8);
    const clickHp = makeOnePoleHighpass(clickCut, sampleRate);
    let phase = 0;

    return makeBuffer(length, (time) => {
      const freq = base + (start - base) * Math.exp(-time / sweepTime);
      phase += 2 * Math.PI * freq / sampleRate;
      const bodyEnv = decay(time, ampDecay, 1.08);
      const body = Math.sin(phase) * bodyEnv;
      const sub = Math.sin(phase * 0.5) * bodyEnv * 0.18;
      const click = clickHp(noiseSample()) * Math.exp(-time / 0.006) * clickLevel;
      return softClip(body + sub + click, drive) * 0.95;
    });
  }

  function snare() {
    const length = randomBetween(0.28, 0.48);
    const toneFreq = randomBetween(175, 230);
    const bodyDecay = randomBetween(0.055, 0.095);
    const noiseDecay = randomBetween(0.11, 0.22);
    const noiseLevel = randomBetween(0.42, 0.62);
    const toneLevel = randomBetween(0.18, 0.34);
    const hp = makeOnePoleHighpass(randomBetween(900, 1700), sampleRate);
    const lp = makeOnePoleLowpass(randomBetween(5200, 8800), sampleRate);
    let phase = 0;

    return makeBuffer(length, (time) => {
      phase += 2 * Math.PI * toneFreq / sampleRate;
      const tone = Math.sin(phase) * decay(time, bodyDecay, 1.2) * toneLevel;
      const filteredNoise = lp(hp(noiseSample())) * decay(time, noiseDecay, 1.05) * noiseLevel;
      const crack = hp(noiseSample()) * Math.exp(-time / 0.008) * 0.18;
      return softClip(tone + filteredNoise + crack, 1.35);
    });
  }

  function clap() {
    const length = randomBetween(0.34, 0.55);
    const spacing = randomBetween(0.012, 0.021);
    const hp = makeOnePoleHighpass(randomBetween(900, 1800), sampleRate);
    const lp = makeOnePoleLowpass(randomBetween(5200, 7600), sampleRate);
    const tailDecay = randomBetween(0.12, 0.24);

    return makeBuffer(length, (time) => {
      const burst =
        Math.exp(-Math.abs(time) / 0.004) +
        Math.exp(-Math.abs(time - spacing) / 0.005) +
        Math.exp(-Math.abs(time - spacing * 2.05) / 0.006);
      const tail = time > spacing * 2 ? decay(time - spacing * 2, tailDecay, 1.1) * 0.32 : 0;
      const filteredNoise = lp(hp(noiseSample()));
      return softClip(filteredNoise * (burst * 0.34 + tail), 1.25);
    });
  }

  function closedHat() {
    const length = randomBetween(0.055, 0.12);
    const hp = makeOnePoleHighpass(randomBetween(5400, 8200), sampleRate);
    const lp = makeOnePoleLowpass(randomBetween(9800, 13500), sampleRate);
    const decayTime = randomBetween(0.028, 0.06);
    const metallicShift = randomBetween(0.92, 1.12);

    return makeBuffer(length, (time) => {
      const metallic =
        Math.sin(2 * Math.PI * 7130 * metallicShift * time) * 0.16 +
        Math.sin(2 * Math.PI * 9420 * metallicShift * time) * 0.13 +
        Math.sin(2 * Math.PI * 11830 * metallicShift * time) * 0.09;
      const air = lp(hp(noiseSample())) * 0.62;
      return softClip((air + metallic) * decay(time, decayTime, 1.2), 1.1);
    });
  }

  function openHat() {
    const length = randomBetween(0.34, 0.78);
    const hp = makeOnePoleHighpass(randomBetween(4300, 6800), sampleRate);
    const lp = makeOnePoleLowpass(randomBetween(9600, 13200), sampleRate);
    const decayTime = randomBetween(0.22, 0.48);
    const metallicShift = randomBetween(0.88, 1.14);

    return makeBuffer(length, (time) => {
      const metallic =
        Math.sin(2 * Math.PI * 5100 * metallicShift * time) * 0.12 +
        Math.sin(2 * Math.PI * 7350 * metallicShift * time) * 0.12 +
        Math.sin(2 * Math.PI * 10400 * metallicShift * time) * 0.08;
      const air = lp(hp(noiseSample())) * 0.54;
      return softClip((air + metallic) * decay(time, decayTime, 1.0), 1.05);
    });
  }

  function perc(seed = 0) {
    const length = randomBetween(0.14, 0.34);
    const base = seed ? randomBetween(470, 680) : randomBetween(250, 410);
    const start = base + randomBetween(90, 220);
    const sweepTime = randomBetween(0.025, 0.07);
    const ampDecay = randomBetween(0.055, 0.16);
    const tickHp = makeOnePoleHighpass(randomBetween(1900, 3400), sampleRate);
    let phase = 0;

    return makeBuffer(length, (time) => {
      const freq = base + (start - base) * Math.exp(-time / sweepTime);
      phase += 2 * Math.PI * freq / sampleRate;
      const tone = Math.sin(phase) * decay(time, ampDecay, 1.0) * 0.72;
      const tick = tickHp(noiseSample()) * Math.exp(-time / 0.01) * 0.12;
      return softClip(tone + tick, 1.25);
    });
  }

  function fxHit() {
    const length = randomBetween(0.58, 1.15);
    const start = randomBetween(720, 1450);
    const end = randomBetween(95, 260);
    const hp = makeOnePoleHighpass(randomBetween(400, 900), sampleRate);
    const lp = makeOnePoleLowpass(randomBetween(1800, 3600), sampleRate);
    let phase = 0;

    return makeBuffer(length, (time, position) => {
      const freq = start + (end - start) * position;
      phase += 2 * Math.PI * freq / sampleRate;
      const tone = Math.sin(phase) * decay(time, length * 0.55, 1.0) * 0.35;
      const wash = lp(hp(noiseSample())) * decay(time, length * 0.62, 1.1) * 0.26;
      return softClip(tone + wash, 1.1);
    });
  }

  function generate(trackId) {
    if (trackId === 1) return kick();
    if (trackId === 2) return snare();
    if (trackId === 3) return clap();
    if (trackId === 4) return closedHat();
    if (trackId === 5) return openHat();
    if (trackId === 6) return perc(0);
    if (trackId === 7) return perc(1);
    return fxHit();
  }

  return { generate };
}
