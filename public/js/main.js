// «Кровавый турнир» — клиент: 3D-сцена, бойцы, камера, HUD, сеть, добивания
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { loadBase, Rig, LOOKS, ballTexture } from './rig.js';
import { POSE, P, seqPose, mirror, approach, clonePose, walkPose, KEYS, idlePose, walkRate, jumpPose, hitPose, airHitPose, downPose, dizzyPose, victoryPose, styleAttack, springPose, zeroPose } from './poses.js';
import { ArenaHost } from './arenas.js';
import { FX, makeRat } from './fx.js';
import { FB_MODS } from './fb/index.js';
import { initAudio, play, sfx, say, toggleMusic, Snd } from './audio.js';

const $ = id => document.getElementById(id);
const WX = x => (x - 500) * 0.01;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = t => t * t * (3 - 2 * t);
const Q = new URLSearchParams(location.search);

// ================= Рендер =================
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;   // карта теней обновляется вручную (см. shadowEvery)
let shadowEvery = 1, shadowFrame = 0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene();
if (Q.get('stats')) { window.__R = renderer; window.__S = scene; }
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 400);
camera.position.set(0, 2.5, 10);
camera.layers.enable(1);   // слой 1 — частицы: видны в камере, но не в отражении воды
// сглаживание MSAA в цепочке постобработки
const RT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, RT);
composer.addPass(new RenderPass(scene, camera));
// мягкие контактные тени (ambient occlusion)
let gtao = null;
try {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  if (new URLSearchParams(location.search).get('ao')) composer.addPass(gtao);
} catch (e) { gtao = null; }
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.45, 1.0);
composer.addPass(bloom);
// экранные эффекты: хроматическая аберрация, обесцвечивание при нокауте, красный тон, зерно
const post = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, chroma: { value: 0 }, desat: { value: 0 }, tint: { value: new THREE.Color(1, 0, 0) }, tintK: { value: 0 }, time: { value: 0 }, zoom: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float chroma, desat, tintK, time, zoom; uniform vec3 tint; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r = length(d);
      vec3 c = vec3(0.0);
      // радиальное размытие при сильном ударе
      for (int i = 0; i < 4; i++) { float k = 1.0 - zoom * float(i) * 0.012; vec2 uv = 0.5 + d * k;
        vec2 off = d * chroma * r;
        c += vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b); }
      c *= 0.25;
      float g = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(g), desat);
      c = mix(c, c * tint * 1.6, tintK);
      // цветокоррекция: контраст, холодные тени и тёплые света
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.86, 0.95, 1.12), (1.0 - smoothstep(0.0, 0.35, lum)) * 0.35);
      c = mix(c, c * vec3(1.1, 0.98, 0.86), smoothstep(0.45, 1.0, lum) * 0.3);
      c = (c - 0.5) * 1.08 + 0.5;
      c *= 1.0 - smoothstep(0.45, 0.95, r) * 0.35;
      c += (rnd(vUv) - 0.5) * 0.025;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(post);
composer.addPass(new OutputPass());
const PF = { chroma: 0, zoom: 0, desat: 0, desatT: 0, fov: 0 };
function resize() {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
// ---- адаптивное качество: если кадров мало — снижаем нагрузку ----
const QUAL = [
  { pr: 0.7, samples: 0, bloom: false, shadowEvery: 4, water: 3 },
  { pr: 1.0, samples: 2, bloom: true, shadowEvery: 2, water: 2 },
  { pr: Math.min(devicePixelRatio, 1.5), samples: 4, bloom: true, shadowEvery: 1, water: 1 },
];
let qLevel = Q.get('q') != null ? +Q.get('q') : 2, qAcc = 0, qN = 0, qGood = 0, qRaised = false;
function applyQuality() {
  const L = QUAL[qLevel];
  renderer.setPixelRatio(L.pr); for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = L.samples; rt.dispose(); }
  bloom.enabled = L.bloom;
  shadowEvery = L.shadowEvery;   // тени не выключаем (это пересборка всех шейдеров и фриз), а обновляем реже
  arena.waterEvery = L.water;
  resize();
}
function trackQuality(dtRaw) {
  if (Q.get('q') != null || document.hidden || dtRaw > 0.25 || cine || fin) return;   // во время постановок качество не трогаем — без рывков
  qAcc += dtRaw; qN++;
  if (qAcc < 2) return;
  const fps = qN / qAcc; qAcc = 0; qN = 0;
  if (fps < 45 && qLevel > 0) { qLevel--; qGood = 0; applyQuality(); }
  else if (fps > 58 && qLevel < 2 && !qRaised && ++qGood >= 4) { qLevel++; qRaised = true; qGood = 0; applyQuality(); }
}
const arena = new ArenaHost(scene, { forced: Q.get('arena'), canCycle: () => training });   // арены: arenas.js
if (qLevel !== 2) applyQuality();
arena.onThunder = () => {};   // гром в небе без звука
arena.onJet = (j) => { const d = Math.abs(j.x - camLook.x); if (d < 12) play('fire', 1, 0.11 * (1 - d / 14)); };
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.1; }
const fx = new FX(scene);
const fill = new THREE.PointLight('#ffe6d2', 3, 14, 1.2); scene.add(fill);   // мягкий свет от камеры на лица

// ================= Сеть и состояние =================
const socket = io();
let CHARS = {}, myId = null, joined = false, modelsReady = false;
let S = null, recvAt = 0, phase = 'waiting', phaseAt = 0, lastRound = 0;
const F = new Map();               // id -> вид бойца
let fin = null, cine = null, koCam = null, introCam = 0;
let shake = 0, fxTime = 1;   // fxTime < 1 — замедление частиц (смертельный удар)
window.__G = { get S() { return S; }, F, camera, fx };

function now() { return performance.now(); }

socket.on('chars', c => { CHARS = c; buildLobby(); });
socket.on('welcome', d => { myId = d.id; });
socket.on('feed', msg => {
  const box = $('feed'); const d = document.createElement('div'); d.textContent = msg; box.appendChild(d);
  setTimeout(() => d.style.opacity = 0, 5000); setTimeout(() => d.remove(), 6000);
  while (box.children.length > 6) box.firstChild.remove();
});

// прогрев шейдеров: всё, что впервые появляется в добиваниях (кости, рентген, ошмётки, снаряды, машина),
// компилируется заранее — иначе первый смертельный удар/добивание дёргается
setTimeout(async () => {
  try {
    const g = new THREE.Group(); g.position.set(camLook.x, 1, 2); scene.add(g);
    const add = (o) => { g.add(o); return o; };
    add(new THREE.Mesh(XR.cyl, XR.mat)); add(new THREE.Mesh(XR.box, XR.crack));
    add(fx.boneGib('skull')); add(fx.boneGib('long')); add(fx.boneGib('rib'));
    const A = fx.gibAssets(); add(new THREE.Mesh(A.G.organ, A.M.red)); add(new THREE.Mesh(A.G.meat[0], A.M.dark));
    for (const c in LOOKS) if (LOOKS[c].body) add(new THREE.Mesh(A.G.meat[0], fx.meatMat(LOOKS[c].body)));
    for (const m of POO.mat) add(new THREE.Mesh(POO.geo, m));
    for (const k of ['bolt', 'scream', 'spit', 'ball', 'cane', 'cheese', 'rats', 'poo', 'stink']) { try { add(fx.makeProj(k).g); } catch (e) {} }
    const tr = buildPooTruck(); g.add(tr.g);
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
    scene.remove(g);
  } catch (e) { console.warn('warmup', e); }
}, 2500);
let lastQueue = [];
// бабка иногда что-то приговаривает во время боя
let babkaVoiceT = 0, babkaSayAt = 0;
setInterval(() => {
  if (!S || S.phase !== 'fight' || !(S.fighters || []).some(f => f.char === 'babka' && !f.dead)) { babkaSayAt = 0; return; }
  if (!babkaSayAt) babkaSayAt = now() + 4000 + Math.random() * 6000;
  if (now() > babkaSayAt && now() - babkaVoiceT > 1500) { babkaVoiceT = now(); play('babka_say' + (1 + Math.floor(Math.random() * 2)), 1, 1.1); babkaSayAt = now() + 9000 + Math.random() * 10000; }
}, 500);
const _cv1 = new THREE.Vector3(), _cv2 = new THREE.Vector3(), _cv3 = new THREE.Vector3(), _cz = new THREE.Vector3(0, 0, -1);
socket.on('state', s => {
  if (s.queue) lastQueue = s.queue; else s.queue = lastQueue;   // очередь приходит только при изменении
  S = s; recvAt = now();
  arena.sync(s);   // смена арены по серверу и её название в начале раунда
  const enteringIntro = s.phase === 'intro' && phase !== 'intro';
  if (s.phase !== phase) onPhase(s.phase, phase);
  if (s.phase === 'intro' && (s.round !== lastRound || enteringIntro)) newRound(s);   // новый раунд/матч: вернуть головы, видимость и т.п.
  lastRound = s.round;
  syncFighters(s.fighters);
  updateQueue(s);
});

function onPhase(p, prev) {
  phase = p; phaseAt = now();
  if (p === 'intro') introCam = now();
  if (p === 'waiting') { fin = null; cine = null; }
}
function newRound(s) {
  fx.clearGibs();
  if (s.round === 1) fx.clearDecals();
  fin = null; cine = null; koCam = null;
  for (const v of F.values()) { v.rig.resetLook(); v.rig.setVisible(true); }
  setBars(false);
}

// ================= Бойцы =================
function syncFighters(list) {
  if (!modelsReady) return;
  const ids = new Set(list.map(f => f.id));
  for (const [id, v] of F) if (!ids.has(id)) { v.rig.dispose(); F.delete(id); for (const e of ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) fx.removeTrail(id + e); }
  for (const f of list) {
    let v = F.get(f.id);
    if (v && v.char !== f.char) { v.rig.dispose(); F.delete(f.id); v = null; }
    if (!v) {
      v = { id: f.id, char: f.char, rig: new Rig(f.char, scene), cur: clonePose(POSE.stance), x: WX(f.x), y: 0, flash: 0, lastAct: null, walkPh: 0, ov: null };
      F.set(f.id, v);
    }
    if (f.act !== v.lastAct) {
      if (f.act && ['jab', 'cross', 'kick', 'kick2', 'knee', 'elbow', 'jpunch', 'jkick'].includes(f.act)) sfx('whoosh', f.act.includes('kick') ? 0.7 : 1);
      if (f.act && ['spin', 'rh', 'upper', 'sweep', 'kfin', 'over', 'fb'].includes(f.act)) sfx('whooshBig');
      v.lastAct = f.act;
    }
    v.s = f;
  }
}

const tmpPose = {};
const NO_STYLE = new Set(['thrown', 'throw', 'grab', 'teleport']);
function targetPose(v, f, at, t) {
  const pp = now() - phaseAt;
  const tn = now();
  // лежит на полу: запоминаем момент падения (для отскока и вставания)
  const lying = (f.dead && !f.air && f.y <= 3) || (f.down && !f.dead);
  if (lying) { if (!v.downAt) v.downAt = tn; } else v.downAt = 0;
  // приземление после обычного прыжка — короткая амортизация
  if (f.y > 1 && !f.air) v.wasAir = true;
  else if (f.y <= 0 && v.wasAir) { v.wasAir = false; if (!f.air && !f.down && !f.dead && !f.stun) v.landAt = tn; }
  const ti = t + (v.id === myId ? 0 : 0.37);   // чтобы двое одинаковых не качались синхронно
  if (f.dead) {
    if (f.air || f.y > 3) return [airHitPose(-1000, t, false), 7];
    return [downPose(tn - v.downAt, true), 8];
  }
  if ((phase === 'roundEnd' || phase === 'matchEnd') && S.roundWinner === f.id && pp > 600 && !f.air)
    return [victoryPose(v.char, pp / 1000), 7];
  if (phase === 'intro' && pp < 1500) return [POSE.bow, 5];
  if (f.act === 'thrown') return [seqPose('thrown', at, tmpPose), 18];
  if (f.act === 'whirl') {
    const p = P({ hL: [0.62, 1.35, 0.0], hR: [-0.62, 1.35, 0.0], peL: [0, -1, 0], peR: [0, -1, 0], hip: [0, -0.1, 0], hy: 0, sy: 0, sp: 0.1 });
    p.ry = -clamp(at / 700, 0, 1) * 3 * TAU;
    if (v.rig.hairG) v.rig.hairG.rotation.y = 0;
    return [p, 30];
  }
  if (f.act === 'buttslam') return f.leap ? [POSE.bomb, 16] : [P({ hip: [0, -0.4, 0], fL: [0.3, 0.084, 0.15], fR: [-0.3, 0.084, -0.15], sp: 0.3, hy: 0, sy: 0 }, POSE.crouch), 14];
  if (f.act === 'leap') {
    if (f.leap) return [P({ fL: [0.28, 0.45, 0.25], fR: [-0.28, 0.45, -0.1], hL: [0.32, 1.72, 0.3], hR: [-0.32, 1.72, 0.3], peL: [1, 0, 0], peR: [-1, 0, 0], sp: 0.1, hy: 0, sy: 0 }, POSE.air), 14];
    return [P({ hip: [0, -0.42, 0], fL: [0.28, 0.084, 0.15], fR: [-0.28, 0.084, -0.15], sp: 0.35, hy: 0, sy: 0 }, POSE.crouch), 14];
  }
  if (f.act === 'fatality') return [idlePose(v.char, ti), 10];
  if (f.act && KEYS[f.act]) {
    const p = seqPose(f.act, at, tmpPose);
    if (f.y > 2 && !['jpunch', 'jkick'].includes(f.act)) { p.fL[1] += 0.25; p.fR[1] += 0.3; }
    else if (!NO_STYLE.has(f.act)) styleAttack(p, v.char);
    return [p, 40];
  }
  if (f.air) return [airHitPose(f.vy, t, f.react === 'swept'), 9];
  if (f.down) {
    const el = tn - v.downAt;
    return [downPose(el, false), el < 380 ? 12 : 22];
  }
  if (f.dizzy) return [dizzyPose(t), 6];
  if (f.stun && f.react === 'kneel') return [POSE.kneel, f.rt < 150 ? 30 : 14];
  if (f.stun) return [hitPose(f.react, f.rt, f.combo % 2 ? -1 : 1), f.rt < 90 ? 45 : 14];
  if (f.bst || f.block) {
    const p = P({}, f.crouch ? POSE.cblock : POSE.block);
    if (f.bst) { p.hip[2] -= 0.04; p.sp += 0.06; p.hdp += 0.08; }   // удар в блок — вдавливает
    else p.hip[1] += Math.sin(ti * 6) * 0.008;
    return [p, 28];
  }
  if (f.crouch) {
    const p = P({}, POSE.crouch); const br = Math.sin(ti * 2.4);
    p.hip[1] += br * 0.01; p.sp -= br * 0.02; p.hL[1] += br * 0.01; p.hR[1] += br * 0.01;
    return [p, 18];
  }
  if (f.y > 1) {
    const flip = Math.abs(f.vx) > 50 ? (f.vx * f.facing > 0 ? 1 : -1) : 0;
    return [jumpPose(f.vy, flip, clamp((1000 - f.vy) / 2000, 0, 1)), flip ? 40 : 18];
  }
  if (f.dash) return [f.dash > 0 ? POSE.dashF : POSE.dashB, 18];
  if (v.landAt && tn - v.landAt < 110) return [POSE.land, 32];
  if (Math.abs(f.vx) > 10) {
    const dir = Math.sign(f.vx) * f.facing;
    return [walkPose(v.walkPh, dir, v.char), 16];
  }
  return [idlePose(v.char, ti), 10];
}

function updateFighters(dt, t) {
  if (!S) return;
  const lag = Math.min(80, now() - recvAt);
  for (const f of S.fighters) {
    const v = F.get(f.id);
    if (!v) continue;
    const at = f.act ? f.at + (S.freeze ? 0 : lag) : 0;
    let vx = f.vx, lead = lag;
    if (f.id === myId && S.phase === 'fight' && !S.freeze && !f.act && f.y <= 0 && !f.stun && !f.down && !f.dead && !f.dizzy && !f.dash) {
      // предсказание своего шага: двигаемся по нажатой клавише, не дожидаясь ответа сервера
      const dir = inp.b || inp.d || inp.u ? 0 : (inp.r || 0) - (inp.l || 0);
      vx = dir === 0 ? 0 : dir * (dir === f.facing ? 260 : 190);
      lead = Math.min(250, lag + rtt);
    }
    let tx = WX(Math.max(40, Math.min(960, f.x + (S.freeze ? 0 : vx * lead / 1000)))), ty = Math.max(0, f.y + (S.freeze || f.y <= 0 ? 0 : f.vy * lag / 1000)) * 0.01;
    if (Math.abs(tx - v.x) > 1.2) v.x = tx;
    v.x += (tx - v.x) * Math.min(1, dt * 18);
    v.y += (ty - v.y) * Math.min(1, dt * 20);
    if (Math.abs(f.vx) > 10 && !f.act) v.walkPh += dt * Math.min(16, Math.abs(f.vx) * 0.055) * walkRate(v.char);   // темп шагов по скорости
    let [pose, k] = targetPose(v, f, at, t);
    let dx = 0, dy = 0, sq = null, hide = false;
    if (v.ov) { pose = v.ov.pose || pose; k = v.ov.k || k; dx = v.ov.dx || 0; dy = v.ov.dy || 0; sq = v.ov.sq; hide = v.ov.hide; }
    let tgt = f.facing < 0 ? mirror(pose) : P({}, pose);
    tgt.hdy += (f.facing > 0 ? -0.7 : 0.7) * (tgt.rp < -1 ? 0.3 : 1);
    if (!v.vel) v.vel = zeroPose();
    springPose(v.cur, v.vel, tgt, k * 1.6, Math.min(dt, 0.1) * (v.ov ? Math.max(0.15, fxTime) : 1));   // пружинное смешивание поз (без рывков скорости)
    const rig = v.rig;
    rig.root.scale.setScalar(rig.look.scale);
    // плавный разворот (через сторону камеры)
    const yawT = f.facing > 0 ? PI / 2 : -PI / 2;
    if (v.yaw === undefined) v.yaw = yawT;
    if (Math.abs(v.yaw - yawT) > 0.001) { const d = yawT - v.yaw; v.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 22); }
    rig.apply(v.cur, v.x + dx, v.y + dy, v.yaw);
    // светящиеся шлейфы рук и ног во время ударов
    if (!rig._tr) rig._tr = {};
    const tcol = (CHARS[f.char] && CHARS[f.char].color) || '#ffffff';
    for (const [end, mid] of [['LeftHand', 'LeftForeArm'], ['RightHand', 'RightForeArm'], ['LeftFoot', 'LeftLeg'], ['RightFoot', 'RightLeg']]) {
      const a = rig.boneWorld(end, new THREE.Vector3()), b = rig.boneWorld(mid, new THREE.Vector3()).lerp(a, 0.45);
      const prev = rig._tr[end]; const spd = prev ? prev.distanceTo(a) / Math.max(dt, 0.001) : 0; rig._tr[end] = a;
      const atk = f.act && !['thrown', 'fatality', 'jab', 'cross', 'kfin', 'knee', 'kick', 'kick2', 'spin', 'elbow', 'upper', 'sweep', 'rh', 'over', 'jpunch', 'jkick', 'grab', 'throw'].includes(f.act) && !f.hidden;
      fx.trail(f.id + end, a, b, tcol, atk && spd > 3.2);
    }
    if (sq) { rig.root.scale.set(rig.look.scale * sq[0], rig.look.scale * sq[1], rig.look.scale * sq[2]); rig.root.updateMatrixWorld(true); rig.updateExtras(); }
    rig.setVisible(!f.hidden && !hide);
    if (rig.hatMesh) rig.hatMesh.visible = !f.hidden && !hide && !(S.proj || []).some(p => p.k === 'hat' && p.o === f.id);
    if (rig.caneMesh) rig.caneMesh.visible = !f.hidden && !hide && !(S.proj || []).some(p => p.k === 'cane' && p.o === f.id);
    if (rig.caneMesh && rig.caneMesh.visible) {   // трость: в ударе продолжает предплечье, в покое — кончиком в пол
      const hpos = rig.boneWorld('RightHand', _cv1), el = rig.boneWorld('RightForeArm', _cv2);
      const swing = ['knees', 'cane', 'fatality', 'fb'].includes(f.act);
      const dir = swing ? hpos.clone().sub(el).normalize() : _cv3.set(f.facing * 0.3, -1, 0.15).normalize();
      if (swing && f.act === 'knees') dir.lerp(_cv3.set(f.facing, -0.35, 0).normalize(), 0.5).normalize();
      v.caneDir = v.caneDir ? v.caneDir.lerp(dir, Math.min(1, dt * 25)).normalize() : dir.clone();
      rig.caneMesh.position.copy(hpos).addScaledVector(v.caneDir, -0.04);
      rig.caneMesh.quaternion.setFromUnitVectors(_cz, v.caneDir);
    }
    // лужа крови под поверженным, капли с раненого
    if (f.dead && !f.air && !f.hidden && (!v.poolT || now() - v.poolT > 180) && (v.pools || 0) < 14) {
      v.poolT = now(); v.pools = (v.pools || 0) + 1;
      fx.decal(v.x - f.facing * rnd(0.5, 1.0), rnd(-0.25, 0.25), 0.12 + v.pools * 0.035);
    }
    if (!f.dead) v.pools = 0;
    if (f.hp < 45 && !f.dead && !f.hidden && Math.random() < (45 - f.hp) / 45 * dt * 6) fx.bleed(bodyPoint(v, Math.random() < 0.5 ? 'Head' : 'Spine1'), new THREE.Vector3(0, -0.2, 0), 2, 0.4, 0.3);
    // вспышка при ударе / неуязвимость при вставании
    v.flash = Math.max(0, v.flash - dt * 6);
    rig.setFlash(v.flash * 0.07 + (f.inv && !f.down && !f.air && !f.dead ? (Math.sin(t * 30) * 0.5 + 0.5) * 0.15 : 0));
    // волосы Патлатого разлетаются при движении
    if (rig.hairG) rig.hairG.rotation.x = clamp(-Math.abs(f.vx) / 1500 - (f.y > 1 ? 0.3 : 0), -0.6, 0) + Math.sin(t * 3) * 0.03;
  }
}

// ================= События боя =================
function view(id) { return F.get(id); }
function fs(id) { return S && S.fighters.find(f => f.id === id); }
function bodyPoint(v, part = 'Spine2') { return v.rig.boneWorld(part, new THREE.Vector3()); }

socket.on('hit', h => {
  if (h.react === 'kneel' && !h.blocked) { sfx('crack'); smallText('НА КОЛЕНИ!', '#ffd080', 900); }
  const v = view(h.id), a = view(h.by);
  if (!v) return;
  const dirx = a ? Math.sign(v.x - a.x) || 1 : 1;
  const part = h.react === 'high' ? 'Head' : h.react === 'low' ? 'LeftLeg' : h.y > 150 ? 'Head' : 'Spine2';
  const pos = bodyPoint(v, part); pos.x -= dirx * 0.12; pos.z += 0.08;
  const NORM = ['jab', 'cross', 'kfin', 'knee', 'kick', 'kick2', 'spin', 'elbow', 'upper', 'sweep', 'rh', 'over', 'jpunch', 'jkick', 'hit'];
  const plain = NORM.includes(h.kind) && !h.ko;   // обычные удары — без спецэффектов
  if (h.blocked) {
    fx.spark(pos, '#ffd070', plain ? 8 : 18, 4, 0.25, 6);
    if (!plain) { fx.shock(pos, 0.5, '#9ad0ff', 0.2); fx.pulse(pos, '#80b0ff', 12); }
    sfx('block'); shake = Math.max(shake, 0.03);
    return;
  }
  // больше крови
  const n = Math.min(140, 14 + h.dmg * 5 * (h.heavy ? 1.5 : 1) + (h.ko ? 80 : 0));
  fx.bleed(pos, new THREE.Vector3(dirx, 0.3, 0), n, h.heavy ? 3.8 : 2.8);
  if (h.heavy) fx.bleed(pos, new THREE.Vector3(-dirx * 0.3, 0.8, 0), Math.floor(n * 0.4), 2.5, 1.0);
  if (plain) {
    fx.flash(pos, h.heavy ? 0.45 : 0.3, '#ffe8d0');
  } else {
    const col = { bolt: '#9ad0ff', scream: '#7dff9a', spit: '#9aff4a', ball: '#ffffff', laser: '#ff3030', hat: '#ff6060', cane: '#e0b070', knees: '#ffd080', belly: '#ffc060', buttslam: '#e0b080', receipt: '#ffffff', cheese: '#ffd050', rats: '#c0a080', tongue: '#ff6a9a', whip: '#ff6a9a', bite: '#ff3030', claw: '#ff4020', whirl: '#7a5030', leap: '#9be04a', slide: '#ffffff', throw: '#ffb060', fb: '#ff2010', poo: '#8a5a2a', stink: '#9aba3a' }[h.kind] || '#ffc080';
    fx.flash(pos, 1.0, col);
    fx.shock(pos, 1.4, col, 0.35); fx.shock(pos, 0.7, '#ffffff', 0.2);
    fx.pulse(pos, col, 45);
    fx.streak(pos, col, 30, 9, 0.35, 4, 0.07); fx.streak(pos, '#ffffff', 12, 7, 0.25, 3, 0.05);
    PF.chroma = Math.max(PF.chroma, 0.018); PF.zoom = Math.max(PF.zoom, 0.7); PF.fov = Math.max(PF.fov, 2);
  }
  v.flash = 1;
  play('hit', h.heavy ? 0.85 : 1.05, h.heavy ? 1 : 0.8);
  sfx(h.heavy ? 'crack' : 'punch');
  // голос бабки: свои звуки, когда её бьют и когда бьёт она
  if (!h.blocked && v && v.char === 'babka' && now() - babkaVoiceT > 450) { babkaVoiceT = now(); play('babka_hurt' + (1 + Math.floor(Math.random() * 5)), 1, 1); }
  else if (!h.blocked && a && a.char === 'babka' && now() - babkaVoiceT > 450 && Math.random() < 0.8) { babkaVoiceT = now(); play('babka_hit' + (1 + Math.floor(Math.random() * 3)), 1, 1); }
  else if (Math.random() < 0.55 && !h.ko) play('hurt' + (1 + Math.floor(Math.random() * 6)), 1, 0.85);
  shake = Math.max(shake, h.heavy ? 0.16 : 0.07);
  if (h.kind === 'bolt') { fx.spark(pos, '#8ac8ff', 30, 5, 0.5, 1); fx.lightning(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), pos.clone().add(new THREE.Vector3(0, -0.6, 0)), '#bfe0ff', 0.2, 8, 0.2); }
  if (h.kind === 'spit') fx.spark(pos, '#8aff2a', 26, 3, 0.6, 5);
  if (h.kind === 'scream') fx.ring(pos, '#7dff9a', 'x', 0.9, 0.35, 0.03);
  if (h.combo >= 2) showCombo(h.by, h.combo, h.cdmg);
  if (h.ko) {
    play('death' + (1 + Math.floor(Math.random() * 2)), 1, 1);
    sfx('crack'); setTimeout(() => sfx('gong'), 300);
    koCam = { id: h.id, t0: now() };
    whiteFlash(0.6); shake = 0.3;
    PF.chroma = 0.03; PF.zoom = 1.2; PF.fov = 4; PF.desatT = now() + 1400;
    fx.shock(pos, 2.4, '#ffffff', 0.5); fx.shock(pos, 1.6, '#ff2010', 0.45);
  }
});
let comboHide = {};
function showCombo(by, n, dmg) {
  const left = S && S.fighters[0] && S.fighters[0].id === by;
  const el = $(left ? 'comboL' : 'comboR');
  el.innerHTML = `${n} ${n < 5 ? 'УДАРА' : 'УДАРОВ'}<small>${dmg}% урона</small>`;
  el.style.opacity = 1;
  clearTimeout(comboHide[left]); comboHide[left] = setTimeout(() => el.style.opacity = 0, 1300);
  const praise = { 4: 'ОТЛИЧНО!', 6: 'ВЕЛИКОЛЕПНО!', 8: 'НЕВЕРОЯТНО!' }[n];
  if (praise) { smallText(praise, '#ffcf3a'); say(praise.replace('!', '')); }
}
socket.on('combo', c => smallText(c.name + '!', '#ff7a3a'));
socket.on('special', d => {
  const v = view(d.id); if (!v) return;
  {   // аура при спецприёме
    const col = (CHARS[v.char] && CHARS[v.char].color) || '#ffffff';
    const c = bodyPoint(v, 'Spine1');
    fx.ring(new THREE.Vector3(v.x, 0.05, 0), col, 'y', 1.6, 0.45, 0.04);
    fx.streak(c, col, 24, 4, 0.45, -2, 0.06);
    fx.pulse(c, col, 30);
    for (let i = 0; i < 14; i++) fx.glowAt(new THREE.Vector3(v.x + rnd(-0.35, 0.35), rnd(0, 1.8), rnd(-0.2, 0.2)), col, 0.6, new THREE.Vector3(0, rnd(1, 2.5), 0));
  }
  const map = { bolt: 'bolt', scream: 'scream', spit: 'spit', ball: 'ball', bite: 'bite', teleport: 'teleport', claw: 'whooshBig', whirl: 'whooshBig', leap: 'whooshBig', whip: 'tongue', slide: 'dash', tongue: 'tongue', laser: 'laser', hat: 'whooshBig', cane: 'whooshBig', knees: 'whooshBig', belly: 'whooshBig', buttslam: 'whooshBig', cheese: 'whoosh', rats: 'squeak', receipts: 'print', hose: 'fart', stink: 'fart' };
  setTimeout(() => sfx(map[d.kind] || 'whoosh'), ['bolt', 'ball', 'laser', 'hat', 'cane', 'cheese', 'rats', 'receipts'].includes(d.kind) ? 200 : 30);
  if (d.kind === 'bolt') {
    const t0 = now();
    const iv = setInterval(() => {
      if (now() - t0 > 300 || !v.rig) return clearInterval(iv);
      for (const s of ['LeftHand', 'RightHand']) fx.glowAt(bodyPoint(v, s), '#8ac8ff', 0.2, new THREE.Vector3(rnd(-0.3, 0.3), rnd(0, 0.5), 0));
    }, 30);
  }
  if (d.kind === 'whip') setTimeout(() => {
    const f = fs(d.id); if (!f) return;
    const tg = fx.tongue(v.rig.headWorld(), f.facing, 2.85, 0.45);
    tg.follow = () => v.rig.headWorld().add(new THREE.Vector3(f.facing * 0.12, -0.12, 0.05));
  }, 220);
  if (d.kind === 'slide' || d.kind === 'bite') fx.dust(new THREE.Vector3(v.x, 0.05, 0), 8);
  if (d.kind === 'claw') setTimeout(() => { for (const s of ['LeftHand', 'RightHand']) fx.spark(bodyPoint(v, s), '#ff4a2a', 14, 2, 0.3, -2); }, 90);
});
socket.on('tongue', d => {
  const v = view(d.id); if (!v) return;
  const tg = fx.tongue(v.rig.headWorld(), d.facing, 4.2, 0.6);
  tg.follow = () => v.rig.headWorld().add(new THREE.Vector3(d.facing * 0.12, -0.12, 0.05));
});
socket.on('teleport', d => {
  const v = view(d.id); if (!v) return;
  if (d.quiet) { const p1 = new THREE.Vector3(WX(d.x), 1, 0); fx.dust(p1, 8, '#4a3a3a', 1, 1.2); fx.streak(p1, '#ff3020', 20, 5, 0.3, 0); v.x = WX(d.x); return; }
  const p0 = new THREE.Vector3(v.x, 1, 0), p1 = new THREE.Vector3(WX(d.x), 1, 0);
  for (const p of [p0, p1]) { fx.dust(p, 10, '#4a6aa0', 1, 1.5); fx.spark(p, '#8ac8ff', 30, 4, 0.5, 0); fx.lightning(p.clone().add(new THREE.Vector3(0, 2.5, 0)), p.clone().add(new THREE.Vector3(0, -1, 0)), '#bfe0ff', 0.25, 10, 0.3); }
});
socket.on('slam', d => {
  const p = new THREE.Vector3(WX(d.x), 0.05, 0);
  fx.ring(p, '#c8a080', 'y', d.big ? 3.6 : 2.2, 0.5, 0.06); fx.dust(p, d.big ? 30 : 14, '#8a7a70', 1, d.big ? 3.2 : 2.2);
  if (d.big) { fx.ring(p, '#ffe0a0', 'y', 2.4, 0.35, 0.04); PF.chroma = 0.012; }
  sfx('slam'); shake = Math.max(shake, d.big ? 0.4 : 0.2);
});
socket.on('land', d => {
  const p = new THREE.Vector3(WX(d.x), 0.05, 0);
  fx.dust(p, d.hard ? 12 : 7, '#7a6a60', 0.9, 1.4);
  sfx('thud'); shake = Math.max(shake, d.hard ? 0.18 : 0.08);
});
socket.on('dash', d => { const v = view(d.id); if (v) { fx.dust(new THREE.Vector3(v.x, 0.05, 0), 6, '#7a6a60', 0.6, 1); sfx('dash'); } });
socket.on('throw', d => { sfx('grab'); setTimeout(() => sfx('whooshBig'), 300); });
socket.on('breaker', d => {
  const v = view(d.id); if (!v) return;
  const p = bodyPoint(v);
  fx.ring(p, '#6ab8ff', 'x', 3, 0.6, 0.1); fx.spark(p, '#9ad0ff', 50, 6, 0.6, 1); fx.flash(p, 2, '#9ad0ff'); fx.shock(p, 2.2, '#6ab8ff', 0.45); PF.chroma = 0.025; PF.zoom = 0.8;
  sfx('boom'); shake = 0.25; whiteFlash(0.4);
});
socket.on('fbStart', d => {
  const v = view(d.id); if (!v) return;
  sfx('whooshBig'); redFlash(0.5);
  fx.spark(bodyPoint(v), '#ff2010', 40, 3, 0.5, -1);
});
socket.on('fatalBlow', d => {
  cine = { by: d.by, victim: d.victim, t0: now(), hits: new Set(), len: d.len || 2900, char: d.char, st: {}, tracked: [] };
  smallText('СМЕРТЕЛЬНЫЙ УДАР', '#ff2a1a', 2200);
  say('Смертельный удар!'); sfx('gong'); setBars(true);
});
socket.on('fatality', d => {
  fin = { kind: d.kind, by: d.by, victim: d.victim, name: d.name, t0: now(), done: new Set() };
  setBars(true);
});
socket.on('announce', a => {
  showBanner(a.text, a.sub, a.kind === 'finish' || a.kind === 'fatality');
  if (a.kind === 'small') { smallText(a.text, '#6ae0ff'); }
  if (a.say) say(a.say);
  if (a.kind === 'round') sfx('gong');
  if (a.kind === 'finish') setBars(true);
  if (a.kind === 'win') setBars(false);
});


// ================= Рентген (X-ray): тело просвечивает, видно как ломаются кости =================
let xray = null;
const XR = { body: new THREE.MeshStandardMaterial({ color: '#2a4a80', emissive: '#10203a', transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.4 }),
  mat: new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }),
  crack: new THREE.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8), sph: new THREE.SphereGeometry(1, 14, 10), rib: new THREE.TorusGeometry(1, 0.08, 5, 16, Math.PI * 1.25), box: new THREE.BoxGeometry(1, 1, 1) };
const XR_LINKS = [['Hips', 'Spine'], ['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'Neck'], ['Neck', 'Head'],
  ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot'],
  ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['LeftShoulder', 'RightShoulder']];
const _xa = new THREE.Vector3(), _xb = new THREE.Vector3(), _xu = new THREE.Vector3(0, 1, 0);
function startXray(v, part = 'Head', dur = 700, label = 'ХРУСТЬ!') {
  if (!v || !v.rig) return;
  endXray();
  const g = new THREE.Group(); g.renderOrder = 999; scene.add(g);
  const add = (geo, mat = XR.mat) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 999; m.frustumCulled = false; g.add(m); return m; };
  const links = XR_LINKS.map(([a, b]) => ({ a, b, m: add(XR.cyl), off: new THREE.Vector3(), rot: 0 }));
  const skull = add(XR.sph), jaw = add(XR.box), pelvis = add(XR.rib);
  const ribs = [0, 1, 2, 3, 4].map(() => add(XR.rib));
  // тело — полупрозрачная синеватая «плёнка» рентгена: подменяем материалы только у жертвы
  const saved = [];
  const swap = (o) => { if (o.isMesh && o.material) { saved.push([o, o.material]); o.material = XR.body; } };
  v.rig.model.traverse(swap);
  for (const e of v.rig.extras || []) e.mesh.traverse(swap);
  xray = { v, part, t0: now(), dur, g, links, skull, jaw, pelvis, ribs, saved, broke: false, label, cracks: [] };
  PF.desatT = now() + dur; PF.zoom = Math.max(PF.zoom, 0.6); sfx('whooshBig');
}
function endXray() {
  if (!xray) return;
  scene.remove(xray.g);
  for (const [o, m] of xray.saved) o.material = m;
  xray = null;
}
function updateXray() {
  if (!xray) return;
  const X = xray, el = now() - X.t0, rig = X.v.rig;
  if (el > X.dur || !rig.root.visible) { endXray(); return; }
  const k = el / X.dur, br = k > 0.42;
  const bw = (n, out) => rig.boneWorld(n, out);
  const sp = X.part === 'Head' ? ['Neck', 'Head'] : X.part === 'Neck' ? ['Spine2', 'Neck'] : ['Spine1', 'Spine2'];
  if (br && !X.broke) {   // момент перелома
    X.broke = true;
    const p = bw(X.part === 'Spine1' ? 'Spine1' : X.part, new THREE.Vector3());
    fx.spark(p, '#ffffff', 40, 4, 0.5, 3); fx.streak(p, '#ffeeee', 20, 6, 0.3, 3, 0.05); fx.bleed(p, new THREE.Vector3(0, 1, 0), 60, 3.5, 1.4);
    sfx('crack'); setTimeout(() => sfx('crack'), 90); play('hit', 0.6, 1);
    shake = Math.max(shake, 0.35); PF.chroma = 0.035; whiteFlash(0.25); smallText(X.label, '#ffffff', 900);
    const leg = X.part.endsWith('Leg') || X.part.endsWith('Arm');
    for (const L of X.links) if (leg ? (L.a === X.part || L.b === X.part) : (L.a === sp[0] || L.b === sp[1] || (X.part === 'Spine1' && L.a.startsWith('Spine')))) { L.off.set(rnd(-0.05, 0.05), rnd(-0.03, 0.03), rnd(-0.04, 0.04)); L.rot = rnd(-0.6, 0.6); }
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(XR.box, XR.crack); c.renderOrder = 1000; c.frustumCulled = false; X.g.add(c); X.cracks.push({ m: c, a: Math.random() * 6.28, l: rnd(0.04, 0.09) }); }
  }
  const sepK = br ? Math.min(1, (k - 0.42) * 4) : 0;
  for (const L of X.links) {
    bw(L.a, _xa); bw(L.b, _xb);
    const len = _xa.distanceTo(_xb); if (len < 0.01) { L.m.visible = false; continue; }
    L.m.visible = true;
    const thick = L.a.includes('Spine') || L.a === 'Hips' || L.a === 'Neck' ? 0.028 : L.a.includes('Shoulder') ? 0.014 : 0.02;
    L.m.position.lerpVectors(_xa, _xb, 0.5).addScaledVector(L.off, sepK);
    L.m.quaternion.setFromUnitVectors(_xu, _xb.sub(_xa).normalize());
    if (L.rot) L.m.rotateZ(L.rot * sepK);
    L.m.scale.set(thick, len * (L.rot ? 0.9 : 1), thick);
  }
  const hp = bw('Head', _xa);
  X.skull.position.copy(hp).add(_xb.set(0, 0.08, 0)); X.skull.scale.set(0.09, 0.105, 0.1);
  X.jaw.position.copy(hp).add(_xb.set(0, -0.02, 0.05)); X.jaw.scale.set(0.08, 0.03, 0.06);
  if (X.part === 'Head' && br) { X.skull.position.x += rnd(-0.01, 0.01) * sepK; X.jaw.position.y -= 0.05 * sepK; X.jaw.rotation.z = 0.6 * sepK; }
  const s1 = bw('Spine1', _xa), s2 = bw('Spine2', _xb);
  X.ribs.forEach((r, i) => {
    r.position.lerpVectors(s1, s2, i / 4).add(new THREE.Vector3(0, 0, 0.04)); r.scale.setScalar(0.11 - Math.abs(i - 2) * 0.008);
    r.rotation.set(Math.PI / 2, 0, -Math.PI * 0.125 + Math.PI);
    if (X.part === 'Spine1' && br && i % 2) { r.position.z += 0.06 * sepK; r.rotation.y = 0.7 * sepK * (i - 2); }
  });
  X.pelvis.position.copy(bw('Hips', _xa)); X.pelvis.scale.setScalar(0.12); X.pelvis.rotation.set(Math.PI / 2, 0, Math.PI * 0.62);
  if (X.cracks.length) {   // красные трещины в месте перелома
    const c0 = bw(X.part, _xa);
    for (const c of X.cracks) { c.m.position.copy(c0).add(_xb.set(Math.cos(c.a) * 0.06, Math.sin(c.a) * 0.06 + (X.part === 'Head' ? 0.08 : 0), X.part.endsWith('Leg') ? 0.03 : 0.08)); c.m.rotation.z = c.a; c.m.scale.set(c.l * sepK, 0.006, 0.006); }
  }
  XR.mat.opacity = 0.95 * Math.min(1, el / 80) * Math.min(1, (X.dur - el) / 120);
}
// моменты рентгена в добиваниях: [время, кость, надпись]
const XR_FIN = { bolt: [1000, 'Spine1', 'ПОДЖАРЕН!'], hose: [900, 'Spine1', 'ХРУСТЬ!'], cheese: [1300, 'Head', 'ХРУСТЬ!'], belly: [1500, 'Spine1', 'ПОЗВОНОЧНИК!'],
  cane: [1700, 'Head', 'ЧЕРЕП!'], laser: [1500, 'Head', 'ХРУСТЬ!'], bite: [260, 'Neck', 'ШЕЯ!'], scream: [1300, 'Head', 'ЧЕРЕП!'], tongue: [320, 'Spine1', 'ХРУСТЬ!'],
  spit: [650, 'Head', 'ХРУСТЬ!'], ball: [1050, 'Head', 'ЧЕРЕП!'], sky: [2400, 'Spine1', 'ВСЕ КОСТИ!'] };


// ================= Набор инструментов для смертельных ударов (fb/<боец>.js) =================
function fbCleanup() {
  if (!cine) return;
  for (const o of cine.tracked) { scene.remove(o); o.traverse && o.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); }); }
  cine.tracked = []; endXray(); fxTime = 1;
  for (const v of F.values()) if (v.rig && v.rig.root) v.rig.root.scale.setScalar(v.rig.baseScale || v.rig.root.scale.x);
}
function fbKit(A, V, el, t) {
  const dirx = Math.sign(V.x - A.x) || 1;
  const k = {
    THREE, el, t, dirx, A, V, fx, scene, POSE, P, seqPose, mirror, LOOKS, st: cine.st,
    sfx, play, smallText, whiteFlash, say, rnd, clamp,
    shake: (a) => { shake = Math.max(shake, a); }, chroma: (a) => { PF.chroma = Math.max(PF.chroma, a); }, zoomFx: (a) => { PF.zoom = Math.max(PF.zoom, a); },
    desat: (ms) => { PF.desatT = now() + ms; }, redFlash: (a) => { redFlashLevel = Math.max(redFlashLevel, a); },
    slow: (s) => { fxTime = s; },                              // замедление частиц и пружин поз (0.1–1)
    bone: (v, name) => v.rig.boneWorld(name, new THREE.Vector3()),   // мировая позиция кости бойца
    head: (v) => v.rig.headWorld(),
    once: (key, fn) => { if (!cine.hits.has(key)) { cine.hits.add(key); fn(); } },
    at: (ms, key, fn) => { if (el >= ms && !cine.hits.has(key)) { cine.hits.add(key); fn(); } },
    seg: (a, b) => clamp((el - a) / (b - a), 0, 1),            // прогресс отрезка времени 0..1
    ease: (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2,
    track: (o) => { scene.add(o); cine.tracked.push(o); return o; },   // объект удалится сам в конце
    untrack: (o) => { scene.remove(o); cine.tracked = cine.tracked.filter(x => x !== o); },
    xray: (part, ms, label) => startXray(V, part, ms, label),       // рентген: тело прозрачное, видны кости; ломается кость part
    xrayOn: () => !!xray,
    crunch: (pos, n = 1) => { for (let i = 0; i < n; i++) setTimeout(() => sfx('crunch'), i * 110); if (pos) { fx.spark(pos, '#ffffff', 30, 3, 0.5, 2); fx.bleed(pos, new THREE.Vector3(0, 1, 0), 40, 2.5, 1.2); } shake = Math.max(shake, 0.3); PF.chroma = Math.max(PF.chroma, 0.03); },
    blood: (pos, dir, n = 40, sp = 3.5, spread = 1) => fx.bleed(pos, dir || new THREE.Vector3(dirx, 0.4, 0), n, sp, spread),
    hit: (pos, color = '#ff3010', big = 1) => {   // стандартная вспышка удара
      fx.flash(pos, 1.4 * big, color); fx.shock(pos, 1.5 * big, color, 0.4); fx.streak(pos, '#ffd0a0', 24 * big, 8, 0.3, 4, 0.07);
      fx.bleed(pos, new THREE.Vector3(dirx, 0.4, 0), 40 * big, 3.5, 1); sfx('fbhit'); play('hit', 0.8, 1); shake = Math.max(shake, 0.22 * big); whiteFlash(0.25 * big); V.flash = 1;
    },
    hurt: () => { if (V.char === 'babka') play('babka_hurt' + (1 + Math.floor(Math.random() * 5)), 1, 1); else play('hurt' + (1 + Math.floor(Math.random() * 6)), 0.9, 1); },
    cam: (pos, look) => ({ pos, look, cut: false }),
    camCut: (pos, look) => ({ pos, look, cut: true }),
    // камера у кости: часть тела крупным планом сбоку
    boneCam: (v, name, dist = 0.7, up = 0.1) => { const b = v.rig.boneWorld(name, new THREE.Vector3()); const side = Math.sign(camPos.x - b.x) || 1; return { pos: new THREE.Vector3(b.x + side * dist * 0.6, b.y + up, dist), look: b, cut: false }; },
    v3: (x, y, z) => new THREE.Vector3(x, y, z),
  };
  return k;
}
// запуск модуля: модуль возвращает { ap, vp, ak, vk, adx, ady, vdx, vdy, cam }
function fbRun(MOD, el, A, V, t) {
  const k = fbKit(A, V, el, t);
  let r = null;
  try { r = MOD.frame(k) || {}; } catch (e) { console.error('fb', A.char, e); r = {}; }
  A.ov = { pose: r.ap || POSE.stance, k: r.ak || 30, dx: r.adx || 0, dy: r.ady || 0 };
  V.ov = { pose: r.vp || POSE.hitHigh, k: r.vk || 24, dx: r.vdx || 0, dy: r.vdy || 0, sq: r.vsq || null };
  redFlashLevel = Math.max(redFlashLevel, 0.3);
  if (xray && r.xcam !== false) { const c = k.boneCam(V, xray.part === 'Spine1' ? 'Spine1' : xray.part, 0.85, 0.08); return { pos: c.pos, look: c.look, cut: false }; }
  const mid = (A.x + V.x) / 2;
  return r.cam || { pos: new THREE.Vector3(mid, 1.6, 3.6), look: new THREE.Vector3(mid, 1.2, 0), cut: false };
}

// ================= Смертельный удар: постановка =================
const FB_HITS = [300, 700, 1150, 1650, 2150];
// момент удара внутри каждого приёма (мс от начала, как st на сервере)
const FB_IMPACT = { cross: 80, knee: 90, over: 220, elbow: 100, upper: 130, bolt: 260, grab: 80, bite: 60, claw: 80, scream: 260, spin: 160, kick2: 110,
  tongue: 260, kick: 110, spit: 260, whip: 220, ball: 260, rats: 200, cheese: 240, knees: 160, caneHit: 170, hose: 200, stink: 260, belly: 140 };
// у каждого бойца своя серия из 5 ударов: приём, поза жертвы, куда попадает, эффект
const H = POSE.hitHigh, M_ = POSE.hitMid, AH = POSE.airhit;
const FBC = {
  ded:    { m: ['bolt', 'bolt', 'cross', 'bolt', 'upper'], v: [H, M_, H, H, AH], col: '#9ad0ff', eff: 'bolt', say: ['', 'ГРОМ!', '', 'МОЛНИЯ!', ''] },
  fang:   { m: ['grab', 'bite', 'bite', 'claw', 'claw'], v: [POSE.grabbed, POSE.grabbed, POSE.grabbed, M_, AH], col: '#ff2030', eff: 'bite', near: [1, 1, 1, 0, 0], say: ['', 'КУСЬ!', '', '', 'ВЫПИТ!'] },
  hair:   { m: ['scream', 'scream', 'spin', 'scream', 'kick2'], v: [POSE.dizzy, POSE.dizzy, H, POSE.dizzy, AH], col: '#ff4060', eff: 'scream', say: ['', 'А-А-А!', '', '', ''] },
  frog:   { m: ['tongue', 'tongue', 'kick', 'tongue', 'upper'], v: [H, M_, M_, H, AH], col: '#7aff6a', eff: 'tongue', say: ['', 'ШЛЁП!', '', 'КВА!', ''] },
  tongue: { m: ['spit', 'whip', 'whip', 'spit', 'upper'], v: [H, M_, H, H, AH], col: '#b0ff40', eff: 'spit', say: ['ТЬФУ!', '', 'ХЛЫСЬ!', '', ''] },
  ball:   { m: ['ball', 'ball', 'kick2', 'ball', 'spin'], v: [H, M_, M_, H, AH], col: '#ff8fc0', eff: 'ball', proj: [1, 1, 0, 1, 0], say: ['', 'ГОЛ!', '', 'ЕЩЁ ГОЛ!', ''] },
  rat:    { m: ['rats', 'cheese', 'rats', 'claw', 'upper'], v: [POSE.dizzy, H, M_, M_, AH], col: '#ffd040', eff: 'rat', proj: [0, 1, 0, 0, 0], say: ['КРЫСЫ!', 'СЫР!', '', '', ''] },
  babka:  { m: ['knees', 'caneHit', 'caneHit', 'caneHit', 'upper'], v: [POSE.kneel, POSE.kneel, POSE.kneel, POSE.kneel, AH], col: '#e0b070', eff: 'cane', near: [1, 1, 1, 1, 0], say: ['НА КОЛЕНИ!', '', 'ЗА ПЕНСИЮ!', '', 'ИДИ РАБОТАЙ!'] },
  poo:    { m: ['hose', 'hose', 'stink', 'hose', 'upper'], v: [H, M_, POSE.dizzy, H, AH], col: '#8a5a20', eff: 'poo', say: ['', 'ПОЛУЧАЙ!', 'ФУУУ!', '', ''] },
  fat:    { m: ['belly', 'belly', 'cross', 'belly', 'upper'], v: [M_, M_, H, M_, AH], col: '#ffc060', eff: 'belly', near: [1, 1, 0, 1, 0], say: ['ПУЗОМ!', '', '', 'ЕЩЁ ПУЗОМ!', ''] },
};
const FB_DEF = { m: ['cross', 'knee', 'over', 'elbow', 'upper'], v: [H, M_, H, H, AH], col: '#ff3010', eff: '' };
function fbProj(k, from, to, dur) {   // летящий предмет для смертельного удара
  const o = fx.makeProj(k); o.g.position.copy(from); scene.add(o.g);
  cine.flying.push({ o, from: from.clone(), to: to.clone(), t0: now(), dur });
}
function fbEffect(C, i, A, V, pos, dirx) {
  const last = i === 4, col = C.col;
  switch (C.eff) {
    case 'bolt': {
      fx.lightning(new THREE.Vector3(pos.x + rnd(-0.5, 0.5), 7, 0), pos, '#bfe4ff', 0.35, 14, last ? 0.8 : 0.45);
      fx.lightning(A.rig.boneWorld('RightHand', new THREE.Vector3()), pos, '#9ad0ff', 0.25, 8, 0.3);
      fx.ring(pos, '#9ad0ff', 'z', last ? 2.5 : 1.4, 0.4); fx.pulse(pos, '#9ad0ff', 40); sfx('thunder'); break;
    }
    case 'bite': {
      const neck = bodyPoint(V, 'Neck');
      if (i >= 1 && i <= 2) { fx.fountain(neck, 10); fx.mist(neck, 8, '#8a0000', 0.6); }
      else fx.streak(pos, '#ff3040', 24, 7, 0.3, 4, 0.06);
      break;
    }
    case 'scream': {
      const hp = bodyPoint(A, 'Head');
      for (let r = 0; r < 3; r++) fx.ring(hp.clone().lerp(pos, 0.3 + r * 0.3), '#ff5070', 'x', 0.8 + r * 0.4, 0.4, 0.05);
      fx.spark(pos, '#ff8090', 16, 4, 0.4, 2); break;
    }
    case 'tongue': case 'spit': {
      const mouth = bodyPoint(A, 'Head');
      if (C.m[i] === 'tongue' || C.m[i] === 'whip') fx.tongue(mouth, dirx, Math.abs(V.x - A.x) + 0.2, 0.35, C.eff === 'tongue' ? '#ff6a9a' : '#ff5a8a', 0.06);
      else { fx.spark(pos, '#b0ff40', 30, 3, 0.6, 3); fx.mist(pos, 6, '#6a9a10', 0.5); }
      break;
    }
    case 'ball': fx.spark(pos, '#ffffff', 14, 5, 0.3, 4); fx.ring(pos, '#ff8fc0', 'x', 1.2, 0.3); break;
    case 'rat': {
      if (C.m[i] === 'rats' || C.m[i] === 'claw') for (let k = 0; k < 6; k++) fx.spark(pos.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), rnd(-0.5, 0.2), 0)), '#8a6a50', 4, 2, 0.4, 3);
      sfx('squeak'); break;
    }
    case 'cane': fx.spark(pos, '#ffd080', 10, 3, 0.3, 2); if (i === 0) sfx('crack'); break;
    case 'poo': {
      fx.spark(pos, '#6a4010', 40, 4, 0.7, 6); fx.mist(pos, 6, C.m[i] === 'stink' ? '#7a8a20' : '#5a3a10', 0.7);
      if (C.m[i] === 'stink') sfx('fart'); break;
    }
    case 'belly': fx.dust(new THREE.Vector3(V.x, 0.1, 0), 12, '#8a7a70', 0.8, 1.5); fx.ring(pos, '#ffc060', 'x', 1.6, 0.35); break;
  }
  if (C.say && C.say[i]) smallText(C.say[i], col, 700);
}
function cineFrame(t) {
  if (!cine || !S) return null;
  const el = S.cine ? S.cine.el + (now() - recvAt) : now() - cine.t0;
  const A = view(cine.by), V = view(cine.victim);
  if (!A || !V) return null;
  if (!cine.flying) cine.flying = [];
  // летящие предметы
  cine.flying = cine.flying.filter(f => { const k = Math.min(1, (now() - f.t0) / f.dur); f.o.g.position.lerpVectors(f.from, f.to, k); f.o.g.position.y += Math.sin(k * Math.PI) * 0.3; f.o.g.rotation.z -= 0.4; if (k >= 1) { scene.remove(f.o.g); return false; } return true; });
  if (!S.cine && el > (cine.len || 2900) + 200) { fbCleanup(); cine = null; setBars(false); A.ov = null; V.ov = null; fxTime = 1; return null; }
  const MOD = FB_MODS[A.char];
  if (MOD) return fbRun(MOD, el, A, V, t);
  const C = FBC[A.char] || FB_DEF;
  const dirx = Math.sign(V.x - A.x) || 1;
  let ap, vp, vdy = 0, adx = 0;
  const idx = FB_HITS.findIndex((h, i) => el >= h && (i === FB_HITS.length - 1 || el < FB_HITS[i + 1]));
  // предметы вылетают чуть раньше удара
  if (C.proj) FB_HITS.forEach((h, i) => { if (C.proj[i] && el >= h - 200 && !cine.hits.has('p' + i)) { cine.hits.add('p' + i); fbProj(C.m[i] === 'cheese' ? 'cheese' : 'ball', bodyPoint(A, C.m[i] === 'ball' ? 'RightFoot' : 'RightHand'), bodyPoint(V, i === 1 ? 'Spine1' : 'Head'), 0.2); } });
  // плавно: каждый приём начинается заранее, чтобы его момент удара совпал с FB_HITS[i]
  let cur = 0;
  for (let i = 0; i < 5; i++) { const st = Math.max(i ? FB_HITS[i - 1] + 90 : 0, FB_HITS[i] - (FB_IMPACT[C.m[i]] || 120)); if (el >= st) cur = i; }
  {
    const mv = C.m[cur], imp = FB_IMPACT[mv] || 120;
    const st = Math.max(cur ? FB_HITS[cur - 1] + 90 : 0, FB_HITS[cur] - imp);
    const tm = imp - (FB_HITS[cur] - st) + (el - st);   // время внутри приёма
    ap = seqPose(mv, clamp(tm, 0, imp + 260), {}) || seqPose('cross', 120, {});
    if (C.near) adx = dirx * 0.45 * (C.near[cur] ? 1 : 0) * clamp(el / 300, 0, 1);
  }
  vp = idx < 0 ? POSE.stance : C.v[idx];
  if (idx === 4) vdy = Math.min(0.6, (el - FB_HITS[4]) / 900);
  if (idx >= 0) {
    if (!cine.hits.has(idx)) {
      cine.hits.add(idx);
      const part = idx === 1 || idx === 3 && C.eff === 'belly' ? 'Spine1' : 'Head';
      const pos = bodyPoint(V, part);
      fx.bleed(pos, new THREE.Vector3(dirx, 0.4, 0), 45, 3.5); fx.flash(pos, 1.6, C.col);
      fx.shock(pos, 1.6, C.col, 0.4); fx.streak(pos, '#ffd0a0', 30, 9, 0.3, 4, 0.07); PF.chroma = 0.025; PF.zoom = 0.8; PF.fov = 3;
      fbEffect(C, idx, A, V, pos, dirx);
      if (idx === 2 || idx === 4) startXray(V, idx === 2 ? 'Head' : 'Spine1', 430, idx === 2 ? 'ХРУСТЬ!' : 'ПЕРЕЛОМ!');
      sfx('fbhit'); play('hit', 0.8, 1); if (idx % 2 === 0) play('hurt' + (1 + idx % 6), 0.9, 1);
      shake = 0.25; whiteFlash(0.35); V.flash = 1;
    }
  }
  A.ov = { pose: ap, k: 40, dx: adx }; V.ov = { pose: vp, k: 30, dy: vdy };
  redFlashLevel = 0.45;
  // камера: смена планов
  const mid = (A.x + V.x) / 2;
  if (el < 300) return { pos: new THREE.Vector3(A.x - dirx * 1.6, 1.4, 1.9), look: new THREE.Vector3(mid, 1.3, 0), cut: true };
  if (el < 1150) return { pos: new THREE.Vector3(V.x + dirx * 1.3, 1.6, 1.4), look: new THREE.Vector3(V.x, 1.45, 0), cut: true };
  if (el < 2150) return { pos: new THREE.Vector3(mid - dirx * 0.3, 0.5, 2.3), look: new THREE.Vector3(mid, 1.4, 0), cut: true };
  return { pos: new THREE.Vector3(mid, 1.8, 4.2), look: new THREE.Vector3(V.x, 1.5 + vdy, 0), cut: false };
}

// ================= Добивания =================
let bigBall = null, acid = null, scanBar = null, ratSwarm = null, pooPile = null;
function once(key, fn) { if (!fin.done.has(key)) { fin.done.add(key); fn(); } }
function fatalityFrame(t, dt) {
  if (!fin || !S) return null;
  const A = view(fin.by), V = view(fin.victim);
  if (!A || !V) return null;
  const el = (S.fin && S.phase === 'fatality') ? S.fin.el + (now() - recvAt) : now() - fin.t0;
  const dirx = Math.sign(V.x - A.x) || 1;
  const vf = fs(fin.victim);
  const dizzy = () => { const p = P({}, POSE.dizzy); p.hdr = Math.sin(t * 3) * 0.3; p.ry = Math.sin(t * 1.7) * 0.2; return p; };
  let ap = null, vp = dizzy(), vk = 6, vdx = 0, vdy = 0, sq = null, hide = false;
  const vpos = () => bodyPoint(V);
  const K = fin.kind;
  const bannerAt = { hose: 4100, cheese: 2700, laser: 2500, cane: 3000, belly: 3300, bolt: 2400, bite: 900, scream: 1900, tongue: 1700, spit: 2500, ball: 1400, sky: 3100 }[K] || 2000;
  if (el > bannerAt) once('banner', () => { showBanner('ДОБИВАНИЕ', '', true); say('Добивание!'); });
  if (el > bannerAt + 2000) once('winner', () => showBanner(`${fin.name} ПОБЕДИЛ`, 'ДОБИВАНИЕ', false));
  const xrf = XR_FIN[K];
  if (xrf && el > xrf[0] && el < xrf[0] + 300) once('xray', () => startXray(V, xrf[1], 800, xrf[2]));

  if (K === 'bolt') {
    ap = el < 500 ? POSE.victory2 : el < 2300 ? seqPose('bolt', 300, {}) : POSE.victory;
    if (el > 600) once('thunder', () => sfx('thunder'));
    if (el > 600 && el < 2300) {
      if (!fin.nb || now() - fin.nb > 110) {
        fin.nb = now();
        const to = vpos().add(new THREE.Vector3(rnd(-0.2, 0.2), rnd(-0.4, 0.5), 0));
        fx.lightning(new THREE.Vector3(V.x + rnd(-1.5, 1.5), 9, rnd(-1, 0)), to, Math.random() < 0.5 ? '#bfe0ff' : '#ffffff', 0.18, 16, 0.5);
        fx.spark(to, '#9ad0ff', 10, 3, 0.4, 2);
        if (Math.random() < 0.4) sfx('bolt');
        shake = Math.max(shake, 0.08);
      }
      vp = dizzy(); vp.hdp = rnd(-0.4, 0.4); vp.sr = rnd(-0.3, 0.3); vp.hL = [rnd(0.2, 0.6), rnd(1.2, 1.9), 0.1]; vp.hR = [rnd(-0.6, -0.2), rnd(1.2, 1.9), 0.1]; vk = 40;
      V.rig.setTint('#0a0a0a', clamp((el - 600) / 1600, 0, 0.95));
    }
    if (el > 2300) {
      once('ash', () => { sfx('sizzle'); fx.dust(vpos(), 25, '#555', 1.2, 1.5); });
      const k = clamp((el - 2300) / 600, 0, 1);
      sq = [1 + k * 0.4, Math.max(0.02, 1 - k), 1 + k * 0.4];
      if (Math.random() < 0.5) fx.dust(new THREE.Vector3(V.x + rnd(-0.3, 0.3), rnd(0, 1.5 * (1 - k)), 0), 1, '#444', 0.7, 0.6);
      hide = k >= 1;
    }
  } else if (K === 'hose') {
    // приезжает говновоз задом, открывает кран и заливает жертву с головой
    const TR = fin.truck || (fin.truck = buildPooTruck());
    const stopX = V.x + dirx * 3.7, startX = V.x + dirx * 16;
    let tx, moving = false;
    if (el < 700) tx = startX;
    else if (el < 2000) { const k = (el - 700) / 1300, e = 1 - Math.pow(1 - k, 3); tx = startX + (stopX - startX) * e; moving = k < 0.98; }
    else if (el < 4500) tx = stopX;
    else { const k = (el - 4500) / 1100; tx = stopX + dirx * 18 * k * k; moving = true; }
    TR.g.position.set(tx, 0, -0.9); TR.g.rotation.y = dirx > 0 ? 0 : Math.PI;   // кормой к жертве
    TR.g.visible = true;
    const sp = moving ? (el < 2000 ? 1 - (el - 700) / 1300 : 1) : 0;
    for (const w of TR.wheels) w.rotation.z += sp * 0.5 * dirx;
    TR.body.position.y = 0.05 * Math.sin(t * 30) * sp + (el > 1950 && el < 2150 ? -0.06 : 0);
    TR.beacon.material.emissiveIntensity = Math.sin(t * 14) > 0 ? 4 : 0.2;
    if (moving && Math.random() < 0.5) fx.dust(TR.exhaust.getWorldPosition(new THREE.Vector3()), 1, '#555', 0.4, 0.4);
    if (el > 700) once('engine', () => { sfx('engine'); sfx('horn'); smallText('ГОВНОВОЗ ВЫЗВАН!', '#f07a18', 1100); });
    if (el > 1850) once('brake', () => sfx('brake'));
    // водитель свистит и показывает на жертву
    ap = el < 700 ? POSE.victory2 : el < 2200 ? P({ hR: [-0.6 * 1, 1.5, 0.45], hL: [0.25, 1.75, 0.15] }, POSE.stance) : el < 4300 ? seqPose('hose', 400, {}) : POSE.victory;
    // кран открывается — поток
    const valve = TR.valve.getWorldPosition(new THREE.Vector3());
    TR.hatch.rotation.z = el > 2100 && el < 4300 ? Math.min(1.4, (el - 2100) / 200) : Math.max(0, 1.4 - (el - 4300) / 200);
    if (el > 2200) once('gush', () => { sfx('gush'); sfx('fart', 1.6); });
    if (el > 2200 && el < 4200) {
      if (!fin.np || now() - fin.np > 30) {
        fin.np = now();
        const blob = new THREE.Mesh(POO.geo, POO.mat[Math.random() < 0.3 ? 1 : 0]); blob.scale.setScalar(rnd(0.7, 1.5));
        const dx = V.x - valve.x, T = 0.45, vy = (1.7 - valve.y + 4.9 * T * T) / T;
        const gb = fx.addGib(blob, valve, 1, new THREE.Vector3(dx / T + rnd(-0.6, 0.6), vy + rnd(-0.6, 0.6), 0.9 / T + rnd(-0.4, 0.4)));
        gb.trail = false; gb.life = 1.2;
        if (Math.random() < 0.35) fx.spark(new THREE.Vector3(V.x + rnd(-0.3, 0.3), rnd(0.6, 1.9), 0), '#5a3612', 8, 2.5, 0.5, 6);
        if (Math.random() < 0.12) sfx('splat');
      }
      if (!pooPile) { pooPile = new THREE.Group(); scene.add(pooPile); }
      const k = clamp((el - 2350) / 1700, 0, 1), N = 70;
      while (pooPile.children.length < Math.floor(k * N)) {
        const i = pooPile.children.length, h = (i / N) * 2.3;
        const s2 = new THREE.Mesh(POO.geo, POO.mat[i % 3 ? 0 : 1]);
        const a = rnd(0, 6.28), rr = Math.max(0.05, (1 - h / 2.5) * 0.55);
        s2.scale.setScalar(rnd(1.4, 2.6) * (1 - h / 3)); s2.position.set(Math.cos(a) * rr, h, Math.sin(a) * rr); s2.castShadow = true; pooPile.add(s2);
      }
      pooPile.position.set(V.x, 0, 0);
      vp = dizzy(); vp.hL = [0.3, 1.85, 0.1]; vp.hR = [-0.3, 1.85, 0.1]; vk = 10;
    } else if (el < 2200) { vp = P({ hL: [0.35, 1.6, 0.3], hR: [-0.35, 1.6, 0.3], sp: -0.3 }, POSE.stance); vk = 8; }   // жертва в ужасе
    if (el > 3900) { hide = true; once('flies', () => { smallText('ЗАЛИТ!', '#c08a40', 1500); sfx('fart', 1.4); }); }
    if (el > 4500) once('bye', () => { sfx('horn'); sfx('engine'); });
    if (pooPile && el > 3900) for (let i = 0; i < 4; i++) fx.glowAt(new THREE.Vector3(V.x + Math.cos(t * 7 + i * 2) * 0.7, 2.0 + Math.sin(t * 9 + i) * 0.3, Math.sin(t * 7 + i * 2) * 0.4), '#202020', 0.05);
    // камера: широкий план с машиной, затем на кучу
    const cx = el < 2200 ? (V.x + tx) / 2 : V.x + dirx * 1.2;
    fin.cam = { pos: new THREE.Vector3(cx - dirx * 0.8, 2.0, el < 2200 ? 8.5 : 6.2), look: new THREE.Vector3(cx, 1.2, -0.3), cut: false };
  } else if (K === 'cheese') {
    ap = el < 700 ? seqPose('rats', 300, {}) : POSE.victory2;
    if (el > 300 && !ratSwarm) {
      ratSwarm = [];
      for (let i = 0; i < 26; i++) {
        const r = makeRat(); scene.add(r);
        const side = i % 2 ? 1 : -1;
        r.position.set(V.x + side * rnd(2.5, 5), 0, rnd(-1.2, 1.2));
        ratSwarm.push({ r, h: rnd(0.15, 1.75), ox: rnd(-0.16, 0.16), oz: rnd(0.04, 0.16) * (Math.random() < 0.5 ? 1 : -1), sp: rnd(2.5, 4.5), delay: rnd(0, 500) });
      }
      sfx('squeak');
    }
    if (ratSwarm) {
      for (const s of ratSwarm) {
        const r = s.r;
        if (el < 300 + s.delay) continue;
        if (el < 2650) {
          const tx = V.x + s.ox, tz = s.oz;
          const dx = tx - r.position.x, dz = tz - r.position.z, d = Math.hypot(dx, dz);
          if (d > 0.05) { const k = Math.min(1, s.sp * dt / d); r.position.x += dx * k; r.position.z += dz * k; r.rotation.set(0, Math.atan2(dx, dz), 0); r.position.y = Math.abs(Math.sin(t * 25 + s.h * 9)) * 0.02; }
          else { r.position.y = Math.min(s.h, r.position.y + dt * 1.6); r.rotation.set(-1.3, s.oz > 0 ? 0 : Math.PI, Math.sin(t * 20 + s.h * 7) * 0.4); r.position.x = tx + Math.sin(t * 15 + s.h * 5) * 0.02; }
        } else {   // разбегаются
          const dir = r.position.x > V.x ? 1 : -1;
          r.position.y = Math.max(0, r.position.y - dt * 4); r.rotation.set(0, dir * Math.PI / 2, 0); r.position.x += dir * dt * 4;
        }
      }
      if (el > 600 && el < 2600 && (!fin.ns || now() - fin.ns > 260)) { fin.ns = now(); sfx('squeak'); if (Math.random() < 0.5) { const p = new THREE.Vector3(V.x + rnd(-0.15, 0.15), rnd(0.3, 1.7), 0.15); fx.bleed(p, new THREE.Vector3(rnd(-1, 1), 0.3, 0), 10, 2); } }
    }
    if (el > 900 && el < 2600) { vp = dizzy(); vp.hdp = rnd(-0.3, 0.3); vp.sr = rnd(-0.2, 0.2); vk = 25; V.rig.setTint('#3a0000', clamp((el - 900) / 1700, 0, 0.8)); }
    if (el > 2600) {
      once('bones', () => {
        const p = new THREE.Vector3(V.x, 0.8, 0);
        const bone = new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.6 });
        for (let i = 0; i < 16; i++) fx.addGib(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rnd(0.18, 0.45), 6), bone), p.clone().add(new THREE.Vector3(0, rnd(-0.6, 0.7), 0)), 0.5);
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), bone); fx.addGib(skull, new THREE.Vector3(V.x, 1.6, 0), 0.4);
        fx.bleed(p, new THREE.Vector3(0, 1, 0), 50, 3, 1.4); sfx('splat'); sfx('crack'); shake = 0.25;
      });
      hide = true;
    }
  } else if (K === 'belly') {
    // толстяк сбивает пузом и садится сверху — жертва расплющена
    const D = dirx * 0.75;
    let adx = 0, ady = 0, apose = POSE.stance;
    if (el < 350) { adx = dirx * 0.3 * el / 350; apose = seqPose('walk', el, {}) || POSE.stance; }
    else if (el < 800) { adx = dirx * (0.3 + 0.15 * clamp((el - 350) / 200, 0, 1)); apose = seqPose('belly', (el - 350) * 1.1, {}); }
    else if (el < 1000) { adx = dirx * 0.45; apose = P({ hip: [0, -0.4, 0], sp: 0.3, hy: 0, sy: 0 }, POSE.crouch); }
    else if (el < 1600) { const k = (el - 1000) / 600; adx = dirx * 0.45 + (D - dirx * 0.45) * k; ady = 2.4 * 4 * k * (1 - k); apose = POSE.bomb; }
    else if (el < 2900) { adx = D; ady = 0.12; apose = POSE.sitdown; }
    else { adx = D; apose = POSE.victory2; }
    A.ov = { pose: apose, k: 22, dx: adx, dy: ady };
    if (el > 520) once('bump', () => {
      const hp = V.rig.headWorld(); fx.bleed(hp, new THREE.Vector3(-dirx, 0.6, 0), 30, 3, 1); fx.shock(hp, 1.4, '#ffc060', 0.4);
      play('hit', 0.7, 1); sfx('hurt' + (1 + Math.floor(Math.random() * 6))); shake = 0.25; smallText('ПУЗОМ!', '#ffc060', 800);
    });
    if (el > 520) { vp = POSE.down; vk = 12; }
    if (el > 1600) {
      once('squash', () => {
        const c = new THREE.Vector3(V.x, 0.25, 0);
        fx.gib(c, LOOKS[V.char].body, 6); fx.bleed(c, new THREE.Vector3(0, 1, 0), 160, 5, 2.2); fx.bleed(c, new THREE.Vector3(1, 0.3, 0), 60, 4, 1.2); fx.bleed(c, new THREE.Vector3(-1, 0.3, 0), 60, 4, 1.2);
        for (let i = 0; i < 6; i++) fx.decal(V.x + rnd(-1, 1), rnd(-0.4, 0.4), rnd(0.25, 0.6));
        fx.ring(new THREE.Vector3(V.x, 0.05, 0), '#c8a080', 'y', 3.5, 0.5, 0.06); fx.dust(new THREE.Vector3(V.x, 0.1, 0), 30, '#8a7a70', 1, 3);
        sfx('splat'); sfx('crack'); sfx('slam'); shake = 0.5; whiteFlash(0.3); PF.chroma = 0.03; PF.zoom = 1;
        smallText('РАЗДАВЛЕН!', '#ff4030', 1400);
      });
      const k = clamp((el - 1600) / 120, 0, 1);
      sq = [1 + k * 0.5, Math.max(0.12, 1 - k * 0.88), 1 + k * 0.5]; vp = POSE.down; vk = 30;
      if (el > 2300) once('fart', () => { sfx('fart'); fx.dust(new THREE.Vector3(V.x - dirx * 0.3, 0.3, 0), 16, '#9a8a40', 0.8, 1.5); smallText('пук', '#c8c060', 900); });
    }
  } else if (K === 'cane') {
    // бабка ставит жертву на колени и лупит тростью по голове
    const STR = 6, T0 = 500, PER = 380;
    const k = el - T0, n = Math.floor(k / PER);
    let apose;
    if (el < T0) apose = seqPose('knees', clamp(el * 0.6, 0, 300), {});
    else if (n < STR) apose = seqPose('caneHit', k % PER, {});
    else if (el < 3200) apose = seqPose('caneHit', clamp(170 + (el - T0 - STR * PER) * 0.2, 170, 400), {});
    else apose = POSE.victory2;
    A.ov = { pose: apose, k: 26, dx: dirx * 0.4 * clamp(el / 300, 0, 1) };
    if (el > 150) once('knees', () => { sfx('crack'); sfx('hurt' + (1 + Math.floor(Math.random() * 6))); fx.dust(new THREE.Vector3(V.x, 0.1, 0), 10, '#5a4a40', 0.6, 0.8); shake = 0.12; });
    vp = P({}, POSE.kneel); vk = 14;
    if (el >= T0 && n < STR) {
      const hitAt = k % PER;
      if (hitAt < 120) { vp.hdp = 0.9; vp.sp = 0.55; vk = 40; }   // голова дёргается от удара
      if (hitAt >= 160 && fin.lastStrike !== n) {
        fin.lastStrike = n;
        const hp = V.rig.headWorld();
        fx.bleed(hp, new THREE.Vector3(-dirx * 0.3, 1, 0), 14 + n * 4, 2.2, 0.9);
        fx.spark(hp, '#ffd080', 8, 2.5, 0.3, 1.5);
        play('hit', 0.75 + Math.random() * 0.2, 1); if (n % 2) sfx('crack');
        shake = 0.1 + n * 0.02; PF.chroma = 0.012;
        if (n === 2) smallText('ПО ГОЛОВЕ!', '#ffd080', 900);
        if (n === 4) smallText('ЗА ВСЮ ПЕНСИЮ!', '#ff5040', 1100);
      }
    }
    const finAt = T0 + STR * PER + 150;
    if (el > finAt) {
      once('smash', () => {   // последний удар — голова отлетает
        const hp = V.rig.headWorld();
        V.rig.headless = true;
        fx.gib(hp, LOOKS[V.char].body, 4);
        const head = new THREE.Group();
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: LOOKS[V.char].skin, roughness: 0.6 })));
        if (V.char !== 'frog') { const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load('/faces/' + V.char + '.jpg') })); face.position.z = 0.115; head.add(face); }
        fx.addGib(head, hp, 1, new THREE.Vector3(-dirx * 2.5, 4.5, 0.8));
        fx.bleed(hp, new THREE.Vector3(0, 1, 0), 90, 4, 1.6); fx.shock(hp, 2.2, '#ff2020', 0.5); fx.streak(hp, '#ff6060', 30, 7, 0.4, 2, 0.05);
        sfx('splat'); sfx('crack'); play('hit', 0.6, 1); shake = 0.35; whiteFlash(0.35); PF.chroma = 0.03; PF.zoom = 1;
      });
      const kk = clamp((el - finAt - 400) / 500, 0, 1);
      vp = P({}, POSE.kneel); if (kk > 0) { vp = P({}, POSE.down); } vk = 8;
      if (Math.random() < 0.3 && el < finAt + 1500) fx.bleed(V.rig.headWorld(), new THREE.Vector3(0, 1, 0), 3, 1.2, 0.6);
    }
  } else if (K === 'laser') {
    ap = el < 2300 ? seqPose('laser', 300, {}) : POSE.victory;
    if (!scanBar) {
      scanBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.025, 0.6), new THREE.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(scanBar);
    }
    const scanning = el > 300 && el < 2200;
    scanBar.visible = scanning;
    if (scanning) {
      const yy = (Math.sin((el - 300) / 1900 * Math.PI * 5 - Math.PI / 2) * 0.5 + 0.5) * 1.9;
      scanBar.position.set(V.x, yy, 0);
      const from = A.rig.scanner ? A.rig.scanner.position.clone() : A.rig.headWorld();
      if (!fin.nb || now() - fin.nb > 90) {
        fin.nb = now();
        fx.lightning(from, new THREE.Vector3(V.x + rnd(-0.25, 0.25), yy, 0.05), '#ff3030', 0.1, 3, 0.01);
        fx.streak(new THREE.Vector3(V.x, yy, 0.1), '#ff4040', 3, 2, 0.25, 0, 0.03);
        if (Math.random() < 0.35) sfx('laser');
      }
      V.rig.setTint('#ff1010', clamp((el - 300) / 1900, 0, 0.7));
      vp = dizzy(); vp.hdp = rnd(-0.1, 0.1); vk = 20;
    }
    if (el > 2200) {
      once('beep', () => {
        sfx('beep'); smallText('ПИК! ПРОБИТО!', '#ff3030', 1500);
        const p = new THREE.Vector3(V.x, 1.0, 0);
        for (let i = 0; i < 26; i++) {   // ценники
          const tag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.01), new THREE.MeshStandardMaterial({ color: i % 3 ? '#fff6c0' : '#ffd23a', roughness: 0.7, emissive: '#221100' }));
          fx.addGib(tag, p.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), rnd(-0.8, 0.8), 0)), 0.8);
        }
        fx.bleed(p, new THREE.Vector3(0, 1, 0), 60, 4, 1.4); fx.shock(p, 2.4, '#ff2020', 0.5); fx.streak(p, '#ff6060', 40, 8, 0.4, 3, 0.06);
        sfx('splat'); shake = 0.3; whiteFlash(0.4); PF.chroma = 0.03;
      });
      hide = true;
    }
  } else if (K === 'bite') {
    ap = el < 700 ? seqPose('bite', clamp(el, 0, 300), {}) : el < 1300 ? POSE.stance : POSE.victory;
    if (el < 450) V.ov = null;
    A.ov = { pose: ap, k: 30, dx: el < 700 ? dirx * clamp(el / 400, 0, 1) * 0.5 : dirx * 0.5 * (1 - clamp((el - 700) / 500, 0, 1)) };
    if (el > 400) once('bite', () => sfx('bite'));
    if (el > 450) once('head', () => {
      const hp = V.rig.headWorld();
      V.rig.headless = true;
      fx.gib(hp, LOOKS[V.char].body, 4);
      const head = new THREE.Group();
      head.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: LOOKS[V.char].skin, roughness: 0.6 })));
      if (V.char !== 'frog') { const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load('/faces/' + V.char + '.jpg') })); face.position.z = 0.115; head.add(face); }
      fx.addGib(head, hp, 1, new THREE.Vector3(dirx * 1.5, 5.5, 0.6));
      sfx('splat'); play('death1', 1.1, 1); shake = 0.2;
    });
    if (el > 450 && el < 2200) fx.fountain(V.rig.boneWorld('Neck', new THREE.Vector3()).add(new THREE.Vector3(0, 0.08, 0)), 3);
    vp = el < 1700 ? dizzy() : POSE.down; vk = el < 1700 ? 6 : 4;
    sq = null;
    V.ov = { pose: vp, k: vk };
    return fatalCam(V, el, 3800);
  } else if (K === 'scream') {
    ap = el < 2000 ? seqPose('scream', 350, {}) : POSE.victory2;
    if (el > 250 && el < 1800 && (!fin.nr || now() - fin.nr > 220)) {
      fin.nr = now();
      const hp = A.rig.headWorld();
      fx.ring(hp.clone().lerp(V.rig.headWorld(), 0.3 + Math.random() * 0.4), '#7dff9a', 'x', 0.7, 0.45, 0.025);
      sfx('scream');
    }
    V.rig.headScale = 1 + ease(clamp((el - 300) / 1500, 0, 1)) * 1.7;
    if (el > 300 && el < 1800) { vp = dizzy(); vp.hdr = rnd(-0.2, 0.2); vk = 30; }
    if (el > 1800) once('pop', () => {
      const hp = V.rig.headWorld();
      V.rig.headless = true; V.rig.headScale = 1;
      fx.bleed(hp, new THREE.Vector3(0, 1, 0), 90, 4, 1.4); fx.gib(hp, '#7a0000', 12);
      sfx('splat'); sfx('boom'); shake = 0.3; whiteFlash(0.3);
    });
    if (el > 1800 && el < 2600) fx.fountain(V.rig.boneWorld('Neck', new THREE.Vector3()).add(new THREE.Vector3(0, 0.08, 0)), 2);
    if (el > 2300) { vp = POSE.down; vk = 4; }
  } else if (K === 'tongue') {
    ap = el < 1700 ? seqPose('tongue', 400, {}) : P({ hL: [0.15, 1.05, 0.25], hR: [-0.15, 1.05, 0.25], sp: -0.15, hdp: -0.2, hip: [0, 0, 0] }, POSE.victory);
    if (el > 300) once('tg', () => {
      const dist = Math.abs(V.x - A.x);
      const tg = fx.tongue(A.rig.headWorld(), dirx, dist, 1.4);
      tg.follow = () => A.rig.headWorld().add(new THREE.Vector3(dirx * 0.12, -0.12, 0.05));
      sfx('tongue');
    });
    if (el > 600) {
      const k = ease(clamp((el - 600) / 1000, 0, 1));
      vdx = -dirx * k * (Math.abs(V.x - A.x) - 0.25);
      const s = Math.max(0.03, 1 - k * 0.97); sq = [s, s, s];
      vp = P({ rp: -0.3, pv: 0.9 }, POSE.grabbed); vk = 10;
    }
    if (el > 1600) { hide = true; once('gulp', () => sfx('gulp')); }
  } else if (K === 'spit') {
    ap = el < 1200 ? (Math.floor(el / 300) % 2 ? seqPose('spit', 300, {}) : seqPose('spit', 200, {})) : POSE.victory;
    if (el > 250 && el < 1200 && Math.random() < 0.6) {
      const from = A.rig.headWorld().add(new THREE.Vector3(dirx * 0.15, -0.1, 0));
      fx.glowAt(from, '#8aff2a', 0.5, new THREE.Vector3(dirx * rnd(3, 5), rnd(0.5, 2), rnd(-0.3, 0.3)));
    }
    if (el > 500) {
      once('sizzle', () => { sfx('sizzle'); sfx('spit'); });
      const k = clamp((el - 500) / 2100, 0, 1);
      V.rig.setTint('#5a8a10', Math.min(1, k * 1.5));
      sq = [1 + k * 0.6, Math.max(0.02, 1 - ease(k)), 1 + k * 0.6];
      if (Math.random() < 0.4) fx.dust(new THREE.Vector3(V.x + rnd(-0.3, 0.3), rnd(0.1, 1.2 * (1 - k)), 0), 1, '#7acc2a', 0.6, 0.7);
      if (!acid) { acid = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshStandardMaterial({ color: '#4a8a00', emissive: '#2a6a00', roughness: 0.1, transparent: true, opacity: 0.85, depthWrite: false })); acid.rotation.x = -PI / 2; scene.add(acid); }
      acid.position.set(V.x, 0.012, 0); acid.scale.setScalar(0.1 + k * 0.9);
      vp = POSE.dizzy; vk = 4;
      hide = k >= 1;
    }
  } else if (K === 'ball') {
    ap = el < 1300 ? P({ hR: [-0.1, 2.1, 0.2], hy: 0, sy: 0, sp: -0.2, hdp: -0.4 }, POSE.victory) : POSE.victory2;
    if (el > 600) {
      if (!bigBall) {
        bigBall = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 24), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
        bigBall.castShadow = true; scene.add(bigBall);
        sfx('whooshBig');
      }
      if (el < 1300) {
        const k = (el - 600) / 700;
        bigBall.position.set(V.x, 1.3 + (1 - k * k) * 14, 0);
        bigBall.rotation.z += dt * 3;
      } else {
        const k = (el - 1300) / 1800;
        bigBall.position.set(V.x + dirx * k * 9, 1.3 + Math.abs(Math.sin(k * PI * 2.2)) * 2.5 * (1 - k), 0);
        bigBall.rotation.z -= dirx * dt * 6;
      }
    }
    if (el > 1300) {
      once('squash', () => {
        sfx('boom'); sfx('splat'); shake = 0.4; whiteFlash(0.3);
        const p = new THREE.Vector3(V.x, 0.2, 0);
        for (let i = 0; i < 8; i++) fx.bleed(p, new THREE.Vector3(Math.cos(i), 0.1, Math.sin(i) * 0.5), 12, 3.5);
        for (let i = 0; i < 10; i++) fx.decal(V.x + rnd(-1, 1), rnd(-0.6, 0.6), rnd(0.2, 0.5));
        fx.ring(new THREE.Vector3(V.x, 0.05, 0), '#d0a080', 'y', 3, 0.6);
      });
      sq = [1.8, 0.05, 1.8]; vp = POSE.down; vk = 30;
    }
  } else if (K === 'sky') {
    ap = el < 1100 ? seqPose('upper', clamp(el - 150, 0, 600), {}) : POSE.victory;
    if (el > 280 && el < 1500) {
      once('launch', () => {
        const p = V.rig.headWorld();
        fx.bleed(p, new THREE.Vector3(0, 1, 0), 50, 4); fx.flash(p, 2); sfx('fbhit'); sfx('crack'); play('hit', 0.7, 1);
        shake = 0.35; whiteFlash(0.4);
      });
      const k = (el - 280) / 1220;
      vdy = (1 - Math.pow(1 - k, 2)) * 32;
      vp = P({ rp: -k * 14, pv: 0.95 }, POSE.airhit); vk = 30;
    }
    if (el >= 1500 && el < 2600) { hide = true; vdy = 32; }
    if (el >= 2600 && el < 3000) {
      const k = (el - 2600) / 400; vdy = (1 - k * k) * 32; vp = P({ rp: -1.6 - k * 4, pv: 0.95 }, POSE.airhit); vk = 30;
      once('whistle', () => sfx('whooshBig'));
    }
    if (el >= 3000) {
      hide = true;
      once('explode', () => {
        const p = new THREE.Vector3(V.x, 0.4, 0);
        fx.gib(p, LOOKS[V.char].body, 16, V.char);
        fx.bleed(p, new THREE.Vector3(0, 1, 0), 120, 5, 1.5);
        for (let i = 0; i < 14; i++) fx.decal(V.x + rnd(-1.5, 1.5), rnd(-0.8, 0.8), rnd(0.2, 0.6));
        sfx('boom'); sfx('splat'); play('death2', 0.9, 1); shake = 0.5; whiteFlash(0.5);
      });
    }
  }
  if (ap) A.ov = { pose: ap, k: 20 };
  V.ov = { pose: vp, k: vk, dx: vdx, dy: vdy, sq, hide };
  if (fin.cam && K === 'hose') return fin.cam;
  return fatalCam(V, el, K === 'sky' ? 4400 : 3800, vdy);
}
function fatalCam(V, el, dur, vdy = 0) {
  const A = view(fin.by);
  const dirx = A ? Math.sign(V.x - A.x) || 1 : 1;
  const k = Math.min(1, el / dur);
  const ang = (0.15 + k * 0.55) * dirx;
  const d = 4.8 - k * 1.3;
  const cx = A ? V.x * 0.7 + A.x * 0.3 : V.x;
  const up = vdy < 6 ? vdy : 0;
  const ly = 1.0 + up * 0.5;
  return { pos: new THREE.Vector3(cx + Math.sin(ang) * d, 1.3 + k * 0.3 + up * 0.25, Math.cos(ang) * d), look: new THREE.Vector3(cx, ly, 0), cut: false };
}
const POO = { geo: new THREE.SphereGeometry(0.1, 10, 8), mat: [new THREE.MeshStandardMaterial({ color: '#5a3612', roughness: 0.3 }), new THREE.MeshStandardMaterial({ color: '#6e4a1e', roughness: 0.4 })] };
let TRUCK_PARTS = null;
function buildPooTruck() {   // оранжевый говновоз с цистерной
  if (!TRUCK_PARTS) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#f07a18'; g.fillRect(0, 0, 512, 18); g.fillRect(0, 110, 512, 18);
    g.fillStyle = '#2a1a0a'; g.font = 'bold 54px Arial'; g.textAlign = 'center'; g.fillText('АССЕНИЗАЦИЯ', 256, 80);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    TRUCK_PARTS = {
      orange: new THREE.MeshStandardMaterial({ color: '#f07a18', roughness: 0.45, metalness: 0.2 }), dark: new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: '#1a2a40', roughness: 0.1, metalness: 0.6 }), steel: new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.3, metalness: 0.9 }),
      tank: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.15 }), tire: new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 }),
      light: new THREE.MeshStandardMaterial({ color: '#fff6d0', emissive: '#fff2c0', emissiveIntensity: 3 }),
      wheel: new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), hub: new THREE.CylinderGeometry(0.2, 0.2, 0.32, 10),
    };
  }
  const M = TRUCK_PARTS, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; body.add(o); return o; };
  // рама, кабина (впереди, +x), цистерна сзади
  box(5.6, 0.25, 1.3, M.dark, 0, 0.75, 0);
  box(1.5, 1.6, 2.1, M.orange, 2.15, 1.7, 0); box(0.05, 0.75, 1.8, M.glass, 2.92, 2.05, 0); box(1.0, 0.6, 0.05, M.glass, 2.2, 2.05, 1.06); box(1.0, 0.6, 0.05, M.glass, 2.2, 2.05, -1.06);
  box(0.3, 0.5, 2.1, M.orange, 2.95, 1.1, 0); box(0.08, 0.2, 2.15, M.steel, 3.05, 0.95, 0);
  for (const z of [-0.75, 0.75]) box(0.06, 0.18, 0.3, M.light, 3.12, 1.15, z);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 3.7, 28), M.tank); tank.rotation.z = Math.PI / 2; tank.rotation.x = Math.PI; tank.position.set(-0.75, 1.9, 0); tank.castShadow = true; body.add(tank);
  for (const x of [-2.6, 1.1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.08, 28), M.orange); cap.rotation.z = Math.PI / 2; cap.position.set(x, 1.9, 0); body.add(cap); }
  const hatch = new THREE.Group(); hatch.position.set(-2.66, 1.3, 0); body.add(hatch);
  const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), M.steel); hm.rotation.z = Math.PI / 2; hm.position.set(-0.03, -0.2, 0); hatch.add(hm);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 12), M.steel); pipe.rotation.z = Math.PI / 2; pipe.position.set(-2.55, 1.1, 0); body.add(pipe);
  const valve = new THREE.Object3D(); valve.position.set(-2.85, 1.1, 0); body.add(valve);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff8a00', emissive: '#ff7000', emissiveIntensity: 3 })); beacon.position.set(2.1, 2.6, 0); body.add(beacon);
  const exhaust = new THREE.Object3D(); exhaust.position.set(1.4, 2.6, -0.9); body.add(exhaust);
  box(0.08, 1.2, 0.08, M.steel, 1.4, 2.0, -0.9);
  const wheels = [];
  for (const x of [2.1, -1.2, -2.1]) for (const z of [-0.95, 0.95]) {
    const w = new THREE.Group(); const tr = new THREE.Mesh(M.wheel, M.tire); tr.rotation.x = Math.PI / 2; w.add(tr); const hb = new THREE.Mesh(M.hub, M.steel); hb.rotation.x = Math.PI / 2; w.add(hb);
    w.position.set(x, 0.42, z); tr.castShadow = true; g.add(w); wheels.push(w);
  }
  scene.add(g);
  return { g, body, wheels, hatch, valve, beacon, exhaust };
}
function clearFatality() {
  if (scanBar) { scene.remove(scanBar); scanBar = null; }
  if (ratSwarm) { for (const s of ratSwarm) scene.remove(s.r); ratSwarm = null; }
  if (pooPile) { scene.remove(pooPile); pooPile = null; }
  if (fin && fin.truck) { scene.remove(fin.truck.g); fin.truck = null; }
  if (bigBall) { scene.remove(bigBall); bigBall = null; }
  if (acid) { scene.remove(acid); acid = null; }
  for (const v of F.values()) v.ov = null;
}

// ================= Камера =================
const camPos = new THREE.Vector3(0, 2.5, 10), camLook = new THREE.Vector3(0, 1, 0);
let previewRig = null, previewT = 0, previewMove = null;
function updateCamera(dt, t) {
  let pos, look, cut = false, kk = 5;
  const c = cineFrame(t);
  const fz = phase === 'fatality' || (phase === 'matchEnd' && fin) ? fatalityFrame(t, dt) : null;
  if (!fin && (bigBall || acid || scanBar || ratSwarm || pooPile)) clearFatality();
  if (fin && phase !== 'fatality' && phase !== 'matchEnd') { clearFatality(); fin = null; }
  if (!cine && !fin) for (const v of F.values()) v.ov = null;
  updateXray();
  if (c) { pos = c.pos; look = c.look; cut = c.cut; kk = 10; }   // смертельный удар: камера постановки
  else if (xray && fz) {   // рентген в добивании: камера наезжает на ломающуюся кость (в смертельном ударе — без смены камеры)
    const bp = xray.v.rig.boneWorld(xray.part === 'Spine1' ? 'Spine1' : xray.part, new THREE.Vector3());
    const side = Math.sign(camPos.x - bp.x) || 1;
    pos = new THREE.Vector3(bp.x + side * 0.55, bp.y + 0.12, 1.05); look = bp; kk = 14;
  }
  else if (fz) { pos = fz.pos; look = fz.look; kk = 3; }   // добивание: камера добивания
  else if ($('lobby').style.display !== 'none' && previewRig && !Q.get('cam')) {
    pos = new THREE.Vector3(1.25, 1.5, 3.0); look = new THREE.Vector3(2.15, 1.2, 0); kk = 4;
  } else if (S && S.fighters.length === 2 && F.size === 2) {
    const [a, b] = S.fighters.map(f => F.get(f.id));
    const mid = clamp((a.x + b.x) / 2, -3.3, 3.3), sep = Math.abs(a.x - b.x);
    const ymax = Math.max(a.y, b.y);
    const dist = clamp(3.4 + sep * 0.62, 4.3, 7.6);
    pos = new THREE.Vector3(mid, 1.85 + ymax * 0.35, dist); look = new THREE.Vector3(mid, 1.0 + ymax * 0.45, 0);
    const it = (now() - introCam) / 1800;
    if (phase === 'intro' && it < 1) { const e = ease(it); pos.lerp(new THREE.Vector3(mid + 4, 3.2, 10), 1 - e); }
    if (koCam && now() - koCam.t0 < 1600) {
      const v = F.get(koCam.id);
      if (v) { const k = ease(Math.min(1, (now() - koCam.t0) / 500)); pos.lerp(new THREE.Vector3(v.x + 0.6, 1.0, 2.6), k * 0.8); look.lerp(new THREE.Vector3(v.x, 0.6 + v.y, 0), k * 0.8); }
    }
    if (phase === 'finish') { pos.z -= 0.8; }
  } else {
    pos = Q.get('cam') ? new THREE.Vector3(...Q.get('cam').split(',').map(Number)) : new THREE.Vector3(Math.sin(t * 0.1) * 4, 2.6, 8.5); look = Q.get('look') ? new THREE.Vector3(...Q.get('look').split(',').map(Number)) : new THREE.Vector3(0, 1.5, -2); kk = Q.get('cam') ? 50 : 1;
  }
  if (cut) { camPos.copy(pos); camLook.copy(look); }
  else { const k = 1 - Math.exp(-kk * dt); camPos.lerp(pos, k); camLook.lerp(look, k); }
  shake = Math.max(0, shake - dt * 0.9);
  const sh = shake * shake * 2.5;
  camera.position.copy(camPos).add(new THREE.Vector3(rnd(-sh, sh), rnd(-sh, sh), 0));
  camera.lookAt(camLook);
}

// ================= HUD =================
let redFlashLevel = 0;
function redFlash(k) { redFlashLevel = Math.max(redFlashLevel, k); }
let whiteLevel = 0;
function whiteFlash(k) { whiteLevel = Math.max(whiteLevel, k); }
function setBars(on) { const h = on ? '9vh' : '0'; $('bars').style.height = h; $('bars2').style.height = h; }
let bannerTimer = null;
function showBanner(text, sub, red) {
  const t = document.querySelector('#banner .t'), s = document.querySelector('#banner .s');
  t.textContent = text; s.textContent = sub || '';
  t.classList.toggle('red', !!red);
  t.classList.remove('on'); s.classList.remove('on');
  void t.offsetWidth;
  t.classList.add('on'); if (sub) setTimeout(() => s.classList.add('on'), 600);
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { t.classList.remove('on'); s.classList.remove('on'); }, sub ? 2400 : 1800);
}
let smallTimer = null;
function smallText(text, color, ms = 1200) {
  const el = $('small'); el.textContent = text; el.style.color = color; el.style.opacity = 1;
  clearTimeout(smallTimer); smallTimer = setTimeout(() => el.style.opacity = 0, ms);
}
function setT(el, v) { v = String(v); if (el._t !== v) { el._t = v; el.textContent = v; } }
function setS(el, k, v) { const c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } }
function updateHud() {
  const show = S && S.fighters.length === 2 && phase !== 'waiting';
  setS($('hud'), 'display', show ? 'block' : 'none');
  if (!show) return;
  S.fighters.forEach((f, i) => {
    const side = $(i === 0 ? 'sideL' : 'sideR');
    const pf = side.querySelector('.pf');
    if (pf.dataset.c !== f.char) { pf.src = '/faces/' + f.char + '.jpg'; pf.dataset.c = f.char; setS(pf, 'borderColor', CHARS[f.char] ? CHARS[f.char].color : '#d4a017'); }
    setT(side.querySelector('.nm'), f.name + (f.id === myId ? ' (ты)' : '') + (CHARS[f.char] ? ' — ' + CHARS[f.char].name : ''));
    const fill = side.querySelector('.fill'), dmg = side.querySelector('.dmg');
    setS(fill, 'width', f.hp + '%'); setS(dmg, 'width', f.hp + '%');
    fill.className = 'fill' + (f.hp < 25 ? ' crit' : f.hp < 50 ? ' low' : '');
    const segs = side.querySelectorAll('.meter div');
    segs.forEach((sg, k) => { const v = clamp((f.meter - k * 50) * 2, 0, 100); setS(sg.firstChild, 'width', v + '%'); sg.classList.toggle('full', v >= 100); });
    side.querySelectorAll('.wins span').forEach((w, k) => w.classList.toggle('on', f.wins > k));
    const sp = side.querySelectorAll('.sp b');
    sp[0].classList.toggle('rdy', f.cd1 <= 0); sp[1].classList.toggle('rdy', f.cd2 <= 0);
    if (sp[2]) { setS(sp[2], 'display', f.cd3 >= 0 ? '' : 'none'); sp[2].classList.toggle('rdy', f.cd3 === 0); }
    const tag = side.querySelector('.fbtag');
    setS(tag, 'display', f.fb && !f.dead ? 'block' : 'none');
    setT(tag, f.id === myId ? 'СМЕРТЕЛЬНЫЙ УДАР: Y' : 'СМЕРТЕЛЬНЫЙ УДАР');
  });
  setT($('timer'), S.timer);
  setT($('roundtxt'), 'РАУНД ' + S.round);
}
function updateQueue(s) {
  const q = $('queue');
  if (!joined) return;
  const humans = s.queue.filter(p => !p.bot).length, bot = s.queue.some(p => p.bot);
  const html = '<h4>Очередь</h4>' + s.queue.map((p, i) => `<div>${i < 2 ? '⚔️' : (i - 1) + '.'} ${esc(p.name)}${p.id === myId ? ' (ты)' : ''} · ${p.score}🏆</div>`).join('')
    + (humans === 1 && !bot && s.phase === 'waiting' ? '<button id="callBot">🤖 Позвать компьютер</button>' : '');
  if (q._h === html) return; q._h = html; q.innerHTML = html;
  const b = $('callBot'); if (b) b.onclick = () => socket.emit('bot');
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ================= Лобби =================
let chosen = 'ded';
try { chosen = localStorage.getItem('btChar') || 'ded'; $('name').value = localStorage.getItem('btName') || ''; } catch (e) {}
function buildLobby() {
  if (!CHARS[chosen]) chosen = 'ded';
  const grid = $('grid'); grid.innerHTML = '';
  for (const [id, ch] of Object.entries(CHARS)) {
    const d = document.createElement('div'); d.className = 'cell' + (id === chosen ? ' sel' : '');
    d.innerHTML = `<img src="/faces/${id}.jpg"><div class="c" style="background:${ch.color}"></div>`;
    d.onclick = () => { chosen = id; document.querySelectorAll('.cell').forEach(e => e.classList.remove('sel')); d.classList.add('sel'); showInfo(); makePreview(); sfx('whoosh'); };
    grid.appendChild(d);
  }
  showInfo(); makePreview();
}
function showInfo() {
  const ch = CHARS[chosen]; if (!ch) return;
  const h = document.querySelector('#info h2'); h.textContent = ch.name; h.style.color = ch.color;
  document.querySelector('#info p').innerHTML = `<b>I</b> (или ↓→ J) — ${ch.d1}<br><b>O</b> (или ←→ K) — ${ch.d2}` + (ch.d3 ? `<br><b>P</b> — ${ch.d3}` : '');
  buildMoves();
}
function makePreview() {
  if (!modelsReady || !CHARS[chosen]) return;
  if (previewRig && previewRig.char === chosen) return;
  if (previewRig) previewRig.rig.dispose();
  previewRig = { char: chosen, rig: new Rig(chosen, scene), cur: clonePose(POSE.stance) };
  previewT = 0; previewMove = null;
}
const PREVIEW_MOVES = ['jab', 'cross', 'kick', 'spin', 'upper', 'rh', 'kick2', 'over', 'kfin'];
function updatePreview(dt, t) {
  if (!previewRig) return;
  const inLobby = $('lobby').style.display !== 'none';
  previewRig.rig.setVisible(inLobby);
  if (!inLobby) return;
  previewT += dt * 1000;
  let pose;
  if (previewMove && previewT < 800) pose = seqPose(previewMove, previewT, {});
  else {
    if (previewT > 2600) { previewMove = PREVIEW_MOVES[Math.floor(Math.random() * PREVIEW_MOVES.length)]; previewT = 0; }
    pose = idlePose(previewRig.char, t);
  }
  pose = P({}, pose); pose.hdy -= 0.5;
  approach(previewRig.cur, pose, 1 - Math.exp(-25 * dt));
  previewRig.rig.apply(previewRig.cur, 2.0, 0, 0.3);
}
function startGame(vsBot, mode) {
  const name = $('name').value || 'Боец';
  training = mode === 'training';
  try { localStorage.setItem('btChar', chosen); localStorage.setItem('btName', name); } catch (e) {}
  socket.emit('join', { name, char: chosen, vsBot, mode });
  if (training) $('hint').innerHTML = 'ТРЕНИРОВКА · <b>T</b> — режим манекена (стоит / блок / сидя / прыгает / дерётся) · здоровье восстанавливается · шкала всегда полная · <b>Y</b> смертельный удар · <b>N</b> — сменить арену · <b>Esc</b> — выход в меню';
  $('lobby').style.display = 'none';
  $('hint').style.display = 'block'; $('queue').style.display = 'block'; $('musicBtn').style.display = 'block';
  joined = true;
  initAudio();
}
$('go').onclick = () => startGame(false);
$('goBot').onclick = () => startGame(true);
$('goTrain').onclick = () => startGame(false, 'training');
let training = false;
$('name').onkeydown = e => { if (e.key === 'Enter') startGame(false); };
$('musicBtn').onclick = e => { initAudio(); const on = toggleMusic(); e.currentTarget.textContent = on ? '🎵 Музыка (M)' : '🔇 Музыка (M)'; e.currentTarget.blur(); };

function buildMoves() {
  const ch = CHARS[chosen]; if (!ch) return;
  const rows = [
    ['J, J, K', 'Комбо «Тройка» — сбивает с ног'], ['J, K, J', 'Колено и апперкот — подбрасывает'], ['J, J, S+J', 'Комбо «Ракета» — подбрасывает'],
    ['K, K, K', 'Комбо «Вертушка»'], ['K, J, J', 'Локоть и апперкот'], ['S + J', 'Апперкот (подбрасывает для жонглирования)'],
    ['S + K', 'Подсечка (блок — только сидя)'], ['← + K', 'Удар ногой с разворота'], ['→ + J', 'Удар сверху (блок — только стоя)'],
    ['U', 'Бросок (блок не спасает)'], ['I  или  ↓ → J', ch.d1], ['O  или  ← → K', ch.d2], ...(ch.d3 ? [['P', ch.d3]] : []), ['удар + I/O', 'Отмена удара в спецприём, если попал'],
    ['→ → / ← ←', 'Рывок вперёд / отскок назад'], ['L во время комбо', 'ПРОЛОМ — сбросить чужое комбо (полшкалы)'],
    ['Y  или  I + O', 'СМЕРТЕЛЬНЫЙ УДАР — когда здоровья 30% и меньше, раз за бой'],
    ['Добивание: I', 'Своё добивание бойца (подойди близко)'], ['Добивание: O', '«В небеса» — апперкот и взрыв (вплотную)'],
  ];
  $('moves').innerHTML = `<h3 class="impact">${ch.name}: приёмы</h3><table>${rows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</table><div class="cap">H — закрыть</div>`;
}

// ================= Управление =================
const inp = { l: 0, r: 0, u: 0, d: 0, b: 0 };
const KEYMAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', Space: 'u', KeyS: 'd', ArrowDown: 'd', KeyL: 'b', ShiftLeft: 'b' };
const ATKMAP = { KeyJ: 'p', KeyK: 'k', KeyI: 's1', KeyO: 's2', KeyP: 's3', KeyU: 'g', KeyY: 'fb', KeyZ: 'p', KeyX: 'k', KeyC: 's1', KeyV: 's2', KeyB: 'g' };
function sendInput() { socket.emit('in', inp); }
// пинг до сервера — чтобы свой боец откликался на нажатия сразу, без задержки сети
let rtt = 100;
setInterval(() => { const t0 = now(); socket.emit('pg', () => { rtt = rtt * 0.7 + Math.min(400, now() - t0) * 0.3; }); }, 2000);
let pendSpec = null;
function myFighter() { return S && S.fighters.find(f => f.id === myId); }
addEventListener('keydown', e => {
  if (e.code === 'KeyH' && joined && !e.repeat) { const m = $('moves'); m.style.display = m.style.display === 'block' ? 'none' : 'block'; }
  if (!joined) return;
  if (training && e.code === 'KeyT' && !e.repeat) socket.emit('tmode');
  if (training && e.code === 'Escape') location.reload();
  if (e.code === 'KeyM' && !e.repeat) { const on = toggleMusic(); $('musicBtn').textContent = on ? '🎵 Музыка (M)' : '🔇 Музыка (M)'; }
  if (KEYMAP[e.code]) {
    e.preventDefault();
    const k = KEYMAP[e.code];
    if (!inp[k]) { inp[k] = 1; sendInput(); if (k === 'b') socket.emit('atk', 'br'); }
  }
  const a = ATKMAP[e.code];
  if (a && !e.repeat) {
    e.preventDefault();
    const me = myFighter();
    if ((a === 's1' || a === 's2') && me && me.fb) {
      // I+O вместе — смертельный удар
      if (pendSpec && pendSpec.a !== a) { clearTimeout(pendSpec.tm); pendSpec = null; socket.emit('atk', 'fb'); return; }
      pendSpec = { a, tm: setTimeout(() => { socket.emit('atk', a); pendSpec = null; }, 70) };
      return;
    }
    socket.emit('atk', a);
  }
});
addEventListener('keyup', e => { if (KEYMAP[e.code] && inp[KEYMAP[e.code]]) { inp[KEYMAP[e.code]] = 0; sendInput(); } });
addEventListener('blur', () => { for (const k in inp) inp[k] = 0; sendInput(); });

// ================= Цикл =================
let last = now();
function frame() {
  requestAnimationFrame(frame);
  const tn = now();
  const dtRaw = (tn - last) / 1000, dt = Math.min(0.05, dtRaw); last = tn;
  trackQuality(dtRaw);
  const t = tn / 1000;
  arena.update(t, dt);
  updateFighters(dt, t);
  updatePreview(dt, t);
  updateCamera(dt, t);
  fx.syncProjectiles(S ? S.proj : [], WX, t);
  fx.update(dt * fxTime, camera);
  updateHud();
  redFlashLevel = Math.max(0, redFlashLevel - dt * 1.2);
  whiteLevel = Math.max(0, whiteLevel - dt * 3);
  $('redflash').style.opacity = redFlashLevel;
  $('whiteflash').style.opacity = whiteLevel;
  fill.position.copy(camera.position).add(new THREE.Vector3(0.3, 0.4, 0)); fill.intensity = $('lobby').style.display !== 'none' ? 7 : 3;
  arena.key.target.position.set(camLook.x, 0, 0); arena.key.position.set(camLook.x + 4, 9, 7);
  PF.chroma = Math.max(0.0015, PF.chroma - dt * 0.12); PF.zoom = Math.max(0, PF.zoom - dt * 5); PF.fov = Math.max(0, PF.fov - dt * 14);
  const dTarget = now() < PF.desatT ? 0.75 : (phase === 'fatality' ? 0.25 : 0);
  PF.desat += (dTarget - PF.desat) * Math.min(1, dt * 4);
  post.uniforms.chroma.value = PF.chroma; post.uniforms.zoom.value = PF.zoom; post.uniforms.desat.value = PF.desat;
  post.uniforms.tintK.value = cine ? 0.35 : 0; post.uniforms.time.value = t % 10;
  const fovT = 36 - PF.fov;
  if (Math.abs(camera.fov - fovT) > 0.01) { camera.fov = fovT; camera.updateProjectionMatrix(); }
  // частицы: невидимые (прозрачность 0) не рисуем вовсе, видимые не рисуем в отражении воды
  scene.traverse(o => { if (o.isSprite || o.isPoints) o.layers.mask = o.material.opacity > 0.004 ? 2 : 4; });
  renderer.shadowMap.needsUpdate = (++shadowFrame % shadowEvery) === 0;
  composer.render();
}

loadBase().then(() => {
  modelsReady = true;
  $('loading').style.display = 'none';
  makePreview();
  if (S) syncFighters(S.fighters);
  if (Q.get('auto')) { chosen = Q.get('auto'); makePreview(); startGame(Q.get('bot') === '1', Q.get('mode') || undefined); }
}).catch(e => { $('loading').textContent = 'Ошибка загрузки модели: ' + e.message; });
frame();
