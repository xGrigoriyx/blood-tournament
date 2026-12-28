// Смертельный удар «Языкана» (tongue): кислота в глаза → язык-кнут подсекает ноги →
// язык душит и поднимает за шею (рентген шеи) → хлёсткие удары по рёбрам (рентген рёбер) →
// язык-гарпун в грудь, рывок — жертва взлетает.
// Язык — одна динамическая трубка (BufferGeometry, вершины обновляются каждый кадр), без пересоздания мешей.

const NSEG = 30, RAD = 8;   // узлов по длине и вершин по окружности
let AS = null;              // общие геометрии/материалы (живут между боями)
function assets(T) {
  if (AS) return AS;
  const keep = (g) => { g.userData.keep = true; return g; };
  AS = {
    sph: keep(new T.SphereGeometry(1, 12, 8)),
    cone: keep(new T.ConeGeometry(1, 1, 10)),
    tongue: new T.MeshPhysicalMaterial({ color: '#d2566e', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15, emissive: '#2a0008' }),
    acid: new T.MeshBasicMaterial({ color: '#a8ff1e', transparent: true, opacity: 0.92 }),
    acidDim: new T.MeshStandardMaterial({ color: '#7acc10', emissive: '#3a7a00', roughness: 0.2, transparent: true, opacity: 0.85 }),
    barb: new T.MeshStandardMaterial({ color: '#e8d8c8', roughness: 0.4, metalness: 0.1 }),
    heart: new T.MeshStandardMaterial({ color: '#7a0008', roughness: 0.35, emissive: '#200000' }),
  };
  return AS;
}

// ---------- динамическая трубка-язык ----------
function makeTongue(k) {
  const T = k.THREE, A = assets(T);
  const n = (NSEG + 1) * RAD;
  const pos = new Float32Array(n * 3);
  const idx = [];
  for (let i = 0; i < NSEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * RAD + j, b = i * RAD + (j + 1) % RAD, c = a + RAD, d = b + RAD;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new T.Mesh(geo, A.tongue); mesh.frustumCulled = false; mesh.castShadow = true;
  const tip = new T.Mesh(A.sph, A.tongue); tip.frustumCulled = false;
  const barb = new T.Mesh(A.cone, A.barb); barb.visible = false; barb.frustumCulled = false;
  const heart = new T.Mesh(A.sph, A.heart); heart.visible = false; heart.frustumCulled = false;
  const g = new T.Group(); g.add(mesh); g.add(tip); g.add(barb); g.add(heart);
  g.visible = false;
  k.track(g);
  const nodes = [], tans = [];
  for (let i = 0; i <= NSEG; i++) { nodes.push(new T.Vector3()); tans.push(new T.Vector3()); }
  return { g, mesh, geo, pos, tip, barb, heart, nodes, tans, n0: new T.Vector3(), n1: new T.Vector3(), tmp: new T.Vector3(), cum: [] };
}
// pts — ломаная пути, e — доля выдвинутой длины (0..1), r — толщина у корня
function setTongue(tg, pts, e, r = 0.03) {
  if (e <= 0.01 || pts.length < 2) { tg.g.visible = false; return null; }
  tg.g.visible = true;
  const cum = tg.cum; cum.length = 0; cum.push(0);
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[cum.length - 1] * Math.min(1, e);
  let s = 1;
  for (let i = 0; i <= NSEG; i++) {   // равномерная выборка по длине
    const d = L * i / NSEG;
    while (s < pts.length - 1 && cum[s] < d) s++;
    const a = pts[s - 1], b = pts[s], seg = Math.max(1e-6, cum[s] - cum[s - 1]);
    tg.nodes[i].lerpVectors(a, b, Math.min(1, Math.max(0, (d - cum[s - 1]) / seg)));
  }
  for (let i = 0; i <= NSEG; i++) {
    const a = tg.nodes[Math.max(0, i - 1)], b = tg.nodes[Math.min(NSEG, i + 1)];
    tg.tans[i].subVectors(b, a).normalize();
  }
  // параллельный перенос нормали — без перекручивания на спиралях
  const n = tg.n0; n.set(0, 1, 0);
  if (Math.abs(n.dot(tg.tans[0])) > 0.9) n.set(0, 0, 1);
  n.sub(tg.tmp.copy(tg.tans[0]).multiplyScalar(n.dot(tg.tans[0]))).normalize();
  const P = tg.pos, bn = tg.n1;
  for (let i = 0; i <= NSEG; i++) {
    const t = tg.tans[i];
    n.sub(tg.tmp.copy(t).multiplyScalar(n.dot(t))).normalize();
    bn.crossVectors(t, n);
    const rr = r * (1 - 0.45 * i / NSEG) * (i === 0 ? 0.8 : 1), c = tg.nodes[i];
    for (let j = 0; j < RAD; j++) {
      const ang = j / RAD * Math.PI * 2, cs = Math.cos(ang) * rr, sn = Math.sin(ang) * rr * 0.62;   // язык приплюснутый
      const o = (i * RAD + j) * 3;
      P[o] = c.x + n.x * sn + bn.x * cs; P[o + 1] = c.y + n.y * sn + bn.y * cs; P[o + 2] = c.z + n.z * sn + bn.z * cs;
    }
  }
  tg.geo.attributes.position.needsUpdate = true;
  tg.geo.computeVertexNormals();
  const end = tg.nodes[NSEG];
  tg.tip.position.copy(end); tg.tip.scale.set(r * 0.75, r * 0.5, r * 0.75);
  return end;
}
// квадратичная кривая Безье a→c→b, n точек
function bez(k, a, c, b, n, out = []) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push(new k.THREE.Vector3(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z));
  }
  return out;
}
// спираль вокруг вертикали (шея / лодыжки): от стороны атакующего, turns оборотов
function helix(k, c, r, turns, y0, y1, d, n, out) {
  for (let i = 1; i <= n; i++) {
    const t = i / n, th = t * turns * Math.PI * 2;
    out.push(new k.THREE.Vector3(c.x - d * Math.cos(th) * r, c.y + y0 + (y1 - y0) * t, c.z + Math.sin(th) * r));
  }
  return out;
}
// волна вдоль пути (хлыст), затухает к корню
function wave(pts, amp, ph, axis) {
  const n = pts.length - 1;
  pts.forEach((p, i) => { const s = i / n; p.addScaledVector(axis, Math.sin(s * 9 - ph) * amp * s * (1 - s * 0.6)); });
  return pts;
}

const FZ = typeof location !== 'undefined' ? +(new URLSearchParams(location.search).get('fbfz') || 0) : 0;   // отладка: заморозить постановку на мс
const sm = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

export default {
  frame(k) {
    const T = k.THREE, el = (window.__fbfz || FZ) ? Math.min(k.el, window.__fbfz || FZ) : k.el, d = k.dirx, A = k.A, V = k.V, st = k.st, POSE = k.POSE, P = k.P;
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    // локальные хелперы времени (учитывают отладочную заморозку ?fbfz=мс)
    const kat = (ms, key, fn) => { if (el >= ms) k.once(key, fn); };
    const seg = (a, b) => Math.min(1, Math.max(0, (el - a) / (b - a)));
    // темп постановки относительно реального времени (рентген идёт по реальным часам)
    if (!st.r0) st.r0 = { el, t: performance.now() };
    const dtR = performance.now() - st.r0.t, rate = window.__fbxr ? 1 / window.__fbxr : dtR > 200 ? Math.min(1.5, Math.max(0.12, (el - st.r0.el) / dtR)) : 1;
    const xray = (part, ms, label) => k.xray(part, ms / rate, label);
    if (!st.tg) {
      st.tg = makeTongue(k);
      const as = assets(T);
      st.blob = k.track(new T.Mesh(as.sph, as.acid)); st.blob.visible = false; st.blob.frustumCulled = false;
      st.splat = []; for (let i = 0; i < 4; i++) { const m = k.track(new T.Mesh(as.sph, as.acidDim)); m.visible = false; st.splat.push(m); }
      st.splatOff = [[0, 0.005, 0.034], [0, 0.0, -0.034], [0, -0.025, 0.045], [0, 0.05, 0.0]];
    }
    const tg = st.tg;
    const mouth = k.head(A).add(v3(d * 0.12, -0.12, 0.05));
    const bone = (n) => k.bone(V, n);
    const mid = (A.x + V.x) / 2;
    const ph = k.t * 22;
    const sideZ = v3(0, 0, 1), up = v3(0, 1, 0);
    // план камеры: резкая смена только при входе в новый план
    const shot = (key, pos, look) => { const c = { pos, look, cut: st.shot !== key }; st.shot = key; return c; };
    const glide = (key, pos, look) => { st.shot = key; return { pos, look, cut: false }; };

    // ---------- замедление по ходу постановки ----------
    let slow = 1;
    if (el > 140) slow = 0.35;
    if (el > 650) slow = 0.55;
    if (el > 1550 && el < 1800) slow = 0.3;
    if (el > 2300 && el < 3400) slow = 0.2;    // рентген шеи
    if (el > 3400) slow = 0.6;
    if (el > 4150 && el < 4950) slow = 0.2;    // рентген рёбер
    if (el > 4950) slow = 0.45;
    if (el > 5420 && el < 5700) slow = 0.25;
    if (el > 5700) slow = 0.5;
    if (el > 6150) slow = 1;
    k.slow(slow);

    let ap = POSE.stance, vp = POSE.stance, ak = 30, vk = 26, adx = 0, ady = 0, vdx = 0, vdy = 0, cam = null;
    let tPts = null, tE = 0, tR = 0.03;

    // ================= 1. Вход: крупно лицо, плевок кислотой (0–650) =================
    kat(0, 'in', () => { k.sfx('slowin'); k.desat(900); k.zoomFx(0.8); k.smallText('ЯЗЫКАН', '#ffd21a', 900); });
    kat(150, 'tng0', () => k.sfx('tongue'));
    if (el < 650) {
      const tm = el < 450 ? el * 260 / 450 : 260 + (el - 450) * 0.6;
      ap = k.seqPose('spit', tm, {}); ak = 40;
      // язык облизывает губы перед плевком
      if (el < 380) {
        const e = Math.sin(seg(80, 380) * Math.PI) * 0.22;
        tPts = bez(k, mouth, mouth.clone().add(v3(d * 0.12, 0.05, 0.08)), mouth.clone().add(v3(d * 0.25, -0.1, 0.1)), 8); tE = e;
        wave(tPts, 0.03, ph, up);
      }
      vp = P({ sp: 0.1, hdp: 0.05 }, POSE.stance);
      const hA = k.head(A);
      cam = el < 300
        ? shot('s1', v3(A.x + d * 0.62, hA.y - 0.02, 0.78), v3(A.x + d * 0.05, hA.y - 0.08, 0))
        : glide('g9', v3(A.x + d * 0.75, hA.y + 0.02, 0.95), v3(A.x + d * 0.2, hA.y - 0.08, 0));
    }
    // полёт кислоты 450–650
    kat(450, 'spit', () => { k.sfx('spit'); k.fx.spark(mouth, '#b0ff40', 18, 2, 0.4, 3); k.smallText('ТЬФУ!', '#b0ff40', 600); });
    const eyes = k.head(V).add(v3(-d * 0.085, -0.005, 0.0));
    if (el >= 450 && el < 650) {
      const s = seg(450, 650);
      st.blob.visible = true;
      st.blob.position.lerpVectors(mouth, eyes, s); st.blob.position.y += Math.sin(s * Math.PI) * 0.06;
      const w = 1 + Math.sin(k.t * 40) * 0.2; st.blob.scale.set(0.05 * w, 0.04 / w, 0.04);
      if (Math.random() < 0.6) k.fx.spark(st.blob.position, '#c0ff40', 2, 0.6, 0.25, 2);
      const bp = st.blob.position;
      cam = glide('g10', v3(bp.x - d * 0.1, bp.y - 0.02, 1.55), bp.clone());
    } else st.blob.visible = false;

    // ================= 2. Кислота в глаза — шипит (650–1350) =================
    kat(650, 'acid', () => {
      k.fx.flash(eyes, 0.5, '#c8ff40'); k.fx.shock(eyes, 0.7, '#a8ff1e', 0.3); V.flash = 1; k.sfx('fbhit'); k.shake(0.2); k.sfx('sizzle'); k.sfx('splat'); k.hurt();
      k.fx.spark(eyes, '#c8ff50', 40, 2.5, 0.6, 3); k.fx.mist(eyes, 6, '#9acc20', 0.4);
      k.smallText('КИСЛОТА В ГЛАЗА!', '#b0ff40', 900); k.chroma(0.03);
    });
    kat(950, 'sizzle2', () => { k.sfx('sizzle'); k.hurt(); });
    if (el >= 650 && el < 1450) {
      // капли кислоты прилипли к лицу и разъедают его
      const fade = 1 - seg(1150, 1450);
      st.splat.forEach((m, i) => {
        // две кляксы на глазах, одна течёт по щеке, одна на лбу; сплющены по направлению взгляда
        const o = st.splatOff[i], drip = i === 2 ? seg(700, 1400) * 0.07 : 0;
        m.visible = fade > 0.02;
        m.position.copy(eyes).add(v3(d * 0.005, o[1] - drip, o[2]));
        const s = (i === 3 ? 0.016 : 0.022) * fade * (1 + Math.sin(k.t * 30 + i) * 0.12);
        m.scale.set(s * 0.45, s * (i === 2 ? 1.5 : 0.85), s);
      });
      if (Math.random() < 0.5) k.fx.mist(eyes.clone().add(v3(0, 0.05, 0)), 1, '#c8e878', 0.18);
      if (Math.random() < 0.4) k.fx.spark(eyes, '#d0ff60', 3, 0.8, 0.5, -0.6);
      if (Math.random() < 0.25) k.blood(eyes, v3(-d * 0.3, -0.5, 0.2), 3, 0.6, 0.3);
      const sw = Math.sin(el * 0.012);
      vp = P({ hL: [0.15, 1.52, 0.17], hR: [-0.16, 1.48, 0.14], peL: [1, -0.2, 0.1], peR: [-1, -0.2, 0.1], sp: -0.18 + sw * 0.06, hdp: -0.35, hdy: 0, hy: sw * 0.25, sy: sw * 0.1, hip: [0, -0.1, -0.06], fL: [0.16, 0.084, 0.12], fR: [-0.18, 0.084, -0.26] }, POSE.stance);
      vk = 30;
      ap = P({ sp: -0.05, hdp: -0.15, hy: -0.2, hL: [0.2, 1.2, 0.2], hR: [-0.2, 1.15, 0.1] }, POSE.stance);
      const hV = k.head(V);
      if (el < 1000) cam = shot('s2', v3(V.x - d * 0.4, hV.y - 0.06, 1.3), v3(V.x - d * 0.05, hV.y - 0.1, 0));
      else cam = glide('g11', v3(V.x - d * 0.2, hV.y - 0.05, 1.45), v3(V.x, hV.y - 0.15, 0));
    } else st.splat.forEach(m => { m.visible = false; });

    // ================= 3. Язык-кнут по лодыжкам — подсечка (1350–2000) =================
    if (el >= 1350 && el < 2000) {
      const ank = bone('LeftLeg').lerp(bone('LeftFoot'), 0.7).lerp(bone('RightLeg').lerp(bone('RightFoot'), 0.7), 0.5);
      const pts = bez(k, mouth, v3(lerp(mouth.x, ank.x, 0.5), mouth.y - 0.1, 0.35), ank.clone().add(v3(-d * 0.14, 0.02, 0)), 12);
      helix(k, ank, 0.13, 1.3, 0.0, 0.05, d, 12, pts);
      const ext = seg(1380, 1530), yank = seg(1600, 1760);
      if (ext < 1) wave(pts, 0.12 * (1 - ext), ph, sideZ);
      tPts = pts; tE = ext * 0.62 + ext * 0.38 * Math.min(1, seg(1480, 1580)) - yank * 0.9;
      ap = yank > 0 ? P({ sp: -0.35, hdp: -0.45, hip: [0, -0.06, -0.08], hL: [0.25, 1.15, 0.1], hR: [-0.25, 1.1, 0.0], hy: 0, sy: 0 }, POSE.stance)
        : P({ hip: [0, -0.28, 0.05], sp: 0.55, hdp: 0.45, hp: 0.1, hL: [0.22, 1.0, 0.35], hR: [-0.2, 0.95, 0.2], hy: 0, sy: 0 }, POSE.stance);
      ak = 45;
      if (el < 1640) vp = P({ hL: [0.06, 1.6, 0.2], hR: [-0.06, 1.58, 0.2], peL: [1, 0.3, 0.2], peR: [-1, 0.3, 0.2], sp: -0.15, hdp: -0.3, fL: [0.16, 0.084, 0.1], fR: [-0.18, 0.084, -0.2] }, POSE.stance);
      else vp = P({ sp: 0.55, hdp: 0.5, hL: [0.25, 0.4, 0.35], hR: [-0.25, 0.4, 0.3], peL: [1, -0.6, 0], peR: [-1, -0.6, 0] }, POSE.kneel);
      vk = el < 1640 ? 30 : 45;
      cam = el < 1600
        ? shot('s3', v3(V.x - d * 1.15, 0.22, 1.35), v3(lerp(A.x, V.x, 0.75), 0.35, 0))
        : glide('g12', v3(V.x - d * 0.7, 0.45, 1.6), v3(V.x, 0.45, 0));
    }
    kat(1400, 'whip1', () => { k.sfx('tongue'); k.play('whooshBig', 1.4, 0.7); });
    kat(1540, 'shin', () => {
      const p = bone('LeftLeg').lerp(bone('LeftFoot'), 0.6);
      k.sfx('crack'); k.hit(p, '#ff5a8a', 0.7); k.blood(p, v3(-d, 0.6, 0.3), 30, 2.5, 0.8); k.smallText('ХЛЫСЬ!', '#ff6a9a', 600);
    });
    kat(1640, 'sweep', () => { k.play('whooshBig', 0.9, 1); k.hurt(); });
    kat(1760, 'knees', () => { const p = v3(V.x, 0.08, 0); k.sfx('thud'); k.fx.dust(p, 14, '#7a6a60', 0.8, 1.6); k.shake(0.3); k.sfx('crunch'); });

    // ================= 4. Язык обвивает шею, душит и поднимает — рентген шеи (2000–3500) =================
    if (el >= 2000 && el < 3500) {
      const neck = bone('Neck').lerp(bone('Head'), 0.3);
      const c = v3(lerp(mouth.x, neck.x, 0.55), Math.max(mouth.y, neck.y) + 0.25, 0.25);
      const tight = seg(2250, 2900);
      const pts = bez(k, mouth, c, neck.clone().add(v3(-d * 0.1, 0.02, 0)), 12);
      helix(k, neck, 0.105 - tight * 0.03, 2.2, 0.03, -0.05, d, 18, pts);
      const ext = seg(2000, 2220);
      if (ext < 1) wave(pts, 0.1 * (1 - ext), ph, up);
      tPts = pts; tE = ext; tR = 0.03 + tight * 0.004;
      const lift = sm(seg(2250, 2750)), drop = sm(seg(3280, 3480));
      vdy = lift * 0.62 * (1 - drop);
      const broke = el > 2930;
      const kick = broke ? 0 : Math.sin(el * 0.03) * 0.12 * lift;
      vp = broke
        ? P({ hL: [0.18, 0.95, 0.12], hR: [-0.2, 0.92, 0.08], peL: [1, -0.6, 0], peR: [-1, -0.6, 0], sp: 0.05, hdp: 0.85, hdr: 0.7, hy: 0, sy: 0, hip: [0, 0, 0], fL: [0.1, 0.12, 0.02], fR: [-0.1, 0.1, -0.03], fpL: 0.9, fpR: 0.9 }, POSE.grabbed)
        : lift > 0.05
          ? P({ hL: [0.07, 1.52, 0.1], hR: [-0.07, 1.5, 0.1], peL: [1, 0, 0.3], peR: [-1, 0, 0.3], sp: -0.2, hdp: -0.5, hdr: Math.sin(el * 0.02) * 0.15, hy: 0, sy: 0, hip: [0, 0, 0], fL: [0.12, 0.2 + kick, 0.08], fR: [-0.12, 0.2 - kick, -0.08], fpL: 0.7, fpR: 0.7 }, POSE.grabbed)
          : P({ hL: [0.08, 1.0, 0.12], hR: [-0.08, 1.0, 0.12], sp: -0.1, hdp: -0.4, hdy: 0 }, POSE.kneel);
      vk = broke ? 50 : 28;
      if (drop > 0) vp = P({}, POSE.dizzy);
      // атакующий откидывается назад и тянет головой вверх
      const pull = sm(seg(2200, 2700)) * (1 - drop);
      ap = P({ sp: -0.1 - pull * 0.3, hdp: -0.2 - pull * 0.5, hip: [0, -0.1 - pull * 0.08, -0.05 * pull], hL: [0.25, 1.25, 0.3], hR: [-0.25, 1.22, 0.25], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], hy: 0, sy: 0, fL: [0.2, 0.084, 0.3], fR: [-0.2, 0.084, -0.32] }, POSE.stance);
      ak = 30;
      if (el < 2300) cam = shot('s4', v3(mid - d * 0.15, 1.55, 2.4), v3(mid, 1.45, 0));
      else if (el < 3300) {   // крупно шея с рентгеном — медленный наезд
        const z = 1 - sm(seg(2300, 2950)) * 0.18;
        const nt = bone('Neck').lerp(bone('Head'), 0.7);
        cam = shot('s13', v3(nt.x - d * 0.55 * z, nt.y - 0.06, 1.1 * z), nt);   // снизу — под полями шляп
        
      } else cam = shot('s5', v3(mid, 1.4, 2.6), v3(V.x, 1.2, 0));
    }
    kat(2050, 'wrap', () => { k.sfx('tongue'); k.play('whooshBig', 1.6, 0.6); k.smallText('ПОЙМАН!', '#ff6a9a', 700); });
    kat(2300, 'lift', () => { k.hurt(); k.sfx('heart'); k.chroma(0.02); });
    kat(2380, 'xrNeck', () => { xray('Neck', 1100, 'ШЕЯ СЛОМАНА!'); k.desat(1200); });
    kat(2700, 'choke', () => { k.hurt(); k.sfx('squeak'); });
    kat(2840, 'neckBreak', () => {
      const p = bone('Neck');
      k.crunch(p, 3); k.blood(p, v3(-d * 0.5, 0.6, 0.1), 50, 2.2, 0.8); k.fx.streak(p, '#ffffff', 16, 4, 0.3, 2, 0.04);
      k.redFlash(0.6); k.zoomFx(0.9);
    });
    kat(3000, 'neckBreak2', () => { k.sfx('crack'); k.play('crunch', 0.8, 1); });
    kat(3300, 'drop', () => { k.sfx('tongue'); });
    kat(3470, 'land', () => { k.sfx('thud'); k.fx.dust(v3(V.x, 0.06, 0), 10, '#7a6a60', 0.7, 1.2); });

    // ================= 5. Хлёсткие удары по рёбрам — рентген рёбер (3500–4950) =================
    if (el >= 3500 && el < 4950) {
      const rib = bone('Spine1').lerp(bone('Spine2'), 0.4).add(v3(-d * 0.02, 0, 0.13));
      const lashes = [[3600, 0.55], [3950, -0.25], [4300, 0.85]];   // время удара и высота дуги
      let li = 0; for (let i = 0; i < lashes.length; i++) if (el >= lashes[i][0] - 160) li = i;
      const [lt, arc] = lashes[li];
      const ext = seg(lt - 160, lt), ret = seg(lt + 120, lt + (li === 2 ? 600 : 300));
      const pts = bez(k, mouth, v3(lerp(mouth.x, rib.x, 0.5), lerp(mouth.y, rib.y, 0.5) + arc, 0.55), rib, 18);
      wave(pts, 0.14 * (1 - ext) + 0.02, ph, li % 2 ? up : sideZ);
      tPts = pts; tE = ext * (1 - ret * 0.85);
      const since = el - lt;
      const hurtP = since > 0 && since < 260;
      const bend = li % 2 ? -1 : 1;
      vp = el > 4430
        ? P({ sp: 0.75, hdp: 0.5, hL: [0.16, 1.05, 0.12], hR: [-0.14, 1.12, 0.16], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], hy: 0.3, sy: 0.25, hip: [0, -0.25, -0.05] }, POSE.dizzy)
        : hurtP ? P({ sp: 0.4, hdp: 0.3, hy: bend * 0.5, sy: bend * 0.3, hL: [0.22, 1.1, 0.15], hR: [-0.1, 1.05, 0.2] }, POSE.hitMid)
          : P({}, POSE.dizzy);
      vk = hurtP ? 55 : 30;
      const whipT = Math.max(0, 1 - Math.abs(since) / 180);
      ap = P({ sp: 0.2 + whipT * 0.25, hdp: 0.1 + whipT * 0.2, hy: bend * whipT * 0.4, sy: bend * whipT * 0.2, hdy: bend * whipT * 0.5, hip: [0, -0.1, 0.04], hL: [0.3, 1.1, 0.0], hR: [-0.3, 1.1, -0.05] }, POSE.stance);
      ak = 45;
      if (el < 3800) cam = shot('s6', v3(A.x - d * 0.95, 1.65, 1.5), v3(V.x, 1.25, 0));
      else if (el < 4150) cam = shot('s7', v3(V.x + d * 0.75, 1.0, 1.25), v3(mid, 1.3, 0));
      else {   // крупно рёбра в рентгене
        const sp1 = bone('Spine1'), z = 1 - sm(seg(4150, 4600)) * 0.2;
        cam = shot('s14', v3(sp1.x + d * 0.45 * z, sp1.y + 0.1, 1.05 * z), sp1.clone().add(v3(0, 0.05, 0)));
        
      }
    }
    for (const [i, tt] of [[0, 3600], [1, 3950]]) kat(tt, 'lash' + i, () => {
      const p = bone('Spine1').add(v3(0, 0.05, 0.12));
      k.sfx('crack'); k.sfx('tongue'); k.hit(p, '#ff5a8a', 0.8); k.hurt(); k.blood(p, v3(d, 0.3, 0.6), 35, 3, 0.9);
      k.smallText(i ? 'ХЛЯСЬ!' : 'ХЛЫСЬ!', '#ff6a9a', 500);
    });
    kat(4170, 'xrRibs', () => { xray('Spine1', 1000, 'РЁБРА ВДРЕБЕЗГИ!'); k.desat(1100); });
    kat(4300, 'lash2', () => {
      const p = bone('Spine1').add(v3(0, 0.05, 0.12));
      k.sfx('crack'); k.hit(p, '#ff5a8a', 1); k.hurt();
    });
    kat(4590, 'ribBreak', () => {
      const p = bone('Spine1').add(v3(0, 0.03, 0.08));
      k.crunch(p, 3); k.blood(p, v3(d * 0.3, 0.4, 1), 60, 3, 1); k.redFlash(0.6); k.zoomFx(0.9);
      setTimeout(() => k.sfx('crack'), 240);
    });

    // ================= 6. Финал: язык-гарпун в грудь, рывок — жертва взлетает (4950–6500) =================
    if (el >= 4950) {
      const chest = bone('Spine1').lerp(bone('Spine2'), 0.6);
      const into = chest.clone().add(v3(d * 0.06, 0, 0));
      const ext = sm(seg(5080, 5170));
      const ret = seg(5440, 5680);
      if (el < 5440) {
        const pts = bez(k, mouth, v3(lerp(mouth.x, into.x, 0.5), lerp(mouth.y, into.y, 0.5) + 0.03, 0.05), into, 10);
        tPts = pts; tE = ext; tR = 0.034;
      } else {
        // вырванный язык возвращается в рот с добычей на гарпуне
        const tipP = into.clone().lerp(mouth, sm(ret));
        tPts = bez(k, mouth, v3(lerp(mouth.x, tipP.x, 0.5), lerp(mouth.y, tipP.y, 0.5) + 0.15 * (1 - ret), 0.15), tipP, 10);
        wave(tPts, 0.06 * (1 - ret), ph, up);
        tE = ret < 1 ? 1 : 0; tR = 0.034;
      }
      // поза атакующего: замах головой назад → выстрел → рывок
      if (el < 5080) ap = P({ sp: -0.45, hdp: -0.55, hip: [0, -0.06, -0.08], hL: [0.35, 1.25, -0.1], hR: [-0.35, 1.2, -0.15], hy: 0, sy: 0, fL: [0.2, 0.084, 0.32], fR: [-0.2, 0.084, -0.35] }, POSE.stance);
      else if (el < 5420) ap = P({ sp: 0.5, hdp: 0.1, hip: [0, -0.16, 0.1], hL: [0.35, 1.05, -0.15], hR: [-0.35, 1.0, -0.2], hy: 0, sy: 0, fL: [0.2, 0.084, 0.38], fR: [-0.2, 0.084, -0.38], fpR: 0.5 }, POSE.stance);
      else if (el < 6100) ap = P({ sp: -0.4, hdp: -0.6, hip: [0, -0.1, -0.12], hL: [0.3, 1.45, 0.1], hR: [-0.3, 1.45, 0.05], peL: [1, 0, 0], peR: [-1, 0, 0], hy: 0, sy: 0, fL: [0.2, 0.084, 0.32], fR: [-0.22, 0.084, -0.38] }, POSE.stance);
      else ap = P({ sp: 0.05, hdp: 0.0, hip: [0, -0.1, 0], hy: -0.3 }, POSE.stance);
      ak = el < 5420 ? 50 : 35;
      // жертва: удар в грудь → рывок к атакующему → взлёт по дуге
      if (el < 5170) { vp = P({}, POSE.dizzy); vk = 30; }
      else if (el < 5420) { vp = P({ sp: -0.55, hdp: -0.6, hL: [0.45, 1.5, 0.05], hR: [-0.45, 1.45, 0.0], peL: [1, 0.2, 0], peR: [-1, 0.2, 0], hy: 0, sy: 0, hip: [0, -0.1, -0.08], fL: [0.15, 0.12, 0.2] }, POSE.stance); vk = 50; }
      else {
        const f = seg(5420, 6480);
        // дуга: рывок вперёд-вверх, затем взлёт и падение к исходной точке (дальше — нокдаун от сервера)
        const fx_ = f < 0.15 ? -sm(f / 0.15) * 0.35 : -0.35 + sm((f - 0.15) / 0.4 > 1 ? 1 : (f - 0.15) / 0.4) * 0.75 - (f > 0.55 ? sm((f - 0.55) / 0.45) * 0.4 : 0);
        vdx = d * fx_;
        vdy = Math.sin(Math.min(1, f) * Math.PI) * 1.25 * (1 - f * 0.1);
        vp = P({ rp: -0.9 - Math.sin(f * PI) * 0.6, pv: 0.95, hL: [0.45, 1.75, -0.1], hR: [-0.42, 1.7, -0.15] }, POSE.airhit);
        vk = 22;
      }
      // камера
      if (el < 5170) cam = el < 5000 ? shot('s8', v3(V.x + d * 0.55, 0.95, 1.25), v3(mid, 1.4, 0)) : glide('g15', v3(V.x + d * 0.6, 1.0, 1.2), v3(lerp(mid, V.x, 0.5), 1.35, 0));
      else if (el < 5440) cam = shot('s16', v3(lerp(mid, V.x, 0.35), chest.y + 0.02, 1.25), v3(lerp(mid, V.x, 0.45), chest.y + 0.1, 0));   // профиль: язык входит в грудь
      else if (el < 6150) {
        cam = shot('s17', v3(mid - d * 0.4, 1.7, 4.0), v3(mid + d * 0.3, 1.5 + vdy * 0.6, 0));
        
      } else cam = glide('g18', v3(mid, 1.85, 4.6), v3(mid, 1.05, 0));   // мягкий выход к обычной боевой камере
    }
    kat(5000, 'harpoonCh', () => { k.sfx('whooshBig'); k.smallText('ГАРПУН!', '#ff6a9a', 600); });
    kat(5170, 'harpoon', () => {
      const p = bone('Spine2');
      k.hit(p, '#ff2030', 1.4); k.sfx('splat'); k.sfx('crunch'); k.hurt();
      k.blood(p, v3(d, 0.4, -0.1), 80, 4, 0.9); k.fx.fountain(p, 8); k.redFlash(0.7); k.shake(0.5);
    });
    kat(5300, 'harpoonCr', () => { k.sfx('crack'); k.play('crunch', 0.7, 1); });
    kat(5440, 'yank', () => {
      const p = bone('Spine2');
      k.sfx('gush'); k.sfx('tongue'); k.play('whooshBig', 0.7, 1);
      k.blood(p, v3(-d, 0.5, 0.3), 120, 4.5, 1.2); k.fx.mist(p, 8, '#7a0000', 0.6);
      k.fx.shock(p, 2.4, '#ff3040', 0.5); k.fx.ring(p, '#ff6a9a', 'x', 2.4, 0.5, 0.06);
      k.smallText('ВЫРВАНО!', '#ff2a1a', 1200); k.whiteFlash(0.4); k.shake(0.6); k.chroma(0.04);
    });
    kat(5700, 'gulp', () => { k.sfx('bite'); });
    kat(6050, 'thudFin', () => { k.hurt(); });

    // ---------- язык и сердце на гарпуне ----------
    const tip = setTongue(tg, tPts || [mouth, mouth], tE, tR);
    if (A.rig.longTongue) A.rig.longTongue.visible = !tip;
    tg.barb.visible = !!tip && el > 5000 && el < 5700;
    tg.heart.visible = !!tip && el > 5440 && el < 5700;
    if (tip && (tg.barb.visible || tg.heart.visible)) {
      const n = tg.nodes, dir = n[NSEG].clone().sub(n[NSEG - 2]).normalize();
      tg.barb.position.copy(tip).addScaledVector(dir, 0.02);
      tg.barb.quaternion.setFromUnitVectors(up, dir); tg.barb.scale.set(0.035, 0.08, 0.035);
      tg.heart.position.copy(tip).addScaledVector(dir, 0.05); tg.heart.scale.set(0.055, 0.065, 0.05);
      if (tg.heart.visible && Math.random() < 0.7) k.blood(tg.heart.position, v3(0, -1, 0), 3, 0.8, 0.4);
    }
    if (el > 6200) { k.slow(1); }
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, cam, xcam: false };
  }
};
