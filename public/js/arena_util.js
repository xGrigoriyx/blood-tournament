// Общие помощники для арен: текстуры на canvas, карты нормалей, огонь, дождь, освобождение памяти
import * as THREE from 'three';

export const rnd = (a, b) => a + Math.random() * (b - a);

// детерминированный генератор случайных чисел (чтобы арена выглядела одинаково у всех)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return (a = 0, b = 1) => { s = (s * 1664525 + 1013904223) >>> 0; return a + (s / 4294967296) * (b - a); };
}

export function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// карта нормалей из яркости canvas-текстуры
export function normalFromTex(tex, strength = 2.5, repeat) {
  const src = tex.image, w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) H[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const o = c.getContext('2d').createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)], u = H[((y - 1 + h) % h) * w + x], dn = H[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const k = (y * w + x) * 4;
    o.data[k] = (nx * 0.5 + 0.5) * 255; o.data[k + 1] = (ny * 0.5 + 0.5) * 255; o.data[k + 2] = (nz * 0.5 + 0.5) * 255; o.data[k + 3] = 255;
  }
  c.getContext('2d').putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

export function glowTex(color = '255,200,120', size = 64) {
  return canvasTex(size, size, (g) => {
    const h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
    gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.25, `rgba(${color},0.55)`); gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  });
}

// мягкое облако тумана (белое, цвет задаётся материалом)
export function mistTex() {
  return canvasTex(128, 128, (g) => {
    for (let i = 0; i < 18; i++) { const x = 64 + rnd(-30, 30), y = 64 + rnd(-14, 14), r = rnd(18, 44); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  }, null, false);
}

// бесшовный шум (серый) — для тумана, облаков, воды
export function noiseTex(N = 256, spots = 420, repeat = true) {
  return canvasTex(N, N, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < spots; i++) {
      const x = rnd(0, N), y = rnd(0, N), r = rnd(4, 30), l = rnd(40, 220) | 0;
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, `rgba(${l},${l},${l},0.45)`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }, repeat ? [1, 1] : null, false);
}

// небо: градиентная сфера
export function skyDome(top, mid, bot, r = 180) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bot) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.1 ? mix(mid, top, smoothstep(0.1, 0.6, h)) : mix(bot, mid, smoothstep(-0.05, 0.1, h)); gl_FragColor = vec4(c, 1.0); }',
  });
  return new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), m);
}

export function stars(n, color = '#ffffff', size = 0.5, minE = 0.15) {
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < n; i++) { const a = rnd(Math.PI * 1.1, Math.PI * 1.9), e = rnd(minE, 1.3); sp.push(Math.cos(a) * Math.cos(e) * 170, Math.sin(e) * 170, Math.sin(a) * Math.cos(e) * 170); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  return new THREE.Points(sg, new THREE.PointsMaterial({ color, size, fog: false, transparent: true, opacity: 0.75, depthWrite: false }));
}

// силуэт (горы, лес, город) на прозрачном canvas
export function silhouettePlane(w, h, draw, opts = {}) {
  const tex = canvasTex(opts.tw || 1024, opts.th || 256, draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: opts.fog !== false, depthWrite: false, color: opts.color || '#ffffff' }));
  return m;
}

// ---- огонь: все языки пламени одной арены — один InstancedMesh (один вызов отрисовки) ----
const FLAME_VS = `
  uniform float uH, uW; varying vec2 vUv; varying float vSeed;
  void main() {
    vUv = uv;
    vec4 c4 = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 c = c4.xyz;
    float s = length(instanceMatrix[0].xyz);
    vSeed = fract(sin(dot(c.xz, vec2(12.9898, 78.233))) * 437.5) * 50.0;
    vec3 toCam = cameraPosition - c; toCam.y = 0.0; toCam = normalize(toCam);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    vec3 wp = c + right * (uv.x - 0.5) * uW * s + vec3(0.0, uv.y * uH * s, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;
const FLAME_FS = `
  uniform float uT, uB; uniform vec3 cLo, cMid, cHi; varying vec2 vUv; varying float vSeed;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, r = 0.0; for (int i = 0; i < 4; i++) { r += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return r; }
  void main() {
    float h = vUv.y, x = (vUv.x - 0.5) * 2.0, t = uT + vSeed;
    float n1 = fbm(vec2(x * 1.6, h * 2.6 - t * 3.2));
    float n2 = fbm(vec2(x * 3.5 + 4.0, h * 5.0 - t * 5.5));
    float xd = x + (n1 - 0.5) * 1.3 * h;
    float w = mix(0.7, 0.15, pow(h, 0.7));
    float body = 1.0 - smoothstep(0.25, 1.0, abs(xd) / w);
    float fade = 1.0 - smoothstep(0.35, 0.95, h + (n2 - 0.5) * 0.35);
    float I = body * fade * smoothstep(0.0, 0.06, h) * smoothstep(0.25, 0.7, n2 * 0.8 + n1 * 0.5 + (1.0 - h) * 0.35);
    float heat = clamp(I * (1.05 - h * 0.8), 0.0, 1.0);
    vec3 col = mix(cLo, cMid, smoothstep(0.05, 0.45, heat));
    col = mix(col, cHi, smoothstep(0.6, 1.0, heat));
    float a = smoothstep(0.02, 0.25, I);
    gl_FragColor = vec4(col * a * (0.4 + heat * 0.8) * uB, 1.0);
  }`;
// positions: [[x,y,z,scale], ...]
export function flames(positions, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VS, fragmentShader: FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uB: { value: opts.bright || 1 }, uH: { value: opts.h || 1.2 }, uW: { value: opts.w || 0.6 },
      cLo: { value: new THREE.Color(opts.lo || '#5a0800') }, cMid: { value: new THREE.Color(opts.mid || '#ff6a10') }, cHi: { value: new THREE.Color(opts.hi || '#ffe7a0') } },
  });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat, positions.length);
  const M = new THREE.Matrix4();
  positions.forEach((p, i) => { M.makeScale(p[3] || 1, p[3] || 1, p[3] || 1).setPosition(p[0], p[1], p[2]); m.setMatrixAt(i, M); });
  m.frustumCulled = false;
  m.update = (t) => { mat.uniforms.uT.value = t; };
  return m;
}

// ---- дождь: капли-отрезки двигаются в вершинном шейдере (CPU не тратится), один вызов ----
export function rain(n = 1800, box = { x: 30, y: 14, z0: -9, z1: 6 }, color = '#9fb4d8') {
  const pos = new Float32Array(n * 6), seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = rnd(-box.x / 2, box.x / 2), z = rnd(box.z0, box.z1), s = Math.random();
    pos.set([x, 0, z, x, 0, z], i * 6); seed[i * 2] = s; seed[i * 2 + 1] = s;
  }
  const end = new Float32Array(n * 2); for (let i = 0; i < n; i++) { end[i * 2] = 0; end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('tip', new THREE.BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: { value: 0 }, uH: { value: box.y }, col: { value: new THREE.Color(color) }, wind: { value: 0.18 } },
    vertexShader: `attribute float seed; attribute float tip; uniform float uT, uH, wind; varying float vA;
      void main(){ float sp = 15.0 + seed * 6.0; float y = uH - mod(uT * sp + seed * 97.0 * uH, uH + 1.0);
        vec3 p = position; p.y = y + tip * 0.45; p.x += (uH - y) * wind + tip * wind * 0.45;
        vA = mix(0.12, 0.45, seed) * (1.0 - tip * 0.85);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform vec3 col; varying float vA; void main(){ gl_FragColor = vec4(col * vA, 1.0); }',
  });
  const m = new THREE.LineSegments(g, mat); m.frustumCulled = false;
  m.update = (t) => { mat.uniforms.uT.value = t; };
  return m;
}

// ---- точки, которые плавают/поднимаются (туман, светлячки, пыль) — один вызов, анимация в шейдере ----
export function driftPoints(n, opts) {
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  const b = opts.box;
  for (let i = 0; i < n; i++) { pos[i * 3] = rnd(b[0], b[1]); pos[i * 3 + 1] = rnd(b[2], b[3]); pos[i * 3 + 2] = rnd(b[4], b[5]); ph[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
    uniforms: { uT: { value: 0 }, map: { value: opts.map }, col: { value: new THREE.Color(opts.color || '#ffffff') }, size: { value: opts.size || 1 },
      rise: { value: opts.rise || 0 }, range: { value: b[3] - b[2] }, wob: { value: opts.wobble || 0.3 }, alpha: { value: opts.alpha || 1 }, twinkle: { value: opts.twinkle || 0 } },
    vertexShader: `attribute float ph; uniform float uT, size, rise, range, wob, twinkle; varying float vA;
      void main(){ vec3 p = position; float q = 0.0;
        if (rise != 0.0) { q = fract(ph + uT * rise / range); p.y = position.y - range * 0.5 + q * range; }
        p.x += sin(uT * 0.7 + ph * 40.0) * wob; p.z += cos(uT * 0.5 + ph * 30.0) * wob * 0.5; p.y += sin(uT * 1.3 + ph * 20.0) * wob * 0.3;
        vA = (rise != 0.0 ? sin(q * 3.14159) : 1.0) * mix(1.0, 0.5 + 0.5 * sin(uT * 4.0 + ph * 60.0), twinkle);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = size * 300.0 / -mv.z;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float alpha; varying float vA;
      void main(){ vec4 tx = texture2D(map, gl_PointCoord); gl_FragColor = vec4(col, tx.a * alpha * vA); }`,
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false;
  m.update = (t) => { mat.uniforms.uT.value = t; };
  return m;
}

// стелющийся туман: горизонтальная плоскость с бегущим шумом
export function fogLayer(w, d, color, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, noise: { value: opts.noise || noiseTex() }, col: { value: new THREE.Color(color) }, alpha: { value: opts.alpha || 0.5 }, sc: { value: opts.scale || 0.08 }, sp: { value: opts.speed || 0.02 } },
    vertexShader: 'varying vec2 vUv; varying vec3 wp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D noise; uniform vec3 col; uniform float uT, alpha, sc, sp; varying vec2 vUv; varying vec3 wp;
      void main(){ float n = texture2D(noise, wp.xz * sc + vec2(uT * sp, uT * sp * 0.3)).r; float n2 = texture2D(noise, wp.xz * sc * 2.1 - vec2(uT * sp * 1.7, 0.0)).r;
        float e = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
        float a = smoothstep(0.35, 0.8, n * 0.7 + n2 * 0.5) * alpha * e; gl_FragColor = vec4(col, a); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2;
  m.update = (t) => { mat.uniforms.uT.value = t; };
  return m;
}

// стандартный набор света арены: небо/земля, ключевой с тенью (им управляет main.js), контровые
export function lights(root, o) {
  const hemi = new THREE.HemisphereLight(o.sky, o.ground, o.hemi); root.add(hemi);
  const key = new THREE.DirectionalLight(o.key, o.keyI);
  key.position.set(4, 9, 7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3;
  const sc = key.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 6; sc.bottom = -3; sc.near = 1; sc.far = 30;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  root.add(key); root.add(key.target);
  for (const [c, i, x, y, z] of o.rims || []) { const r = new THREE.DirectionalLight(c, i); r.position.set(x, y, z); root.add(r); }
  return { hemi, key };
}

// освободить всё, что арена создала на видеокарте
export function disposeTree(root) {
  const tex = new Set(), mats = new Set();
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const m of [].concat(o.material)) mats.add(m);
    if (o.isLight && o.dispose) o.dispose();
    if (o.isInstancedMesh && o.dispose) o.dispose();
  });
  for (const m of mats) {
    for (const k in m) { const v = m[k]; if (v && v.isTexture) tex.add(v); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) tex.add(v); }
    m.dispose();
  }
  for (const t of tex) t.dispose();
}
