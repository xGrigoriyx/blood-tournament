// Смертельный удар «Толстяка»: таран пузом (рёбра) → пощёчины → удушающий захват под мышкой (череп)
// → прыжок «бомбочкой» задом на лежащую жертву (позвоночник, жертва сплющена) → жертва встаёт «блином» → пинок пузом.
// Всё время — от начала смертельного удара, мс (0..6500).

const ARR = ['hip', 'hL', 'hR', 'fL', 'fR', 'peL', 'peR', 'pkL', 'pkR'];
const NUM = ['hp', 'hy', 'hr', 'sp', 'sy', 'sr', 'hdp', 'hdy', 'hdr', 'fpL', 'fpR', 'ru', 'ry', 'rp', 'rr', 'rz', 'pv'];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x) => x * x * (3 - 2 * x);
const eo = (x) => 1 - (1 - x) * (1 - x);          // ease-out
const ei = (x) => x * x;                          // ease-in
const lerp = (a, b, t) => a + (b - a) * t;
function lp(a, b, t) {   // смешивание двух поз
  const r = {};
  for (const k of ARR) { const x = a[k], y = b[k]; r[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
  for (const k of NUM) r[k] = a[k] + (b[k] - a[k]) * t;
  return r;
}

// ---- надписи-спрайты (кэш материалов, чтобы не плодить текстуры) ----
const TXT = new Map();
function textSprite(k, text, color, h = 0.35) {
  const T = k.THREE;
  let mat = TXT.get(text + color);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.font = 'bold 120px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 16; g.strokeStyle = '#1a0a00'; g.strokeText(text, 256, 100);
    g.fillStyle = color; g.fillText(text, 256, 100);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    mat = new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false });
    TXT.set(text + color, mat);
  }
  const s = new T.Sprite(mat); s.geometry.userData.keep = true;
  s.scale.set(h * 512 / 192, h, 1); s.renderOrder = 1200;
  return s;
}
function popText(k, key, text, color, pos, h, life = 900) {
  const s = k.track(textSprite(k, text, color, h)); s.position.copy(pos);
  k.st.texts.push({ s, t0: k.st.el, life, h, base: pos.clone() });
}
function updTexts(k) {
  k.st.texts = k.st.texts.filter(o => {
    const u = (k.st.el - o.t0) / o.life;
    if (u >= 1 || u < 0) { k.untrack(o.s); return false; }
    const dz = k.st.camP ? Math.max(0.35, Math.min(2.2, k.st.camP.distanceTo(o.base) / 2.2)) : 1;
    const pop = dz * (u < 0.15 ? 0.4 + 4 * u : 1 + 0.08 * Math.sin(u * 20));
    o.s.scale.set(o.h * pop * 512 / 192, o.h * pop, 1);
    o.s.position.copy(o.base); o.s.position.y += u * 0.25;
    o.s.material.opacity = u > 0.75 ? (1 - u) * 4 : 1;
    return true;
  });
}

let PZ = null;
function poses(k) {
  if (PZ) return PZ;
  const P = k.P, POSE = k.POSE;
  PZ = {
    laugh: P({ hip: [0, -0.08, -0.04], sp: -0.24, hp: -0.05, hdp: -0.4, hL: [0.3, 1.02, 0.62], hR: [-0.28, 1.0, 0.6], peL: [1, -0.6, 0], peR: [-1, -0.6, 0], hy: 0, sy: 0, fL: [0.24, 0.084, 0.15], fR: [-0.26, 0.084, -0.15], pkL: [0.6, 0, 1], pkR: [-0.6, 0, 1] }),
    slapBase: P({ hip: [0, -0.1, 0.02], sp: 0.08, hy: 0, sy: 0, hdp: -0.1, fL: [0.24, 0.084, 0.28], fR: [-0.26, 0.084, -0.22], hL: [0.3, 1.15, 0.4], hR: [-0.3, 1.15, 0.4], peL: [1, -0.3, 0], peR: [-1, -0.3, 0] }),
    windR: P({ hip: [0, -0.12, -0.03], sp: -0.05, hy: -0.65, sy: -0.3, hdp: -0.15, fL: [0.24, 0.084, 0.28], fR: [-0.26, 0.084, -0.22], hL: [0.3, 1.2, 0.45], hR: [-0.6, 1.65, -0.1], peL: [1, -0.3, 0], peR: [-1, 0.2, -0.4] }),
    hitR: P({ hip: [0, -0.1, 0.08], sp: 0.18, hy: 0.45, sy: 0.25, hdp: 0.0, fL: [0.24, 0.084, 0.3], fR: [-0.26, 0.11, -0.2], fpR: 0.4, hL: [0.3, 1.15, 0.3], hR: [0.25, 1.55, 0.82], peL: [1, -0.3, 0], peR: [-0.4, 0.2, 1] }),
    windL: P({ hip: [0, -0.12, -0.03], sp: -0.05, hy: 0.65, sy: 0.3, hdp: -0.15, fL: [0.24, 0.084, 0.28], fR: [-0.26, 0.084, -0.22], hR: [-0.3, 1.2, 0.45], hL: [0.6, 1.65, -0.1], peR: [-1, -0.3, 0], peL: [1, 0.2, -0.4] }),
    hitL: P({ hip: [0, -0.1, 0.08], sp: 0.18, hy: -0.45, sy: -0.25, hdp: 0.0, fL: [0.24, 0.11, 0.3], fR: [-0.26, 0.084, -0.2], fpL: 0.4, hR: [-0.3, 1.15, 0.3], hL: [-0.25, 1.55, 0.82], peR: [-1, -0.3, 0], peL: [0.4, 0.2, 1] }),
    // захват головы под правую (ближнюю к камере) руку
    lock: P({ hip: [0, -0.14, 0.02], sp: 0.12, hp: -0.05, hy: -0.15, sy: -0.1, hdp: -0.35, hR: [-0.32, 1.12, 0.42], peR: [-1, 0.5, 0.3], hL: [0.2, 1.05, 0.55], peL: [1, -0.6, 0], fL: [0.26, 0.084, 0.25], fR: [-0.28, 0.084, -0.2] }),
    crouch: P({ hip: [0, -0.42, -0.02], sp: 0.4, hp: 0.15, hdp: -0.3, hL: [0.35, 0.75, 0.3], hR: [-0.35, 0.75, 0.3], hy: 0, sy: 0, fL: [0.25, 0.084, 0.2], fR: [-0.25, 0.084, -0.1], pkL: [0.6, 0, 1], pkR: [-0.6, 0, 1] }),
    bomb: P({ sp: 0.35, hdp: -0.2, hL: [0.38, 0.85, 0.55], hR: [-0.38, 0.85, 0.55] }, POSE.bomb),    // колени к груди, руки обхватывают
    bombUp: P({ sp: -0.1, hdp: -0.5, hL: [0.45, 1.9, 0.1], hR: [-0.45, 1.9, 0.1], fL: [0.2, 0.35, 0.3], fR: [-0.2, 0.35, 0.3] }, POSE.bomb),
    sit: P({ hdp: -0.45, sp: -0.25, hL: [0.5, 0.75, 0.2], hR: [-0.5, 0.75, 0.2] }, POSE.sitdown),
    // жертва
    vStun: P({ hip: [0, -0.1, -0.05], sp: 0.12, hdp: 0.15, hL: [0.22, 1.02, 0.22], hR: [-0.22, 1.0, 0.18], peL: [1, -0.6, 0], peR: [-1, -0.6, 0], hy: 0, sy: 0, fL: [0.16, 0.084, 0.12], fR: [-0.16, 0.084, -0.18] }),
    vRam: P({ hip: [0, -0.18, -0.2], sp: 0.75, hp: 0.25, hdp: 0.2, hL: [0.12, 1.0, 0.3], hR: [-0.12, 0.98, 0.28], peL: [1, -0.4, 0], peR: [-1, -0.4, 0], hy: 0, sy: 0, fL: [0.15, 0.13, 0.18], fR: [-0.16, 0.084, -0.35] }),
    vLock: P({ hip: [0, -0.2, -0.1], sp: 1.15, hp: 0.4, hdp: 0.15, hy: 0, sy: 0, hL: [0.3, 0.75, 0.45], hR: [-0.25, 0.95, 0.5], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], fL: [0.18, 0.084, 0.05], fR: [-0.18, 0.084, -0.32], rz: 0.3 }),
    vDown: P({ ry: Math.PI, hdy: 0.3, hL: [0.6, 1.3, 0.1], hR: [-0.6, 1.3, 0.1] }, POSE.down),     // на спине, головой к толстяку
    vFlatDown: P({ ry: Math.PI, hdy: 0, hdp: 0.1, hL: [0.75, 1.25, 0.0], hR: [-0.75, 1.25, 0.0], fL: [0.3, 0.084, 0.05], fR: [-0.3, 0.084, 0.05] }, POSE.down),
    vFlat: P({ hip: [0, -0.02, 0], sp: 0, hdp: 0, hy: 0, sy: 0, hL: [0.55, 1.35, 0], hR: [-0.55, 1.35, 0], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], fL: [0.2, 0.084, 0], fR: [-0.2, 0.084, 0] }),
    vFly: k.POSE.airhit,
  };
  return PZ;
}

// Отладка: window.__fbScrub = мс — «заморозить» постановку на этом кадре (рентген тогда длится 30 с); __fbEl/__fbFrames — текущий кадр
const DBG = typeof window !== 'undefined' ? window : {};
const XR = (k, part, ms, label) => k.xray(part, DBG.__fbScrub != null ? 30000 : ms, label);

export default {
  frame(k) {
    const Z = poses(k), T = k.THREE, st = k.st, d = k.dirx;
    // защита от скачков времени (подвисание вкладки): не больше 400 мс за кадр, без событий «вразнобой»
    const el = DBG.__fbScrub != null ? DBG.__fbScrub : (k.st.el1 = Math.min(k.el, 6700, (k.st.el1 === undefined ? 0 : k.st.el1) + 400));
    DBG.__fbEl = el; DBG.__fbFrames = (DBG.__fbFrames || 0) + 1;
    st.el = el;
    const at = (ms, key, fn) => { if (el >= ms) k.once(key, fn); };
    const seg = (a, b) => cl((el - a) / (b - a));
    const A = k.A, V = k.V;
    if (!st.init) { st.init = true; st.texts = []; st.shot = -1; }
    const X = (o) => A.x + d * o;                       // точка на линии боя, o метров от толстяка к жертве
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    updTexts(k);

    let ap = Z.laugh, vp = Z.vStun, ak = 40, vk = 30, adx = 0, ady = 0, vdx = 0, vdy = 0, vsq = null, slow = 1;
    let cam = null, shot = 0;
    const wob = Math.sin(el * 0.028);

    // ================= 0. Вход: хлопает по пузу, цепь сверкает (0–650) =================
    if (el < 650) {
      ap = k.P({ hL: [0.3, 1.02 + 0.07 * wob, 0.64], hR: [-0.28, 1.0 - 0.07 * wob, 0.62], hdp: -0.4 - 0.08 * Math.abs(wob) }, Z.laugh);
      vp = Z.vStun; slow = 0.32; shot = 0;
      at(0, 'in', () => { k.sfx('slowin'); k.desat(700); k.zoomFx(0.6); k.smallText('ПУЗО К БОЮ!', '#ffc060', 900); });
      for (const [ms, i] of [[120, 0], [330, 1], [520, 2]]) at(ms, 'pat' + i, () => {
        k.play('hit', 0.55, 0.9); k.shake(0.06);
        const b = k.bone(A, 'Spine1'); b.x += d * 0.35; k.fx.ring(b, '#ffd080', 'x', 0.5, 0.25, 0.03);
      });
      if (Math.random() < 0.5) { const n = k.bone(A, 'Neck'); n.x += d * 0.12; n.y -= 0.08; n.z += 0.05; k.fx.glowAt(n.add(v3(k.rnd(-0.08, 0.08), k.rnd(-0.05, 0.05), 0.06)), '#ffe080', 0.25); }
      const u = sm(seg(0, 650));
      cam = { pos: v3(X(lerp(0.62, 0.52, u)), lerp(1.3, 1.4, u), lerp(1.8, 1.45, u)), look: v3(X(0.02), lerp(1.25, 1.42, u), 0) };
    }
    // ================= 1. Таран пузом → рентген рёбер (650–1800) =================
    else if (el < 1800) {
      const tm = el - 650;                                  // 0..: приём belly, удар на 180
      ap = k.seqPose('belly', Math.min(tm * (tm < 180 ? 1 : 0.6) + (tm < 180 ? 0 : 72), 700), {});
      ak = 55;
      adx = d * 0.42 * eo(seg(650, 830));
      vp = el < 830 ? Z.vStun : Z.vRam; vk = el < 900 ? 55 : 28;
      vdx = d * 0.32 * eo(seg(830, 1150));
      slow = el < 830 ? 0.85 : 0.2;
      at(830, 'ram', () => {
        const p = k.bone(V, 'Spine1');
        k.hit(p, '#ffc060', 1.3); k.hurt(); k.sfx('thud'); k.shake(0.45);
        k.fx.ring(p, '#ffe0a0', 'x', 1.4, 0.4, 0.05); k.fx.dust(v3(V.x, 0.05, 0), 10, '#8a7a70', 0.8, 1.6);
        XR(k, 'Spine1', 1000, 'РЁБРА!');
      });
      at(1250, 'ribs', () => { const p = k.bone(V, 'Spine1'); k.crunch(p, 3); k.blood(k.head(V), v3(-d * 0.6, 0.3, 0.3), 45, 3.2, 0.6); });
      at(1420, 'ribs2', () => { k.sfx('crack'); k.hurt(); });
      if (el < 830) {
        shot = 1;
        cam = { pos: v3(X(0.45), 0.6, 2.8), look: v3(X(0.45), 1.0, 0) };
      } else {
        shot = 2;
        const b = k.bone(V, 'Spine1'), u = sm(seg(830, 1800));
        cam = { pos: v3(b.x + d * lerp(0.55, 0.4, u), b.y + 0.12, lerp(1.15, 0.88, u)), look: v3(b.x - d * 0.06, b.y, 0) };
      }
    }
    // ================= 2. Пощёчины: три «леща» (1800–2700) =================
    else if (el < 2700) {
      adx = d * lerp(0.42, 0.5, seg(1800, 1950)); vdx = d * 0.32;
      const S = [[1990, 'R'], [2250, 'L'], [2560, 'R']];
      let i = 0; while (i < 2 && el > S[i][0] + 90) i++;
      const [ti, side] = S[i];
      const wind = side === 'R' ? Z.windR : Z.windL, hit = side === 'R' ? Z.hitR : Z.hitL;
      const w0 = i === 0 ? 1800 : S[i - 1][0] + 90;
      if (el < ti - 45) ap = lp(i === 0 ? Z.slapBase : (S[i - 1][1] === 'R' ? Z.hitR : Z.hitL), wind, sm(cl((el - w0) / Math.max(60, ti - 45 - w0))));
      else if (el < ti) ap = lp(wind, hit, sm((el - (ti - 45)) / 45));
      else ap = hit;
      ak = 60;
      // жертва: голова мотается в сторону удара
      const hs = (si) => (S[si][1] === 'R' ? 1 : -1);
      let hy = 0, hdr = 0, recoil = 0;
      for (let j = 0; j < 3; j++) if (el >= S[j][0]) { const r = (el - S[j][0]); recoil = Math.exp(-r / 260); hy = hs(j) * (0.95 * (j === 2 ? 1.3 : 1)) * (0.4 + 0.6 * recoil); hdr = hs(j) * 0.45 * recoil; }
      vp = k.P({ hdy: hy, hdr, sy: hy * 0.35, hy: hy * 0.15, hdp: 0.05 - 0.2 * recoil, sp: 0.05 }, Z.vStun); vk = 45;
      S.forEach(([t0, s2], j) => at(t0, 'slap' + j, () => {
        const h = k.head(V); h.y -= 0.08;
        k.hit(h, '#ffd0c0', j === 2 ? 1.1 : 0.6); k.play('hit', j === 2 ? 0.7 : 1.15, 1); k.sfx('splat');
        k.fx.spark(h, '#ffffff', j === 2 ? 14 : 7, 3, 0.7, 7);   // зубы
        k.blood(h, v3(0, 0.3, (s2 === 'R' ? -1 : 1) * 0.6), 30, 2.6, 0.8);
        if (j !== 1) k.hurt();
        k.smallText(['ШЛЁП!', 'ШЛЁП-ШЛЁП!', 'ЛЕЩ!!!'][j], '#ffb0a0', 500);
        popText(k, 'sl' + j, ['ШЛЁП!', 'ШЛЁП!', 'ЛЕЩ!'][j], j === 2 ? '#ff5040' : '#ffe0a0', v3(h.x + d * 0.1, h.y + 0.25, 0.3), j === 2 ? 0.28 : 0.18, 700);
      }));
      slow = el > 2560 ? 0.22 : 0.55;
      const h = k.head(V);
      if (el < 2120) { shot = 3; cam = { pos: v3(X(-0.25), 1.85, 0.95), look: v3(h.x, h.y - 0.1, 0) }; }
      else if (el < 2420) { shot = 4; cam = { pos: v3(X(1.75), 1.62, 1.05), look: v3(X(0.65), 1.45, 0) }; }
      else { shot = 5; const u = sm(seg(2420, 2700)), hb = k.bone(V, 'Head'); cam = { pos: v3(hb.x - d * lerp(0.62, 0.5, u), hb.y - 0.02, lerp(0.7, 0.58, u)), look: v3(hb.x, hb.y + 0.02, 0) }; }
    }
    // ================= 3. Захват под мышку и сдавливание → рентген черепа (2700–3750) =================
    else if (el < 3750) {
      adx = d * lerp(0.5, 0.58, sm(seg(2700, 2900)));
      vdx = d * lerp(0.32, 0.22, sm(seg(2700, 2900)));
      const sq = el > 2950 ? Math.sin(el * 0.045) : 0;       // толчки сдавливания
      ap = k.P({ sp: 0.12 + 0.06 * sq, hip: [0, -0.14 - 0.02 * sq, 0.02], hdp: -0.35 - 0.1 * Math.abs(sq) }, Z.lock); ak = 40;
      const fl = Math.sin(el * 0.03);
      vp = k.P({ hL: [0.3 + 0.08 * fl, 0.75 + 0.1 * fl, 0.45], hR: [-0.25, 0.95 - 0.1 * fl, 0.5], fR: [-0.18, 0.084 + 0.12 * Math.max(0, fl), -0.32] }, Z.vLock); vk = 32;
      at(2720, 'grabT', () => { k.sfx('whooshBig'); k.smallText('ПОД МЫШКУ!', '#ffc060', 800); });
      at(2950, 'skullX', () => { XR(k, 'Head', 1000, 'ЧЕРЕП!'); k.hurt(); });
      at(3150, 'sq1', () => { k.play('crunch', 0.7, 0.8); k.shake(0.12); });
      at(3370, 'skull', () => { const h = k.head(V); k.crunch(h, 3); k.blood(h, v3(0, 0.6, 0.4), 50, 3, 0.8); k.redFlash(0.6); });
      at(3560, 'stink', () => {
        const p = k.bone(A, 'RightArm'); k.fx.mist(p, 6, '#9aba3a', 0.7); k.sfx('fart');
        popText(k, 'arom', 'АРОМАТ!', '#b0ff50', v3(p.x, p.y + 0.35, 0.35), 0.18, 800);
      });
      if (el > 3000 && Math.random() < 0.25) { const p = k.bone(A, 'RightArm'); k.fx.mist(p, 1, '#8aaa30', 0.4); }
      slow = el < 2950 ? 0.6 : 0.2;
      const h = k.head(V);
      if (el < 2950) { shot = 6; cam = { pos: v3(X(0.65), 1.3, 2.1), look: v3(X(0.6), 1.1, 0) }; }
      else { shot = 7; const u = sm(seg(2950, 3750)), hb = k.bone(V, 'Head'); cam = { pos: v3(hb.x - d * lerp(0.3, 0.2, u), hb.y + 0.12, lerp(1.2, 0.95, u)), look: v3(hb.x + d * 0.08, hb.y + 0.12, 0) }; }
    }
    // ================= 4. Бросок на спину, прыжок «бомбочкой», пук, приземление задом (3750–5650) =================
    else if (el < 5650) {
      vdx = d * lerp(0.22, 0.75, sm(seg(3750, 4050)));
      vp = Z.vDown; vk = el < 4100 ? 22 : 30;
      if (el < 4000) { ap = k.P({ hR: [-0.2, 0.8, 0.7], hL: [0.2, 0.85, 0.6], sp: 0.5, hdp: 0.1 }, Z.lock); adx = d * 0.58; }
      else if (el < 4180) { ap = Z.crouch; ak = 45; adx = d * 0.58; }
      at(4080, 'thud1', () => { k.sfx('thud'); k.shake(0.15); k.fx.dust(v3(V.x + d * 0.3, 0.05, 0), 8, '#8a7a70', 0.7, 1.2); k.hurt(); });
      // траектория прыжка
      at(4180, 'jump', () => { k.sfx('whooshBig'); k.fx.dust(v3(X(0.58), 0.05, 0), 10, '#8a7a70', 0.8, 1.6); k.smallText('БОМБОЧКА!', '#ffc060', 900); });
      if (el >= 4300 && st.landX === undefined) { const s1 = k.bone(V, 'Spine1'); st.landX = cl((s1.x - A.x) * d + 0.14, 0.62, 0.95); }
      const land = st.landX !== undefined ? st.landX : 0.55;
      if (el >= 4180) {
        if (el < 4600) { const u = eo(seg(4180, 4600)); ady = 2.3 * u; adx = d * lerp(0.58, land, u); ap = lp(Z.bombUp, Z.bomb, sm(seg(4350, 4600))); ak = 40; }
        else if (el < 4760) { const u = seg(4600, 4760); ady = 2.3 + 0.08 * Math.sin(u * Math.PI); adx = d * land; ap = Z.bomb; }
        else if (el < 4900) { const u = ei(seg(4760, 4900)); ady = lerp(2.3, 0.04, u); adx = d * land; ap = lp(Z.bomb, Z.sit, u); ak = 55; }
        else { ady = 0.04 - 0.03 * Math.exp(-(el - 4900) / 120) * Math.cos((el - 4900) * 0.03); adx = d * land; ap = k.P({ hdp: -0.45 - 0.15 * Math.max(0, Math.sin(el * 0.02)) }, Z.sit); ak = 35; }
      }
      // пук в верхней точке
      at(4640, 'fart', () => {
        const p = k.bone(A, 'Hips'); p.y -= 0.15; p.x -= d * 0.1;
        k.sfx('fart'); k.play('fart', 0.7, 1); k.fx.mist(p, 8, '#9aba3a', 0.9); k.fx.mist(p, 4, '#c8d050', 0.6);
        k.smallText('ПУК!', '#b0ff50', 700);
        popText(k, 'puk', 'ПУК!', '#b0ff50', v3(p.x - d * 0.2, p.y - 0.1, 0.4), 0.3, 900);
      });
      // приземление
      at(4900, 'slam', () => {
        const p = k.bone(V, 'Spine1');
        k.sfx('slam'); k.sfx('boom'); k.play('hit', 0.5, 1); k.shake(0.7); k.whiteFlash(0.5); k.chroma(0.04);
        k.fx.ring(v3(p.x, 0.06, 0), '#ffe0b0', 'y', 3.2, 0.55, 0.06); k.fx.dust(v3(p.x, 0.05, 0), 26, '#8a7a70', 1.1, 3);
        k.blood(p, v3(0, 1, 0.3), 70, 4, 1.2); k.hurt();
        XR(k, 'Spine1', 950, 'ПОЗВОНОЧНИК!');
      });
      at(5300, 'spine', () => { const p = k.bone(V, 'Spine1'); k.crunch(p, 3); k.blood(p, v3(0, 1, 0.2), 50, 3, 1); });
      if (el >= 4900) {   // жертва сплющена
        const u = seg(4900, 4960);
        vsq = [lerp(1, 1.3, u), lerp(1, 1.06, u), lerp(1, 0.22, u)];
        vp = Z.vFlatDown; vk = 40;
      }
      slow = el < 4180 ? 0.7 : el < 4600 ? 0.65 : el < 4900 ? 0.35 : 0.18;
      if (el < 4180) { shot = 8; cam = { pos: v3(X(1.55), 0.45, 2.3), look: v3(X(0.6), 0.75, 0) }; }
      else if (el < 4600) { shot = 9; const hb = k.bone(A, 'Hips'); cam = { pos: v3(X(0.9), 0.3, 3.9), look: v3(X(0.6), Math.max(0.9, hb.y - 0.1), 0) }; }
      else if (el < 4900) {    // взгляд жертвы: на неё падает огромный зад
        shot = 10; const hb = k.bone(A, 'Hips'), vh = st.vhead || (st.vhead = k.head(V));
        cam = { pos: v3(vh.x - d * 0.05, 0.3, 0.6), look: v3(hb.x, hb.y, 0) };
      } else {
        shot = 11; const b = k.bone(V, 'Spine1'), u = sm(seg(4900, 5650));
        cam = { pos: v3(b.x - d * lerp(0.75, 0.5, u), lerp(0.8, 0.6, u), lerp(1.55, 1.2, u)), look: v3(b.x, 0.28, 0) };
      }
    }
    // ================= 5. Встаёт «блином», пинок пузом, жертва улетает (5650–6500) =================
    else {
      const land = st.landX !== undefined ? st.landX : 0.55;
      // толстяк встаёт и отходит
      if (el < 5980) { const u = sm(seg(5650, 5900)); ap = lp(Z.sit, Z.laugh, u); adx = d * lerp(land, 0.12, u); ak = 30; }
      else if (el < 6200) { const tm = el - 5980; ap = k.seqPose('belly', Math.min(80 + tm * 1.4, 440), {}); ak = 60; adx = d * lerp(0.12, 0.45, eo(seg(5980, 6090))); }
      else { ap = k.P({ hL: [0.3, 1.02 + 0.07 * wob, 0.64], hR: [-0.28, 1.0 - 0.07 * wob, 0.62] }, Z.laugh); adx = d * lerp(0.45, 0, sm(seg(6200, 6480))); ak = 25; }
      // жертва поднимается плоской, как блин, и пружинит
      if (el < 6090) {
        const u = seg(5700, 5950);
        vp = el < 5700 ? Z.vFlatDown : Z.vFlat; vk = el < 5700 ? 40 : 22;
        const r = Math.max(0, el - 5900);
        const sz = el < 5900 ? 0.22 : 1 - 0.78 * Math.exp(-r / 160) * Math.cos(r * 0.035);
        vsq = [lerp(1.3, 1.08, u), 1, sz];
        vdx = d * lerp(0.75, 0.42, sm(seg(5900, 6080)));
        at(5720, 'peel', () => { k.sfx('squeak'); k.smallText('КАК БЛИН!', '#ffd080', 700); });
        at(5930, 'boing', () => { k.play('squeak', 0.6, 1); });
      } else {
        const u = seg(6090, 6500);
        vdx = d * (0.42 + 0.65 * eo(u)); vdy = 1.35 * Math.sin(u * Math.PI);   // дуга: взлёт и падение к моменту, когда сервер подбросит снова
        if (el > 6500) { const f = 1 - seg(6500, 6700); vdx *= f; vdy *= f; }
        vp = k.P({ rp: -0.9 - 6.283 * eo(u) }, Z.vFly); vk = 45;
        vsq = null;
      }
      at(6090, 'bump', () => {
        const p = k.bone(V, 'Spine1');
        k.hit(p, '#ffc060', 1.8); k.sfx('boom'); k.sfx('thud'); k.hurt(); k.shake(0.6); k.redFlash(0.6);
        k.fx.ring(p, '#ffe0a0', 'x', 2.4, 0.5, 0.06); k.fx.shock(p, 2.5, '#ffd080', 0.45);
        k.crunch(p, 2);
        k.smallText('ПУЗОМ В КОСМОС!', '#ffc060', 1100);
        popText(k, 'boom', 'БАМС!', '#ffc060', v3(p.x, p.y + 0.4, 0.4), 0.32, 700);
      });
      if (el > 6090 && el < 6400 && Math.random() < 0.6) k.blood(k.bone(V, 'Spine1'), v3(-d * 0.3, 0.2, 0), 4, 1.5, 0.5);
      slow = el < 5980 ? 0.6 : el < 6090 ? 0.45 : el < 6230 ? 0.3 : el < 6380 ? lerp(0.3, 1, seg(6230, 6380)) : 1;
      const mid = (A.x + V.x) / 2;
      if (el < 6060) { shot = 12; cam = { pos: v3(X(0.85), 1.35, 3.3), look: v3(X(0.8), 1.1, 0) }; }
      else if (el < 6220) { shot = 13; cam = { pos: v3(X(0.55), 1.25, 2.3), look: v3(X(0.8), 1.15, 0) }; }
      else {   // общий план — мягкий переход в бой
        shot = 14; const u = sm(seg(6220, 6500));
        cam = { pos: v3(lerp(X(0.9), mid, u), lerp(1.75, 1.85, u), lerp(4.2, 5.0, u)), look: v3(lerp(X(1.1), mid, u), lerp(1.45, 1.0, u), 0) };
      }
    }
    k.slow(DBG.__fbScrub != null ? 1 : slow);
    const cut = shot !== st.shot && shot !== 14; st.shot = shot;
    st.camP = cam.pos;
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, vsq, cam: { pos: cam.pos, look: cam.look, cut }, xcam: false };
  }
};
