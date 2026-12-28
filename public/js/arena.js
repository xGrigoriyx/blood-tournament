// Арена «Кровавый двор»: каменный двор храма ночью, жаровни, монахи, луна, горы
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

// карта нормалей из яркости текстуры (рельеф камня)
function normalFromTex(tex, strength = 2.5, repeat) {
  const src = tex.image, w = src.width, h = src.height;
  const g = src.getContext('2d'), d = g.getImageData(0, 0, w, h).data;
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
export function glowTexture(color = '255,200,120') {
  return canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.25, `rgba(${color},0.55)`); gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
}

function stoneFloor(g, w, h) {
  g.fillStyle = '#3b3431'; g.fillRect(0, 0, w, h);
  const tile = w / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const off = (y % 2) * tile / 2;
    const l = rnd(38, 62) | 0;
    g.fillStyle = `rgb(${l + 6},${l},${l - 4})`;
    g.fillRect(x * tile + off + 3, y * tile + 3, tile - 6, tile - 6);
    if (off) g.fillRect(off - tile + 3 + x * 0, y * tile + 3, 0, 0);
    // зернистость
    for (let i = 0; i < 260; i++) {
      const k = rnd(-14, 14) | 0;
      g.fillStyle = `rgba(${k > 0 ? 255 : 0},${k > 0 ? 240 : 0},${k > 0 ? 220 : 0},${Math.abs(k) / 120})`;
      g.fillRect(x * tile + off + rnd(4, tile - 8), y * tile + rnd(4, tile - 8), rnd(2, 9), rnd(2, 9));
    }
    // трещины
    g.strokeStyle = 'rgba(15,10,8,0.7)'; g.lineWidth = 1.5;
    if (Math.random() < 0.6) {
      g.beginPath(); let px = x * tile + off + rnd(10, tile - 10), py = y * tile + rnd(10, tile - 10); g.moveTo(px, py);
      for (let i = 0; i < 6; i++) { px += rnd(-25, 25); py += rnd(-25, 25); g.lineTo(px, py); }
      g.stroke();
    }
  }
  // плиты со сдвигом заполняют крайний ряд
  for (let y = 1; y < 4; y += 2) { const l = 46; g.fillStyle = `rgb(${l + 6},${l},${l - 4})`; g.fillRect(3, y * tile + 3, tile / 2 - 6, tile - 6); }
  // старые пятна крови
  for (let i = 0; i < 7; i++) {
    const x = rnd(0, w), y = rnd(0, h), r = rnd(10, 45);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(70,4,4,0.75)'); gr.addColorStop(1, 'rgba(60,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}

function wallTex(g, w, h) {
  g.fillStyle = '#2a2422'; g.fillRect(0, 0, w, h);
  const bh = h / 8;
  for (let y = 0; y < 8; y++) {
    const bw = w / 4, off = (y % 2) * bw / 2;
    for (let x = -1; x < 5; x++) {
      const l = rnd(30, 50) | 0;
      g.fillStyle = `rgb(${l + 5},${l},${l - 3})`;
      g.fillRect(x * bw + off + 2, y * bh + 2, bw - 4, bh - 4);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0, 0.25)})`; g.fillRect(x * bw + off + rnd(0, bw), y * bh + rnd(0, bh), rnd(2, 8), rnd(2, 6)); }
    }
  }
  // потёки
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(10,0,0,0.35)'; g.fillRect(rnd(0, w), rnd(0, h * 0.4), rnd(3, 8), rnd(40, 160)); }
}

function emblem(g, w, h) {
  const cx = w / 2, cy = h / 2;
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,20,10,0.75)'; g.lineWidth = 10;
  g.beginPath(); g.arc(cx, cy, w * 0.46, 0, 7); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, w * 0.4, 0, 7); g.stroke();
  // руны по кругу
  g.fillStyle = 'rgba(160,25,12,0.8)'; g.font = `bold ${w * 0.045}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const runes = Array.from('ᚱᚢᚦᚨᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ');
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    g.save(); g.translate(cx + Math.cos(a) * w * 0.43, cy + Math.sin(a) * w * 0.43); g.rotate(a + Math.PI / 2); g.fillText(runes[i % runes.length], 0, 0); g.restore();
  }
  // череп в центре
  g.fillStyle = 'rgba(140,20,10,0.7)';
  g.beginPath(); g.ellipse(cx, cy - w * 0.05, w * 0.15, w * 0.14, 0, 0, 7); g.fill();
  g.fillRect(cx - w * 0.08, cy + w * 0.05, w * 0.16, w * 0.09);
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.ellipse(cx - w * 0.06, cy - w * 0.05, w * 0.045, w * 0.05, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx + w * 0.06, cy - w * 0.05, w * 0.045, w * 0.05, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(cx, cy + 0.0); g.lineTo(cx - w * 0.02, cy + w * 0.04); g.lineTo(cx + w * 0.02, cy + w * 0.04); g.fill();
  for (let i = -2; i <= 2; i++) g.fillRect(cx + i * w * 0.03 - 2, cy + w * 0.08, 4, w * 0.06);
  g.globalCompositeOperation = 'source-over';
  // мечи крест-накрест
  g.strokeStyle = 'rgba(150,20,10,0.7)'; g.lineWidth = 8;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx - s * w * 0.32, cy - w * 0.32); g.lineTo(cx + s * w * 0.32, cy + w * 0.32); g.stroke(); }
}

function mountains(g, w, h, color, rough, pagodas) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, h);
  let y = h * 0.5;
  const pts = [];
  for (let x = 0; x <= w; x += 8) {
    y += rnd(-rough, rough); y = Math.max(h * 0.12, Math.min(h * 0.85, y));
    if (Math.random() < 0.02) y -= rough * 4;
    pts.push([x, y]); g.lineTo(x, y);
  }
  g.lineTo(w, h); g.closePath(); g.fill();
  if (pagodas) {
    for (let i = 0; i < 3; i++) {
      const p = pts[Math.floor(rnd(0.15, 0.85) * pts.length)];
      const px = p[0], py = p[1] + 4;
      for (let k = 0; k < 4; k++) {
        const ww = 46 - k * 9, yy = py - k * 18;
        g.beginPath(); g.moveTo(px - ww, yy); g.lineTo(px + ww, yy); g.lineTo(px + ww * 0.6, yy - 9); g.lineTo(px - ww * 0.6, yy - 9); g.fill();
        g.fillRect(px - ww * 0.45, yy - 18, ww * 0.9, 10);
      }
      g.fillRect(px - 2, py - 92, 4, 18);
      // огонёк в окне
      g.fillStyle = 'rgba(255,140,60,0.9)'; g.fillRect(px - 3, py - 14, 6, 6); g.fillStyle = color;
    }
  }
}

function banner(g, w, h, color) {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 40; i++) g.fillRect(rnd(0, w), 0, 1, h);
  g.strokeStyle = '#d4a017'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  // символ — свой знак турнира
  g.fillStyle = '#d4a017';
  const cx = w / 2, cy = h * 0.4;
  g.beginPath(); g.arc(cx, cy, w * 0.28, 0, 7); g.lineWidth = 8; g.stroke();
  g.beginPath(); g.moveTo(cx, cy - w * 0.24); g.lineTo(cx + w * 0.08, cy); g.lineTo(cx, cy + w * 0.24); g.lineTo(cx - w * 0.08, cy); g.closePath(); g.fill();
  g.font = `bold ${w * 0.18}px serif`; g.textAlign = 'center';
  g.fillText('血', cx, h * 0.78);
  // рваный низ
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 6) g.lineTo(x, h - (x / (w / 6)) % 2 * 40); g.lineTo(w, h); g.fill();
  g.globalCompositeOperation = 'source-over';
}

export function buildArena(scene) {
  const A = { fires: [], monks: [], banners: [], embers: null, update: null };
  scene.background = new THREE.Color('#090306');
  scene.fog = new THREE.FogExp2('#1a0708', 0.022);

  // небо
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#05020a') }, mid: { value: new THREE.Color('#2a0612') }, bot: { value: new THREE.Color('#7a1a10') } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.6, h)) : mix(bot, mid, smoothstep(-0.05, 0.12, h)); gl_FragColor = vec4(c, 1.0); }',
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), skyMat));
  // звёзды
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 600; i++) { const a = rnd(0, Math.PI * 2), e = rnd(0.15, 1.3); sp.push(Math.cos(a) * Math.cos(e) * 170, Math.sin(e) * 170, Math.sin(a) * Math.cos(e) * 170); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffdede', size: 0.5, fog: false, transparent: true, opacity: 0.7 })));
  // луна
  const moonTex = canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, '#fff1e0'); gr.addColorStop(0.36, '#f5d6c0'); gr.addColorStop(0.42, 'rgba(255,120,90,0.45)'); gr.addColorStop(1, 'rgba(255,60,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(160,110,100,0.35)';
    for (const [x, y, r] of [[105, 110, 14], [150, 140, 20], [120, 160, 9], [140, 95, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, color: '#ffe0d0' }));
  moon.position.set(-22, 30, -120); moon.scale.set(42, 42, 1);
  scene.add(moon);

  // горы
  for (const [z, col, rough, scale, y, pag] of [[-150, '#1a0710', 10, 340, 18, false], [-95, '#120508', 7, 230, 8, true], [-60, '#0c0405', 5, 140, 2, false]]) {
    const tex = canvasTex(1024, 256, (g, w, h) => mountains(g, w, h, col, rough, pag));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: true, depthWrite: false }));
    m.position.set(0, y + scale / 8 - 6, z);
    scene.add(m);
  }

  // пол
  const floorTex = canvasTex(1024, 1024, stoneFloor, [6, 3]);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, normalMap: normalFromTex(floorTex, 6, [6, 3]), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.5, metalness: 0.15, color: '#bbaaa2' });
  // пол из двух частей: между ними ров с водой
  const floorZ1 = -3.67, floorZ2 = -6.03;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 9 - floorZ1), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = (9 + floorZ1) / 2; floor.receiveShadow = true; scene.add(floor);
  const floorB = new THREE.Mesh(new THREE.PlaneGeometry(60, floorZ2 + 21), floorMat);
  floorB.rotation.x = -Math.PI / 2; floorB.position.z = (floorZ2 - 21) / 2; floorB.receiveShadow = true; scene.add(floorB);
  const em = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, emblem), transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  em.rotation.x = -Math.PI / 2; em.position.set(0, 0.003, -0.4); em.receiveShadow = true;
  scene.add(em);

  // задняя стена храма
  const wallTx = canvasTex(512, 512, wallTex, [8, 2]);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTx, normalMap: normalFromTex(wallTx, 5, [8, 2]), roughness: 0.85, color: '#a09088' });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 9, 1.2), wallMat);
  wall.position.set(0, 4.5, -9); wall.receiveShadow = true; scene.add(wall);
  // карниз и крыша
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2b0d0d', roughness: 0.7 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(62, 0.5, 3), roofMat); roof.position.set(0, 9.2, -8.6); scene.add(roof);
  for (const s of [-1, 1]) { const r2 = new THREE.Mesh(new THREE.BoxGeometry(31, 0.3, 2.2), roofMat); r2.position.set(s * 15.5, 9.6, -8.6); r2.rotation.z = s * -0.04; scene.add(r2); }
  // ворота
  const gate = new THREE.Group();
  const doorMat = new THREE.MeshStandardMaterial({ color: '#3a1d10', roughness: 0.8 });
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(2.1, 5.4, 0.25), doorMat); d.position.set(s * 1.08, 2.7, 0); gate.add(d);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: '#888', metalness: 0.9, roughness: 0.3 }));
      stud.position.set(s * (0.45 + c * 0.6), 0.8 + r * 1.0, 0.14); gate.add(stud);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 8, 16), new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.9, roughness: 0.3 }));
    ring.position.set(s * 0.35, 2.6, 0.16); gate.add(ring);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.8, 0.6), roofMat); arch.position.set(0, 5.8, 0.1); gate.add(arch);
  gate.position.set(0, 0, -8.3); scene.add(gate);
  const gateLight = new THREE.PointLight('#ff3010', 6, 8, 2); gateLight.position.set(0, 3, -7.2); scene.add(gateLight);

  // колонны
  const colMat = new THREE.MeshStandardMaterial({ color: '#5a4e48', roughness: 0.85, map: canvasTex(256, 256, wallTex, [1, 3]) });
  const capMat = new THREE.MeshStandardMaterial({ color: '#3a2a26', roughness: 0.7 });
  const colX = [-14, -9.5, -5, 5, 9.5, 14];
  for (const x of colX) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 7.5, 16), colMat); c.position.set(x, 3.75, -6.2); c.castShadow = true; c.receiveShadow = true; scene.add(c);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 1.3), capMat); b.position.set(x, 0.25, -6.2); scene.add(b);
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), capMat); t.position.set(x, 7.6, -6.2); scene.add(t);
  }
  // знамёна между колоннами
  for (const [x, col] of [[-7.25, '#7a0d0d'], [7.25, '#7a0d0d'], [-11.75, '#3a0a3a'], [11.75, '#3a0a3a']]) {
    const geo = new THREE.PlaneGeometry(2.2, 5, 8, 12);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, (g, w, h) => banner(g, w, h, col)), side: THREE.DoubleSide, transparent: true, roughness: 0.9 }));
    m.position.set(x, 4.6, -6.6); scene.add(m);
    A.banners.push({ m, base: geo.attributes.position.array.slice(), ph: rnd(0, 6) });
  }

  // жаровни с огнём
  const fireTex = glowTexture('255,150,60');
  const bowlMat = new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.7, roughness: 0.4 });
  for (const [x, z] of [[-6.6, -3.8], [6.6, -3.8], [-11, -2.5], [11, -2.5]]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.3, 10), capMat); ped.position.set(x, 0.65, z); ped.castShadow = true; scene.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.4, 14), bowlMat); bowl.position.set(x, 1.5, z); scene.add(bowl);
    const coals = new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), new THREE.MeshBasicMaterial({ color: '#ff5a1a' })); coals.rotation.x = -Math.PI / 2; coals.position.set(x, 1.69, z); scene.add(coals);
    const light = new THREE.PointLight('#ff7a30', 9, 11, 1.8); light.position.set(x, 2.4, z); scene.add(light);
    const flames = [];
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: i % 3 ? '#ff8a30' : '#ffd060' }));
      s.userData = { ph: Math.random(), sp: rnd(0.8, 1.4), ox: rnd(-0.25, 0.25), oz: rnd(-0.25, 0.25) };
      scene.add(s); flames.push(s);
    }
    A.fires.push({ x, z, light, flames, base: 9 });
  }

  // монахи-зрители в капюшонах
  const robe = new THREE.MeshStandardMaterial({ color: '#2a0808', roughness: 0.95 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff3020' });
  for (let i = 0; i < 12; i++) {
    const x = (i < 6 ? -1 : 1) * (2.8 + (i % 6) * 2.05) + rnd(-0.3, 0.3);
    if (colX.some(c => Math.abs(c - x) < 0.8)) continue;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 10), robe); body.position.y = 1.05; body.castShadow = true; g.add(body);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), robe); hood.position.y = 2.1; hood.scale.set(1, 1.2, 1); g.add(hood);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), new THREE.MeshBasicMaterial({ color: '#000' })); face.position.set(0, 2.08, 0.25); g.add(face);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), eyeMat); e.position.set(s * 0.07, 2.12, 0.27); g.add(e); }
    g.position.set(x, 0, -7.4 + rnd(-0.3, 0.3));
    g.userData = { ph: rnd(0, 6) };
    scene.add(g); A.monks.push(g);
  }
  // каменные стенки по краям сцены (о них бьётся мяч)
  for (const s of [-1, 1]) {
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 7), wallMat); w2.position.set(s * 6.9, 0.8, -2.5); w2.castShadow = true; w2.receiveShadow = true; scene.add(w2);
    for (let i = 0; i < 6; i++) {
      const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6), new THREE.MeshStandardMaterial({ color: '#9a9a9a', metalness: 0.9, roughness: 0.3 }));
      sp2.position.set(s * 6.9, 1.85, -5.5 + i * 1.1); scene.add(sp2);
    }
    // черепа на стенке
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#d8d0b8', roughness: 0.7 }));
    skull.position.set(s * 6.9, 1.75, -0.2); scene.add(skull);
  }

  // свет
  scene.add(new THREE.HemisphereLight('#7a5a7a', '#1a0a08', 0.75));
  const key = new THREE.DirectionalLight('#ffd8b0', 2.4);
  key.position.set(4, 9, 7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3;
  const sc = key.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 6; sc.bottom = -3; sc.near = 1; sc.far = 30;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight('#6a7cff', 2.2); rim.position.set(-4, 5, -8); scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#ff4a3a', 1.2); rim2.position.set(5, 3, -6); scene.add(rim2);
  A.key = key;

  // искры-угольки в воздухе
  const N = 260, eg = new THREE.BufferGeometry(), ep = new Float32Array(N * 3), ev = [];
  for (let i = 0; i < N; i++) { ep[i * 3] = rnd(-14, 14); ep[i * 3 + 1] = rnd(0, 9); ep[i * 3 + 2] = rnd(-8, 3); ev.push(rnd(0.2, 0.7)); }
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ map: glowTexture('255,120,50'), size: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: '#ffa060' }));
  scene.add(embers);

  // стелющийся туман у пола
  const mistTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 18; i++) { const x = 64 + rnd(-30, 30), y = 64 + rnd(-14, 14), r = rnd(18, 44); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c); return t; })();
  A.mist = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: '#806070', transparent: true, opacity: 0.16, depthWrite: false }));
    s.scale.set(rnd(4, 7), rnd(1.2, 2), 1); s.position.set(rnd(-12, 12), rnd(0.2, 0.6), rnd(-6, 1.5));
    s.userData.v = rnd(0.1, 0.3) * (Math.random() < 0.5 ? 1 : -1); scene.add(s); A.mist.push(s);
  }
  // лучи лунного света
  const shaftMat = new THREE.MeshBasicMaterial({ color: '#7a6aff', transparent: true, opacity: 0.02, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, r] of [[-3.5, -4, 0.25], [2.5, -5, -0.2], [7, -3.5, 0.15]]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, 12, 20, 1, true), shaftMat); cone.position.set(x, 6, z); cone.rotation.z = r; scene.add(cone);
  }
  // ---- ров с текущей водой: настоящие отражения и волны ----
  const NS = 256, noiseC = document.createElement('canvas'); noiseC.width = noiseC.height = NS;
  { const g = noiseC.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, NS, NS);
    for (let i = 0; i < 520; i++) {   // бесшовный шум: каждое пятно рисуем с переносом через края
      const x = rnd(0, NS), y = rnd(0, NS), r = rnd(4, 26), l = rnd(50, 210) | 0;
      for (const ox of [-NS, 0, NS]) for (const oy of [-NS, 0, NS]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, `rgba(${l},${l},${l},0.45)`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    } }
  const waterNormals = normalFromTex(new THREE.CanvasTexture(noiseC), 5);
  waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
  const MOAT_Z = -4.85, MOAT_W = 2.3;
  const water = new Water(new THREE.PlaneGeometry(40, MOAT_W, 1, 1), {
    textureWidth: 512, textureHeight: 512, waterNormals,
    sunDirection: new THREE.Vector3(-0.3, 0.8, 0.5).normalize(), sunColor: 0xffa070,
    waterColor: 0x0b4656, distortionScale: 4.0, fog: true, alpha: 0.96,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, -0.12, MOAT_Z);
  water.material.uniforms.size.value = 1.6;
  scene.add(water);
  // отражение в воде — самая дорогая часть (сцена рисуется второй раз); на слабых ПК обновляем реже
  A.waterEvery = 1; let wF = 0;
  const wOrig = water.onBeforeRender.bind(water);
  water.onBeforeRender = (...a) => { if (++wF % A.waterEvery === 0) wOrig(...a); };
  A.water = water;
  // берега рва и стенки канала
  const curbMat = new THREE.MeshStandardMaterial({ color: '#3a302c', roughness: 0.8 });
  for (const z of [MOAT_Z + MOAT_W / 2 + 0.08, MOAT_Z - MOAT_W / 2 - 0.08]) { const c = new THREE.Mesh(new THREE.BoxGeometry(40, 0.14, 0.2), curbMat); c.position.set(0, 0.03, z); c.receiveShadow = true; c.castShadow = true; scene.add(c); }
  for (const z of [MOAT_Z + MOAT_W / 2, MOAT_Z - MOAT_W / 2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.6), new THREE.MeshStandardMaterial({ color: '#1a1412', roughness: 0.9 })); w.position.set(0, -0.3, z); w.rotation.y = z > MOAT_Z ? Math.PI : 0; scene.add(w); }
  // блики на воде: светлячки отражений, плывущие по течению
  const glintG = new THREE.BufferGeometry(), GN = 140, gp = new Float32Array(GN * 3);
  for (let i = 0; i < GN; i++) { gp[i * 3] = rnd(-16, 16); gp[i * 3 + 1] = -0.09; gp[i * 3 + 2] = MOAT_Z + rnd(-1.05, 1.05); }
  glintG.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  const glints = new THREE.Points(glintG, new THREE.PointsMaterial({ map: glowTexture('255,220,180'), size: 0.07, color: '#ffd0a0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 }));
  scene.add(glints);
  // ---- водопады: шейдер с бегущими струями и пеной ----
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, noise: { value: new THREE.CanvasTexture(noiseC) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(uv.y * 3.14) * 0.25 * (1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: `uniform float time; uniform sampler2D noise; varying vec2 vUv;
      void main(){
        vec2 uv = vUv;
        float n1 = texture2D(noise, vec2(uv.x * 1.5, uv.y * 0.6 + time * 1.1)).r;
        float n2 = texture2D(noise, vec2(uv.x * 3.0 + 0.3, uv.y * 1.2 + time * 1.9)).r;
        float streak = smoothstep(0.45, 0.75, n1 * 0.6 + n2 * 0.6);
        float edge = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);
        float foam = smoothstep(0.25, 0.0, uv.y) * (0.6 + n2 * 0.8);
        float a = (0.12 + streak * 0.9 + foam * 0.8) * edge * smoothstep(1.0, 0.94, uv.y);
        vec3 col = mix(vec3(0.25, 0.5, 0.65), vec3(0.85, 0.95, 1.0), streak * 0.7 + foam);
        a = min(a, 0.85);
        gl_FragColor = vec4(col * a * 0.75, a);
      }`,
  });
  A.fallMat = fallMat;
  A.falls = [];
  const sprayTex = glowTexture('220,240,255');
  for (const x of [-3.2, 3.2]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.3, 1, 24), fallMat);
    f.position.set(x, 2.55, -5.3); f.rotation.x = -0.12; scene.add(f);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.6), curbMat); spout.position.set(x, 5.2, -5.7); scene.add(spout);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), new THREE.MeshStandardMaterial({ color: '#c8bfa8', roughness: 0.7 })); skull.position.set(x, 5.6, -5.65); scene.add(skull);
    // брызги и пена внизу
    const spray = [];
    for (let i = 0; i < 22; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 2 ? sprayTex : mistTex, color: '#cfe6ff', transparent: true, depthWrite: false, opacity: 0 }));
      sp.userData = { ph: Math.random(), vx: rnd(-0.6, 0.6), vz: rnd(0.1, 0.6), up: rnd(0.4, 1.3), big: i % 2 === 0 };
      scene.add(sp); spray.push(sp);
    }
    const foam = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.75, 24), new THREE.MeshBasicMaterial({ color: '#9ab8c8', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2; foam.position.set(x, -0.08, -5.25); scene.add(foam);
    A.falls.push({ x, f, spray, foam });
  }
  // ---- огненные столбы из решёток (шейдерное пламя) ----
  A.jets = [];
  const flameVS = `
    uniform float uH, uW; varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vec3 toCam = cameraPosition - c; toCam.y = 0.0; toCam = normalize(toCam);
      vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
      vec3 wp = c + right * (uv.x - 0.5) * uW + vec3(0.0, uv.y * uH, 0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    }`;
  const flameFS = `
    uniform float uT, uK, uSeed, uB; varying vec2 vUv;
    float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float a = 0.5, r = 0.0; for (int i = 0; i < 5; i++) { r += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return r; }
    void main() {
      float h = vUv.y, x = (vUv.x - 0.5) * 2.0;
      float t = uT + uSeed;
      // турбулентность: языки поднимаются и извиваются
      float n1 = fbm(vec2(x * 1.6, h * 2.6 - t * 3.2));
      float n2 = fbm(vec2(x * 3.5 + 4.0, h * 5.0 - t * 5.5));
      float xd = x + (n1 - 0.5) * 1.4 * h + sin(h * 5.0 - t * 6.0 + n2 * 3.0) * 0.1 * h;
      float w = mix(0.75, 0.18, pow(h, 0.7));
      float body = 1.0 - smoothstep(0.25, 1.0, abs(xd) / w);
      float top = uK * (0.78 + 0.22 * n1);
      float fade = 1.0 - smoothstep(top * 0.45, top, h + (n2 - 0.5) * 0.35);
      float base = smoothstep(0.0, 0.05, h);
      float I = body * fade * base * smoothstep(0.28, 0.72, n2 * 0.8 + n1 * 0.5 + (1.0 - h) * 0.35);
      // температура: у основания и в ядре горячее
      float heat = clamp(I * (1.05 - h * 0.8) * (1.0 - abs(xd) / w * 0.7), 0.0, 1.0);
      vec3 col = mix(vec3(0.35, 0.03, 0.0), vec3(1.0, 0.28, 0.02), smoothstep(0.05, 0.35, heat));
      col = mix(col, vec3(1.0, 0.62, 0.12), smoothstep(0.35, 0.65, heat));
      col = mix(col, vec3(1.0, 0.88, 0.55), smoothstep(0.8, 1.0, heat));
      // голубоватое основание у решётки
      col = mix(col, vec3(0.35, 0.5, 1.0), (1.0 - smoothstep(0.0, 0.07, h)) * body * 0.6);
      float a = smoothstep(0.02, 0.25, I);
      gl_FragColor = vec4(col * a * (0.35 + heat * 0.75) * uB, 1.0);
    }`;
  const emberTex = glowTexture('255,170,80');
  const smokeTex = mistTex;
  for (const [x, z] of [[-8.5, -4.3], [-1.6, -6.0], [1.6, -6.0], [8.5, -4.3]]) {
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16), new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0.8, roughness: 0.4 })); grate.position.set(x, 0.03, z); scene.add(grate);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial({ color: '#ff5010', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.065, z); scene.add(glow);
    const light = new THREE.PointLight('#ff6a20', 0, 12, 1.6); light.position.set(x, 1.3, z); scene.add(light);
    const flames = [];
    for (let f = 0; f < 2; f++) {   // два слоя: широкий внешний и узкое яркое ядро
      const mat = new THREE.ShaderMaterial({ vertexShader: flameVS, fragmentShader: flameFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uK: { value: 0 }, uSeed: { value: Math.random() * 50 }, uB: { value: f ? 0.5 : 0.75 }, uH: { value: f ? 3.0 : 3.8 }, uW: { value: f ? 0.8 : 1.5 } } });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.position.set(x, 0.05, z); m.frustumCulled = false; m.visible = false; scene.add(m); flames.push(m);
    }
    const embers = [];
    for (let i = 0; i < 18; i++) { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: emberTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: '#ffb050', opacity: 0 })); e.userData = { life: 0 }; e.scale.setScalar(0.06); scene.add(e); embers.push(e); }
    const smoke = [];
    for (let i = 0; i < 6; i++) { const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, depthWrite: false, transparent: true, color: '#1a1414', opacity: 0 })); sm.userData = { life: 0 }; scene.add(sm); smoke.push(sm); }
    A.jets.push({ x, z, light, glow, flames, embers, smoke, next: rnd(1, 6), on: 0, heat: 0 });
  }
  // ---- облака и молнии в небе ----
  A.clouds = [];
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: '#3a1a28', transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
    c.scale.set(rnd(40, 70), rnd(10, 18), 1); c.position.set(rnd(-90, 90), rnd(22, 40), -110); c.userData.v = rnd(1, 3); scene.add(c); A.clouds.push(c);
  }
  const hemi = scene.children.find(o => o.isHemisphereLight);
  A.sky = { next: rnd(4, 9), flash: 0, line: null };
  A.update = (t, dt) => {
    // вода течёт
    water.material.uniforms.time.value = t * 0.55;
    fallMat.uniforms.time.value = t;
    for (let i = 0; i < GN; i++) {   // блики плывут по течению и мерцают
      gp[i * 3] += dt * 0.5; if (gp[i * 3] > 16) gp[i * 3] = -16;
    }
    glintG.attributes.position.needsUpdate = true;
    glints.material.opacity = 0.45 + Math.sin(t * 7) * 0.15;
    for (const fl of A.falls) {
      fl.foam.rotation.z = t * 0.6; fl.foam.scale.setScalar(1 + Math.sin(t * 5 + fl.x) * 0.08);
      for (const sp of fl.spray) {
        const u = sp.userData, q = (t * (u.big ? 0.6 : 1.4) + u.ph) % 1;
        sp.position.set(fl.x + u.vx * q, -0.05 + u.up * Math.sin(q * Math.PI) * (u.big ? 0.6 : 1), -5.25 + u.vz * q);
        const sz = u.big ? 0.6 + q * 1.4 : 0.08 + q * 0.12; sp.scale.set(sz, sz, 1);
        sp.material.opacity = (1 - q) * (u.big ? 0.18 : 0.6);
      }
    }
    // огненные столбы
    for (const j of A.jets) {
      j.next -= dt;
      if (j.next <= 0 && j.on <= 0) { j.on = 1.4; j.next = rnd(4, 9); A.onJet && A.onJet(j); }
      const active = j.on > 0;
      if (active) j.on -= dt;
      const el = 1.4 - j.on;
      // быстрый вспых, держится, плавно опадает
      const k = active ? Math.min(1, el * 5) * Math.min(1, j.on * 2.2) : 0;
      const burst = active ? Math.max(0, 1 - el * 3) * 0.25 : 0;
      j.heat += ((active ? 1 : 0) - j.heat) * Math.min(1, dt * (active ? 6 : 0.8));   // решётка остывает медленно
      const flick = 0.82 + Math.sin(t * 31 + j.x) * 0.08 + Math.random() * 0.14;
      j.light.intensity = k * 30 * flick + j.heat * 2;
      j.light.position.y = 0.8 + k * 1.0;
      j.glow.material.opacity = j.heat * 0.7;
      for (const m of j.flames) { m.visible = k > 0.01; m.material.uniforms.uT.value = t; m.material.uniforms.uK.value = Math.min(1.15, k + burst); }
      for (const e of j.embers) {
        const u = e.userData;
        if (u.life <= 0 && k > 0.3 && Math.random() < dt * 14) { u.life = rnd(0.8, 1.6); u.max = u.life; u.vx = rnd(-0.6, 0.6); u.vy = rnd(2.5, 5); u.vz = rnd(-0.3, 0.3); e.position.set(j.x + rnd(-0.2, 0.2), rnd(0.5, 1.5), j.z); }
        if (u.life > 0) {
          u.life -= dt; u.vy -= dt * 1.2; u.vx += (Math.random() - 0.5) * dt * 4;
          e.position.x += u.vx * dt; e.position.y += u.vy * dt; e.position.z += u.vz * dt;
          const q = u.life / u.max; e.material.opacity = q * (0.6 + Math.random() * 0.4); e.scale.setScalar(0.03 + q * 0.05);
        } else e.material.opacity = 0;
      }
      for (const sm of j.smoke) {
        const u = sm.userData;
        if (u.life <= 0 && j.heat > 0.3 && Math.random() < dt * 3) { u.life = rnd(2, 3.2); u.max = u.life; sm.position.set(j.x + rnd(-0.2, 0.2), 2.6 + rnd(0, 0.6), j.z - 0.1); u.vx = rnd(-0.2, 0.3); }
        if (u.life > 0) {
          u.life -= dt; const q = 1 - u.life / u.max;
          sm.position.y += dt * 1.1; sm.position.x += u.vx * dt;
          const sz = 1 + q * 2.5; sm.scale.set(sz, sz, 1); sm.material.opacity = Math.sin(q * Math.PI) * 0.35;
        } else sm.material.opacity = 0;
      }
    }
    // облака и молнии
    for (const c of A.clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 110) c.position.x = -110; }
    const S2 = A.sky;
    S2.next -= dt;
    if (S2.next <= 0) {
      S2.next = rnd(5, 12); S2.flash = 1;
      if (S2.line) { scene.remove(S2.line); S2.line.geometry.dispose(); S2.line.material.dispose(); }   // не копим геометрии молний
      const pts = []; let x = rnd(-60, 60), y = 60;
      while (y > 8) { pts.push(new THREE.Vector3(x, y, -100)); x += rnd(-6, 6); y -= rnd(3, 7); }
      S2.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#e0d8ff', transparent: true, fog: false }));
      scene.add(S2.line); A.onThunder && A.onThunder();
    }
    if (S2.flash > 0) {
      S2.flash -= dt * 2.5;
      const f = Math.max(0, S2.flash) * (Math.random() < 0.7 ? 1 : 0.3);
      if (hemi) hemi.intensity = (hemi.userData.base ?? 0.75) + f * 2.5;
      if (S2.line) S2.line.material.opacity = f;
    } else if (hemi) hemi.intensity = hemi.userData.base ?? 0.75;
    for (const s of A.mist) { s.position.x += s.userData.v * dt; if (s.position.x > 13) s.position.x = -13; if (s.position.x < -13) s.position.x = 13; }
    for (const f of A.fires) {
      f.light.intensity = f.base * (0.8 + Math.sin(t * 13 + f.x) * 0.1 + Math.sin(t * 29 + f.z) * 0.1 + Math.random() * 0.1);
      for (const s of f.flames) {
        const u = s.userData; const k = (t * u.sp + u.ph) % 1;
        s.position.set(f.x + u.ox * (1 - k), 1.75 + k * 1.3, f.z + u.oz * (1 - k));
        const sz = (1 - k) * 0.9 + 0.2; s.scale.set(sz, sz * 1.3, 1);
        s.material.opacity = (1 - k) * 0.9;
      }
    }
    for (const m of A.monks) m.rotation.z = Math.sin(t * 0.8 + m.userData.ph) * 0.03;
    for (const b of A.banners) {
      const pa = b.m.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const y = b.base[i * 3 + 1], x = b.base[i * 3];
        pa.array[i * 3 + 2] = Math.sin(t * 1.7 + b.ph + x * 1.5 + y * 0.6) * 0.08 * (2.5 - y) / 5;
      }
      pa.needsUpdate = true;
    }
    const pa = embers.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      pa.array[i * 3 + 1] += ev[i] * dt;
      pa.array[i * 3] += Math.sin(t + i) * 0.2 * dt;
      if (pa.array[i * 3 + 1] > 9) { pa.array[i * 3 + 1] = 0; pa.array[i * 3] = rnd(-14, 14); }
    }
    pa.needsUpdate = true;
  };
  return A;
}
