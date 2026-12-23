// Procedural WebAudio synth for BANKSURGE KART: speed-pitched engine hum, drift screech,
// rising Surge chime per tier I/II/III, boost whoosh, item fire/hit, countdown tones, M mute.

export function createAudioSynth() {
  let ctx = null;
  let muted = true;
  let unlocked = false;
  let engineOsc = null;
  let engineGain = null;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 68;
      engineGain.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    muted = false;
    ensureContext();
  }

  function toggleMute() {
    if (!unlocked) { unlock(); return muted; }
    muted = !muted;
    if (muted && engineGain && ctx) engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    return muted;
  }

  function playTone(freq, dur, type = 'triangle', peak = 0.14, endFreq = freq, delay = 0) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    unlock,
    toggleMute,
    updateEngine(speedRatio, drifting) {
      if (muted || !ctx || !engineOsc || !engineGain) return;
      const r = Math.max(0, Math.min(1.4, speedRatio));
      engineOsc.frequency.setTargetAtTime(64 + r * 118 + (drifting ? 22 : 0), ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(r > 0.02 ? 0.032 : 0.0001, ctx.currentTime, 0.06);
    },
    playCountdown(isGo) {
      if (isGo) {
        playTone(660, 0.16, 'square', 0.12, 880, 0);
        playTone(990, 0.28, 'triangle', 0.16, 990, 0.06);
      } else {
        playTone(440, 0.15, 'triangle', 0.13, 440, 0);
      }
    },
    playSurgeTier(tier) {
      const f = tier === 3 ? 880 : tier === 2 ? 660 : 494;
      playTone(f, 0.22, 'triangle', 0.15, f * 1.12, 0);
      playTone(f * 1.5, 0.24, 'sine', 0.11, f * 1.5, 0.05);
    },
    playBoost() {
      playTone(260, 0.28, 'sawtooth', 0.11, 680, 0);
    },
    playPickup(tier) {
      const f = 520 + tier * 140;
      playTone(f, 0.12, 'triangle', 0.13, f * 1.25, 0);
      playTone(f * 1.5, 0.18, 'sine', 0.12, f * 1.5, 0.06);
    },
    playItemFire(id, tier) {
      if (id === 'bolt') playTone(760 + tier * 100, 0.16, 'sawtooth', 0.11, 240, 0);
      else if (id === 'jet') playTone(220, 0.34, 'sawtooth', 0.12, 640 + tier * 80, 0);
      else if (id === 'pulse') playTone(260, 0.28, 'sine', 0.17, 75, 0);
      else if (id === 'shield') playTone(480, 0.22, 'triangle', 0.13, 720, 0);
      else if (id === 'tar') playTone(180, 0.18, 'triangle', 0.12, 95, 0);
      else playTone(340, 0.26, 'sine', 0.13, 860, 0);
    },
    playShieldBlock() {
      playTone(540, 0.16, 'triangle', 0.14, 780, 0);
    },
    playHit() {
      playTone(360, 0.34, 'sawtooth', 0.12, 110, 0);
    },
    playLap() {
      playTone(587, 0.14, 'triangle', 0.13, 587, 0);
      playTone(880, 0.22, 'triangle', 0.14, 880, 0.1);
    },
    playFinish(won) {
      const notes = won ? [523, 659, 784, 1046] : [440, 523, 659];
      notes.forEach((n, idx) => playTone(n, 0.24, 'triangle', 0.14, n, idx * 0.1));
    },
  };
}
