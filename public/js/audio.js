// Звук: удары из mp3, синтез свиста, хруста, молний; диктор; музыка
export const Snd = { actx: null, sfx: null, musicGain: null, musicOn: true, bufs: {} };
try { Snd.musicOn = localStorage.getItem('btMusic') !== 'off'; } catch (e) {}

export function initAudio() {
  if (Snd.actx) { Snd.actx.resume(); return; }
  const actx = Snd.actx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = actx.createDynamicsCompressor(); comp.connect(actx.destination);
  Snd.sfx = actx.createGain(); Snd.sfx.gain.value = 0.9; Snd.sfx.connect(comp);
  Snd.musicGain = actx.createGain(); Snd.musicGain.gain.value = Snd.musicOn ? 0.13 : 0; Snd.musicGain.connect(comp);
  // реверб для «зала»
  const len = actx.sampleRate * 1.6, ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  Snd.verb = actx.createConvolver(); Snd.verb.buffer = ir;
  const vg = actx.createGain(); vg.gain.value = 0.25; Snd.verb.connect(vg).connect(comp);
  for (const n of ['hit', 'hurt1', 'hurt2', 'hurt3', 'hurt4', 'hurt5', 'hurt6', 'death1', 'death2', 'fire', 'babka_hurt1', 'babka_hurt2', 'babka_hurt3', 'babka_hurt4', 'babka_hurt5', 'babka_hit1', 'babka_hit2', 'babka_hit3', 'babka_say1', 'babka_say2'])
    fetch('/sounds/' + n + '.mp3').then(r => r.arrayBuffer()).then(d => actx.decodeAudioData(d)).then(b => Snd.bufs[n] = b).catch(() => {});
  startMusic();
}
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (Snd.actx && Snd.actx.state !== 'running') Snd.actx.resume(); });

export function play(name, rate = 1, vol = 1) {
  const { actx, bufs } = Snd;
  if (!actx || !bufs[name]) return;
  const s = actx.createBufferSource(); s.buffer = bufs[name]; s.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
  const g = actx.createGain(); g.gain.value = vol; s.connect(g); g.connect(Snd.sfx); g.connect(Snd.verb); s.start();
}
let noiseB = null;
function noise() {
  const actx = Snd.actx;
  if (!noiseB) { noiseB = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = actx.createBufferSource(); n.buffer = noiseB; n.loop = true; return n;
}
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function noiseHit(t, type, f0, f1, dur, vol, q = 1) {
  const actx = Snd.actx;
  const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain();
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, 0.005, vol, dur);
  n.connect(f).connect(g); g.connect(Snd.sfx); g.connect(Snd.verb); n.start(t); n.stop(t + dur + 0.05);
}
function tone(t, type, f0, f1, dur, vol) {
  const actx = Snd.actx;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.005, vol, dur);
  o.connect(g); g.connect(Snd.sfx); g.connect(Snd.verb); o.start(t); o.stop(t + dur + 0.05);
}

export function sfx(type, k = 1) {
  const actx = Snd.actx;
  if (!actx) return;
  const t = actx.currentTime;
  switch (type) {
    case 'whoosh': noiseHit(t, 'bandpass', 600 * k, 2400 * k, 0.16, 0.35, 1.5); break;
    case 'whooshBig': noiseHit(t, 'bandpass', 300, 1800, 0.28, 0.5, 1.2); break;
    case 'punch': tone(t, 'sine', 160, 50, 0.12, 0.8); noiseHit(t, 'lowpass', 2500, 300, 0.08, 0.6); break;
    case 'crack': noiseHit(t, 'highpass', 3000, 1500, 0.06, 0.6); tone(t, 'square', 900, 200, 0.04, 0.2); tone(t, 'sine', 120, 40, 0.25, 0.9); break;
    case 'block': tone(t, 'square', 1400, 900, 0.05, 0.15); noiseHit(t, 'highpass', 4000, 2500, 0.08, 0.35); tone(t, 'triangle', 300, 200, 0.1, 0.3); break;
    case 'thud': tone(t, 'sine', 90, 35, 0.35, 1.0); noiseHit(t, 'lowpass', 600, 100, 0.25, 0.6); break;
    case 'dash': noiseHit(t, 'bandpass', 1200, 400, 0.2, 0.3, 2); break;
    case 'bolt': noiseHit(t, 'highpass', 2500, 4000, 0.5, 0.5); tone(t, 'sawtooth', 1200, 80, 0.4, 0.15); break;
    case 'thunder': noiseHit(t, 'lowpass', 1500, 60, 1.4, 1.0); tone(t, 'sine', 60, 30, 1.0, 0.6); break;
    case 'scream': tone(t, 'sawtooth', 300, 700, 0.45, 0.25); tone(t, 'sawtooth', 310, 690, 0.45, 0.2); break;
    case 'spit': noiseHit(t, 'bandpass', 900, 500, 0.25, 0.5, 3); break;
    case 'bite': noiseHit(t, 'bandpass', 400, 1600, 0.25, 0.5, 2); tone(t, 'square', 200, 90, 0.08, 0.3); break;
    case 'tongue': tone(t, 'sine', 900, 150, 0.4, 0.2); break;
    case 'ball': tone(t, 'sine', 180, 60, 0.18, 0.7); break;
    case 'teleport': tone(t, 'sine', 200, 2000, 0.25, 0.25); noiseHit(t, 'highpass', 3000, 6000, 0.3, 0.3); break;
    case 'slam': tone(t, 'sine', 70, 30, 0.5, 1.0); noiseHit(t, 'lowpass', 900, 80, 0.4, 0.8); break;
    case 'grab': noiseHit(t, 'lowpass', 1200, 400, 0.1, 0.5); break;
    case 'splat': noiseHit(t, 'lowpass', 1800, 200, 0.3, 0.8, 2); tone(t, 'sine', 140, 40, 0.2, 0.6); break;
    case 'boom': noiseHit(t, 'lowpass', 2000, 50, 1.2, 1.2); tone(t, 'sine', 80, 25, 1.0, 1.0); break;
    case 'gulp': tone(t, 'sine', 300, 90, 0.25, 0.6); setTimeout(() => sfx('burp'), 700); break;
    case 'burp': tone(Snd.actx.currentTime, 'sawtooth', 110, 70, 0.5, 0.35); break;
    case 'sizzle': noiseHit(t, 'highpass', 5000, 3000, 1.5, 0.35); break;
    case 'fbhit': tone(t, 'sine', 100, 30, 0.4, 1.0); noiseHit(t, 'highpass', 3500, 1200, 0.1, 0.7); break;
    case 'laser': tone(t, 'square', 2400, 2400, 0.09, 0.25); tone(t + 0.11, 'square', 3000, 3000, 0.08, 0.2); noiseHit(t, 'highpass', 5000, 7000, 0.3, 0.15); break;
    case 'fart': { const o = Snd.actx.createOscillator(), g = Snd.actx.createGain(), fl = Snd.actx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); for (let i = 0; i < 10; i++) o.frequency.setValueAtTime(70 + Math.random() * 60, t + i * 0.04); fl.type = 'lowpass'; fl.frequency.value = 500; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6 * k, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(fl).connect(g).connect(Snd.sfx); o.start(t); o.stop(t + 0.5); break; }
    case 'print': for (let i = 0; i < 6; i++) tone(t + i * 0.04, 'square', 900 + (i % 2) * 300, 900 + (i % 2) * 300, 0.03, 0.08); noiseHit(t, 'bandpass', 3000, 2500, 0.3, 0.25, 2); break;
    case 'squeak': for (let i = 0; i < 3; i++) tone(t + i * 0.07, 'sine', 2600 + Math.random() * 1200, 3400 + Math.random() * 800, 0.05, 0.12); break;
    case 'crunch': {   // отчётливый хруст ломающейся кости: треск + щелчки + глухой удар
      noiseHit(t, 'highpass', 2500, 1200, 0.09, 0.9); noiseHit(t + 0.03, 'bandpass', 1800, 700, 0.14, 0.8, 3);
      for (let i = 0; i < 5; i++) tone(t + i * 0.022 + Math.random() * 0.01, 'square', 1400 + Math.random() * 900, 300, 0.02, 0.35);
      tone(t, 'sine', 110, 35, 0.35, 1.0); noiseHit(t, 'lowpass', 500, 80, 0.3, 0.8); break;
    }
    case 'slowin': tone(t, 'sine', 400, 60, 0.6, 0.5); noiseHit(t, 'lowpass', 1200, 100, 0.7, 0.4); break;   // «уход» в замедление
    case 'heart': for (const d of [0, 0.18]) tone(t + d, 'sine', 60, 40, 0.15, 0.9); break;
    case 'horn': for (const f of [311, 392]) tone(t, 'sawtooth', f, f, 0.55, 0.16); break;   // гудок говновоза
    case 'engine': for (let i = 0; i < 12; i++) tone(t + i * 0.09, 'sawtooth', 55 + (i % 3) * 6, 45, 0.09, 0.22); break;
    case 'brake': tone(t, 'square', 2600, 2200, 0.5, 0.06); noiseHit(t, 'highpass', 4000, 3000, 0.5, 0.15); break;
    case 'gush': noiseHit(t, 'lowpass', 900, 300, 0.6, 0.7, 1.5); tone(t, 'sine', 80, 60, 0.6, 0.4); break;
    case 'beep': tone(t, 'square', 2800, 2800, 0.18, 0.35); break;
    case 'gong': for (const f of [110, 165, 222, 330]) tone(t, 'sine', f, f * 0.98, 2.2, 0.25); break;
  }
}

// Диктор: синтез речи браузера, низкий голос
export function say(text) {
  try {
    if (!text || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU'; u.rate = 0.82; u.pitch = 0.3; u.volume = 1;
    const v = speechSynthesis.getVoices().find(v => v.lang.startsWith('ru'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}

// Тёмная боевая музыка (своя мелодия)
let musicTimer = null;
function startMusic() {
  if (musicTimer) return;
  const actx = Snd.actx;
  const bpm = 140, s16 = 60 / bpm / 4;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const bass = [33, 33, 45, 33, 33, 43, 33, 41, 33, 33, 45, 33, 36, 38, 40, 43];
  const lead = [69, 0, 72, 0, 71, 0, 67, 0, 69, 0, 64, 0, 65, 67, 0, 0];
  const pad = [57, 60, 64];
  let step = 0, next = actx.currentTime + 0.1;
  const note = (m, t, d, type, vol, cut) => {
    const o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
    o.type = type; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(f).connect(g).connect(Snd.musicGain); o.start(t); o.stop(t + d + 0.02);
  };
  const kick = t => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(Snd.musicGain); o.start(t); o.stop(t + 0.22); };
  const snare = t => { const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'highpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); n.connect(f).connect(g).connect(Snd.musicGain); n.start(t); n.stop(t + 0.16); };
  const hat = t => { const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04); n.connect(f).connect(g).connect(Snd.musicGain); n.start(t); n.stop(t + 0.05); };
  musicTimer = setInterval(() => {
    while (next < actx.currentTime + 0.25) {
      const i = step % 16, bar = Math.floor(step / 16) % 8;
      const tr = bar % 4 === 3 ? -2 : bar >= 4 && bar % 4 === 2 ? 3 : 0;
      note(bass[i] + tr, next, s16 * 1.8, 'sawtooth', 0.28, 520);
      if (i % 4 === 0) kick(next);
      if (i === 4 || i === 12) snare(next);
      if (i % 2 === 1) hat(next);
      if (bar % 4 >= 2 && lead[i]) note(lead[i] + tr, next, s16 * 2.5, 'square', 0.06, 2200);
      if (i === 0) for (const p of pad) note(p + tr, next, s16 * 15, 'triangle', 0.035, 1200);
      next += s16; step++;
    }
  }, 60);
}
export function toggleMusic() {
  Snd.musicOn = !Snd.musicOn;
  try { localStorage.setItem('btMusic', Snd.musicOn ? 'on' : 'off'); } catch (e) {}
  if (Snd.musicGain) Snd.musicGain.gain.setTargetAtTime(Snd.musicOn ? 0.13 : 0, Snd.actx.currentTime, 0.1);
  return Snd.musicOn;
}
