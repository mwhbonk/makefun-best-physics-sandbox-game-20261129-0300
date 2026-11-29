// Sound, synthesised live with WebAudio: no audio files, no network. Created on
// the first user gesture, since browsers block audio before one.

let ctx = null;

function audioContext() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Call once from any pointer or key handler so later sounds are allowed. */
export function unlockAudio() {
  audioContext();
}

function noiseBuffer(ac, seconds) {
  const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function burst({ freq = 800, dur = 0.08, type = 'triangle', vol = 0.15, slide = 0 }) {
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise({ dur = 0.2, vol = 0.2, low = 400 }) {
  const ac = audioContext();
  if (!ac) return;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, dur);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

/** A beam snapping: short woody crack. */
export function playCrack() {
  noise({ dur: 0.12, vol: 0.25, low: 1800 });
  burst({ freq: 320, dur: 0.06, type: 'square', vol: 0.08, slide: -200 });
}

/** A soft placement click. */
export function playPlace() {
  burst({ freq: 660, dur: 0.05, type: 'sine', vol: 0.1 });
}

/** A heavy thud when a ball or crate lands hard. */
export function playThud() {
  noise({ dur: 0.15, vol: 0.18, low: 300 });
  burst({ freq: 90, dur: 0.12, type: 'sine', vol: 0.2, slide: -40 });
}

/** An explosion: noise plus a falling tone. */
export function playBoom() {
  noise({ dur: 0.7, vol: 0.4, low: 900 });
  burst({ freq: 160, dur: 0.6, type: 'sawtooth', vol: 0.2, slide: -120 });
}

/** A little win arpeggio. */
export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => burst({ freq: f, dur: 0.18, type: 'sine', vol: 0.14 }), i * 110);
  });
}

/** A dull error buzz for an illegal move (over budget, span too long). */
export function playError() {
  burst({ freq: 140, dur: 0.15, type: 'square', vol: 0.08, slide: -40 });
}
