// Эффекты: кровь, лужи, искры, пыль, вспышки, волны, молнии, снаряды, языки, ошмётки
import * as THREE from 'three';
import { glowTexture } from './arena.js';
import { ballTexture, faceTexture } from './rig.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

export class FX {
  constructor(scene) {
    this.scene = scene;
    // ---- капли крови ----
    this.NB = 900;
    this.blood = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.014, 1), new THREE.MeshStandardMaterial({ color: '#8a0000', roughness: 0.25, metalness: 0.1, emissive: '#250000' }), this.NB);
    this.blood.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.blood.frustumCulled = false;
    scene.add(this.blood);
    this.bp = []; for (let i = 0; i < this.NB; i++) this.bp.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 });
    this.bi = 0;
    // ---- лужи ----
    this.ND = 260;
    const dg = new THREE.CircleGeometry(1, 12); dg.rotateX(-Math.PI / 2);
    this.decals = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: '#4d0000', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.ND);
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
    this.smokeTex = glowTexture('255,255,255');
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
    this.light = new THREE.PointLight('#88aaff', 0, 6, 2); scene.add(this.light);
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
    _m.compose(_s.set(x, 0.006 + i * 0.00001, z), _q, new THREE.Vector3(size * rnd(0.8, 1.3), 1, size));
    this.decals.setMatrixAt(i, _m);
    this.decals.instanceMatrix.needsUpdate = true;
  }
  spark(pos, color, n = 12, speed = 4, life = 0.4, grav = 4) {
    const c = new THREE.Color(color);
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
      d.grow = size; d.s.scale.setScalar(size * 0.4);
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
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    // толстая светящаяся оболочка из частиц
    for (const p of pts) this.glowAt(p, color, life * 1.2);
    this.scene.add(line);
    this.bolts.push({ line, life, max: life });
    this.light.position.copy(to); this.light.color.set(color); this.light.intensity = 6; this.lightT = 0.15;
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
  gib(pos, color, n = 10, faceChar = null) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
    const bone = new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.6 });
    const red = new THREE.MeshStandardMaterial({ color: '#7a0000', roughness: 0.3 });
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      let m;
      if (r < 0.4) m = new THREE.Mesh(new THREE.BoxGeometry(rnd(0.08, 0.22), rnd(0.08, 0.3), rnd(0.08, 0.2)), mat);
      else if (r < 0.65) m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, rnd(0.2, 0.45), 6), bone);
      else m = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.05, 0.12), 0), red);
      this.addGib(m, pos, 1);
    }
    if (faceChar) {   // голова с наклейкой
      const head = new THREE.Group();
      const sph = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#e8c0a0', roughness: 0.6 })); head.add(sph);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshStandardMaterial({ map: faceTexture(faceChar), emissive: '#fff', emissiveMap: faceTexture(faceChar), emissiveIntensity: 0.2 }));
      face.position.z = 0.135; head.add(face);
      this.addGib(head, pos, 1.3);
    }
  }
  addGib(m, pos, k = 1, vel = null) {
    m.castShadow = true;
    m.position.copy(pos).add(_p.set(rnd(-0.2, 0.2), rnd(-0.2, 0.3), rnd(-0.15, 0.15)));
    this.scene.add(m);
    const g = { m, v: vel ? vel.clone() : new THREE.Vector3(rnd(-3, 3) * k, rnd(2, 6) * k, rnd(-2, 2) * k), w: new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life: 9, trail: true };
    this.gibs.push(g);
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
    }
    for (const [id, o] of this.projMeshes) if (!seen.has(id)) {
      this.scene.remove(o.g);
      if (o.k === 'ball') this.dust(o.g.position, 3);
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
    }
  }

  update(dt, camera) {
    // кровь
    const g = 9.8;
    for (let i = 0; i < this.NB; i++) {
      const b = this.bp[i];
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= g * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y <= 0.01) {
          b.life = 0;
          if (Math.random() < 0.35) this.decal(b.p.x, b.p.z, rnd(0.04, 0.16) * b.s);
        }
        const sc = b.life > 0 ? b.s : 0;
        _q.identity();
        const stretch = Math.min(2.5, 1 + b.v.length() * 0.25);
        _m.compose(b.p, _q.setFromUnitVectors(_s.set(0, 1, 0), _p.copy(b.v).normalize()), new THREE.Vector3(sc, sc * stretch, sc));
        this.blood.setMatrixAt(i, _m);
      } else if (b.s !== 0) {
        b.s = 0; _m.makeScale(0, 0, 0); this.blood.setMatrixAt(i, _m);
      }
    }
    this.blood.instanceMatrix.needsUpdate = true;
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
    // дым
    for (const d of this.smoke) {
      if (d.life <= 0) { if (d.s.visible) d.s.visible = false; continue; }
      d.life -= dt;
      d.s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 1.5 * dt);
      const k = 1 - d.life / d.max;
      d.s.scale.setScalar(d.grow * (0.4 + k * 1.2));
      d.s.material.opacity = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.45;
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
    if (this.lightT > 0) { this.lightT -= dt; this.light.intensity = Math.max(0, this.lightT / 0.15) * 6; }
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
