import { createDrumSynth } from "./drum-synth.js";

function makeDriveCurve(amount = 0) {
  const normalized = Math.max(0, Math.min(1, Number(amount || 0)));
  const curve = new Float32Array(1024);
  const drive = 1 + normalized * 18;
  for (let index = 0; index < curve.length; index += 1) {
    const x = (index / (curve.length - 1)) * 2 - 1;
    curve[index] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

export function createAudioEngine() {
  const context = new AudioContext();
  const synth = createDrumSynth(context);
  const drumFilter = context.createBiquadFilter();
  drumFilter.type = "lowpass";
  drumFilter.frequency.value = 20000;
  drumFilter.Q.value = 0.72;
  drumFilter.connect(context.destination);

  async function decodeFile(file) {
    const data = await file.arrayBuffer();
    return context.decodeAudioData(data);
  }

  function trigger(buffer, level = 0.8, options = {}) {
    if (!buffer) return null;
    if (context.state === "suspended") context.resume();

    const source = context.createBufferSource();
    const gain = context.createGain();
    const panner = typeof context.createStereoPanner === "function" ? context.createStereoPanner() : null;
    const humanize = options.humanize !== false;
    const pitchDrift = humanize ? 2 ** ((Math.random() * 0.24 - 0.12) / 12) : 1;
    const gainDrift = humanize ? 0.94 + Math.random() * 0.12 : 1;
    const timeDrift = humanize && options.timeHumanize !== false
      ? (Math.random() * 0.0024 - 0.0012)
      : 0;
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.25, Math.min(4, Number(options.playbackRate || 1) * pitchDrift));
    const outputLevel = Math.max(0, Math.min(1, level * gainDrift));
    const attack = Math.max(0, Number(options.attack || 0));
    const hold = Math.max(0, Number(options.hold || 0));
    const decay = Math.max(0.001, Number(options.decay ?? options.release ?? 0.02));
    const decayCurve = ["lin", "exp"].includes(options.decayCurve) ? options.decayCurve : "log";
    const sampleOffset = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.001), Number(options.sampleOffset || 0)));
    const maxDuration = Number(options.duration || 0);
    const filterFrequency = Number(options.filterFrequency || 0);
    const insertFilterFrequency = Number(options.insertFilterFrequency || 0);
    const insertDrive = Math.max(0, Math.min(1, Number(options.insertDrive || 0)));
    const insertPunch = Math.max(0, Math.min(1, Number(options.insertPunch || 0)));
    let lastNode = source;
    if (filterFrequency > 0) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = Math.max(80, Math.min(20000, filterFrequency));
      filter.Q.value = Math.max(0.1, Math.min(4, Number(options.filterQ || 0.55)));
      source.connect(filter);
      lastNode = filter;
    }
    if (insertFilterFrequency > 0 && insertFilterFrequency < 19900) {
      const insertFilter = context.createBiquadFilter();
      insertFilter.type = "lowpass";
      insertFilter.frequency.value = Math.max(120, Math.min(20000, insertFilterFrequency));
      insertFilter.Q.value = 0.72;
      lastNode.connect(insertFilter);
      lastNode = insertFilter;
    }
    if (insertDrive > 0.001) {
      const shaper = context.createWaveShaper();
      shaper.curve = makeDriveCurve(insertDrive);
      shaper.oversample = "2x";
      lastNode.connect(shaper);
      lastNode = shaper;
    }
    if (insertPunch > 0.001) {
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -26 + insertPunch * 10;
      compressor.knee.value = 10 - insertPunch * 6;
      compressor.ratio.value = 2 + insertPunch * 7;
      compressor.attack.value = 0.002 + (1 - insertPunch) * 0.012;
      compressor.release.value = 0.08 + (1 - insertPunch) * 0.16;
      lastNode.connect(compressor);
      lastNode = compressor;
    }
    lastNode.connect(gain);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, Number(options.pan || 0)));
      gain.connect(panner).connect(drumFilter);
    } else {
      gain.connect(drumFilter);
    }
    const startAt = context.currentTime + Math.max(0, Number(options.delay || 0) + timeDrift);
    let stopped = false;
    const remainingDuration = Math.max(0.008, buffer.duration - sampleOffset);
    const envelopeDuration = Math.max(0.008, attack + hold + decay);
    const duration = Math.max(0.008, Math.min(remainingDuration, maxDuration > 0 ? maxDuration : envelopeDuration));
    const attackEnd = startAt + Math.min(attack, duration * 0.6);
    const holdEnd = Math.min(startAt + duration, attackEnd + hold);
    gain.gain.cancelScheduledValues(startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(outputLevel, attackEnd);
    gain.gain.setValueAtTime(outputLevel, Math.max(attackEnd + 0.001, holdEnd));
    if (decayCurve === "lin") {
      gain.gain.linearRampToValueAtTime(0.0001, startAt + duration);
    } else {
      const decayEnd = startAt + duration;
      const midpoint = holdEnd + Math.max(0.001, (decayEnd - holdEnd) * 0.38);
      if (decayCurve === "exp" && midpoint < decayEnd - 0.001) {
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, outputLevel * 0.28), midpoint);
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, decayEnd);
    }
    source.start(startAt, sampleOffset, duration);
    source.onended = () => {
      stopped = true;
      options.onended?.();
    };
    return {
      stop(time = context.currentTime, fade = 0.012) {
        if (stopped) return;
        stopped = true;
        const stopAt = Math.max(context.currentTime, Number(time || context.currentTime));
        try {
          gain.gain.cancelScheduledValues(stopAt);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.0001), stopAt);
          gain.gain.exponentialRampToValueAtTime(0.0001, stopAt + fade);
          source.stop(stopAt + fade + 0.002);
        } catch (error) {
          // Source may have already ended or not be stoppable in this state.
        }
      },
    };
  }

  async function serializeBuffer(buffer) {
    if (!buffer) return null;
    return {
      format: "wav16",
      data: audioBufferToWav16(buffer),
    };
  }

  async function deserializeBuffer(serialized) {
    if (!serialized) return null;
    if (serialized.format === "wav16" && serialized.data) {
      return context.decodeAudioData(serialized.data.slice(0));
    }
    // Backward compatibility for early locally saved kits.
    if (serialized.channels) {
      const buffer = context.createBuffer(
        serialized.numberOfChannels,
        serialized.length,
        serialized.sampleRate,
      );
      serialized.channels.forEach((channel, index) => {
        buffer.copyToChannel(channel, index);
      });
      return buffer;
    }
    return null;
  }

  function audioBufferToWav16(buffer) {
    const channelCount = Math.min(2, buffer.numberOfChannels);
    const bytesPerSample = 2;
    const blockAlign = channelCount * bytesPerSample;
    const byteRate = buffer.sampleRate * blockAlign;
    const dataSize = buffer.length * blockAlign;
    const output = new ArrayBuffer(44 + dataSize);
    const view = new DataView(output);
    let offset = 0;

    function writeString(value) {
      for (let index = 0; index < value.length; index += 1) {
        view.setUint8(offset, value.charCodeAt(index));
        offset += 1;
      }
    }

    writeString("RIFF");
    view.setUint32(offset, 36 + dataSize, true);
    offset += 4;
    writeString("WAVE");
    writeString("fmt ");
    view.setUint32(offset, 16, true);
    offset += 4;
    view.setUint16(offset, 1, true);
    offset += 2;
    view.setUint16(offset, channelCount, true);
    offset += 2;
    view.setUint32(offset, buffer.sampleRate, true);
    offset += 4;
    view.setUint32(offset, byteRate, true);
    offset += 4;
    view.setUint16(offset, blockAlign, true);
    offset += 2;
    view.setUint16(offset, 16, true);
    offset += 2;
    writeString("data");
    view.setUint32(offset, dataSize, true);
    offset += 4;

    const channels = Array.from({ length: channelCount }, (_, index) => buffer.getChannelData(index));
    for (let frame = 0; frame < buffer.length; frame += 1) {
      for (let channel = 0; channel < channelCount; channel += 1) {
        const sample = Math.max(-1, Math.min(1, channels[channel][frame]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return output;
  }

  function bufferInfo(buffer) {
    if (!buffer) return null;
    return {
      sampleRate: buffer.sampleRate,
      length: buffer.length,
      numberOfChannels: buffer.numberOfChannels,
      duration: buffer.duration,
    };
  }

  function setDrumCutoff(value) {
    const normalized = Math.max(0, Math.min(100, Number(value || 0))) / 100;
    const frequency = 220 * (20000 / 220) ** normalized;
    const now = context.currentTime;
    drumFilter.frequency.cancelScheduledValues(now);
    drumFilter.frequency.setTargetAtTime(frequency, now, 0.018);
  }

  function triggerTransitionNoise({ duration = 2.6, level = 0.36 } = {}) {
    if (context.state === "suspended") context.resume();
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let smoothed = 0;
    for (let index = 0; index < length; index += 1) {
      smoothed = smoothed * 0.68 + (Math.random() * 2 - 1) * 0.32;
      data[index] = smoothed;
    }

    const now = context.currentTime;
    const source = context.createBufferSource();
    const highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(420, now);
    highpass.frequency.exponentialRampToValueAtTime(1800, now + duration * 0.68);
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(2600, now);
    lowpass.frequency.exponentialRampToValueAtTime(12500, now + duration * 0.74);
    lowpass.Q.setValueAtTime(0.9, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, level), now + duration * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(highpass).connect(lowpass).connect(gain).connect(drumFilter);
    source.start(now);
    source.stop(now + duration + 0.04);
  }

  function triggerTransitionSample(buffer, { level = 0.7 } = {}) {
    if (!buffer) return null;
    return trigger(buffer, Math.max(0, Math.min(1, Number(level || 0.7))), {
      attack: 0.001,
      hold: Math.max(0.01, Math.min(3, buffer.duration * 0.92)),
      decay: Math.max(0.04, Math.min(1.2, buffer.duration * 0.35)),
      humanize: false,
      timeHumanize: false,
    });
  }

  return {
    bufferInfo,
    context,
    decodeFile,
    deserializeBuffer,
    generateDrum: synth.generate,
    setDrumCutoff,
    serializeBuffer,
    trigger,
    triggerTransitionNoise,
    triggerTransitionSample,
    resume: () => context.resume(),
  };
}
