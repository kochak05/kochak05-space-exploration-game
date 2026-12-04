// Synthesised sound only: every effect is built with the Web Audio API, so the
// game ships no audio files and makes no network request. The audio context is
// created lazily on the first user gesture (browsers block audio before one),
// and every function is a no-op until then.

export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, volume, lowpass) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Call from any user gesture so later sounds are allowed. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    blip() { tone(880, 0.08, 'sine', 0.18); },
    scan() {
      tone(1240, 0.5, 'sine', 0.22, 620);
      tone(1860, 0.35, 'sine', 0.1, 930);
    },
    survey() {
      tone(523, 0.12, 'triangle', 0.22);
      setTimeout(() => tone(659, 0.12, 'triangle', 0.22), 110);
      setTimeout(() => tone(784, 0.22, 'triangle', 0.24), 220);
    },
    dock() { tone(440, 0.15, 'sine', 0.18, 660); },
    damage() { noise(0.25, 0.4, 900); tone(110, 0.25, 'sawtooth', 0.2, 55); },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'triangle', 0.22), i * 140));
    },
    lose() {
      tone(392, 0.4, 'sawtooth', 0.18, 196);
      setTimeout(() => tone(262, 0.7, 'sawtooth', 0.18, 98), 300);
    },
    /** A soft engine hum while thrusting; call every frame with on/off. */
    thrust(on) {
      if (!on) {
        if (thrustNodes) {
          try { thrustNodes.gain.gain.setTargetAtTime(0, context.currentTime, 0.05); } catch { /* already closed */ }
          const nodes = thrustNodes;
          thrustNodes = null;
          setTimeout(() => { try { nodes.osc.stop(); } catch { /* stopped */ } }, 300);
        }
        return;
      }
      if (!ensure() || thrustNodes) return;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 68;
      gain.gain.value = 0.0;
      gain.gain.setTargetAtTime(0.06, context.currentTime, 0.08);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      thrustNodes = { osc, gain };
    },
  };
}
