// Модель бойца со скелетом: клон Xbot, своя раскраска, наклейка-фото, аксессуары, IK-позы
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

let BASE = null;
const BASES = {};
// свои модели бойцов (аватары из селфи)
const CANE_DIR = -1, CANE_UP = 1;
const CUSTOM = { ball: '/models/ball.glb', hair: '/models/hair.glb' };
export async function loadBase() {
  if (BASE) return BASE;
  const loader = new GLTFLoader();
  const [g, ...rest] = await Promise.all([loader.loadAsync(window.MODEL || '/models/human.glb'), ...Object.values(CUSTOM).map(u => loader.loadAsync(u).catch(() => null))]);
  BASE = g.scene;
  Object.keys(CUSTOM).forEach((k, i) => { if (rest[i]) BASES[k] = rest[i].scene; });
  return BASE;
}

const texLoader = new THREE.TextureLoader();
const faceTex = {};
export function faceTexture(c) {
  if (!faceTex[c]) { faceTex[c] = texLoader.load('/faces/' + c + '.jpg'); faceTex[c].colorSpace = THREE.SRGBColorSpace; faceTex[c].anisotropy = 4; }
  return faceTex[c];
}

const NAMES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _e = new THREE.Euler();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function rotateWorld(bone, qW) {
  bone.getWorldQuaternion(_q2);
  bone.parent.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(qW).multiply(_q2));
  bone.updateMatrixWorld(true);
}
function setWorldQuat(bone, qW) {
  bone.parent.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(qW));
  bone.updateMatrixWorld(true);
}
function aim(bone, child, desiredW) {
  bone.getWorldPosition(_v);
  child.getWorldPosition(_v2);
  const cur = _v2.sub(_v).normalize();
  const des = _v3.copy(desiredW).sub(_v).normalize();
  _q.setFromUnitVectors(cur, des);
  rotateWorld(bone, _q);
}

// ---------- Внешний вид бойцов ----------
const LOOKS = {
  ded:    { jaw: 0.95, chin: 1.03, open: 0, skinK: [0.794, 0.749, 0.718], body: '#dfe8f4', pants: '#2f4f86', shoes: '#3a2a1a', hairC: '#eeeeee', skin: '#f0d0b8', scale: 0.98, beard: true, belt: '#2f8fe0' },
  fang:   { jaw: 0.97, chin: 1.05, open: 1, skinK: [0.768, 0.736, 0.712], body: '#b8281c', pants: '#151515', shoes: '#111111', hairC: '#140c0a', skin: '#e8c0a0', scale: 1.04, belt: '#e0b030' },
  hair:   { jaw: 0.96, chin: 1.02, skinK: [1.023, 0.97, 0.879], body: '#2a9a50', pants: '#3a2a18', shoes: '#2a1a10', hairC: '#6a4520', skin: '#f0c8a8', scale: 1.0, belt: '#6a4520' },
  frog:   { body: '#8040b0', pants: '#24142e', shoes: '#1a1a1a', hairC: '#2a1a10', skin: '#d8c0a0', scale: 0.97, belt: '#9be04a' },
  tongue: { eyes: 1.35, jaw: 0.93, chin: 1.04, open: 0.6, skinK: [0.688, 0.726, 0.74], body: '#e8b400', pants: '#262018', shoes: '#3a1a10', hairC: '#3a2410', skin: '#e8c0a0', scale: 1.0, belt: '#c0392b' },
  poo:    { jaw: 1.08, chin: 1.0, body: '#e0731e', pants: '#3a4636', shoes: '#141414', hairC: '#4a3020', skin: '#d8a088', scale: 1.02, belt: '#e0731e' },
  rat:    { body: '#2e5cc8', pants: '#2a52b0', shoes: '#1a1a1a', hairC: '#d8d4cc', skin: '#d8b0b0', scale: 0.98, belt: '#2e5cc8', animal: 'rat' },
  fat:    { jaw: 1.34, chin: 1.14, skin: '#e8b098', body: '#efebe0', pants: '#2b3c66', shoes: '#e8e8e8', hairC: '#2a1e16', scale: 1.06, fat: 1.75, belt: '#1a1a1a' },
  babka:  { jaw: 1.12, chin: 0.98, glasses: '#7a4a2a', body: '#6a3550', pants: '#2e2a30', shoes: '#2a1c14', hairC: '#bdb6ae', skin: '#ecc2b0', scale: 0.94, belt: '#6a3550' },
  ball:   { jaw: 1.24, chin: 0.98, glasses: true, skinK: [0.736, 0.765, 0.679], body: '#f08cb8', pants: '#24263a', shoes: '#f4f4f4', hairC: '#c89858', skin: '#f0c8b0', scale: 1.0, fat: true, belt: '#222' },
};
// кожа лягушки: зелёная, в пятнах и пупырышках
let frogTex = null;
export function frogTexture() {
  if (frogTex) return frogTex;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#4f9a2a'); gr.addColorStop(1, '#6fb83a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 8 + Math.random() * 26;
    g.fillStyle = `rgba(${20 + Math.random() * 25},${55 + Math.random() * 30},${10},${0.55 + Math.random() * 0.3})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.6 + Math.random() * 0.6), Math.random() * 3, 0, 7); g.fill();
    g.strokeStyle = 'rgba(200,220,80,0.35)'; g.lineWidth = 2; g.stroke();
  }
  for (let i = 0; i < 2500; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 1 + Math.random() * 2.5;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(170,220,90,0.5)' : 'rgba(30,60,10,0.4)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  frogTex = new THREE.CanvasTexture(c); frogTex.colorSpace = THREE.SRGBColorSpace; frogTex.wrapS = frogTex.wrapT = THREE.RepeatWrapping;
  return frogTex;
}
const headTex = {};
function headTexture(c) {
  if (!headTex[c]) { const t = texLoader.load('/faces/head_' + c + '.jpg'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; headTex[c] = t; }
  return headTex[c];
}
// шерсть крысы: серо-белая, штрихами
let furTex = null;
export function furTexture() {
  if (furTex) return furTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#c9c4bb'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, l = 150 + Math.random() * 105; g.strokeStyle = `rgba(${l},${l - 4},${l - 10},0.6)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 3 - 1.5, y + 4 + Math.random() * 6); g.stroke(); }
  for (let i = 0; i < 500; i++) { const x = Math.random() * 256, y = Math.random() * 256; g.strokeStyle = 'rgba(70,65,60,0.5)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 2 - 1, y + 5); g.stroke(); }
  furTex = new THREE.CanvasTexture(c); furTex.colorSpace = THREE.SRGBColorSpace; furTex.wrapS = furTex.wrapT = THREE.RepeatWrapping; furTex.repeat.set(2, 2);
  return furTex;
}
// красный леопардовый принт
let leoTex = null;
function scarfTexture() {   // красный платок с белыми и жёлтыми цветами
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#b3121c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 6;
    g.fillStyle = i % 3 ? '#f4ead8' : '#f2c230';
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.45, 0, 7); g.fill(); }
    g.fillStyle = '#7a3a10'; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill();
  }
  g.strokeStyle = '#f2c230'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 250);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}
function leopardTexture() {
  if (leoTex) return leoTex;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#c41a1a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 6 + Math.random() * 9;
    g.fillStyle = '#7a0a0a'; g.beginPath(); g.ellipse(x, y, r, r * 0.8, Math.random() * 3, 0, 7); g.fill();
    g.strokeStyle = '#120404'; g.lineWidth = 3 + Math.random() * 2;
    for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28; g.beginPath(); g.arc(x, y, r + 1, a, a + 1 + Math.random()); g.stroke(); }
  }
  leoTex = new THREE.CanvasTexture(c); leoTex.colorSpace = THREE.SRGBColorSpace; leoTex.wrapS = leoTex.wrapT = THREE.RepeatWrapping; leoTex.repeat.set(2, 2);
  return leoTex;
}
// перекраска текстуры одежды в цвет бойца (сохраняет складки и детали)
const tintCache = new Map();
function tintTexture(tex, color, keepK = 0.25) {
  if (!tex || !tex.image) return null;
  const key = tex.uuid + color;
  if (tintCache.has(key)) return tintCache.get(key);
  const img = tex.image, w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), px = d.data;
  const col = new THREE.Color(color); col.convertLinearToSRGB && 0;
  const cr = parseInt(color.slice(1, 3), 16), cg = parseInt(color.slice(3, 5), 16), cb = parseInt(color.slice(5, 7), 16);
  for (let i = 0; i < px.length; i += 4) {
    const L = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    const k = Math.min(1.6, L * 1.9);
    px[i] = Math.min(255, cr * k * (1 - keepK) + px[i] * keepK);
    px[i + 1] = Math.min(255, cg * k * (1 - keepK) + px[i + 1] * keepK);
    px[i + 2] = Math.min(255, cb * k * (1 - keepK) + px[i + 2] * keepK);
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = tex.flipY; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 4;
  tintCache.set(key, t);
  return t;
}
export { LOOKS };

function stdMat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o }); }

// футбольный мяч (текстура)
let ballTex = null;
export function ballTexture() {
  if (ballTex) return ballTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#111';
  const pent = (x, y, r) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); };
  for (const [x, y] of [[32, 64], [96, 30], [96, 98], [160, 64], [224, 30], [224, 98], [0, 20], [256, 20], [160, 0], [160, 128]]) pent(x, y, 16);
  g.strokeStyle = '#333'; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 128); g.stroke(); }
  ballTex = new THREE.CanvasTexture(c); ballTex.colorSpace = THREE.SRGBColorSpace;
  return ballTex;
}

export class Rig {
  constructor(char, scene) {
    this.char = char;
    this.scene = scene;
    const look = LOOKS[char] || LOOKS.ded;
    this.look = look;
    this.root = new THREE.Group();
    this.custom = !!BASES[char];
    this.model = SkeletonUtils.clone(this.custom ? BASES[char] : BASE);
    if (this.custom) {   // подгоняем рост своей модели к 1.8 м
      this.model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.model);
      const h = box.max.y - box.min.y;
      if (h > 0.5 && Math.abs(h - 1.8) > 0.05) this.model.scale.multiplyScalar(1.8 / h);
      this.model.position.y -= box.min.y * (1.8 / h);
    }
    this.root.add(this.model);
    this.root.scale.setScalar(look.scale);
    this.bones = {};
    this.model.traverse(o => {
      if (o.isBone) this.bones[o.name.replace('mixamorig', '')] = o;
    });
    // материалы: кожа, одежда в цветах бойца
    this.mats = [];
    this.model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const n = o.name;
      const frog = char === 'frog';
      if (n === 'Wolf3D_Headwear' || o.material.name === 'Wolf3D_Headwear') { o.visible = false; return; }
      if ((frog || look.animal) && /Eye|Teeth|Head|Beard/.test(n)) { o.visible = false; return; }
      if (/Beard/.test(n)) { o.visible = false; return; }
      if (o.morphTargetInfluences && look.open) o.morphTargetInfluences[0] = look.open;
      if (/Eye/.test(n) && look.eyes) {   // выпученные глаза
        o.geometry = o.geometry.clone(); o.geometry.computeBoundingBox();
        const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
        const pa = o.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) { pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * look.eyes, c.y + (pa.getY(i) - c.y) * look.eyes, c.z + (pa.getZ(i) - c.z) * look.eyes + 0.004); }
        pa.needsUpdate = true;
      }
      const src = o.material;
      let m = src.clone();
      const mn = src.name;
      if (this.custom) { m.userData.base = m.color.clone(); o.material = m; this.mats.push(m); return; }
      if (frog && /Outfit|Body|Skin/.test(mn)) { m.map = frogTexture(); m.color.set('#ffffff'); m.roughness = 0.55; m.metalness = 0; m.normalMap = null; m.roughnessMap = null; m.metalnessMap = null; }
      else if (look.leopard && mn === 'Wolf3D_Outfit_Top') { m.map = leopardTexture(); m.color.set('#ffffff'); m.roughness = 0.7; }
      else if (mn === 'Wolf3D_Outfit_Top') { this._topMap = src.map; m.map = tintTexture(src.map, look.body, 0.15) || m.map; }
      else if (mn === 'Wolf3D_Outfit_Bottom') m.map = tintTexture(src.map, look.pants, 0.1) || m.map;
      else if (mn === 'Wolf3D_Outfit_Footwear') m.map = tintTexture(src.map, look.shoes, 0.2) || m.map;
      else if (mn === 'Wolf3D_Skin') {
        m.map = headTexture(char);
        if (look.jaw) {   // форма лица под человека: ширина скул и челюсти, длина подбородка
          o.geometry = o.geometry.clone();
          const pa = o.geometry.attributes.position;
          for (let i = 0; i < pa.count; i++) {
            const y = pa.getY(i); const t = Math.min(1, Math.max(0, (1.71 - y) / 0.1));
            pa.setX(i, pa.getX(i) * (1 + (look.jaw - 1) * t));
            if (y < 1.66) pa.setY(i, 1.66 + (y - 1.66) * look.chin);
          }
          pa.needsUpdate = true; o.geometry.computeVertexNormals();
        }
      }
      else if (look.animal === 'rat' && mn === 'Wolf3D_Body') { m.map = furTexture(); m.color.set('#e8c8c8'); }
      else if (mn === 'Wolf3D_Body' && look.skinK) m.color.setRGB(look.skinK[0], look.skinK[1], look.skinK[2]);
      let mm = m;
      if (/Outfit/.test(mn) && !frog) {   // ткань: мягкий блеск по краям
        mm = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, color: m.color, roughness: Math.max(0.6, m.roughness || 0.8), metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') });
      }
      mm.userData.base = mm.color.clone();
      o.material = mm; m = mm;
      this.mats.push(o.material);
    });
    this.bodyMat = new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.6 });   // для ошмётков и голов
    // полный боец: шире туловище
    if (look.fat && !this.custom) {
      const sp = this.bones.Spine, s1 = this.bones.Spine1;
      const fx = look.fat === true ? 1.38 : look.fat, fz = fx * 1.09;
      sp.scale.set(fx, 1.0, fz);
      for (const n of ['Neck', 'LeftShoulder', 'RightShoulder']) { const b = this.bones[n]; b.scale.set(1 / fx, 1, 1 / fz); }
      const ul = this.bones.LeftUpLeg, ur = this.bones.RightUpLeg;
      const lk = look.fat === true ? 1.15 : 1.3;
      ul.scale.set(lk, 1, lk); ur.scale.set(lk, 1, lk);
      this.bones.LeftLeg.scale.set(1 / lk, 1, 1 / lk); this.bones.RightLeg.scale.set(1 / lk, 1, 1 / lk);
      if (look.fat !== true) for (const n of ['LeftArm', 'RightArm']) this.bones[n].scale.set(1.25, 1, 1.25);
    }

    // кулаки: сгибаем пальцы в позе покоя
    this.model.updateMatrixWorld(true);
    for (const side of ['Left', 'Right']) {
      const sgn = side === 'Left' ? -1 : 1;
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
        [1.2, 1.5, 1.0].forEach((ang, i) => {
          const b = this.bones[side + 'Hand' + f + (i + 1)];
          if (!b) return;
          if (!this.custom) { rotateWorld(b, _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), sgn * ang)); return; }
          // своя модель: ось сгиба — поперёк пальца и ладони, кончик уходит к ладони
          const child = b.children.find(c => c.isBone); if (!child) return;
          const p0 = b.getWorldPosition(new THREE.Vector3()), p1 = child.getWorldPosition(new THREE.Vector3());
          const dir = p1.clone().sub(p0).normalize();
          const hand = this.bones[side + 'Hand'], hp = hand.getWorldPosition(new THREE.Vector3());
          const thumb = this.bones[side + 'HandThumb1'], tp = thumb ? thumb.getWorldPosition(new THREE.Vector3()) : hp.clone().add(new THREE.Vector3(0, 0, 0.05));
          const across = tp.clone().sub(hp); across.sub(dir.clone().multiplyScalar(across.dot(dir))).normalize();
          const palm = new THREE.Vector3().crossVectors(dir, across).normalize();
          // ладонь смотрит вниз-вперёд: выбираем сторону, где большой палец
          const axis = new THREE.Vector3().crossVectors(dir, palm.y > 0 ? palm.clone().negate() : palm).normalize();
          rotateWorld(b, _q.setFromAxisAngle(axis, ang));
        });
      }
      const th = this.bones[side + 'HandThumb2'];
      if (th && !this.custom) rotateWorld(th, _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), sgn * 0.6));
      if (this.custom) {   // большой палец прижимаем поверх кулака
        const hand = this.bones[side + 'Hand'], mid = this.bones[side + 'HandMiddle1'], t1 = this.bones[side + 'HandThumb1'];
        if (hand && mid && t1) {
          const ax = mid.getWorldPosition(new THREE.Vector3()).sub(hand.getWorldPosition(new THREE.Vector3())).normalize();
          const up = new THREE.Vector3(0, 1, 0), pn = new THREE.Vector3().crossVectors(ax, up).normalize();
          rotateWorld(t1, _q.setFromAxisAngle(pn, -0.9 * sgn));
        }
      }
    }
    // поза покоя
    this.rest = {};
    this.allBones = [];
    this.model.traverse(o => { if (o.isBone) { this.allBones.push(o); o.userData.rq = o.quaternion.clone(); o.userData.rp = o.position.clone(); o.userData.rs = o.scale.clone(); } });
    this.model.updateMatrixWorld(true);
    const rw = {};
    for (const n of NAMES) {
      const b = this.bones[n];
      const p = new THREE.Vector3(), q = new THREE.Quaternion();
      b.getWorldPosition(p); b.getWorldQuaternion(q);
      // корень в покое — масштаб look.scale, переводим в координаты корня
      this.root.worldToLocal(p);
      rw[n] = { p, q };
    }
    this.rw = rw;
    const len = (a, b) => rw[a].p.distanceTo(rw[b].p);
    this.L = {
      arm: len('LeftArm', 'LeftForeArm'), fore: len('LeftForeArm', 'LeftHand'),
      thigh: len('LeftUpLeg', 'LeftLeg'), shin: len('LeftLeg', 'LeftFoot'),
    };
    this.extras = [];
    this.buildExtras(char);
    scene.add(this.root);
    this.flash = 0;
    this.headScale = 1;
    this.headless = false;
  }

  // аксессуар, который следует за костью (позиция задаётся в координатах корня покоя)
  attach(boneName, mesh, offset = [0, 0, 0], opts = {}) {
    const b = this.bones[boneName];
    mesh.castShadow = opts.shadow !== false;
    this.scene.add(mesh);
    this.extras.push({ b, mesh, rq: this.rw[boneName] ? this.rw[boneName].q.clone() : (() => { const q = new THREE.Quaternion(); b.getWorldQuaternion(q); return q; })(), off: new THREE.Vector3(...offset), opts });
    return mesh;
  }

  buildExtras(char) {
    const look = this.look;
    this.faceMat = new THREE.MeshStandardMaterial();   // совместимость (наклейки больше нет)
    if (this.custom) return;   // своя модель — уже с причёской, очками и одеждой
    const headP = this.rw.Head.p;
    const rel = (x, y, z) => [x - headP.x, y - headP.y, z - headP.z];   // точка модели в покое -> смещение от кости головы
    const hm = stdMat(look.hairC, { roughness: 0.9 });
    const hairBase = new THREE.Group();
    if (char === 'ded' || char === 'ball') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.104, 22, 14, 0, Math.PI * 2, 0, Math.PI * (char === 'ball' ? 0.22 : 0.45)), hm);
      cap.scale.set(1.02, 1.0, 1.08);
      hairBase.add(cap);
      if (char === 'ded') {   // седые лохматые волосы, видны из-под шляпы
        cap.geometry = new THREE.SphereGeometry(0.106, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
        const cp = cap.geometry.attributes.position;
        for (let i = 0; i < cp.count; i++) { const k = 1 + Math.random() * 0.12; cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * k, cp.getZ(i) * k); }
        cap.geometry.computeVertexNormals(); cap.scale.set(1.08, 1.0, 1.08); cap.rotation.x = -0.35;
      }
      if (char === 'ball') { cap.rotation.x = 0.5; cap.position.z = 0.02; cap.scale.set(1.0, 1.3, 1.1); }
    }
    this.attach('Head', hairBase, rel(0, 1.735, 0.022));



    if (char === 'ded') {
      // соломенная шляпа-конус
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.2, 24, 1, true), stdMat('#d9c27a', { roughness: 0.9, side: THREE.DoubleSide }));
      const g = new THREE.Group(); g.add(hat); hat.position.y = 0.0;
      this.attach('Head', g, rel(0, 1.86, -0.01), { shadow: false });
    }
    if (char === 'fang') {   // вампирские клыки
      for (const sx of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.022, 8), stdMat('#f4f0e0', { roughness: 0.2 }));
        f.rotation.x = Math.PI; this.attach('Head', f, rel(sx * 0.014, 1.652, 0.112));
        const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.018, 8), f.material); this.attach('Head', f2, rel(sx * 0.013, 1.632, 0.108));
      }
    }
    if (char === 'hair') {
      const hair = new THREE.Group();
      const hm = stdMat(look.hairC, { roughness: 0.95 });
      // длинные волосы: изогнутые пряди с прозрачной текстурой
      const hc = document.createElement('canvas'); hc.width = 128; hc.height = 512;
      const hg = hc.getContext('2d');
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * 128, w = 1 + Math.random() * 3, len = 380 + Math.random() * 132;
        const l = 50 + Math.random() * 50;
        hg.strokeStyle = `rgba(${l + 40},${l + 10},${l - 20},${0.6 + Math.random() * 0.4})`; hg.lineWidth = w;
        hg.beginPath(); hg.moveTo(x, 0); hg.bezierCurveTo(x + Math.random() * 10 - 5, len * 0.4, x + Math.random() * 16 - 8, len * 0.7, x + Math.random() * 20 - 10, len); hg.stroke();
      }
      const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace;
      const hmat = new THREE.MeshStandardMaterial({ map: ht, color: look.hairC, alphaTest: 0.35, transparent: false, side: THREE.DoubleSide, roughness: 0.85 });
      for (let i = 0; i < 9; i++) {
        const a0 = -1.95 + i / 8 * 3.9;           // от виска через затылок к виску
        const card = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.15, 0.36, 6, 8, true, a0 - 0.32, 0.64), hmat);
        const cp = card.geometry.attributes.position;
        for (let k = 0; k < cp.count; k++) { const y = cp.getY(k); cp.setZ(k, cp.getZ(k) - (0.18 - y) * 0.08); }
        card.geometry.computeVertexNormals();
        card.position.set(0, -0.15 - Math.random() * 0.02, -0.005);
        card.rotation.y = Math.PI;     // ноль цилиндра — спереди, разворачиваем к затылку
        hair.add(card);
      }
      const hcap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: ht, color: look.hairC, roughness: 0.85 }));
      hcap.scale.set(1.04, 1.02, 1.1); hair.add(hcap);
      for (const sx of [-1, 1]) {   // пряди по бокам лица
        const side = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.32), hmat);
        side.geometry.translate(0, -0.16, 0);
        side.position.set(sx * 0.1, 0.02, 0.05); side.rotation.set(0, sx * 1.2, sx * 0.08); hair.add(side);
      }
      this.attach('Head', hair, rel(0, 1.735, 0.022));
      this.hairG = hair;
    }
    if (char === 'frog') {
      const fm = new THREE.MeshStandardMaterial({ map: frogTexture(), roughness: 0.5 });
      const belly = new THREE.MeshStandardMaterial({ color: '#d8e890', roughness: 0.5 });
      const fh = new THREE.Group();
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), fm); skull.scale.set(1.25, 0.8, 1.15); skull.position.set(0, 0.03, 0.02); fh.add(skull);
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), belly); jaw.scale.set(1.2, 0.55, 1.1); jaw.position.set(0, 0.0, 0.025); fh.add(jaw);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.008, 6, 32, Math.PI), stdMat('#1e3a10')); lip.rotation.set(Math.PI / 2, 0, 0); lip.scale.set(1.2, 1.12, 1); lip.position.set(0, 0.0, 0.03); fh.add(lip);
      for (const sx of [-1, 1]) {
        const lid = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), fm); lid.position.set(sx * 0.07, 0.1, 0.07); fh.add(lid);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), stdMat('#f0d040', { roughness: 0.1, emissive: '#302000' })); eye.position.set(sx * 0.072, 0.108, 0.09); fh.add(eye);
        const pu = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), stdMat('#050505', { roughness: 0.05 })); pu.scale.set(1.6, 0.6, 0.6); pu.position.set(sx * 0.074, 0.11, 0.127); fh.add(pu);
        const nos = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), stdMat('#102008')); nos.position.set(sx * 0.02, 0.065, 0.145); fh.add(nos);
      }
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), belly); sac.position.set(0, -0.05, 0.05); sac.scale.set(1.1, 0.8, 1); fh.add(sac);
      this.frogSac = sac;
      this.attach('Head', fh, rel(0, 1.665, 0.0));
      const spikes = new THREE.Group();
      for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6), stdMat('#9be04a')); c.position.set(0, -i * 0.09, 0); c.rotation.x = -1.2; spikes.add(c); }
      this.attach('Spine2', spikes, [0, 0.1, -0.12]);
    }
    if (look.glasses) {   // очки
      const gm = stdMat(typeof look.glasses === 'string' ? look.glasses : '#111', { roughness: 0.3, metalness: 0.4 });
      const gl = new THREE.Group();
      for (const sx of [-1, 1]) {
        const round = typeof look.glasses === 'string';
        const fr = new THREE.Mesh(new THREE.TorusGeometry(0.027, round ? 0.0028 : 0.0065, 8, round ? 24 : 4), gm); fr.rotation.z = round ? 0 : Math.PI / 4; fr.scale.set(round ? 1.1 : 1.35, round ? 1.0 : 0.95, 1); fr.position.set(sx * 0.035, 0, 0); gl.add(fr);
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.04), new THREE.MeshStandardMaterial({ color: '#8090c0', transparent: true, opacity: 0.25, metalness: 0.9, roughness: 0.05 })); lens.position.set(sx * 0.035, 0, 0); gl.add(lens);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.1), gm); arm.position.set(sx * 0.078, 0.005, -0.055); gl.add(arm);
      }
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.005, 0.005), gm); gl.add(br);
      this.attach('Head', gl, rel(0, 1.728, 0.134));
    }
    if (char === 'poo') {
      // кепка
      const cm = stdMat('#e8781e', { roughness: 0.8 });
      const cap = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.106, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cm); dome.scale.set(1.03, 1.0, 1.1); cap.add(dome);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 24, 1, false, -Math.PI / 2, Math.PI), cm); visor.scale.set(0.85, 1, 0.75); visor.position.set(0, 0.002, 0.095); visor.rotation.x = 0.15; cap.add(visor);
      const logo = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), stdMat('#5a3a1a')); logo.position.set(0, 0.05, 0.11); logo.rotation.x = -0.4; cap.add(logo);
      this.attach('Head', cap, rel(0, 1.738, 0.022));
      // насадка шланга в руке и сам шланг
      const noz = new THREE.Group();
      const n1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 10), stdMat('#8a8a8a', { metalness: 0.8, roughness: 0.3 })); n1.rotation.x = Math.PI / 2; n1.position.z = 0.07; noz.add(n1);
      this.nozzle = this.attach('RightHand', noz, [-0.06, 0, 0.02]);
      this.hoseMat = stdMat('#2f4a2a', { roughness: 0.6 });
      this.hose = new THREE.Mesh(new THREE.BufferGeometry(), this.hoseMat); this.hose.castShadow = true; this.scene.add(this.hose);
    }
    if (char === 'rat') {
      const fur = new THREE.MeshStandardMaterial({ map: furTexture(), roughness: 0.9 });
      const pink = stdMat('#e8a0a8', { roughness: 0.6 });
      const rh = new THREE.Group();
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), fur); skull.scale.set(1.0, 0.95, 1.1); skull.position.set(0, 0.02, -0.01); rh.add(skull);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 20), fur); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.02, 0.15); snout.scale.set(1, 1, 0.8); rh.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), pink); nose.position.set(0, -0.005, 0.25); rh.add(nose);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 24), fur); ear.rotation.set(Math.PI / 2, 0, sx * 0.4); ear.position.set(sx * 0.085, 0.12, -0.02); rh.add(ear);
        const inner = new THREE.Mesh(new THREE.CircleGeometry(0.058, 22), pink); inner.position.set(sx * 0.087, 0.12, -0.012); inner.rotation.z = sx * 0.4; rh.add(inner);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), stdMat('#05060a', { roughness: 0.05, metalness: 0.3 })); eye.position.set(sx * 0.052, 0.04, 0.085); rh.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(sx * 0.055, 0.05, 0.105); rh.add(shine);
        for (let k = 0; k < 4; k++) {   // усы
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0008, 0.16, 4), stdMat('#f0f0f0')); w.rotation.z = sx * (Math.PI / 2 - 0.25 + k * 0.17); w.rotation.y = sx * 0.3;
          w.position.set(sx * 0.09, -0.02 + (k - 1.5) * 0.008, 0.2); rh.add(w);
        }
      }
      for (const sx of [-1, 1]) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.006), stdMat('#f2e6b0', { roughness: 0.3 })); tooth.position.set(sx * 0.007, -0.06, 0.205); rh.add(tooth); }
      this.attach('Head', rh, rel(0, 1.72, 0.0));
      // хвост
      const tail = new THREE.Group();
      const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(Math.sin(i * 0.6) * 0.06, -i * 0.04 - Math.max(0, i - 6) * 0.03, -i * 0.07));
      tail.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.016, 8, false), pink));
      this.ratTail = tail;
      this.attach('Hips', tail, [0, -0.02, -0.12]);
      // синий галстук
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.01), stdMat('#1e6aff', { roughness: 0.5 }));
      tie.geometry.translate(0, -0.15, 0);
      this.attach('Spine2', tie, [0, 0.16, 0.115]);
    }
    if (char === 'fat') {
      // большой живот под рубашкой, торчит из расстёгнутого пиджака
      const sp0 = this.rw.Spine.p;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 20), new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.85 }));
      belly.scale.set(1.15, 1.05, 0.95);
      this.attach('Spine', belly, [0, 0.03, 0.11]);
      const navel = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), stdMat('#b8ab98')); 
      this.attach('Spine', navel, [0, 0.0, 0.3]);
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 28), stdMat('#e8b830', { metalness: 1, roughness: 0.25 }));
      chain.rotation.x = Math.PI / 2 - 0.5; chain.scale.set(1.15, 1, 1);
      this.attach('Neck', chain, rel(0, 1.5, 0.03));
      void sp0;
    }
    if (char === 'babka') {
      // седые волосы, выглядывающие из-под платка
      const hairM = new THREE.MeshStandardMaterial({ color: look.hairC, roughness: 0.85 });
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.108, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairM); fringe.scale.set(1.04, 0.95, 1.08);
      this.attach('Head', fringe, rel(0, 1.732, 0.012));
      // платок в цветочек, завязан под подбородком
      const scarfM = new THREE.MeshStandardMaterial({ map: scarfTexture(), roughness: 0.9, side: THREE.DoubleSide });
      const sg = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.124, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), scarfM); cap.scale.set(1.06, 1.06, 1.12); cap.rotation.x = -0.28; sg.add(cap);
      // боковины платка вокруг лица до подбородка
      const side = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.17, 24, 1, true, Math.PI * 0.32, Math.PI * 1.36), scarfM); side.position.set(0, -0.06, -0.01); sg.add(side);
      const back = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 16, 1, true), scarfM); back.position.set(0, -0.1, -0.09); back.rotation.x = 0.5; sg.add(back);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), scarfM); knot.position.set(0, -0.15, 0.06); sg.add(knot);
      for (const sx of [-1, 1]) { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.008), scarfM); tail.position.set(sx * 0.025, -0.2, 0.065); tail.rotation.z = sx * 0.35; sg.add(tail); }
      this.attach('Head', sg, rel(0, 1.745, 0.0), { shadow: false });
      // деревянная трость с загнутой ручкой в правой руке
      const wood = new THREE.MeshStandardMaterial({ color: '#5a341a', roughness: 0.55, metalness: 0.05 });
      const cane = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.9, 10), wood); shaft.rotation.x = Math.PI / 2; shaft.position.z = CANE_DIR * 0.4; cane.add(shaft);
      const crook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 16, Math.PI), wood); crook.rotation.y = Math.PI / 2; crook.position.set(0, 0.05 * CANE_UP, CANE_DIR * -0.05); cane.add(crook);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 10), stdMat('#111')); tip.rotation.x = Math.PI / 2; tip.position.z = CANE_DIR * 0.85; cane.add(tip);
      this.caneMesh = this.attach('RightHand', cane, [-0.08, -0.01, 0.0]);
    }
    if (char === 'tongue') {   // длинный язык до груди
      const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.02, 0.05), new THREE.Vector3(0, -0.12, 0.09), new THREE.Vector3(0, -0.24, 0.11), new THREE.Vector3(0, -0.34, 0.12)];
      const curve = new THREE.CatmullRomCurve3(pts);
      const tg = new THREE.TubeGeometry(curve, 24, 0.015, 10, false);
      const pa = tg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); const k = 1 + Math.min(0, y) * 0.6; pa.setX(i, pa.getX(i) * 1.75 * k); pa.setZ(i, (pa.getZ(i) - 0.07) * 0.35 + 0.07); }
      tg.computeVertexNormals();
      const tongue = new THREE.Mesh(tg, stdMat('#d2566e', { roughness: 0.3, emissive: '#2a0008' }));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), tongue.material); tip.scale.set(1, 0.5, 0.6); tip.position.copy(pts[4]);
      const g = new THREE.Group(); g.add(tongue); g.add(tip);
      this.longTongue = g;
      this.attach('Head', g, rel(0, 1.63, 0.098));
    }
    if (char === 'tongue') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.011, 8, 28), stdMat('#c0392b'));
      band.rotation.x = Math.PI / 2;
      const g = new THREE.Group(); g.add(band);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.01), stdMat('#c0392b')); r.position.set(s * 0.04, -0.13, -0.12); r.rotation.z = s * 0.3; g.add(r); }
      this.attach('Head', g, rel(0, 1.762, 0.022));
    }
  }

  setVisible(v) { this.root.visible = v; for (const e of this.extras) e.mesh.visible = v && !(e.hideWithHead && this.headless); }

  // ---------- применение позы ----------
  // P: поза в координатах корня (уже отражённая), wx/wy — положение в мире, yaw — поворот корня
  apply(P, wx, wy, yaw) {
    const root = this.root;
    for (const b of this.allBones) { b.quaternion.copy(b.userData.rq); b.position.copy(b.userData.rp); b.scale.copy(b.userData.rs); }
    _e.set(P.rp, yaw + P.ry, P.rr, 'YXZ');
    root.quaternion.setFromEuler(_e);
    root.position.set(wx, wy + P.ru, P.rz || 0);
    if (P.pv) {   // вращение вокруг центра тела (сальто, полёт)
      const h = P.pv * root.scale.x;
      _v.set(0, h, 0).applyQuaternion(root.quaternion);
      root.position.x += -_v.x; root.position.y += h - _v.y; root.position.z += -_v.z;
    }
    root.updateMatrixWorld(true);
    const rootQ = root.quaternion;
    const s = root.scale.x;
    const rw = this.rw, B = this.bones;

    // таз
    _v.copy(rw.Hips.p).add(_v4.set(P.hip[0], P.hip[1], P.hip[2]));
    root.localToWorld(_v);
    B.Hips.parent.worldToLocal(_v);
    B.Hips.position.copy(_v);
    B.Hips.updateMatrixWorld(true);
    const rotRoot = (bone, x, y, z) => {
      if (!x && !y && !z) return;
      _e.set(x, y, z, 'YXZ');
      _q.setFromEuler(_e);
      _q.premultiply(rootQ).multiply(_q2.copy(rootQ).invert());
      rotateWorld(bone, _q.clone());
    };
    rotRoot(B.Hips, P.hp, P.hy, P.hr);
    // позвоночник
    for (const n of ['Spine', 'Spine1', 'Spine2']) rotRoot(B[n], P.sp / 3, P.sy / 3, P.sr / 3);
    // голова — относительно корня, чтобы фото смотрело вперёд
    _e.set(P.hdp, P.hdy, P.hdr || 0, 'YXZ');
    _q.setFromEuler(_e).premultiply(rootQ).multiply(rw.Head.q);
    setWorldQuat(B.Head, _q.clone());
    if (this.headScale !== 1 || this.headless) B.Head.scale.copy(B.Head.userData.rs).multiplyScalar(this.headless ? 0.001 : this.headScale);

    // руки
    this.ik(B.LeftArm, B.LeftForeArm, B.LeftHand, P.hL, P.peL || [0.5, -1, -0.6], this.L.arm * s, this.L.fore * s);
    this.ik(B.RightArm, B.RightForeArm, B.RightHand, P.hR, P.peR || [-0.5, -1, -0.6], this.L.arm * s, this.L.fore * s);
    // ноги
    this.ik(B.LeftUpLeg, B.LeftLeg, B.LeftFoot, P.fL, P.pkL || [0.15, 0.05, 1], this.L.thigh * s, this.L.shin * s);
    this.ik(B.RightUpLeg, B.RightLeg, B.RightFoot, P.fR, P.pkR || [-0.15, 0.05, 1], this.L.thigh * s, this.L.shin * s);
    // стопы ровно
    for (const [n, fp] of [['LeftFoot', P.fpL], ['RightFoot', P.fpR]]) {
      _e.set(fp || 0, 0, 0, 'YXZ');
      _q.setFromEuler(_e).premultiply(rootQ).multiply(rw[n].q);
      setWorldQuat(B[n], _q.clone());
    }
    this.updateExtras();
  }

  ik(upper, lower, end, targetLocal, poleLocal, la, lb) {
    const root = this.root;
    const T = _v4.set(targetLocal[0], targetLocal[1], targetLocal[2]);
    root.localToWorld(T);
    const S = new THREE.Vector3(); upper.getWorldPosition(S);
    const D = T.clone().sub(S);
    let d = D.length();
    const Dn = D.clone().divideScalar(d || 1);
    d = Math.min(Math.max(d, Math.abs(la - lb) + 0.01), la + lb - 0.002);
    const cosA = (la * la + d * d - lb * lb) / (2 * la * d);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const pole = new THREE.Vector3(poleLocal[0], poleLocal[1], poleLocal[2]).applyQuaternion(root.quaternion);
    pole.sub(Dn.clone().multiplyScalar(pole.dot(Dn)));
    if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0);
    pole.normalize();
    const elbow = S.clone().addScaledVector(Dn, cosA * la).addScaledVector(pole, sinA * la);
    const endP = S.clone().addScaledVector(Dn, d);
    aim(upper, lower, elbow);
    aim(lower, end, endP);
  }

  updateExtras() {
    if (this.hose) {
      const hip = this.bones.Hips.getWorldPosition(new THREE.Vector3());
      const hand = this.bones.RightHand.getWorldPosition(new THREE.Vector3());
      const back = new THREE.Vector3(0, 0, -0.2).applyQuaternion(this.root.quaternion);
      const a = hip.clone().add(back).add(new THREE.Vector3(0, -0.05, 0));
      const mid = a.clone().lerp(hand, 0.5).add(new THREE.Vector3(0, -0.35, 0));
      const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).add(new THREE.Vector3(0, -0.15, 0)), mid, hand]);
      this.hose.geometry.dispose();
      this.hose.geometry = new THREE.TubeGeometry(curve, 16, 0.022, 6, false);
      this.hose.visible = this.root.visible;
    }
    for (const e of this.extras) {
      e.b.getWorldQuaternion(_q);
      _q.multiply(_q2.copy(e.rq).invert());   // поворот кости относительно покоя
      e.b.getWorldPosition(_v);
      _v2.copy(e.off).multiplyScalar(this.root.scale.x).applyQuaternion(_q);
      e.mesh.position.copy(_v).add(_v2);
      e.mesh.quaternion.copy(_q);
      e.mesh.scale.setScalar(this.root.scale.x * (e.b === this.bones.Head ? (this.headless ? 0.001 : this.headScale) : 1));
    }
  }

  setFlash(k) {
    if (Math.abs((this._fl || 0) - k) < 0.01) return;
    this._fl = k;
    for (const m of this.mats) m.emissive.setRGB(k, k * 0.9, k * 0.85);
  }
  setTint(color, k) {   // обугливание, кислота
    const c = new THREE.Color(color);
    for (const m of this.mats) m.color.copy(m.userData.base).lerp(c, k);
    this.faceMat.color.setRGB(1 - k * 0.8, 1 - k * 0.8, 1 - k * 0.8);
    this.faceMat.emissiveIntensity = 0.22 * (1 - k);
  }
  resetLook() { this.setTint('#000', 0); this.headScale = 1; this.headless = false; this.root.scale.setScalar(this.look.scale); }

  headWorld(out = new THREE.Vector3()) { this.bones.Head.getWorldPosition(out); out.y += 0.1; return out; }
  boneWorld(n, out = new THREE.Vector3()) { return this.bones[n].getWorldPosition(out); }

  dispose() {
    this.scene.remove(this.root);
    if (this.hose) this.scene.remove(this.hose);
    for (const e of this.extras) this.scene.remove(e.mesh);
  }
}
