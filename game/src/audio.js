// EMBER CIRCUIT audio: every sound is synthesised with WebAudio, no files.
// Engine hum follows speed, drifting adds filtered noise, checkpoints chime
// and the finish plays a short fanfare. Starts on the first user gesture.
export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return false;
    }
    // Engine: two detuned saws through a low-pass filter.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 30;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter);
    engineOsc2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();
    // Skid: looped noise through a band-pass filter.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buffer;
    skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
    return true;
  }

  function tone(freq, when, dur, type, vol) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  return {
    /** Call from any user gesture (click / key) to unlock audio. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') void ctx.resume();
    },
    /** Per-frame: speed 0..1, drifting true while sliding. */
    update(speed01, drifting, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const target = racing ? 0.045 + speed01 * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.08);
      skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.06);
    },
    checkpoint() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      tone(660, t, 0.12, 'sine', 0.12);
      tone(990, t + 0.09, 0.18, 'sine', 0.1);
    },
    lap() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      tone(523, t, 0.14, 'triangle', 0.14);
      tone(784, t + 0.12, 0.2, 'triangle', 0.14);
    },
    boost() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      tone(220, t, 0.3, 'sawtooth', 0.05);
      tone(440, t + 0.05, 0.3, 'sawtooth', 0.05);
    },
    finish() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, 0.35, 'triangle', 0.16));
    },
    countdownBeep(final) {
      if (!ctx || muted) return;
      tone(final ? 880 : 440, ctx.currentTime, final ? 0.35 : 0.15, 'square', 0.08);
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
  };
}
