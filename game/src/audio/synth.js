// Tiny zero-asset WebAudio synth: countdown tones, tier-pitched forge anvil clang,
// crate pickup chime, item use effects, lap bell, spin wobble, and finish fanfare.
// Starts muted until first user gesture to respect browser autoplay policies.

export function createAudioSynth() {
  let ctx = null;
  let muted = true;
  let unlocked = false;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    muted = false;
    ensureContext();
  }

  function toggleMute() {
    if (!unlocked) {
      unlock();
      return muted;
    }
    muted = !muted;
    return muted;
  }

  function playTone(freq, duration, type = 'triangle', gainPeak = 0.14, freqEnd = freq, delay = 0) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    unlock,
    toggleMute,
    playCountdown(isGo) {
      if (isGo) {
        playTone(660, 0.18, 'square', 0.12, 880, 0);
        playTone(990, 0.28, 'triangle', 0.16, 990, 0.06);
      } else {
        playTone(440, 0.15, 'triangle', 0.13, 440, 0);
      }
    },
    playForge(tier) {
      // Metallic anvil clang pitched clearly by Temper Tier I / II / III
      const base = tier === 3 ? 880 : tier === 2 ? 660 : 494;
      playTone(base, 0.24, 'triangle', 0.16, base * 1.03, 0);
      playTone(base * 1.5, 0.18, 'sine', 0.11, base * 1.52, 0.02);
      if (tier === 3) {
        playTone(1320, 0.28, 'triangle', 0.12, 1320, 0.08);
      }
    },
    playLate() {
      playTone(210, 0.22, 'sawtooth', 0.11, 120, 0);
    },
    playPickup(tier) {
      const f = 520 + tier * 140;
      playTone(f, 0.12, 'triangle', 0.13, f * 1.25, 0);
      playTone(f * 1.5, 0.18, 'sine', 0.12, f * 1.5, 0.07);
    },
    playItemUse(id, tier) {
      if (id === 'bolt') {
        playTone(760 + tier * 110, 0.16, 'sawtooth', 0.11, 240, 0);
      } else if (id === 'jet') {
        playTone(220, 0.34, 'sawtooth', 0.12, 580 + tier * 90, 0);
      } else if (id === 'pulse') {
        playTone(260, 0.28, 'sine', 0.18, 70, 0);
      } else if (id === 'shield') {
        playTone(480, 0.22, 'triangle', 0.13, 720, 0);
      } else if (id === 'tar') {
        playTone(180, 0.18, 'triangle', 0.12, 95, 0);
      } else if (id === 'magnet') {
        playTone(340, 0.26, 'sine', 0.13, 860, 0);
      }
    },
    playSpin() {
      playTone(380, 0.35, 'sawtooth', 0.10, 140, 0);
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
