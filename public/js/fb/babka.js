// Смертельный удар Бабки: «ЗА ПЕНСИЮ!» — всё тростью.
// 0.00 крупно бабка грозит тростью, уход в замедление
// 0.65 удар тростью по колену — рентген: коленная чашечка вылетает, большеберцовая кость ломается, нога выгибается назад
// 1.95 удар сверху по голове (жертва на коленях)
// 2.45 второй удар сверху — рентген черепа, трещины, челюсть отваливается
// 3.45 тычок тростью под рёбра — рентген рёбер
// 4.45 бабка перехватывает трость, цепляет крюком за шею и рывком поднимает жертву
// 5.20 размашистый удар снизу «клюшкой» в подбородок — жертва улетает
// 6.20 возврат: общий план, нормальная скорость
import * as THREE from 'three';
import { P, POSE } from '../poses.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const Z_ = V3(0, 0, -1), _a = V3(0, 0, 0), _b = V3(0, 0, 0), _c = V3(0, 0, 0), _up = V3(0, 1, 0), _q = new THREE.Quaternion();
const lerp = (a, b, t) => a + (b - a) * t;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const eo = (x) => { x = cl(x); return 1 - (1 - x) * (1 - x) * (1 - x); };

// --- общие геометрии и материалы (переиспользуются, не удаляются при очистке) ---
const GEO = { cyl: new THREE.CylinderGeometry(1, 1, 1, 8), sph: new THREE.SphereGeometry(1, 12, 8), box: new THREE.BoxGeometry(1, 1, 1) };
for (const g of Object.values(GEO)) g.userData.keep = true;
const MAT = {
  bone: new THREE.MeshBasicMaterial({ color: '#f4f8ff', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }),
  crack: new THREE.MeshBasicMaterial({ color: '#ff1a1a', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }),
  marrow: new THREE.MeshBasicMaterial({ color: '#c01010', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }),
  hide: new THREE.MeshBasicMaterial({ visible: false }),
};

// плавные часы постановки: монотонные, без рывков при неровном приходе пакетов
function clock(k) {
  const s = k.st;
  if (s.el === undefined) { s.el = window.__FBSTEP ? 0 : k.el; s.tp = k.t; s.dt = 0.016; s.done = new Set(); return s.el; }
  const dt = cl(k.t - s.tp, 0, 0.1); s.tp = k.t; s.dt = dt;
  let e = s.el + dt * 1000; if (!window.__FBSTEP) e += (k.el - e) * 0.15;   // __FBSTEP — отладка: только локальное время
  if (window.__FBSTEP) window.__FBEL = e;
  s.el = Math.max(s.el, Math.min(e, 6600));
  return s.el;
}
const at = (s, el, ms, key, fn) => { if (el >= ms && !s.done.has(key)) { s.done.add(key); fn(); } };
const shot = (s, id, pos, look) => { const cut = s.shot !== id; s.shot = id; return { pos, look, cut }; };
// замедление по расписанию с плавными переходами
const SLOW = [[0, 1], [330, 1], [450, 0.45], [800, 0.6], [880, 0.22], [1700, 0.22], [1950, 0.65], [2450, 0.6], [2580, 0.25], [3300, 0.3], [3450, 0.65], [3640, 0.28], [4350, 0.3], [4500, 0.75], [5420, 0.75], [5480, 0.22], [5750, 0.35], [6050, 1]];
function slowAt(el) {
  for (let i = 0; i < SLOW.length - 1; i++) if (el < SLOW[i + 1][0]) return lerp(SLOW[i][1], SLOW[i + 1][1], sm((el - SLOW[i][0]) / (SLOW[i + 1][0] - SLOW[i][0])));
  return 1;
}
// трость в правой руке: если бабка смотрит влево, руки не отражаем (трость остаётся в правой)
function armsFix(p, dirx) {
  if (dirx > 0) return p;
  const m = (a) => [-a[0], a[1], a[2]];
  const hL = p.hL, peL = p.peL;
  p.hL = m(p.hR); p.hR = m(hL); p.peL = m(p.peR); p.peR = m(peL); p.sy = -p.sy; p.sr = -p.sr;
  return p;
}
// трость: dir — мировое направление от кисти к наконечнику; rev — обратный хват (крюк впереди)
function setCane(k, dir, rev, sharp, hb = 'RightHand') {
  const c = k.A.rig.caneMesh; if (!c) return;
  const s = k.st;
  if (!s.caneDir) s.caneDir = dir.clone().normalize();
  s.caneDir.lerp(dir, sharp ? 1 : 1 - Math.exp(-28 * s.dt)).normalize();
  const d = s.caneDir, hand = k.bone(k.A, hb);
  if (!rev) { c.position.copy(hand).addScaledVector(d, -0.04); c.quaternion.setFromUnitVectors(Z_, d); }
  else { c.position.copy(hand).addScaledVector(d, 0.84); c.quaternion.setFromUnitVectors(Z_, _a.copy(d).negate()); }
  // крюк ручки — вверх (при обратном хвате он загибается за шею сверху)
  const axis = _a.copy(Z_).applyQuaternion(c.quaternion);
  const cur = _b.set(0, 1, 0).applyQuaternion(c.quaternion);
  const want = _c.copy(_up).addScaledVector(axis, -_up.dot(axis));
  if (want.lengthSq() > 1e-4) { want.normalize(); const ang = Math.atan2(axis.dot(cur.clone().cross(want)), cur.dot(want)); c.quaternion.premultiply(_q.setFromAxisAngle(axis, ang)); }
  c.visible = true;
}
const caneTip = (k, len = 0.84) => k.bone(k.A, k.st.hb || 'RightHand').addScaledVector(k.st.caneDir || V3(k.dirx, 0, 0), len);

// --- перелом голени под рентгеном (своя накладка поверх костей рентгена) ---
function legStart(k, s, x0, dur) {
  const xg = k.scene.children.slice().reverse().find(o => o.isGroup && o.renderOrder === 999 && o.children.length >= 22);
  const legIdx = s.leg === 'Left' ? 6 : 8;   // звено «голень» в рентгене — прячем, рисуем своё сломанное
  if (xg) { xg.children[legIdx].material = MAT.hide; s.xg = xg; }
  const g = k.track(new THREE.Group()); g.renderOrder = 1001;
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 1001; m.frustumCulled = false; g.add(m); return m; };
  s.L = { g, x0, dur, up: mk(GEO.cyl, MAT.bone), lo: mk(GEO.cyl, MAT.bone), fib: mk(GEO.cyl, MAT.bone), pat: mk(GEO.sph, MAT.bone), mar: mk(GEO.sph, MAT.marrow),
    cracks: [0, 1, 2, 3, 4].map(() => mk(GEO.box, MAT.crack)), shards: [0, 1, 2, 3].map(() => ({ m: mk(GEO.box, MAT.bone), v: V3(0, 0, 0), p: V3(0, 0, 0) })), br: 0 };
}
function segMesh(m, a, b, r) {
  const len = a.distanceTo(b); if (len < 1e-3) { m.visible = false; return; }
  m.visible = true; m.position.lerpVectors(a, b, 0.5);
  m.quaternion.setFromUnitVectors(_up, _c.copy(b).sub(a).normalize()); m.scale.set(r, len, r);
}
function legUpdate(k, s, el) {
  const L = s.L; if (!L) return;
  const t = el - L.x0;
  if (t > L.dur) { k.untrack(L.g); s.L = null; return; }
  const fade = cl(t / 80) * cl((L.dur - t) / 120);
  for (const m of [MAT.bone, MAT.crack, MAT.marrow]) m.opacity = 0.95 * fade;
  const knee = k.bone(k.V, s.leg + 'Leg'), ank = k.bone(k.V, s.leg + 'Foot');
  const fw = V3(-k.dirx, 0, 0);                         // «вперёд» для жертвы — к бабке
  const brk = cl((t - L.dur * 0.42) / 160);           // момент перелома
  const B = knee.clone().lerp(ank, 0.4);
  const side = V3(0, 0, 1);
  const up0 = B.clone().addScaledVector(fw, -0.035 * brk).addScaledVector(side, 0.02 * brk);
  const lo0 = B.clone().addScaledVector(fw, 0.06 * brk).addScaledVector(side, -0.03 * brk).add(V3(0, -0.02 * brk, 0));
  segMesh(L.up, knee, up0, 0.022);
  segMesh(L.lo, lo0, ank, 0.022);
  segMesh(L.fib, knee.clone().addScaledVector(fw, -0.03).add(V3(0, -0.03, 0)), ank.clone().addScaledVector(fw, -0.02), 0.009);
  L.mar.position.copy(up0); L.mar.scale.setScalar(0.024 * brk + 0.001);
  // коленная чашечка: перед коленом, при переломе выскакивает вбок и вверх
  L.pat.position.copy(knee).addScaledVector(fw, 0.06 + 0.05 * brk).add(V3(0, 0.02 + 0.07 * brk, 0.03 + 0.07 * brk));
  L.pat.scale.set(0.032, 0.036, 0.022); L.pat.rotation.z = brk * 1.4;
  L.cracks.forEach((c, i) => {
    const a = i * 1.3 + 0.4;
    c.position.copy(i < 3 ? B : knee).add(V3(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.03));
    c.rotation.set(0, 0, a); c.scale.set(0.07 * brk, 0.006, 0.006);
  });
  if (brk > 0 && !L.br) {
    L.br = 1;
    for (const sh of L.shards) { sh.p.copy(B); sh.v.set(k.rnd(-0.6, 0.6) + fw.x * 0.6, k.rnd(0.2, 1.2), k.rnd(0.3, 1.0)); }
    // прячем трещины рентгена у черепа (кость перелома у нас — колено)
    if (s.xg) s.xg.children.slice(22).forEach(c => { c.material = MAT.hide; });
  }
  for (const sh of L.shards) {
    sh.m.visible = L.br > 0;
    if (!L.br) continue;
    const dt = s.dt * slowAt(el);
    sh.v.y -= 3 * dt; sh.p.addScaledVector(sh.v, dt);
    sh.m.position.copy(sh.p); sh.m.scale.set(0.016, 0.006, 0.006); sh.m.rotation.x += dt * 9; sh.m.rotation.z += dt * 7;
  }
  if (s.xg && L.br) s.xg.children.slice(22).forEach(c => { c.material = MAT.hide; });
}

// --- позы бабки (для бойца, смотрящего вправо; трость в hR) ---
const B_SHAKE = (tt) => P({ hip: [0, -0.12, -0.04], sp: 0.38, hdp: -0.45, hR: [-0.16, 1.86 + 0.07 * Math.sin(tt * 22), 0.2], peR: [-1, 0, 0], hL: [0.12, 1.02, 0.3], peL: [1, -0.3, 0], hy: -0.2, sy: 0, fL: [0.13, 0.084, 0.16], fR: [-0.13, 0.084, -0.12] });
const B_KW = P({ hip: [0, -0.24, 0], sp: 0.35, hR: [-0.42, 0.95, -0.28], hL: [0.2, 1.0, 0.3], hy: 0.55, sy: 0.4, peR: [-1, 0, 0], hdp: 0.2, fL: [0.18, 0.084, 0.3], fR: [-0.18, 0.084, -0.3] });
const B_KS = P({ hip: [0, -0.32, 0.06], sp: 0.52, hR: [0.02, 0.52, 0.7], hL: [0.25, 0.95, 0.32], hy: -0.45, sy: -0.3, peR: [-1, 0, 0], hdp: 0.25, fR: [-0.18, 0.084, -0.38], fL: [0.2, 0.084, 0.38] });
const B_OW = P({ hR: [-0.12, 2.0, -0.12], hL: [0.15, 1.15, 0.25], sp: -0.25, hy: 0.15, sy: 0.1, peR: [-1, 0.2, 0], hdp: -0.3, hip: [0, -0.06, 0], fL: [0.16, 0.084, 0.3], fR: [-0.16, 0.084, -0.25] });
const B_OS = P({ hR: [-0.05, 1.05, 0.48], hL: [0.18, 0.95, 0.3], sp: 0.55, hy: -0.15, sy: -0.1, hip: [0, -0.2, 0.06], peR: [-1, 0, 0], hdp: 0.3, fL: [0.18, 0.084, 0.36], fR: [-0.16, 0.084, -0.25] });
const B_PW = P({ hR: [-0.18, 0.98, -0.12], hL: [0.12, 1.02, 0.18], sp: 0.2, hy: 0.35, sy: 0.25, hip: [0, -0.2, -0.04], peR: [-1, -0.3, 0], hdp: 0.1, fL: [0.18, 0.084, 0.3], fR: [-0.18, 0.084, -0.32] });
const B_PS = P({ hR: [-0.06, 0.95, 0.56], hL: [0.05, 0.95, 0.4], sp: 0.42, hy: -0.2, sy: -0.15, hip: [0, -0.24, 0.1], peR: [-1, -0.3, 0], peL: [1, -0.3, 0], hdp: 0.2, fL: [0.18, 0.084, 0.42], fR: [-0.18, 0.084, -0.32] });
const B_HOOK = P({ hR: [-0.1, 1.3, 0.42], hL: [0.05, 1.28, 0.36], sp: 0.15, hy: 0, sy: 0, hip: [0, -0.15, 0], peR: [-1, -0.4, 0], peL: [1, -0.4, 0], hdp: -0.1, fL: [0.18, 0.084, 0.3], fR: [-0.18, 0.084, -0.3] });
const B_YANK = P({ hR: [-0.12, 1.25, -0.05], hL: [0.06, 1.22, -0.02], sp: -0.3, hy: 0.25, sy: 0.15, hip: [0, -0.2, -0.12], peR: [-1, -0.4, 0], peL: [1, -0.4, 0], hdp: -0.35, fL: [0.18, 0.084, 0.25], fR: [-0.2, 0.084, -0.42] });
const B_GW = P({ hR: [-0.35, 0.5, -0.38], hL: [-0.2, 0.55, -0.3], sp: 0.5, hy: 0.75, sy: 0.45, hip: [0, -0.3, -0.05], peR: [-1, 0, 0], peL: [1, 0, 0], hdp: 0.25, fL: [0.22, 0.084, 0.32], fR: [-0.22, 0.084, -0.3] });
const B_GS = P({ hR: [-0.02, 1.95, 0.42], hL: [0.05, 1.85, 0.38], sp: -0.32, hy: -0.6, sy: -0.35, hip: [0, -0.05, 0.08], peR: [-1, 0, 0], peL: [1, 0, 0], hdp: -0.35, fR: [-0.14, 0.12, -0.2], fpR: 0.6, fL: [0.2, 0.084, 0.36] });

// --- позы жертвы ---
const V_STAND = (tt) => P({ hip: [0, -0.08, 0], sp: 0.18, hdp: 0.15, hdr: Math.sin(tt * 2.3) * 0.12, hL: [0.22, 1.12, 0.25], hR: [-0.22, 1.1, 0.2], hy: 0, sy: 0, fL: [0.16, 0.084, 0.06], fR: [-0.16, 0.084, -0.02] });
// колено вывернуто назад: правая (ближняя к камере) нога, колено смотрит назад
const V_KNEE = P({ hip: [0, -0.16, -0.04], sp: 0.5, hdp: -0.4, hL: [0.35, 1.25, -0.1], hR: [-0.3, 0.75, 0.35], hy: 0, sy: 0, fL: [0.17, 0.084, -0.05], fR: [-0.14, 0.084, 0.24], pkR: [0, 0.2, -1], peL: [1, 0.3, 0] });
const V_KNEEL = P({ hdp: 0.15 }, POSE.kneel);
const V_HEAD1 = P({ hdp: 0.85, sp: 0.6, hdr: 0.3, hL: [0.3, 0.55, 0.1], hR: [-0.3, 0.6, 0.1] }, POSE.kneel);
const V_SKULL = P({ hdp: 0.5, sp: 0.45, hdr: -0.65, hdy: 0.3, sr: 0.2, hL: [0.35, 0.5, 0.05], hR: [-0.25, 0.45, 0.2] }, POSE.kneel);
const V_RIBS = P({ hip: [0, -0.5, -0.1], sp: 0.95, hdp: -0.35, hL: [0.1, 0.85, 0.28], hR: [-0.08, 0.82, 0.3], peL: [1, -0.6, 0], peR: [-1, -0.6, 0], sr: -0.25 }, POSE.kneel);
const V_HOOKED = P({ hip: [0, -0.18, 0.06], sp: 0.42, hdp: -0.55, hL: [0.1, 1.45, 0.15], hR: [-0.1, 1.45, 0.18], peL: [1, 0.3, 0], peR: [-1, 0.3, 0], hy: 0, sy: 0, fL: [0.15, 0.084, 0.2], fR: [-0.15, 0.084, 0.05], pkR: [0, 0.1, -0.6] });

export default {
  frame(k) {
    const s = k.st, el = clock(k), D = k.dirx, A = k.A, V = k.V;
    const tt = k.t, mid = (A.x + V.x) / 2;
    const sl = slowAt(el); k.slow(el >= 6150 ? 1 : sl);
    let ap, vp, ak = 34, vk = 26, adx = 0, vdx = 0, vdy = 0, vsq = null, cam, rev = false, cdir = null, sharp = false;
    const vHead = () => k.bone(V, 'Head').add(V3(0, 0.06, 0));
    // трость — в руке со стороны камеры (поза зеркалится движком); в самом конце возвращаем в правую
    const late = el >= 6060;
    s.hb = D > 0 || late ? 'RightHand' : 'LeftHand';
    const HAND = () => k.bone(A, s.hb);
    if (!s.leg) { const zl = k.bone(V, 'LeftLeg').z, zr = k.bone(V, 'RightLeg').z; s.leg = zl > zr ? 'Left' : 'Right'; }

    // ---------- 0: вход — бабка грозит тростью ----------
    if (el < 650) {
      ap = B_SHAKE(tt); vp = V_STAND(tt);
      cdir = V3(D * 0.35, 1, 0.1);
      at(s, el, 60, 'say0', () => { k.smallText('ИДИ РАБОТАЙ!', '#ffd28a', 1100); k.play('babka_hit1', 1, 1.1); k.shake(0.12); });
      at(s, el, 340, 'slowin', () => { k.sfx('slowin'); k.desat(5900); k.zoomFx(0.6); k.chroma(0.02); });
      const e = sm(el / 650);
      cam = shot(s, 'intro', V3(A.x + D * lerp(1.0, 0.72, e), lerp(0.95, 1.12, e), lerp(2.0, 1.55, e)), V3(A.x + D * 0.12, 1.38, 0));
    }
    // ---------- 1: удар по колену + рентген колена ----------
    else if (el < 1950) {
      const knee = k.bone(V, s.leg + 'Leg');
      const sw = cl((el - 650) / 200);   // замах 650–850
      ap = el < 850 ? B_KW : B_KS; ak = el < 850 ? 26 : 60; adx = D * 0.12;
      if (el < 850) cdir = V3(-D * 0.75, -0.35, 0.55);
      else { const e = eo((el - 850) / 90); const toK = knee.clone().sub(HAND()).normalize(); cdir = V3(-D * 0.75, -0.35, 0.55).lerp(toK, e).add(V3(D * 0.25 * cl((el - 940) / 600), 0, 0)); sharp = el < 1000; }
      // жертва: до удара шатается, после — нога выгибается назад, падает на колени
      vp = el < 860 ? V_STAND(tt) : el < 1500 ? V_KNEE : V_KNEEL; vk = el < 1500 ? 40 : 22;
      if (el > 1500) vdy = -0.02 * sm((el - 1500) / 300);
      at(s, el, 850, 'kneeHit', () => {
        k.hit(knee, '#ffd080', 0.55); k.crunch(knee, 1); k.hurt(); k.play('babka_hit2', 1, 1);
        k.blood(knee, V3(D, 0.3, 0.4), 30, 2.6, 1.1); k.fx.shock(knee, 1.0, '#ffe0a0', 0.35);
        k.xray(s.leg + 'Leg', 1080, 'КОЛЕНО ВДРЕБЕЗГИ!'); legStart(k, s, el, 1080);
      });
      at(s, el, 850 + 454, 'kneeBreak', () => {
        k.crunch(knee, 3); k.sfx('crack'); k.blood(knee, V3(D, 0.6, 0.6), 45, 3.2, 1.2); k.fx.mist(knee, 4, '#7a0000', 0.5);
        k.redFlash(0.4); k.chroma(0.04); k.shake(0.35); k.hurt();
      });
      at(s, el, 1520, 'kneeFall', () => { k.sfx('thud'); k.fx.dust(V3(V.x, 0.05, 0.1), 8, '#7a6a60', 0.6, 1); });
      // камера: низко у колена, при рентгене — наезд вплотную
      const xk = cl((el - 850) / 450), e = sm(xk);
      const kp = s.kneeP || (s.kneeP = knee.clone());
      if (el > 850) s.kneeP.lerp(knee, 1 - Math.exp(-6 * s.dt));
      cam = shot(s, 'knee', V3(kp.x - D * lerp(0.5, -0.06, e), lerp(0.62, kp.y + 0.12, e), lerp(1.8, 1.2, e)), V3(kp.x - D * lerp(0.22, 0.02, e), lerp(0.6, kp.y, e), 0.05 * e));
      if (el > 1560) cam = shot(s, 'kneeFall', V3(V.x - D * 1.0, 0.8, 1.9), V3(V.x - D * 0.1, 0.6, 0));
    }
    // ---------- 2: удар сверху по голове ----------
    else if (el < 2450) {
      ap = el < 2130 ? B_OW : B_OS; ak = el < 2130 ? 30 : 60; adx = D * 0.18;
      const head = vHead();
      if (el < 2130) cdir = V3(-D * 0.55, 1, 0.05);
      else { const e = eo((el - 2130) / 80); cdir = V3(-D * 0.55, 1, 0.05).lerp(head.clone().sub(HAND()).normalize(), e); sharp = el < 2260; }
      vp = el < 2210 ? V_KNEEL : V_HEAD1; vk = el < 2210 ? 22 : 55;
      at(s, el, 1960, 'say1', () => { k.smallText('ЗА ПЕНСИЮ!', '#ffd28a', 1000); k.play('babka_hit3', 1, 1.1); k.sfx('whooshBig'); });
      at(s, el, 2210, 'head1', () => { k.hit(head, '#ffd080', 0.6); k.hurt(); k.crunch(head, 1); k.blood(head, V3(D, 0.8, 0.3), 35, 3, 1); k.fx.spark(head, '#ffe6a0', 18, 3, 0.4, 2); });
      // план: сверху из-за плеча бабки
      const e = sm((el - 1950) / 500);
      cam = shot(s, 'over', V3(A.x - D * lerp(0.7, 0.55, e), lerp(2.2, 2.05, e), lerp(1.5, 1.35, e)), V3(V.x - D * 0.1, 0.95, 0));
    }
    // ---------- 3: второй удар — рентген черепа ----------
    else if (el < 3450) {
      ap = el < 2560 ? B_OW : B_OS; ak = el < 2560 ? 34 : 60; adx = D * 0.18;
      const head = vHead();
      if (el < 2560) cdir = V3(-D * 0.5, 1, 0.1);
      else { const e = eo((el - 2560) / 90); cdir = V3(-D * 0.5, 1, 0.1).lerp(head.clone().sub(HAND()).normalize(), e); sharp = el < 2700; }
      vp = el < 2640 ? V_HEAD1 : V_SKULL; vk = el < 2640 ? 30 : 50;
      at(s, el, 2600, 'skullX', () => { k.xray('Head', 950, 'ЧЕРЕП ТРЕСНУЛ!'); });
      at(s, el, 2640, 'head2', () => { k.hit(head, '#ffd080', 0.6); k.crunch(head, 2); k.hurt(); k.play('babka_hit1', 0.95, 1); });
      at(s, el, 2600 + 400, 'skullBr', () => { k.crunch(head, 3); k.blood(head, V3(-D * 0.3, 1, 0.4), 50, 3.2, 1.2); k.fx.fountain(head, 6); k.redFlash(0.35); });
      const hp = s.headP || (s.headP = head.clone()); hp.lerp(head, 1 - Math.exp(-8 * s.dt));
      const e = sm((el - 2450) / 600);
      cam = shot(s, 'skull', V3(hp.x - D * lerp(0.85, 0.45, e), hp.y + lerp(0.22, 0.08, e), lerp(1.55, 0.95, e)), hp.clone());
    }
    // ---------- 4: тычок под рёбра — рентген рёбер ----------
    else if (el < 4450) {
      ap = el < 3630 ? B_PW : B_PS; ak = el < 3630 ? 30 : 60;
      adx = -D * 0.32 * sm((el - 3450) / 160);
      const rib = k.bone(V, 'Spine1');
      const toR = rib.clone().sub(HAND()).normalize();
      cdir = toR; sharp = el > 3630 && el < 3750;
      vp = el < 3680 ? V_SKULL : V_RIBS; vk = el < 3680 ? 24 : 50;
      vdx = D * 0.08 * sm((el - 3680) / 200);
      at(s, el, 3460, 'say2', () => { k.smallText('ВОТ ТЕБЕ!', '#ffd28a', 800); k.play('babka_hit2', 1.05, 1); });
      at(s, el, 3640, 'ribsX', () => { k.xray('Spine1', 900, 'РЁБРА!'); });
      at(s, el, 3680, 'poke', () => { const p = caneTip(k); k.hit(p, '#ffd080', 0.5); k.crunch(rib, 1); k.hurt(); k.blood(rib, V3(D, 0.2, 0.5), 25, 2.6, 1); });
      at(s, el, 3640 + 380, 'ribsBr', () => { k.crunch(rib, 3); k.blood(rib, V3(0, 0.3, 1), 40, 2.8, 1.2); k.fx.mist(rib, 3, '#6a0000', 0.45); k.redFlash(0.3); k.shake(0.3); });
      const e = sm((el - 3450) / 700);
      cam = shot(s, 'ribs', V3(lerp(mid + D * 0.1, rib.x - D * 0.22, e), lerp(1.05, rib.y + 0.06, e), lerp(2.1, 1.05, e)), V3(lerp(mid + D * 0.2, rib.x - D * 0.05, e), lerp(0.9, rib.y, e), 0));
    }
    // ---------- 5: крюк за шею и рывок ----------
    else if (el < 5200) {
      rev = true;
      const neck = k.bone(V, 'Neck');
      const behind = neck.clone().add(V3(D * 0.12, 0.04, 0));
      ap = el < 4750 ? B_HOOK : B_YANK; ak = el < 4750 ? 30 : 45;
      adx = -D * 0.32 * (1 - sm((el - 4450) / 300)) + D * 0.05;
      cdir = behind.clone().sub(HAND()).normalize();
      vp = el < 4760 ? V_RIBS : V_HOOKED; vk = el < 4760 ? 26 : 30;
      vdx = D * 0.08 - D * 0.28 * sm((el - 4760) / 300);
      vdy = 0.0;
      at(s, el, 4470, 'flip', () => { k.sfx('whoosh'); });
      at(s, el, 4700, 'hookOn', () => { k.sfx('grab'); k.fx.spark(neck, '#ffd080', 10, 2, 0.3, 2); k.hurt(); });
      at(s, el, 4760, 'yank', () => { k.smallText('А НУ ВСТАТЬ!', '#ffd28a', 900); k.play('babka_hit3', 1.05, 1.1); k.sfx('whooshBig'); k.shake(0.18); k.blood(neck, V3(-D, 0.5, 0.3), 30, 2, 1); });
      // план: низко из-за спины жертвы — лицо бабки
      const e = sm((el - 4450) / 750);
      cam = shot(s, 'hook', V3(V.x + D * lerp(1.15, 0.95, e), lerp(0.75, 0.95, e), lerp(1.8, 1.55, e)), V3(lerp(A.x, mid, 0.3 + e * 0.3), 1.12, 0));
    }
    // ---------- 6: финал — размашистый удар снизу, жертва улетает ----------
    else {
      const T = 5450;
      ap = el < 5400 ? B_GW : late ? B_SHAKE(tt) : B_GS; ak = el < 5400 ? 30 : 58; adx = D * 0.1;
      const chin = k.bone(V, 'Head').add(V3(-D * 0.05, -0.08, 0));
      if (el < 5400) cdir = V3(-D * 0.6, -0.8, 0.25);
      else { const e = eo((el - 5400) / 140); cdir = V3(-D * 0.6, -0.8, 0.25).lerp(V3(D * 0.75, 0.6, 0), Math.min(1, e * 1.1)).lerp(V3(D * 0.1, 1, 0.1), cl((el - 5560) / 300)); sharp = el < 5600; }
      const f = cl((el - T) / 750);
      vp = el < T ? V_HOOKED : el < 6050 ? P({ rp: -0.9 - 3.2 * eo(f), pv: 0.95, sp: -0.4, hdp: -0.6 }, POSE.airhit) : P({ rp: -1.5 }, POSE.down);
      vk = el < T ? 30 : 34;
      if (el >= T) {
        const g = cl((el - T) / 820);
        vdx = D * (-0.2 + 1.05 * eo(g));
        vdy = el < 6050 ? 1.0 * Math.sin(Math.PI * g) : 0;
        vsq = el < T + 120 ? [0.88, 1.15, 0.88] : null;
      } else vdx = -D * 0.2;
      at(s, el, 5205, 'say3', () => { k.smallText('ИДИ РАБОТАЙ!!!', '#ffcf3a', 1300); k.play('babka_hit1', 0.9, 1.2); });
      at(s, el, 5380, 'swish', () => k.sfx('whooshBig'));
      at(s, el, T, 'final', () => {
        k.hit(chin, '#ffd080', 1.2); k.crunch(chin, 3); k.sfx('slam'); k.sfx('boom'); k.hurt();
        k.blood(chin, V3(D, 1.2, 0.3), 110, 4.5, 1.2); k.fx.fountain(chin, 12); k.fx.ring(chin, '#ffd080', 'x', 1.3, 0.35, 0.04);
        k.whiteFlash(0.55); k.shake(0.5); k.chroma(0.05); k.zoomFx(1.2);
      });
      at(s, el, 6040, 'land', () => { k.sfx('thud'); k.sfx('slam'); k.shake(0.3); k.fx.dust(V3(V.x + D * 0.85, 0.05, 0), 18, '#7a6a60', 1, 2.2); });
      const e = sm((el - 5200) / 500);
      if (el < 6150) {
        const vh = k.bone(V, 'Head');
        const lk = s.finLook || (s.finLook = vh.clone()); lk.lerp(vh, 1 - Math.exp(-5 * s.dt));
        cam = shot(s, 'final', V3(mid + D * lerp(0.2, 0.8, e), lerp(1.05, 1.6, e), lerp(3.0, 4.4, e)), V3(lerp(mid, lk.x, 0.7), lerp(1.1, lk.y - 0.2, 0.85), 0));
      } else {
        const e2 = sm((el - 6150) / 350);
        cam = { pos: V3(mid + D * 0.4 * (1 - e2), 1.85, lerp(3.6, 4.4, e2)), look: V3(mid + D * 0.3 * (1 - e2), lerp(1.2, 1.0, e2), 0), cut: false };
      }
    }
    if (cdir) setCane(k, cdir.normalize(), rev, sharp, s.hb);
    legUpdate(k, s, el);
    return { ap: late ? armsFix(P({}, ap), D) : ap, vp, ak, vk, adx, vdx, vdy, vsq, cam, xcam: false };
  }
};
