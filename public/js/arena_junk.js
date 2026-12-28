// Арена «Двор говновоза»: ночной двор-свалка на окраине, мокрый асфальт, неон, дождь, бочки с огнём
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rng, canvasTex, normalFromTex, glowTex, mistTex, skyDome, stars, silhouettePlane, flames, rain, driftPoints, lights } from './arena_util.js';

function asphalt(g, w, h) {
  g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const l = rnd(20, 70) | 0; g.fillStyle = `rgba(${l},${l},${l + 4},0.5)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
  // заплатки и трещины
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(15,15,18,${rnd(0.3, 0.6)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(60, 200), rnd(40, 120)); }
  g.strokeStyle = 'rgba(5,5,8,0.85)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y); } g.stroke(); }
  // масляные пятна и грязь
  for (let i = 0; i < 10; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(20, 70); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(40,25,10,0.6)'); gr.addColorStop(1, 'rgba(40,25,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // облезлая разметка
  g.fillStyle = 'rgba(200,180,60,0.35)'; for (let x = 0; x < w; x += 128) g.fillRect(x + 10, h * 0.48, 70, 10);
}
// карта шероховатости: лужи почти зеркальные (тёмное = гладкое)
function puddles(g, w, h) {
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const x = rnd(0, w), y = rnd(0, h), rx = rnd(30, 110), ry = rnd(15, 50);
    const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, 'rgba(10,10,10,1)'); gr.addColorStop(0.7, 'rgba(20,20,20,0.9)'); gr.addColorStop(1, 'rgba(20,20,20,0)');
    g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1, ry / rx); g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
  }
}
function brick(g, w, h) {
  g.fillStyle = '#1e1412'; g.fillRect(0, 0, w, h);
  const rows = 16, bh = h / rows, bw = w / 8;
  for (let y = 0; y < rows; y++) for (let x = -1; x < 9; x++) {
    const off = (y % 2) * bw / 2, r = rnd(70, 110) | 0;
    g.fillStyle = `rgb(${r},${r * 0.45 | 0},${r * 0.35 | 0})`; g.fillRect(x * bw + off + 2, y * bh + 2, bw - 4, bh - 4);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0, 0.3)})`; g.fillRect(x * bw + off + rnd(0, bw), y * bh + rnd(0, bh), rnd(2, 6), rnd(2, 4)); }
  }
  // сырость снизу и потёки
  const gr = g.createLinearGradient(0, h, 0, h * 0.6); gr.addColorStop(0, 'rgba(0,0,0,0.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(10,8,5,0.35)'; g.fillRect(rnd(0, w), rnd(0, h * 0.3), rnd(3, 8), rnd(60, 200)); }
}
// задняя стена: кирпич, ворота гаража, граффити
function wallArt(g, w, h) {
  brick(g, w, h);
  // рольставни гаража
  for (const gx of [w * 0.38, w * 0.62]) {
    const gw = w * 0.13, gy = h * 0.35;
    g.fillStyle = '#3a3c40'; g.fillRect(gx - gw / 2, gy, gw, h - gy);
    for (let y = gy; y < h; y += 10) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(gx - gw / 2, y, gw, 2); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(gx - gw / 2, y + 3, gw, 2); }
    g.fillStyle = 'rgba(120,60,20,0.4)'; for (let i = 0; i < 8; i++) g.fillRect(gx - gw / 2 + rnd(0, gw), gy + rnd(0, h - gy), rnd(8, 30), rnd(4, 20));
  }
  // граффити
  g.save(); g.font = 'bold 64px Impact, Arial Black, sans-serif'; g.textAlign = 'center';
  const tags = [['ВАСЯ ЛОХ', '#2ad0ff', 0.12, 0.72], ['КРОВЬ', '#ff2a6a', 0.86, 0.68], ['ЦОЙ ЖИВ', '#ffe23a', 0.24, 0.5], ['МК', '#7aff4a', 0.75, 0.46]];
  for (const [t, c, x, y] of tags) {
    g.save(); g.translate(w * x, h * y); g.rotate(rnd(-0.12, 0.12));
    g.lineWidth = 8; g.strokeStyle = '#000'; g.strokeText(t, 0, 0); g.fillStyle = c; g.globalAlpha = 0.85; g.fillText(t, 0, 0);
    g.restore();
  }
  g.restore();
}
function neonSign(g, w, h, text, color, sub) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(10,6,14,0.85)'; g.fillRect(6, 6, w - 12, h - 12);
  g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 18; g.strokeRect(14, 14, w - 28, h - 28);
  g.font = `bold ${h * (sub ? 0.42 : 0.56)}px Impact, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.fillText(text, w / 2, h * (sub ? 0.42 : 0.53));
  g.lineWidth = 3; g.strokeStyle = color; g.strokeText(text, w / 2, h * (sub ? 0.42 : 0.53));
  if (sub) { g.font = `bold ${h * 0.2}px Arial, sans-serif`; g.fillStyle = color; g.fillText(sub, w / 2, h * 0.76); }
}
function city(g, w, h) {
  g.clearRect(0, 0, w, h);
  let x = 0;
  while (x < w) {
    const bw = rnd(30, 90), bh = rnd(h * 0.2, h * 0.85);
    g.fillStyle = `rgb(${rnd(10, 18) | 0},${rnd(8, 14) | 0},${rnd(18, 28) | 0})`; g.fillRect(x, h - bh, bw, bh);
    for (let wy = h - bh + 6; wy < h - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 6; wx += 8) if (Math.random() < 0.22) {
      g.fillStyle = Math.random() < 0.8 ? `rgba(255,${rnd(170, 220) | 0},120,0.8)` : 'rgba(120,200,255,0.8)'; g.fillRect(wx, wy, 4, 5);
    }
    if (Math.random() < 0.15) { g.fillStyle = '#ff2020'; g.fillRect(x + bw / 2 - 2, h - bh - 6, 4, 4); }
    x += bw + rnd(0, 8);
  }
}

export function buildJunk(root) {
  const A = { update: null, waterEvery: 1 };
  const R = rng(13);
  root.background = new THREE.Color('#06040a');
  root.fog = new THREE.FogExp2('#1a1222', 0.022);

  root.add(skyDome('#05040c', '#1a1228', '#4a2a3a'));
  root.add(stars(120, '#ffffff', 0.4, 0.4));
  const skyline = silhouettePlane(240, 40, city, { tw: 2048, th: 256, fog: false });
  skyline.position.set(0, 6, -110); root.add(skyline);
  const skyline2 = silhouettePlane(160, 30, city, { tw: 2048, th: 256, fog: false, color: '#9a8aa0' });
  skyline2.position.set(20, 3, -70); root.add(skyline2);

  // асфальт с лужами
  const aT = canvasTex(1024, 1024, asphalt, [6, 3]);
  const rT = canvasTex(512, 512, puddles, [5, 2.5], false);
  const floorMat = new THREE.MeshStandardMaterial({ map: aT, normalMap: normalFromTex(aT, 3, [6, 3]), roughnessMap: rT, roughness: 0.9, metalness: 0.15, color: '#d8d4e0', envMapIntensity: 3 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = -6; floor.receiveShadow = true; root.add(floor);

  // задняя стена из кирпича с воротами и граффити
  const wT = canvasTex(2048, 512, wallArt, null);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(44, 7, 0.6), new THREE.MeshStandardMaterial({ map: wT, roughness: 0.85, color: '#d0c0c0' }));
  wall.position.set(0, 3.5, -8.5); wall.receiveShadow = true; root.add(wall);
  // боковые стены (дальше), сетка-рабица
  const fenceT = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(170,175,180,0.9)'; g.lineWidth = 3;
    for (let i = -h; i < w + h; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); }
  }, [16, 1.2]);
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.7 });
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(36, 3.2), fenceMat);
  fence.position.set(0, 1.6, -11.5); root.add(fence);

  // ---- металл: столбы забора, фонарь, мусорный бак, провода — одна геометрия ----
  const metal = [];
  const add = (arr, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z); arr.push(geo.index ? geo.toNonIndexed() : geo); geo.index && geo.dispose(); };
  for (let x = -18; x <= 18; x += 4) add(metal, new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), x, 1.7, -11.5);
  // фонарь справа сзади
  add(metal, new THREE.CylinderGeometry(0.08, 0.12, 5.4, 8), 11.5, 2.7, -7.4);
  add(metal, new THREE.BoxGeometry(1.4, 0.08, 0.08), 10.9, 5.35, -7.4);
  add(metal, new THREE.CylinderGeometry(0.28, 0.4, 0.22, 10), 10.3, 5.2, -7.4);
  // мусорный контейнер слева у стены
  add(metal, new THREE.BoxGeometry(2.4, 1.3, 1.2), -10.5, 0.65, -7.2);
  add(metal, new THREE.BoxGeometry(2.5, 0.1, 1.3), -10.5, 1.35, -7.0, -0.25);
  const metalMat = new THREE.MeshStandardMaterial({ color: '#4a5a52', roughness: 0.55, metalness: 0.6 });
  const metalMesh = new THREE.Mesh(mergeGeometries(metal), metalMat); metalMesh.castShadow = true; metalMesh.receiveShadow = true; root.add(metalMesh);

  // ---- говновоз: кабина + цистерна + бампер (одна геометрия, цвета вершин) ----
  const truck = [];
  const tint = (geo, c) => { const col = new THREE.Color(c), n = geo.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(arr, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return geo; };
  const TX = -8.2, TZ = -6.6;   // стоит за спиной у левого бойца, кабиной вправо
  const tAdd = (geo, c, x, y, z, rx = 0, ry = 0, rz = 0) => { geo = geo.index ? geo.toNonIndexed() : geo; tint(geo, c); geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(TX + x, y, TZ + z); truck.push(geo); };
  tAdd(new THREE.BoxGeometry(6.6, 0.35, 1.6), '#1a1a1a', 0, 0.85, 0);                 // рама
  tAdd(new THREE.BoxGeometry(1.9, 1.9, 2.1), '#c86a1a', 3.1, 2.0, 0);                // кабина оранжевая
  tAdd(new THREE.BoxGeometry(1.1, 0.5, 2.1), '#c86a1a', 3.6, 1.3, 0);                // капот
  tAdd(new THREE.BoxGeometry(0.2, 0.5, 2.2), '#333333', 4.2, 0.95, 0);               // бампер
  tAdd(new THREE.CylinderGeometry(1.05, 1.05, 4.6, 18, 1), '#7a8a6a', -0.6, 2.15, 0, 0, 0, Math.PI / 2);  // цистерна
  tAdd(new THREE.SphereGeometry(1.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), '#6a7a5a', -2.9, 2.15, 0, 0, 0, Math.PI / 2);
  tAdd(new THREE.SphereGeometry(1.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), '#6a7a5a', 1.7, 2.15, 0, 0, 0, -Math.PI / 2);
  tAdd(new THREE.CylinderGeometry(0.12, 0.12, 4.8, 8), '#2a2a22', -0.6, 1.0, 1.0, 0, 0, Math.PI / 2);  // шланг вдоль
  tAdd(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 10), '#555544', -0.6, 3.35, 0);       // люк
  tAdd(new THREE.TorusGeometry(0.45, 0.1, 6, 14), '#2a2a22', -3.3, 1.2, 1.0, 0, Math.PI / 2, 0);  // смотанный шланг
  const truckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35 });
  const truckMesh = new THREE.Mesh(mergeGeometries(truck), truckMat); truckMesh.castShadow = true; truckMesh.receiveShadow = true; root.add(truckMesh);
  // надпись на цистерне и коричневые потёки
  const tankT = canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,40,10,0.85)'; for (let i = 0; i < 14; i++) { const x = rnd(0, w); g.fillRect(x, 0, rnd(4, 12), rnd(30, 128)); }
    g.font = 'bold 54px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8e0c8'; g.fillText('АССЕНИЗАЦИЯ', w / 2, 62);
    g.font = 'bold 26px Arial'; g.fillText('тел. 03-ГОВНО', w / 2, 100);
  });
  const tankLbl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.95), new THREE.MeshStandardMaterial({ map: tankT, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }));
  tankLbl.position.set(TX - 0.6, 2.15, TZ + 1.07); root.add(tankLbl);
  // колёса и шины в кучах — один InstancedMesh
  const tireMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 });
  const tirePos = [];
  for (const x of [-2.4, -1.4, 3.3]) for (const z of [-0.85, 0.85]) tirePos.push([TX + x, 0.5, TZ + z, Math.PI / 2, 0, 1]);
  // куча покрышек справа
  for (let i = 0; i < 16; i++) { const lvl = Math.floor(i / 5); tirePos.push([10.2 + (i % 5) * 0.75 - lvl * 0.35 + R(-0.1, 0.1), 0.16 + lvl * 0.3, -5.2 + R(-0.4, 0.4), 0, 0, 0.95]); }
  for (let i = 0; i < 5; i++) tirePos.push([12.6 + R(-0.3, 0.3), 0.5, -3.6 + i * 0.55, Math.PI / 2 + R(-0.4, 0.4), R(-0.5, 0.5), 0.9]);
  const tires = new THREE.InstancedMesh(new THREE.TorusGeometry(0.36, 0.16, 8, 16), tireMat, tirePos.length);
  { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    tirePos.forEach((t, i) => { e.set(t[3] || Math.PI / 2, t[4], 0); if (!t[3]) e.set(Math.PI / 2, 0, 0); q.setFromEuler(e); tires.setMatrixAt(i, M.compose(p.set(t[0], t[1], t[2]), q, s.setScalar(t[5]))); }); }
  tires.castShadow = true; root.add(tires);
  // окна кабины и фары (светятся)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshStandardMaterial({ color: '#203040', emissive: '#304a60', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.8 }));
  glass.position.set(TX + 3.1, 2.4, TZ + 1.06); root.add(glass);
  const headTex = glowTex('255,240,200');
  const heads = driftPoints(2, { box: [0, 0, 0, 0, 0, 0], map: headTex, color: '#ffe6b0', size: 1.2, additive: true, wobble: 0 });
  heads.geometry.attributes.position.setXYZ(0, TX + 4.32, 1.15, TZ + 0.7); heads.geometry.attributes.position.setXYZ(1, TX + 4.32, 1.15, TZ - 0.7);
  root.add(heads);

  // ---- разбитые машины стопкой справа сзади (InstancedMesh, разные цвета) ----
  const carGeo = (() => { const b = new THREE.BoxGeometry(3.6, 0.7, 1.7).toNonIndexed(); const c = new THREE.BoxGeometry(1.9, 0.55, 1.5).toNonIndexed(); c.translate(-0.2, 0.6, 0); return mergeGeometries([b, c]); })();
  const carPos = [[14.2, 0.35, -6.4, 0.05], [14.0, 1.04, -6.5, -0.12], [14.4, 1.72, -6.3, 0.2], [4.6, 0.35, -7.3, 0.12], [-15, 0.35, -6.5, -0.5], [-15.2, 1.04, -6.6, 0.3]];
  const cars = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.5 }), carPos.length);
  { const M = new THREE.Matrix4(), C = new THREE.Color(); const cols = ['#5a1a14', '#22344a', '#4a4a2a', '#3a3a3a', '#5a3a10', '#1a3a2a'];
    carPos.forEach((c, i) => { M.makeRotationFromEuler(new THREE.Euler(R(-0.05, 0.05), c[3], R(-0.06, 0.06))).setPosition(c[0], c[1], c[2]); cars.setMatrixAt(i, M); cars.setColorAt(i, C.set(cols[i % cols.length])); }); }
  cars.castShadow = true; cars.receiveShadow = true; root.add(cars);

  // ---- бочки с огнём и мусорные мешки ----
  const barrels = [[-7.2, -3.2], [7.4, -3.0], [2.6, -7.4]];
  const barrelMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide }), barrels.length);
  barrels.forEach(([x, z], i) => barrelMesh.setMatrixAt(i, new THREE.Matrix4().setPosition(x, 0.5, z)));
  barrelMesh.castShadow = true; root.add(barrelMesh);
  const fire = flames(barrels.map(([x, z]) => [x, 0.9, z, 1]), { h: 1.5, w: 0.9 });
  root.add(fire);
  const fireLights = barrels.slice(0, 2).map(([x, z]) => { const l = new THREE.PointLight('#ff7a30', 10, 9, 1.6); l.position.set(x, 1.8, z); root.add(l); return l; });
  const sparks = driftPoints(50, { box: [-7.6, -6.8, 1, 4, -3.5, -2.9], map: glowTex('255,170,80'), color: '#ffb060', size: 0.07, rise: 1.2, additive: true, wobble: 0.3 });
  const sparks2 = driftPoints(50, { box: [7.0, 7.8, 1, 4, -3.3, -2.7], map: glowTex('255,170,80'), color: '#ffb060', size: 0.07, rise: 1.2, additive: true, wobble: 0.3 });
  root.add(sparks, sparks2);
  const bags = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 9, 7), new THREE.MeshStandardMaterial({ color: '#101214', roughness: 0.25, metalness: 0.1 }), 14);
  { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < 14; i++) { const left = i < 8; bags.setMatrixAt(i, M.compose(p.set(left ? -12.2 + R(-1.2, 1.2) : 8.4 + R(-0.8, 1.6), 0.25, left ? -7.0 + R(-0.6, 0.8) : -7.6 + R(-0.4, 0.4)), q.setFromEuler(new THREE.Euler(R(0, 1), R(0, 6), 0)), s.set(R(0.8, 1.2), R(0.6, 0.9), R(0.8, 1.2)))); } }
  bags.castShadow = true; root.add(bags);
  // ограждение по краям сцены — бетонные блоки (о них бьётся мяч)
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 1.0, 1.9), new THREE.MeshStandardMaterial({ color: '#7a7670', roughness: 0.9 }), 4);
  [[-7.2, 0.5, 0.4, 0.1], [7.2, 0.5, 0.4, -0.08], [-7.4, 0.5, 2.6, 0.3], [7.3, 0.5, 2.5, -0.25]].forEach((b, i) => blocks.setMatrixAt(i, new THREE.Matrix4().makeRotationY(b[3]).setPosition(b[0], b[1], b[2])));
  blocks.castShadow = true; blocks.receiveShadow = true; root.add(blocks);

  // ---- неон ----
  const neon1T = canvasTex(1024, 256, (g, w, h) => neonSign(g, w, h, 'ГОВНОВОЗ', '#ff2ad0', null));
  const neon1 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: neon1T, transparent: true, color: '#ffffff', fog: false }));
  neon1.position.set(0.5, 3.35, -8.15); root.add(neon1);
  const neon2T = canvasTex(512, 256, (g, w, h) => neonSign(g, w, h, 'ШИНОМОНТАЖ', '#2af0ff', 'КРУГЛОСУТОЧНО'));
  const neon2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshBasicMaterial({ map: neon2T, transparent: true, fog: false }));
  neon2.position.set(7.6, 2.8, -8.15); root.add(neon2);
  const neon3T = canvasTex(256, 256, (g, w, h) => neonSign(g, w, h, 'ПИВО', '#ffd02a', null));
  const neon3 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: neon3T, transparent: true, fog: false }));
  neon3.position.set(-3.8, 2.7, -8.15); root.add(neon3);
  const pink = new THREE.PointLight('#ff2ad0', 6, 10, 1.6); pink.position.set(0.5, 3.4, -7.4); root.add(pink);
  const cyan = new THREE.PointLight('#2af0ff', 6, 10, 1.6); cyan.position.set(7.6, 2.9, -7.4); root.add(cyan);
  // отражения неона в мокром асфальте — вытянутые полосы (один меш)
  const streakT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const g2 = g.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g2; g.fillRect(0, 0, w, h); });
  const streaks = [];
  for (const [x, w, len, c] of [[0.5, 4.6, 7, '#ff2ad0'], [7.6, 2.6, 6, '#2af0ff'], [-3.6, 1.2, 5, '#ffd02a'], [10.3, 1.2, 6, '#ffe8c0']]) {
    const g = new THREE.PlaneGeometry(w, len).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(x, 0.012, -7.9 + len / 2); tint(g, c); streaks.push(g);
  }
  const streakMesh = new THREE.Mesh(mergeGeometries(streaks), new THREE.MeshBasicMaterial({ map: streakT, vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(streakMesh);
  // луч фонаря
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 2.2, 5.1, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(10.3, 2.6, -7.4); root.add(beam);
  const lampGlow = driftPoints(1, { box: [10.3, 10.3, 5.05, 5.05, -7.4, -7.4], map: glowTex('255,230,170'), color: '#ffe0a0', size: 2, additive: true, wobble: 0 });
  root.add(lampGlow);
  // провода через двор
  const wires = [];
  for (const [y0, z] of [[6.6, -7.6], [6.2, -7.9]]) for (let k = 0; k < 24; k++) { const a = k / 24, b = (k + 1) / 24, f = u => y0 - Math.sin(u * Math.PI) * 0.9; wires.push(-22 + a * 31.5, f(a), z, -22 + b * 31.5, f(b), z); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  root.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#0a0a0a' })));

  // дождь и брызги
  const rn = rain(2200, { x: 32, y: 13, z0: -9, z1: 5 }, '#a8b8e0'); root.add(rn);
  const splash = driftPoints(120, { box: [-14, 14, 0.02, 0.02, -8, 4], map: glowTex('200,220,255'), color: '#b8c8ff', size: 0.05, additive: true, wobble: 0, twinkle: 1, alpha: 0.8 });
  root.add(splash);
  // пар из люка
  const steam = driftPoints(26, { box: [-2.6, -2.0, 0, 3.5, -4.4, -4.0], map: mistTex(), color: '#9a90a8', size: 2.2, rise: 0.6, wobble: 0.25, alpha: 0.45 });
  root.add(steam);
  const manhole = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.7 }));
  manhole.rotation.x = -Math.PI / 2; manhole.position.set(-2.3, 0.01, -4.2); root.add(manhole);

  const L = lights(root, { sky: '#6a5a8a', ground: '#2a2028', hemi: 0.95, key: '#d8d0ff', keyI: 1.8,
    rims: [['#ff3ad0', 1.0, -5, 4, -8], ['#3ae0ff', 1.2, 6, 3, -7]] });
  A.key = L.key;
  const hemi = L.hemi;
  let flash = 0, nextFlash = rnd(8, 14), flick = 0;

  A.update = (t, dt) => {
    rn.update(t); splash.update(t * 3); steam.update(t); fire.update(t); sparks.update(t); sparks2.update(t);
    for (let i = 0; i < fireLights.length; i++) fireLights[i].intensity = 10 * (0.8 + Math.sin(t * 14 + i * 2) * 0.1 + Math.random() * 0.12);
    // неон мигает: иногда буквы гаснут
    flick -= dt;
    let on = 1;
    if (flick < 0) { if (Math.random() < 0.02) flick = rnd(0.05, 0.4); }
    else on = Math.random() < 0.5 ? 0.15 : 1;
    neon1.material.color.setScalar(on); pink.intensity = 6 * on;
    neon2.material.color.setScalar(0.9 + Math.sin(t * 50) * 0.1);
    // молния: вспышка над городом
    nextFlash -= dt;
    if (nextFlash <= 0) { nextFlash = rnd(9, 16); flash = 1; A.onThunder && A.onThunder(); }
    if (flash > 0) { flash -= dt * 2.5; hemi.intensity = (hemi.userData.base ?? 0.95) + Math.max(0, flash) * (Math.random() < 0.7 ? 2.5 : 0.5); } else hemi.intensity = (hemi.userData.base ?? 0.95);
  };
  return A;
}
