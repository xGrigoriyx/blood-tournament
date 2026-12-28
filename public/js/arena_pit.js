// Арена «Яма»: каменный мост над пропастью, внизу колья с телами, ночь, луна, туман
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rng, canvasTex, normalFromTex, glowTex, mistTex, noiseTex, skyDome, stars, silhouettePlane, flames, driftPoints, fogLayer, lights } from './arena_util.js';

function bridgeStone(g, w, h) {
  g.fillStyle = '#2e2e33'; g.fillRect(0, 0, w, h);
  const rows = 4, cols = 6, th = h / rows, tw = w / cols;
  for (let y = 0; y < rows; y++) for (let x = -1; x < cols + 1; x++) {
    const off = (y % 2) * tw / 2, l = rnd(48, 72) | 0;
    g.fillStyle = `rgb(${l},${l + 2},${l + 8})`;
    g.fillRect(x * tw + off + 3, y * th + 3, tw - 6, th - 6);
    for (let i = 0; i < 90; i++) { const k = rnd(-1, 1); g.fillStyle = k > 0 ? `rgba(220,225,240,${k * 0.12})` : `rgba(0,0,0,${-k * 0.25})`; g.fillRect(x * tw + off + rnd(4, tw - 8), y * th + rnd(4, th - 8), rnd(2, 8), rnd(2, 6)); }
    if (Math.random() < 0.5) { g.strokeStyle = 'rgba(8,8,12,0.75)'; g.lineWidth = 1.5; g.beginPath(); let px = x * tw + off + rnd(8, tw - 8), py = y * th + rnd(8, th - 8); g.moveTo(px, py); for (let i = 0; i < 5; i++) { px += rnd(-20, 20); py += rnd(-14, 14); g.lineTo(px, py); } g.stroke(); }
  }
  // мох в стыках и тёмные пятна крови
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,60,40,${rnd(0.1, 0.3)})`; g.fillRect(rnd(0, w), Math.round(rnd(0, rows)) * th - 3, rnd(10, 50), 5); }
  for (let i = 0; i < 6; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(12, 40); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,0,0,0.7)'); gr.addColorStop(1, 'rgba(60,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
}

function rockTex(g, w, h) {
  g.fillStyle = '#1c1d22'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const l = rnd(18, 55) | 0; g.fillStyle = `rgba(${l},${l},${l + 6},${rnd(0.3, 0.8)})`;
    g.beginPath(); const x = rnd(0, w), y = rnd(0, h), r = rnd(3, 22); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) g.lineTo(x + rnd(-r, r), y + rnd(-r, r)); g.fill();
  }
  // вертикальные трещины-расщелины
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
  for (let i = 0; i < 20; i++) { g.beginPath(); let x = rnd(0, w), y = 0; g.moveTo(x, y); while (y < h) { x += rnd(-10, 10); y += rnd(10, 30); g.lineTo(x, y); } g.stroke(); }
}

function spires(g, w, h, color, n, lit) {
  g.clearRect(0, 0, w, h); g.fillStyle = color;
  g.beginPath(); g.moveTo(0, h);
  let y = h * 0.7;
  for (let x = 0; x <= w; x += 6) { y += rnd(-6, 6); y = Math.max(h * 0.55, Math.min(h * 0.85, y)); g.lineTo(x, y); }
  g.lineTo(w, h); g.fill();
  // острые скалы-шпили
  for (let i = 0; i < n; i++) {
    const x = rnd(0, w), bw = rnd(20, 60), top = rnd(h * 0.08, h * 0.5);
    g.beginPath(); g.moveTo(x - bw, h * 0.8); g.lineTo(x - bw * 0.3, top + 20); g.lineTo(x + rnd(-6, 6), top); g.lineTo(x + bw * 0.35, top + 30); g.lineTo(x + bw, h * 0.8); g.fill();
  }
  if (lit) { // далёкая башня с огоньками
    const x = w * 0.68; g.fillRect(x - 14, h * 0.18, 28, h * 0.6); g.beginPath(); g.moveTo(x - 24, h * 0.2); g.lineTo(x, h * 0.04); g.lineTo(x + 24, h * 0.2); g.fill();
    g.fillStyle = 'rgba(255,150,70,0.9)'; for (let k = 0; k < 4; k++) g.fillRect(x - 3, h * 0.26 + k * 22, 6, 8);
  }
}

export function buildPit(root) {
  const A = { update: null, waterEvery: 1 };
  const R = rng(7);
  root.background = new THREE.Color('#04060b');
  root.fog = new THREE.FogExp2('#121826', 0.017);

  root.add(skyDome('#020309', '#0d1426', '#2a3550'));
  root.add(stars(500, '#dfe8ff', 0.5));
  // луна огромная, холодная
  const moonTex = canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, '#f4f7ff'); gr.addColorStop(0.36, '#dfe6f5'); gr.addColorStop(0.42, 'rgba(150,180,255,0.35)'); gr.addColorStop(1, 'rgba(100,140,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(120,130,160,0.35)';
    for (const [x, y, r] of [[100, 112, 16], [148, 138, 22], [118, 160, 10], [142, 92, 9], [88, 140, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false }));
  moon.position.set(16, 17, -130); moon.scale.set(50, 50, 1); root.add(moon);
  // облака: одна полоса с бегущей текстурой
  const cloudTex = canvasTex(1024, 256, (g, w, h) => {
    for (let i = 0; i < 90; i++) { const x = rnd(0, w), y = rnd(h * 0.2, h * 0.8), r = rnd(20, 80); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }, [1, 1], false);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(320, 60), new THREE.MeshBasicMaterial({ map: cloudTex, color: '#2c3654', transparent: true, depthWrite: false, fog: false }));
  clouds.position.set(0, 22, -120); root.add(clouds);

  // дальние скалы
  for (const [z, col, n, sc, y, lit] of [[-150, '#3e4e80', 14, 360, -12, false], [-100, '#2e3c68', 10, 240, -18, true], [-62, '#222e54', 9, 150, -21, false]]) {
    const m = silhouettePlane(sc, sc / 4, (g, w, h) => spires(g, w, h, col, n, lit), { fog: false });
    m.position.set(0, y + sc / 8, z); root.add(m);
  }

  // мост: настил
  const deckTex = canvasTex(1024, 512, bridgeStone, [10, 2]);
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, normalMap: normalFromTex(deckTex, 5, [10, 2]), roughness: 0.62, metalness: 0.05, color: '#b8aea6' });
  const DZ0 = -2.4, DZ1 = 2.6;   // мост по глубине (бойцы стоят на z = 0)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(70, 0.8, DZ1 - DZ0), deckMat);
  deck.position.set(0, -0.4, (DZ0 + DZ1) / 2); deck.receiveShadow = true; root.add(deck);
  // опоры, бордюры, обелиски — одна геометрия, один материал
  const rockT = canvasTex(512, 512, rockTex, [2, 4]);
  const stoneMat = new THREE.MeshStandardMaterial({ map: rockT, normalMap: normalFromTex(rockT, 4, [2, 4]), roughness: 0.9, color: '#b0b8cc' });
  const parts = [];
  const add = (geo, x, y, z, ry = 0, rz = 0) => { geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z); parts.push(geo); };
  for (let x = -32; x <= 32; x += 8) {   // опоры моста уходят в бездну
    add(new THREE.BoxGeometry(2.2, 9, DZ1 - DZ0 - 0.6), x, -5.3, (DZ0 + DZ1) / 2);
  }
  // арки между опорами (дуги из блоков)
  for (let x = -32; x < 32; x += 8) for (let k = 1; k < 8; k++) {
    const a = k / 8 * Math.PI, yy = -0.8 - Math.sin(a) * 0 - (1 - Math.sin(a)) * 2.2;
    add(new THREE.BoxGeometry(1.1, 0.6, DZ1 - DZ0 - 0.4), x + k, yy - 0.3, (DZ0 + DZ1) / 2, 0, Math.cos(a) * 0.6);
  }
  // бордюр по краям моста с зубцами
  for (const z of [DZ0 + 0.18, DZ1 - 0.18]) {
    add(new THREE.BoxGeometry(70, 0.22, 0.36), 0, 0.11, z);
  }
  // обелиски с факелами на заднем краю и на краях сцены
  const obel = [-17.8, -13, -8.2, -3.4, 3.4, 8.2, 13, 17.8].map(x => [x, DZ0 + 0.45]);
  for (const [x, z] of obel) {
    add(new THREE.BoxGeometry(0.9, 0.5, 0.9), x, 0.25, z);
    add(new THREE.CylinderGeometry(0.2, 0.32, 1.3, 6), x, 1.1, z);
    add(new THREE.CylinderGeometry(0.4, 0.15, 0.36, 8), x, 1.93, z);
  }
  // каменные стражи — статуи на краю сцены (о них «бьётся» мяч)
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(1.4, 1.0, 1.4), s * 7.6, 0.5, 0.2);
    add(new THREE.CylinderGeometry(0.35, 0.55, 1.9, 7), s * 7.6, 1.95, 0.2);
    add(new THREE.SphereGeometry(0.34, 8, 6), s * 7.6, 3.15, 0.2);
    add(new THREE.ConeGeometry(0.2, 0.9, 5), s * 7.6 + s * 0.35, 3.6, 0.2, 0, -s * 0.5);
    add(new THREE.ConeGeometry(0.2, 0.9, 5), s * 7.6 - s * 0.35, 3.6, 0.2, 0, s * 0.5);
  }
  // стена пропасти позади (обрыв, уходящий вниз) и выступы
  // дальний край пропасти: скалы-зубья
  for (let i = 0; i < 34; i++) {
    const x = -60 + i * 3.6 + R(-1, 1), h = R(3, 8);
    add(new THREE.DodecahedronGeometry(R(1.8, 3.4), 0).scale(1, h / 3, 1), x, -10, -46 + R(-3, 3), R(0, 3));
  }
  // валуны на дне
  for (let i = 0; i < 30; i++) add(new THREE.DodecahedronGeometry(R(0.6, 1.8), 0).scale(1, R(0.5, 1), 1), R(-40, 40), -9, R(-42, -6), R(0, 3));
  const stoneGeo = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p));
  parts.forEach(p => p.dispose());
  const stones = new THREE.Mesh(stoneGeo, stoneMat); stones.receiveShadow = true; stones.castShadow = false; root.add(stones);
  // отвесная стена пропасти
  const cliffT = canvasTex(512, 512, rockTex, [10, 1]);
  const cliff = new THREE.Mesh(new THREE.PlaneGeometry(160, 12), new THREE.MeshStandardMaterial({ map: cliffT, normalMap: normalFromTex(cliffT, 4, [10, 1]), roughness: 0.95, color: '#9aa0b8' }));
  cliff.position.set(0, -10, -50); root.add(cliff);

  // дно: земля и колья
  const BOT = -9;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), new THREE.MeshStandardMaterial({ color: '#1a1414', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, BOT, -20); root.add(ground);
  const NSP = 1500;
  const spikeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.85, roughness: 0.35 });
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 2.6, 5).translate(0, 1.3, 0), spikeMat, NSP);
  const M = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), C = new THREE.Color();
  const spikeTops = [];
  for (let i = 0; i < NSP; i++) {
    const z = R(-44, 8), x = R(-30, 30) * (1 + Math.max(0, -z) / 30), h = R(0.6, 1.4) * (1 + Math.max(0, -z) / 40);
    E.set(R(-0.18, 0.18), 0, R(-0.18, 0.18)); Q4.setFromEuler(E);
    M.compose(P3.set(x, BOT, z), Q4, S3.set(1, h, 1)); spikes.setMatrixAt(i, M);
    const bloody = R() < 0.35;
    spikes.setColorAt(i, bloody ? C.setRGB(0.55, 0.12, 0.1) : C.setRGB(0.55, 0.56, 0.6));
    if (z > -34 && z < -6 && Math.abs(x) < 18) spikeTops.push([x, BOT + 2.6 * h, z]);
  }
  root.add(spikes);
  // насаженные тела: кости и черепа (по одному вызову на кости и на черепа)
  const boneMat = new THREE.MeshStandardMaterial({ color: '#9a7a68', roughness: 0.7 });
  const NB = 26;
  const torsos = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.22, 0.7, 3, 6), boneMat, NB * 3);
  const skulls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), boneMat, NB + 20);
  let bi = 0, si = 0;
  for (let i = 0; i < NB && i < spikeTops.length; i++) {
    const [x, y, z] = spikeTops[(i * 7) % spikeTops.length];
    E.set(R(-0.6, 0.6), R(0, 6), R(-1.2, 1.2)); Q4.setFromEuler(E);
    M.compose(P3.set(x, y - 0.6, z), Q4, S3.set(1, 1, 0.7)); torsos.setMatrixAt(bi++, M);
    for (const s of [-1, 1]) { E.set(R(-1, 1), 0, s * R(0.6, 1.6)); Q4.setFromEuler(E); M.compose(P3.set(x + s * 0.3, y - 0.9, z), Q4, S3.set(0.35, 0.9, 0.35)); torsos.setMatrixAt(bi++, M); }
    M.compose(P3.set(x + R(-0.1, 0.1), y - 0.05, z), Q4.identity(), S3.set(1, 1.1, 1)); skulls.setMatrixAt(si++, M);
  }
  for (let i = 0; i < 20; i++) { M.compose(P3.set(R(-24, 24), BOT + 0.12, R(-30, -4)), Q4.identity(), S3.setScalar(R(0.8, 1.2))); skulls.setMatrixAt(si++, M); }
  torsos.count = bi; skulls.count = si;
  root.add(torsos); root.add(skulls);

  // факелы на обелисках: пламя — один InstancedMesh
  const fl = flames(obel.map(([x, z]) => [x, 2.08, z, 1]), { h: 1.3, w: 0.7 });
  root.add(fl);
  // жаровни у статуй-стражей тоже горят
  const tLights = [];
  for (const [x, z] of [[-3.4, DZ0 + 0.45], [3.4, DZ0 + 0.45]]) {
    const l = new THREE.PointLight('#ff8a40', 9, 10, 1.7); l.position.set(x, 2.7, z + 0.6); root.add(l); tLights.push(l);
  }
  // красное свечение из бездны (кровь и огонь внизу)
  const pitLight = new THREE.PointLight('#ff2a10', 60, 45, 1.3); pitLight.position.set(0, BOT + 3, -18); root.add(pitLight);
  // светящиеся угольки-точки в чашах факелов
  const glowSpr = driftPoints(obel.length * 3, { box: [0, 0, 0, 0, 0, 0], map: glowTex('255,150,60'), color: '#ff9a50', size: 0.9, additive: true, wobble: 0.04, twinkle: 1 });
  { const pa = glowSpr.geometry.attributes.position; obel.forEach(([x, z], i) => { for (let k = 0; k < 3; k++) pa.setXYZ(i * 3 + k, x + rnd(-0.1, 0.1), 2.13, z + rnd(-0.1, 0.1)); }); }
  root.add(glowSpr);

  // туман в пропасти: слои шума и поднимающиеся клубы
  const nz = noiseTex(256, 380);
  const fog1 = fogLayer(140, 60, '#3a4660', { noise: nz, alpha: 0.4, scale: 0.04, speed: 0.015 }); fog1.position.set(0, -3.5, -20); root.add(fog1);
  const fog2 = fogLayer(140, 60, '#6a3530', { noise: nz, alpha: 0.45, scale: 0.06, speed: -0.02 }); fog2.position.set(0, -7.5, -20); root.add(fog2);
  const rising = driftPoints(70, { box: [-26, 26, -9, -1, -36, -4], map: mistTex(), color: '#6a7890', size: 9, rise: 0.8, wobble: 0.6, alpha: 0.35 });
  root.add(rising);
  // пыль/пепел в воздухе
  const ash = driftPoints(160, { box: [-14, 14, 0, 8, -6, 3], map: glowTex('220,230,255'), color: '#b0c0e0', size: 0.06, wobble: 0.8, alpha: 0.6, twinkle: 0.6 });
  root.add(ash);
  // цепи, свисающие с моста в пропасть
  const chainPts = [];
  for (const x of [-14, -9, -3.5, 4, 9.5, 15]) for (const z of [DZ0, DZ1]) {
    const len = R(2, 5), sag = R(0.2, 0.6);
    for (let k = 0; k < 10; k++) { const a = k / 10, b = (k + 1) / 10; chainPts.push(x + Math.sin(a * 3) * sag * 0.2, -0.6 - a * len, z + (z > 0 ? 0.1 : -0.1), x + Math.sin(b * 3) * sag * 0.2, -0.6 - b * len, z + (z > 0 ? 0.1 : -0.1)); }
  }
  const chainG = new THREE.BufferGeometry(); chainG.setAttribute('position', new THREE.Float32BufferAttribute(chainPts, 3));
  root.add(new THREE.LineSegments(chainG, new THREE.LineBasicMaterial({ color: '#3a3a40' })));

  // свет: лунный холодный и тёплый от факелов
  const L = lights(root, { sky: '#4a5a80', ground: '#1a1010', hemi: 0.7, key: '#cfd8ff', keyI: 2.2,
    rims: [['#5a7cff', 2.4, -4, 5, -8], ['#ff6a3a', 0.8, 5, 3, -6]] });
  A.key = L.key;
  const hemi = L.hemi;
  // молния вдали: только вспышка неба
  let flash = 0, nextFlash = rnd(6, 12);

  A.update = (t, dt) => {
    fl.update(t); glowSpr.update(t); rising.update(t); ash.update(t); fog1.update(t); fog2.update(t);
    cloudTex.offset.x = (t * 0.004) % 1;
    for (let i = 0; i < tLights.length; i++) tLights[i].intensity = 9 * (0.8 + Math.sin(t * 13 + i * 3) * 0.1 + Math.sin(t * 29 + i) * 0.08 + Math.random() * 0.08);
    pitLight.intensity = 30 + Math.sin(t * 1.3) * 6;
    nextFlash -= dt;
    if (nextFlash <= 0) { nextFlash = rnd(7, 14); flash = 1; A.onThunder && A.onThunder(); }
    if (flash > 0) { flash -= dt * 2.2; hemi.intensity = (hemi.userData.base ?? 0.7) + Math.max(0, flash) * (Math.random() < 0.7 ? 2.2 : 0.6); } else hemi.intensity = (hemi.userData.base ?? 0.7);
  };
  return A;
}
