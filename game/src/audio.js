// Synthesised sound, no audio files: every effect is built from oscillators and filtered noise
// at run time, so the game ships zero audio assets and loads nothing. Created lazily on the first
// user gesture (browsers block audio before one); screenshot mode never creates it.
export function createSoundBoard() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur);
    } catch {
      // Audio is garnish: a failure here must never break the game.
    }
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Audio is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    kick(power) {
      tone(150 + power * 60, 0.09, 'sine', 0.5 + power * 0.4, 55);
      noise(0.06, 0.25, 900);
    },
    pass() {
      tone(220, 0.07, 'triangle', 0.3, 140);
    },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.22, 'square', 0.16);
      tone(2480, long ? 0.55 : 0.22, 'square', 0.1);
    },
    cheer() {
      noise(1.6, 0.85, 1100);
      noise(1.2, 0.5, 2400);
    },
    click() {
      tone(660, 0.05, 'triangle', 0.25);
    },
    bounce() {
      tone(120, 0.05, 'sine', 0.22, 70);
    },
  };
}
