// Кровь и ошмётки (в стиле MK11/MK1): глянцевые вытянутые капли, сплошные струи, мелкая взвесь,
// растекающиеся пятна с влажным блеском, куски мяса и органы. Всё на InstancedMesh / Points —
// постоянное число draw calls, общие геометрии и материалы, без утечек.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0), _cam = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const BLOOD = new THREE.Color('#5a0208'), ACID = new THREE.Color('#5ad018');

// ---------- процедурные текстуры ----------
function mkCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function colorTex(c, rep = false) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// карта нормалей из высоты (массив 0..1)
function normalTex(h, W, H, k, rep = false) {
  const c = mkCanvas(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  const at = (x, y) => rep ? h[((y + H) % H) * W + ((x + W) % W)] : h[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), o = (y * W + x) * 4;
    d[o] = (-dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const lum = (d, n) => { const h = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = (d[i * 4] * 0.5 + d[i * 4 + 1] * 0.3 + d[i * 4 + 2] * 0.2) / 255; return h; };

// атлас пятен 3×2: 0 — клякса с брызгами, 1 — направленный всплеск, 2 — лужа, 3 — мазок/след, 4 — круглая капля, 5 — капля с хвостом
function decalAtlas() {
  const S = 256, W = S * 3, HH = S * 2, c = mkCanvas(W, HH), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, HH); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
  const blob = (cx, cy, r, n = 28, j = 0.25) => {
    g.beginPath(); const ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, rr = r * (1 + j * (Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 5 + ph[1]) * 0.3 + Math.sin(a * 9 + ph[2]) * 0.2) + rnd(-j, j) * r * 0.004);
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.fill();
  };
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const line = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // 0: клякса — центр, лучи-«пальцы» и капли-спутники
  { const cx = S / 2, cy = S / 2; blob(cx, cy, S * 0.2, 40, 0.35);
    for (let i = 0; i < 7; i++) { const a = rnd(0, 6.28), r0 = S * 0.17, r1 = S * rnd(0.24, 0.36); line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, rnd(4, 9)); dot(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, rnd(4, 7)); }
    for (let i = 0; i < 40; i++) { const a = rnd(0, 6.28), d = S * rnd(0.24, 0.47); dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rnd(1, 4.5) * (1 - d / S)); } }
  // 1: направленный — эллипс с хвостом и брызги по +x
  { const ox = S, cx = ox + S * 0.36, cy = S / 2; g.save(); g.translate(cx, cy); g.scale(1.5, 1); blob(0, 0, S * 0.13, 30, 0.2); g.restore();
    g.beginPath(); g.moveTo(cx, cy - S * 0.09); g.quadraticCurveTo(cx + S * 0.3, cy - S * 0.02, cx + S * 0.44, cy); g.quadraticCurveTo(cx + S * 0.3, cy + S * 0.02, cx, cy + S * 0.09); g.fill();
    for (let i = 0; i < 30; i++) { const a = rnd(-0.5, 0.5), d = S * rnd(0.2, 0.6); dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, rnd(1.2, 4.5) * (1 - d / S * 0.8)); }
    for (let i = 0; i < 6; i++) { const a = rnd(-0.35, 0.35), d0 = S * 0.18, d1 = S * rnd(0.3, 0.55); line(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0, cx + Math.cos(a) * d1, cy + Math.sin(a) * d1, rnd(2, 5)); } }
  // 2: лужа — слитые круги
  { const cx = 2 * S + S / 2, cy = S / 2;
    for (let i = 0; i < 9; i++) blob(cx + rnd(-0.17, 0.17) * S, cy + rnd(-0.17, 0.17) * S, S * rnd(0.12, 0.22), 30, 0.15);
    for (let i = 0; i < 12; i++) { const a = rnd(0, 6.28), d = S * rnd(0.36, 0.46); dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rnd(1.5, 5)); } }
  // 3: мазок — полоса с рваными краями и бороздами
  { const ox = 0, cy = S + S / 2;
    g.beginPath(); for (let i = 0; i <= 40; i++) { const x = ox + 20 + i / 40 * (S - 40), w = S * (0.13 * Math.sin(Math.PI * Math.pow(i / 40, 0.7)) + 0.015) * rnd(0.85, 1.15); g.lineTo(x, cy - w); }
    for (let i = 40; i >= 0; i--) { const x = ox + 20 + i / 40 * (S - 40), w = S * (0.13 * Math.sin(Math.PI * Math.pow(i / 40, 0.7)) + 0.015) * rnd(0.85, 1.15); g.lineTo(x, cy + w); }
    g.fill(); for (let i = 0; i < 18; i++) dot(ox + rnd(0.1, 0.95) * S, cy + rnd(-0.22, 0.22) * S, rnd(1, 3.5)); }
  // 4: одиночная круглая капля с парой спутников
  { const cx = S + S / 2, cy = S + S / 2; blob(cx, cy, S * 0.3, 36, 0.06);
    for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28), d = S * rnd(0.36, 0.46); dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rnd(2, 6)); } }
  // 5: капля с хвостиком (упала под углом)
  { const cx = 2 * S + S * 0.38, cy = S + S / 2; g.save(); g.translate(cx, cy); g.scale(1.2, 1); blob(0, 0, S * 0.2, 30, 0.07); g.restore();
    g.beginPath(); g.moveTo(cx, cy - S * 0.1); g.quadraticCurveTo(cx + S * 0.3, cy - S * 0.03, cx + S * 0.45, cy); g.quadraticCurveTo(cx + S * 0.3, cy + S * 0.03, cx, cy + S * 0.1); g.fill();
    dot(cx + S * 0.47, cy + rnd(-4, 4), 5); }
  // мягкий край → «толщина» плёнки
  const b = mkCanvas(W, HH), bg = b.getContext('2d'); bg.filter = 'blur(3px)'; bg.drawImage(c, 0, 0);
  const src = bg.getImageData(0, 0, W, HH).data, hard = g.getImageData(0, 0, W, HH).data, N = W * HH;
  const h = new Float32Array(N);
  for (let i = 0; i < N; i++) h[i] = (src[i * 4] / 255) * 0.6 + (hard[i * 4] / 255) * 0.4;
  // борозды на мазке
  for (let y = S; y < HH; y++) for (let x = 0; x < S; x++) h[y * W + x] *= 0.75 + 0.25 * Math.sin(y * 0.9 + Math.sin(x * 0.05) * 3);
  const out = mkCanvas(W, HH), og = out.getContext('2d'), im = og.createImageData(W, HH), d = im.data;
  const rc = mkCanvas(W, HH), rg = rc.getContext('2d'), rim = rg.createImageData(W, HH), rd = rim.data;
  for (let i = 0; i < N; i++) {
    const t = h[i], a = sstep(0.18, 0.42, t), th = sstep(0.3, 0.95, t);
    // тонкая плёнка — ярче и краснее, толстая — почти чёрно-бордовая
    d[i * 4] = 100 - th * 62; d[i * 4 + 1] = 6 - th * 4; d[i * 4 + 2] = 8 - th * 5; d[i * 4 + 3] = a * 248;
    const r = 0.08 + (1 - th) * 0.45; rd[i * 4] = rd[i * 4 + 1] = rd[i * 4 + 2] = r * 255; rd[i * 4 + 3] = 255;
  }
  og.putImageData(im, 0, 0); rg.putImageData(rim, 0, 0);
  const map = colorTex(out); const rough = new THREE.CanvasTexture(rc); rough.colorSpace = THREE.NoColorSpace;
  // мениск по краю: высота быстро растёт у кромки и выходит на плато
  const hh = new Float32Array(N); for (let i = 0; i < N; i++) hh[i] = sstep(0.15, 0.6, h[i]);
  return { map, rough, normal: normalTex(hh, W, HH, 4) };
}

// сырое мясо: волокна, жир, плёнки, сгустки
function meatTextures() {
  const S = 256, c = mkCanvas(S), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#8a0f12'); gr.addColorStop(0.5, '#a3191a'); gr.addColorStop(1, '#6e0a0e');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {   // мышечные волокна
    const y = rnd(-10, S + 10), w = rnd(0.6, 2.2), ph = rnd(0, 6);
    g.strokeStyle = Math.random() < 0.5 ? `rgba(${rnd(170, 210) | 0},${rnd(30, 60) | 0},${rnd(40, 60) | 0},${rnd(0.2, 0.5)})` : `rgba(60,0,6,${rnd(0.2, 0.5)})`;
    g.lineWidth = w; g.beginPath();
    for (let x = -10; x <= S + 10; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + ph) * 6 + x * 0.12);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {   // жир
    const x = rnd(0, S), y = rnd(0, S), r = rnd(8, 26);
    const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(240,226,190,0.95)'); f.addColorStop(0.7, 'rgba(225,200,160,0.8)'); f.addColorStop(1, 'rgba(225,200,160,0)');
    g.fillStyle = f; g.save(); g.translate(x, y); g.scale(1, rnd(0.3, 0.7)); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
  }
  for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(230,215,215,0.35)'; g.lineWidth = rnd(2, 5); g.beginPath(); g.moveTo(rnd(0, S), rnd(0, S)); g.bezierCurveTo(rnd(0, S), rnd(0, S), rnd(0, S), rnd(0, S), rnd(0, S), rnd(0, S)); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,0,4,${rnd(0.3, 0.7)})`; g.beginPath(); g.arc(rnd(0, S), rnd(0, S), rnd(1, 5), 0, 7); g.fill(); }
  const h = lum(g.getImageData(0, 0, S, S).data, S * S);
  return { map: colorTex(c, true), normal: normalTex(h, S, S, 5, true) };
}
// органы: светлая гладкая ткань с сосудами (окрашивается цветом экземпляра)
function organTextures() {
  const S = 256, c = mkCanvas(S), g = c.getContext('2d');
  g.fillStyle = '#ead0cc'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { const x = rnd(0, S), y = rnd(0, S), r = rnd(8, 30), f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, Math.random() < 0.5 ? 'rgba(200,140,140,0.35)' : 'rgba(255,235,230,0.3)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const vein = (x, y, a, w, depth) => {   // ветвящиеся сосуды
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    const n = 6 + (Math.random() * 6 | 0);
    for (let i = 0; i < n; i++) { a += rnd(-0.5, 0.5); x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); if (depth < 3 && Math.random() < 0.25) { g.stroke(); vein(x, y, a + rnd(-1, 1), w * 0.6, depth + 1); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } }
    g.stroke();
  };
  for (let i = 0; i < 10; i++) { g.strokeStyle = Math.random() < 0.6 ? 'rgba(110,30,70,0.55)' : 'rgba(150,20,30,0.5)'; vein(rnd(0, S), rnd(0, S), rnd(0, 6.28), rnd(1.5, 3.5), 0); }
  const h = lum(g.getImageData(0, 0, S, S).data, S * S);
  return { map: colorTex(c, true), normal: normalTex(h, S, S, 3, true) };
}
// рваная ткань одежды (белая основа — красится цветом бойца)
function clothTextures() {
  const S = 128, c = mkCanvas(S), g = c.getContext('2d');
  g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) { g.fillStyle = `rgba(0,0,0,${0.06 + (i % 4) * 0.02})`; g.fillRect(0, i, S, 1); g.fillRect(i, 0, 1, S); }
  for (let i = 0; i < 6; i++) { const x = rnd(0, S), y = rnd(0, S), r = rnd(10, 30), f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, 'rgba(90,0,0,0.9)'); f.addColorStop(0.6, 'rgba(110,0,0,0.6)'); f.addColorStop(1, 'rgba(110,0,0,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const h = lum(g.getImageData(0, 0, S, S).data, S * S);
  return { map: colorTex(c, true), normal: normalTex(h, S, S, 2, true) };
}

// глазное яблоко: радужка и зрачок на полюсе сферы, сосуды, кровавые «хвосты» нерва
function eyeTexture() {
  const W = 64, H = 64, c = mkCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#f2ece2'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(170,20,20,0.6)'; g.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) { const x = rnd(0, W); g.beginPath(); g.moveTo(x, H); for (let y = H; y > 12; y -= 6) g.lineTo(x + rnd(-3, 3), y); g.stroke(); }
  g.fillStyle = '#7a0a0a'; g.fillRect(0, H - 8, W, 8);         // задний полюс — нерв, кровь
  g.fillStyle = '#4a6a3a'; g.fillRect(0, 3, W, 6);             // радужка
  g.fillStyle = '#2a3a20'; g.fillRect(0, 8, W, 1.5);
  g.fillStyle = '#050505'; g.fillRect(0, 0, W, 3.5);           // зрачок
  return colorTex(c);
}
// ---------- геометрии ----------
// бугристый кусок: сфера, смещённая гладким «шумом»
function lumpGeo(sx, sy, sz, amp = 0.28, seg = 14) {
  const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  const pa = geo.attributes.position, ph = Array.from({ length: 9 }, () => rnd(0, 6.28)), f = [rnd(2, 3.5), rnd(3, 5), rnd(5, 8)];
  for (let i = 0; i < pa.count; i++) {
    _v.fromBufferAttribute(pa, i);
    const n = Math.sin(_v.x * f[0] + ph[0]) * Math.sin(_v.y * f[0] + ph[1]) * Math.sin(_v.z * f[0] + ph[2]) * 0.55
      + Math.sin(_v.x * f[1] + ph[3] + _v.z * 2) * Math.cos(_v.y * f[1] + ph[4]) * 0.3 + Math.sin(_v.x * f[2] + ph[6]) * Math.sin(_v.y * f[2] + ph[7]) * Math.sin(_v.z * f[2] + ph[8]) * 0.08;
    // одна сторона срезана (рваный край куска)
    const cut = _v.y > 0.55 ? (_v.y - 0.55) * 0.9 : 0;
    _v.multiplyScalar(1 + n * amp - cut);
    pa.setXYZ(i, _v.x * sx, _v.y * sy, _v.z * sz);
  }
  geo.computeVertexNormals(); return geo;
}
function heartGeo() {
  const geo = new THREE.SphereGeometry(1, 14, 10), pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    _v.fromBufferAttribute(pa, i);
    const t = (_v.y + 1) / 2;               // низ — заострённая верхушка, верх — шире
    const w = 0.55 + 0.45 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62);
    const lob = 1 + 0.08 * Math.sin(Math.atan2(_v.z, _v.x) * 2 + 0.6) * t;
    pa.setXYZ(i, _v.x * w * lob * 0.055 + _v.y * 0.012, _v.y * 0.07, _v.z * w * 0.048);
  }
  geo.computeVertexNormals();
  const vs = [];
  const ves = (r, l, x, y, z, rx, rz) => { const c = new THREE.CylinderGeometry(r, r * 1.1, l, 8, 1, true); c.rotateX(rx); c.rotateZ(rz); c.translate(x, y, z); vs.push(c); };
  ves(0.016, 0.06, -0.01, 0.085, 0, 0, 0.2); ves(0.013, 0.05, 0.02, 0.08, 0.01, 0.3, -0.5); ves(0.011, 0.045, -0.03, 0.07, -0.012, -0.3, 0.7);
  const m = mergeGeometries([geo.toNonIndexed(), ...vs.map(v => v.toNonIndexed())]); m.computeBoundingSphere(); return m;
}
function gutGeo() {   // петля кишки
  const pts = [], ph = rnd(0, 6);
  for (let i = 0; i < 10; i++) pts.push(new THREE.Vector3(i * 0.04, Math.sin(i * 0.9 + ph) * 0.025, Math.sin(i * 1.3 + ph * 2) * 0.05));
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 7, false);
  const pa = geo.attributes.position;   // перетяжки сегментов
  for (let i = 0; i < pa.count; i++) { const k = 1 + 0.12 * Math.sin(i / 8 * 1.7); pa.setY(i, pa.getY(i) * k); }
  geo.center(); geo.computeVertexNormals(); return geo;
}
function scrapGeo() {   // клочок ткани: рваный изогнутый лоскут
  const geo = new THREE.CircleGeometry(1, 14), pa = geo.attributes.position;
  for (let i = 1; i < pa.count; i++) { const k = rnd(0.55, 1.15); pa.setXY(i, pa.getX(i) * k, pa.getY(i) * k); }
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, (x * x - y * y * 0.5) * 0.25); }
  geo.scale(0.07, 0.05, 0.07); geo.computeVertexNormals(); return geo;
}

// ---------- материал капель ----------
function dropMaterial() {
  return new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.14, metalness: 0, emissive: '#0e0000', envMapIntensity: 0.4 });
}

export class Gore {
  constructor(scene, fx) {
    this.scene = scene; this.fx = fx; this.clock = 0; this.warmT = 7;
    this.lastReal = performance.now(); this.slowK = 1;
    // ===== капли =====
    const NB = this.NB = 1400;
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), dropMaterial(), NB);
    this.drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.drops.frustumCulled = false; this.drops.count = 0;
    this.drops.setColorAt(0, _c.set('#fff')); this.drops.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.drops);
    this.dP = new Float32Array(NB * 3); this.dV = new Float32Array(NB * 3);
    this.dL = new Float32Array(NB); this.dA = new Float32Array(NB); this.dR = new Float32Array(NB);
    this.dT = new Uint8Array(NB); this.dS = new Float32Array(NB); this.dPh = new Float32Array(NB); this.dB = new Float32Array(NB);
    this.dN = new Int32Array(NB).fill(-1); this.dG = new Uint32Array(NB); this.dNG = new Uint32Array(NB); this.gen = 1;
    this.di = 0;
    // перемычки между соседними звеньями струи — сплошной поток
    this.links = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7, 1, true), this.drops.material, 500);
    this.links.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.links.frustumCulled = false; this.links.count = 0;
    this.links.setColorAt(0, _c.set('#fff')); scene.add(this.links);
    // ===== мелкая взвесь (микрокапли) =====
    const NP = this.NP = 1600;
    this.sP = new Float32Array(NP * 3); this.sV = new Float32Array(NP * 3); this.sL = new Float32Array(NP); this.sM = new Float32Array(NP);
    this.sSz = new Float32Array(NP); this.sAl = new Float32Array(NP); this.si = 0;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sP, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aSize', new THREE.BufferAttribute(this.sSz, 1).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aA', new THREE.BufferAttribute(this.sAl, 1).setUsage(THREE.DynamicDrawUsage));
    sg.setDrawRange(0, 0);
    this.sprayMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 }, uCol: { value: new THREE.Color('#5c0308') } },
      vertexShader: `attribute float aSize; attribute float aA; uniform float uScale; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(0.05, -mv.z);
          gl_PointSize = clamp(aSize * uScale / d, 0.0, 4.5); vA = aA * smoothstep(0.2, 0.6, d) * clamp(aSize * uScale / d, 0.0, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25 || vA < 0.01) discard;
          gl_FragColor = vec4(uCol * (0.75 + 1.6 * (0.25 - r)), vA * smoothstep(0.25, 0.12, r));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    this.spray = new THREE.Points(sg, this.sprayMat); this.spray.frustumCulled = false; scene.add(this.spray);
    // ===== струи (фонтаны) =====
    this.jets = [];
    // ===== пятна на полу =====
    const ND = this.ND = 760, NL = this.NL = 180;   // [0, NL) — крупные (лужи, кляксы), [NL, ND) — мелкие капли
    const A = decalAtlas();
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    this.aTile = new THREE.InstancedBufferAttribute(new Float32Array(ND * 2), 2); this.aTile.setUsage(THREE.DynamicDrawUsage);
    dg.setAttribute('aTile', this.aTile);
    const dm = new THREE.MeshStandardMaterial({ map: A.map, roughnessMap: A.rough, normalMap: A.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1, metalness: 0,
      envMapIntensity: 0.3, transparent: true, alphaTest: 0.03, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = uv * vec2(0.33333, 0.5) + aTile; vRoughnessMapUv = vMapUv; vNormalMapUv = vMapUv;`).replace('void main() {', 'attribute vec2 aTile;\nvoid main() {');
    };
    dm.customProgramCacheKey = () => 'gore-decal';
    this.decals = new THREE.InstancedMesh(dg, dm, ND);
    this.decals.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.decals.frustumCulled = false; this.decals.receiveShadow = true;
    this.decals.setColorAt(0, _c.set('#fff')); this.decals.instanceColor.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < ND; i++) this.decals.setMatrixAt(i, ZERO);
    this.decals.count = 0; scene.add(this.decals);
    this.dcBirth = new Float32Array(ND).fill(-1e9); this.dcInfo = []; for (let i = 0; i < ND; i++) this.dcInfo.push(null);
    this.dcL = 0; this.dcS = NL; this.dcUsedL = 0; this.dcUsedS = NL; this.growing = []; this.ageT = 0; this.decalBudget = 0;
    // ===== мясо и органы =====
    const meat = meatTextures(), org = organTextures(), cloth = clothTextures();
    this.meatMat = new THREE.MeshStandardMaterial({ map: meat.map, normalMap: meat.normal, normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.38, metalness: 0, envMapIntensity: 0.5, color: '#b8a0a0' });
    this.organMat = new THREE.MeshStandardMaterial({ map: org.map, normalMap: org.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.26, metalness: 0, envMapIntensity: 0.6 });
    this.clothMat = new THREE.MeshStandardMaterial({ map: cloth.map, normalMap: cloth.normal, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    this.pools = {};
    const pool = (key, geo, mat, cap, rad) => {
      const m = new THREE.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0;
      m.setColorAt(0, _c.set('#fff')); scene.add(m);
      this.pools[key] = { m, cap, items: [], rad };
    };
    pool('m0', lumpGeo(0.06, 0.045, 0.05), this.meatMat, 70, 0.045);
    pool('m1', lumpGeo(0.08, 0.035, 0.045, 0.35), this.meatMat, 70, 0.035);
    pool('m2', lumpGeo(0.04, 0.06, 0.035, 0.22, 12), this.meatMat, 70, 0.04);
    pool('cloth', scrapGeo(), this.clothMat, 60, 0.015);
    pool('heart', heartGeo(), this.organMat, 10, 0.05);
    pool('liver', lumpGeo(0.1, 0.035, 0.065, 0.12, 12), this.organMat, 10, 0.035);
    pool('kidney', (() => { const gk = lumpGeo(0.035, 0.055, 0.025, 0.08, 10); const pa = gk.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 0.055; pa.setX(i, pa.getX(i) - 0.018 * Math.cos(y * 1.5) + 0.01); } gk.computeVertexNormals(); return gk; })(), this.organMat, 12, 0.03);
    pool('lung', lumpGeo(0.06, 0.09, 0.045, 0.1, 12), this.organMat, 8, 0.05);
    pool('gut', gutGeo(), this.organMat, 14, 0.025);
    pool('eye', new THREE.SphereGeometry(0.014, 12, 10), new THREE.MeshStandardMaterial({ map: eyeTexture(), roughness: 0.12, envMapIntensity: 0.8 }), 12, 0.014);
    this.ORG = { heart: '#7e1c20', liver: '#4a120e', kidney: '#6a1e1c', lung: '#c88486', gut: '#c8867e', eye: '#ffffff' };
    this.envSet = false;
  }

  // =================== капли ===================
  // t: 0 — обычная, 1 — струя, 2 — кислота (зелёная, без пятен)
  drop(x, y, z, vx, vy, vz, r, t = 0, life = 3, len = 0) {
    const i = this.di; this.di = (this.di + 1) % this.NB;
    const o = i * 3; this.dP[o] = x; this.dP[o + 1] = y; this.dP[o + 2] = z; this.dV[o] = vx; this.dV[o + 1] = vy; this.dV[o + 2] = vz;
    this.dL[i] = life; this.dA[i] = 0; this.dR[i] = r; this.dT[i] = t; this.dS[i] = len; this.dPh[i] = Math.random() * 6.28;
    this.dB[i] = rnd(0.65, 1.15); this.dN[i] = -1; this.dG[i] = ++this.gen;
    return i;
  }
  // микрокапли
  mist(x, y, z, vx, vy, vz, life = 0.6, size = 0.006, a = 0.85) {
    const i = this.si; this.si = (this.si + 1) % this.NP;
    const o = i * 3; this.sP[o] = x; this.sP[o + 1] = y; this.sP[o + 2] = z; this.sV[o] = vx; this.sV[o + 1] = vy; this.sV[o + 2] = vz;
    this.sL[i] = this.sM[i] = life * rnd(0.6, 1.2); this.sSz[i] = size * rnd(0.5, 1.4); this.sAl[i] = a;
  }
  bleed(pos, dir, n = 20, speed = 3, spread = 0.7) {
    n = Math.min(n, 420);
    const big = speed > 1.5 && n >= 6;
    for (let i = 0; i < n; i++) {
      // распределение размеров: много мелких, мало крупных; крупные медленнее
      const u = Math.random(), r = 0.0035 + Math.pow(u, 2.6) * 0.011, sp = speed * rnd(0.35, 1.15) * (1.15 - u * 0.45);
      const vx = dir.x * sp + rnd(-spread, spread) * sp * 0.6, vy = rnd(0.2, 1.3) * sp * 0.7 + dir.y * sp, vz = rnd(-spread, spread) * sp * 0.5 + (dir.z || 0) * sp;
      this.drop(pos.x + rnd(-0.04, 0.04), pos.y + rnd(-0.04, 0.04), pos.z + rnd(-0.04, 0.04), vx, vy, vz, r);
    }
    // «перемычки» — крупные вытянутые сгустки в начале выброса (вид слипшихся капель)
    if (big) for (let i = 0; i < Math.min(6, n / 12); i++) {
      const sp = speed * rnd(0.5, 0.9);
      this.drop(pos.x, pos.y, pos.z, dir.x * sp + rnd(-0.3, 0.3) * sp, dir.y * sp + rnd(0.1, 0.6) * sp, rnd(-0.3, 0.3) * sp, rnd(0.009, 0.013), 1, 3, rnd(0.05, 0.11));
    }
    // мелкая взвесь
    if (big) {
      const m = Math.min(90, n * 1.2);
      for (let i = 0; i < m; i++) { const sp = speed * rnd(0.2, 1.1); this.mist(pos.x, pos.y, pos.z, dir.x * sp + rnd(-1, 1) * sp * 0.7, dir.y * sp + rnd(-0.4, 1) * sp * 0.6, rnd(-1, 1) * sp * 0.5, rnd(0.35, 0.8), rnd(0.003, 0.007)); }
    }
  }
  // фонтан: короткая пульсирующая струя; повторные вызовы рядом продлевают её и двигают начало
  fountain(pos, n = 6, dir = null) {
    if (!dir) for (const j of this.jets) if (!j.fixed && j.p.distanceToSquared(pos) < 0.04) { j.p.copy(pos); j.life = Math.max(j.life, 0.12 + n * 0.02); j.pow = Math.max(j.pow, Math.min(1.3, 0.6 + n * 0.05)); return; }
    if (this.jets.length >= 6) this.jets.shift();
    const d = dir ? dir.clone().normalize() : new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.7), 1, rnd(0, 0.45)).normalize();   // дугой вбок, а не столбом
    this.jets.push({ p: pos.clone(), d, life: Math.min(0.75, 0.2 + n * 0.035), pow: Math.min(1.3, 0.7 + n * 0.04), ph: rnd(0, 1), acc: 0, w: d.clone(), last: -1, lastG: 0, fixed: !!dir });
  }
  // капля, стекающая с куска или раны
  drip(pos, vel, k = 0.25) { this.drop(pos.x, pos.y, pos.z, vel.x * k + rnd(-0.2, 0.2), vel.y * k + rnd(-0.1, 0.3), vel.z * k + rnd(-0.2, 0.2), rnd(0.004, 0.008)); }
  acid(pos, vel) { this.drop(pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, rnd(0.008, 0.012), 2, 1.2); }

  // =================== пятна ===================
  // kind: 0 клякса, 1 направленный всплеск, 2 лужа, 3 мазок; ang — поворот вокруг Y; st — вытянутость по X
  decal(x, z, size, kind = -1, ang = null, st = 1, grow = -1) {
    if (kind < 0) kind = size >= 0.22 ? (Math.random() < 0.6 ? 2 : 0) : size < 0.08 ? 4 : (Math.random() < 0.5 ? 0 : 4);
    const large = size >= 0.16 || kind === 2;
    let i;
    if (large) { i = this.dcL; this.dcL = (this.dcL + 1) % this.NL; this.dcUsedL = Math.max(this.dcUsedL, i + 1); }
    else { i = this.dcS; this.dcS = this.dcS + 1 >= this.ND ? this.NL : this.dcS + 1; this.dcUsedS = Math.max(this.dcUsedS, i + 1); }
    this.decals.count = Math.max(this.dcUsedS > this.NL ? this.dcUsedS : 0, this.dcUsedL);
    this.aTile.setXY(i, (kind % 3) / 3, kind < 3 ? 0.5 : 0);   // canvas flipY: верхний ряд атласа — v 0.5..1 this.aTile.needsUpdate = true;
    const s = size * 1.9, info = { x, z, y: 0.004 + (large ? 0 : 0.0012) + (i % 97) * 0.000012, a: ang == null ? rnd(0, 6.28) : ang, sx: s * st * (kind === 1 || kind === 3 || kind === 5 ? 1 : rnd(0.85, 1.15)), sz: s, t: 0,
      dur: grow >= 0 ? grow : (kind === 2 ? rnd(1.2, 2.2) : large ? 0.35 : 0.12) };
    this.dcInfo[i] = info; this.dcBirth[i] = this.clock;
    this.setDecal(i, info, info.dur > 0 ? 0.3 : 1);
    if (info.dur > 0) this.growing.push(i);
    this.decals.setColorAt(i, _c.setScalar(1.15)); this.decals.instanceColor.needsUpdate = true;
  }
  setDecal(i, d, k) {
    _q.setFromAxisAngle(_up, d.a);
    _m.compose(_p.set(d.x, d.y, d.z), _q, _s.set(d.sx * k, 1, d.sz * k));
    this.decals.setMatrixAt(i, _m); this.decals.instanceMatrix.needsUpdate = true;
  }
  clearDecals() {
    for (let i = 0; i < this.ND; i++) { this.decals.setMatrixAt(i, ZERO); this.dcInfo[i] = null; }
    this.decals.instanceMatrix.needsUpdate = true; this.decals.count = 0;
    this.dcL = 0; this.dcS = this.NL; this.dcUsedL = 0; this.dcUsedS = this.NL; this.growing.length = 0;
  }
  // капля упала на пол: пятно + «корона» из микробрызг
  land(x, z, vx, vy, vz, r) {
    const hs = Math.hypot(vx, vz), imp = -vy;
    if (this.decalBudget > 0 && Math.random() < 0.8) {
      this.decalBudget--;
      const sz = r * rnd(5, 9) * (1 + Math.min(1, imp * 0.08));
      const big = r > 0.008 && imp > 3;
      if (hs > 1.6) this.decal(x, z, sz * (big ? 1 : 0.7), big ? 1 : 5, Math.atan2(-vz, vx), 1 + Math.min(1.3, hs * 0.18));
      else this.decal(x, z, big ? sz : sz * 0.55, big ? 0 : 4);
    }
    if (imp > 2.5 && r > 0.006 && this.crownBudget > 0) {
      this.crownBudget--;
      const m = 3 + (Math.random() * 4 | 0);
      for (let k = 0; k < m; k++) { const a = rnd(0, 6.28), sp = rnd(0.4, 1.2) * Math.min(2.2, imp * 0.25); this.mist(x, 0.01, z, Math.cos(a) * sp + vx * 0.2, rnd(0.6, 1.4) * sp, Math.sin(a) * sp + vz * 0.2, 0.35, rnd(0.003, 0.006), 0.95); }
    }
  }

  // =================== ошмётки ===================
  // kind: m0/m1/m2 — мясо, cloth — лоскут (color), heart/liver/kidney/lung/gut/eye — органы
  chunk(kind, pos, k = 1, color = null, vel = null, scale = 1) {
    const P = this.pools[kind]; if (!P) return null;
    if (P.items.length >= P.cap) P.items.shift();
    const it = {
      p: pos.clone().add(_p.set(rnd(-0.15, 0.15), rnd(-0.15, 0.25), rnd(-0.12, 0.12))),
      v: vel ? vel.clone() : new THREE.Vector3(rnd(-3, 3) * k, rnd(2, 6) * k, rnd(-2, 2) * k),
      q: new THREE.Quaternion().setFromEuler(_e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))), w: new THREE.Vector3(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12)),
      s: scale, life: rnd(11, 14), max: 0, c: new THREE.Color(color || this.ORG[kind] || '#ffffff'), lx: 0, lz: 0, drip: kind === 'cloth' ? 0.3 : 1,
    };
    if (kind.startsWith('m')) it.c.setScalar(rnd(0.7, 1.15));
    it.max = it.life; it.lx = it.p.x; it.lz = it.p.z;
    P.items.push(it); return it;
  }
  clearChunks() { for (const k in this.pools) { this.pools[k].items.length = 0; this.pools[k].m.count = 0; } this.jets.length = 0; }
  // разлёт мяса: n — «сила» (как в fx.gib)
  gibs(pos, color, n) {
    const N = Math.round(n * 1.8);
    for (let i = 0; i < N; i++) {
      const r = Math.random();
      if (r < 0.32 && color) this.chunk('cloth', pos, rnd(0.8, 1.3), color, null, rnd(0.7, 1.4));
      else this.chunk('m' + (i % 3), pos, rnd(0.9, 1.5), null, null, rnd(0.55, 1.35));
    }
    const ORG = ['heart', 'liver', 'kidney', 'lung', 'gut', 'gut', 'kidney', 'eye'];
    const no = Math.max(1, Math.round(n * 0.5));
    for (let i = 0; i < no; i++) this.chunk(n >= 6 || i > 0 ? ORG[(Math.random() * ORG.length) | 0] : 'gut', pos, rnd(0.8, 1.3), null, null, rnd(0.85, 1.15));
    if (n >= 10) { this.chunk('heart', pos, 1.1); this.chunk('eye', pos, 1.3); this.chunk('eye', pos, 1.3); }
  }

  // =================== кадр ===================
  update(dt, camera, fx) {
    this.clock += dt;
    // реальное время кадра → коэффициент замедления (в slow-mo капли круглые и «дрожат», без смаза)
    const rn = performance.now(), rdt = Math.min(0.05, Math.max(0.001, (rn - this.lastReal) / 1000)); this.lastReal = rn;
    this.slowK += (clamp(dt / rdt, 0.05, 1) - this.slowK) * 0.3;
    const slowK = this.slowK;
    this.decalBudget = 40; this.crownBudget = 10;
    // глянец: своё отражение окружения у капель и мяса (лужам — нет: белое отражение «комнаты» выглядит как вода)
    if (!this.envSet && this.scene.environment) {
      this.envSet = true;
      for (const m of [this.drops.material, this.meatMat, this.organMat, this.pools.eye.m.material]) { m.envMap = this.scene.environment; m.needsUpdate = true; }
    }
    if (this.warmT > 0) this.warmT -= dt;
    const warm = this.warmT > 0;   // первые секунды всё видимо — чтобы прогрев шейдеров в main.js их скомпилировал
    if (camera) camera.getWorldPosition(_cam);
    // ---- струи ----
    for (let j = this.jets.length - 1; j >= 0; j--) {
      const J = this.jets[j];
      J.life -= dt; J.ph += dt * 1.7;
      if (J.life <= 0) { this.jets.splice(j, 1); continue; }
      const beat = 0.55 + 0.6 * Math.pow(Math.max(0, Math.sin(J.ph * Math.PI * 2)), 2);   // пульс
      const speed = 4.2 * J.pow * beat * Math.min(1, J.life * 4 + 0.3);
      J.w.copy(J.d).add(_p.set(Math.sin(J.ph * 3) * 0.03, 0, Math.cos(J.ph * 2.3) * 0.03)).normalize();
      const rate = 110 * (0.5 + beat * 0.6); J.acc += rate * dt;
      let k = Math.floor(J.acc); J.acc -= k; k = Math.min(k, 14);
      const L = Math.max(0.035, speed / rate * 2.6);   // длина звена ≈ расстояние между звеньями → сплошной поток
      for (let i = k - 1; i >= 0; i--) {   // от старых к новым: каждое звено держится за предыдущее
        const back = dt * (i / Math.max(1, k));
        const vx = J.w.x * speed + rnd(-0.02, 0.02), vy = J.w.y * speed, vz = J.w.z * speed + rnd(-0.02, 0.02);
        const px = J.p.x + vx * back, py = J.p.y + vy * back - 4.9 * back * back, pz = J.p.z + vz * back;
        const di = this.drop(px, py, pz, vx, vy - 9.8 * back, vz, rnd(0.013, 0.017) * (0.8 + J.pow * 0.3), 1, 3, speed / rate);
        // рядом со струёй — отдельные капли, поток выглядит «живым»
        if (Math.random() < 0.4) this.drop(px, py, pz, vx * rnd(0.7, 1.05) + rnd(-0.4, 0.4), vy * rnd(0.7, 1.05) + rnd(-0.3, 0.3), vz + rnd(-0.4, 0.4), rnd(0.004, 0.009));
        if (J.last >= 0) { this.dN[di] = J.last; this.dNG[di] = J.lastG; }
        J.last = di; J.lastG = this.dG[di];
      }
      if (Math.random() < dt * 30) this.mist(J.p.x, J.p.y, J.p.z, J.w.x * speed * 0.5 + rnd(-0.5, 0.5), J.w.y * speed * 0.5, rnd(-0.5, 0.5), 0.5, 0.005);
    }
    // ---- капли ----
    const D = this.drops, P = this.dP, V = this.dV, cols = D.instanceColor, LK = this.links, lcol = LK.instanceColor;
    let live = 0, nl = 0;
    for (let i = 0; i < this.NB; i++) {
      if (this.dL[i] <= 0) continue;
      this.dL[i] -= dt; this.dA[i] += dt;
      const o = i * 3, t = this.dT[i];
      V[o + 1] -= 9.8 * dt;
      const drag = Math.max(0, 1 - (0.25 + 0.0025 / this.dR[i]) * dt * 0.4); V[o] *= drag; V[o + 2] *= drag;
      P[o] += V[o] * dt; P[o + 1] += V[o + 1] * dt; P[o + 2] += V[o + 2] * dt;
      if (P[o + 1] <= 0.005) {
        this.dL[i] = 0;
        if (t !== 2) this.land(P[o], P[o + 2], V[o], V[o + 1], V[o + 2], t === 1 ? this.dR[i] * 1.6 : this.dR[i]);
        continue;
      }
      if (this.dL[i] <= 0) continue;
      const vx = V[o], vy = V[o + 1], vz = V[o + 2], sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
      let r = this.dR[i], len;
      let fc = 1;
      if (camera) {   // ограничение у камеры: не больше ~0.6° и плавное исчезновение вблизи
        const dx = P[o] - _cam.x, dy = P[o + 1] - _cam.y, dz = P[o + 2] - _cam.z, dc = Math.sqrt(dx * dx + dy * dy + dz * dz);
        fc = sstep(0.28, 0.8, dc); if (fc <= 0) continue;
        const cap = dc * 0.005; if (r > cap) fc *= cap / r;
        fc *= 1 + clamp((dc - 1.6) / 3, 0, 0.55);   // на общем плане чуть крупнее, чтобы кровь читалась
      }
      len = 2 * r + Math.min(0.045, sp * 0.0075 * slowK, r * 8, camera ? Math.max(0, (Math.sqrt((P[o] - _cam.x) ** 2 + (P[o + 1] - _cam.y) ** 2 + (P[o + 2] - _cam.z) ** 2) - 0.3) * 0.012) : 1);   // смаз не длиннее 5 радиусов и короче у камеры
      if (t === 1) {   // звено струи: соединяем с предыдущим цилиндром, со временем поток рвётся на капли
        const br = sstep(0.14, 0.45, this.dA[i]), n = this.dN[i]; let linked = false;
        if (n >= 0 && Math.random() < dt * 1.2) this.dN[i] = -1;   // поток рвётся неровно
        if (this.dN[i] >= 0 && br < 1 && this.dL[n] > 0 && this.dG[n] === this.dNG[i] && nl < 500) {
          const on = n * 3, ax = P[on] - P[o], ay = P[on + 1] - P[o + 1], az = P[on + 2] - P[o + 2], dd = Math.sqrt(ax * ax + ay * ay + az * az);
          if (dd > 1e-4 && dd < 0.3 && dd < this.dS[i] * 3.2) {   // перетянулась — рвётся на капли
            const lr = Math.min(r, this.dR[n]) * (1 - br * 0.5) * fc * clamp(Math.sqrt(this.dS[i] / dd), 0.4, 1.1);   // растягивается — тоньше
            _q.setFromUnitVectors(_up, _v.set(ax / dd, ay / dd, az / dd));
            _m.compose(_p.set(P[o] + ax * 0.5, P[o + 1] + ay * 0.5, P[o + 2] + az * 0.5), _q, _s.set(lr, dd, lr));
            LK.setMatrixAt(nl, _m); const b = this.dB[i]; lcol.setXYZ(nl, BLOOD.r * b, BLOOD.g * b, BLOOD.b * b); nl++;
            r = lr * 1.03 / fc; len = 2 * r; linked = true;   // в цепочке — узел той же толщины, что и перемычка
          } else this.dN[i] = -1;
        } else this.dN[i] = -1;
        if (!linked) r *= 1 - br * 0.3;
      }
      // в замедлении капли колышутся
      let wob = 1; if (slowK < 0.7) wob = 1 + 0.18 * (1 - slowK) * Math.sin(this.dA[i] * 40 + this.dPh[i]);
      r *= fc; len *= fc;
      const hl = Math.max(r, len * 0.5) * wob, w = r * Math.pow(r / Math.max(r, hl), 0.2) / Math.sqrt(wob);
      if (sp > 1e-4) _q.setFromUnitVectors(_up, _v.set(vx / sp, vy / sp, vz / sp)); else _q.identity();
      _m.compose(_p.set(P[o], P[o + 1], P[o + 2]), _q, _s.set(w, hl, w));
      D.setMatrixAt(live, _m);
      const b = this.dB[i], C = t === 2 ? ACID : BLOOD; cols.setXYZ(live, C.r * b, C.g * b, C.b * b);
      live++;
    }
    D.count = live; D.visible = live > 0 || warm;
    if (live) { D.instanceMatrix.needsUpdate = true; cols.needsUpdate = true; }
    LK.count = nl; LK.visible = nl > 0 || warm;
    if (nl) { LK.instanceMatrix.needsUpdate = true; lcol.needsUpdate = true; }
    // ---- взвесь ----
    let maxI = 0;
    const sp = this.sP, sv = this.sV;
    for (let i = 0; i < this.NP; i++) {
      if (this.sL[i] <= 0) { if (this.sAl[i]) this.sAl[i] = 0; continue; }
      this.sL[i] -= dt; const o = i * 3;
      const dr = Math.max(0, 1 - 3.2 * dt); sv[o] *= dr; sv[o + 1] = sv[o + 1] * dr - 5.5 * dt; sv[o + 2] *= dr;
      sp[o] += sv[o] * dt; sp[o + 1] += sv[o + 1] * dt; sp[o + 2] += sv[o + 2] * dt;
      if (sp[o + 1] < 0.003) { sp[o + 1] = 0.003; sv[o] = sv[o + 1] = sv[o + 2] = 0; }
      this.sAl[i] = 0.9 * Math.min(1, this.sL[i] / this.sM[i] * 2.5); maxI = i + 1;
    }
    const sg = this.spray.geometry; sg.setDrawRange(0, maxI);
    if (maxI) { sg.attributes.position.needsUpdate = true; sg.attributes.aA.needsUpdate = true; sg.attributes.aSize.needsUpdate = true; }
    this.spray.visible = maxI > 0 || warm;
    if (camera && camera.isPerspectiveCamera) this.sprayMat.uniforms.uScale.value = (innerHeight * Math.min(1.5, devicePixelRatio || 1)) * 0.5 / Math.tan(camera.fov * Math.PI / 360);
    // ---- пятна: растекание и потемнение ----
    if (this.growing.length) {
      for (let g = this.growing.length - 1; g >= 0; g--) {
        const i = this.growing[g], d = this.dcInfo[i];
        if (!d) { this.growing.splice(g, 1); continue; }
        d.t += dt; const k = Math.min(1, d.t / d.dur);
        this.setDecal(i, d, 0.3 + 0.7 * (1 - Math.pow(1 - k, 3)));
        if (k >= 1) this.growing.splice(g, 1);
      }
    }
    this.ageT -= dt;
    if (this.ageT <= 0 && this.decals.count) {
      this.ageT = 0.3;
      const ic = this.decals.instanceColor, n = this.decals.count;
      for (let i = 0; i < n; i++) {
        if (!this.dcInfo[i]) continue;
        const a = this.clock - this.dcBirth[i], f = sstep(0.5, 30, a);   // свежая — яркая и влажная, старая — бурая и тёмная
        ic.setXYZ(i, 1.15 - 0.55 * f, 1.15 - 0.6 * f + f * 0.12, 1.15 - 0.65 * f + f * 0.05);
      }
      ic.needsUpdate = true;
    }
    this.decals.visible = this.decals.count > 0 || warm;
    // ---- куски мяса и органы ----
    for (const key in this.pools) {
      const PL = this.pools[key], M = PL.m, items = PL.items; let n = 0;
      for (let j = items.length - 1; j >= 0; j--) if ((items[j].life -= dt) <= 0) items.splice(j, 1);
      for (const it of items) {
        const sc = it.s * Math.min(1, it.life / 0.8), rad = PL.rad * it.s;
        if (!it.rest) {
          it.v.y -= 9.8 * dt;
          it.p.addScaledVector(it.v, dt);
          _q2.setFromEuler(_e.set(it.w.x * dt, it.w.y * dt, it.w.z * dt)); it.q.premultiply(_q2);
          const air = it.p.y > rad + 0.01, hs2 = it.v.x * it.v.x + it.v.z * it.v.z;
          if (air && it.drip > 0 && Math.random() < dt * 14 * it.drip) this.drip(it.p, it.v);
          if (it.p.y < rad) {
            it.p.y = rad;
            if (it.v.y < -1.2) {   // шлепок: клякса, брызги
              this.decal(it.p.x, it.p.z, rnd(0.08, 0.16) * it.s * (key === 'cloth' ? 0.6 : 1), 0);
              if (key !== 'cloth' && key !== 'eye') for (let k = 0; k < 6; k++) this.mist(it.p.x, 0.02, it.p.z, rnd(-1.2, 1.2), rnd(0.5, 1.6), rnd(-1.2, 1.2), 0.4, 0.005);
              it.drip *= 0.6;
            }
            it.v.y *= -0.22; it.v.x *= 0.6; it.v.z *= 0.6; it.w.multiplyScalar(0.5);
            if (Math.abs(it.v.y) < 0.4) it.v.y = 0;
            // скольжение по полу: кровавый мазок
            const dx = it.p.x - it.lx, dz = it.p.z - it.lz;
            if (dx * dx + dz * dz > 0.01 && key !== 'eye') { this.decal(it.p.x - dx * 0.5, it.p.z - dz * 0.5, 0.07 * it.s, 3, Math.atan2(-dz, dx), 1.4, 0); it.lx = it.p.x; it.lz = it.p.z; }
            if (hs2 < 0.04 && it.v.y === 0) it.rest = true;
          } else if (air) { it.lx = it.p.x; it.lz = it.p.z; }
        }
        _m.compose(it.p, it.q, _s.setScalar(sc));
        M.setMatrixAt(n, _m); M.setColorAt(n, it.c); n++;
      }
      M.count = n; M.visible = n > 0 || warm;
      if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
    }
  }
}
