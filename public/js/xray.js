// Рентген (X-ray) в духе Mortal Kombat: анатомический скелет просвечивает сквозь тело, кость трескается и ломается.
// Все геометрии строятся процедурно ОДИН раз (общие для всех бойцов) в «нормальных» координатах корня модели
// (поза покоя базовой human.glb: +X — левая сторона бойца, +Y — вверх, +Z — вперёд). Привязка к ригу — как жёсткий
// скиннинг: мир = мир_кости(без масштаба кости) * L, где L переводит нормальные координаты в локальные кости рига.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
// детерминированный ГПСЧ — одинаковая форма изломов при каждой сборке
let _seed = 1;
const rand = () => { _seed = (_seed + 0x6D2B79F5) | 0; let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + rand() * (b - a);
const hashN = (p) => { const s = Math.sin(p.x * 311.7 + p.y * 183.3 + p.z * 246.1) * 43758.5453; return s - Math.floor(s); };

// ---------- поза покоя базовой модели (левая сторона; правая — зеркально) ----------
const NOM = { Hips: [0, 1.019, 0.01], Spine: [0, 1.118, 0.013], Spine1: [0, 1.247, 0], Spine2: [0, 1.367, -0.021], Neck: [0, 1.523, -0.033], Head: [0, 1.638, 0.008],
  Shoulder: [0.047, 1.508, -0.038], Arm: [0.166, 1.503, -0.038], ForeArm: [0.31, 1.258, -0.06], Hand: [0.45, 1.069, 0.031],
  UpLeg: [0.095, 1.024, 0.007], Leg: [0.125, 0.567, 0.001], Foot: [0.152, 0.126, -0.042], ToeBase: [0.155, 0.042, 0.081] };
const sideOf = (n) => n.startsWith('Right') ? -1 : 1;
const baseOf = (n) => n.replace(/^(Left|Right)/, '');
const nom = (n) => { const a = NOM[baseOf(n)], s = sideOf(n); return V(a[0] * s, a[1], a[2]); };
const nv = (n) => V(...NOM[n]);   // левая сторона / центр

// куски скелета: кость рига -> её «ребёнок» (направление); 'up' — вверх, 'fore' — продолжение предплечья
const PIECES = [];
for (const [b, c] of [['Hips', 'Spine'], ['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'Neck'], ['Neck', 'Head'], ['Head', 'up']]) PIECES.push({ name: b, base: b, child: c, side: 1 });
for (const S of ['Left', 'Right']) for (const [b, c] of [['Shoulder', 'Arm'], ['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['Hand', 'fore'], ['UpLeg', 'Leg'], ['Leg', 'Foot'], ['Foot', 'ToeBase']])
  PIECES.push({ name: S + b, base: b, child: c === 'up' || c === 'fore' ? c : S + c, side: S === 'Left' ? 1 : -1 });
const PIDX = Object.fromEntries(PIECES.map((p, i) => [p.name, i]));

// ---------- построители геометрии (индексные, position/normal/color) ----------
function mk(pos, col, idx, normals = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  if (normals) g.computeVertexNormals();
  return g;
}
const WHITE = [1, 1, 1], CART = [0.42, 0.5, 0.55], MARROW = [1.0, 0.16, 0.1], DARK = [0.1, 0.12, 0.16];
// эллипсоид; deform(p, d) может сдвигать точку и вернуть цвет
function ellip(c, r, ws = 10, hs = 7, col = WHITE, q = null, deform = null, map = null) {
  const pos = [], cl = [], idx = [], p = V(), d = V();
  for (let i = 0; i <= hs; i++) {
    const ph = map ? map[1](i / hs) : i / hs * PI;
    for (let j = 0; j <= ws; j++) {
      const th = map ? map[0](j / ws) : j / ws * TAU;
      d.set(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
      p.set(d.x * r[0], d.y * r[1], d.z * r[2]);
      if (q) p.applyQuaternion(q);
      p.add(c);
      const cc = deform ? deform(p, d) || col : col;
      pos.push(p.x, p.y, p.z); cl.push(...cc);
    }
  }
  for (let i = 0; i < hs; i++) for (let j = 0; j < ws; j++) { const a = i * (ws + 1) + j, b = a + ws + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return mk(pos, cl, idx);
}
const R3 = (r) => Array.isArray(r) ? r : [r, r, r];
const el = (c, r, ws, hs, col, q) => ellip(V(...c), R3(r), ws, hs, col, q);
// трубка по кривой (Catmull-Rom), сечение — эллипс [по нормали, по бинормали]
function tube(pts, rad, n = 8, m = 6, col = WHITE, cap = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map(a => a.isVector3 ? a : V(...a)));
  const fr = curve.computeFrenetFrames(n, false);
  const pos = [], cl = [], idx = [], P = V();
  for (let i = 0; i <= n; i++) {
    const t = i / n; curve.getPointAt(t, P);
    const N = fr.normals[i], B = fr.binormals[i];
    let r = typeof rad === 'function' ? rad(t) : rad; if (!Array.isArray(r)) r = [r, r];
    const cc = typeof col === 'function' ? col(t) : col;
    for (let j = 0; j < m; j++) {
      const a = j / m * TAU, ca = Math.cos(a) * r[0], sa = Math.sin(a) * r[1];
      pos.push(P.x + N.x * ca + B.x * sa, P.y + N.y * ca + B.y * sa, P.z + N.z * ca + B.z * sa); cl.push(...cc);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); }
  if (cap) for (const i of [0, n]) {
    curve.getPointAt(i / n, P); const c0 = pos.length / 3; pos.push(P.x, P.y, P.z); cl.push(...(typeof col === 'function' ? col(i / n) : col));
    for (let j = 0; j < m; j++) idx.push(c0, i * m + j, i * m + (j + 1) % m);
  }
  return mk(pos, cl, idx);
}
// стержень длинной кости в каноническом кадре (X — медиально, Y — к дистальному концу, Z — вперёд).
// tA/tB — массивы t по углу: так строятся зазубренные изломы (обе половины по одной линии излома).
function shaft(S, tA, tB, n, opt = {}) {
  const m = tA.length, pos = [], cl = [], idx = [], P = V();
  const at = (t, a, out, k = 1) => {
    const r = S.r(t), b = S.bow ? S.bow(t) : [0, 0];
    return out.set(lerp(S.p0[0], S.p1[0], t) + b[0] + r[0] * Math.cos(a) * k, lerp(S.p0[1], S.p1[1], t), lerp(S.p0[2], S.p1[2], t) + b[1] + r[1] * Math.sin(a) * k);
  };
  const sector = opt.sector;   // открытый лоскут (осколок-«бабочка»): углы sector[0]..sector[1]
  const cols = sector ? sector[1] - sector[0] + 1 : m;
  for (let i = 0; i <= n; i++) for (let jj = 0; jj < cols; jj++) {
    const j = sector ? (sector[0] + jj) % m : jj, a = j / m * TAU;
    const t = lerp(tA[j], tB[j], i / n);
    at(t, a, P); pos.push(P.x, P.y, P.z);
    // кровь у излома
    let c = WHITE;
    if (opt.blood != null) { const d = Math.min(Math.abs(t - opt.blood[0]), opt.blood[1] != null ? Math.abs(t - opt.blood[1]) : 9); const k = clamp(1 - d / 0.06, 0, 1); c = [1, 1 - 0.75 * k, 1 - 0.8 * k]; }
    cl.push(...c);
  }
  for (let i = 0; i < n; i++) for (let jj = 0; jj < (sector ? cols - 1 : m); jj++) {
    const a = i * cols + jj, b = i * cols + (sector ? jj + 1 : (jj + 1) % m);
    idx.push(a, a + cols, b, b, a + cols, b + cols);
  }
  const g = mk(pos, cl, idx);
  const parts = [g];
  // торцы излома: веер к оси, костный мозг
  for (const [use, row, tt] of [[opt.capA, 0, tA], [opt.capB, n, tB]]) {
    if (!use || sector) continue;
    const cp = [], cc = [], ci = [];
    let tm = 0; for (const t of tt) tm += t; tm /= m;
    at(tm, 0, P, 0); cp.push(P.x, P.y, P.z); cc.push(...MARROW);
    for (let j = 0; j < m; j++) { at(tt[j], j / m * TAU, P); cp.push(P.x, P.y, P.z); cc.push(1, 0.55, 0.45); }
    for (let j = 0; j < m; j++) ci.push(0, 1 + j, 1 + (j + 1) % m);
    // внутренняя «губка» кости: кольцо поменьше чуть глубже
    const k0 = cp.length / 3;
    for (let j = 0; j < m; j++) { at(lerp(tt[j], tm, 0.5) + (row ? 0.01 : -0.01), j / m * TAU, P, 0.55); cp.push(P.x, P.y, P.z); cc.push(0.9, 0.3, 0.25); }
    for (let j = 0; j < m; j++) ci.push(0, k0 + j, k0 + (j + 1) % m);
    parts.push(mk(cp, cc, ci));
    void row;
  }
  return parts.length > 1 ? merge(parts) : g;
}
const full = (m, v) => new Array(m).fill(v);
// линия излома: зубцы + косой срез (одинакова для обеих половин)
function jag(m, c, amp, slope = 0.5) {
  const ph = rand() * TAU, out = [];
  for (let j = 0; j < m; j++) out.push(c + (j % 2 ? 1 : -1) * amp * rr(0.45, 1) + slope * amp * Math.cos(j / m * TAU + ph) + (j % 4 === 1 ? amp * 0.9 : 0));
  return out;
}
function merge(list) {
  const ok = list.filter(Boolean).map(g => { const h = g.index ? g : g; for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k); return h; });
  return mergeGeometries(ok, false);
}
const xf = (g, M) => { g.applyMatrix4(M); return g; };
const mirrorX = (g) => xf(g.clone(), new THREE.Matrix4().makeScale(-1, 1, 1));
// канонический кадр длинной кости: X — медиально (для левой стороны), Y — от сустава к ребёнку, Z — вперёд
function frame(from, to) {
  const Y = to.clone().sub(from).normalize();
  const Z = V(0, 0, 1).addScaledVector(Y, -Y.z).normalize();
  const X = V().crossVectors(Y, Z);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(from);
}
// стандартная геометрия-примитив → с цветом
function prim(g, col = WHITE) {
  g.deleteAttribute('uv');
  const c = []; for (let i = 0; i < g.attributes.position.count; i++) c.push(...col);
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
// разрезать геометрию по треугольникам: region(centroid) -> номер куска (рваные края из-за сетки + шума)
function split(g, region, count) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index.array;
  const out = []; for (let k = 0; k < count; k++) out.push({ map: new Map(), pos: [], nor: [], col: [], idx: [] });
  const a = V(), b = V(), c = V();
  for (let t = 0; t < I.length; t += 3) {
    a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]); c.fromBufferAttribute(P, I[t + 2]);
    const k = region(a.add(b).add(c).multiplyScalar(1 / 3));
    const o = out[k];
    for (let q = 0; q < 3; q++) {
      const vi = I[t + q]; let ni = o.map.get(vi);
      if (ni == null) { ni = o.pos.length / 3; o.map.set(vi, ni); o.pos.push(P.getX(vi), P.getY(vi), P.getZ(vi)); o.nor.push(N.getX(vi), N.getY(vi), N.getZ(vi)); o.col.push(C.getX(vi), C.getY(vi), C.getZ(vi)); }
      o.idx.push(ni);
    }
  }
  return out.map(o => {
    if (!o.idx.length) return null;
    const gg = mk(o.pos, o.col, o.idx, false); gg.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); return gg;
  });
}

// ---------- анатомия ----------
// позвонок (центр тела позвонка в 0; +Z вперёд): тело, дуга, остистый и поперечные отростки
function vertebra(kind = 't') {
  const parts = [];
  const lum = kind === 'l', cer = kind === 'c';
  parts.push(ellip(V(0, 0, 0), [lum ? 0.02 : 0.016, cer ? 0.006 : 0.0085, lum ? 0.016 : 0.014], 8, 4));
  const tor = prim(new THREE.TorusGeometry(cer ? 0.0095 : 0.0105, 0.0026, 3, 9)); tor.rotateX(PI / 2); tor.scale(1, 1, 0.85); tor.translate(0, 0.001, -0.024);
  parts.push(tor);
  const sp = cer ? [[0, 0.001, -0.032], [0, -0.002, -0.042]] : lum ? [[0, 0, -0.032], [0, -0.004, -0.05], [0, -0.006, -0.058]] : [[0, 0.001, -0.032], [0, -0.012, -0.048], [0, -0.024, -0.06]];
  parts.push(tube(sp, (t) => lerp(0.0042, 0.0022, t), 3, 4, WHITE, true));
  for (const s of [-1, 1]) parts.push(tube([[s * 0.008, 0.002, -0.022], [s * (cer ? 0.022 : lum ? 0.034 : 0.028), 0.003, cer ? -0.022 : -0.03]], (t) => lerp(0.0036, 0.0026, t), 2, 4, WHITE, true));
  return merge(parts);
}
const VT = {};
const vert = (k) => VT[k] || (VT[k] = vertebra(k));
// центры позвонков (норм. координаты): C1..C7, T1..T12, L1..L5
const SPINE = [];
for (let i = 0; i < 7; i++) { const u = i / 6; SPINE.push({ k: 'c', n: 'C' + (i + 1), p: V(0, lerp(1.628, 1.515, u), lerp(-0.016, -0.05, u) + 0.006 * Math.sin(u * PI)), s: lerp(0.82, 0.95, u) }); }
for (let i = 0; i < 12; i++) { const u = i / 11; SPINE.push({ k: 't', n: 'T' + (i + 1), p: V(0, lerp(1.497, 1.19, u), -0.058 - 0.018 * Math.sin(u * PI) + 0.008 * u), s: lerp(0.9, 1.12, u) }); }
for (let i = 0; i < 5; i++) { const u = i / 4; SPINE.push({ k: 'l', n: 'L' + (i + 1), p: V(0, lerp(1.16, 1.045, u), -0.045 + 0.012 * Math.sin(u * PI)), s: lerp(1.1, 1.25, u) }); }
const vByName = Object.fromEntries(SPINE.map(v => [v.n, v]));
function placeVert(v) {
  const g = vert(v.k).clone();
  // лёгкий наклон по изгибу позвоночника
  const i = SPINE.indexOf(v), a = SPINE[Math.max(0, i - 1)].p, b = SPINE[Math.min(SPINE.length - 1, i + 1)].p;
  const dir = a.clone().sub(b).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  return xf(g, new THREE.Matrix4().compose(v.p, q, V(v.s, v.s, v.s)));
}
const verts = (names) => merge(names.map(n => placeVert(vByName[n])));

// ребро i (1..12), левое; возвращает {geo, curve}
const RIB_W = [0.058, 0.086, 0.104, 0.116, 0.124, 0.129, 0.131, 0.13, 0.126, 0.117, 0.1, 0.082];
function ribPts(i) {
  const v = vByName['T' + i].p, y = v.y, z = v.z, W = RIB_W[i - 1];
  const f = i === 1 ? 0.5 : 1;
  const pts = [[0.012, y + 0.002, z - 0.004], [0.04, y + 0.006, z - 0.026], [W * 0.8, y - 0.012 * f, -0.07], [W, y - 0.04 * f, -0.01], [W * 0.86, y - 0.07 * f, 0.055]];
  if (i <= 7) { const yS = 1.468 - (i - 1) * 0.029; pts.push([W * 0.5, yS - 0.004, 0.095 + i * 0.002], [0.022, yS, 0.088 + i * 0.003]); }
  else if (i <= 10) { pts.push([0.07 - (i - 8) * 0.004 + (i - 8) * 0.025, y - 0.1 - (i - 8) * 0.004, 0.085 - (i - 8) * 0.012]); pts.push([0.04 + (i - 8) * 0.03, 1.27 - (i - 8) * 0.03, 0.1 - (i - 8) * 0.02]); }
  else pts.length = i === 11 ? 5 : 4;
  return pts;
}
function rib(i) {
  const pts = ribPts(i), cartFrom = i <= 7 ? 0.72 : i <= 10 ? 0.7 : 2;
  return tube(pts, (t) => [0.0028 * (t < 0.06 ? 1.2 : 1), 0.0062 * (t > cartFrom ? 0.85 : 1) * (i > 10 && t > 0.85 ? 0.6 : 1)], 12, 5, (t) => t > cartFrom ? CART : WHITE, true);
}
const ribCurve = (i) => new THREE.CatmullRomCurve3(ribPts(i).map(a => V(...a)));

// череп: черепная коробка + лицевой отдел одной деформированной сферой (глазницы, нос, скулы), зубы, нижняя челюсть
const SK_C = V(0, 1.742, 0.004), SK_DZ = 0.016, SKC = SK_C.clone().add(V(0, 0, SK_DZ));
function skullShape(p, d) {
  // p уже = центр + d*радиусы; лепим форму
  let x = d.x * 0.071, y = d.y * 0.086, z = d.z * 0.094;
  const front = clamp((d.z - 0.1) / 0.6, 0, 1), low = clamp(-d.y / 0.6, 0, 1);
  // лицо: ниже бровей опускается к верхней челюсти, сужается и выступает вперёд
  y -= 0.044 * front * low * (1 - 0.3 * low);
  x *= 1 - 0.3 * front * low;
  z += 0.034 * front * Math.pow(low, 1.5);
  // затылок свисает ниже, лоб выше и площе
  if (d.z < -0.3) y -= 0.006 * clamp(-d.y, 0, 1);
  if (d.y > 0.2 && d.z > 0.3) z -= 0.008 * d.y;
  // виски
  x *= 1 - 0.06 * clamp((Math.abs(d.x) - 0.7) / 0.3, 0, 1) * clamp(1 - Math.abs(d.y) * 2, 0, 1);
  p.set(SK_C.x + x, SK_C.y + y, SK_C.z + z);
  let col = WHITE;
  // глазницы: глубокие вмятины, тёмные внутри, светлый край (надбровье)
  for (const s of [-1, 1]) {
    const ex = s * 0.032, ey = 1.722, dx = (p.x - ex) / 0.02, dy = (p.y - ey) / 0.018, r = Math.sqrt(dx * dx + dy * dy);
    if (d.z > 0.35 && r < 1.1) { const k = Math.max(0, 1 - r * r); p.z -= 0.024 * k; p.x -= s * 0.004 * k; col = r < 0.95 ? DARK : [1.3, 1.3, 1.3]; }
    else if (d.z > 0.35 && r < 1.45) col = [1.2, 1.2, 1.2];
  }
  // носовое отверстие (грушевидное)
  { const dx = p.x / (0.011 + 0.004 * clamp((1.69 - p.y) / 0.03, 0, 1)), dy = (p.y - 1.684) / 0.019, r = Math.sqrt(dx * dx + dy * dy);
    if (d.z > 0.6 && r < 1.1) { p.z -= 0.018 * Math.max(0, 1 - r * r); col = r < 1 ? DARK : col; } }
  // скулы: выступ
  for (const s of [-1, 1]) { const dx = (p.x - s * 0.05) / 0.018, dy = (p.y - 1.695) / 0.014; const r = dx * dx + dy * dy; if (d.z > 0.2 && r < 1) { p.x += s * 0.006 * (1 - r); p.z += 0.004 * (1 - r); } }
  return col;
}
function skullParts() {
  // сетка гуще спереди и на уровне глаз — ровнее глазницы
  const cran = ellip(V(), [1, 1, 1], 40, 32, WHITE, null, skullShape, [(u) => { const s = 2 * u - 1; return PI * Math.sign(s) * Math.pow(Math.abs(s), 1.7); }, (v) => PI * (v + 0.1 * Math.sin(TAU * (v - 0.07)))]);
  {   // дыры глазниц и носа: убираем треугольники с «тёмными» вершинами
    const C = cran.attributes.color, I = cran.index.array, keep = [];
    for (let t = 0; t < I.length; t += 3) if ((C.getX(I[t]) < 0.2) + (C.getX(I[t + 1]) < 0.2) + (C.getX(I[t + 2]) < 0.2) < 2) keep.push(I[t], I[t + 1], I[t + 2]);
    cran.setIndex(keep);
  }
  const upper = [], lower = [];
  for (let i = 0; i < 16; i++) {   // зубы: дуга от резцов к молярам
    const s = i < 8 ? 1 : -1, k = (i % 8) / 7, a = k * 1.25;
    const x = s * (0.004 + Math.sin(a) * 0.03), z = 0.088 - (1 - Math.cos(a)) * 0.05;
    const w = k < 0.3 ? [0.0035, 0.0055, 0.0022] : k < 0.5 ? [0.0035, 0.006, 0.003] : [0.0048, 0.0045, 0.0048];
    upper.push(el([x, 1.643, z + 0.004], w, 4, 3));
    lower.push(el([x * 0.96, 1.629, z + 0.0005], [w[0], w[1] * 0.9, w[2]], 4, 3));
  }
  const zyg = []; for (const s of [-1, 1]) zyg.push(tube([[s * 0.05, 1.694, 0.06], [s * 0.061, 1.69, 0.035], [s * 0.062, 1.686, 0.005], [s * 0.058, 1.684, -0.012]], (t) => [0.003, 0.0045 + 0.002 * Math.sin(PI * t)], 8, 5, WHITE, false));
  // нижняя челюсть: от суставного отростка вниз по ветви, по телу к подбородку и обратно
  const mpts = [];
  for (const s of [1, -1]) {
    const side = [[0.053, 1.684, -0.008], [0.052, 1.652, -0.004], [0.048, 1.616, 0.005], [0.041, 1.6, 0.045], [0.025, 1.592, 0.08]].map(a => [a[0] * s, a[1], a[2]]);
    if (s === 1) mpts.push(...side); else mpts.push([0, 1.588, 0.094], ...side.reverse());
  }
  const mand = tube(mpts, (t) => { const ch = 1 - Math.abs(t - 0.5) * 2; return [0.0042 + 0.0015 * ch, 0.0075 + 0.003 * ch]; }, 30, 6, WHITE, true);
  const coron = []; for (const s of [-1, 1]) coron.push(tube([[s * 0.05, 1.635, 0.0], [s * 0.049, 1.664, 0.016]], (t) => lerp(0.006, 0.002, t), 3, 4, WHITE, true));
  const R = { cran, upper: merge(upper), lower: merge(lower), zyg: merge(zyg), mand: merge([mand, ...coron]) };
  for (const k in R) R[k].translate(0, 0, SK_DZ);   // череп чуть вперёд — по лицу модели
  return R;
}

// таз (левая половина + крестец)
function pelvisHalf() {
  const parts = [];
  const tor = prim(new THREE.TorusGeometry(0.024, 0.0058, 3, 10)); tor.rotateY(PI / 2); tor.translate(0.104, 1.024, 0.007); parts.push(tor);
  // крыло подвздошной кости: изогнутая пластина от гребня к вертлужной впадине
  const bez = (a, b, c, t) => a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t);
  const C0 = V(0.122, 1.108, 0.058), C1 = V(0.17, 1.15, -0.01), C2 = V(0.05, 1.122, -0.072);
  const B0 = V(0.1, 1.045, 0.028), B1 = V(0.11, 1.04, -0.01), B2 = V(0.055, 1.045, -0.055);
  const pos = [], cl = [], idx = [], NU = 12, NV = 6;
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const u = i / NU, v = j / NV, c = bez(C0, C1, C2, u), b = bez(B0, B1, B2, u);
    const p = c.lerp(b, v); p.x += 0.012 * Math.sin(PI * v) * Math.sin(PI * u);
    pos.push(p.x, p.y, p.z); cl.push(...(v < 0.15 ? [1.15, 1.15, 1.15] : [0.8, 0.85, 0.9]));
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  parts.push(mk(pos, cl, idx));
  const crest = []; for (let i = 0; i <= 8; i++) crest.push(bez(C0, C1, C2, i / 8));
  parts.push(tube(crest, 0.0055, 14, 5, WHITE, true));
  parts.push(tube([[0.096, 1.002, 0.03], [0.055, 0.986, 0.058], [0.014, 0.976, 0.068]], 0.0075, 6, 5, WHITE, true));   // лобковая ветвь
  parts.push(tube([[0.1, 0.998, -0.014], [0.088, 0.952, -0.032], [0.062, 0.94, -0.014], [0.034, 0.954, 0.034], [0.014, 0.97, 0.062]], (t) => t < 0.4 ? 0.0095 : 0.0065, 10, 5, WHITE, true));   // седалищная
  return merge(parts);
}
function pelvis() {
  const h = pelvisHalf();
  const sac = tube([[0, 1.118, -0.066], [0, 1.065, -0.083], [0, 1.005, -0.078], [0, 0.968, -0.054]], (t) => [0.011 * (1 - 0.5 * t), 0.05 * Math.pow(1 - t, 0.8) + 0.006], 10, 8, WHITE, true);
  const sym = el([0, 0.973, 0.068], [0.011, 0.016, 0.008], 6, 5);
  return merge([h, mirrorX(h), sac, sym]);
}

// длинные кости: описание в каноническом кадре
function boneDefs() {
  const L = (a, b) => nv(a).distanceTo(nv(b));
  const Lf = L('UpLeg', 'Leg'), Lt = L('Leg', 'Foot'), Lh = L('Arm', 'ForeArm'), Lr = L('ForeArm', 'Hand');
  return {
    femur: { from: 'UpLeg', to: 'Leg', main: 0, cut: 0.46,
      shafts: [{ p0: [-0.046, 0.058, -0.004], p1: [-0.002, Lf - 0.045, -0.006], r: (t) => [0.0135 + 0.012 * Math.pow(1 - t, 6) + 0.021 * Math.pow(t, 6), 0.0145 + 0.004 * Math.pow(1 - t, 6) + 0.011 * Math.pow(t, 6)], bow: (t) => [0, 0.01 * Math.sin(PI * t)] }],
      prox: () => [el([0.004, 0, 0], 0.024, 10, 8), tube([[0, 0, 0], [-0.024, 0.026, -0.003], [-0.046, 0.058, -0.004]], 0.0135, 4, 8), el([-0.058, 0.04, -0.008], [0.016, 0.026, 0.018], 7, 6), el([-0.024, 0.086, -0.016], 0.009, 6, 5)],
      dist: () => [el([0.021, Lf - 0.022, -0.008], [0.02, 0.026, 0.028], 8, 6), el([-0.022, Lf - 0.024, -0.008], [0.019, 0.025, 0.027], 8, 6), el([0, Lf - 0.034, 0.012], [0.022, 0.018, 0.012], 7, 5)] },
    tibia: { from: 'Leg', to: 'Foot', main: 0, cut: 0.3,
      shafts: [{ p0: [0, 0.035, 0], p1: [0.004, Lt - 0.028, 0.004], r: (t) => [0.0115 + 0.019 * Math.pow(1 - t, 5) + 0.009 * Math.pow(t, 5), 0.0125 + 0.015 * Math.pow(1 - t, 5) + 0.007 * Math.pow(t, 5)] },
        { p0: [-0.038, 0.036, -0.014], p1: [-0.03, Lt + 0.002, -0.01], r: () => [0.0062, 0.0062], cut: 0.4 }],
      prox: () => [el([0, 0.022, -0.004], [0.041, 0.019, 0.031], 12, 5), el([0, 0.066, 0.02], [0.01, 0.017, 0.008], 6, 4), el([-0.038, 0.034, -0.014], 0.0105, 6, 5)],
      dist: () => [el([0.004, Lt - 0.02, 0.004], [0.02, 0.014, 0.018], 8, 5), el([0.019, Lt - 0.006, 0.004], [0.009, 0.018, 0.011], 6, 5), el([-0.03, Lt + 0.002, -0.01], [0.009, 0.02, 0.01], 6, 5)],
      extra: () => [el([0, -0.032, 0.048], [0.022, 0.026, 0.011], 8, 6)] },   // надколенник
    humerus: { from: 'Arm', to: 'ForeArm', main: 0, cut: 0.5,
      shafts: [{ p0: [-0.003, 0.028, 0], p1: [0, Lh - 0.028, -0.004], r: (t) => [0.0105 + 0.009 * Math.pow(1 - t, 5) + 0.017 * Math.pow(t, 6), 0.0105 + 0.007 * Math.pow(1 - t, 5) + 0.002 * Math.pow(t, 6)] }],
      prox: () => [el([0.006, 0.006, -0.006], 0.023, 10, 8), el([-0.014, 0.012, 0.01], 0.013, 6, 5)],
      dist: () => [el([0.026, Lh - 0.012, -0.006], 0.009, 6, 5), el([-0.022, Lh - 0.012, -0.004], 0.008, 6, 5), el([0, Lh - 0.004, 0.002], [0.022, 0.011, 0.012], 8, 5)] },
    forearm: { from: 'ForeArm', to: 'Hand', main: 1, cut: 0.52,
      shafts: [{ p0: [0.01, 0.004, -0.01], p1: [0.012, Lr - 0.01, -0.004], r: (t) => [0.0055 + 0.0075 * Math.pow(1 - t, 2), 0.0055 + 0.0075 * Math.pow(1 - t, 2)], cut: 0.48 },
        { p0: [-0.014, 0.01, 0.002], p1: [-0.008, Lr - 0.014, 0.006], r: (t) => [0.006 + 0.012 * Math.pow(t, 4), 0.006 + 0.005 * Math.pow(t, 4)] }],
      prox: () => [el([0.01, -0.012, -0.014], [0.011, 0.017, 0.011], 7, 5), el([-0.014, 0.008, 0.002], [0.011, 0.006, 0.011], 8, 4)],
      dist: () => [el([0.012, Lr - 0.008, -0.004], 0.0075, 6, 4), el([-0.011, Lr - 0.006, 0.006], [0.016, 0.008, 0.011], 7, 4)] },
  };
}
// длинная кость: целая и/или куски перелома (в нормальных координатах, левая сторона)
function longBone(def, broken = false) {
  _seed = 7 + def.cut * 1000 | 0;
  const M = frame(nv(def.from), nv(def.to)), m = 14;
  const prox = def.prox().map(g => g), dist = def.dist().map(g => g), wing = [];
  def.shafts.forEach((S, si) => {
    if (!broken) { prox.push(shaft(S, full(m, 0), full(m, 1), 14)); return; }
    const c = S.cut != null ? S.cut : def.cut, main = si === def.main;
    const cut = jag(m, c, main ? 0.035 : 0.025);
    if (main) {   // треугольный осколок-«бабочка» в секторе
      const j0 = 2, w = 5, a = [], b = [];
      for (let j = 0; j < m; j++) { const k = j >= j0 && j <= j0 + w ? Math.sin((j - j0) / w * PI) : 0; a.push(cut[j] - 0.07 * k); b.push(cut[j] + 0.045 * k); }
      prox.push(shaft(S, full(m, 0), a, 16, { capB: true, blood: [c] }));
      dist.push(shaft(S, b, full(m, 1), 16, { capA: true, blood: [c] }));
      wing.push(shaft(S, a, b, 3, { sector: [j0, j0 + w], blood: [c] }));
      wing.push(shaft({ ...S, r: (t) => S.r(t).map(v => v * 0.62) }, a, b, 3, { sector: [j0, j0 + w], blood: [c] }));
    } else {
      prox.push(shaft(S, full(m, 0), cut, 8, { capB: true, blood: [c] }));
      dist.push(shaft(S, cut, full(m, 1), 8, { capA: true, blood: [c] }));
    }
  });
  const extra = def.extra ? def.extra() : [];
  if (!broken) return xf(merge([...prox, ...dist, ...extra]), M);
  // точка излома (на оси главного стержня)
  const S = def.shafts[def.main], c = def.cut;
  const piv = V(lerp(S.p0[0], S.p1[0], c), lerp(S.p0[1], S.p1[1], c), lerp(S.p0[2], S.p1[2], c));
  return { M, prox: xf(merge(prox), M), dist: xf(merge(dist), M), wing: xf(merge(wing), M), extra: extra.length ? xf(merge(extra), M) : null, piv: piv.applyMatrix4(M) };
}

// кисть (упрощённо: запястье, пястные, согнутые пальцы) в каноническом кадре предплечья
function hand() {
  const parts = [el([0, 0.022, 0], [0.022, 0.017, 0.011], 8, 5)];
  const X = [-0.021, -0.007, 0.007, 0.02];
  X.forEach((x, i) => {
    const l = [0.064, 0.07, 0.066, 0.058][i];
    parts.push(tube([[x * 0.55, 0.032, 0], [x, 0.032 + l, 0.002]], (t) => 0.0042 + 0.001 * Math.sin(t * PI), 3, 4, WHITE, true));
    const b = 0.032 + l;
    parts.push(tube([[x, b + 0.004, 0.002], [x, b + 0.03, 0.01], [x, b + 0.044, 0.03], [x, b + 0.04, 0.048]], 0.0034, 5, 4, WHITE, true));
  });
  parts.push(tube([[-0.016, 0.03, 0.006], [-0.03, 0.05, 0.018], [-0.036, 0.075, 0.03], [-0.03, 0.095, 0.04]], 0.0042, 6, 4, WHITE, true));   // большой палец
  return parts;
}
// стопа в нормальных координатах (левая)
function foot() {
  const A = nv('Foot'), parts = [];
  const at = (x, y, z) => [A.x + x, A.y + y, A.z + z];
  parts.push(el(at(0, -0.014, 0.004), [0.017, 0.014, 0.022], 8, 5));
  parts.push(el(at(0.004, -0.062, -0.032), [0.018, 0.024, 0.036], 8, 6, WHITE, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0))));
  parts.push(el(at(-0.006, -0.046, 0.036), [0.017, 0.012, 0.014], 7, 4));
  parts.push(el(at(0.014, -0.064, 0.036), [0.012, 0.01, 0.016], 6, 4));
  const T = nv('ToeBase');
  [-0.028, -0.012, 0.002, 0.014, 0.026].forEach((bx, i) => {
    const r = i === 0 ? 0.0075 : 0.005;
    parts.push(tube([at(bx * 0.5, -0.066, 0.055), [T.x + bx, 0.03, T.z + 0.035 - i * 0.006]], r, 4, 4, WHITE, true));
    parts.push(tube([[T.x + bx, 0.028, T.z + 0.04 - i * 0.006], [T.x + bx * 1.05, 0.024, T.z + 0.062 - i * 0.01], [T.x + bx * 1.08, 0.016, T.z + 0.078 - i * 0.012]], r * 0.8, 4, 4, WHITE, true));
  });
  return merge(parts);
}

// ---------- сборка: куски скелета и наборы обломков ----------
let A = null;
export function xrayAssets() {
  if (A) return A;
  const t0 = performance.now();
  const D = boneDefs();
  const sk = skullParts();
  const organ = (c, r, col, q) => ellip(V(...c), r, 8, 6, col, q);
  const lungs = (s) => organ([s * 0.066, 1.4, -0.005], [0.052, 0.098, 0.066], [0.2, 0.3, 0.42]);
  const left = {
    Shoulder: () => merge([
      tube([[0.022, 1.478, 0.074], [0.07, 1.492, 0.072], [0.12, 1.5, 0.036], [0.162, 1.506, -0.012]], 0.0058, 10, 5, WHITE, true),   // ключица
      (() => { const pos = [], cl = [], idx = [], A0 = V(0.07, 1.474, -0.1), B0 = V(0.094, 1.3, -0.098), C0 = V(0.152, 1.462, -0.062), N = 7;   // лопатка
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const s = i / N, t = j / N; const e = B0.clone().lerp(C0, t), p = A0.clone().lerp(e, s); p.z -= 0.014 * Math.sin(PI * s) * Math.sin(PI * t) - 0.004; pos.push(p.x, p.y, p.z); cl.push(0.75, 0.8, 0.85); }
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        return mk(pos, cl, idx); })(),
      tube([[0.074, 1.442, -0.108], [0.13, 1.47, -0.1], [0.166, 1.506, -0.052]], 0.0048, 8, 5, WHITE, true),   // ость лопатки
      tube([[0.07, 1.474, -0.1], [0.094, 1.3, -0.098], [0.152, 1.455, -0.062]], 0.0035, 10, 4, WHITE, false),  // край лопатки
      el([0.153, 1.468, -0.052], [0.008, 0.016, 0.012], 6, 5),
      tube([[0.132, 1.47, -0.064], [0.142, 1.482, -0.024], [0.134, 1.47, 0.0]], 0.0045, 5, 4, WHITE, true)]),
    Arm: () => longBone(D.humerus), ForeArm: () => longBone(D.forearm),
    Hand: () => xf(merge(hand()), frame(nv('Hand'), nv('Hand').clone().add(nv('Hand').sub(nv('ForeArm'))))),
    UpLeg: () => longBone(D.femur), Leg: () => longBone(D.tibia), Foot: () => foot(),
  };
  const sideGeo = {};
  for (const k in left) { const g = left[k](); sideGeo['Left' + k] = g; sideGeo['Right' + k] = mirrorX(g); }
  // туловище: позвонки и рёбра по кускам
  const ribs = (a, b) => { const out = []; for (let i = a; i <= b; i++) { const r = rib(i); out.push(r, mirrorX(r)); } return out; };
  const T = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push('T' + i); return o; };
  const torso = {
    Hips: pelvis(),
    Spine: verts(['L1', 'L2', 'L3', 'L4', 'L5']),
    Spine1: merge([verts(T(7, 12)), ...ribs(7, 12), organ([-0.045, 1.245, 0.03], [0.085, 0.045, 0.065], [0.36, 0.14, 0.12]), organ([0.05, 1.235, 0.045], [0.048, 0.04, 0.038], [0.32, 0.2, 0.16])]),
    Spine2: merge([verts(T(1, 6)), ...ribs(1, 6), el([0, 1.452, 0.083], [0.022, 0.025, 0.006], 7, 5), el([0, 1.35, 0.1], [0.015, 0.072, 0.006], 6, 7, WHITE, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, 0))),
      lungs(1), lungs(-1), organ([0.022, 1.335, 0.05], [0.042, 0.052, 0.038], [0.55, 0.12, 0.16], new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.5)))]),
    Neck: verts(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']),
    Head: merge([sk.cran, sk.upper, sk.zyg, sk.mand, sk.lower]),
  };
  const piece = PIECES.map(p => torso[p.name] || sideGeo[p.name]);
  let tris = 0; for (const g of piece) tris += g.index.count / 3;
  // обломки (перелом) — левая сторона, правая зеркально
  const frac = {};
  const longFrac = (def, base, opt = {}) => {
    const r = longBone(def, true), B = r.M;
    const B3 = new THREE.Matrix3().setFromMatrix4(B), ax = (x, y, z) => V(x, y, z).applyMatrix3(B3);   // канонический вектор -> нормальные координаты
    const F = [
      { geo: r.prox, piv: r.piv, t: ax(0.004, -0.004, -0.006), axis: ax(1, 0, 0.6).normalize(), ang: 0.12 },
      { geo: r.dist, piv: r.piv, t: ax(-0.022, -0.016, 0.026).multiplyScalar(def.from === 'ForeArm' ? 0.7 : 1), axis: ax(1, 0.2, 0.8).normalize(), ang: -0.5 },
      { geo: r.wing, piv: r.piv.clone().add(ax(0, 0, 0.012)), t: ax(-0.03, 0.004, 0.045), axis: ax(0.3, 1, 0.2).normalize(), ang: 1.4, fly: 1 },
    ];
    if (r.extra && opt.patella) {   // надколенник раскалывается пополам и выскакивает
      const P = V(0, -0.032, 0.048).applyMatrix4(B);
      const h = split(r.extra, (c) => (c.clone().sub(P).dot(ax(1, 0.3, 0)) + (hashN(c) - 0.5) * 0.01 > 0 ? 0 : 1), 2);
      F.push({ geo: h[0], piv: P, t: ax(0.02, -0.03, 0.04), axis: ax(0, 0, 1), ang: 0.9, fly: 1 });
      F.push({ geo: h[1], piv: P, t: ax(-0.025, -0.015, 0.035), axis: ax(0, 1, 0), ang: -1.1, fly: 1 });
    } else if (r.extra) F[0].geo = merge([F[0].geo, r.extra]);
    return { piece: base, frags: F, crack: r.piv, cr: 0.048 };
  };
  frac.Leg = longFrac(D.tibia, 'Leg', { patella: true });
  frac.UpLeg = longFrac(D.femur, 'UpLeg');
  frac.Arm = longFrac(D.humerus, 'Arm');
  frac.ForeArm = longFrac(D.forearm, 'ForeArm');
  {   // череп: 3 пластины свода у места удара + нижняя челюсть пополам
    const I = SKC.clone().add(V(0.5, 0.62, 0.6).normalize().multiplyScalar(0.09));
    const seeds = [V(0.03, 0.02, 0.0), V(-0.03, 0.025, 0.012), V(0.0, -0.03, 0.03)].map(s => s.add(I));
    const pl = split(sk.cran, (c) => {
      const n = (hashN(c) - 0.5) * 0.014;
      if (c.distanceTo(I) + n > 0.05) return 0;
      let best = 1, bd = 9; seeds.forEach((s, i) => { const d = c.distanceTo(s) + (hashN(c.clone().multiplyScalar(1.7)) - 0.5) * 0.012; if (d < bd) { bd = d; best = i + 1; } });
      return best;
    }, 4);
    const jaw = split(merge([sk.mand, sk.lower]), (c) => (c.x + (hashN(c) - 0.5) * 0.012 + 0.006 > 0 ? 0 : 1), 2);
    const F = [{ geo: merge([pl[0], sk.upper, sk.zyg]), piv: SKC, t: V(), axis: V(1, 0, 0), ang: 0 }];
    for (let i = 1; i <= 3; i++) if (pl[i]) {
      const g = pl[i]; g.computeBoundingSphere(); const c = g.boundingSphere.center.clone();
      const out = c.clone().sub(SKC).normalize();
      F.push({ geo: g, piv: c, t: out.multiplyScalar(0.008 + i * 0.004), axis: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ang: 0.22 + i * 0.08, fly: i === 3 ? 0.5 : 0 });
    }
    const TMJ = (s) => V(s * 0.053, 1.684, -0.008 + SK_DZ);
    F.push({ geo: jaw[0], piv: TMJ(1), t: V(0.01, -0.016, 0.006), axis: V(1, 0.25, 0).normalize(), ang: 0.55 });
    F.push({ geo: jaw[1], piv: TMJ(-1), t: V(-0.014, -0.024, 0.01), axis: V(1, -0.35, 0.2).normalize(), ang: 0.75 });
    frac.Head = { piece: 'Head', frags: F, crack: I, cr: 0.062 };
  }
  {   // шея: C4 раскалывается, верхние позвонки смещаются (вывих)
    const c4 = placeVert(vByName.C4), P = vByName.C4.p;
    const h = split(c4, (c) => (c.x + (hashN(c) - 0.5) * 0.008 > 0 ? 0 : 1), 2);
    frac.Neck = { piece: 'Neck', crack: P.clone(), cr: 0.035, frags: [
      { geo: verts(['C1', 'C2', 'C3']), piv: P, t: V(0.016, 0.01, 0.018), axis: V(0, 0, 1), ang: 0.32 },
      { geo: h[0], piv: P, t: V(0.024, 0.002, 0.01), axis: V(0, 1, 0.3).normalize(), ang: 0.9, fly: 1 },
      { geo: h[1], piv: P, t: V(-0.02, -0.004, 0.016), axis: V(0.2, 1, 0).normalize(), ang: -0.8, fly: 1 },
      { geo: verts(['C5', 'C6', 'C7']), piv: P, t: V(0, -0.002, 0), axis: V(1, 0, 0), ang: 0.04 }] };
  }
  {   // грудь: рёбра 7–10 ломаются сбоку и вдавливаются внутрь, позвонок T9 раскалывается
    const back = [], F = [];
    for (let i = 7; i <= 12; i++) {
      const g = rib(i);
      if (i > 10) { back.push(g, mirrorX(g)); continue; }
      const cv = ribCurve(i), tb = 0.5 + (i - 7) * 0.03, P = cv.getPointAt(tb), Tg = cv.getTangentAt(tb);
      const h = split(g, (c) => (c.clone().sub(P).dot(Tg) + (hashN(c) - 0.5) * 0.012 > 0 ? 1 : 0), 2);
      for (const s of [1, -1]) {
        const mir = (x) => s > 0 ? x : mirrorX(x);
        back.push(mir(h[0]));
        const piv = V(P.x * s, P.y, P.z), inward = V(-s * 0.02, -0.006 - rr(0, 0.008), -0.008);
        F.push({ geo: mir(h[1]), piv, t: inward, axis: V(rr(-0.3, 0.3), s, rr(-0.3, 0.3)).normalize(), ang: 0.28 + rr(0, 0.2), sideFix: true });
      }
    }
    const t9 = placeVert(vByName.T9), P9 = vByName.T9.p;
    const h9 = split(t9, (c) => (c.y - P9.y + (hashN(c) - 0.5) * 0.006 > 0 ? 0 : 1), 2);
    F.push({ geo: h9[0], piv: P9, t: V(0.006, 0.006, 0.01), axis: V(0, 0, 1), ang: 0.25 });
    F.push({ geo: h9[1], piv: P9, t: V(-0.01, -0.004, 0.012), axis: V(1, 0, 0), ang: -0.3 });
    const organs = [organ([-0.045, 1.245, 0.03], [0.085, 0.045, 0.065], [0.36, 0.14, 0.12]), organ([0.05, 1.235, 0.045], [0.048, 0.04, 0.038], [0.32, 0.2, 0.16])];
    F.unshift({ geo: merge([verts(T(7, 8)), verts(T(10, 12)), ...back, ...organs]), piv: P9, t: V(), axis: V(1, 0, 0), ang: 0 });
    frac.Spine1 = { piece: 'Spine1', frags: F, crack: V(0.118, 1.27, 0.04), cr: 0.11 };
  }
  // осколки (мелкие щепки кости)
  const shard = (() => { const p = [0, 0.5, 0, 0.18, -0.1, 0.12, -0.16, -0.05, 0.1, 0.02, -0.12, -0.17, 0, -0.5, 0.02]; const i = [0, 1, 2, 0, 2, 3, 0, 3, 1, 4, 2, 1, 4, 3, 2, 4, 1, 3]; return mk(p, new Array(15).fill(1), i); })();
  A = { piece, frac, shard, tris, sk, D, ms: performance.now() - t0 };
  return A;
}

// ---------- материалы ----------
const XR_VS = `
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP;
void main() {
  vec4 lp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
  #endif
  vec4 wp = modelMatrix * lp;
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  #ifdef USE_COLOR
  vC = color;
  #else
  vC = vec3(1.0);
  #endif
  vP = position;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const XR_FS = `
uniform float uOp; uniform vec3 uCrackC; uniform float uCrackR; uniform float uCrackK; uniform float uHot;
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP;
vec3 h3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float vedge(vec3 x) {   // расстояние до границы ячеек Вороного — сеть трещин
  vec3 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k)); vec3 r = g + h3(n + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1);
}
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float f = abs(dot(n, v));
  float rim = pow(1.0 - f, 2.2);
  // кость плотнее в середине (сквозь толщу), края светятся
  float lum = dot(vC, vec3(0.333));
  vec3 dens = vC * vec3(0.75, 0.88, 1.0) * (0.02 + 0.12 * f * f * f);
  vec3 glow = mix(vec3(0.25, 0.55, 1.0), vC, 0.3) * rim * 0.5 * (0.15 + 0.85 * min(lum, 1.0));
  vec3 col = dens + glow;
  if (vC.g < 0.5 && vC.r > 0.6) col = vC * (0.1 + 0.18 * rim) * vec3(1.3, 0.5, 0.45) + vec3(0.1, 0.0, 0.0) * uHot;   // костный мозг / кровь у излома
  if (uCrackK > 0.0) {
    float d = distance(vP, uCrackC);
    if (d < uCrackR) {
      float e = vedge(vP * 150.0);
      float e2 = vedge(vP * 60.0 + 3.1);
      float ln = max(1.0 - smoothstep(0.0, 0.07, e), (1.0 - smoothstep(0.0, 0.05, e2)) * 1.2);
      float fall = 1.0 - smoothstep(uCrackR * 0.55, uCrackR, d);
      col += vec3(1.3, 0.16, 0.06) * ln * fall * uCrackK;
    }
  }
  gl_FragColor = vec4(col * uOp, 1.0);
}`;
let MAT = null;
export function xrayMats() {
  if (MAT) return MAT;
  const uOp = { value: 1 };
  const mkm = (crack) => new THREE.ShaderMaterial({
    uniforms: { uOp, uCrackC: { value: V() }, uCrackR: { value: 0 }, uCrackK: { value: crack ? 1 : 0 }, uHot: { value: 0 } },
    vertexShader: XR_VS, fragmentShader: XR_FS, vertexColors: true, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const bone = mkm(false), crack = mkm(true);
  crack.uniforms.uHot = bone.uniforms.uHot;
  // тело — тёмно-синяя полупрозрачная плёнка, края светятся
  const body = new THREE.MeshStandardMaterial({ color: '#0a1a3c', emissive: '#040c20', transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.5, metalness: 0 });
  body.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float xr = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        totalEmissiveRadiance += vec3(0.08, 0.3, 0.85) * pow(xr, 2.0) * 0.8;
        diffuseColor.a = mix(diffuseColor.a, 0.7, pow(xr, 3.0)); }`);
  };
  body.customProgramCacheKey = () => 'xrbody';
  MAT = { uOp, bone, crack, body };
  return MAT;
}

// ---------- привязка к ригу ----------
const _p = V(), _q = new THREE.Quaternion(), _s = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _one = V(1, 1, 1);
function bindRig(rig) {
  if (rig._xrBind) return rig._xrBind;
  const rw = rig.rw, out = [];
  const fat = rig.bones.Spine && rig.bones.Spine.userData.rs ? rig.bones.Spine.userData.rs : _one;
  for (const p of PIECES) {
    const n = p.name, b = rig.bones[n];
    if (!b || !rw[n]) { out.push(null); continue; }
    const J0 = nom(n), J = rw[n].p;
    let d0, d, k = 1;
    if (p.child === 'up') { d0 = V(0, 1, 0); d = V(0, 1, 0).applyQuaternion(rw[n].q); d.set(0, 1, 0); }
    else if (p.child === 'fore') { const f = n.replace('Hand', 'ForeArm'); d0 = J0.clone().sub(nom(f)).normalize(); d = J.clone().sub(rw[f].p).normalize(); k = clamp(J.distanceTo(rw[f].p) / J0.distanceTo(nom(f)), 0.8, 1.25); }
    else { d0 = nom(p.child).sub(J0); d = rw[p.child].p.clone().sub(J); k = clamp(d.length() / d0.length(), 0.75, 1.3); d0.normalize(); d.normalize(); }
    const R = new THREE.Quaternion().setFromUnitVectors(d0, d);
    const S = /^Spine/.test(n) ? V(k * fat.x, k, k * fat.z) : V(k, k, k);
    // Fit: нормальные координаты -> координаты корня этого рига (поза покоя)
    const fit = new THREE.Matrix4().makeTranslation(J.x, J.y, J.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(R)).multiply(new THREE.Matrix4().makeScale(S.x, S.y, S.z)).multiply(new THREE.Matrix4().makeTranslation(-J0.x, -J0.y, -J0.z));
    const L = new THREE.Matrix4().compose(J, rw[n].q, _one).invert().multiply(fit);
    out.push({ b, L });
  }
  return (rig._xrBind = out);
}

// мировая матрица куска i (без масштаба самой кости, только масштаб корня)
function pieceWorld(rig, B, out) {
  B.b.matrixWorld.decompose(_p, _q, _s);
  let s = rig.root.scale.x;
  if (B.b === rig.bones.Head) s *= rig.headless ? 0.0001 : (rig.headScale || 1);
  return out.compose(_p, _q, _s.set(s, s, s)).multiply(B.L);
}

// ---------- сцена рентгена для одного бойца ----------
const PART = { Head: 'Head', Neck: 'Neck', Spine: 'Spine1', Spine1: 'Spine1', Spine2: 'Spine1', Hips: 'Spine1', Leg: 'Leg', Foot: 'Leg', UpLeg: 'UpLeg', Arm: 'Arm', Shoulder: 'Arm', ForeArm: 'ForeArm', Hand: 'ForeArm' };
const easeSpring = (t) => t <= 0 ? 0 : 1 - Math.exp(-t * 5.5) * Math.cos(t * 7.5);
const mirAxis = (a) => V(a.x, -a.y, -a.z);
export class XrayView {
  constructor(scene, rig, part) {
    const AS = xrayAssets(), M = xrayMats();
    this.rig = rig; this.scene = scene;
    const side = sideOf(part) < 0 ? 'Right' : 'Left';
    const base = PART[baseOf(part)] || 'Spine1';
    this.side = /Leg|Arm/.test(base) ? side : '';
    this.base = base;
    const F = AS.frac[base];
    this.F = F;
    this.pieceName = this.side + F.piece;
    this.g = new THREE.Group(); this.g.renderOrder = 999; scene.add(this.g);
    this.B = bindRig(rig);
    const addMesh = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 999; m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.layers.set(1);
      this.g.add(m); return m;
    };
    this.meshes = PIECES.map((p, i) => this.B[i] ? addMesh(AS.piece[i], p.name === this.pieceName ? M.crack : M.bone) : null);
    this.pi = PIDX[this.pieceName];
    // обломки: заранее, скрыты до перелома
    const R = this.side === 'Right';
    this.frags = F.frags.map(f => {
      const geo = R ? (f._mg || (f._mg = mirrorX(f.geo))) : f.geo;
      const m = addMesh(geo, M.crack); m.visible = false;
      return { m, piv: R ? V(-f.piv.x, f.piv.y, f.piv.z) : f.piv.clone(), t: R ? V(-f.t.x, f.t.y, f.t.z) : f.t.clone(), axis: R ? mirAxis(f.axis) : f.axis.clone(), ang: f.ang, fly: f.fly || 0, d: Math.random() * 40 };
    });
    this.crackC = R ? V(-F.crack.x, F.crack.y, F.crack.z) : F.crack.clone();
    // щепки (одна инстанс-сетка)
    this.nSh = 18;
    this.sh = new THREE.InstancedMesh(AS.shard, M.bone, this.nSh); this.sh.frustumCulled = false; this.sh.renderOrder = 1000; this.sh.layers.set(1); this.sh.visible = false;
    this.g.add(this.sh);
    this.shv = [];
    this.broke = 0; this.breakT = 0;
    this.W = new THREE.Matrix4();
  }
  // мировая точка перелома
  breakPoint(out = V()) {
    const B = this.B[this.pi]; if (!B) return this.rig.boneWorld('Spine1', out);
    return out.copy(this.crackC).applyMatrix4(pieceWorld(this.rig, B, _m2));
  }
  snap(now) {
    if (this.broke) return;
    this.broke = 1; this.breakT = now;
    if (this.meshes[this.pi]) this.meshes[this.pi].visible = false;
    for (const f of this.frags) f.m.visible = true;
    const p = this.breakPoint(V());
    this.sh.visible = true;
    for (let i = 0; i < this.nSh; i++) {
      const d = V(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize();
      this.shv.push({ p: p.clone().addScaledVector(d, 0.01), v: d.multiplyScalar(0.35 + Math.random() * 0.9), w: V(Math.random(), Math.random(), Math.random()).normalize(), a: Math.random() * 6, s: 0.004 + Math.random() * 0.009 });
    }
  }
  update(el, dur, now, dt) {
    const M = xrayMats(), rig = this.rig;
    M.uOp.value = 0.95 * clamp(el / 80, 0, 1) * clamp((dur - el) / 140, 0, 1);
    const k = el / dur;
    // трещины растут до перелома и после него
    const cu = M.crack.uniforms;
    cu.uCrackC.value.copy(this.crackC);
    cu.uCrackR.value = this.F.cr * (this.broke ? 0.75 + 0.25 * clamp((now - this.breakT) / 300, 0, 1) : clamp((k - 0.1) / 0.32, 0, 1) * 0.75);
    cu.uCrackK.value = this.noCrack ? 0 : 1;
    M.bone.uniforms.uHot.value = this.broke ? clamp(1 - (now - this.breakT) / 600, 0, 1) : 0;
    for (let i = 0; i < PIECES.length; i++) {
      const m = this.meshes[i]; if (!m) continue;
      pieceWorld(rig, this.B[i], m.matrixWorld);
    }
    if (this.broke) {
      const W = this.B[this.pi] ? pieceWorld(rig, this.B[this.pi], this.W) : this.W.identity();
      const tb = (now - this.breakT) / 1000;
      // дрожь в момент излома
      const jit = Math.max(0, 1 - tb * 8) * 0.004;
      for (const f of this.frags) {
        const e = easeSpring(Math.max(0, tb - f.d / 1000) * 2.4);
        const flyK = f.fly ? 1 + tb * 1.6 * f.fly : 1;
        _q.setFromAxisAngle(f.axis, f.ang * e * (f.fly ? 1 + tb * 2 * f.fly : 1));
        _p.copy(f.t).multiplyScalar(e * flyK).add(f.piv);
        if (jit) _p.x += (Math.random() - 0.5) * jit, _p.y += (Math.random() - 0.5) * jit;
        // A = T(piv + t) * R * T(-piv)
        _m.compose(_p, _q, _one).multiply(_m2.makeTranslation(-f.piv.x, -f.piv.y, -f.piv.z));
        f.m.matrixWorld.multiplyMatrices(W, _m);
      }
      const ddt = Math.min(dt, 0.05) * 0.6;
      for (let i = 0; i < this.shv.length; i++) {
        const s = this.shv[i];
        s.v.y -= 2.2 * ddt; s.p.addScaledVector(s.v, ddt); s.a += ddt * 14;
        _q.setFromAxisAngle(s.w, s.a);
        _m.compose(s.p, _q, _s.set(s.s, s.s, s.s));
        this.sh.setMatrixAt(i, _m);
      }
      this.sh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() { this.scene.remove(this.g); this.sh.dispose(); }
}

// ---------- ошмётки для добиваний (непрозрачная кость) ----------
const GIB = {};
export function gibGeo(kind) {
  if (GIB[kind]) return GIB[kind];
  const AS = xrayAssets();
  let g;
  if (kind === 'skull') g = merge([AS.sk.cran, AS.sk.upper, AS.sk.zyg, AS.sk.mand, AS.sk.lower].map(x => x.clone()));
  else if (kind === 'long') g = AS.frac.UpLeg.frags[0].geo.clone();
  else if (kind === 'shin') g = AS.frac.Leg.frags[1].geo.clone();
  else if (kind === 'rib') g = rib(5);
  else g = vert('t').clone().scale(1.2, 1.2, 1.2);
  // хрящ в непрозрачной версии — как кость
  const C = g.attributes.color;
  for (let i = 0; i < C.count; i++) {
    if (Math.abs(C.getX(i) - CART[0]) < 0.01) { C.setXYZ(i, 0.92, 0.9, 0.86); continue; }
    const k = Math.min(1, (C.getX(i) - C.getY(i)) / 0.75 * 1.6);   // кровь на изломе — гуще
    if (k > 0.05) C.setXYZ(i, lerp(1, 0.42, k), lerp(1, 0.02, k), lerp(1, 0.02, k));
  }
  g.computeBoundingSphere(); const c = g.boundingSphere.center; g.translate(-c.x, -c.y, -c.z);
  if (kind === 'skull') g.rotateY(0);
  g.computeBoundingSphere();
  return (GIB[kind] = g);
}
export const XR_PIECES = PIECES;
