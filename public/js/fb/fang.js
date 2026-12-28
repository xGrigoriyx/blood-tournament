// Клык — смертельный удар «Кровавый пир».
// 0.0 распахивает плащ, шипит (крупно клыки) → 0.45 рассыпается стаей летучих мышей → 0.72 возникает
// вплотную, захват → 0.95 укус в шею (рентген: позвонки трещат, фонтан крови, пьёт) → 2.1 отбрасывает
// → 2.4/2.75 когти крест-накрест → 3.3 вонзает когти в грудь и разрывает рёбра (рентген) → 4.5 вихрь
// плаща и удар двумя руками — жертва улетает → 5.6 мышами на место, вытирает кровь с губ → 6.2 общий план.
const PI = Math.PI, TAU = PI * 2;
let PZ = null, BAT = null, SLASH = null;
function poses(k) {
  if (PZ) return PZ;
  const P = k.P;
  PZ = {
    capeOpen: P({ hL: [0.62, 1.48, 0.08], hR: [-0.62, 1.48, 0.08], peL: [1, 0, 0], peR: [-1, 0, 0], sp: -0.12, hdp: -0.2, hip: [0, -0.08, 0], hy: 0, sy: 0, fL: [0.2, 0.084, 0.1], fR: [-0.2, 0.084, -0.12] }),
    hiss: P({ hL: [0.66, 1.3, 0.25], hR: [-0.66, 1.3, 0.25], peL: [1, 0.2, 0], peR: [-1, 0.2, 0], sp: 0.3, hdp: 0.1, hip: [0, -0.26, 0], hy: 0, sy: 0, fL: [0.24, 0.084, 0.16], fR: [-0.24, 0.084, -0.16] }),
    grab: P({ hL: [0.17, 1.47, 0.36], hR: [-0.14, 1.42, 0.38], sp: 0.18, hy: 0, sy: 0, hip: [0, -0.1, 0.03], peL: [1, -0.5, 0], peR: [-1, -0.5, 0], hdp: 0.05 }),
    bite: P({ hL: [0.18, 1.42, 0.36], hR: [-0.12, 1.3, 0.42], sp: 0.42, hdp: -0.2, hdr: 0.35, hy: 0, sy: 0, hip: [0, -0.16, 0.13], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], fR: [-0.15, 0.084, -0.36] }),
    pull: P({ hL: [0.22, 1.32, 0.34], hR: [-0.3, 1.5, 0.2], sp: -0.22, hdp: -0.38, hy: 0, sy: 0, hip: [0, -0.08, -0.05] }),
    s1Wind: P({ hR: [-0.38, 1.98, -0.06], peR: [-1, 0.3, -0.3], hL: [0.2, 1.3, 0.3], hy: 0.45, sy: 0.2, sp: -0.1, hip: [0, -0.12, -0.02], hdp: -0.1 }),
    s1Hit: P({ hR: [0.28, 0.95, 0.62], peR: [-1, 0, 0.2], hL: [0.24, 1.25, 0.12], hy: -0.5, sy: -0.3, sp: 0.35, hip: [0, -0.2, 0.08], fR: [-0.15, 0.12, -0.35], fpR: 0.5, hdp: 0.2 }),
    s2Wind: P({ hL: [0.38, 1.98, -0.06], peL: [1, 0.3, -0.3], hR: [0.1, 1.0, 0.45], hy: -0.5, sy: -0.25, sp: 0.05, hip: [0, -0.18, 0.04], hdp: -0.05 }),
    s2Hit: P({ hL: [-0.28, 0.95, 0.62], peL: [1, 0, 0.2], hR: [-0.3, 1.2, 0.05], hy: 0.5, sy: 0.3, sp: 0.35, hip: [0, -0.2, 0.08], fL: [0.15, 0.12, 0.35], hdp: 0.2 }),
    plungeWind: P({ hL: [0.3, 1.25, -0.05], hR: [-0.3, 1.25, -0.05], peL: [1, -0.2, -0.4], peR: [-1, -0.2, -0.4], sp: 0.15, hy: 0, sy: 0, hip: [0, -0.24, -0.04], hdp: 0.15 }),
    plunge: P({ hL: [0.06, 1.27, 0.6], hR: [-0.06, 1.25, 0.6], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], sp: 0.32, hy: 0, sy: 0, hip: [0, -0.2, 0.1], fR: [-0.15, 0.1, -0.38], fpR: 0.5, hdp: 0.15 }),
    rip: P({ hL: [0.5, 1.38, 0.5], hR: [-0.5, 1.38, 0.5], peL: [1, 0, 0], peR: [-1, 0, 0], sp: 0.1, hy: 0, sy: 0, hip: [0, -0.18, 0.06], hdp: -0.45 }),
    push: P({ hL: [0.1, 1.38, 0.8], hR: [-0.1, 1.38, 0.8], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], sp: 0.28, hy: 0, sy: 0, hip: [0, -0.14, 0.12], fR: [-0.14, 0.13, -0.42], fpR: 0.7, hdp: 0.1 }),
    stand: P({ hL: [0.18, 1.0, 0.1], hR: [-0.2, 1.05, 0.12], sp: -0.05, hdp: -0.1, hy: -0.2, sy: -0.1, hip: [0, -0.02, 0] }),
    wipe0: P({ hR: [-0.12, 1.6, 0.2], peR: [-1, -0.2, 0.3], hL: [0.18, 1.0, 0.08], sp: -0.05, hdp: 0.05, hdr: 0.15, hy: -0.2, sy: -0.1, hip: [0, -0.02, 0] }),
    wipe1: P({ hR: [0.14, 1.59, 0.17], peR: [-1, -0.2, 0.3], hL: [0.18, 1.0, 0.08], sp: -0.08, hdp: -0.15, hdr: -0.1, hy: -0.25, sy: -0.15, hip: [0, -0.02, 0] }),
    // жертва
    vGrab: P({ hdr: -0.45, hdp: -0.3, sp: -0.15, hL: [0.3, 1.45, 0.25], hR: [-0.28, 1.45, 0.25], hy: 0, sy: 0, hip: [0, -0.05, 0] }),
    vBite: P({ hdr: -0.75, hdp: -0.55, sp: -0.28, sr: -0.15, hL: [0.42, 1.25, 0.12], hR: [-0.3, 1.5, 0.3], hy: 0, sy: 0, hip: [0, -0.08, -0.02], peL: [1, -0.3, 0], peR: [-1, -0.3, 0] }),
    vSlash1: P({ sp: -0.35, sr: 0.35, hdp: -0.5, hdr: 0.5, hdy: 0.5, hL: [0.45, 1.55, -0.1], hR: [-0.35, 1.15, 0.15], hip: [0, -0.1, -0.06], hy: 0.2, sy: 0.3, fL: [0.15, 0.084, 0.1], fR: [-0.15, 0.084, -0.15] }),
    vSlash2: P({ sp: -0.35, sr: -0.35, hdp: -0.5, hdr: -0.5, hdy: -0.5, hL: [0.35, 1.15, 0.15], hR: [-0.45, 1.55, -0.1], hip: [0, -0.1, -0.06], hy: -0.2, sy: -0.3, fL: [0.15, 0.084, 0.1], fR: [-0.15, 0.084, -0.15] }),
    vImpaled: P({ sp: -0.3, hdp: -0.55, hL: [0.38, 1.38, 0.32], hR: [-0.38, 1.38, 0.32], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], hip: [0, -0.06, -0.04], hy: 0, sy: 0, fL: [0.15, 0.14, 0.12], fR: [-0.15, 0.084, -0.1] }),
    vRip: P({ sp: -0.5, hdp: -0.85, hL: [0.55, 1.5, -0.15], hR: [-0.55, 1.5, -0.15], peL: [1, 0.2, 0], peR: [-1, 0.2, 0], hip: [0, -0.04, -0.06], hy: 0, sy: 0, fL: [0.15, 0.2, 0.18], fR: [-0.15, 0.084, -0.1] }),
  };
  return PZ;
}

// стая летучих мышей — один InstancedMesh, геометрия создаётся один раз
const NB = 26;
function bats(k) {
  const THREE = k.THREE;
  if (!BAT) {
    const g = new THREE.BufferGeometry();
    const v = [0, 0.03, 0, 0.02, 0, 0, 0, -0.05, 0, -0.02, 0, 0,   // тело
      0.015, 0.01, 0, 0.2, 0.05, 0, 0.12, -0.03, 0, 0.015, 0.01, 0, 0.12, -0.03, 0, 0.06, -0.04, 0,   // правое крыло
      -0.015, 0.01, 0, -0.2, 0.05, 0, -0.12, -0.03, 0, -0.015, 0.01, 0, -0.12, -0.03, 0, -0.06, -0.04, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    g.userData.keep = true;
    const m = new THREE.MeshBasicMaterial({ color: '#160a12', side: THREE.DoubleSide });
    BAT = { g, m, mat: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() };
  }
  if (!k.st.bats) {
    const mesh = new THREE.InstancedMesh(BAT.g, BAT.m, NB); mesh.frustumCulled = false; mesh.count = 0;
    k.st.bats = mesh; k.track(mesh);
    k.st.bph = Array.from({ length: NB }, (_, i) => ({ a: Math.random() * TAU, r: 0.25 + Math.random() * 0.6, y: Math.random() * 1.2 - 0.5, w: 4 + Math.random() * 5, f: 18 + Math.random() * 10 }));
  }
  return k.st.bats;
}
// стая летит из from в to (0..1 — q), клубится вокруг; spread — радиус клубка
function swarm(k, from, to, q, spread) {
  const mesh = bats(k), B = BAT, el = k.el / 1000;
  mesh.count = NB;
  const e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
  k.st.bph.forEach((b, i) => {
    const a = b.a + el * b.w;
    B.p.copy(from).lerp(to, e);
    B.p.x += Math.cos(a) * b.r * spread; B.p.y += b.y * spread + Math.sin(a * 1.3) * 0.15; B.p.z += Math.sin(a) * b.r * spread * 0.7;
    const fl = Math.abs(Math.sin(el * b.f + i));
    B.e.set(0.3, 0, Math.sin(a) * 0.4); B.q.setFromEuler(B.e);
    B.s.set(0.4 + fl * 0.9, 1, 1).multiplyScalar(1.1);
    B.mat.compose(B.p, B.q, B.s); mesh.setMatrixAt(i, B.mat);
  });
  mesh.instanceMatrix.needsUpdate = true;
}
function hideBats(k) { if (k.st.bats) k.st.bats.count = 0; }
// светящиеся следы когтей (3 полосы), переиспользуются
function slashMarks(k) {
  const THREE = k.THREE;
  if (!SLASH) { const g = new THREE.PlaneGeometry(1, 1); g.userData.keep = true; SLASH = { g }; }
  if (!k.st.sl) {
    k.st.sl = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(SLASH.g, new THREE.MeshBasicMaterial({ color: '#ff1a2a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      m.renderOrder = 998; m.frustumCulled = false; k.track(m); return m;
    });
  }
  return k.st.sl;
}
function drawSlash(k, center, ang, q) {   // q: 0..1 время жизни следа
  const L = slashMarks(k);
  L.forEach((m, i) => {
    const grow = Math.min(1, q * 4), fade = q < 0.25 ? 1 : Math.max(0, 1 - (q - 0.25) / 0.75);
    m.position.copy(center); m.position.z += 0.25;
    const off = (i - 1) * 0.07;
    m.position.x += -Math.sin(ang) * off; m.position.y += Math.cos(ang) * off;
    m.rotation.set(0, 0, ang); m.scale.set(0.7 * grow, 0.018 * (1 - Math.abs(i - 1) * 0.25), 1);
    m.material.opacity = fade * 0.95; m.visible = fade > 0;
  });
}
function hideSlash(k) { if (k.st.sl) k.st.sl.forEach(m => { m.visible = false; }); }

function shot(k, id, pos, look, rate = 7) {
  const s = k.st, dt = s.ct ? Math.min(0.1, Math.max(0, k.t - s.ct)) : 0; s.ct = k.t;
  if (s.shot !== id || !s.cp) { s.shot = id; s.cp = pos.clone(); s.cl = look.clone(); }
  else { const a = 1 - Math.exp(-rate * dt); s.cp.lerp(pos, a); s.cl.lerp(look, a); }
  return { pos: s.cp.clone(), look: s.cl.clone(), cut: true };
}
function every(k, key, ms, fn) { const s = k.st; if (!s[key] || k.el - s[key] >= ms) { s[key] = k.el; fn(); } }

export default {
  frame(k) {
    const { el, dirx, A, V, fx, THREE } = k, s = k.st, Z = poses(k);
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    if (s.d0 === undefined) s.d0 = Math.abs(V.x - A.x);
    const D = s.d0;
    const G = V.rig.look && V.rig.look.fat ? 1.35 : 1;   // толстую жертву снимаем дальше
    const close = dirx * Math.max(0, D - 0.42), mid = dirx * Math.max(0, D - 0.62);
    let ap = Z.capeOpen, ak = 30, adx = 0, ady = 0, vp = k.POSE.dizzy, vk = 22, vdx = 0, vdy = 0, cam;
    const neck = () => k.bone(V, 'Neck'), spine = () => k.bone(V, 'Spine1'), vhead = () => k.bone(V, 'Head');
    const mouth = () => k.head(A).add(v3(dirx * 0.08, -0.06, 0));
    const RED = '#ff1a2a', DARK = '#3a0010';
    const hideA = () => A.rig.setVisible(false);
    const puff = (p) => { fx.mist(p, 8, '#1a0a14', 0.9); fx.mist(p, 4, '#5a0010', 0.7); fx.spark(p, RED, 12, 3, 0.4, 1); k.sfx('teleport'); k.sfx('whooshBig'); };

    // ---------- 0–720: плащ, шипение, рассыпается мышами ----------
    if (el < 720) {
      ap = el < 260 ? Z.capeOpen : Z.hiss; ak = 24;
      vp = k.POSE.dizzy;
      k.at(0, 'start', () => { k.sfx('bite'); k.desat(700); k.zoomFx(0.5); k.redFlash(0.4); });
      k.at(260, 'hiss', () => { k.slow(0.35); k.sfx('slowin'); k.smallText('КРОВАВЫЙ ПИР', '#ff2030', 1000); fx.glowAt(k.head(A), '#ff2010', 0.4); });
      k.at(450, 'batOut', () => puff(k.bone(A, 'Spine2')));
      if (el >= 450) {
        hideA();
        const from = k.bone(A, 'Spine2'), to = v3(V.x - dirx * 0.45, 1.3, 0);
        swarm(k, from, to, k.seg(450, 720), 1.1 - k.seg(450, 720) * 0.5);
        every(k, 'batSq', 120, () => k.sfx('squeak'));
      }
      const h = k.head(A), e = k.ease(k.seg(0, 450));
      if (el < 450) cam = shot(k, 'face', v3(h.x + dirx * (0.45 - e * 0.12), h.y - 0.14 + e * 0.06, 1.15 - e * 0.18), v3(h.x, h.y - 0.02, h.z), 6);
      else cam = shot(k, 'batsFly', v3((A.x + V.x) / 2, 1.0, 2.6), v3((A.x + V.x) / 2 + dirx * k.seg(450, 720) * D * 0.5, 1.3, 0), 6);
    }
    // ---------- 720–2150: захват и укус в шею ----------
    else if (el < 2150) {
      adx = close;
      k.at(720, 'appear', () => { puff(v3(V.x - dirx * 0.4, 1.3, 0)); k.shake(0.15); });
      if (el < 900) { swarm(k, v3(V.x - dirx * 0.4, 1.3, 0), v3(V.x - dirx * 0.4, 2.6, -0.5), k.seg(720, 900), 0.7 + k.seg(720, 900)); }
      else hideBats(k);
      const imp = 950;
      ap = el < imp - 80 ? Z.grab : el < 2000 ? Z.bite : Z.pull; ak = el < imp ? 40 : 30;
      vp = el < imp - 80 ? Z.vGrab : Z.vBite; vk = el < imp ? 34 : 22;
      if (el > 1500 && el < 2000) { vp = k.P({ hL: [0.42 + Math.sin(el * 0.03) * 0.05, 1.15, 0.12] }, Z.vBite); }
      k.at(imp, 'bite', () => {
        const p = neck();
        k.sfx('bite'); k.hurt(); k.hit(p, RED, 1.0); fx.fountain(p, 14); k.blood(p, v3(-dirx * 0.2, 1, 0.3), 60, 3, 1.1);
        k.smallText('КУСЬ!', '#ff2030', 600); k.chroma(0.04);
      });
      k.at(imp + 30, 'xr1', () => { k.xray('Neck', 1150, 'ШЕЯ!'); k.slow(0.2); k.desat(1250); });
      k.at(imp + 30 + 483, 'crunch1', () => { const p = neck(); k.crunch(p, 3); setTimeout(() => k.sfx('crack'), 240); fx.fountain(p, 18); k.redFlash(0.55); k.hurt(); });
      // пьёт кровь: удары сердца и струйки
      if (el > imp && el < 2050) {
        every(k, 'heart', 430, () => { k.sfx('heart'); fx.fountain(neck(), 6); k.redFlash(0.25); });
        every(k, 'drip', 120, () => k.blood(neck(), v3(0, -0.4, 0.2), 6, 1, 0.5));
      }
      k.at(1750, 'drinkUp', () => { k.slow(0.5); k.smallText('ВЫПИТ!', '#ff2030', 600); A.flash = 0.6; });
      k.at(2000, 'pull', () => { k.sfx('gush'); k.blood(neck(), v3(-dirx, 0.5, 0.2), 50, 3.5, 1); });
      const nk = neck(), e = k.seg(imp, 2050);
      if (el < imp + 30) cam = shot(k, 'grab2', v3(V.x - dirx * 0.55, 1.45, 1.75), v3(V.x - dirx * 0.2, 1.45, 0), 7);
      else cam = shot(k, 'neckX', v3(nk.x + dirx * (0.3 - e * 0.06), nk.y + 0.1, (1.0 - e * 0.12) * G), nk, 9);
    }
    // ---------- 2150–3150: когти крест-накрест ----------
    else if (el < 3150) {
      adx = mid + (close - mid) * (1 - k.ease(k.seg(2050, 2300)));
      k.at(2150, 'slashes', () => k.slow(0.55));
      const i1 = 2420, i2 = 2780;
      if (el < i1 - 70) ap = Z.s1Wind;
      else if (el < 2620) ap = Z.s1Hit;
      else if (el < i2 - 70) ap = Z.s2Wind;
      else ap = Z.s2Hit;
      ak = 48;
      vp = el < i1 ? k.POSE.dizzy : el < i2 ? Z.vSlash1 : Z.vSlash2; vk = el < i1 ? 22 : 40;
      k.at(i1 - 90, 'w1', () => k.sfx('whooshBig'));
      k.at(i2 - 90, 'w2', () => k.sfx('whooshBig'));
      k.at(i1, 'slash1', () => { const p = spine(); k.hit(p, RED, 1.0); k.blood(p, v3(-dirx * 0.3, 0.6, 0.8), 70, 3.5, 1.2); k.hurt(); k.sfx('splat'); k.slow(0.3); });
      k.at(i1 + 200, 'sl1n', () => k.slow(0.6));
      k.at(i2, 'slash2', () => { const p = spine(); k.hit(p, RED, 1.2); k.blood(p, v3(-dirx * 0.3, 0.6, 0.8), 80, 3.5, 1.2); k.hurt(); k.sfx('splat'); k.slow(0.3); k.smallText('КРЕСТ-НАКРЕСТ!', '#ff4050', 700); });
      k.at(i2 + 220, 'sl2n', () => k.slow(0.6));
      const c = spine().add(v3(0, 0.1, 0));
      if (el >= i1 && el < i2) drawSlash(k, c, dirx * 0.85, k.seg(i1, i1 + 420));
      else if (el >= i2) drawSlash(k, c, -dirx * 0.85, k.seg(i2, i2 + 420));
      else hideSlash(k);
      const sp = spine();
      if (el < i2 - 70) cam = shot(k, 'slash1', v3(V.x - dirx * 0.55, 0.95, 2.1), v3(V.x - dirx * 0.3, 1.35, 0), 6);
      else cam = shot(k, 'slash2', v3(V.x + dirx * 0.7, 1.75, 1.55), v3(sp.x - dirx * 0.2, sp.y + 0.05, 0), 6);
    }
    // ---------- 3150–4500: когти в грудь, разрыв рёбер ----------
    else if (el < 4500) {
      hideSlash(k);
      adx = mid + (close - mid) * k.ease(k.seg(3150, 3300));
      const imp = 3320, brk = imp + 30 + 504;
      ap = el < imp - 70 ? Z.plungeWind : el < brk ? Z.plunge : Z.rip; ak = el < brk ? 46 : 14;
      vp = el < imp ? Z.vSlash2 : el < brk ? Z.vImpaled : Z.vRip; vk = el < brk ? 38 : 16;
      k.at(imp - 120, 'pw', () => { k.sfx('whooshBig'); k.slow(0.7); });
      k.at(imp, 'plunge', () => { const p = spine(); k.hit(p, RED, 1.3); k.sfx('splat'); k.hurt(); k.blood(p, v3(-dirx, 0.3, 0.5), 60, 3, 1); });
      k.at(imp + 30, 'xr2', () => { k.xray('Spine1', 1200, 'РЁБРА!'); k.slow(0.18); k.desat(1300); });
      k.at(brk, 'crunch2', () => {
        const p = spine();
        k.crunch(p, 3); setTimeout(() => k.sfx('crack'), 230); setTimeout(() => k.sfx('crunch'), 420);
        k.sfx('gush'); fx.fountain(p, 14); k.blood(p, v3(-dirx, 0.6, 0.6), 110, 4, 1.4); k.redFlash(0.7); k.hurt();
      });
      k.at(brk + 300, 'gib', () => { fx.gib(spine().add(v3(-dirx * 0.12, 0, 0.1)), '#7a0000', 3); k.slow(0.35); });
      if (el > brk && el < 4400) every(k, 'ribBleed', 110, () => k.blood(spine(), v3(-dirx * 0.6, 0.3, 0.4), 10, 2.2, 0.8));
      const sp = spine(), e = k.seg(imp, 4400);
      if (el < imp + 30) cam = shot(k, 'plungeCam', v3(V.x - dirx * 0.3, 1.25, 2.0), v3(V.x - dirx * 0.25, 1.35, 0), 7);
      else cam = shot(k, 'ribX', v3(sp.x + dirx * (0.3 - e * 0.05), sp.y + 0.2, (1.4 - e * 0.18) * G), sp, 8);
    }
    // ---------- 4500–5600: вихрь плаща и удар двумя руками ----------
    else if (el < 5600) {
      const back = dirx * Math.max(0, D - 0.9);
      const imp = 4980;
      adx = el < 4900 ? mid + (back - mid) * k.ease(k.seg(4500, 4700)) : back + (mid - back) * k.ease(k.seg(4900, imp));
      k.at(4500, 'spinStart', () => { k.slow(0.65); k.sfx('whooshBig'); });
      if (el < 4880) { const q = k.ease(k.seg(4500, 4880)); ap = k.P({ ry: -q * TAU }, Z.capeOpen); ak = 50; }
      else { ap = Z.push; ak = 55; }
      if (el > 4550 && el < 4880) every(k, 'capeMist', 70, () => fx.mist(k.bone(A, 'Spine1'), 1, '#2a0010', 0.6));
      k.at(4880, 'w3', () => k.sfx('whooshBig'));
      k.at(imp, 'final', () => {
        const p = spine();
        k.hit(p, RED, 1.4); fx.ring(p, RED, 'x', 2.6, 0.45); fx.shock(p, 2.5, '#ff4050', 0.4); fx.pulse(p, '#ff2030', 35);
        k.blood(p, v3(dirx, 0.6, 0.3), 120, 5, 1.3);
        k.sfx('slam'); k.sfx('boom'); k.hurt(); k.shake(0.65); k.whiteFlash(0.5); k.redFlash(0.8); k.chroma(0.06); k.zoomFx(1);
        k.slow(0.3); k.smallText('ВОН!', '#ff2030', 900);
      });
      k.at(5200, 'fn1', () => k.slow(0.65));
      k.at(5450, 'fn2', () => k.slow(1));
      const f = k.seg(imp, 5800);
      if (el >= imp) {
        vdy = Math.sin(f * PI) * 1.2; vdx = dirx * 0.7 * Math.sin(f * PI * 0.5);
        vp = k.P({ rp: -0.9 - f * 0.6 }, k.POSE.airhit); vk = 22;
        // вырвавшиеся мыши
        swarm(k, spine(), spine().add(v3(dirx * 1.5, 2.2, -0.6)), k.seg(imp, 5500), 0.6 + f);
      } else { vp = Z.vRip; vk = 14; }
      const sp = spine();
      if (el < imp) cam = shot(k, 'spin', v3(A.x + adx - dirx * 0.3, 1.1, 2.0), v3(A.x + adx + dirx * 0.4, 1.3, 0), 6);
      else cam = shot(k, 'finalWide', v3(V.x - dirx * 2.0, 0.8, 3.8), v3(V.x + dirx * 0.3, Math.max(1.0, sp.y), 0), 5);
    }
    // ---------- 5600–6500: мышами на место, вытирает кровь, общий план ----------
    else {
      const f = k.seg(4980, 5800);
      vdy = el < 5800 ? Math.sin(f * PI) * 1.2 : 0;
      vdx = dirx * 0.7 * (el < 5800 ? Math.sin(f * PI * 0.5) : 1 - k.ease(k.seg(5950, 6450)));
      vp = el < 5800 ? k.P({ rp: -0.9 - f * 0.6 }, k.POSE.airhit) : k.POSE.down; vk = el < 5800 ? 22 : 26;
      k.at(5800, 'land', () => { const p = v3(V.x + vdx, 0.15, 0); fx.dust(p, 14, '#5a4a40', 0.9, 1.4); k.sfx('thud'); k.shake(0.3); k.blood(p, v3(0, 1, 0), 40, 2, 1); });
      const back = dirx * Math.max(0, D - 0.9);
      k.at(5600, 'tpOut', () => puff(k.bone(A, 'Spine2')));
      k.at(5760, 'tpIn', () => puff(v3(A.x, 1.2, 0)));
      if (el < 5760) { hideA(); adx = back; swarm(k, v3(A.x + back, 1.2, 0), v3(A.x, 1.3, 0), k.seg(5600, 5760), 0.6); }
      else { adx = 0; if (el < 5900) swarm(k, v3(A.x, 1.3, 0), v3(A.x - dirx * 0.5, 3, -0.8), k.seg(5760, 5900), 0.7); else hideBats(k); }
      // вытирает кровь тыльной стороной ладони
      ap = el < 5850 ? Z.stand : el < 6050 ? Z.wipe0 : el < 6250 ? Z.wipe1 : Z.stand; ak = 26;
      k.at(6000, 'wipe', () => { fx.bleed(mouth(), v3(0, -0.5, 0.2), 6, 0.6, 0.4); k.smallText('ВКУСНО…', '#ff4050', 800); });
      if (el > 5760 && el < 6050) every(k, 'mdrip', 90, () => fx.bleed(mouth(), v3(0, -0.6, 0.1), 2, 0.4, 0.2));
      k.at(6200, 'norm', () => k.slow(1));
      const h = k.head(A);
      const m = (A.x + V.x) / 2, sep = Math.abs(A.x - V.x), dist = Math.min(7.6, Math.max(4.3, 3.4 + sep * 0.62));
      const e = k.ease(k.seg(6150, 6420));
      const p0 = v3(h.x + dirx * 0.5, h.y - 0.05, 1.15), l0 = v3(h.x, h.y - 0.05, 0);
      const p1 = v3(m, 1.85, dist), l1 = v3(m, 1.0, 0);
      cam = el < 5770 ? shot(k, 'landWide', v3(V.x - dirx * 1.8, 0.9, 3.2), v3(V.x, 0.7 + vdy, 0), 6) : shot(k, 'wipe', p0.lerp(p1, e), l0.lerp(l1, e), 12);
      if (el >= 6300) k.slow(1);
    }
    return { ap, ak, adx, ady, vp, vk, vdx, vdy, cam, xcam: false };
  }
};
