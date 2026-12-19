// audio-synth.js — every sound is synthesised with WebAudio: the radial
// engine hum, water spray, warning chime, shutter, thunder and the
// harbour bell. No audio files, nothing loaded over the network.

export function createAudio() {
  const audio = {
    ctx: null, muted: false, engineOsc: null, engineGain: null,
    windGain: null, started: false,
  };

  function ensureContext() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    buildEngine(audio);
    buildWind(audio);
    audio.started = true;
    return true;
  }

  function buildEngine(a) {
    const ctx = a.ctx;
    a.engineOsc = ctx.createOscillator();
    a.engineOsc.type = 'sawtooth';
    a.engineOsc.frequency.value = 52;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 26;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    a.engineGain = ctx.createGain();
    a.engineGain.gain.value = 0;
    a.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(a.engineGain);
    a.engineGain.connect(ctx.destination);
    a.engineOsc.start();
    sub.start();
    a.engineSub = sub;
    a.engineFilter = filter;
  }

  function buildWind(a) {
    const ctx = a.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish rumble
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    a.windGain = ctx.createGain();
    a.windGain.gain.value = 0;
    source.connect(filter);
    filter.connect(a.windGain);
    a.windGain.connect(ctx.destination);
    source.start();
    a.noiseBuffer = buffer;
  }

  function blip(freq, seconds, type, gainValue, slideTo) {
    if (!ensureContext() || audio.muted) return;
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  function noiseBurst(seconds, filterFreq, gainValue) {
    if (!ensureContext() || audio.muted || !audio.noiseBuffer) return;
    const ctx = audio.ctx;
    const source = ctx.createBufferSource();
    source.buffer = audio.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    source.stop(ctx.currentTime + seconds + 0.02);
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.windGain) audio.windGain.gain.value = 0;
      return audio.muted;
    },
    get muted() { return audio.muted; },
    // Called each frame with the flight state.
    update(flight) {
      if (!audio.ctx || audio.muted) return;
      const rpm = 46 + (flight.power || 0) * 92 + flight.speedKt * 0.12;
      audio.engineOsc.frequency.setTargetAtTime(rpm, audio.ctx.currentTime, 0.08);
      audio.engineSub.frequency.setTargetAtTime(rpm / 2, audio.ctx.currentTime, 0.08);
      audio.engineFilter.frequency.setTargetAtTime(320 + (flight.power || 0) * 900, audio.ctx.currentTime, 0.1);
      audio.engineGain.gain.setTargetAtTime(
        flight.crashed ? 0 : 0.015 + (flight.power || 0) * 0.05, audio.ctx.currentTime, 0.1);
      const windLevel = Math.min(0.09, flight.speedKt / 1600)
        + (flight.spray || 0) * 0.05;
      audio.windGain.gain.setTargetAtTime(windLevel, audio.ctx.currentTime, 0.15);
    },
    splash() { noiseBurst(0.7, 900, 0.22); },
    thump() { blip(64, 0.35, 'sine', 0.3, 38); noiseBurst(0.4, 500, 0.18); },
    chime() { blip(880, 0.22, 'sine', 0.12); setTimeout(() => blip(1318, 0.3, 'sine', 0.1), 130); },
    warning() { blip(622, 0.16, 'square', 0.05); },
    shutter() { noiseBurst(0.08, 4000, 0.16); setTimeout(() => noiseBurst(0.06, 3000, 0.1), 90); },
    thunder() { noiseBurst(1.8, 220, 0.3); },
    bell() { blip(523, 1.1, 'sine', 0.12); blip(784, 0.8, 'sine', 0.06); },
    transferClick() { blip(340, 0.07, 'square', 0.06, 240); },
  };
}
