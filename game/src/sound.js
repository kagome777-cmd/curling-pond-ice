// sound.js — tiny synthesized sounds (WebAudio oscillators, no audio files):
// a soft slide hush, a stone-on-stone knock, a sweep swish and an end chime.
// Sound is polish only; the game plays identically with audio off.

export function createSound() {
  let ctx = null;
  let enabled = true;
  const sound = {
    enable() { enabled = true; },
    disable() { enabled = false; },
    get enabled() { return enabled; },
    unlock() {
      if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { /* no audio */ }
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    // Short filtered-noise swish while sweeping.
    swish() {
      if (!enabled || !ctx) return;
      const dur = 0.18;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start();
    },
    // A wooden knock for a stone collision.
    knock(strength = 0.5) {
      if (!enabled || !ctx) return;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.min(0.3, 0.1 + strength * 0.2), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.11);
    },
    // A bright chime when an end is scored.
    chime() {
      if (!enabled || !ctx) return;
      [523, 659, 784].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        const t0 = ctx.currentTime + i * 0.12;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + 0.55);
      });
    },
  };
  return sound;
}
