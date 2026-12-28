// Смертельный удар «Патлатого» (hair, своя Avaturn-модель: зелёный ирокез, очки, юбка):
// вдох → звуковой крик в упор (кольца звука, лопаются перепонки, кровь из ушей) →
// удар головой-ирокезом в лицо (рентген черепа) → вихрь-вертушка с серией ударов (жертву разворачивает спиной) →
// колено в позвоночник (рентген позвоночника) → финальный крик — жертву сносит звуковой волной.

const FZ = typeof location !== 'undefined' ? +(new URLSearchParams(location.search).get('fbfz') || 0) : 0;   // отладка: заморозить на мс
const NR = 7;   // звуковых колец
let AS = null;
function assets(T) {
  if (AS) return AS;
  const keep = (g) => { g.userData.keep = true; return g; };
  const ringMat = () => new T.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  AS = {
    torus: keep(new T.TorusGeometry(1, 0.07, 6, 32)),
    thin: keep(new T.TorusGeometry(1, 0.011, 4, 48)),
    sph: keep(new T.SphereGeometry(1, 10, 8)),
    ringM: Array.from({ length: NR }, ringMat),
    windM: Array.from({ length: 6 }, () => new T.MeshBasicMaterial({ color: '#c8ffd8', transparent: true, opacity: 0.15, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })),
  };
  return AS;
}
const sm = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI, TAU = Math.PI * 2;

export default {
  frame(k) {
    const T = k.THREE, el = (window.__fbfz || FZ) ? Math.min(k.el, window.__fbfz || FZ) : k.el, d = k.dirx, A = k.A, V = k.V, st = k.st, POSE = k.POSE, P = k.P;
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    const kat = (ms, key, fn) => { if (el >= ms) k.once(key, fn); };
    const seg = (a, b) => Math.min(1, Math.max(0, (el - a) / (b - a)));
    if (!st.r0) st.r0 = { el, t: performance.now() };
    const dtR = performance.now() - st.r0.t, rate = window.__fbxr ? 1 / window.__fbxr : dtR > 200 ? Math.min(1.5, Math.max(0.12, (el - st.r0.el) / dtR)) : 1;
    const xray = (part, ms, label) => k.xray(part, ms / rate, label);
    const shot = (key, pos, look) => { const c = { pos, look, cut: st.shot !== key }; st.shot = key; return c; };
    const glide = (key, pos, look) => { st.shot = key; return { pos, look, cut: false }; };
    const bone = (v, n) => k.bone(v, n);

    if (!st.rings) {   // звуковые кольца и вихрь — создаются один раз за постановку
      const as = assets(T);
      st.rings = []; const g = new T.Group(); g.renderOrder = 5;
      for (let i = 0; i < NR; i++) { const m = new T.Mesh(as.torus, as.ringM[i]); m.frustumCulled = false; m.visible = false; g.add(m); st.rings.push(m); }
      k.track(g);
      const w = new T.Group(); st.wind = []; st.windG = w;
      for (let i = 0; i < 6; i++) { const m = new T.Mesh(as.thin, as.windM[i]); m.rotation.x = PI / 2; m.frustumCulled = false; w.add(m); st.wind.push(m); }
      w.visible = false; k.track(w);
    }
    const mid = (A.x + V.x) / 2;
    const mouthA = k.head(A).add(v3(d * 0.12, -0.11, 0.02));
    const headV = k.head(V);
    // звуковые кольца от рта к цели: power — сила (0..1), reach — насколько дальше цели летят
    const sonic = (on, from, to, power, speed, big = 1) => {
      st.rings.forEach((r, i) => {
        if (!on) { r.visible = false; return; }
        const p = ((k.t * speed + i / NR) % 1);
        r.visible = true;
        r.position.lerpVectors(from, to, p);
        r.rotation.set(0, PI / 2, k.t * 3 + i);
        const s = (0.06 + p * 0.32 * big) * (1 + Math.sin(k.t * 50 + i) * 0.06);
        r.scale.set(s, s, s * 0.6);
        r.material.opacity = (1 - p) * 0.75 * power;
      });
    };

    // ---------- замедление ----------
    let slow = 1;
    if (el > 120) slow = 0.35;
    if (el > 600) slow = 0.5;
    if (el > 950 && el < 1250) slow = 0.25;   // перепонки
    if (el > 1250) slow = 0.55;
    if (el > 1650 && el < 2300) slow = 0.2;   // рентген черепа
    if (el > 2300) slow = 0.6;
    if (el > 3800) slow = 0.5;
    if (el > 4250 && el < 4950) slow = 0.2;   // рентген позвоночника
    if (el > 4950) slow = 0.5;
    if (el > 5420 && el < 5650) slow = 0.25;
    if (el > 5650) slow = 0.55;
    if (el > 6150) slow = 1;
    k.slow(slow);

    let ap = POSE.stance, vp = POSE.stance, ak = 30, vk = 26, adx = 0, ady = 0, vdx = 0, vdy = 0, cam = null;
    let vry = 0;                       // разворот жертвы (вихрь крутит её спиной к атакующему)
    let ringsOn = false;

    const INHALE = P({ sp: -0.38, hdp: -0.6, hL: [0.42, 1.12, -0.18], hR: [-0.42, 1.12, -0.18], peL: [1, -0.2, -0.3], peR: [-1, -0.2, -0.3], hip: [0, -0.02, -0.06], hy: 0, sy: 0 }, POSE.stance);
    const SCREAM = P({ sp: 0.42, hdp: -0.05, hy: 0, sy: 0, hip: [0, -0.14, 0.1], hL: [0.5, 0.98, -0.18], hR: [-0.5, 0.98, -0.18], peL: [1, -0.3, -0.2], peR: [-1, -0.3, -0.2], fL: [0.22, 0.084, 0.36], fR: [-0.22, 0.084, -0.36] }, POSE.stance);

    // ================= 1. Вход: вдох, крупно лицо с ирокезом и очками (0–600) =================
    kat(0, 'in', () => { k.sfx('slowin'); k.desat(900); k.zoomFx(0.8); k.smallText('ПАТЛАТЫЙ', '#5aff7a', 900); });
    kat(200, 'inhale', () => { k.play('whooshBig', 0.5, 0.6); k.sfx('heart'); });
    if (el < 600) {
      const s = seg(100, 520);
      ap = el < 100 ? POSE.stance : INHALE; ak = 22;
      vp = P({ sp: 0.05 }, POSE.stance);
      const hA = k.head(A);
      cam = el < 300
        ? shot('s1', v3(A.x + d * 0.7, hA.y - 0.05, 0.85), v3(A.x, hA.y - 0.05, 0))
        : glide('g1', v3(A.x + d * (0.7 - s * 0.15), hA.y + 0.05, 0.85 - s * 0.2), v3(A.x, hA.y - 0.02, 0));
    }

    // ================= 2. Крик в упор — лопаются перепонки (600–1400) =================
    kat(600, 'scr1', () => { k.sfx('scream'); k.play('scream', 0.7, 1); k.smallText('А-А-А-А!!!', '#5aff7a', 900); k.chroma(0.04); k.shake(0.3); });
    kat(800, 'scr1b', () => { k.play('scream', 1.25, 0.8); k.hurt(); });
    kat(1000, 'ears', () => {
      for (const sz of [-1, 1]) {
        const ear = bone(V, 'Head').add(v3(0, 0.07, sz * 0.085));
        k.blood(ear, v3(-d * 0.2, 0.45, sz * 0.55), 32, 2.4, 0.4); k.fx.spark(ear, '#ffffff', 10, 2, 0.25, 2);
        k.fx.streak(ear, '#ff3030', 10, 3, 0.3, 4, 0.04);
      }
      k.sfx('splat'); k.play('crunch', 1.5, 0.7); k.sfx('squeak'); k.hurt(); k.redFlash(0.5);
      k.smallText('ПЕРЕПОНКИ!', '#ff3030', 900);
    });
    if (el >= 600 && el < 1400) {
      adx = d * 0.22; ak = 45;
      ap = P({ hdp: -0.15 + Math.sin(el * 0.08) * 0.03 }, SCREAM);
      ringsOn = true;
            const vib = Math.sin(el * 0.25) * 0.12;   // голову трясёт от звука
      vp = P({ sp: -0.35, hdp: -0.5, hdr: vib, hdy: vib * 0.5, hip: [0, -0.1, -0.12], hL: [0.34 + vib * 0.2, 1.02, 0.12], hR: [-0.34 - vib * 0.2, 0.98, 0.1], peL: [1, -0.3, -0.2], peR: [-1, -0.3, -0.2], fL: [0.14, 0.084, 0.05], fR: [-0.16, 0.084, -0.3] }, POSE.stance);
      vk = 40; vdx = d * 0.06 * Math.sin(el * 0.3);
      // струйки крови из ушей после разрыва
      if (el > 1000 && Math.random() < 0.6) for (const sz of [-1, 1]) k.blood(bone(V, 'Head').add(v3(0, 0.07, sz * 0.085)), v3(0, -0.2, sz * 0.5), 2, 0.8, 0.2);
      if (el < 900) cam = shot('s2', v3(mid + d * 0.05, headV.y - 0.08, 1.5), v3(mid, headV.y - 0.08, 0));
      else {   // крупно ухо жертвы
        const ear = bone(V, 'Head').add(v3(0, 0.07, 0.085));
        cam = shot('s3', v3(ear.x + d * 0.38, ear.y - 0.08, 0.75), v3(ear.x - d * 0.06, ear.y - 0.04, 0.05));
      }
    }

    // ================= 3. Удар головой-ирокезом в лицо — рентген черепа (1400–2350) =================
    kat(1400, 'xrSkull', () => { xray('Head', 1050, 'ЧЕРЕП ТРЕСНУЛ!'); k.desat(1100); });
    kat(1500, 'hbWind', () => k.play('whooshBig', 0.8, 0.8));
    kat(1840, 'headbutt', () => {
      const p = headV.clone().add(v3(-d * 0.08, -0.04, 0));
      k.hit(p, '#5aff7a', 1.2); k.crunch(p, 3); k.hurt(); k.blood(p, v3(d * 0.6, 0.35, -0.15), 60, 3, 0.8);
      k.smallText('ИРОКЕЗОМ!', '#5aff7a', 800); k.redFlash(0.5); k.zoomFx(0.9);
    });
    kat(1990, 'skullCr', () => { k.sfx('crack'); k.play('crunch', 0.75, 1); });
    if (el >= 1400 && el < 2350) {
      const hit = el > 1840;
      adx = d * (hit ? 0.42 : 0.3); ak = hit ? 55 : 35;
      // ухватился за голову жертвы, замах головой назад → удар
      ap = !hit ? P({ sp: -0.3, hdp: -0.7, hy: 0, sy: 0, hip: [0, -0.08, -0.04], hL: [0.14, 1.6, 0.55], hR: [-0.14, 1.6, 0.55], peL: [1, -0.3, 0], peR: [-1, -0.3, 0] }, POSE.stance)
        : P({ sp: 0.55, hdp: 0.7, hy: 0, sy: 0, hip: [0, -0.14, 0.12], hL: [0.14, 1.5, 0.55], hR: [-0.14, 1.5, 0.55], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], fL: [0.2, 0.084, 0.38], fR: [-0.2, 0.084, -0.3], fpR: 0.4 }, POSE.stance);
      vp = !hit ? P({ sp: -0.1, hdp: -0.1, hL: [0.1, 1.55, 0.05], hR: [-0.1, 1.55, 0.05] }, POSE.stance)
        : P({ sp: -0.55, hdp: -0.85, hdr: 0.25, hip: [0, -0.15, -0.15], hL: [0.4, 1.35, -0.1], hR: [-0.38, 1.3, -0.15], peL: [1, -0.2, -0.3], peR: [-1, -0.2, -0.3], fL: [0.14, 0.16, 0.2] }, POSE.stance);
      vk = hit ? 55 : 30;
      if (hit) vdx = d * 0.12 * sm(seg(1840, 2100));
      if (el < 1600) cam = shot('s4', v3(mid, 1.05, 1.05), v3(mid, 1.72, 0));   // снизу между лицами
      else {   // крупно череп жертвы в рентгене, профиль
        const z = 1 - sm(seg(1600, 1900)) * 0.25;
        cam = shot('s5', v3(headV.x + d * 0.5 * z, headV.y - 0.16, 0.95 * z), headV.clone().add(v3(-d * 0.12, -0.1, 0)));
      }
    }

    // ================= 4. Вихрь-вертушка: серия ударов, жертву крутит спиной (2350–3850) =================
    const SP0 = 2400, SP1 = 3800, W = 0.009;           // 2 оборота за 1.4 с
    const HITS = [2574, 2923, 3272, 3621];             // моменты, когда рука/нога смотрит на жертву
    if (el >= 2350 && el < 3850) {
      const sp = Math.max(0, Math.min(el, SP1) - SP0);
      const kickN = HITS.findIndex(h => Math.abs(el - h) < 120);
      ap = P({ ry: -sp * W, sp: -0.05, hdp: -0.1, hy: 0, sy: 0, hip: [0, -0.04 + Math.sin(sp * 0.018) * 0.03, 0],
        hL: [0.68, 1.42, 0.05], hR: [-0.68, 1.38, -0.05], peL: [1, 0.2, 0], peR: [-1, 0.2, 0],
        fL: [0.16, 0.084, 0.12], fR: kickN === 3 ? [-0.05, 1.1, 0.75] : [-0.16, 0.14 + Math.abs(Math.sin(sp * 0.009)) * 0.2, -0.1], pkR: [0, 1, 0.4] }, POSE.stance);
      ak = 60; adx = d * 0.32 * sm(seg(2350, 2600));
      // вихрь вокруг Патлатого
      st.windG.visible = el < 3800;
      st.windG.position.set(A.x + adx, 0, 0);
      st.wind.forEach((m, i) => {
        const r = 0.5 + i * 0.09 + Math.sin(k.t * 7 + i) * 0.06;
        m.position.y = 0.15 + i * 0.32; m.scale.set(r, r, 1); m.rotation.z = k.t * (9 + i * 2) * (i % 2 ? -1 : 1);
        m.rotation.x = PI / 2 + Math.sin(k.t * 5 + i * 1.7) * 0.18; m.rotation.y = Math.cos(k.t * 4 + i) * 0.12;
        m.material.opacity = 0.16 * sm(seg(2350, 2550)) * (1 - seg(3650, 3800)) * (0.7 + Math.sin(k.t * 13 + i * 2) * 0.3);
      });
      if (Math.random() < 0.5) k.fx.dust(v3(A.x + adx + k.rnd(-0.6, 0.6), 0.05, k.rnd(-0.5, 0.5)), 1, '#9aaa90', 0.5, 1.6);
      if (Math.random() < 0.4) k.fx.streak(v3(A.x + adx, 0.6 + Math.random() * 1.2, 0), '#c8ffd8', 2, 5, 0.25, 0, 0.06);
      // жертву бьёт и раскручивает: к концу она спиной
      vry = PI * 3 * sm(seg(2500, 3780));
      const hitNow = HITS.findIndex(h => el >= h && el < h + 200);
      vp = hitNow >= 0 ? P({ ry: vry }, hitNow % 2 ? POSE.hitMid : POSE.hitHigh) : P({ ry: vry, sp: 0.3, hdp: 0.3, hL: [0.3, 1.2, 0.1], hR: [-0.3, 1.2, 0.1] }, POSE.dizzy);
      vk = hitNow >= 0 ? 50 : 35;
      // камера облетает вихрь; на третьем ударе — сверху
      if (el < 3200) {
        const a = -0.9 + seg(2350, 3200) * 1.5;
        cam = el < 2450 ? shot('s6', v3(mid + d * Math.sin(a) * 3.0, 1.3, Math.cos(a) * 3.0), v3(mid, 1.15, 0))
          : glide('g6', v3(mid + d * Math.sin(a) * 3.0, 1.3, Math.cos(a) * 3.0), v3(mid, 1.15, 0));
      } else if (el < 3550) cam = shot('s7', v3(mid - d * 0.2, 3.8, 1.4), v3(mid, 0.6, 0));
      else cam = shot('s8', v3(V.x + d * 0.9, 1.25, 1.6), v3(lerp(A.x, V.x, 0.6), 1.2, 0));
    } else st.windG.visible = false;
    kat(2380, 'spinS', () => { k.play('whooshBig', 0.6, 1); k.smallText('ВИХРЬ!', '#5aff7a', 800); });
    HITS.forEach((h, i) => kat(h, 'sh' + i, () => {
      const p = bone(V, i % 2 ? 'Spine1' : 'Head');
      k.hit(p, '#7dff9a', 0.8 + i * 0.1); k.blood(p, v3(d, 0.4, k.rnd(-0.5, 0.5)), 40, 3.5, 1);
      k.play('whooshBig', 1.2 + i * 0.1, 0.6); if (i % 2 === 0) k.hurt();
      if (i === 3) k.smallText('ВЖУХ!', '#c8ffd8', 500);
    }));

    // ================= 5. Колено в позвоночник — рентген позвоночника (3850–5100) =================
    kat(3850, 'grab', () => { k.sfx('thud'); });
    kat(4110, 'xrSpine', () => { xray('Spine1', 1050, 'ПОЗВОНОЧНИК!'); k.desat(1200); });
    kat(4550, 'knee', () => {
      const p = bone(V, 'Spine1').add(v3(-d * 0.1, -0.05, 0));
      k.hit(p, '#5aff7a', 1.3); k.crunch(p, 3); k.hurt(); k.blood(p, v3(-d * 0.3, 0.7, -0.1), 55, 3, 0.8);
      k.smallText('ХРЯСЬ!', '#ffffff', 700); k.redFlash(0.6); k.zoomFx(0.95); k.shake(0.45);
    });
    kat(4700, 'spineCr', () => { k.sfx('crack'); k.play('crunch', 0.65, 1); });
    kat(4800, 'spineCr2', () => { k.sfx('crunch'); });
    if (el >= 3850 && el < 5100) {
      vry = PI * 3;
      const up = el > 4380, hit = el > 4550;
      adx = d * 0.38; ak = hit ? 60 : 40;
      vdx = -d * 0.12 * sm(seg(3900, 4300));   // притягивает жертву спиной к себе
      // хват за плечи → колено вверх в поясницу
      ap = !up ? P({ hL: [0.16, 1.45, 0.5], hR: [-0.14, 1.45, 0.5], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], sp: 0.05, hy: 0, sy: 0, hdp: 0.15, fR: [-0.16, 0.12, -0.3], hip: [0, -0.06, 0] }, POSE.stance)
        : P({ fR: [-0.04, 0.86, 0.36], pkR: [0, 1, 1], fpR: 0.5, hL: [0.16, 1.32, 0.42], hR: [-0.12, 1.32, 0.42], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], hy: 0.05, sy: 0, sp: hit ? 0.15 : 0.3, hp: 0.06, hip: [0, -0.02, 0.08], hdp: 0.3 }, POSE.stance);
      vp = !hit ? P({ ry: vry, sp: 0.2, hdp: 0.25, hL: [0.25, 1.2, 0.15], hR: [-0.25, 1.2, 0.15] }, POSE.dizzy)
        : el < 4850 ? P({ ry: vry, sp: -0.75, hdp: -0.9, hip: [0, -0.04, 0.12], hL: [0.24, 1.72, 0.08], hR: [-0.24, 1.68, 0.05], peL: [1, 0.2, 0], peR: [-1, 0.2, 0], hy: 0, sy: 0, fL: [0.15, 0.16, 0.1], fR: [-0.15, 0.084, -0.05] }, POSE.stance)
          : P({ ry: vry, sp: 0.6, hdp: 0.7, hdr: 0.3, hL: [0.25, 0.4, 0.3], hR: [-0.25, 0.4, 0.25], peL: [1, -0.6, 0], peR: [-1, -0.6, 0] }, POSE.kneel);
      vk = hit ? 55 : 30;
      if (el < 4110) cam = shot('s9', v3(mid - d * 0.2, 1.3, 2.3), v3(mid, 1.15, 0));
      else {   // крупно поясница/позвоночник сзади-сбоку
        const sp1 = bone(V, 'Spine1'), z = 1 - sm(seg(4110, 4500)) * 0.15;
        cam = shot('s10', v3(sp1.x - d * 0.6 * z, sp1.y + 0.1, 1.0 * z), sp1.clone().add(v3(d * 0.02, 0.02, 0)));
      }
    }

    // ================= 6. Финальный крик — звуковая волна сносит жертву (5100–6500) =================
    kat(5150, 'inhale2', () => { k.play('whooshBig', 0.45, 0.8); });
    kat(5420, 'final', () => {
      const p = bone(V, 'Spine2');
      k.sfx('scream'); k.play('scream', 0.55, 1); k.sfx('boom'); k.sfx('thunder');
      k.hit(p, '#7dff9a', 1.6); k.blood(p, v3(d, 0.5, 0), 120, 5, 1.2);
      for (let i = 0; i < 4; i++) k.fx.ring(mouthA.clone().lerp(p, 0.25 + i * 0.25), '#7dff9a', 'x', 1.2 + i * 0.7, 0.5 + i * 0.1, 0.06);
      k.fx.ring(v3(A.x, 0.05, 0), '#c8ffd8', 'y', 4, 0.6, 0.05); k.fx.dust(v3(V.x, 0.05, 0), 30, '#8a9a80', 1, 3);
      k.fx.shock(p, 3, '#7dff9a', 0.5); k.fx.pulse(p, '#5aff7a', 60);
      k.whiteFlash(0.5); k.shake(0.7); k.chroma(0.05); k.smallText('ЗВУКОВАЯ ВОЛНА!', '#5aff7a', 1300);
      for (const sz of [-1, 1]) k.blood(bone(V, 'Head').add(v3(0, 0.07, sz * 0.085)), v3(d * 0.5, 0.4, sz), 40, 3, 0.6);
    });
    kat(5600, 'fhurt', () => { k.hurt(); k.sfx('crunch'); });
    if (el >= 5100) {
      const back = sm(seg(5100, 5400));
      adx = d * 0.38 * (1 - back);
      ap = el < 5420 ? INHALE : el < 6150 ? P({ hdp: -0.1 + Math.sin(el * 0.09) * 0.04 }, SCREAM) : P({ sp: 0.1, hy: -0.3, hR: [-0.12, 1.95, 0.15], peR: [-1, 0, 0] }, POSE.stance);
      ak = el < 5420 ? 25 : 40;
      if (el >= 5420 && el < 6150) {   // гигантские кольца звука через жертву
        ringsOn = true;
      }
      if (el < 5440) {
        vp = P({ ry: PI * 3, sp: 0.6, hdp: 0.7, hdr: 0.3, hL: [0.25, 0.4, 0.3], hR: [-0.25, 0.4, 0.25], peL: [1, -0.6, 0], peR: [-1, -0.6, 0] }, POSE.kneel);
        vk = 30; vdx = -d * 0.12 * (1 - back);
      } else {
        const f = seg(5440, 6470);
        // взлёт волной: вверх-назад, переворот в воздухе, к 6.5 с — над исходной точкой (дальше — нокдаун сервера)
        const out = f < 0.45 ? sm(f / 0.45) : 1 - sm((f - 0.45) / 0.55) * 0.9;
        vdx = d * 0.85 * out;
        vdy = Math.sin(Math.min(1, f) * PI) * 1.15 + 0.05 * (1 - f);
        vry = PI * 3 + PI * sm(f);
        vp = P({ ry: vry, rp: -0.9 - f * 0.8, pv: 0.95, hL: [0.45, 1.8, -0.1], hR: [-0.42, 1.75, -0.15] }, POSE.airhit);
        vk = 24;
      }
      if (el < 5420) { const hA = k.head(A); cam = shot('s11', v3(hA.x + d * 0.7, hA.y - 0.05, 0.9), v3(hA.x, hA.y - 0.06, 0)); }
      else if (el < 6150) cam = shot('s12', v3(A.x - d * 1.3, 1.0, 2.7), v3(V.x + d * 0.4, 1.45 + vdy * 0.5, 0));
      else cam = glide('g13', v3(mid, 1.85, 4.6), v3(mid, 1.05, 0));
    }

    // кольца: крик в упор (к голове жертвы) или финальная волна (через жертву и дальше)
    if (el < 1400) sonic(ringsOn, mouthA, headV.clone().add(v3(d * 0.1, 0, 0)), 1, 2.2, 0.7);
    else sonic(ringsOn, mouthA, bone(V, 'Spine2').add(v3(d * 1.2, 0, 0)), 0.65, 1.6, 1.8);
    if (el > 6200) k.slow(1);
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, cam, xcam: false };
  }
};
