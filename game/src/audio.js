// Emberkeeper — synthesized sound, no audio files.
// One job: every blip, hum and horn the game makes, built from raw
// oscillators so the game ships zero audio assets. Silent until the
// first user gesture (browsers demand it), and a no-op in screenshots.

export function makeAudio() {
  let ctx = null;
  let muted = false;
  let beamNodes = null;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // A short envelope blip. freq slides to freq2 over `dur` seconds.
  function blip(freq, freq2, dur, type, gain) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (freq2 && freq2 !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(1, freq2), t + dur);
      g.gain.setValueAtTime(gain || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch { /* audio is garnish; never break the game */ }
  }

  // The beam's low hum: a sawtooth whose gain follows the beam.
  function beamHum(on) {
    if (muted) {
      if (beamNodes) { try { beamNodes.g.gain.value = 0; } catch {} }
      return;
    }
    const c = ensure();
    if (!c) return;
    try {
      if (on && !beamNodes) {
        const o = c.createOscillator();
        const g = c.createGain();
        const f = c.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.value = 68;
        f.type = 'lowpass';
        f.frequency.value = 420;
        g.gain.value = 0.0;
        o.connect(f).connect(g).connect(c.destination);
        o.start();
        beamNodes = { o, g };
      }
      if (beamNodes) {
        beamNodes.g.gain.setTargetAtTime(on ? 0.045 : 0.0, c.currentTime, 0.05);
      }
    } catch { /* ignore */ }
  }

  // A slow minor-key lantern loop: one soft triangle note per step.
  const MELODY = [220, 0, 261.6, 0, 329.6, 0, 261.6, 0, 196, 0, 246.9, 0, 293.7, 329.6, 0, 0];
  function startMusic() {
    if (musicTimer || muted) return;
    const c = ensure();
    if (!c) return;
    musicTimer = setInterval(() => {
      if (muted) return;
      const f = MELODY[musicStep % MELODY.length];
      musicStep++;
      if (f) blip(f, f, 0.5, 'triangle', 0.05);
    }, 340);
  }

  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  return {
    unlock() {
      ensure();
      startMusic();
    },
    toggleMute() {
      muted = !muted;
      if (muted) { beamHum(false); stopMusic(); } else { startMusic(); }
      return muted;
    },
    get muted() { return muted; },
    beamHum,
    banish(combo) {
      const base = 520 + Math.min(combo, 20) * 22;
      blip(base, base * 1.6, 0.14, 'sine', 0.14);
    },
    pickup() { blip(880, 1320, 0.09, 'sine', 0.09); },
    fool() { blip(220, 90, 0.3, 'square', 0.1); },
    hurt() {
      blip(140, 55, 0.4, 'sawtooth', 0.2);
      blip(70, 40, 0.5, 'sine', 0.2);
    },
    burst() {
      blip(180, 900, 0.35, 'sawtooth', 0.16);
      blip(90, 480, 0.4, 'triangle', 0.14);
    },
    waveHorn() {
      blip(196, 196, 0.5, 'triangle', 0.14);
      setTimeout(() => blip(294, 294, 0.6, 'triangle', 0.14), 180);
    },
    shop() { blip(660, 990, 0.12, 'sine', 0.1); },
    buy() {
      blip(523, 523, 0.1, 'sine', 0.12);
      setTimeout(() => blip(784, 784, 0.16, 'sine', 0.12), 90);
    },
    denied() { blip(160, 120, 0.15, 'square', 0.08); },
    gameOver() {
      [392, 311, 233, 175].forEach((f, i) => setTimeout(() => blip(f, f * 0.94, 0.7, 'triangle', 0.13), i * 260));
    },
    destroy() {
      try {
        if (beamNodes) beamNodes.o.stop();
      } catch {}
      stopMusic();
      if (ctx) { try { ctx.close(); } catch {} ctx = null; }
    },
  };
}
