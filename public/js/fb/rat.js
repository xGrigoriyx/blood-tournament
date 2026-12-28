// Смертельный удар Крысачела: стая крыс облепляет и грызёт, хвост-кнут по шее (рентген шеи),
// сыр в зубы (рентген челюсти), крысиные укусы в рёбра (рентген рёбер), финал — прыжок двумя ногами.
import { dizzyPose, victoryPose } from '../poses.js';

const NR = 14, NT = 14;   // крыс в стае, звеньев хвоста-кнута
let G = null;             // общие геометрии/материалы (не удаляются при очистке)
function assets(T) {
  if (G) return G;
  const keep = (g) => { g.userData.keep = true; return g; };
  G = {
    body: keep(new T.SphereGeometry(0.05, 10, 8)), head: keep(new T.ConeGeometry(0.03, 0.075, 8)),
    ears: keep(new T.SphereGeometry(0.016, 6, 4)), tail: keep(new T.CylinderGeometry(0.005, 0.002, 0.14, 4)),
    seg: keep(new T.CylinderGeometry(1, 1, 1, 7)),
    fur: new T.MeshStandardMaterial({ color: '#8f8478', roughness: 0.85, emissive: '#1a1410' }),
    pink: new T.MeshStandardMaterial({ color: '#d89098', roughness: 0.6 }),
    tailM: new T.MeshStandardMaterial({ color: '#e8a0a8', roughness: 0.55 }),
  };
  G.head.rotateX(Math.PI / 2); G.head.translate(0, 0.045, 0.09);
  G.tail.rotateX(Math.PI / 2 - 0.3); G.tail.translate(0, 0.03, -0.12);
  return G;
}
function makeRat(T) {
  const a = assets(T), r = new T.Group();
  const b = new T.Mesh(a.body, a.fur); b.scale.set(0.8, 0.7, 1.5); b.position.y = 0.04; r.add(b);
  r.add(new T.Mesh(a.head, a.fur));
  const e = new T.Mesh(a.ears, a.pink); e.scale.set(3, 1, 0.5); e.position.set(0, 0.07, 0.07); r.add(e);
  r.add(new T.Mesh(a.tail, a.pink));
  r.rotation.order = 'YXZ';
  return r;
}
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftUpLeg', 'RightUpLeg', 'LeftArm', 'RightArm', 'Spine1', 'Spine2', 'Neck', 'LeftLeg', 'Spine1', 'Spine'];
const sm = (x) => x * x * (3 - 2 * x);

// ключевые позы Крысачела (для бойца, смотрящего вперёд по +z)
let PZ = null;
function poses(k) {
  if (PZ) return PZ;
  const P = k.P;
  PZ = {
    summon: P({ hip: [0, -0.34, 0.02], sp: 0.6, hp: 0.12, hdp: -0.5, hR: [-0.05, 0.42, 0.62], hL: [0.18, 0.5, 0.5], peR: [-1, 0, 0], peL: [1, 0, 0], hy: 0, sy: 0 }),
    whistle: P({ hip: [0, -0.12, 0], sp: -0.15, hdp: -0.45, hR: [-0.03, 1.62, 0.16], hL: [0.03, 1.62, 0.16], peR: [-1, -0.2, 0], peL: [1, -0.2, 0], hy: 0, sy: 0 }),
    whipWind: P({ ry: 2.3, hip: [0, -0.2, 0], sp: 0.45, hdp: -0.5, hdy: -1.0, hL: [0.3, 1.25, 0.25], hR: [-0.3, 1.25, 0.25], hy: 0, sy: 0 }),
    whipLash: P({ ry: 1.6, hip: [0, -0.28, 0.05], sp: 0.7, hdp: -0.7, hdy: -0.8, hL: [0.35, 0.9, 0.35], hR: [-0.35, 0.95, 0.2], hy: 0, sy: 0, fL: [0.25, 0.084, 0.2], fR: [-0.25, 0.084, -0.2] }),
    throwUp: P({ hR: [-0.15, 1.95, -0.2], hL: [0.25, 1.35, 0.35], sp: -0.3, hy: 0.45, sy: 0.2, peR: [-1, 0.2, 0], hdp: -0.35 }),
    throwOut: P({ hR: [0.02, 1.5, 0.85], hL: [0.25, 1.15, -0.1], sp: 0.35, hy: -0.35, sy: -0.2, peR: [-1, 0, 0], hip: [0, -0.12, 0.08], fR: [-0.16, 0.12, -0.32], fpR: 0.6 }),
    bite: P({ hip: [0, -0.22, 0.12], sp: 0.7, hdp: -0.55, hL: [0.2, 1.05, 0.62], hR: [-0.2, 1.05, 0.62], hy: 0, sy: 0, fR: [-0.15, 0.16, -0.45], fpR: 0.6, peL: [1, 0.3, 0], peR: [-1, 0.3, 0] }),
    biteJerk: P({ hip: [0, -0.24, 0.08], sp: 0.85, hdp: -0.2, hdr: 0.4, hL: [0.24, 0.98, 0.58], hR: [-0.18, 1.0, 0.6], hy: 0.15, sy: 0.1, fR: [-0.15, 0.16, -0.45], fpR: 0.6, peL: [1, 0.3, 0], peR: [-1, 0.3, 0] }),
    crouch: P({ hip: [0, -0.5, -0.05], sp: 0.55, hp: 0.25, hdp: -0.45, hL: [0.3, 0.75, 0.35], hR: [-0.3, 0.75, 0.3], fL: [0.2, 0.084, 0.25], fR: [-0.2, 0.084, -0.15], pkL: [0.4, 0, 1], pkR: [-0.4, 0, 1], hy: 0, sy: 0 }),
    dropkick: P({ hip: [0, 0.05, -0.15], sp: -0.55, hp: -0.35, hdp: 0.25, hL: [0.35, 1.15, -0.35], hR: [-0.35, 1.15, -0.35], peL: [1, 0, 0], peR: [-1, 0, 0],
      fL: [0.1, 1.05, 0.78], fR: [-0.1, 1.0, 0.8], pkL: [0, 1, 0.2], pkR: [0, 1, 0.2], fpL: -0.4, fpR: -0.4, hy: 0, sy: 0 }),
    tuck: P({ hip: [0, 0.1, -0.05], sp: 0.4, hdp: 0.2, fL: [0.12, 0.75, 0.25], fR: [-0.12, 0.72, 0.2], pkL: [0, 1, 0.6], pkR: [0, 1, 0.6], hL: [0.3, 1.5, 0.3], hR: [-0.3, 1.5, 0.3], hy: 0, sy: 0 }),
  };
  return PZ;
}

export default {
  frame(k) {
    const T = k.THREE, el = k.el, d = k.dirx, A = k.A, V = k.V, st = k.st, Z = poses(k);
    const dt = Math.min(0.05, Math.max(0, (el - (st.lastEl ?? el)) / 1000)); st.lastEl = el;
    const head = k.bone(V, 'Head'), neck = k.bone(V, 'Neck'), s1 = k.bone(V, 'Spine1'), s2 = k.bone(V, 'Spine2');
    const mouth = head.clone().add(k.v3(-d * 0.11, -0.04, 0));
    const ahead = k.bone(A, 'Head');
    const mid = (A.x + V.x) / 2;
    let ap, vp, ak = 34, vk = 28, adx = 0, ady = 0, vdx = 0, vdy = 0, cam;
    const shot = (id, pos, look) => { const cut = st.shot !== id; st.shot = id; return { pos, look, cut }; };

    // ---------- замедление ----------
    let slow = 1;
    if (el < 350) slow = 1; else if (el < 1900) slow = 0.4;
    else if (el < 2800) slow = 0.2; else if (el < 3300) slow = 0.35; else if (el < 4000) slow = 0.22;
    else if (el < 5000) slow = 0.2; else if (el < 5400) slow = 0.45; else if (el < 6150) slow = 0.25 + 0.75 * sm(k.seg(5600, 6150)); else slow = 1;
    k.slow(slow);

    // ---------- стая крыс ----------
    if (!st.rats) {
      st.rats = [];
      for (let i = 0; i < NR; i++) {
        const r = k.track(makeRat(T)); const side = i % 3 === 0 ? -d : d;   // большинство бегут из-за спины Крысачела
        r.position.set(A.x - side * k.rnd(0.8, 2.4), 0, k.rnd(-0.6, 1.2));
        r.scale.setScalar(k.rnd(1.4, 1.8));
        st.rats.push({ r, sx: r.position.x, sz: r.position.z, delay: k.rnd(0, 380), b: BONES[i], a: k.rnd(-0.7, 1.0), up: k.rnd(-0.06, 0.06), ph: k.rnd(0, 6),
          rad: (/Arm|Leg|UpLeg/.test(BONES[i]) ? 0.11 : 0.2) * (V.char === 'fat' ? 1.35 : 1), v: null });
      }
    }
    for (const s of st.rats) {
      const r = s.r, t0 = 300 + s.delay;
      if (el < t0) { r.visible = false; continue; }
      r.visible = true;
      if (el < 5450) {
        const bp = k.bone(V, s.b);
        const on = bp.clone().add(k.v3(-d * Math.cos(s.a) * s.rad, s.up, Math.sin(s.a) * s.rad));
        const foot = k.v3(V.x - d * 0.25 * Math.cos(s.a), 0, Math.sin(s.a) * 0.35);
        const run = k.seg(t0, t0 + 650), climb = k.seg(t0 + 650, t0 + 1050);
        if (climb <= 0) {
          r.position.set(s.sx + (foot.x - s.sx) * run, Math.abs(Math.sin(el * 0.05 + s.ph)) * 0.025, s.sz + (foot.z - s.sz) * run);
          r.rotation.set(0, Math.atan2(foot.x - s.sx, foot.z - s.sz), 0);
        } else {
          r.position.copy(foot).lerp(on, sm(climb));
          const gn = Math.sin(el * 0.06 + s.ph);   // грызёт: дёргает головой
          r.rotation.set(-1.25 * sm(climb) + gn * 0.15, Math.atan2(bp.x - on.x, bp.z - on.z), gn * 0.35);
          r.position.x += gn * 0.008;
        }
      } else {   // разлетаются от удара и разбегаются
        if (!s.v) { s.v = k.v3(k.rnd(-1, 1) * 2.5 + d * k.rnd(0.5, 2.5), k.rnd(1.5, 4), k.rnd(-1.5, 1.5)); s.w = k.rnd(-12, 12); }
        if (r.position.y > 0.001 || s.v.y > 0) {
          s.v.y -= 9.8 * dt; r.position.addScaledVector(s.v, dt); r.rotation.x += s.w * dt; r.rotation.z += s.w * 0.7 * dt;
          if (r.position.y <= 0) { r.position.y = 0; s.v.set(Math.sign(s.v.x || 1) * k.rnd(3, 5), 0, s.v.z); r.rotation.set(0, Math.sign(s.v.x) * Math.PI / 2, 0); }
        } else { r.position.x += s.v.x * dt; r.position.z += s.v.z * 0.3 * dt; r.position.y = Math.abs(Math.sin(el * 0.06 + s.ph)) * 0.02; }
      }
    }
    // писк и кровь от укусов
    if (el > 900 && el < 5400 && el - (st.sq || 0) > 240) {
      st.sq = el; k.sfx('squeak');
      const s = st.rats[Math.floor(Math.random() * NR)];
      if (s.r.visible && el > 1200) k.blood(s.r.position.clone(), k.v3(-d * 0.6, 0.3, k.rnd(-0.5, 0.5)), 8, 1.6, 0.8);
    }

    // ---------- хвост-кнут ----------
    if (!st.tail) {
      st.tail = [];
      const a = assets(T);
      for (let i = 0; i < NT; i++) { const m = k.track(new T.Mesh(a.seg, a.tailM)); m.visible = false; st.tail.push(m); }
    }
    const tailOn = el > 1700 && el < 2950;
    const orig = A.rig.ratTail && A.rig.ratTail.children[0];
    if (orig) orig.visible = !tailOn;
    if (tailOn) {
      const hips = k.bone(A, 'Hips');
      const R = hips.clone().add(k.v3(-d * 0.1 * Math.cos(1.6), -0.05, -0.1));
      const rest = R.clone().add(k.v3(-d * 0.55, -0.35, -0.2));
      const wind = R.clone().add(k.v3(-d * 0.45, 1.25, 0.15));
      const pts = [];
      const bez = (a, c, b, u) => a.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(c, 2 * (1 - u) * u).addScaledVector(b, u * u);
      const coil = (j, n) => { const th = (j / n) * Math.PI * 1.8 + el * 0.004; return neck.clone().add(k.v3(Math.cos(th) * 0.075, 0.01 - j * 0.012, Math.sin(th) * 0.075)); };
      if (el < 1980) {   // замах: хвост поднимается за спину
        const u = sm(k.seg(1700, 1980)), tip = rest.clone().lerp(wind, u);
        const C = R.clone().lerp(tip, 0.5).add(k.v3(-d * 0.2, 0.25 * u, 0));
        for (let i = 0; i <= NT; i++) pts.push(bez(R, C, tip, i / NT));
      } else if (el < 2060) {   // хлёст через голову к шее
        const u = k.seg(1980, 2060), tip = wind.clone().lerp(neck, u * u);
        const C = k.v3(A.x + d * 0.2, 2.5, 0.25);
        for (let i = 0; i <= NT; i++) pts.push(bez(R, C, tip, i / NT));
      } else if (el < 2720) {   // обвил шею и тянет
        const yank = el > 2450 ? Math.min(1, (el - 2450) / 120) : 0;
        const c0 = coil(0, 5), C = k.v3(mid, 1.95 - yank * 0.25, 0.2);
        const n1 = NT - 5;
        for (let i = 0; i <= n1; i++) pts.push(bez(R, C, c0, i / n1));
        for (let j = 1; j <= 5; j++) pts.push(coil(j, 5));
      } else {   // возвращается
        const u = sm(k.seg(2720, 2950)), tip = neck.clone().lerp(rest, u);
        const C = k.v3(mid, 1.9, 0.2).lerp(R.clone().lerp(rest, 0.5), u);
        for (let i = 0; i <= NT; i++) pts.push(bez(R, C, tip, i / NT));
      }
      for (let i = 0; i < NT; i++) {
        const m = st.tail[i], a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
        m.visible = len > 0.002;
        m.position.lerpVectors(a, b, 0.5);
        m.quaternion.setFromUnitVectors(k.v3(0, 1, 0), b.clone().sub(a).normalize());
        const rr = 0.02 * (1 - i / NT) + 0.005;
        m.scale.set(rr, len * 1.08, rr);
      }
    } else if (st.tail[0].visible) for (const m of st.tail) m.visible = false;

    // ---------- сыр ----------
    if (el > 2950 && !st.cheese) {
      const o = k.fx.makeProj('cheese'); st.cheese = k.track(o.g); o.g.scale.setScalar(1.7); o.g.visible = false;
    }
    if (st.cheese) {
      const c = st.cheese, hand = k.bone(A, 'RightHand');
      if (el < 3120) { c.visible = el > 2960; c.position.copy(hand); c.rotation.set(0, 0, 0); }
      else if (el < 3420) {   // полёт в замедлении
        const u = k.seg(3120, 3420); c.visible = true;
        c.position.copy(hand).lerp(mouth, u); c.position.y += Math.sin(u * Math.PI) * 0.18;
        c.rotation.x += 0.12; c.rotation.z += 0.08;
        if (Math.random() < 0.5) k.fx.spark(c.position, '#ffd050', 2, 0.6, 0.3, 1);
      } else if (el < 5450) {   // торчит в зубах
        c.position.copy(mouth).add(k.v3(-d * 0.04, 0, 0)); c.rotation.set(0.3, 0, d * 1.2);
      } else {   // вылетает от удара
        if (!st.cv) st.cv = k.v3(-d * 2.5, 3.5, 1.2);
        st.cv.y -= 9.8 * dt; c.position.addScaledVector(st.cv, dt); c.rotation.x += 15 * dt;
        if (c.position.y < 0.05) { c.position.y = 0.05; st.cv.set(0, 0, 0); }
      }
    }

    // ---------- поза атакующего ----------
    if (el < 380) ap = k.P({}, Z.whistle);
    else if (el < 1100) ap = Z.summon;
    else if (el < 1700) ap = victoryPose('rat', el / 1000);   // потирает лапки
    else if (el < 1980) { ap = Z.whipWind; ak = 45; }
    else if (el < 2750) { ap = Z.whipLash; ak = 60; adx = d * 0.05; }
    else if (el < 3050) { ap = Z.throwUp; ak = 50; }
    else if (el < 3700) { ap = Z.throwOut; ak = 60; }
    else if (el < 4950) {
      const ph = (el - 3950) % 330;
      ap = el < 3950 ? Z.bite : (ph < 160 ? Z.biteJerk : Z.bite); ak = 60;
      adx = d * 0.42 * sm(k.seg(3700, 3900));
    } else if (el < 5200) { ap = Z.crouch; ak = 55; adx = d * (0.42 - 0.62 * sm(k.seg(4950, 5150))); }
    else if (el < 5450) {   // прыжок
      const u = k.seg(5200, 5450); ap = u < 0.5 ? Z.tuck : Z.dropkick; ak = 60;
      adx = d * (-0.2 + 0.45 * u); ady = Math.sin(u * Math.PI * 0.62) * 0.75;
    } else if (el < 5900) {   // отскок после удара
      const u = k.seg(5450, 5900); ap = u < 0.35 ? Z.dropkick : Z.tuck; ak = 50;
      adx = d * 0.25 * (1 - u); ady = Math.max(0, 0.68 * (1 - u) + Math.sin(u * Math.PI) * 0.25);
    } else { ap = el < 6100 ? Z.crouch : victoryPose('rat', el / 1000); ak = 30; }

    // ---------- поза жертвы ----------
    const fl = el / 1000;
    if (el < 700) { vp = k.POSE.hitHigh; }
    else if (el < 1950) {   // отбивается от крыс
      vp = k.P({ hL: [0.32 + 0.1 * Math.sin(fl * 9), 1.45 + 0.25 * Math.sin(fl * 7), 0.35], hR: [-0.3 + 0.1 * Math.sin(fl * 8 + 1), 1.2 + 0.3 * Math.sin(fl * 6 + 2), 0.3],
        sp: 0.1 + 0.15 * Math.sin(fl * 5), hdp: 0.25 * Math.sin(fl * 6.5), hdr: 0.25 * Math.sin(fl * 4), ry: 0.25 * Math.sin(fl * 3), hip: [0.04 * Math.sin(fl * 5), -0.12, 0], hy: 0, sy: 0 });
    } else if (el < 2900) {   // хвост на шее: тянется к горлу, после рывка голова набок
      const br = el > 2460;
      vp = k.P({ hL: [0.08, 1.52, 0.12], hR: [-0.08, 1.5, 0.12], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], sp: br ? 0.35 : -0.25, hdp: br ? 0.5 : -0.5, hdr: br ? 0.9 : 0.1, hdy: br ? 0.4 : 0, hip: [0, -0.08, br ? 0.12 : 0], hy: 0, sy: 0 });
      vk = br ? 60 : 30;
    } else if (el < 3420) vp = k.P({}, dizzyPose(fl));
    else if (el < 3950) {   // сыр в зубах: голову запрокинуло
      vp = k.P({ hdp: -0.9, sp: -0.45, hp: -0.12, hip: [0, -0.08, -0.15], hL: [0.3, 1.25, 0.05], hR: [-0.3, 1.2, 0.0], hy: 0, sy: 0 }); vk = 60;
    } else if (el < 4950) {   // кусают рёбра: корчится
      const j = Math.sin(el * 0.03);
      vp = k.P({ sp: 0.45 + 0.1 * j, hdp: -0.3 + 0.1 * j, hr: 0.15 * j, hL: [0.2, 1.05, 0.25], hR: [-0.15, 1.1, 0.3], hip: [0, -0.18, -0.06], hy: 0, sy: 0 }); vk = 45;
    } else if (el < 5450) vp = k.P({}, dizzyPose(fl));
    else {   // полёт
      const u = k.seg(5450, 6050);
      vp = u < 0.85 ? k.POSE.airhit : k.POSE.down; vk = u < 0.85 ? 50 : 20;
      vdx = d * 0.8 * (1 - Math.pow(1 - u, 2.2));
      vdy = Math.sin(Math.min(1, u) * Math.PI) * 0.75 * (1 - u * 0.3);
      if (el > 6050) vp = k.POSE.down;
    }

    // ---------- события ----------
    k.at(0, 'start', () => { k.sfx('whooshBig'); k.zoomFx(0.6); });
    k.at(120, 'whistle', () => { k.sfx('squeak'); setTimeout(() => k.sfx('squeak'), 120); k.smallText('ФЬЮЮТЬ!', '#d8d0c0', 700); });
    k.at(350, 'slowin', () => { k.sfx('slowin'); k.desat(1500); k.chroma(0.02); });
    k.at(600, 'swarm', () => { k.smallText('КРЫСЫ!', '#c0a080', 900); k.fx.dust(k.v3(A.x, 0.05, 0), 14, '#5a4a40', 0.8, 1.8); });
    k.at(1250, 'gnaw1', () => { k.hurt(); k.sfx('bite'); k.blood(s2, k.v3(-d, 0.4, 0.3), 30, 2.5, 1); });
    k.at(1600, 'gnaw2', () => { k.sfx('bite'); k.blood(k.bone(V, 'LeftArm'), k.v3(-d, 0.5, 0.4), 25, 2.2, 1); k.fx.mist(s1, 4, '#6a0000', 0.4); });
    k.at(1980, 'lash', () => { k.sfx('whooshBig'); k.play('hit', 1.3, 0.8); k.fx.streak(neck, '#ffd0d0', 16, 5, 0.25, 2, 0.05); k.shake(0.2); k.smallText('ХЛЫСЬ!', '#e8a0a8', 700); });
    k.at(2060, 'wrap', () => { k.hit(neck, '#e8a0a8', 0.8); k.hurt(); k.sfx('slowin'); });
    k.at(2080, 'xrNeck', () => k.xray('Neck', 900, 'ШЕЯ!'));
    k.at(2460, 'neckBreak', () => { k.crunch(neck, 3); k.blood(neck, k.v3(-d * 0.5, 0.8, 0), 60, 3, 1.2); k.fx.fountain(neck, 8); k.redFlash(0.6); });
    k.at(3120, 'throw', () => { k.sfx('whooshBig'); k.smallText('СЫР!', '#ffd040', 700); });
    k.at(3420, 'cheeseHit', () => {
      k.hit(mouth, '#ffd040', 1.1); k.fx.spark(mouth, '#ffd050', 40, 3, 0.6, 3); k.fx.gib(mouth, '#7a0000', 3);
      k.crunch(mouth, 2); k.hurt(); k.blood(mouth, k.v3(-d, 0.6, 0), 50, 3, 1);
    });
    k.at(3440, 'xrJaw', () => k.xray('Head', 640, 'ЧЕЛЮСТЬ!'));
    k.at(3700, 'jawBreak', () => { k.crunch(mouth, 2); k.fx.mist(mouth, 5, '#7a0000', 0.5); });
    k.at(3960, 'bite1', () => { k.sfx('bite'); k.blood(s1, k.v3(-d, 0.3, 0.4), 40, 2.8, 1); k.hurt(); k.shake(0.15); });
    k.at(4000, 'xrRibs', () => k.xray('Spine1', 1000, 'РЁБРА!'));
    k.at(4290, 'bite2', () => { k.sfx('bite'); k.blood(s1, k.v3(-d, 0.5, -0.3), 40, 3, 1); });
    k.at(4420, 'ribBreak', () => { k.crunch(s1, 3); k.fx.gib(s1, '#7a0000', 4); k.blood(s1, k.v3(-d, 0.3, 0.3), 70, 3.5, 1.3); k.redFlash(0.6); k.hurt(); });
    k.at(4620, 'bite3', () => { k.sfx('bite'); k.crunch(null, 1); k.blood(s1, k.v3(-d, 0.6, 0), 30, 2.5, 1); });
    k.at(4960, 'crouch', () => { k.sfx('squeak'); k.sfx('dash'); });
    k.at(5200, 'jump', () => { k.sfx('whooshBig'); k.fx.dust(k.v3(A.x, 0.05, 0), 16, '#7a6a60', 0.9, 2); });
    k.at(5450, 'final', () => {
      const p = s2.clone();
      k.hit(p, '#ffd040', 2.2); k.crunch(p, 2); k.sfx('boom'); k.sfx('slam');
      k.fx.ring(p, '#ffe0a0', 'x', 2.8, 0.5, 0.08); k.fx.gib(p, '#7a0000', 6);
      k.blood(p, k.v3(d, 0.6, 0), 120, 4.5, 1.3); k.blood(head, k.v3(d, 1, 0), 60, 3.5, 1.2);
      k.shake(0.55); k.chroma(0.04); k.whiteFlash(0.5); k.redFlash(0.8); k.zoomFx(0.9);
      k.smallText('В КРЫСИНУЮ НОРУ!', '#ffd040', 1300); k.hurt();
      for (let i = 0; i < 3; i++) setTimeout(() => k.sfx('squeak'), i * 90);
    });
    k.at(6020, 'land', () => { k.sfx('thud'); k.fx.dust(k.v3(V.x + d * 0.8, 0.05, 0), 20, '#7a6a60', 1, 2.2); k.shake(0.25); k.blood(k.v3(V.x + d * 0.8, 0.2, 0), k.v3(0, 0.5, 0), 30, 2, 1); });
    k.at(6150, 'laugh', () => { k.sfx('squeak'); });
    // плавный переход в бой: смещение жертвы переносим в её позицию
    if (el >= 6420) { k.at(6420, 'xfer', () => { V.x += d * 0.8; }); vdx = 0; vdy = 0; }

    // ---------- камера ----------
    if (el < 380) {   // крупно морда Крысачела: свистит
      cam = shot('c0', k.v3(A.x + d * 0.85, ahead.y + 0.02, 1.45), ahead.clone().add(k.v3(0, -0.04, 0)));
    } else if (el < 1100) {   // с уровня пола: стая бежит на жертву
      const u = k.seg(380, 1100);
      cam = shot('c1', k.v3(A.x - d * (0.4 - u * 0.5), 0.25 + u * 0.25, 2.4 - u * 0.4), k.v3(V.x - d * 0.4, 0.4 + u * 0.55, 0));
    } else if (el < 1700) {   // крысы на жертве
      const u = k.seg(1100, 1700);
      cam = shot('c2', k.v3(V.x - d * 1.1, 1.25, 2.3 - u * 0.5), k.v3(V.x, 1.1, 0));
    } else if (el < 2060) {   // из-за спины: хвост замахивается
      cam = shot('c3', k.v3(A.x - d * 1.6, 1.7, 2.1), k.v3(mid + d * 0.15, 1.45, 0));
    } else if (el < 2950) {   // рентген шеи — облёт вокруг
      const a = 0.35 + 0.6 * k.seg(2060, 2950);
      cam = shot('c4', neck.clone().add(k.v3(-d * Math.sin(a) * 1.5, 0.12, Math.cos(a) * 1.5)), neck.clone().add(k.v3(0, 0.08, 0)));
    } else if (el < 3420) {   // профиль: сыр летит в лицо
      cam = shot('c5', k.v3(mid, head.y + 0.05, 1.5), k.v3(mid + d * 0.15, head.y - 0.05, 0));
    } else if (el < 3960) {   // рентген черепа/челюсти анфас
      cam = shot('c6', head.clone().add(k.v3(-d * 0.8, 0.05, 1.1)), head.clone().add(k.v3(0, -0.03, 0)));
    } else if (el < 4950) {   // рёбра: снизу сбоку, медленный наезд
      const u = k.seg(3960, 4950);
      cam = shot('c7', s1.clone().add(k.v3(-d * (0.7 - u * 0.2), -0.15, 1.9 - u * 0.35)), s1.clone().add(k.v3(-d * 0.1, 0, 0)));
    } else if (el < 5450) {   // общий низкий план: прыжок
      cam = shot('c8', k.v3(mid, 0.5, 4.2), k.v3(mid, 1.3, 0));
    } else if (el < 6200) {   // удар и полёт
      const vx = V.x + vdx;
      cam = shot('c9', k.v3(mid + d * 0.4, 1.6, 5.2), k.v3(vx - d * 0.3, 1.0 + vdy * 0.6, 0));
    } else {   // общий план — мягкий выход в бой
      const sep = Math.abs(A.x - V.x - d * 0.8);
      cam = { pos: k.v3(mid + d * 0.4, 1.85, Math.max(4.3, 3.4 + sep * 0.62)), look: k.v3(mid + d * 0.4, 1.0, 0), cut: false };
    }
    if (el >= 6200) k.slow(1);
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, cam, xcam: false };
  }
};
