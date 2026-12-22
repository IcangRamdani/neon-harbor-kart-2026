// Tiny WebAudio synth: engine hum, countdown beeps, item jingle, hits.
// No audio files — every sound is generated, and M mutes.
let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function initSound() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; return muted; }

export function engine(speedPct, boosting) {
  if (!ctx || !engineOsc) return;
  const target = muted ? 0 : 0.015 + speedPct * 0.035;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedPct * 165 + (boosting ? 40 : 0),
                                      ctx.currentTime, 0.06);
}
function blip(freq, dur, type = 'square', vol = 0.06, when = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
export const sfx = {
  count: () => blip(440, 0.16),
  go: () => { blip(880, 0.4, 'square', 0.08); blip(1320, 0.4, 'square', 0.05, 0.02); },
  item: () => { blip(784, 0.1); blip(1046, 0.12, 'square', 0.06, 0.09); blip(1568, 0.16, 'square', 0.06, 0.19); },
  boost: () => blip(220, 0.35, 'sawtooth', 0.05),
  hit: () => blip(140, 0.3, 'sawtooth', 0.09),
  lap: () => { blip(659, 0.12); blip(988, 0.2, 'square', 0.06, 0.11); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'square', 0.07, i * 0.16)),
};
