// Смертельный удар Говновоза: шланг, вонь и полная бочка.
// 0.00 крупно водитель вскидывает насадку — уход в замедление
// 0.60 струя под напором бьёт в грудь, жертву отбрасывает и роняет на колени
// 1.50 подшаг и апперкот насадкой в челюсть — рентген: челюсть ломается и отвисает
// 2.60 вонь: зелёное облако, мухи, жертву корёжит, она отворачивается
// 3.50 захват за плечи и удар коленом в спину — рентген позвоночника
// 4.70 водитель отходит, заряжает шланг и даёт финальный залп — жертва улетает в брызгах
// 6.20 возврат: общий план, нормальная скорость
import * as THREE from 'three';
import { P, POSE } from '../poses.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = V3(0, 0, 0), _b = V3(0, 0, 0), _up = V3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(1, 1, 1), _e = new THREE.Euler();
const lerp = (a, b, t) => a + (b - a) * t;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const eo = (x) => { x = cl(x); return 1 - (1 - x) * (1 - x) * (1 - x); };
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- общие ресурсы (создаются один раз, переиспользуются) ----------
const GEO = { blob: new THREE.SphereGeometry(1, 7, 5), fly: new THREE.SphereGeometry(1, 5, 3), beam: new THREE.CylinderGeometry(1, 1, 1, 10, 1, true) };
for (const g of Object.values(GEO)) g.userData.keep = true;
const MAT = {
  muck: new THREE.MeshStandardMaterial({ color: '#946224', roughness: 0.22, metalness: 0.05, emissive: '#3d2408' }),
  fly: new THREE.MeshBasicMaterial({ color: '#0a0a08' }),
  beam: new THREE.MeshStandardMaterial({ color: '#946224', roughness: 0.15, transparent: true, opacity: 0.9, emissive: '#3d2408', depthWrite: false }),
};
const NM = 320, NF = 30, NC = 10;
let MUCK = null, FLIES = null, BEAM = null, CLOUD = null;
function res(k) {
  if (!MUCK) {
    CLOUD = [];   // вонючее облако: свои спрайты, чтобы его не вытесняли другие частицы
    for (let i = 0; i < NC; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.fx.smokeTex, color: i % 2 ? '#9ac832' : '#c0d850', transparent: true, opacity: 0, depthWrite: false })); sp.frustumCulled = false; sp.geometry.userData.keep = true; CLOUD.push(sp); }
    MUCK = new THREE.InstancedMesh(GEO.blob, MAT.muck, NM); MUCK.frustumCulled = false; MUCK.instanceMatrix.setUsage(THREE.DynamicDrawUsage); MUCK.castShadow = false;
    FLIES = new THREE.InstancedMesh(GEO.fly, MAT.fly, NF); FLIES.frustumCulled = false; FLIES.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    BEAM = new THREE.Mesh(GEO.beam, MAT.beam); BEAM.frustumCulled = false;
  }
}

// ---------- плавные часы ----------
function clock(k) {
  const s = k.st;
  if (s.el === undefined) { init(s); s.el = window.__FBSTEP ? 0 : k.el; s.tp = k.t; return s.el; }
  const dt = cl(k.t - s.tp, 0, 0.1); s.tp = k.t; s.dt = dt;
  let e = s.el + dt * 1000; if (!window.__FBSTEP) e += (k.el - e) * 0.15;   // __FBSTEP — отладка: только локальное время
  if (window.__FBSTEP) window.__FBEL = e;
  s.el = Math.max(s.el, Math.min(e, 6600));
  return s.el;
}
function init(s) {
  s.el = 0; s.dt = 0.016; s.done = new Set();
  s.mk = []; for (let i = 0; i < NM; i++) s.mk.push({ life: 0, p: V3(0, 0, 0), v: V3(0, 0, 0), r: 0.03, st: 0, bone: null, off: V3(0, 0, 0), rot: 0 });
  s.mi = 0; s.emitAcc = 0;
  s.fl = []; for (let i = 0; i < NF; i++) s.fl.push({ ph: Math.random() * 6.28, r: rnd(0.12, 0.35), sp: rnd(5, 11), y: rnd(-0.15, 0.25), p: V3(0, -9, 0) });
}
const at = (s, el, ms, key, fn) => { if (el >= ms && !s.done.has(key)) { s.done.add(key); fn(); } };
const shot = (s, id, pos, look) => { const cut = s.shot !== id; s.shot = id; return { pos, look, cut }; };
const SLOW = [[0, 1], [330, 1], [450, 0.5], [680, 0.5], [760, 0.35], [1150, 0.45], [1500, 0.7], [1700, 0.7], [1760, 0.22], [2450, 0.3], [2650, 0.6], [3450, 0.65], [3760, 0.65], [3800, 0.22], [4500, 0.3], [4750, 0.8], [5080, 0.8], [5150, 0.3], [5500, 0.4], [5950, 0.8], [6100, 1]];
function slowAt(el) {
  for (let i = 0; i < SLOW.length - 1; i++) if (el < SLOW[i + 1][0]) return lerp(SLOW[i][1], SLOW[i + 1][1], sm((el - SLOW[i][0]) / (SLOW[i + 1][0] - SLOW[i][0])));
  return 1;
}
function armsFix(p, dirx) {   // насадка в правой руке: при взгляде влево руки не отражаем
  if (dirx > 0) return p;
  const m = (a) => [-a[0], a[1], a[2]];
  const hL = p.hL, peL = p.peL;
  p.hL = m(p.hR); p.hR = m(hL); p.peL = m(p.peR); p.peR = m(peL); p.sy = -p.sy; p.sr = -p.sr;
  return p;
}
function nozzleTip(k) {
  const n = k.A.rig.nozzle;
  if (!n) return k.bone(k.A, 'RightHand');
  n.updateMatrixWorld(true);
  return n.localToWorld(V3(0, 0, 0.14));
}

// ---------- говно: частицы ----------
function emit(s, from, dir, n, speed, spread, rad = 1) {
  for (let i = 0; i < n; i++) {
    const m = s.mk[s.mi]; s.mi = (s.mi + 1) % NM;
    m.life = rnd(1.4, 2.4); m.st = 0; m.bone = null; m.rot = rnd(0, 6);
    m.p.copy(from).add(_a.set(rnd(-0.02, 0.02), rnd(-0.02, 0.02), rnd(-0.02, 0.02)));
    m.v.copy(dir).multiplyScalar(speed * rnd(0.8, 1.15)).add(_a.set(rnd(-1, 1) * spread, rnd(-0.6, 1) * spread, rnd(-1, 1) * spread));
    m.r = rnd(0.028, 0.06) * rad;
  }
}
function muckUpdate(k, s, dt) {
  const V = k.V, tgt = [['Spine1', k.bone(V, 'Spine1')], ['Head', k.bone(V, 'Head')], ['Spine2', k.bone(V, 'Spine2')]];
  let splats = 0;
  for (let i = 0; i < NM; i++) {
    const m = s.mk[i];
    if (m.life <= 0) { _m.makeScale(0, 0, 0); MUCK.setMatrixAt(i, _m); continue; }
    m.life -= dt;
    if (m.st === 2) {   // прилипло к жертве
      m.p.copy(k.bone(V, m.bone)).add(m.off);
      m.off.y -= dt * 0.05;
    } else if (m.st === 0) {
      m.v.y -= 9.8 * dt * 0.8;
      m.p.addScaledVector(m.v, dt);
      for (const [bn, bp] of tgt) {
        if (m.p.distanceToSquared(bp) < 0.045 && m.v.lengthSq() > 4) {
          if (Math.random() < 0.3 && splats < 2) {   // прилипает
            m.st = 2; m.bone = bn; m.off.copy(m.p).sub(bp).multiplyScalar(0.8); m.life = Math.max(m.life, 2.5); m.r *= 1.3;
          } else {   // разлетается брызгами
            m.v.set(-m.v.x * rnd(0.1, 0.35) + rnd(-1.5, 1.5), Math.abs(m.v.y) * 0.2 + rnd(0.5, 2.5), rnd(-1.5, 1.8)); m.r *= 0.7; splats++;
          }
          break;
        }
      }
      if (m.p.y < 0.015) { m.p.y = 0.012; m.st = 1; m.life = Math.max(m.life, 1.5); }
    }
    const fl = m.st === 1 ? 0.25 : 1, sx = m.st === 1 ? 1.8 : 1;
    const vs = m.st === 0 ? Math.min(2.2, 1 + m.v.length() * 0.06) : 1;   // вытягиваем по скорости
    _q.setFromUnitVectors(_up, m.st === 0 && m.v.lengthSq() > 0.01 ? _b.copy(m.v).normalize() : _up);
    const fade = Math.min(1, m.life * 3);
    _s.set(m.r * sx * fade, m.r * fl * vs * fade, m.r * sx * fade);
    _m.compose(m.p, _q, _s); MUCK.setMatrixAt(i, _m);
  }
  MUCK.instanceMatrix.needsUpdate = true;
}
function fliesUpdate(k, s, center, on, dt, tt) {
  for (let i = 0; i < NF; i++) {
    const f = s.fl[i];
    if (!on) { _m.makeScale(0, 0, 0); FLIES.setMatrixAt(i, _m); continue; }
    f.ph += dt * f.sp;
    _a.set(center.x + Math.cos(f.ph) * f.r + Math.sin(tt * 13 + i) * 0.03, center.y + f.y + Math.sin(f.ph * 1.7 + i) * 0.08, center.z + Math.sin(f.ph) * f.r * 0.8);
    f.p.lerp(_a, f.p.y < -5 ? 1 : Math.min(1, dt * 12));
    _e.set(0, f.ph, 0); _q.setFromEuler(_e); _s.set(0.018, 0.013, 0.026);
    _m.compose(f.p, _q, _s); FLIES.setMatrixAt(i, _m);
  }
  FLIES.instanceMatrix.needsUpdate = true;
}
function cloudUpdate(k, s, el, tt) {   // облако вони вокруг жертвы: 2.6–3.6 с густое, потом редеет и тянется за ней
  const on = cl((el - 2620) / 250) * (1 - 0.6 * cl((el - 3600) / 900)) * (1 - cl((el - 6000) / 400));
  const c = k.bone(k.V, 'Spine2');
  CLOUD.forEach((sp, i) => {
    const a = i * 2.39 + tt * (0.4 + (i % 3) * 0.15);
    sp.position.set(c.x + Math.cos(a) * (0.22 + 0.06 * (i % 4)), c.y - 0.35 + (i / NC) * 0.9 + 0.05 * Math.sin(tt * 2 + i), c.z + Math.sin(a) * 0.2 + 0.05);
    sp.scale.setScalar((0.55 + 0.2 * (i % 3)) * (0.6 + 0.4 * on) * (1 + 0.08 * Math.sin(tt * 3 + i)));
    sp.material.opacity = 0.38 * on; sp.material.rotation = a * 0.3;
  });
}
function beam(from, to, r, on) {
  BEAM.visible = on; if (!on) return;
  const len = from.distanceTo(to);
  BEAM.position.lerpVectors(from, to, 0.5);
  BEAM.quaternion.setFromUnitVectors(_up, _a.copy(to).sub(from).normalize());
  BEAM.scale.set(r, len, r);
}

// ---------- позы говновоза (смотрит вправо, насадка в hR) ----------
const G_INTRO = (tt) => P({ hip: [0, -0.1, 0], sp: -0.08, hdp: -0.2, hdr: 0.1, hR: [-0.1, 1.5 + 0.02 * Math.sin(tt * 9), 0.32], peR: [-1, -0.2, 0], hL: [0.1, 1.28, 0.34], peL: [1, -0.4, 0], hy: -0.15, sy: 0.05, fL: [0.2, 0.084, 0.18], fR: [-0.2, 0.084, -0.16] });
const G_AIM = P({ hR: [-0.02, 1.22, 0.58], hL: [0.1, 1.12, 0.42], peR: [-1, -0.5, 0], peL: [1, -0.5, 0], hy: 0, sy: 0, sp: 0.1, hp: -0.1, hip: [0, -0.2, -0.05], fL: [0.2, 0.084, 0.34], fR: [-0.2, 0.084, -0.34], hdp: 0.05 });
const G_UPW = P({ hip: [0, -0.3, 0.02], sp: 0.42, hR: [-0.22, 0.78, 0.05], hL: [0.2, 1.2, 0.32], peR: [-1, -0.3, 0], hy: 0.35, sy: 0.3, hdp: 0.15, fL: [0.2, 0.084, 0.35], fR: [-0.2, 0.084, -0.3] });
const G_UPS = P({ hip: [0, -0.04, 0.1], sp: -0.15, hR: [-0.02, 1.55, 0.55], hL: [0.2, 1.15, 0.2], peR: [-1, 0, 0], hy: -0.4, sy: -0.25, hdp: -0.25, fpR: 0.6, fR: [-0.14, 0.14, -0.2], fL: [0.2, 0.084, 0.38] });
const G_STINK = (tt) => P({ hR: [-0.32, 1.05 + 0.1 * Math.sin(tt * 14), 0.02], hL: [0.34, 1.1 + 0.1 * Math.sin(tt * 14 + 2), 0.05], peL: [1, 0, 0], peR: [-1, 0, 0], hy: 0, sy: 0, sp: -0.3, hp: -0.25, hdp: -0.4, hip: [0, -0.05, 0.04], fL: [0.22, 0.084, 0.15], fR: [-0.22, 0.084, -0.15] });
const G_GRAB = P({ hL: [0.13, 1.25, 0.56], hR: [-0.13, 1.25, 0.56], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], sp: 0.25, hy: 0, sy: 0, hip: [0, -0.08, 0.04], fR: [-0.16, 0.13, -0.3], hdp: 0.15 });
const G_KNEE = P({ fR: [-0.04, 0.85, 0.36], pkR: [0, 1, 1], fpR: 0.5, hL: [0.13, 1.18, 0.5], hR: [-0.1, 1.18, 0.5], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], hy: 0.1, sp: 0.38, hp: 0.06, hip: [0, -0.02, 0.08], hdp: 0.3 });
const G_CHARGE = (tt) => P({ hip: [0, -0.32, -0.06], sp: 0.12, hR: [-0.02, 1.08 + 0.025 * Math.sin(tt * 40), 0.5], hL: [0.1, 1.0 + 0.025 * Math.sin(tt * 40 + 1), 0.38], peR: [-1, -0.5, 0], peL: [1, -0.5, 0], hy: 0, sy: 0, hdp: 0.1, fL: [0.26, 0.084, 0.42], fR: [-0.26, 0.084, -0.42] });
const G_FIRE = (tt) => P({ hip: [0, -0.26, -0.2], sp: -0.22, hR: [-0.02, 1.2 + 0.04 * Math.sin(tt * 50), 0.48], hL: [0.1, 1.12 + 0.04 * Math.sin(tt * 50 + 1), 0.36], peR: [-1, -0.5, 0], peL: [1, -0.5, 0], hy: 0, sy: 0, hdp: -0.3, fL: [0.26, 0.084, 0.32], fR: [-0.26, 0.084, -0.5] });

// ---------- позы жертвы ----------
const W_STAND = (tt) => P({ hip: [0, -0.08, 0], sp: 0.15, hdp: 0.1, hdr: Math.sin(tt * 2.1) * 0.1, hL: [0.22, 1.15, 0.25], hR: [-0.22, 1.12, 0.2], hy: 0, sy: 0, fL: [0.16, 0.084, 0.08], fR: [-0.16, 0.084, -0.06] });
const W_JET = (tt) => P({ hip: [0, -0.12, -0.12], sp: -0.35, hdp: -0.5, hdr: Math.sin(tt * 30) * 0.08, hL: [0.12, 1.55, 0.3], hR: [-0.14, 1.52, 0.3], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], hy: 0, sy: 0, fL: [0.17, 0.084, 0.1], fR: [-0.17, 0.084, -0.25] });
const W_KNEEL = P({ hdp: 0.3, sp: 0.45, hL: [0.25, 0.7, 0.2], hR: [-0.25, 0.7, 0.2] }, POSE.kneel);
const W_JAW = P({ hdp: -0.95, sp: -0.45, hip: [0, -0.48, -0.08], hL: [0.4, 1.05, -0.15], hR: [-0.4, 1.0, -0.1], peL: [1, 0.3, 0], peR: [-1, 0.3, 0] }, POSE.kneel);
const W_STINK = (tt, e) => P({ ry: 2.75 * e, hip: [0, -0.12 - 0.04 * Math.sin(tt * 19), 0], sp: 0.55 + 0.18 * Math.sin(tt * 17), sr: 0.15 * Math.sin(tt * 23), hdp: 0.35 + 0.3 * Math.sin(tt * 21), hdr: 0.3 * Math.sin(tt * 13), hL: [0.06, 1.38, 0.18], hR: [-0.06, 1.36, 0.2], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], hy: 0, sy: 0, fL: [0.17, 0.084, 0.06], fR: [-0.17, 0.084, -0.06] });
const W_BENT = P({ ry: 2.75, hip: [0, -0.25, 0], sp: 0.85, hdp: 0.15, hL: [0.22, 0.72, 0.36], hR: [-0.22, 0.72, 0.36], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], hy: 0, sy: 0, fL: [0.18, 0.084, 0.12], fR: [-0.18, 0.084, -0.08] });
const W_ARCH = P({ ry: 2.75, hip: [0, -0.18, 0.14], sp: -0.75, hp: -0.2, hdp: -0.85, hL: [0.5, 1.45, -0.35], hR: [-0.5, 1.4, -0.3], peL: [1, 0.3, 0], peR: [-1, 0.3, 0], hy: 0, sy: 0, fL: [0.18, 0.084, 0.2], fR: [-0.18, 0.084, 0.0] });

export default {
  frame(k) {
    res(k);
    const s = k.st, el = clock(k), D = k.dirx, A = k.A, V = k.V, tt = k.t, mid = (A.x + V.x) / 2;
    if (!s.added) { s.added = true; k.track(MUCK); k.track(FLIES); k.track(BEAM); BEAM.visible = false; for (const c of CLOUD) { c.material.opacity = 0; k.track(c); } }
    const sl = slowAt(el); k.slow(el >= 6150 ? 1 : sl);
    const dt = s.dt * sl;
    let ap, vp, ak = 34, vk = 26, adx = 0, vdx = 0, vdy = 0, vsq = null, cam, spray = 0, sprayTo = null, sprayR = 0.03;
    const vHead = () => k.bone(V, 'Head');
    const tip = nozzleTip(k);

    // ---------- 0: вход ----------
    if (el < 600) {
      ap = G_INTRO(tt); vp = W_STAND(tt); ak = 26;
      at(s, el, 40, 'horn', () => { k.sfx('horn'); k.smallText('ПОЛУЧАЙ!', '#f07a18', 1000); k.shake(0.1); });
      at(s, el, 340, 'slowin', () => { k.sfx('slowin'); k.desat(5900); k.zoomFx(0.6); k.chroma(0.02); k.sfx('fart', 0.7); k.fx.mist(tip, 3, '#6a5020', 0.35); });
      const e = sm(el / 600);
      cam = shot(s, 'intro', V3(A.x + D * lerp(0.5, 0.38, e), lerp(1.2, 1.42, e), lerp(1.9, 1.4, e)), V3(A.x + D * 0.12, lerp(1.4, 1.5, e), 0));
    }
    // ---------- 1: струя сбивает с ног ----------
    else if (el < 1500) {
      ap = G_AIM; ak = 32;
      const tgt = k.bone(V, el < 1200 ? 'Spine2' : 'Head');
      spray = el < 1430 ? 1 : 0; sprayTo = tgt; sprayR = 0.04 + 0.006 * Math.sin(tt * 50);
      const push = sm((el - 680) / 520);
      vdx = D * 0.38 * push;
      vp = el < 680 ? W_STAND(tt) : el < 1180 ? W_JET(tt) : W_KNEEL; vk = el < 1180 ? 34 : 26;
      vsq = el > 680 && el < 1180 ? [1 + 0.03 * Math.sin(tt * 40), 1 - 0.03 * Math.sin(tt * 40), 1] : null;
      at(s, el, 640, 'gush', () => { k.sfx('gush'); k.sfx('fart', 1.4); k.shake(0.2); });
      at(s, el, 700, 'jetHit', () => { k.hit(tgt, '#8a5a20', 0.8); k.hurt(); k.fx.mist(tgt, 5, '#5a3a10', 0.6); k.smallText('НА, ОТВЕДАЙ!', '#c08a40', 900); });
      at(s, el, 1000, 'splat1', () => { k.sfx('splat'); k.hurt(); });
      at(s, el, 1200, 'fallK', () => { k.sfx('thud'); k.fx.dust(V3(V.x + vdx, 0.05, 0), 8, '#6a5a40', 0.6, 1); k.sfx('splat'); });
      if (el < 1060) { const e = sm((el - 600) / 460); cam = shot(s, 'jetA', V3(mid - D * lerp(0.35, 0.2, e), lerp(0.95, 1.05, e), lerp(2.3, 2.0, e)), V3(mid + D * 0.1, 1.2, 0)); }
      else { const e = sm((el - 1060) / 440); cam = shot(s, 'jetB', V3(V.x - D * lerp(0.15, 0.3, e), lerp(1.45, 1.2, e), lerp(1.5, 1.35, e)), V3(V.x + vdx - D * 0.15, lerp(1.25, 0.95, e), 0)); }
    }
    // ---------- 2: апперкот насадкой — рентген челюсти ----------
    else if (el < 2600) {
      const T = 1720;
      ap = el < 1660 ? G_UPW : G_UPS; ak = el < 1660 ? 34 : 60;
      adx = D * 0.46 * sm((el - 1500) / 200);
      vdx = D * 0.38;
      vp = el < T ? W_KNEEL : W_JAW; vk = el < T ? 28 : 55;
      const head = vHead();
      at(s, el, 1505, 'step', () => { k.sfx('whoosh'); });
      at(s, el, 1660, 'jawX', () => { k.xray('Head', 1000, 'ЧЕЛЮСТЬ ВДРЕБЕЗГИ!'); });
      at(s, el, T, 'jawHit', () => {
        const p = head.clone().add(V3(0, -0.07, 0));
        k.hit(p, '#c08a40', 1.0); k.crunch(p, 2); k.hurt(); k.sfx('splat');
        k.fx.spark(p, '#fff6e0', 16, 3.5, 0.6, 6);   // зубы
        emit(s, p, V3(D * 0.4, 1, 0.3).normalize(), 18, 2.5, 1.2, 0.7);
      });
      at(s, el, 1660 + 420, 'jawBr', () => { const p = head.clone().add(V3(0, -0.07, 0)); k.crunch(p, 3); k.blood(p, V3(D * 0.3, 1, 0.4), 90, 3, 1.2); k.fx.spark(p, '#ffffff', 10, 2.5, 0.6, 6); k.redFlash(0.35); });
      const hp = s.headP || (s.headP = head.clone()); hp.lerp(head, 1 - Math.exp(-7 * s.dt));
      const e = sm((el - 1500) / 450);
      cam = shot(s, 'jaw', V3(hp.x - D * lerp(0.5, 0.2, e), hp.y + lerp(0.05, 0.0, e), lerp(1.8, 1.05, e)), V3(hp.x - D * lerp(0.3, 0.05, e), hp.y - 0.04, 0));
    }
    // ---------- 3: вонь ----------
    else if (el < 3500) {
      ap = G_STINK(tt); ak = 26;
      adx = D * lerp(0.46, 0.18, sm((el - 2600) / 400));
      const turn = sm((el - 2900) / 500);
      vdx = D * lerp(0.38, 0.32, turn);
      vp = el < 2700 ? W_JAW : W_STINK(tt, turn); vk = 30;
      vsq = el > 2700 ? [1 + 0.04 * Math.sin(tt * 26), 1 - 0.05 * Math.sin(tt * 26), 1 + 0.03 * Math.sin(tt * 19)] : null;
      const c = k.bone(V, 'Spine2');
      at(s, el, 2640, 'fart', () => { k.sfx('fart', 0.8); k.sfx('fart', 1.3); k.smallText('ФУУУ!', '#9aba3a', 1000); k.shake(0.15); });
      at(s, el, 2900, 'gag', () => { k.hurt(); k.smallText('ВОНЬ!', '#9aba3a', 800); });
      at(s, el, 3200, 'gag2', () => { k.hurt(); k.sfx('burp'); });
      if (!s.stT || el - s.stT > 110) {
        s.stT = el;
        k.fx.mist(c.clone().add(V3(rnd(-0.35, 0.35), rnd(-0.5, 0.5), rnd(-0.2, 0.25))), 3, Math.random() < 0.5 ? '#b0d040' : '#8aa830', 1.0);
        k.fx.mist(k.bone(A, 'Hips').add(V3(-D * 0.15, 0, 0)), 2, '#9ab838', 0.8);
        k.fx.streak(c.clone().add(V3(rnd(-0.25, 0.25), -0.3, 0.1)), '#a8d040', 3, 1.2, 0.6, -2, 0.08);
      }
      const e = sm((el - 2600) / 900);
      const wob = Math.sin(tt * 7) * 0.03;
      cam = shot(s, 'stink', V3(lerp(V.x, mid + D * 0.15, e) + wob, lerp(1.2, 1.35, e), lerp(1.9, 2.5, e)), V3(lerp(V.x, mid + D * 0.2, e), 1.15, 0));
    }
    // ---------- 4: колено в спину — рентген позвоночника ----------
    else if (el < 4700) {
      const T = 3800;
      ap = el < 3700 ? G_GRAB : G_KNEE; ak = el < 3700 ? 30 : 58;
      vdx = D * 0.22;
      adx = D * lerp(0.18, 0.5, sm((el - 3500) / 200));
      vp = el < T ? W_BENT : W_ARCH; vk = el < T ? 30 : 46;
      vdy = el > T ? 0.04 * Math.sin(cl((el - T) / 250) * Math.PI) : 0;
      const sp = k.bone(V, 'Spine1');
      at(s, el, 3520, 'grab', () => { k.sfx('grab'); k.smallText('ИДИ СЮДА!', '#f07a18', 700); });
      at(s, el, 3740, 'spineX', () => { k.xray('Spine1', 1000, 'ПОЗВОНОЧНИК!'); });
      at(s, el, T, 'kneeHit', () => { k.hit(sp, '#c08a40', 1.0); k.crunch(sp, 2); k.hurt(); k.sfx('slam'); });
      at(s, el, 3740 + 420, 'spineBr', () => { k.crunch(sp, 3); k.blood(sp, V3(D * 0.5, 0.8, 0.4), 90, 3, 1.2); k.fx.mist(sp, 3, '#6a0000', 0.5); k.redFlash(0.4); k.shake(0.35); k.chroma(0.045); });
      if (el < 3740) cam = shot(s, 'grabW', V3(mid + D * 0.3, 0.85, 2.4), V3(mid + D * 0.25, 1.05, 0));
      else {
        const spp = s.spP || (s.spP = sp.clone()); spp.lerp(sp, 1 - Math.exp(-7 * s.dt));
        const e = sm((el - 3740) / 450);
        cam = shot(s, 'spine', V3(spp.x + D * lerp(0.5, 0.25, e), spp.y + lerp(0.22, 0.12, e), lerp(1.9, 1.3, e)), spp.clone());
      }
    }
    // ---------- 5: финальный залп ----------
    else {
      const F = 5100;
      ap = el < 4850 ? G_GRAB : el < F ? G_CHARGE(tt) : el < 5800 ? G_FIRE(tt) : P({}, POSE.victory); ak = el < 4850 ? 40 : 30;
      adx = D * lerp(0.5, -0.05, sm((el - 4700) / 300));
      const g = cl((el - F - 40) / 820);
      vdx = D * (lerp(0.22, 0.5, sm((el - 4700) / 300)) + 0.75 * eo(g));
      vdy = el < 5960 ? 1.0 * Math.sin(Math.PI * g) : 0;
      vp = el < 4720 ? W_ARCH : el < F + 40 ? P({ sp: 0.4, hdp: 0.3 }, W_BENT) : el < 5960 ? P({ ry: 2.75, rp: -0.9 - 2.8 * eo(g), pv: 0.95 }, POSE.airhit) : P({ rp: -1.5, ry: 2.75 }, POSE.down);
      vk = el < F ? 26 : 34;
      if (el > F && el < F + 120) vsq = [0.85, 1.12, 0.85];
      if (el > F + 30 && el < 5750) { spray = 2; sprayTo = k.bone(V, 'Spine1'); sprayR = 0.06 + 0.015 * Math.sin(tt * 60); }
      at(s, el, 4720, 'shove', () => { k.sfx('whoosh'); k.hurt(); });
      at(s, el, 4860, 'charge', () => { k.sfx('engine'); k.smallText('ПОЛНАЯ БОЧКА!', '#f07a18', 1100); k.shake(0.12); });
      at(s, el, F, 'fire', () => {
        k.sfx('gush'); k.sfx('boom'); k.sfx('fart', 0.6); k.whiteFlash(0.4); k.shake(0.5); k.chroma(0.05); k.zoomFx(1.2);
        k.fx.shock(tip, 1.6, '#8a5a20', 0.45); k.fx.mist(tip, 5, '#5a3a10', 0.8);
      });
      at(s, el, F + 60, 'impact', () => { const p = k.bone(V, 'Spine1'); k.hit(p, '#8a5a20', 1.5); k.crunch(p, 3); k.hurt(); k.blood(p, V3(D, 0.8, 0.3), 120, 4.2, 1.2); k.fx.ring(p, '#8a5a20', 'x', 2.2, 0.45, 0.07); });
      at(s, el, 5960, 'land', () => { k.sfx('splat'); k.sfx('thud'); k.shake(0.3); const p = V3(V.x + vdx, 0.1, 0); k.fx.dust(p, 14, '#5a4020', 1, 2); emit(s, p.add(V3(0, 0.2, 0)), V3(0, 1, 0), 30, 2.5, 1.6, 0.9); k.smallText('ЗАЛИТ!', '#c08a40', 900); });
      if (el < F) { const e = sm((el - 4700) / 400); cam = shot(s, 'charge', V3(A.x + D * lerp(0.35, 0.25, e), lerp(0.7, 0.62, e), lerp(1.7, 1.45, e)), V3(A.x + D * 0.15, 1.2, 0)); }
      else if (el < 6150) {
        const vh = k.bone(V, 'Spine1');
        const lk = s.finLook || (s.finLook = vh.clone()); lk.lerp(vh, 1 - Math.exp(-5 * s.dt));
        const e = sm((el - F) / 600);
        cam = shot(s, 'blast', V3(mid + D * lerp(0.4, 0.7, e), lerp(1.2, 1.45, e), lerp(2.9, 3.7, e)), V3(lerp(mid, lk.x, 0.6), lerp(1.1, lk.y - 0.15, 0.8), 0));
      } else {
        const e2 = sm((el - 6150) / 350);
        cam = { pos: V3(mid + D * 0.5 * (1 - e2), 1.85, lerp(3.8, 4.4, e2)), look: V3(mid + D * 0.4 * (1 - e2), lerp(1.2, 1.0, e2), 0), cut: false };
      }
    }

    // ---------- струя: луч + частицы ----------
    if (spray && sprayTo) {
      const dir = _b.copy(sprayTo).sub(tip); const dist = dir.length(); dir.normalize();
      const end = tip.clone().addScaledVector(dir, Math.max(0.1, dist - 0.12));
      beam(tip, end, sprayR, true);
      s.emitAcc += dt * (spray === 2 ? 420 : 200);
      const n = Math.floor(s.emitAcc); s.emitAcc -= n;
      const aim = dir.clone().add(V3(0, 0.04, 0)).normalize();
      emit(s, tip, aim, n, spray === 2 ? 12 : 9, spray === 2 ? 0.7 : 0.4, spray === 2 ? 1.2 : 0.9);
      if (Math.random() < dt * 25) k.fx.mist(end, 1, '#5a3a10', spray === 2 ? 0.7 : 0.45);
      if (Math.random() < dt * 6) k.sfx('splat');
    } else beam(tip, tip, 0, false);
    muckUpdate(k, s, dt);
    cloudUpdate(k, s, el, tt);
    fliesUpdate(k, s, k.bone(V, 'Head').add(V3(0, 0.1, 0)), el > 2650, s.dt, tt);
    return { ap: armsFix(P({}, ap), D), vp, ak, vk, adx, vdx, vdy, vsq, cam, xcam: false };
  }
};
