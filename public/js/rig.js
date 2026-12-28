// Модель бойца со скелетом: клон Xbot, своя раскраска, наклейка-фото, аксессуары, IK-позы
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { COSTUME, restyle, clothMaterial } from './costume.js';
import { enhanceMaterial, makeBlob } from './gfx.js';

let BASE = null;
const BASES = {};
// свои модели бойцов (аватары из селфи)
const CANE_DIR = -1, CANE_UP = 1;
const CUSTOM = { ball: '/models/ball.glb', hair: '/models/hair.glb', fang: '/models/fang.glb', fat: '/models/fat.glb', ded: '/models/ded.glb' };
export async function loadBase() {
  if (BASE) return BASE;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);   // сжатые модели (EXT_meshopt_compression)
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
  ded:    { jaw: 0.95, chin: 1.03, open: 0, skinK: [0.794, 0.749, 0.718], body: '#dfe8f4', pants: '#2f4f86', shoes: '#3a2a1a', hairC: '#eeeeee', skin: '#f0d0b8', scale: 0.98, beard: true, belt: '#2f8fe0', eyeGlow: '#9fd4ff', eyeGlowK: 2.2 },
  fang:   { jaw: 0.97, chin: 1.05, open: 1, skinK: [0.768, 0.736, 0.712], body: '#b8281c', pants: '#151515', shoes: '#111111', hairC: '#140c0a', skin: '#e8c0a0', scale: 1.04, belt: '#e0b030', eyeGlow: '#ff2a10', eyeGlowK: 0.35, sss: '#ff4a4a' },
  hair:   { jaw: 0.96, chin: 1.02, skinK: [1.023, 0.97, 0.879], body: '#2a9a50', pants: '#3a2a18', shoes: '#2a1a10', hairC: '#6a4520', skin: '#f0c8a8', scale: 1.0, belt: '#6a4520' },
  frog:   { body: '#8040b0', pants: '#24142e', shoes: '#1a1a1a', hairC: '#2a1a10', skin: '#d8c0a0', scale: 0.97, belt: '#9be04a' },
  tongue: { eyes: 1.35, jaw: 0.93, chin: 1.04, open: 0.6, skinK: [0.688, 0.726, 0.74], body: '#e8b400', pants: '#262018', shoes: '#3a1a10', hairC: '#3a2410', skin: '#e8c0a0', scale: 1.0, belt: '#c0392b' },
  poo:    { jaw: 1.08, chin: 1.0, body: '#e0731e', pants: '#3a4636', shoes: '#141414', hairC: '#4a3020', skin: '#d8a088', scale: 1.02, belt: '#e0731e', gloves: '#e8b820' },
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

// ---------- общие геометрии/материалы костюмов (одни на всех бойцов) ----------
const _geoCache = {}, _matCache = {};
function GEO(k, f) { return _geoCache[k] || (_geoCache[k] = f()); }
function MAT(k, f) { return _matCache[k] || (_matCache[k] = f()); }
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
// полотнище, свисающее от точки крепления вниз (слегка выгнуто вперёд)
function flapGeo(w, h, bulge = 0.012) {
  const g = new THREE.PlaneGeometry(w, h, 2, 8); g.translate(0, -h / 2, 0);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), t = -y / h; pa.setX(i, x * (1 + 0.25 * t)); pa.setZ(i, bulge * Math.cos(x / w * Math.PI) + 0.02 * t); }
  g.computeVertexNormals(); return g;
}
function strawTexture() {   // плетёная солома: радиальные волокна и кольца
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d9c27a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = Math.random() * w; g.strokeStyle = `rgba(${120 + Math.random() * 80},${90 + Math.random() * 60},${30},${0.25 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.random() * 6 - 3, h); g.stroke(); }
    for (let y = 0; y < h; y += 22) { g.fillStyle = 'rgba(90,60,20,0.35)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,240,180,0.25)'; g.fillRect(0, y + 3, w, 2); }
  });
}
function strandTexture(bg) {   // пряди волос (борода); без фона — с прозрачностью
  return canvasTex(128, 256, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < 220; i++) { const x = Math.random() * w, l = 200 + Math.random() * 55; g.strokeStyle = `rgba(${l},${l},${l - 6},${0.6 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 2.5; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + Math.random() * 8 - 4, h * 0.4, x + Math.random() * 12 - 6, h * 0.7, x + Math.random() * 16 - 8, h * (0.75 + Math.random() * 0.25)); g.stroke(); }
  });
}
function wrapTexture() {   // тканевые обмотки
  return canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#9a9088'; g.fillRect(0, 0, w, h);
    for (let y = -20; y < h + 20; y += 11) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 14); g.lineTo(w, y + 16); g.lineTo(0, y + 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y + 4, w, 1); }
  }, [3, 1]);
}
function skirtTexture() {   // бордовая юбка в розочки, складки-тени, кайма по подолу
  return canvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a1424'); gr.addColorStop(1, '#5e1a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const sg = g.createLinearGradient(x, 0, x + 32, 0); sg.addColorStop(0, 'rgba(0,0,0,0.22)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.05)'); sg.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = sg; g.fillRect(x, 0, 32, h); }
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * (h - 70), r = 6 + Math.random() * 5;
      g.fillStyle = '#2a5a2a'; g.beginPath(); g.ellipse(x - r, y + r * 0.6, r * 0.8, r * 0.35, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + r, y + r * 0.6, r * 0.8, r * 0.35, 0.5, 0, 7); g.fill();
      g.fillStyle = ['#e06a80', '#f2d8a0', '#f0f0e8'][i % 3]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(80,10,30,0.6)'; g.lineWidth = 1.5; for (let k = 1; k < 3; k++) { g.beginPath(); g.arc(x, y, r * k / 3, k, k + 4.5); g.stroke(); }
    }
    g.fillStyle = '#1e0a10'; g.fillRect(0, h - 62, w, 62);
    g.fillStyle = '#d8b060'; g.fillRect(0, h - 60, w, 5); g.fillRect(0, h - 14, w, 5);
    for (let x = 8; x < w; x += 24) { g.fillStyle = '#d8b060'; g.beginPath(); g.moveTo(x, h - 50); g.lineTo(x + 8, h - 36); g.lineTo(x, h - 22); g.lineTo(x - 8, h - 36); g.closePath(); g.fill(); }
  }, [3, 1]);
}
function flapTexture(base, trim, sym) {   // набедренное полотнище: кайма и символ
  return canvasTex(128, 320, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 6); }
    g.fillStyle = trim; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); g.fillRect(0, h - 16, w, 16);
    g.fillStyle = trim; g.strokeStyle = trim; g.lineWidth = 6;
    if (sym === 'bolt') { g.beginPath(); g.moveTo(74, 70); g.lineTo(44, 150); g.lineTo(66, 150); g.lineTo(50, 230); g.lineTo(88, 135); g.lineTo(66, 135); g.lineTo(84, 70); g.closePath(); g.fill(); g.beginPath(); g.arc(64, 150, 52, 0, 7); g.stroke(); }
    if (sym === 'drop') { g.beginPath(); g.moveTo(64, 80); g.bezierCurveTo(100, 150, 96, 210, 64, 212); g.bezierCurveTo(32, 210, 28, 150, 64, 80); g.fill(); }
    if (sym === 'flower') { for (let x = 24; x < w; x += 40) { for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * 7, h - 40 + Math.sin(a) * 7, 5, 0, 7); g.fill(); } } g.fillRect(0, 0, w, 8); }
  });
}
function textTexture(text, color, outline) {
  return canvasTex(512, 128, (g, w, h) => {
    g.font = 'bold 64px "DejaVu Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = outline; g.strokeText(text, w / 2, h / 2, w - 20);
    g.fillStyle = color; g.fillText(text, w / 2, h / 2, w - 20);
  });
}
const _sw1 = new THREE.Vector3(), _sw2 = new THREE.Vector3(), _sw3 = new THREE.Vector3(), _sw4 = new THREE.Vector3(), _sw5 = new THREE.Vector3();
const _skI = new THREE.Matrix4(), _sk1 = new THREE.Vector3(), _sk2 = new THREE.Vector3(), _sk3 = new THREE.Vector3(), _sk4 = new THREE.Vector3();
const _swq = new THREE.Quaternion(), _qI = new THREE.Quaternion();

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
    const cos = !this.custom && COSTUME[char];
    let bindRW = null;
    if (cos && cos.inflate) {   // положения костей в позе покоя — для «раздувания» полного бойца
      this.model.updateMatrixWorld(true); bindRW = {};
      for (const n of NAMES) { const p = new THREE.Vector3(); this.bones[n].getWorldPosition(p); bindRW[n] = { p }; }
    }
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
      if (this.custom) { m.userData.base = m.color.clone(); if (/body/i.test(n)) m.userData.skin = true; o.material = m; this.mats.push(m); return; }
      // светящиеся глаза (громовержец, вампир) — не мигают вместе с телом
      if (/Eye/.test(n) && look.eyeGlow) { m.emissive = new THREE.Color(look.eyeGlow); m.emissiveIntensity = look.eyeGlowK || 1.5; o.material = m; return; }
      // костюм: перекрой и раскраска одежды по слоям (см. costume.js)
      const kind = { Wolf3D_Outfit_Top: 'top', Wolf3D_Outfit_Bottom: 'bottom', Wolf3D_Outfit_Footwear: 'shoes' }[mn];
      if (cos && kind) {
        restyle(o, kind, cos, { srcMap: src.map, inflate: kind !== 'shoes' && cos.inflate, rw: bindRW });
        const base = { map: (cos.frog && kind !== 'bottom') ? frogTexture() : src.map, normalMap: src.normalMap };
        const mm = clothMaterial(base, cos[kind], char + '_' + kind, cos.frog && kind === 'top' ? { clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0 } : {});
        mm.userData.base = mm.color.clone(); o.material = mm; this.mats.push(mm);
        return;
      }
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
      else if (mn === 'Wolf3D_Body' && look.gloves) { m.map = null; m.normalMap = null; m.color.set(look.gloves); m.roughness = 0.32; }
      else if (mn === 'Wolf3D_Body' && look.skinK) m.color.setRGB(look.skinK[0], look.skinK[1], look.skinK[2]);
      let mm = m;
      if ((mn === 'Wolf3D_Skin' || mn === 'Wolf3D_Body') && !frog && !(look.animal && mn === 'Wolf3D_Body') && !(look.gloves && mn === 'Wolf3D_Body')) {
        // кожа: мягкий тёплый отсвет по краям (имитация подповерхностного рассеивания)
        mm = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, color: m.color, roughness: 0.58, metalness: 0,
          sheen: 0.35, sheenRoughness: 0.65, sheenColor: new THREE.Color(look.sss || '#ff6a4a') });
        mm.userData.skin = true;
      }
      if (/Outfit/.test(mn) && !frog) {   // ткань: мягкий блеск по краям
        mm = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, color: m.color, roughness: Math.max(0.6, m.roughness || 0.8), metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') });
      }
      mm.userData.base = mm.color.clone();
      o.material = mm; m = mm;
      this.mats.push(o.material);
    });
    this.bodyMat = new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.6 });   // для ошмётков и голов
    // полный боец: шире туловище
    if (look.fat && !this.custom && !(cos && cos.inflate)) {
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
    // графика: контровой свет, кожа (рассеяние, поры) — см. gfx.js; контактная тень под ногами
    const fxm = (o) => { if (o.isMesh && o.material) for (const mt of [].concat(o.material)) enhanceMaterial(mt, mt.userData.skin ? 'skin' : 'other'); };
    this.root.traverse(fxm); for (const e of this.extras) e.mesh.traverse(fxm);
    this.blob = makeBlob(); this.blob.visible = false; scene.add(this.blob);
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
      // живот — раздутая одежда (costume.js), здесь только золотая цепь
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 8, 32), stdMat('#e8b830', { metalness: 1, roughness: 0.22 }));
      chain.rotation.x = Math.PI / 2 - 0.5; chain.scale.set(1.2, 1, 1);
      this.attach('Neck', chain, rel(0, 1.5, 0.035));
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
    this.buildCostume(char, rel);
  }

  // ---------- костюмные детали: накидки, пояса, набедренные повязки, наручи, сапоги ----------
  // меш вдоль кости a -> b (ось Y меша по кости), t — доля длины
  limb(a, b, mesh, t = 0.5, opts) {
    const A = this.rw[a].p, B = this.rw[b].p;
    const g = new THREE.Group();
    mesh.quaternion.setFromUnitVectors(Y_AXIS, _v.copy(B).sub(A).normalize());
    mesh.position.copy(A).lerp(B, t).sub(A);
    g.add(mesh);
    return this.attach(a, g, [0, 0, 0], opts);
  }
  // точка модели в покое -> смещение от кости
  relTo(bone, x, y, z) { const p = this.rw[bone].p; return [x - p.x, y - p.y, z - p.z]; }

  buildCostume(char, rel) {
    const both = (fn) => { fn('Left', 1); fn('Right', -1); };
    if (char === 'ded') {
      // соломенная шляпа: плетение, кромка и навершие (заменяет простой конус)
      const old = this.extras.find(e => e.mesh.children[0] && e.mesh.children[0].geometry && e.mesh.children[0].geometry.type === 'ConeGeometry' && e.b === this.bones.Head);
      if (old) {
        const g = old.mesh; g.clear();
        const straw = MAT('straw', () => new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: 0.85, side: THREE.DoubleSide }));
        const cone = new THREE.Mesh(GEO('hatCone', () => new THREE.ConeGeometry(0.37, 0.21, 40, 1, true)), straw); g.add(cone);
        const rim = new THREE.Mesh(GEO('hatRim', () => new THREE.TorusGeometry(0.37, 0.007, 6, 48)), MAT('strawDk', () => stdMat('#8a6a30', { roughness: 0.8 })));
        rim.rotation.x = Math.PI / 2; rim.position.y = -0.105; g.add(rim);
        const knob = new THREE.Mesh(GEO('hatKnob', () => new THREE.SphereGeometry(0.018, 10, 8)), MAT('silver', () => stdMat('#d8dde6', { metalness: 1, roughness: 0.25 })));
        knob.position.y = 0.105; g.add(knob);
        const band = new THREE.Mesh(GEO('hatBand', () => new THREE.CylinderGeometry(0.118, 0.12, 0.03, 24, 1, true)), MAT('dedBlue', () => stdMat('#1f57b8', { roughness: 0.6 })));
        band.position.y = -0.085; g.add(band);
      }
      // длинная седая борода и усы
      const beardM = MAT('beardS', () => new THREE.MeshStandardMaterial({ map: strandTexture('#bdbab4'), color: '#ffffff', roughness: 0.95 }));
      const beard = new THREE.Mesh(GEO('beard', () => {
        const g = new THREE.ConeGeometry(0.068, 0.27, 18, 6, true); g.rotateX(Math.PI); g.translate(0, -0.135, 0);
        const pa = g.attributes.position;   // пышнее в середине, кончик вперёд
        for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), t = -y / 0.27, k = (1 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (0.75 + 0.25 * Math.min(1, t * 5)); pa.setXYZ(i, pa.getX(i) * k, y, pa.getZ(i) * k * 0.62 + t * t * 0.05 - (1 - Math.min(1, t * 5)) * 0.02); }
        g.computeVertexNormals(); return g;
      }), beardM);
      this.attach('Head', beard, rel(0, 1.648, 0.078), { shadow: false });
      both((S, sx) => {
        const mu = new THREE.Mesh(GEO('mous', () => { const g = new THREE.ConeGeometry(0.012, 0.1, 8); g.rotateX(Math.PI); g.translate(0, -0.05, 0); g.scale(1, 1, 0.6); return g; }), beardM);
        mu.rotation.z = sx * 0.6; mu.rotation.x = -0.25; this.attach('Head', mu, rel(sx * 0.012, 1.672, 0.118), { shadow: false });
      });
      // серебряные наручи
      both((S) => this.limb(S + 'ForeArm', S + 'Hand', new THREE.Mesh(GEO('bracer', () => new THREE.CylinderGeometry(0.056, 0.064, 0.13, 16, 1, true)), MAT('silverD', () => stdMat('#e4e8f0', { metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide }))), 0.62));
      // синий пояс-кушак и набедренные полотнища с молнией
      const blue = MAT('dedBlueD', () => stdMat('#1f57b8', { roughness: 0.6, side: THREE.DoubleSide }));
      const sashW = new THREE.Mesh(GEO('sash', () => { const g = new THREE.CylinderGeometry(0.168, 0.176, 0.075, 32, 2, true); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + (Math.abs(pa.getY(i)) < 0.01 ? 0.04 : 0); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i), pa.getZ(i) * k * 0.84); } g.computeVertexNormals(); return g; }), blue);
      sashW.scale.set(1.04, 1.25, 1.04); this.attach('Hips', sashW, this.relTo('Hips', 0, 1.06, 0.01));
      const flapM = MAT('dedFlap', () => new THREE.MeshStandardMaterial({ map: flapTexture('#1f57b8', '#d8b048', 'bolt'), roughness: 0.7, side: THREE.DoubleSide }));
      this.attach('Hips', new THREE.Mesh(GEO('flapL', () => flapGeo(0.2, 0.5)), flapM), this.relTo('Hips', 0, 1.04, 0.168), { swing: 'front' });
      this.attach('Hips', new THREE.Mesh(GEO('flapL', () => flapGeo(0.2, 0.5)), flapM), this.relTo('Hips', 0, 1.04, -0.145), { swing: 'back' });
      // молнии вокруг рук
      this.arcs = [];
      const arcM = MAT('arc', () => new THREE.MeshBasicMaterial({ color: '#6ab0ff', transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      both((S) => {
        for (let k = 0; k < 2; k++) {
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 2 * 3), 3));
          const idx = []; for (let i = 0; i < 9; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setIndex(idx);
          const m = new THREE.Mesh(geo, arcM); m.frustumCulled = false; m.renderOrder = 5;
          const A = this.rw[S + 'ForeArm'].p, H = this.rw[S + 'Hand'].p;
          this.attach(S + 'ForeArm', m, [0, 0, 0], { shadow: false });
          this.arcs.push({ m, a: H.clone().sub(A).multiplyScalar(0.6), b: H.clone().sub(A).multiplyScalar(1.45), axis: k, t: 0 });
        }
      });
    }
    if (char === 'fang') {
      // плащ с высоким воротником: снаружи чёрный, внутри алый
      const out = MAT('capeOut', () => new THREE.MeshPhysicalMaterial({ color: '#0c0a0e', roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color('#5a2040'), sheenRoughness: 0.4, side: THREE.FrontSide }));
      const inn = MAT('capeIn', () => new THREE.MeshPhysicalMaterial({ color: '#8a0612', roughness: 0.35, sheen: 1, sheenColor: new THREE.Color('#ff4050'), sheenRoughness: 0.3, side: THREE.BackSide }));
      const capeG = GEO('cape', () => {
        const g = new THREE.CylinderGeometry(0.2, 0.46, 1.08, 28, 8, true, Math.PI * 0.42, Math.PI * 1.16);
        g.translate(0, -0.54, 0);
        const pa = g.attributes.position;   // складки
        for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const a = Math.atan2(x, z); const k = 1 + 0.06 * Math.sin(a * 9) * Math.min(1, -y * 1.4); pa.setXYZ(i, x * k, y, z * k * 0.75 - 0.02); }
        g.computeVertexNormals(); return g;
      });
      const collarG = GEO('collar', () => { const g = new THREE.CylinderGeometry(0.2, 0.13, 0.2, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9); g.translate(0, 0.1, 0); g.scale(1, 1, 0.8); return g; });
      const cape = new THREE.Group();
      cape.add(new THREE.Mesh(capeG, out), new THREE.Mesh(capeG, inn));
      const col = new THREE.Group(); col.add(new THREE.Mesh(collarG, out), new THREE.Mesh(collarG, inn)); col.position.set(0, 0.0, -0.01); col.rotation.x = -0.25; cape.add(col);
      this.attach('Spine2', cape, this.relTo('Spine2', 0, 1.49, -0.06), { swing: 'back', swingK: 0.55 });
      cape.children.forEach(m => { m.castShadow = true; });
      // золотой медальон с рубином
      const gold = MAT('gold', () => stdMat('#e0b030', { metalness: 1, roughness: 0.22 }));
      const med = new THREE.Group();
      const disc = new THREE.Mesh(GEO('medal', () => { const g = new THREE.CylinderGeometry(0.032, 0.032, 0.008, 20); g.rotateX(Math.PI / 2); return g; }), gold); med.add(disc);
      const gem = new THREE.Mesh(GEO('gem', () => new THREE.OctahedronGeometry(0.015)), MAT('ruby', () => new THREE.MeshPhysicalMaterial({ color: '#c00010', roughness: 0.05, metalness: 0.1, emissive: '#3a0004', clearcoat: 1 })));
      gem.position.z = 0.008; gem.scale.set(1, 1.3, 0.6); med.add(gem);
      this.attach('Spine2', med, this.relTo('Spine2', 0, 1.36, 0.155));
      const chain = new THREE.Mesh(GEO('fchain', () => new THREE.TorusGeometry(0.085, 0.004, 5, 28, Math.PI)), gold); chain.rotation.set(0.35, 0, Math.PI);
      this.attach('Spine2', chain, this.relTo('Spine2', 0, 1.445, 0.1));
    }
    if (char === 'frog') {
      // перепончатые ласты поверх ботинок
      const fm = MAT('frogFoot', () => new THREE.MeshPhysicalMaterial({ map: frogTexture(), roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide }));
      both((S) => {
        const fin = new THREE.Mesh(GEO('fin', () => { const g = new THREE.CircleGeometry(0.11, 10, Math.PI * 0.18, Math.PI * 0.64); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.02); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const a = Math.atan2(pa.getX(i), -pa.getZ(i)); pa.setY(i, 0.008 * Math.cos(a * 9)); } g.computeVertexNormals(); return g; }), fm);
        fin.rotation.y = Math.PI;
        this.attach(S + 'ToeBase', fin, [0, -0.03, -0.01]);
      });
      // фиолетовый кушак с узлом
      const sash = MAT('frogSash', () => stdMat('#6a2aa0', { roughness: 0.7, side: THREE.DoubleSide }));
      this.attach('Hips', new THREE.Mesh(GEO('sash', () => { const g = new THREE.CylinderGeometry(0.168, 0.176, 0.075, 32, 2, true); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + (Math.abs(pa.getY(i)) < 0.01 ? 0.04 : 0); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i), pa.getZ(i) * k * 0.84); } g.computeVertexNormals(); return g; }), sash), this.relTo('Hips', 0, 1.0, 0.015));
      const knot = new THREE.Mesh(GEO('knot', () => new THREE.SphereGeometry(0.035, 10, 8)), sash); this.attach('Hips', knot, this.relTo('Hips', 0.06, 0.99, 0.14));
      const tails = new THREE.Mesh(GEO('sashTails', () => { const g = flapGeo(0.07, 0.28); return g; }), MAT('frogSashD', () => stdMat('#6a2aa0', { roughness: 0.7, side: THREE.DoubleSide })));
      this.attach('Hips', tails, this.relTo('Hips', 0.065, 0.97, 0.15), { swing: 'front' });
    }
    if (char === 'tongue') {
      // красный кушак с длинными концами, чёрные наручи и обмотки голеней (жёлтый ниндзя)
      const red = MAT('tRed', () => stdMat('#c0392b', { roughness: 0.65, side: THREE.DoubleSide }));
      this.attach('Hips', new THREE.Mesh(GEO('sash', () => { const g = new THREE.CylinderGeometry(0.168, 0.176, 0.075, 32, 2, true); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + (Math.abs(pa.getY(i)) < 0.01 ? 0.04 : 0); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i), pa.getZ(i) * k * 0.84); } g.computeVertexNormals(); return g; }), red), this.relTo('Hips', 0, 1.03, 0.015));
      const flapM = MAT('tFlap', () => new THREE.MeshStandardMaterial({ map: flapTexture('#f0b800', '#151210', 'drop'), roughness: 0.7, side: THREE.DoubleSide }));
      this.attach('Hips', new THREE.Mesh(GEO('flapN', () => flapGeo(0.17, 0.42)), flapM), this.relTo('Hips', 0, 1.01, 0.15), { swing: 'front' });
      this.attach('Hips', new THREE.Mesh(GEO('flapN', () => flapGeo(0.17, 0.42)), flapM), this.relTo('Hips', 0, 1.01, -0.13), { swing: 'back' });
      const wrap = MAT('wrapBlk', () => new THREE.MeshStandardMaterial({ map: wrapTexture(), color: '#2a2420', roughness: 0.85 }));
      both((S) => {
        this.limb(S + 'ForeArm', S + 'Hand', new THREE.Mesh(GEO('wrapArm', () => new THREE.CylinderGeometry(0.037, 0.045, 0.16, 12)), wrap), 0.62);
        this.limb(S + 'Leg', S + 'Foot', new THREE.Mesh(GEO('wrapLeg', () => new THREE.CylinderGeometry(0.055, 0.068, 0.3, 12)), wrap), 0.62);
      });
      // язык мокрый
      if (this.longTongue) { const m = this.longTongue.children[0].material; const wet = new THREE.MeshPhysicalMaterial({ color: '#d2566e', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15, emissive: '#2a0008' }); this.longTongue.children.forEach(c => { c.material = wet; }); m.dispose(); }
    }
    if (char === 'rat') {
      // нагрудный платок и золотая цепочка часов
      const sq = new THREE.Mesh(GEO('pocketSq', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, 0.004, 0.035, 0, -0.012, 0.028, 0, 0.018, 0.03, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2]); g.computeVertexNormals(); return g; }), MAT('wSilk', () => stdMat('#f4f4ff', { roughness: 0.35, side: THREE.DoubleSide })));
      this.attach('Spine2', sq, this.relTo('Spine2', 0.1, 1.355, 0.135));
      const gold = MAT('gold', () => stdMat('#e0b030', { metalness: 1, roughness: 0.22 }));
      const wc = new THREE.Mesh(GEO('wchain', () => new THREE.TorusGeometry(0.05, 0.0025, 4, 20, Math.PI)), gold); wc.rotation.set(-0.2, 0, Math.PI);
      this.attach('Spine', wc, this.relTo('Spine', 0.03, 1.16, 0.16));
    }
    if (char === 'babka') {
      // длинная юбка-«ткань»: каждый кадр драпируется по ногам (см. updateSkirt) и качается по инерции
      const skirtM = MAT('skirt2', () => new THREE.MeshStandardMaterial({ map: skirtTexture(), roughness: 0.88, side: THREE.DoubleSide }));
      const SEG = 48, RING = 14, LEN = 0.66;
      const pts = []; for (let i = 0; i <= RING; i++) { const t = i / RING; pts.push(new THREE.Vector2(0.165 + 0.2 * Math.pow(t, 1.15), -t * LEN)); } pts.reverse();   // подол внизу текстуры
      const sg = new THREE.LatheGeometry(pts, SEG); sg.scale(1, 1, 0.88);
      const skirt = new THREE.Mesh(sg, skirtM); skirt.frustumCulled = false;
      this.attach('Hips', skirt, this.relTo('Hips', 0, 1.06, 0.01));
      this.skirt = { mesh: skirt, base: Float32Array.from(sg.attributes.position.array), len: LEN, sway: new THREE.Vector3(), swayV: new THREE.Vector3(), lastP: null, lastT: 0 };
      const apron = new THREE.Mesh(GEO('apron', () => flapGeo(0.26, 0.5, 0.02)), MAT('apron', () => new THREE.MeshStandardMaterial({ map: flapTexture('#f2eee4', '#c0203a', 'flower'), roughness: 0.85, side: THREE.DoubleSide })));
      this.attach('Hips', apron, this.relTo('Hips', 0, 1.03, 0.165), { swing: 'front' });
    }
    if (char === 'poo') {
      // резиновые сапоги до колен и раструбы перчаток
      const boot = MAT('pooBoot', () => new THREE.MeshPhysicalMaterial({ color: '#1e3a1e', roughness: 0.25, clearcoat: 0.6 }));
      both((S) => {
        this.limb(S + 'Leg', S + 'Foot', new THREE.Mesh(GEO('bootShaft', () => new THREE.CylinderGeometry(0.075, 0.068, 0.3, 14, 1, true)), boot), 0.63);
        this.limb(S + 'ForeArm', S + 'Hand', new THREE.Mesh(GEO('gCuff', () => new THREE.CylinderGeometry(0.05, 0.036, 0.09, 12, 1, true)), MAT('pooGloveD', () => stdMat('#e8b820', { roughness: 0.32, side: THREE.DoubleSide }))), 0.86);
      });
      // надпись на спине
      const back = new THREE.Mesh(GEO('pooBack', () => { const g = new THREE.PlaneGeometry(0.3, 0.1); g.rotateY(Math.PI); return g; }), MAT('pooBackM', () => new THREE.MeshStandardMaterial({ map: textTexture('АССЕНИЗАТОР', '#1a1a1a', '#f07a18'), roughness: 0.8, transparent: true, alphaTest: 0.4 })));
      this.attach('Spine2', back, this.relTo('Spine2', 0, 1.33, -0.135));
    }
  }

  setVisible(v) { this.root.visible = v; for (const e of this.extras) e.mesh.visible = v && !(e.hideWithHead && this.headless); if (this.blob && !v) this.blob.visible = false; }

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

    // плечи (процедурно): поднимаются, когда кисть над головой, и подаются вперёд в прямом ударе
    for (let i = 0; i < 2; i++) {
      const sh = i ? B.RightShoulder : B.LeftShoulder, h = i ? P.hR : P.hL, sg = i ? -1 : 1;
      if (!sh) continue;
      const up = Math.min(1, Math.max(0, (h[1] - 1.5) / 0.5)) * 0.3;
      const fw = Math.min(1, Math.max(0, (h[2] - 0.45) / 0.35)) * 0.2;
      if (up || fw) rotRoot(sh, 0, -sg * fw, sg * up);
    }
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
      if (e.opts.swing) this.swingExtra(e);
    }
    if (this.arcs) this.updateArcs();
    if (this.skirt) this.updateSkirt();
    if (this.blob) this.updateBlob();
  }

  // контактная тень: пятно между стоп, бледнеет и сжимается в прыжке
  updateBlob() {
    const B = this.bones, b = this.blob;
    B.LeftFoot.getWorldPosition(_v); B.RightFoot.getWorldPosition(_v2);
    const h = Math.min(_v.y, _v2.y), k = Math.max(0, 1 - Math.max(0, h - 0.12) * 1.6);
    b.visible = this.root.visible && k > 0.02;
    if (!b.visible) return;
    const sx = Math.abs(_v.x - _v2.x), sz = Math.abs(_v.z - _v2.z);
    b.position.set((_v.x + _v2.x) / 2, 0.012, (_v.z + _v2.z) / 2);
    const s = this.root.scale.x * (0.55 + 0.45 * k);
    b.scale.set(s * 0.75 + sx, 1, s * 0.5 + sz);
    b.material.opacity = k;
  }

  // юбка как ткань: ниже любой точки ноги ткань не может быть ближе к центру (свисает с колена «шатром»),
  // плюс складки и раскачивание подола по инерции
  updateSkirt() {
    const S = this.skirt, m = S.mesh, B = this.bones;
    m.visible = this.root.visible;
    const nowT = performance.now() / 1000, dt = S.lastT ? Math.min(0.05, nowT - S.lastT) : 0.016; S.lastT = nowT;
    m.updateMatrixWorld(true);
    const inv = _skI.copy(m.matrixWorld).invert(), sc = m.scale.x || 1;
    // точки ног в системе юбки
    const P = S.pts || (S.pts = Array.from({ length: 10 }, () => new THREE.Vector3()));
    let n = 0;
    for (const side of ['Left', 'Right']) {
      const h = B[side + 'UpLeg'].getWorldPosition(_sk1).applyMatrix4(inv), k = B[side + 'Leg'].getWorldPosition(_sk2).applyMatrix4(inv), a = B[side + 'Foot'].getWorldPosition(_sk3).applyMatrix4(inv);
      P[n++].lerpVectors(h, k, 0.5); P[n++].copy(k); P[n++].lerpVectors(k, a, 0.35); P[n++].lerpVectors(k, a, 0.7); P[n++].copy(a);
    }
    // инерция: подол отстаёт от движения бёдер
    const hp = B.Hips.getWorldPosition(_sk1);
    if (S.lastP) {
      const vel = _sk2.copy(hp).sub(S.lastP).divideScalar(dt);
      const want = _sk3.copy(vel).multiplyScalar(-0.06).clampLength(0, 0.18);
      S.swayV.addScaledVector(_sk4.copy(want).sub(S.sway), dt * 60).multiplyScalar(Math.exp(-dt * 7));
      S.sway.addScaledVector(S.swayV, dt);
    } else S.lastP = new THREE.Vector3();
    S.lastP.copy(hp);
    const swayL = _sk4.copy(S.sway).transformDirection(inv).multiplyScalar(S.sway.length() / sc);
    const pos = m.geometry.attributes.position, A = pos.array, base = S.base, legR = 0.1;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      const r0 = Math.hypot(bx, bz), dx = bx / r0, dz = bz / r0, t = -by / S.len;
      let r = r0;
      for (let j = 0; j < 10; j++) {
        const p = P[j]; if (p.y < by - 0.02) continue;   // ткань свисает только с точек, что выше
        const d = p.x * dx + p.z * dz; if (d <= 0) continue;
        const lat = Math.abs(p.x * dz - p.z * dx);
        const req = (d + legR) * Math.max(0, 1 - lat / (0.22 + 0.25 * t));   // «шатёр» вокруг колена
        if (req > r) r = req;
      }
      const fold = 1 + 0.045 * Math.sin(Math.atan2(bx, bz) * 9 + nowT * 1.5 * 0) * t;
      A[i * 3] = dx * r * fold + swayL.x * t * t;
      A[i * 3 + 1] = by + (r - r0) * 0.25 * t;   // подол чуть приподнимается, когда натянут
      A[i * 3 + 2] = dz * r * fold + swayL.z * t * t;
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }

  // полотнища и плащ не проходят сквозь бёдра: отклоняются вслед за ногой
  swingExtra(e) {
    const B = this.bones, mode = e.opts.swing;
    const cur = _sw1.set(0, -1, 0).applyQuaternion(e.mesh.quaternion);
    const fwd = _sw2.set(0, 0, 1).applyQuaternion(this.root.quaternion);
    let best = -9, tgt = _sw5.set(0, 0, 0);
    for (const S of ['Left', 'Right']) {
      B[S + 'UpLeg'].getWorldPosition(_sw3); B[S + 'Leg'].getWorldPosition(_sw4); _sw4.sub(_sw3).normalize();
      if (mode === 'avg') { tgt.add(_sw4); continue; }
      const d = _sw4.dot(fwd) * (mode === 'back' ? -1 : 1);
      if (d > best) { best = d; tgt.copy(_sw4); }
    }
    if (mode === 'avg') tgt.normalize();
    else if (best <= cur.dot(fwd) * (mode === 'back' ? -1 : 1)) return;
    _swq.setFromUnitVectors(cur, tgt);
    _swq.slerpQuaternions(_qI, _swq, e.opts.swingK || (mode === 'avg' ? 0.6 : 0.95));
    e.mesh.quaternion.premultiply(_swq);
  }
  // молнии на руках громовержца: ломаная лента, перестраивается несколько раз в секунду
  updateArcs() {
    const now = performance.now();
    for (const a of this.arcs) {
      if (now < a.t) continue;
      a.t = now + 40 + Math.random() * 70;
      a.m.visible = this.root.visible && !this.headless && Math.random() < 0.75;
      if (!a.m.visible) continue;
      const pa = a.m.geometry.attributes.position;
      const d = _sw1.copy(a.b).sub(a.a), u = _sw2.set(0, 0, 1).cross(d).normalize(), w = _sw3.copy(d).cross(u).normalize();
      const side = a.axis ? u : w;
      const ph = Math.random() * 6.283, turn = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3);
      for (let i = 0; i < 10; i++) {   // ломаная спираль вокруг кулака, снаружи рукава
        const t = i / 9, phi = ph + t * turn + (Math.random() - 0.5) * 0.9, r = 0.055 + Math.random() * 0.035 + Math.sin(Math.PI * t) * 0.02;
        _sw4.copy(a.a).addScaledVector(d, t).addScaledVector(u, Math.cos(phi) * r).addScaledVector(w, Math.sin(phi) * r);
        const hw = 0.006 * (1 - t * 0.6);
        const sd = i % 2 ? u : w;
        pa.setXYZ(i * 2, _sw4.x - sd.x * hw, _sw4.y - sd.y * hw, _sw4.z - sd.z * hw);
        pa.setXYZ(i * 2 + 1, _sw4.x + sd.x * hw, _sw4.y + sd.y * hw, _sw4.z + sd.z * hw);
      }
      pa.needsUpdate = true;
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
    if (this.blob) { this.scene.remove(this.blob); this.blob.material.dispose(); }
    for (const e of this.extras) this.scene.remove(e.mesh);
  }
}
