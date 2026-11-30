// Every sound is synthesised with Web Audio: no sample files. The context starts on the first key
// or click (browsers require a gesture) and the game stays silent until then.

let ac = null;
let master = null;

export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
}

function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(); const g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.4, hp = 800) {
  if (!ac) return;
  const t = ac.currentTime;
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * (1 - i / n); }
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export const sfx = {
  menu: () => tone(660, 0.06, 'triangle', 0.25),
  confirm: () => { tone(520, 0.08, 'triangle', 0.3); setTimeout(() => tone(780, 0.12, 'triangle', 0.3), 60); },
  whoosh: () => noise(0.12, 0.18, 2500),
  hit: (heavy) => { noise(heavy ? 0.22 : 0.1, heavy ? 0.6 : 0.4, heavy ? 300 : 900); tone(heavy ? 90 : 160, heavy ? 0.25 : 0.12, 'sine', 0.6, 0.5); },
  block: () => { tone(320, 0.07, 'square', 0.15, 0.7); noise(0.05, 0.2, 3000); },
  clash: () => { tone(1240, 0.5, 'triangle', 0.35, 0.98); tone(1860, 0.4, 'sine', 0.2); noise(0.15, 0.3, 4000); },
  counter: () => { tone(880, 0.15, 'sawtooth', 0.2, 1.5); },
  ko: () => { tone(110, 1.4, 'sine', 0.7, 0.6); tone(165, 1.2, 'triangle', 0.3, 0.6); noise(0.5, 0.4, 200); },
  bell: () => { tone(392, 0.9, 'sine', 0.35); tone(784, 0.6, 'sine', 0.15); },
  jump: () => tone(300, 0.08, 'sine', 0.15, 1.6),
};
