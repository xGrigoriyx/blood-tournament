// Эффекты: кровь, лужи, искры, пыль, вспышки, волны, молнии, снаряды, языки, ошмётки
import * as THREE from 'three';
import { glowTexture } from './arena.js';
import { ballTexture, faceTexture } from './rig.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// клуб дыма: много мягких пятен
const smokeTexture = () => canvasTex(128, (g, S) => {
  for (let i = 0; i < 22; i++) {
    const x = S / 2 + rnd(-24, 24), y = S / 2 + rnd(-24, 24), r = rnd(14, 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
});
// брызги крови для луж: неровное пятно с каплями
const splatTexture = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = S * (0.22 + Math.random() * 0.12); g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); }
  g.fill();
  for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), d = S * rnd(0.25, 0.47), r = rnd(2, 10); g.beginPath(); g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, r, 0, 7); g.fill(); }
  for (let i = 0; i < 8; i++) { const a = rnd(0, 6.28); g.lineWidth = rnd(3, 7); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * S * 0.25, S / 2 + Math.sin(a) * S * 0.25); g.lineTo(S / 2 + Math.cos(a) * S * 0.45, S / 2 + Math.sin(a) * S * 0.45); g.stroke(); }
});
// ударная волна: тонкое светящееся кольцо
const ringTexture = () => canvasTex(256, (g, S) => {
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.82, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
});

// маленькая крыса (для стаи и добивания)
const ratMat = new THREE.MeshStandardMaterial({ color: '#7a726a', roughness: 0.9 });
const ratPink = new THREE.MeshStandardMaterial({ color: '#d89098', roughness: 0.6 });
export function makeRat() {
  const r = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), ratMat); b.scale.set(0.8, 0.7, 1.5); b.position.y = 0.04; r.add(b);
  const h = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 8), ratMat); h.rotation.x = Math.PI / 2; h.position.set(0, 0.045, 0.09); r.add(h);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), ratPink); e.position.set(sx * 0.02, 0.07, 0.07); r.add(e); }
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.12, 4), ratPink); t.rotation.x = Math.PI / 2 - 0.3; t.position.set(0, 0.03, -0.12); r.add(t);
  r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return r;
}
const _sc = new THREE.Vector3();
export class FX {
  constructor(scene) {
    this.scene = scene;
    // ---- капли крови ----
    this.NB = 900;
    this.blood = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.014, 1), new THREE.MeshStandardMaterial({ color: '#b00000', roughness: 0.2, metalness: 0.1, emissive: '#400000' }), this.NB);
    this.blood.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.blood.frustumCulled = false;
    scene.add(this.blood);
    this.bp = []; for (let i = 0; i < this.NB; i++) this.bp.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 });
    this.bi = 0;
    // ---- лужи ----
    this.ND = 420;
    const dg = new THREE.PlaneGeometry(2.2, 2.2); dg.rotateX(-Math.PI / 2);
    this.decals = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: '#5a0000', map: splatTexture(), roughness: 0.12, metalness: 0.25, transparent: true, alphaTest: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.ND);
    this.decals.frustumCulled = false; this.decals.receiveShadow = true;
    this.decals.count = 0; this.di = 0; this.dsz = [];
    scene.add(this.decals);
    // ---- светящиеся частицы (искры, молнии, огонь) ----
    this.NG = 700;
    this.glowGeo = new THREE.BufferGeometry();
    this.gPos = new Float32Array(this.NG * 3); this.gCol = new Float32Array(this.NG * 3);
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(this.gPos, 3));
    this.glowGeo.setAttribute('color', new THREE.BufferAttribute(this.gCol, 3));
    this.glow = new THREE.Points(this.glowGeo, new THREE.PointsMaterial({ size: 0.09, map: glowTexture('255,255,255'), vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.glow.frustumCulled = false; scene.add(this.glow);
    this.gp = []; for (let i = 0; i < this.NG; i++) this.gp.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), g: 0, drag: 0 });
    this.gi = 0;
    // ---- пыль / дым ----
    this.NS = 160;
    this.smokeTex = smokeTexture();
    this.smoke = [];
    for (let i = 0; i < this.NS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, color: '#776', opacity: 0 }));
      s.visible = false; scene.add(s); this.smoke.push({ s, life: 0, max: 1, v: new THREE.Vector3(), grow: 1 });
    }
    this.si = 0;
    // ---- вспышки ударов ----
    this.flashTex = this.starTexture();
    this.flashes = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; scene.add(s); this.flashes.push({ s, life: 0, max: 0.2, size: 1 });
    }
    this.fi = 0;
    // ---- волны-кольца ----
    this.rings = [];
    // ---- молнии ----
    this.bolts = [];
    // ---- снаряды ----
    this.projMeshes = new Map();
    // ---- языки ----
    this.tongues = [];
    // ---- ошмётки ----
    this.gibs = [];
    // ---- искры-штрихи (растянуты по скорости) ----
    this.NT = 700;
    this.stGeo = new THREE.BufferGeometry();
    this.stPos = new Float32Array(this.NT * 6); this.stCol = new Float32Array(this.NT * 6);
    this.stGeo.setAttribute('position', new THREE.BufferAttribute(this.stPos, 3));
    this.stGeo.setAttribute('color', new THREE.BufferAttribute(this.stCol, 3));
    this.streaks = new THREE.LineSegments(this.stGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.streaks.frustumCulled = false; scene.add(this.streaks);
    this.sp = []; for (let i = 0; i < this.NT; i++) this.sp.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), g: 0, len: 0.04 });
    this.spi = 0;
    // ---- ударные волны ----
    this.ringTex = ringTexture();
    this.shocks = [];
    for (let i = 0; i < 10; i++) {
      const s2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ringTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s2.visible = false; scene.add(s2); this.shocks.push({ s: s2, life: 0, max: 0.3, size: 1 });
    }
    this.shi = 0;
    // ---- шлейфы ударов ----
    this.trails = new Map();
    this.light = new THREE.PointLight('#88aaff', 0, 7, 1.6); scene.add(this.light);
    this.lightT = 0;
  }

  starTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,240,200,0.8)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,230,0.9)'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 40 : 62; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); g.stroke(); }
    const t = new THREE.CanvasTexture(c); return t;
  }

  clearDecals() { this.decals.count = 0; this.di = 0; this.decals.instanceMatrix.needsUpdate = true; }

  // кровь: точка, направление, количество, сила
  bleed(pos, dir, n = 20, speed = 3, spread = 0.7) {
    this.mist(pos, Math.min(5, 1 + Math.floor(n / 25)), '#5a0000', Math.min(0.55, 0.3 + n * 0.003));
    for (let i = 0; i < n; i++) {
      const b = this.bp[this.bi]; this.bi = (this.bi + 1) % this.NB;
      b.life = 3; b.p.copy(pos).add(_p.set(rnd(-0.05, 0.05), rnd(-0.05, 0.05), rnd(-0.05, 0.05)));
      b.v.set(dir.x * speed + rnd(-spread, spread) * speed * 0.6, rnd(0.2, 1.3) * speed * 0.7 + dir.y * speed, rnd(-spread, spread) * speed * 0.5);
      b.s = rnd(0.5, 1.5);
    }
  }
  fountain(pos, n = 6) {   // фонтан из шеи
    for (let i = 0; i < n; i++) {
      const b = this.bp[this.bi]; this.bi = (this.bi + 1) % this.NB;
      b.life = 3; b.p.copy(pos); b.v.set(rnd(-0.6, 0.6), rnd(3, 5.5), rnd(-0.5, 0.5)); b.s = rnd(0.7, 1.6);
    }
  }
  decal(x, z, size) {
    const i = this.di; this.di = (this.di + 1) % this.ND;
    this.decals.count = Math.max(this.decals.count, i + 1);
    _q.setFromAxisAngle(_p.set(0, 1, 0), rnd(0, 6));
    _m.compose(_s.set(x, 0.006 + i * 0.00001, z), _q, new THREE.Vector3(size * rnd(0.8, 1.2), 1, size));
    this.decals.setMatrixAt(i, _m);
    this.decals.instanceMatrix.needsUpdate = true;
  }
  streak(pos, color, n = 12, speed = 6, life = 0.35, grav = 6, len = 0.05) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const q = this.sp[this.spi]; this.spi = (this.spi + 1) % this.NT;
      q.life = q.max = life * rnd(0.5, 1.2); q.p.copy(pos);
      q.v.set(rnd(-1, 1), rnd(-0.4, 1.1), rnd(-0.6, 0.6)).normalize().multiplyScalar(speed * rnd(0.35, 1));
      q.c.copy(c); q.g = grav; q.len = len;
    }
  }
  pulse(pos, color, power = 20) {   // вспышка света, освещающая бойцов
    this.light.position.copy(pos).add(_p.set(0, 0, 0.4)); this.light.color.set(color); this.light.intensity = power; this.lightT = 0.12; this.lightP = power;
  }
  shock(pos, size = 1, color = '#ffffff', life = 0.28) {
    const k = this.shocks[this.shi]; this.shi = (this.shi + 1) % this.shocks.length;
    k.s.visible = true; k.s.position.copy(pos); k.life = k.max = life; k.size = size; k.s.material.color.set(color);
  }
  mist(pos, n = 5, color = '#6a0000', size = 0.5) {
    for (let i = 0; i < n; i++) {
      const d = this.smoke[this.si]; this.si = (this.si + 1) % this.NS;
      d.s.visible = true; d.s.position.copy(pos).add(_p.set(rnd(-0.08, 0.08), rnd(-0.08, 0.08), rnd(-0.05, 0.05)));
      d.s.material.color.set(color); d.s.material.rotation = rnd(0, 6); d.life = d.max = rnd(0.35, 0.7);
      d.v.set(rnd(-0.8, 0.8), rnd(-0.2, 0.6), rnd(-0.4, 0.4)); d.grow = size; d.peak = 0.8;
    }
  }
  // шлейф: a — конец конечности, b — точка ближе к суставу
  trail(key, a, b, color, active) {
    let tr = this.trails.get(key);
    if (!tr) {
      const N = 14, geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
      for (let i = 0; i < N - 1; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; this.scene.add(m);
      tr = { m, N, s: [], c: new THREE.Color() }; this.trails.set(key, tr);
    }
    tr.c.set(color);
    const tn = performance.now();
    tr.s.unshift({ a: a.clone(), b: b.clone(), k: active ? 1 : 0, t: tn });
    while (tr.s.length > tr.N || (tr.s.length > 1 && tn - tr.s[tr.s.length - 1].t > 130)) tr.s.pop();
    const pa = tr.m.geometry.attributes.position, ca = tr.m.geometry.attributes.color;
    for (let i = 0; i < tr.N; i++) {
      const smp = tr.s[Math.min(i, tr.s.length - 1)];
      const f = smp.k * Math.pow(1 - i / tr.N, 1.6);
      pa.setXYZ(i * 2, smp.a.x, smp.a.y, smp.a.z); pa.setXYZ(i * 2 + 1, smp.b.x, smp.b.y, smp.b.z);
      ca.setXYZ(i * 2, tr.c.r * f * 0.9, tr.c.g * f * 0.9, tr.c.b * f * 0.9); ca.setXYZ(i * 2 + 1, tr.c.r * f * 0.15, tr.c.g * f * 0.15, tr.c.b * f * 0.15);
    }
    pa.needsUpdate = true; ca.needsUpdate = true;
  }
  removeTrail(key) { const tr = this.trails.get(key); if (tr) { this.scene.remove(tr.m); this.trails.delete(key); } }
  spark(pos, color, n = 12, speed = 4, life = 0.4, grav = 4) {
    this.streak(pos, color, Math.ceil(n * 0.8), speed * 1.5, life * 0.9, grav * 1.5, 0.045);
    const c = new THREE.Color(color);
    n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) {
      const g = this.gp[this.gi]; this.gi = (this.gi + 1) % this.NG;
      g.life = g.max = life * rnd(0.6, 1.2); g.p.copy(pos);
      g.v.set(rnd(-1, 1), rnd(-0.5, 1.2), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.4, 1));
      g.c.copy(c); g.g = grav; g.drag = 2;
    }
  }
  glowAt(pos, color, life = 0.3, v = null) {
    const g = this.gp[this.gi]; this.gi = (this.gi + 1) % this.NG;
    g.life = g.max = life; g.p.copy(pos); g.v.copy(v || _p.set(0, 0, 0)); g.c.set(color); g.g = 0; g.drag = 0;
  }
  dust(pos, n = 8, color = '#8a7a70', size = 0.6, speed = 1.2) {
    for (let i = 0; i < n; i++) {
      const d = this.smoke[this.si]; this.si = (this.si + 1) % this.NS;
      d.s.visible = true; d.s.position.copy(pos).add(_p.set(rnd(-0.2, 0.2), rnd(0, 0.1), rnd(-0.2, 0.2)));
      d.s.material.color.set(color); d.life = d.max = rnd(0.6, 1.1);
      d.v.set(rnd(-1, 1) * speed, rnd(0.1, 0.6) * speed, rnd(-0.5, 0.5) * speed);
      d.grow = size; d.peak = 0.45; d.s.material.rotation = rnd(0, 6); d.s.scale.setScalar(size * 0.4);
    }
  }
  flash(pos, size = 1, color = '#ffffff') {
    const f = this.flashes[this.fi]; this.fi = (this.fi + 1) % this.flashes.length;
    f.s.visible = true; f.s.position.copy(pos); f.life = f.max = 0.18; f.size = size; f.s.material.color.set(color); f.s.material.rotation = rnd(0, 6);
  }
  ring(pos, color, axis = 'y', maxR = 2, life = 0.5, thick = 0.08) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, thick, 6, 32), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(pos);
    if (axis === 'y') m.rotation.x = Math.PI / 2; else if (axis === 'x') m.rotation.y = Math.PI / 2;
    this.scene.add(m);
    this.rings.push({ m, life, max: life, maxR });
  }
  lightning(from, to, color = '#9ad0ff', life = 0.25, segs = 12, width = 0.35) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      const p = from.clone().lerp(to, k);
      if (i > 0 && i < segs) p.add(_p.set(rnd(-1, 1) * width, rnd(-1, 1) * width, rnd(-1, 1) * width * 0.5));
      pts.push(p);
    }
    // ветки молнии
    if (segs >= 8) for (let k = 0; k < 2; k++) {
      const i0 = 2 + Math.floor(Math.random() * (segs - 4)), p0 = pts[i0];
      const dir = to.clone().sub(from).normalize();
      const end = p0.clone().addScaledVector(dir, from.distanceTo(to) * rnd(0.15, 0.3)).add(_p.set(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-0.3, 0.3)).multiplyScalar(width * 2));
      if (this.bolts.length < 60) this.lightning(p0, end, color, life * 0.8, 4, width * 0.5);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (const off of [0.012, -0.012]) {   // толщина: ещё две линии рядом
      const g2 = new THREE.BufferGeometry().setFromPoints(pts.map(p => p.clone().add(_p.set(off, off * 0.6, 0))));
      line.add(new THREE.Line(g2, line.material));
    }
    // толстая светящаяся оболочка из частиц
    for (const p of pts) this.glowAt(p, color, life * 1.2);
    this.scene.add(line);
    this.bolts.push({ line, life, max: life });
    this.light.position.copy(to); this.light.color.set(color); this.light.intensity = 8; this.lightT = 0.12; this.lightP = 8;
  }
  tongue(from, dirX, len, dur = 0.5, color = '#ff5a8a', thick = 0.05) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick * 0.8, 1, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: '#400010' }));
    m.rotation.z = Math.PI / 2; m.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(thick * 1.6, 10, 8), m.material);
    const g = new THREE.Group(); g.add(m); g.add(tip);
    this.scene.add(g);
    this.tongues.push({ g, m, tip, from: from.clone(), dirX, len, t: 0, dur, follow: null });
    return this.tongues[this.tongues.length - 1];
  }
  // общие геометрии/материалы ошмётков (без утечек памяти)
  gibAssets() {
    if (this._ga) return this._ga;
    const bone = new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.55 });
    const boneG = new THREE.Group();
    const G = {
      meat: [new THREE.BoxGeometry(0.12, 0.16, 0.1), new THREE.BoxGeometry(0.2, 0.1, 0.12), new THREE.DodecahedronGeometry(0.08, 0), new THREE.BoxGeometry(0.07, 0.22, 0.08)],
      shaft: new THREE.CylinderGeometry(0.022, 0.022, 0.32, 6), knob: new THREE.SphereGeometry(0.035, 8, 6),
      rib: new THREE.TorusGeometry(0.12, 0.012, 5, 12, Math.PI * 0.9), vert: new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8),
      organ: new THREE.IcosahedronGeometry(0.07, 1), skull: new THREE.SphereGeometry(0.1, 14, 10), jaw: new THREE.BoxGeometry(0.11, 0.04, 0.08),
    };
    const M = { bone, red: new THREE.MeshStandardMaterial({ color: '#7a0000', roughness: 0.25 }), dark: new THREE.MeshStandardMaterial({ color: '#4a0008', roughness: 0.35 }),
      sock: new THREE.MeshStandardMaterial({ color: '#101010', roughness: 1 }), meat: {} };
    void boneG;
    return (this._ga = { G, M });
  }
  meatMat(color) { const A = this.gibAssets(); return A.M.meat[color] || (A.M.meat[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.5 })); }
  boneGib(kind) {   // кость: бедро с мыщелками, ребро, позвонок, череп
    const { G, M } = this.gibAssets();
    if (kind === 'rib') return new THREE.Mesh(G.rib, M.bone);
    if (kind === 'vert') return new THREE.Mesh(G.vert, M.bone);
    if (kind === 'skull') {
      const g = new THREE.Group(); const sk = new THREE.Mesh(G.skull, M.bone); sk.scale.set(1, 1.1, 1.15); g.add(sk);
      for (const sx of [-1, 1]) { const e = new THREE.Mesh(G.knob, M.sock); e.scale.setScalar(0.9); e.position.set(sx * 0.04, 0.01, 0.09); g.add(e); }
      const j = new THREE.Mesh(G.jaw, M.bone); j.position.set(0, -0.09, 0.04); g.add(j); return g;
    }
    const g = new THREE.Group(); g.add(new THREE.Mesh(G.shaft, M.bone));
    for (const sy of [-1, 1]) for (const sx of [-1, 1]) { const k = new THREE.Mesh(G.knob, M.bone); k.position.set(sx * 0.02, sy * 0.16, 0); g.add(k); }
    return g;
  }
  gib(pos, color, n = 10, faceChar = null) {
    const { G, M } = this.gibAssets(), mm = this.meatMat(color);
    const N = Math.round(n * 1.8);
    for (let i = 0; i < N; i++) {   // мясо и одежда
      const m = new THREE.Mesh(G.meat[i % 4], Math.random() < 0.55 ? mm : (Math.random() < 0.5 ? M.red : M.dark));
      m.scale.setScalar(rnd(0.6, 1.4)); this.addGib(m, pos, rnd(0.9, 1.5));
    }
    for (let i = 0; i < Math.round(n * 1.1); i++) { const m = this.boneGib(['long', 'rib', 'vert', 'rib'][i % 4]); m.scale.setScalar(rnd(0.7, 1.2)); this.addGib(m, pos, rnd(1, 1.7)); }
    for (let i = 0; i < Math.round(n * 0.5); i++) this.addGib(new THREE.Mesh(G.organ, M.red), pos, rnd(0.8, 1.3));
    // фонтан крови во все стороны
    this.bleed(pos, _p.set(0, 1, 0), n * 14, 5.5, 1.8);
    this.bleed(pos, _p.set(1, 0.4, 0), n * 5, 4, 1.2); this.bleed(pos, _p.set(-1, 0.4, 0), n * 5, 4, 1.2);
    this.mist(pos, 10, '#7a0000', 1.1); this.streak(pos, '#ff3030', n * 3, 8, 0.4, 6, 0.06);
    for (let i = 0; i < Math.round(n * 0.8); i++) this.decal(pos.x + rnd(-1.6, 1.6), rnd(-0.8, 0.8), rnd(0.15, 0.55));
    if (faceChar) {   // голова с наклейкой
      const head = new THREE.Group();
      const sph = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#e8c0a0', roughness: 0.6 })); head.add(sph);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshStandardMaterial({ map: faceTexture(faceChar), emissive: '#fff', emissiveMap: faceTexture(faceChar), emissiveIntensity: 0.2 }));
      face.position.z = 0.135; head.add(face);
      this.addGib(head, pos, 1.3);
    } else if (n >= 4) this.addGib(this.boneGib('skull'), pos, 1.4);
  }
  addGib(m, pos, k = 1, vel = null) {
    m.castShadow = true;
    m.position.copy(pos).add(_p.set(rnd(-0.2, 0.2), rnd(-0.2, 0.3), rnd(-0.15, 0.15)));
    this.scene.add(m);
    const g = { m, v: vel ? vel.clone() : new THREE.Vector3(rnd(-3, 3) * k, rnd(2, 6) * k, rnd(-2, 2) * k), w: new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life: 9, trail: true };
    this.gibs.push(g);
    if (this.gibs.length > 160) { const old = this.gibs.shift(); this.scene.remove(old.m); }
    return g;
  }
  clearGibs() { for (const g of this.gibs) this.scene.remove(g.m); this.gibs = []; }

  // ---------- снаряды из состояния ----------
  syncProjectiles(list, toWorld, t) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.id);
      let o = this.projMeshes.get(p.id);
      if (!o) { o = this.makeProj(p.k); this.projMeshes.set(p.id, o); this.scene.add(o.g); }
      const wx = toWorld(p.x), wy = p.y * 0.01;
      o.g.position.lerp(_p.set(wx, wy, 0), o.init ? 0.5 : 1); o.init = true;
      o.f = p.f;
      this.animProj(o, t);
      const tc = { bolt: '#7ab0ff', scream: '#5aff7a', spit: '#8aff2a', ball: '#ffffff', laser: '#ff2020', hat: '#ff5050', cane: '#d0a060', cheese: '#ffcc33', rats: null, receipt: '#ffffff', poo: '#6a4018', stink: null }[p.k];
      const hh = p.k === 'scream' ? 0.35 : 0.12;
      if (tc) this.trail('pj' + p.id, _p.copy(o.g.position).add(_s.set(0, hh, 0)).clone(), o.g.position.clone().sub(_s.set(0, hh, 0)), tc, true);
    }
    for (const [id, o] of this.projMeshes) if (!seen.has(id)) {
      this.scene.remove(o.g);
      if (o.k === 'ball') this.dust(o.g.position, 3);
      this.shock(o.g.position, o.k === 'scream' ? 1.6 : 1.0, { bolt: '#9ad0ff', scream: '#7dff9a', spit: '#9aff4a', ball: '#ffffff', laser: '#ff3030', hat: '#ff6060', cane: '#e0b070', cheese: '#ffd050', rats: '#a08a70', receipt: '#ffffff', poo: '#6a4018', stink: '#8aaa2a' }[o.k], 0.3);
      this.streak(o.g.position, { bolt: '#bfe0ff', scream: '#9affb0', spit: '#9aff4a', ball: '#ffffff', laser: '#ff6060', hat: '#ff9090', cane: '#f0d0a0', cheese: '#ffe080', rats: '#c0a080', receipt: '#ffffff', poo: '#5a3612', stink: '#9aba3a' }[o.k], 14, 5, 0.3, 4, 0.05);
      this.removeTrail('pj' + id);
      this.projMeshes.delete(id);
    }
  }
  makeProj(k) {
    const g = new THREE.Group();
    const o = { g, k, init: false, f: 1 };
    if (k === 'bolt') {
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('150,200,255'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      core.scale.set(0.9, 0.6, 1); g.add(core);
      o.light = new THREE.PointLight('#88b8ff', 12, 5, 2); g.add(o.light);
    } else if (k === 'scream') {
      o.rings = [];
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.4 + i * 0.18, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.7 - i * 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
        r.rotation.y = Math.PI / 2; g.add(r); o.rings.push(r);
      }
      o.light = new THREE.PointLight('#5aff7a', 6, 4, 2); g.add(o.light);
    } else if (k === 'spit') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: '#8aff2a', emissive: '#3a8a00', roughness: 0.1, transparent: true, opacity: 0.9 }));
      m.scale.set(1.3, 1, 1); g.add(m); o.m = m;
      o.light = new THREE.PointLight('#8aff2a', 4, 3, 2); g.add(o.light);
    } else if (k === 'poo') {
      const pm = new THREE.MeshStandardMaterial({ color: '#5a3612', roughness: 0.35, metalness: 0.05 });
      for (let i = 0; i < 3; i++) { const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.06 - i * 0.017, 0.03 - i * 0.006, 8, 16), pm); t2.rotation.x = Math.PI / 2; t2.position.y = i * 0.035; g.add(t2); }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 8), pm); tip.position.y = 0.11; g.add(tip);
      g.traverse(x => { if (x.isMesh) x.castShadow = true; }); o.m = g;
    } else if (k === 'stink') {
      o.puffs = [];
      for (let i = 0; i < 9; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: i % 2 ? '#7a9a2a' : '#9aaa3a', transparent: true, opacity: 0.55, depthWrite: false }));
        sp.position.set(rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(-0.2, 0.2)); sp.scale.setScalar(rnd(0.7, 1.2)); sp.userData.ph = rnd(0, 6); g.add(sp); o.puffs.push(sp);
      }
      o.flies = [];
      for (let i = 0; i < 6; i++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 4, 3), new THREE.MeshBasicMaterial({ color: '#111' })); g.add(fl); o.flies.push(fl); }
    } else if (k === 'receipt') {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128;
      const g2 = c.getContext('2d'); g2.fillStyle = '#fbfbf4'; g2.fillRect(0, 0, 64, 128);
      g2.fillStyle = '#333'; for (let i = 0; i < 12; i++) g2.fillRect(6, 8 + i * 9, 20 + Math.random() * 32, 3);
      g2.fillRect(6, 112, 52, 2); for (let i = 0; i < 18; i++) g2.fillRect(8 + i * 2.6, 116, Math.random() < 0.5 ? 1 : 2, 8);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.2, 1, 4), new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide, roughness: 0.8, emissive: '#222' }));
      const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getY(i) * 20) * 0.012);
      m.castShadow = true; g.add(m); o.m = m;
    } else if (k === 'cheese') {
      const geo = new THREE.CylinderGeometry(0.14, 0.14, 0.09, 3, 1, false, 0, Math.PI / 3);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffcc33', roughness: 0.5, emissive: '#332200' }));
      m.castShadow = true; g.add(m); o.m = m;
    } else if (k === 'rats') {
      o.rats = [];
      for (let i = 0; i < 6; i++) { const r = makeRat(); r.position.set(rnd(-0.3, 0.3), 0, rnd(-0.25, 0.25)); g.add(r); o.rats.push(r); }
    } else if (k === 'laser') {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      beam.rotation.z = Math.PI / 2; g.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.4, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); core.rotation.z = Math.PI / 2; g.add(core);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,60,60'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.set(1.8, 0.35, 1); g.add(glow);
      o.light = new THREE.PointLight('#ff2020', 10, 4, 2); g.add(o.light);
    } else if (k === 'cane') {   // летящая трость
      const wood = new THREE.MeshStandardMaterial({ color: '#5a341a', roughness: 0.55 });
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.9, 8), wood); g.add(sh);
      const cr = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 14, Math.PI), wood); cr.position.set(-0.05, 0.45, 0); g.add(cr);
      sh.castShadow = cr.castShadow = true; o.m = g;
    } else if (k === 'hat') {
      const hm = new THREE.MeshStandardMaterial({ color: '#c81818', roughness: 0.8 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.012, 32), hm); g.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.1, 24), hm); crown.position.y = 0.055; g.add(crown);
      brim.castShadow = crown.castShadow = true; o.m = g;
    } else if (k === 'ball') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
      m.castShadow = true; g.add(m); o.m = m;
    }
    return o;
  }
  animProj(o, t) {
    if (o.k === 'bolt') {
      if (Math.random() < 0.7) {
        const a = o.g.position.clone().add(_p.set(-o.f * 0.5, rnd(-0.15, 0.15), 0));
        const b = o.g.position.clone().add(_p.set(o.f * 0.45, rnd(-0.2, 0.2), rnd(-0.1, 0.1)));
        this.lightning(a, b, '#bfe0ff', 0.08, 6, 0.12);
      }
      this.glowAt(o.g.position.clone().add(_p.set(rnd(-0.2, 0.2), rnd(-0.2, 0.2), 0)), '#6aa0ff', 0.3);
    } else if (o.k === 'scream') {
      o.rings.forEach((r, i) => { const s = 1 + ((t * 3 + i * 0.33) % 1) * 0.6; r.scale.set(s, s, s); });
    } else if (o.k === 'spit') {
      o.m.rotation.z += 0.3;
      if (Math.random() < 0.5) { const b = this.bp[this.bi]; this.bi = (this.bi + 1) % this.NB; b.life = 1.2; b.p.copy(o.g.position); b.v.set(0, -0.5, 0); b.s = 0.8; b.acid = true; }
    } else if (o.k === 'ball') {
      o.m.rotation.z -= 0.35 * o.f;
    } else if (o.k === 'poo') {
      o.g.rotation.z += 0.25 * o.f; o.g.rotation.x += 0.1;
    } else if (o.k === 'stink') {
      o.puffs.forEach((p, i) => { p.material.rotation += 0.01; const s = 0.9 + Math.sin(t * 2 + p.userData.ph) * 0.15; p.scale.setScalar(s); });
      o.flies.forEach((fl, i) => { const a = t * 9 + i * 1.7; fl.position.set(Math.cos(a) * 0.5, Math.sin(a * 1.3) * 0.6, Math.sin(a) * 0.3); });
    } else if (o.k === 'receipt') {
      o.m.rotation.z += 0.45 * o.f; o.m.rotation.x = Math.sin(t * 17 + o.g.id) * 0.8;
    } else if (o.k === 'cheese') {
      o.m.rotation.x += 0.3; o.m.rotation.z += 0.2;
    } else if (o.k === 'rats') {
      o.g.position.y = 0;
      o.rats.forEach((r, i) => { r.rotation.y = o.f > 0 ? Math.PI / 2 : -Math.PI / 2; r.position.y = Math.abs(Math.sin(t * 22 + i)) * 0.03; });
      if (Math.random() < 0.3) this.dust(o.g.position, 1, '#6a5a50', 0.3, 0.5);
    } else if (o.k === 'cane') {
      o.g.rotation.z -= 0.45 * o.f;   // крутится в полёте как бумеранг
    } else if (o.k === 'hat') {
      o.g.rotation.y += 0.6; o.g.rotation.z = 0.25 * o.f;
    } else if (o.k === 'laser') {
      if (Math.random() < 0.6) this.glowAt(o.g.position.clone().add(_p.set(-o.f * rnd(0, 0.7), rnd(-0.02, 0.02), 0)), '#ff3030', 0.2);
    }
  }

  update(dt, camera) {
    // кровь: живые капли пишем подряд и рисуем только их (count), а не все 900
    const g = 9.8; let live = 0;
    for (let i = 0; i < this.NB; i++) {
      const b = this.bp[i];
      if (b.life <= 0) continue;
      b.life -= dt;
      b.v.y -= g * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y <= 0.01) {
        b.life = 0;
        if (Math.random() < 0.6) this.decal(b.p.x, b.p.z, rnd(0.05, 0.2) * b.s);
        continue;
      }
      const sc = b.s, stretch = Math.min(2.0, 1 + b.v.length() * 0.18);
      _m.compose(b.p, _q.setFromUnitVectors(_s.set(0, 1, 0), _p.copy(b.v).normalize()), _sc.set(sc, sc * stretch, sc));
      this.blood.setMatrixAt(live++, _m);
    }
    this.blood.count = live; this.blood.visible = live > 0;
    if (live) this.blood.instanceMatrix.needsUpdate = true;
    // искры
    for (let i = 0; i < this.NG; i++) {
      const q = this.gp[i];
      if (q.life > 0) {
        q.life -= dt;
        q.v.y -= q.g * dt;
        q.v.multiplyScalar(Math.max(0, 1 - q.drag * dt));
        q.p.addScaledVector(q.v, dt);
        const k = Math.max(0, q.life / q.max);
        this.gPos[i * 3] = q.p.x; this.gPos[i * 3 + 1] = q.p.y; this.gPos[i * 3 + 2] = q.p.z;
        this.gCol[i * 3] = q.c.r * k; this.gCol[i * 3 + 1] = q.c.g * k; this.gCol[i * 3 + 2] = q.c.b * k;
      } else { this.gCol[i * 3] = this.gCol[i * 3 + 1] = this.gCol[i * 3 + 2] = 0; this.gPos[i * 3 + 1] = -50; }
    }
    this.glowGeo.attributes.position.needsUpdate = true; this.glowGeo.attributes.color.needsUpdate = true;
    // штрихи
    for (let i = 0; i < this.NT; i++) {
      const q = this.sp[i], o = i * 6;
      if (q.life > 0) {
        q.life -= dt; q.v.y -= q.g * dt; q.v.multiplyScalar(Math.max(0, 1 - 1.5 * dt)); q.p.addScaledVector(q.v, dt);
        const k = Math.max(0, q.life / q.max);
        const L = q.len * Math.min(3, q.v.length());
        _s.copy(q.v).normalize().multiplyScalar(L);
        this.stPos[o] = q.p.x; this.stPos[o + 1] = q.p.y; this.stPos[o + 2] = q.p.z;
        this.stPos[o + 3] = q.p.x - _s.x; this.stPos[o + 4] = q.p.y - _s.y; this.stPos[o + 5] = q.p.z - _s.z;
        this.stCol[o] = q.c.r * k * 2.4; this.stCol[o + 1] = q.c.g * k * 2.4; this.stCol[o + 2] = q.c.b * k * 2.4;
        this.stCol[o + 3] = q.c.r * k * 0.2; this.stCol[o + 4] = q.c.g * k * 0.2; this.stCol[o + 5] = q.c.b * k * 0.2;
      } else if (this.stCol[o] || this.stPos[o + 1] !== -50) { this.stCol.fill(0, o, o + 6); this.stPos[o + 1] = this.stPos[o + 4] = -50; }
    }
    this.stGeo.attributes.position.needsUpdate = true; this.stGeo.attributes.color.needsUpdate = true;
    for (const k of this.shocks) {
      if (k.life <= 0) { k.s.visible = false; continue; }
      k.life -= dt; const t = 1 - k.life / k.max;
      const e = 1 - Math.pow(1 - t, 3);
      k.s.scale.setScalar(k.size * (0.1 + e * 1.2)); k.s.material.opacity = (1 - t) * 0.85;
    }
    // дым
    for (const d of this.smoke) {
      if (d.life <= 0) { if (d.s.visible) d.s.visible = false; continue; }
      d.life -= dt;
      d.s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 1.5 * dt);
      const k = 1 - d.life / d.max;
      d.s.scale.setScalar(d.grow * (0.4 + k * 1.2));
      d.s.material.opacity = Math.sin(Math.min(1, k * 1.2) * Math.PI) * (d.peak || 0.45); d.s.material.rotation += dt * 0.5;
    }
    // вспышки
    for (const f of this.flashes) {
      if (f.life <= 0) { f.s.visible = false; continue; }
      f.life -= dt; const k = 1 - f.life / f.max;
      f.s.scale.setScalar(f.size * (0.4 + k * 1.1)); f.s.material.opacity = 1 - k;
    }
    // кольца
    for (const r of [...this.rings]) {
      r.life -= dt; const k = 1 - r.life / r.max;
      r.m.scale.setScalar(0.1 + k * r.maxR); r.m.material.opacity = 1 - k;
      if (r.life <= 0) { this.scene.remove(r.m); r.m.geometry.dispose(); this.rings.splice(this.rings.indexOf(r), 1); }
    }
    // молнии
    for (const b of [...this.bolts]) {
      b.life -= dt; b.line.material.opacity = Math.max(0, b.life / b.max);
      if (b.life <= 0) { this.scene.remove(b.line); b.line.geometry.dispose(); this.bolts.splice(this.bolts.indexOf(b), 1); }
    }
    if (this.lightT > 0) { this.lightT -= dt; this.light.intensity = Math.max(0, this.lightT / 0.12) * (this.lightP || 6); } else this.light.intensity = 0;
    // языки
    for (const tg of [...this.tongues]) {
      tg.t += dt;
      const k = tg.t / tg.dur;
      const ext = k < 0.4 ? k / 0.4 : Math.max(0, 1 - (k - 0.4) / 0.6);
      const from = tg.follow ? tg.follow() : tg.from;
      const L = Math.max(0.01, tg.len * ext);
      tg.m.scale.set(1, L, 1);
      tg.m.position.set(tg.dirX * L / 2, 0, 0);
      tg.tip.position.set(tg.dirX * L, 0, 0);
      tg.g.position.copy(from);
      if (k >= 1) { this.scene.remove(tg.g); this.tongues.splice(this.tongues.indexOf(tg), 1); }
    }
    // ошмётки
    for (const gb of [...this.gibs]) {
      gb.life -= dt;
      if (gb.held) continue;
      gb.v.y -= 9.8 * dt;
      gb.m.position.addScaledVector(gb.v, dt);
      gb.m.rotation.x += gb.w.x * dt; gb.m.rotation.y += gb.w.y * dt; gb.m.rotation.z += gb.w.z * dt;
      if (gb.trail && gb.v.lengthSq() > 2 && Math.random() < 0.5) { const b = this.bp[this.bi]; this.bi = (this.bi + 1) % this.NB; b.life = 2; b.p.copy(gb.m.position); b.v.set(0, 0, 0); b.s = 0.9; }
      if (gb.m.position.y < 0.06) {
        gb.m.position.y = 0.06;
        if (Math.abs(gb.v.y) > 1.5) this.decal(gb.m.position.x, gb.m.position.z, rnd(0.1, 0.25));
        gb.v.y *= -0.3; gb.v.x *= 0.6; gb.v.z *= 0.6; gb.w.multiplyScalar(0.6);
      }
      if (gb.life <= 0) { this.scene.remove(gb.m); this.gibs.splice(this.gibs.indexOf(gb), 1); }
    }
  }
}
