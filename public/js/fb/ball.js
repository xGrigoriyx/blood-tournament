// Смертельный удар «Бомбардира»: подкат в ноги (рентген колена — нога ломается назад) → набивание мяча
// → удар мячом в лицо с лёту (рентген черепа/челюсти) → «бисиклета» — мяч в грудь (рентген рёбер)
// → пушечный удар: жертва вместе с мячом улетает в ворота, «ГОООЛ!». Время — мс от начала (0..6500).
import { ballTexture } from '../rig.js';

const ARR = ['hip', 'hL', 'hR', 'fL', 'fR', 'peL', 'peR', 'pkL', 'pkR'];
const NUM = ['hp', 'hy', 'hr', 'sp', 'sy', 'sr', 'hdp', 'hdy', 'hdr', 'fpL', 'fpR', 'ru', 'ry', 'rp', 'rr', 'rz', 'pv'];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x) => x * x * (3 - 2 * x);
const eo = (x) => 1 - (1 - x) * (1 - x);
const ei = (x) => x * x;
const lerp = (a, b, t) => a + (b - a) * t;
const bump = (t0, w, el) => Math.exp(-((el - t0) / w) * ((el - t0) / w));   // «колокол» вокруг момента касания
function lp(a, b, t) {
  const r = {};
  for (const k of ARR) { const x = a[k], y = b[k]; r[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
  for (const k of NUM) r[k] = a[k] + (b[k] - a[k]) * t;
  return r;
}

// ---------- общие меши (создаются один раз, геометрии помечены keep, чтобы очистка их не удаляла) ----------
let G = null;
function gear(k) {
  if (G) return G;
  const T = k.THREE;
  const keep = (g) => { g.userData.keep = true; return g; };
  // мяч
  const ball = new T.Mesh(keep(new T.SphereGeometry(0.115, 18, 12)), new T.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
  ball.castShadow = true;
  // осколки кости и трещины для перелома колена (поверх рентгена)
  const boneM = new T.MeshBasicMaterial({ color: '#f4f8ff', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
  const crackM = new T.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
  const knee = new T.Group();
  const shG = keep(new T.ConeGeometry(0.02, 0.11, 6)), crG = keep(new T.BoxGeometry(1, 1, 1));
  const shards = [], cracks = [];
  for (let i = 0; i < 3; i++) { const m = new T.Mesh(shG, boneM); m.renderOrder = 1001; m.frustumCulled = false; knee.add(m); shards.push(m); }
  for (let i = 0; i < 7; i++) { const m = new T.Mesh(crG, crackM); m.renderOrder = 1002; m.frustumCulled = false; knee.add(m); cracks.push({ m, a: i * 0.9 + 0.3, l: 0.04 + (i % 3) * 0.02 }); }
  // ворота с сеткой
  const goal = new T.Group();
  const postM = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, emissive: '#333333' });
  const postG = keep(new T.CylinderGeometry(0.045, 0.045, 1, 10));
  const W = 0.85, H = 1.95, D = 0.75;
  const post = (x, y, z, len, axis) => { const m = new T.Mesh(postG, postM); m.scale.set(1, len, 1); m.position.set(x, y, z); if (axis === 'z') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.z = Math.PI / 2; m.castShadow = true; goal.add(m); return m; };
  post(0, H / 2, -W, H); post(0, H / 2, W, H); post(0, H, 0, 2 * W, 'z');
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g2 = c.getContext('2d'); g2.strokeStyle = 'rgba(255,255,255,0.85)'; g2.lineWidth = 5;
  for (let i = 0; i <= 128; i += 32) { g2.beginPath(); g2.moveTo(i, 0); g2.lineTo(i, 128); g2.stroke(); g2.beginPath(); g2.moveTo(0, i); g2.lineTo(128, i); g2.stroke(); }
  const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(8, 8);
  const netM = new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide, depthWrite: false, alphaTest: 0.1 });
  const netG = keep(new T.PlaneGeometry(1, 1, 6, 6));
  const net = new T.Group(); goal.add(net);
  const plane = (w, h, x, y, z, ry, rx) => { const m = new T.Mesh(netG, netM); m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); net.add(m); return m; };
  plane(2 * W, H, D, H / 2, 0, Math.PI / 2);          // задняя сетка
  plane(D, H, D / 2, H / 2, -W, 0); plane(D, H, D / 2, H / 2, W, 0);   // бока
  plane(D, 2 * W, D / 2, H, 0, Math.PI / 2, Math.PI / 2);              // крыша
  G = { ball, knee, shards, cracks, goal, net };
  return G;
}

// ---------- надписи-спрайты ----------
const TXT = new Map();
function textSprite(k, text, color, h) {
  const T = k.THREE;
  let mat = TXT.get(text + color);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 192;
    const g = c.getContext('2d');
    g.font = 'bold 130px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 18; g.strokeStyle = '#14001a'; g.strokeText(text, 384, 100);
    g.fillStyle = color; g.fillText(text, 384, 100);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    mat = new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false });
    TXT.set(text + color, mat);
  }
  const s = new T.Sprite(mat); s.geometry.userData.keep = true; s.renderOrder = 1200;
  s.scale.set(h * 4, h, 1);
  return s;
}
function popText(k, text, color, pos, h, life = 900) {
  const s = k.track(textSprite(k, text, color, h)); s.position.copy(pos);
  k.st.texts.push({ s, t0: k.st.el, life, h, base: pos.clone() });
}
function updTexts(k) {
  k.st.texts = k.st.texts.filter(o => {
    const u = (k.st.el - o.t0) / o.life;
    if (u >= 1 || u < 0) { k.untrack(o.s); return false; }
    const dz = k.st.camP ? Math.max(0.35, Math.min(2.2, k.st.camP.distanceTo(o.base) / 2.2)) : 1;
    const pop = dz * (u < 0.15 ? 0.4 + 4 * u : 1 + 0.06 * Math.sin(u * 22));
    o.s.scale.set(o.h * pop * 4, o.h * pop, 1);
    o.s.position.copy(o.base); o.s.position.y += u * 0.2;
    o.s.material.opacity = u > 0.75 ? (1 - u) * 4 : 1;
    return true;
  });
}

let PZ = null;
function poses(k) {
  if (PZ) return PZ;
  const P = k.P, POSE = k.POSE;
  PZ = {
    stand: P({ hip: [0, -0.07, 0], sp: 0.1, hL: [0.22, 1.2, 0.25], hR: [-0.2, 1.18, 0.12], fL: [0.15, 0.084, 0.2], fR: [-0.16, 0.084, -0.2], hy: -0.2, sy: 0 }),
    run: P({ sp: 0.45, hip: [0, -0.15, 0.1], hL: [0.25, 1.25, 0.45], hR: [-0.25, 1.1, -0.25], fL: [0.14, 0.25, 0.4], fR: [-0.16, 0.3, -0.42], fpR: 0.8, hy: 0, sy: 0 }),
    getUp: P({ hip: [0, -0.4, 0], sp: 0.35, hL: [0.3, 0.6, 0.35], hR: [-0.3, 0.6, 0.35], fL: [0.18, 0.084, 0.25], fR: [-0.18, 0.084, -0.2], hy: 0, sy: 0 }),
    turnBack: P({ ry: Math.PI, hip: [0, -0.2, 0], sp: 0.2, hdp: -0.5, hL: [0.35, 1.25, 0.1], hR: [-0.35, 1.25, 0.1], fL: [0.17, 0.084, 0.1], fR: [-0.17, 0.084, -0.1], hy: 0, sy: 0 }),
    // «бисиклета»: спиной к жертве, падает назад, ударная нога над головой
    bikeUp: P({ ry: Math.PI, rp: -0.6, pv: 0.95, sp: -0.2, hdp: -0.4, fR: [-0.08, 1.05, 0.55], pkR: [0, 1, 0.3], fL: [0.12, 0.55, 0.35], pkL: [0, 1, 1], hL: [0.5, 1.0, -0.1], hR: [-0.5, 1.0, -0.1], hy: 0, sy: 0 }),
    bikeHit: P({ ry: Math.PI, rp: -1.35, pv: 0.95, sp: -0.25, hdp: -0.2, fR: [-0.05, 1.75, 0.1], pkR: [0, 1, 0], fL: [0.12, 0.75, 0.55], pkL: [0, 1, 1], hL: [0.6, 0.9, -0.05], hR: [-0.6, 0.9, -0.05], hy: 0, sy: 0 }),
    lieBack: P({ ry: Math.PI, hdy: 0 }, POSE.down),
    plane: P({ hip: [0, -0.08, 0], sp: 0.15, hdp: -0.25, hL: [0.8, 1.38, -0.05], hR: [-0.8, 1.38, -0.05], peL: [0, -1, 0], peR: [0, -1, 0], hy: 0, sy: 0, fL: [0.15, 0.084, 0.2], fR: [-0.15, 0.2, -0.3] }),
    // жертва
    vStand: P({ hip: [0, -0.1, -0.03], sp: 0.12, hdp: 0.1, hL: [0.22, 1.15, 0.25], hR: [-0.22, 1.1, 0.2], hy: 0, sy: 0, fL: [0.15, 0.084, 0.25], fR: [-0.16, 0.084, -0.22] }),
    vKnee: P({ hip: [0, -0.4, -0.16], sp: 0.35, hdp: -0.4, hL: [0.35, 1.3, 0.05], hR: [-0.35, 1.25, 0.0], hy: 0, sy: 0, fL: [0.13, 0.084, 0.62], pkL: [0, 0.2, -1], fR: [-0.16, 0.084, -0.3], peL: [1, -0.2, -0.3], peR: [-1, -0.2, -0.3] }),
    vKneel: P({ hip: [0, -0.5, -0.05], sp: 0.3, hdp: 0.15, hL: [0.15, 0.55, 0.42], hR: [-0.12, 0.6, 0.4], hy: 0, sy: 0, fL: [0.14, 0.084, 0.5], pkL: [0, 0.3, -1], fR: [-0.16, 0.06, -0.48], pkR: [0, 0, 1], fpR: -0.6, peL: [1, -0.4, 0], peR: [-1, -0.4, 0] }),
    vFace: P({ hip: [0, -0.48, -0.12], sp: -0.5, hdp: -0.95, hdr: 0.3, hL: [0.45, 1.0, -0.15], hR: [-0.45, 0.95, -0.2], hy: 0, sy: 0, fL: [0.14, 0.084, 0.5], pkL: [0, 0.3, -1], fR: [-0.16, 0.06, -0.48], pkR: [0, 0, 1], fpR: -0.6 }),
    vLimp: P({ hip: [0, -0.16, -0.02], sp: 0.3, hdp: 0.3, hr: 0.15, hL: [0.3, 1.0, 0.2], hR: [-0.25, 1.05, 0.15], hy: 0, sy: 0, fL: [0.18, 0.084, 0.3], pkL: [0, 0.3, -1], fR: [-0.16, 0.084, -0.18] }),
    vChest: P({ hip: [0, -0.12, -0.18], sp: -0.6, hp: -0.2, hdp: -0.7, hL: [0.45, 1.3, -0.25], hR: [-0.45, 1.25, -0.25], peL: [1, 0, -0.5], peR: [-1, 0, -0.5], hy: 0, sy: 0, fL: [0.16, 0.15, 0.3], pkL: [0, 0.3, -1], fR: [-0.16, 0.084, -0.3] }),
    vFly: P({ sp: 0.9, hdp: 0.6, hL: [0.35, 0.9, 0.5], hR: [-0.35, 0.9, 0.5], fL: [0.15, 0.4, 0.5], fR: [-0.15, 0.4, 0.5], pkL: [0, 1, 1], pkR: [0, 1, 1], rp: 0.2, pv: 0.9 }, POSE.airhit),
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
    const g = gear(k);
    if (!st.init) {
      st.init = true; st.texts = []; st.shot = -1;
      k.track(g.ball); g.ball.visible = true; g.ball.scale.setScalar(1);
      g.knee.visible = false; k.track(g.knee);
      g.goal.visible = false; k.track(g.goal);
      st.leg = d > 0 ? 'RightLeg' : 'LeftLeg';          // передняя нога жертвы
    }
    const X = (o) => A.x + d * o;
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    updTexts(k);
    const foot = (n) => k.bone(A, n);

    let ap = Z.stand, vp = Z.vStand, ak = 40, vk = 30, adx = 0, ady = 0, vdx = 0, vdy = 0, slow = 1, cam = null, shot = 0;
    let bp = null;                               // позиция мяча
    const BR = 0.115;

    // ================= 0. Вход: чеканка и мяч в небо (0–700) =================
    if (el < 700) {
      slow = 0.3; shot = 0;
      adx = -d * 0.55 * sm(seg(0, 650));
      const f1 = bump(40, 70, el), f2 = bump(330, 80, el);
      ap = k.P({ fR: [-0.1, 0.084 + 0.28 * f1 + 0.45 * f2, -0.2 + 0.5 * f1 + 0.55 * f2], pkR: [0, 1, 1], fpR: 0.3 * (f1 + f2), sp: 0.15 + 0.1 * f2, hdp: 0.25 - 0.45 * seg(330, 650) }, Z.stand);
      ak = 50;
      // мяч: чеканка от стопы, затем свечка вверх
      const bx = A.x + adx + d * 0.32;
      if (el < 330) { const u = el / 330; bp = v3(bx, 0.32 + 0.75 * 4 * u * (1 - u), 0.06); }
      else { const u = (el - 330) / 1600; bp = v3(bx, 0.32 + 9 * u - 2.4 * u * u, 0.06); }
      at(0, 'in', () => { k.sfx('slowin'); k.desat(700); k.zoomFx(0.6); k.smallText('БОМБАРДИР!', '#ff8fc0', 900); });
      at(40, 'j1', () => k.play('ball', 1.2, 0.7));
      at(330, 'j2', () => { k.play('ball', 0.9, 1); k.sfx('whooshBig'); });
      const u = sm(seg(0, 700));
      cam = { pos: v3(X(lerp(0.75, 0.55, u)), lerp(1.0, 1.25, u), lerp(1.95, 1.7, u)), look: v3(X(-0.3 * u), lerp(0.95, 1.4, u), 0) };
    }
    // ================= 1. Подкат в ноги → рентген колена (700–1900) =================
    else if (el < 1900) {
      // мяч высоко в небе — не виден
      { const u = (el - 330) / 1600; bp = v3(A.x + d * (-0.55 + 0.32), 0.32 + 9 * u - 2.4 * u * u, 0.06); }
      if (el < 830) { ap = Z.run; ak = 45; adx = d * lerp(-0.55, -0.4, seg(700, 830)); }
      else if (el < 1500) {
        const tm = el < 990 ? (el - 830) * 0.6 : 96 + (el - 990) * 0.5;   // приём slide, нога вытянута
        ap = k.seqPose('slide', Math.min(tm, 420), {}); ak = 55;
        adx = d * lerp(-0.4, -0.12, eo(seg(830, 990)));
      } else { ap = lp(k.seqPose('slide', 430, {}), Z.getUp, sm(seg(1500, 1800))); adx = d * lerp(-0.12, 0.05, sm(seg(1550, 1900))); ak = 35; }
      // жертва: колено выгибается назад, затем падает на другое колено
      if (el < 990) vp = Z.vStand;
      else if (el < 1560) { vp = Z.vKnee; vk = el < 1100 ? 55 : 30; }
      else { vp = Z.vKneel; vk = 18; }
      at(830, 'slide', () => { k.sfx('dash'); k.fx.dust(v3(X(-0.3), 0.05, 0), 10, '#8a7a70', 0.7, 1.5); k.smallText('ПОДКАТ!', '#ff8fc0', 700); });
      if (el > 830 && el < 1000 && Math.random() < 0.5) k.fx.dust(foot('Hips').setY(0.05), 2, '#8a7a70', 0.5, 0.8);
      at(990, 'knee', () => {
        const p = k.bone(V, st.leg);
        k.hit(p, '#ffffff', 0.9); k.hurt(); k.shake(0.3);
        XR(k, st.leg, 1000, 'КОЛЕНО!');
      });
      at(1410, 'kneeBreak', () => {
        const p = k.bone(V, st.leg); k.crunch(p, 3); k.blood(p, v3(-d * 0.4, 0.6, 0.4), 45, 2.8, 0.7); k.redFlash(0.5);
        g.knee.visible = true; st.kneeT = el;
      });
      at(1600, 'kneel', () => { k.sfx('thud'); k.hurt(); k.fx.dust(v3(V.x, 0.05, 0), 6, '#8a7a70', 0.6, 1); });
      slow = el < 990 ? 0.8 : el < 1650 ? 0.2 : 0.45;
      if (el < 990) {
        shot = 1; const hx = foot('Hips').x;
        cam = { pos: v3(hx - d * 0.25, 0.32, 1.45), look: v3(X(0.75), 0.4, 0) };
      } else {
        shot = 2; const b = k.bone(V, st.leg), u = sm(seg(990, 1900));
        cam = { pos: v3(b.x - d * lerp(0.8, 0.6, u), b.y + lerp(0.3, 0.2, u), lerp(1.4, 1.1, u)), look: v3(b.x, b.y + 0.05, 0) };
      }
    }
    // ================= 2. Набивание мяча и удар мячом в лицо с лёту → рентген черепа (1900–3700) =================
    else if (el < 3700) {
      adx = d * 0.05;
      vp = el < 2990 ? Z.vKneel : Z.vFace; vk = el < 2990 ? 20 : (el < 3100 ? 55 : 22);
      const bx = X(0.28);
      // точки касания: [время, x, y, высота дуги]
      const C = [[1900, X(-0.23), 4.6, 0], [2080, bx, 0.3, 0], [2280, bx - d * 0.04, 0.62, 0.55], [2480, bx, 0.3, 0.6], [2700, bx, 0.33, 0.65], [2930, X(0.55), 1.02, 0.75]];
      if (el < 2930) {
        let i = 0; while (i < C.length - 2 && el >= C[i + 1][0]) i++;
        const a = C[i], b = C[i + 1], u = (el - a[0]) / (b[0] - a[0]);
        bp = v3(lerp(a[1], b[1], u), lerp(a[2], b[2], i === 0 ? u * u : u) + b[3] * 4 * u * (1 - u), 0.06);
      } else if (el < 2990) {     // летит в лицо
        const h = k.head(V); h.y -= 0.12; const u = (el - 2930) / 60;
        bp = v3(lerp(C[5][1], h.x - d * 0.12, u), lerp(C[5][2], h.y, u), 0.06);
      } else {                     // рикошет вверх-назад
        const u = (el - 2990) / 900; const h0 = st.faceP || (st.faceP = k.head(V));
        bp = v3(lerp(h0.x - d * 0.12, X(0.62), u), h0.y + 3.2 * u - 1.6 * u * u * 0.5, 0.06 + 0.1 * u);
      }
      // ноги атакующего: касания стопой и коленом
      if (el < 2800) {
        const fR = bump(2080, 70, el) + bump(2480, 70, el) + bump(2700, 70, el), kL = bump(2280, 80, el);
        ap = k.P({ fR: [-0.1, 0.084 + 0.3 * fR, -0.2 + 0.55 * fR], pkR: [0, 1, 1], fpR: 0.3 * fR, fL: [0.15, 0.084 + 0.45 * kL, 0.2 + 0.2 * kL], pkL: [0, 1, 1], hdp: 0.4, sp: 0.15, hL: [0.32, 1.15, 0.15], hR: [-0.3, 1.12, 0.05] }, Z.stand);
        ak = 55;
      } else { const tm = el < 2930 ? 110 - (2930 - el) : 110 + (el - 2930) * 0.5; ap = k.seqPose('kick', cl(tm, 0, 500), {}); ak = 60; }
      for (const [t0, n] of [[2080, 'РАЗ!'], [2280, 'ДВА!'], [2480, 'ТРИ!'], [2700, 'ЧЕТЫРЕ!']]) at(t0, 'jg' + t0, () => {
        k.play('ball', 1.1, 0.8); k.fx.spark(bp, '#ffffff', 5, 2, 0.25, 3);
        popText(k, n, '#ff8fc0', v3(bp.x - d * 0.1, bp.y + 0.45, 0.3), 0.13, 500);
      });
      at(1950, 'njuggle', () => k.smallText('НАБИВАЕМ!', '#ff8fc0', 900));
      at(2930, 'volley', () => { k.play('ball', 0.7, 1); k.sfx('whooshBig'); });
      at(2990, 'face', () => {
        const h = k.head(V);
        k.hit(h, '#ffffff', 1.2); k.hurt(); k.sfx('fbhit');
        k.fx.spark(h, '#ffffff', 16, 3.5, 0.8, 7);    // зубы
        k.blood(h, v3(d * 0.8, 0.6, 0.2), 60, 3.5, 0.8);
        XR(k, 'Head', 1000, 'ЧЕЛЮСТЬ!');
      });
      at(3410, 'jaw', () => { const h = k.head(V); k.crunch(h, 3); k.blood(h, v3(d * 0.5, 0.8, 0.3), 45, 3, 0.8); });
      slow = el < 2650 ? 0.55 : el < 2990 ? 0.35 : 0.18;
      if (el < 2650) { shot = 3; const u = sm(seg(1900, 2650)); cam = { pos: v3(X(lerp(0.15, 0.45, u)), lerp(1.0, 0.75, u), lerp(2.3, 1.9, u)), look: v3(X(0.4), lerp(1.2, 0.75, u), 0) }; }
      else if (el < 2990) { shot = 4; const h = st.vh || (st.vh = k.head(V)); cam = { pos: v3(h.x + d * 0.95, h.y + 0.32, 0.78), look: v3(X(0.3), 0.8, 0) }; }
      else { shot = 5; const h = k.bone(V, 'Head'), u = sm(seg(2990, 3700)); cam = { pos: v3(h.x - d * lerp(0.7, 0.5, u), h.y + 0.02, lerp(1.05, 0.82, u)), look: v3(h.x, h.y + 0.03, 0) }; }
    }
    // ================= 3. «Бисиклета» — мяч в грудь → рентген рёбер (3700–5150) =================
    else if (el < 5150) {
      // жертва поднимается, хромает
      if (el < 4330) { vp = el < 3750 ? Z.vFace : Z.vLimp; vk = 14; vdx = d * 0.08 * seg(3750, 4100); }
      else { vp = Z.vChest; vk = el < 4450 ? 50 : 25; vdx = d * lerp(0.08, 0.38, eo(seg(4330, 4700))); }
      // атакующий: разворот спиной, прыжок, удар через себя, падение и подъём
      if (el < 3950) { ap = Z.turnBack; ak = 22; adx = d * lerp(0.05, -0.05, seg(3700, 3950)); }
      else if (el < 4120) { const u = eo(seg(3950, 4120)); ap = lp(Z.turnBack, Z.bikeUp, u); ady = 0.55 * u; adx = -d * 0.05; ak = 45; }
      else if (el < 4330) { const u = sm(seg(4120, 4330)); ap = lp(Z.bikeUp, Z.bikeHit, u); ady = 0.55 + 0.1 * Math.sin(u * Math.PI); adx = -d * 0.05; ak = 50; }
      else if (el < 4600) { const u = seg(4330, 4600); ap = lp(Z.bikeHit, Z.lieBack, u); ady = 0.55 * (1 - u * u); adx = -d * 0.05; ak = 30; }
      else if (el < 4850) { ap = Z.lieBack; adx = -d * 0.05; ak = 30; }
      else { ap = lp(Z.getUp, Z.stand, sm(seg(4980, 5150))); adx = -d * 0.05; ak = 20; }
      at(4600, 'land', () => { k.sfx('thud'); k.fx.dust(v3(X(-0.5), 0.05, 0), 8, '#8a7a70', 0.7, 1.2); });
      at(4850, 'kipup', () => { k.sfx('whooshBig'); k.smallText('ВОТ ЭТО ТЕХНИКА!', '#ff8fc0', 800); });
      // мяч: падает сверху к ударной ноге, затем в грудь, затем отскок к ногам атакующего
      const h0 = st.faceP || k.head(V);
      const air = (u) => v3(lerp(h0.x - d * 0.12, X(0.62), u), h0.y + 3.2 * u - 0.8 * u * u, 0.06 + 0.1 * u);
      if (el < 4330) {
        const u = (el - 2990) / 900;
        const p0 = u < 1 ? air(u) : v3(X(0.62), h0.y + 2.4, 0.16);
        if (el > 3890) {   // ловим ударную ногу
          const w = sm(seg(3890, 4330)), f = foot('RightFoot');
          const fall = v3(lerp(X(0.62), f.x, w), lerp(h0.y + 2.4, f.y + 0.1, w), lerp(0.16, f.z, w));
          bp = fall;
        } else bp = p0;
        if (el >= 4290 && !st.kickP) st.kickP = bp.clone();
      } else if (el < 4400) {
        const s1 = k.bone(V, 'Spine1'), u = (el - 4330) / 70, a = st.kickP || (st.kickP = foot('RightFoot'));
        bp = v3(lerp(a.x, s1.x - d * 0.15, u), lerp(a.y, s1.y, u), lerp(a.z, 0.12, u));
        st.chestP = bp.clone();
      } else {
        const a = st.chestP || k.bone(V, 'Spine1'), u = cl((el - 4400) / 700);
        const y = Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u) * (a.y - BR) + BR;
        bp = v3(lerp(a.x, X(0.55), eo(u)), y, lerp(a.z, 0.06, u));
        at(4633, 'b1', () => k.play('ball', 1, 0.6)); at(4866, 'b2', () => k.play('ball', 1.2, 0.4));
      }
      at(4330, 'chest', () => {
        const p = k.bone(V, 'Spine1');
        k.hit(p, '#ffffff', 1.3); k.play('ball', 0.6, 1); k.hurt(); k.shake(0.4);
        k.fx.ring(p, '#ff8fc0', 'x', 1.4, 0.4, 0.05);
        XR(k, 'Spine1', 1000, 'РЁБРА!');
      });
      at(4750, 'ribs', () => { const p = k.bone(V, 'Spine1'); k.crunch(p, 3); k.blood(k.head(V), v3(d * 0.4, 0.5, 0.3), 50, 3, 0.7); });
      at(3960, 'bjump', () => { k.sfx('whooshBig'); k.smallText('УДАР ЧЕРЕЗ СЕБЯ!', '#ff8fc0', 900); });
      slow = el < 3980 ? 0.6 : el < 4330 ? 0.2 : el < 5000 ? 0.18 : 0.6;
      if (el < 3980) { shot = 6; cam = { pos: v3(X(0.45), 0.55, 3.0), look: v3(X(0.4), 1.35, 0) }; }
      else if (el < 4330) { shot = 7; const u = sm(seg(3980, 4330)); cam = { pos: v3(X(lerp(-0.45, 0.15, u)), 0.85, lerp(1.9, 1.6, u)), look: v3(X(0.05), 1.45, 0) }; }
      else if (el < 5000) { shot = 8; const b = k.bone(V, 'Spine1'), u = sm(seg(4330, 5000)); cam = { pos: v3(b.x - d * lerp(0.6, 0.42, u), b.y + 0.1, lerp(1.2, 0.9, u)), look: v3(b.x - d * 0.04, b.y, 0) }; }
      else { shot = 9; cam = { pos: v3(X(-1.2), 0.45, 1.0), look: v3(X(0.9), 0.8, 0) }; }
    }
    // ================= 4. Пушечный удар: жертва с мячом улетает в ворота — «ГОООЛ!» (5150–6500) =================
    else {
      g.goal.visible = true;
      const gx = X(2.85), gy = -2.0 * (1 - eo(seg(5150, 5500))) - 2.1 * ei(seg(6380, 6680));   // ворота вырастают из-под земли и уходят обратно
      g.goal.position.set(gx, gy, -0.1); g.goal.rotation.y = d > 0 ? 0 : Math.PI;
      // разбег
      if (el < 5300) { ap = Z.stand; adx = d * lerp(-0.05, -0.45, sm(seg(5150, 5300))); ak = 30; }
      else if (el < 5480) { ap = Z.run; adx = d * lerp(-0.45, -0.08, seg(5300, 5480)); ak = 40; }
      else if (el < 5900) { const tm = el - 5480; ap = k.seqPose('ball', Math.min(180 + tm * (tm < 80 ? 1 : 0.45), 590), {}); adx = d * lerp(-0.08, 0.02, seg(5480, 5560)); ak = 60; }
      else { ap = Z.plane; ak = 25; adx = d * 0.02 * (1 - sm(seg(6200, 6480))); }
      // мяч
      const rest = v3(X(0.5), BR, 0.06);
      if (el < 5560) bp = rest;
      else if (el < 5620) { const s1 = k.bone(V, 'Spine'), u = (el - 5560) / 60; bp = v3(lerp(rest.x, s1.x - d * 0.12, u), lerp(BR, s1.y, u), 0.08); }
      else if (el < 6170) { const s1 = k.bone(V, 'Spine'); bp = v3(s1.x - d * 0.1, s1.y, 0.12); }
      else { const u = cl((el - 6170) / 300); const a = st.netP || (st.netP = v3(gx - d * 0.3, 0.95, 0.12)); bp = v3(a.x + d * 0.1 * u, lerp(a.y, BR, u * u) + Math.min(0, gy), 0.12); }
      // жертва
      if (el < 5620) { vp = Z.vLimp; vk = 16; vdx = d * 0.38; }
      else {
        const u = seg(5620, 6170);
        vdx = d * lerp(0.38, 2.55, eo(u)); vdy = 0.85 * Math.sin(Math.min(1, u) * Math.PI) * (1 - 0.3 * u) + (el > 6170 ? -0.05 : 0);
        // сетка пружинит и выплёвывает жертву обратно на арену (к 6500 — почти на месте, где сервер её подхватит)
        if (el > 6170) { const w = seg(6170, 6250), r = seg(6250, 6500); vdx = d * (el < 6250 ? 2.55 + 0.2 * Math.sin(w * Math.PI * 0.5) : lerp(2.75, 0.75, sm(r))); vdy = el < 6250 ? 0.3 : 0.3 + 0.7 * Math.sin(r * Math.PI) - 0.25 * r; }
        if (el > 6500) { const f = 1 - seg(6500, 6700); vdx *= f; vdy *= f; }
        vp = el < 6170 ? Z.vFly : el < 6250 ? k.P({ rp: 0.35 }, Z.vFly) : k.P({ rp: -0.9 - 6.283 * sm(seg(6250, 6500)) }, k.POSE.airhit); vk = el < 5700 ? 55 : 30;
      }
      // сетка прогибается
      const nb = el > 6170 ? Math.exp(-(el - 6170) / 250) * Math.sin((el - 6170) * 0.03) : 0;
      g.net.scale.set(1 + 0.6 * Math.max(0, nb), 1, 1);
      at(5300, 'runup', () => { k.sfx('dash'); k.smallText('ПУШКА!', '#ff8fc0', 700); });
      at(5560, 'cannon', () => { k.sfx('boom'); k.play('ball', 0.5, 1); k.whiteFlash(0.4); k.shake(0.35); k.fx.shock(rest, 1.5, '#ffffff', 0.35); k.fx.dust(v3(rest.x, 0.05, 0), 10, '#8a7a70', 0.7, 2); });
      at(5620, 'gut', () => {
        const p = k.bone(V, 'Spine');
        k.hit(p, '#ff8fc0', 1.8); k.hurt(); k.crunch(p, 2); k.shake(0.55); k.redFlash(0.5);
        k.fx.ring(p, '#ff8fc0', 'x', 2.2, 0.45, 0.06);
      });
      if (el > 5620 && el < 6170 && Math.random() < 0.5) k.blood(k.bone(V, 'Spine1'), v3(-d * 0.5, 0.1, 0), 4, 1.6, 0.4);
      at(6260, 'spit', () => { k.play('squeak', 0.5, 1); k.sfx('whooshBig'); });
      at(6170, 'goal', () => {
        k.sfx('horn'); k.sfx('thud'); k.shake(0.3); k.whiteFlash(0.3);
        k.smallText('ГОООЛ!', '#ff8fc0', 1400);
        popText(k, 'ГОООЛ!', '#ff4fa0', v3(gx - d * 0.6, 1.75, 0.3), 0.4, 1200);
        k.fx.spark(v3(gx, 1.2, 0), '#ff8fc0', 30, 4, 0.8, 2); k.fx.spark(v3(gx, 1.2, 0), '#ffffff', 20, 4, 0.8, 2);
      });
      slow = el < 5480 ? 0.7 : el < 5620 ? 0.2 : el < 6170 ? 0.45 : el < 6380 ? lerp(0.45, 1, seg(6170, 6380)) : 1;
      const mid = (A.x + V.x) / 2;
      if (el < 5480) { shot = 9; const u = sm(seg(5150, 5480)); cam = { pos: v3(X(lerp(-1.25, -1.0, u)), 0.45, lerp(1.0, 0.85, u)), look: v3(X(0.9), 0.8, 0) }; }
      else if (el < 5620) { shot = 10; cam = { pos: v3(X(0.38), 0.24, 0.62), look: v3(X(0.55), 0.22, 0) }; }
      else if (el < 6170) { shot = 11; const s1 = k.bone(V, 'Spine1'); cam = { pos: v3(s1.x - d * 0.55, 1.25, 2.5), look: v3(s1.x, s1.y, 0) }; }
      else {
        shot = 12; const u = sm(seg(6170, 6500));
        cam = { pos: v3(lerp(X(1.5), mid, u), lerp(1.6, 1.85, u), lerp(4.0, 5.2, u)), look: v3(lerp(X(1.9), mid, u), lerp(1.25, 1.0, u), 0) };
      }
    }

    // мяч
    if (bp) { g.ball.position.copy(bp); g.ball.rotation.z -= 0.25 * d; g.ball.rotation.x += 0.07; }
    g.ball.visible = !!bp && el < 6650;
    // осколки кости у колена
    if (g.knee.visible) {
      const u = el - (st.kneeT || el);
      if (u > 560 || !k.xrayOn()) g.knee.visible = false;
      else {
        const kp = k.bone(V, st.leg), s = Math.min(1, u / 90);
        g.knee.position.copy(kp);
        g.shards.forEach((m, i) => { m.position.set(-d * (0.02 + 0.03 * i) * s, (i - 1) * 0.03, 0.05); m.rotation.set(0, 0, (d > 0 ? 1 : -1) * (1.2 + 0.5 * i)); m.scale.setScalar(s); });
        g.cracks.forEach(c => { c.m.position.set(Math.cos(c.a) * 0.05, Math.sin(c.a) * 0.05, 0.06); c.m.rotation.z = c.a; c.m.scale.set(c.l * s, 0.006, 0.006); });
      }
    }
    k.slow(DBG.__fbScrub != null ? 1 : slow);
    const cut = shot !== st.shot && shot !== 12; st.shot = shot;
    st.camP = cam.pos;
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, cam: { pos: cam.pos, look: cam.look, cut }, xcam: false };
  }
};
