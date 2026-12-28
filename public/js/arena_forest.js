// Арена «Лес мёртвых»: кривые деревья с лицами, зелёный туман, луна, могилы, висельники
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rng, canvasTex, normalFromTex, glowTex, mistTex, noiseTex, skyDome, stars, silhouettePlane, driftPoints, fogLayer, lights } from './arena_util.js';

function barkTex(g, w, h) {
  g.fillStyle = '#2a2420'; g.fillRect(0, 0, w, h);
  // вертикальные волокна коры
  for (let i = 0; i < 260; i++) {
    const x = rnd(0, w), l = rnd(15, 70) | 0; g.strokeStyle = `rgba(${l + 10},${l + 4},${l},${rnd(0.3, 0.8)})`; g.lineWidth = rnd(1, 6);
    g.beginPath(); g.moveTo(x, 0); let xx = x; for (let y = 0; y <= h; y += 16) { xx += rnd(-3, 3); g.lineTo(xx, y); } g.stroke();
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.3, 0.7)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 5), rnd(15, 60)); }
  // мох
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(50,80,30,${rnd(0.15, 0.4)})`; g.beginPath(); g.arc(rnd(0, w), rnd(h * 0.6, h), rnd(4, 18), 0, 7); g.fill(); }
}
function groundTex(g, w, h) {
  g.fillStyle = '#1e1c14'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6000; i++) { const l = rnd(15, 55) | 0; g.fillStyle = `rgba(${l},${l + rnd(0, 12) | 0},${l * 0.6 | 0},0.6)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4)); }
  // мох пятнами
  for (let i = 0; i < 40; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(20, 70); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(40,70,25,0.55)'); gr.addColorStop(1, 'rgba(40,70,25,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // палые листья
  for (let i = 0; i < 500; i++) { const c = [[90, 50, 20], [70, 40, 15], [110, 80, 30], [50, 30, 15]][i % 4]; g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},0.8)`; g.save(); g.translate(rnd(0, w), rnd(0, h)); g.rotate(rnd(0, 6)); g.beginPath(); g.ellipse(0, 0, rnd(3, 7), rnd(1.5, 3), 0, 0, 7); g.fill(); g.restore(); }
  // корни и ветки
  g.strokeStyle = 'rgba(20,15,10,0.8)';
  for (let i = 0; i < 30; i++) { g.lineWidth = rnd(1, 4); g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-25, 25); y += rnd(-25, 25); g.lineTo(x, y); } g.stroke(); }
}
// лицо на коре: карта цвета (с прозрачными краями) и карта свечения (глаза, рот)
function faceTex(glow) {
  return canvasTex(256, 256, (g, w, h) => {
    if (!glow) {
      // мягкое тёмное «вдавленное» пятно коры
      const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(25,18,14,0.95)'); gr.addColorStop(0.7, 'rgba(30,24,18,0.6)'); gr.addColorStop(1, 'rgba(30,24,18,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // надбровья и скулы — светлые наросты
      g.strokeStyle = 'rgba(90,75,60,0.9)'; g.lineWidth = 10;
      for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * 44, 98, 34, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 100); g.lineTo(w / 2 - 10, 150); g.lineTo(w / 2 + 8, 152); g.stroke();
    } else { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    // глазницы
    for (const s of [-1, 1]) {
      g.fillStyle = glow ? '#000' : '#050302'; g.beginPath(); g.ellipse(w / 2 + s * 44, 112, 24, 17, s * 0.25, 0, 7); g.fill();
      const gr = g.createRadialGradient(w / 2 + s * 44, 112, 0, w / 2 + s * 44, 112, 14);
      gr.addColorStop(0, glow ? '#ffffff' : '#c8ff9a'); gr.addColorStop(0.4, glow ? '#9aff5a' : '#5aff3a'); gr.addColorStop(1, glow ? '#000' : 'rgba(10,30,5,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(w / 2 + s * 44, 112, 14, 0, 7); g.fill();
    }
    // разинутый рот
    g.fillStyle = glow ? '#1a4a0a' : '#030201';
    g.beginPath(); g.moveTo(w / 2 - 46, 182); g.quadraticCurveTo(w / 2, 160, w / 2 + 46, 182); g.quadraticCurveTo(w / 2, 238, w / 2 - 46, 182); g.fill();
    if (!glow) { g.fillStyle = 'rgba(80,70,50,0.9)'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(w / 2 + i * 12 - 4, 176 - Math.abs(i)); g.lineTo(w / 2 + i * 12 + 4, 176 - Math.abs(i)); g.lineTo(w / 2 + i * 12, 192); g.fill(); } }
  });
}
function deadTrees(g, w, h, color, n) {
  g.clearRect(0, 0, w, h); g.fillStyle = color; g.strokeStyle = color;
  g.fillRect(0, h * 0.88, w, h * 0.12);
  const branch = (x, y, a, len, wd, d) => {
    const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len;
    g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    if (d > 0) { const k = 1 + (Math.random() < 0.6); for (let i = 0; i <= k; i++) branch(x2, y2, a + rnd(-0.9, 0.9), len * rnd(0.55, 0.8), wd * 0.65, d - 1); }
  };
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = rnd(0, w); branch(x, h * 0.92, Math.PI / 2 + rnd(-0.15, 0.15), rnd(h * 0.25, h * 0.45), rnd(6, 14), 4); }
}

// кривое дерево: ствол с изгибом и наплывами, корни, голые ветви
function treeGeo(R, x, z, H, r) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(r * 0.55, r, H, 12, 10, true);
  const p = trunk.attributes.position, ph = R(0, 6), lean = R(-0.25, 0.25);
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), t = (vy + H / 2) / H;
    const a = Math.atan2(vz, vx), bulge = 1 + Math.sin(a * 3 + ph + t * 5) * 0.12 + Math.sin(t * 14 + ph) * 0.06 + (t < 0.12 ? (0.12 - t) * 4 : 0);
    const tw = t * 0.9, ca = Math.cos(tw), sa = Math.sin(tw);
    let nx = vx * bulge, nz = vz * bulge; [nx, nz] = [nx * ca - nz * sa, nx * sa + nz * ca];
    p.setXYZ(i, nx + Math.sin(t * 2.6 + ph) * 0.35 * t + lean * t * t * H * 0.3, vy, nz);
  }
  trunk.computeVertexNormals();
  trunk.translate(x, H / 2, z); parts.push(trunk);
  const topX = x + Math.sin(2.6 + ph) * 0.35 + lean * H * 0.3;
  // корни
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 + R(-0.3, 0.3), L = r * R(1.6, 2.6);
    const g = new THREE.ConeGeometry(r * 0.32, L, 6); g.rotateZ(Math.PI / 2 + 0.25); g.translate(L / 2 * 0.9, 0.12, 0); g.rotateY(a); g.translate(x, 0, z); parts.push(g);
  }
  // ветви (рекурсивно)
  const br = (sx, sy, sz, dir, len, rad, d) => {
    const g = new THREE.CylinderGeometry(rad * 0.5, rad, len, 6, 1, true);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(sx, sy, sz); parts.push(g);
    const ex = sx + dir.x * len, ey = sy + dir.y * len, ez = sz + dir.z * len;
    if (d > 0) for (let i = 0; i < 2; i++) {
      const nd = dir.clone().add(new THREE.Vector3(R(-0.9, 0.9), R(-0.3, 0.5), R(-0.5, 0.3))).normalize();
      br(ex, ey, ez, nd, len * R(0.55, 0.75), rad * 0.55, d - 1);
    }
  };
  const nb = 3 + Math.floor(R(0, 2));
  for (let k = 0; k < nb; k++) {
    const hy = H * R(0.55, 0.95), side = k % 2 ? 1 : -1;
    br(x + (topX - x) * (hy / H), hy, z, new THREE.Vector3(side * R(0.5, 1), R(0.3, 0.9), R(-0.4, 0.2)).normalize(), H * R(0.25, 0.4), r * 0.4, 2);
  }
  return { parts, topX };
}

export function buildForest(root) {
  const A = { update: null, waterEvery: 1 };
  const R = rng(29);
  root.background = new THREE.Color('#020604');
  root.fog = new THREE.FogExp2('#14301e', 0.03);

  root.add(skyDome('#010402', '#0a2014', '#2a5a34'));
  root.add(stars(260, '#e0ffe8', 0.45, 0.3));
  const moonTex = canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, '#f2ffe6'); gr.addColorStop(0.36, '#cdf0b0'); gr.addColorStop(0.42, 'rgba(120,255,120,0.35)'); gr.addColorStop(1, 'rgba(60,200,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(90,130,80,0.4)';
    for (const [x, y, r] of [[104, 108, 15], [150, 136, 20], [116, 160, 9], [146, 96, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false }));
  moon.position.set(-10, 15, -120); moon.scale.set(52, 52, 1); root.add(moon);

  // дальний мёртвый лес — силуэты
  for (const [z, col, n, w, y] of [[-90, '#2a5a3a', 70, 260, -4], [-55, '#1e4a2e', 45, 170, -6], [-30, '#143a22', 30, 110, -5]]) {
    const m = silhouettePlane(w, w / 4, (g, W, H) => deadTrees(g, W, H, col, n), { fog: false });
    m.position.set(0, y + w / 8, z); root.add(m);
  }

  // земля
  const gT = canvasTex(1024, 1024, groundTex, [8, 4]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 45), new THREE.MeshStandardMaterial({ map: gT, normalMap: normalFromTex(gT, 4, [8, 4]), roughness: 0.95, color: '#a8a898' }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = -8; ground.receiveShadow = true; root.add(ground);

  // деревья — все стволы, корни и ветви в одной геометрии
  const trees = [];
  const place = [[-7.6, -0.8, 7, 0.62], [7.6, -0.6, 7.5, 0.66]];   // два толстых ствола по краям сцены
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = -17 + i * 4.2 + R(-1.2, 1.2) + row * 1.4, z = -5.5 - row * 3.2 + R(-0.8, 0.8);
    place.push([x, z, R(6, 9), R(0.35, 0.6)]);
  }
  const parts = [], faces = [];
  for (const [x, z, H, r] of place) {
    const t = treeGeo(R, x, z, H, r); parts.push(...t.parts);
    if (faces.length < 12 && (Math.abs(x) < 13 && z > -12) && R() < 0.75) faces.push([x, z, r]);
  }
  const barkT = canvasTex(256, 512, barkTex, [2, 3]);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkT, normalMap: normalFromTex(barkT, 5, [2, 3]), roughness: 0.95, color: '#9a8c80', side: THREE.DoubleSide });
  const treeMesh = new THREE.Mesh(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), barkMat);
  parts.forEach(g => g.dispose());
  treeMesh.castShadow = false; treeMesh.receiveShadow = true; root.add(treeMesh);
  // лица на стволах: изогнутые накладки (InstancedMesh), глаза светятся и моргают
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex(false), emissiveMap: faceTex(true), emissive: '#7aff4a', emissiveIntensity: 1.6, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const faceGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -0.75, 1.5);
  const faceMesh = new THREE.InstancedMesh(faceGeo, faceMat, faces.length);
  faces.forEach(([x, z, r], i) => {
    const y = 1.5 + R(0, 0.7), rr = r * (1.13 + 0.12 * (1 - y / 7)) * 1.12;
    faceMesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(R(-0.3, 0.3)).scale(new THREE.Vector3(rr, r * 1.9, rr)).setPosition(x + Math.sin(ph(y)) * 0, y, z));
  });
  function ph() { return 0; }
  root.add(faceMesh);

  // могилы и кресты
  const graves = [];
  for (let i = 0; i < 16; i++) { const x = R(-16, 16); if (Math.abs(x) < 6 && R() < 0.7) continue; graves.push([x, R(-12, -3.2)]); }
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6a6e66', roughness: 0.9 });
  const stoneGeo = (() => { const b = new THREE.BoxGeometry(0.7, 0.9, 0.16).toNonIndexed(); const c = new THREE.CylinderGeometry(0.35, 0.35, 0.16, 10, 1, false, 0, Math.PI).toNonIndexed(); c.rotateX(Math.PI / 2); c.rotateZ(-Math.PI / 2); c.rotateZ(Math.PI / 2); c.translate(0, 0.45, 0); return mergeGeometries([b, c]).translate(0, 0.45, 0); })();
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, graves.length);
  graves.forEach(([x, z], i) => stones.setMatrixAt(i, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(R(-0.2, 0.2), R(-0.4, 0.4), R(-0.25, 0.25))).scale(new THREE.Vector3(1, R(0.7, 1.3), 1)).setPosition(x, -0.05, z)));
  stones.castShadow = true; stones.receiveShadow = true; root.add(stones);
  const crossGeo = mergeGeometries([new THREE.BoxGeometry(0.12, 1.3, 0.12).toNonIndexed().translate(0, 0.65, 0), new THREE.BoxGeometry(0.7, 0.12, 0.12).toNonIndexed().translate(0, 0.95, 0)]);
  const crossPos = [[-5.2, -4.2], [4.8, -3.8], [-11, -5.5], [11.5, -6], [1.2, -9.5], [-2.8, -7.2]];
  const crosses = new THREE.InstancedMesh(crossGeo, new THREE.MeshStandardMaterial({ color: '#3a2c20', roughness: 0.9 }), crossPos.length);
  crossPos.forEach(([x, z], i) => crosses.setMatrixAt(i, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(R(-0.15, 0.15), R(-0.5, 0.5), R(-0.3, 0.3))).setPosition(x, -0.1, z)));
  crosses.castShadow = true; root.add(crosses);

  // висельники в мешках: качаются на верёвках
  const hangs = [[-3.6, 5.6, -6.0], [5.4, 5.8, -7.0], [-10.5, 5.4, -6.4]];
  const sackMat = new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 1 });
  const sacks = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 1.1, 3, 8), sackMat, hangs.length);
  sacks.castShadow = true; root.add(sacks);
  const ropeG = new THREE.BufferGeometry(); ropeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hangs.length * 6), 3));
  const ropes = new THREE.LineSegments(ropeG, new THREE.LineBasicMaterial({ color: '#2a2418' })); ropes.frustumCulled = false; root.add(ropes);
  // перекладины для верёвок — толстые сучья
  const limbs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 3, 6), barkMat, hangs.length);
  hangs.forEach(([x, y, z], i) => limbs.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(Math.PI / 2 + 0.15).setPosition(x, y + 0.05, z)));
  root.add(limbs);

  // светящиеся грибы у корней
  const shroomPos = [];
  for (const [x, z, , r] of place) if (R() < 0.6) for (let k = 0; k < 3; k++) shroomPos.push([x + R(-1, 1) * r * 2, z + r * R(0.8, 1.6)]);
  const shrooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6aff9a' }), shroomPos.length);
  shroomPos.forEach(([x, z], i) => shrooms.setMatrixAt(i, new THREE.Matrix4().makeScale(1, 0.7, 1).setPosition(x, 0.08 + R(0, 0.06), z)));
  root.add(shrooms);

  // зелёный туман: стелющиеся слои и клубы, души-огоньки
  const nz = noiseTex(256, 380);
  const fog1 = fogLayer(70, 30, '#3a8050', { noise: nz, alpha: 0.22, scale: 0.09, speed: 0.03 }); fog1.position.set(0, 0.25, -5); root.add(fog1);
  const fog2 = fogLayer(70, 30, '#2a6040', { noise: nz, alpha: 0.28, scale: 0.05, speed: -0.02 }); fog2.position.set(0, 0.8, -9); root.add(fog2);
  const mist = driftPoints(40, { box: [-18, 18, 0.2, 1.4, -12, -1.5], map: mistTex(), color: '#4a9060', size: 6, wobble: 1.2, alpha: 0.25 });
  root.add(mist);
  const souls = driftPoints(60, { box: [-14, 14, 0.4, 5, -10, 1], map: glowTex('160,255,140'), color: '#9aff8a', size: 0.12, additive: true, wobble: 0.9, twinkle: 1 });
  root.add(souls);
  const soulLight = new THREE.PointLight('#5aff6a', 4, 10, 1.6); soulLight.position.set(0, 1.5, -5); root.add(soulLight);

  const L = lights(root, { sky: '#6a7a70', ground: '#141a10', hemi: 0.7, key: '#d0ffd8', keyI: 2.0,
    rims: [['#6aff8a', 2.0, -4, 5, -8], ['#9ab8ff', 0.9, 5, 3, -6]] });
  A.key = L.key;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

  A.update = (t, dt) => {
    fog1.update(t); fog2.update(t); mist.update(t); souls.update(t);
    // глаза деревьев тлеют и иногда вспыхивают
    faceMat.emissiveIntensity = 1.2 + Math.sin(t * 1.7) * 0.5 + (Math.sin(t * 0.37) > 0.97 ? 2 : 0);
    soulLight.position.set(Math.sin(t * 0.3) * 6, 1.4 + Math.sin(t * 1.1) * 0.4, -5 + Math.cos(t * 0.4) * 1.5);
    soulLight.intensity = 4 + Math.sin(t * 3);
    const ra = ropeG.attributes.position;
    hangs.forEach(([x, y, z], i) => {
      const a = Math.sin(t * 0.9 + i * 2) * 0.12, len = 1.6;
      const bx = x + Math.sin(a) * len, by = y - Math.cos(a) * len;
      ra.setXYZ(i * 2, x, y, z); ra.setXYZ(i * 2 + 1, bx, by, z);
      E.set(0, t * 0.3 + i, a); Q.setFromEuler(E);
      sacks.setMatrixAt(i, M.compose(P.set(x + Math.sin(a) * (len + 0.7), y - Math.cos(a) * (len + 0.7), z), Q, S));
    });
    ra.needsUpdate = true; sacks.instanceMatrix.needsUpdate = true;
  };
  return A;
}
