import { createDrumSynth } from "./drum-synth.js";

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
    const holdCurve = options.holdCurve === "exp" ? "exp" : "flat";
    const decay = Math.max(0.001, Number(options.decay ?? options.release ?? 0.02));
    const sampleOffset = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.001), Number(options.sampleOffset || 0)));
    const maxDuration = Number(options.duration || 0);
    const filterFrequency = Number(options.filterFrequency || 0);
    let lastNode = source;
    if (filterFrequency > 0) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = Math.max(80, Math.min(20000, filterFrequency));
      filter.Q.value = Math.max(0.1, Math.min(4, Number(options.filterQ || 0.55)));
      source.connect(filter);
      lastNode = filter;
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
    if (holdCurve === "exp" && holdEnd > attackEnd + 0.004) {
      gain.gain.setValueAtTime(outputLevel, attackEnd);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, outputLevel * 0.78), holdEnd);
    } else {
      gain.gain.setValueAtTime(outputLevel, Math.max(attackEnd + 0.001, holdEnd));
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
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

  return {
    bufferInfo,
    context,
    decodeFile,
    deserializeBuffer,
    generateDrum: synth.generate,
    setDrumCutoff,
    serializeBuffer,
    trigger,
    resume: () => context.resume(),
  };
}
