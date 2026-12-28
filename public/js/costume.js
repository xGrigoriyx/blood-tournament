// Костюмы бойцов: перекрой и раскраска одежды readyplayer-модели.
// Одежда (пиджак, брюки, обувь) разбирается на «острова» UV: пиджак, рукава, жилет, рубашка, бабочка, пуговицы, цветок.
// Каждой вершине пишется слой (aLayer), а в шейдер добавляется раскраска по слою и по положению точки в позе покоя
// (полосы, канты, узоры) — без новых текстур и без лишних draw calls.
import * as THREE from 'three';

// слои
export const LY = { JACKET: 0, SLEEVE: 1, VEST: 2, SHIRT: 3, TIE: 4, BUTTON: 5, HIDE: 6, LEG: 10, BELT: 11, BUCKLE: 12, UPPER: 20, SOLE: 21, LACE: 22 };

// sRGB hex -> vec3 в линейном пространстве (для GLSL)
const V = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

// острова UV (связные куски сетки) + средний цвет исходной текстуры на каждом
function islands(geo, img) {
  const P = geo.attributes.position, UV = geo.attributes.uv, I = geo.index.array;
  const par = new Int32Array(P.count); for (let i = 0; i < P.count; i++) par[i] = i;
  const fd = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < I.length; t += 3) { const a = fd(I[t]), b = fd(I[t + 1]); par[a] = b; const c = fd(I[t + 2]); par[c] = fd(b); }
  let px = null, W = 1, H = 1;
  if (img && img.width) {
    W = img.width; H = img.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); px = g.getImageData(0, 0, W, H).data;
  }
  const M = new Map();
  for (let i = 0; i < P.count; i++) {
    const r = fd(i); let s = M.get(r);
    if (!s) { s = { verts: [], tris: 0, col: [0, 0, 0], lum: 0, mn: [9, 9, 9], mx: [-9, -9, -9] }; M.set(r, s); }
    s.verts.push(i);
    const p = [P.getX(i), P.getY(i), P.getZ(i)];
    for (let a = 0; a < 3; a++) { s.mn[a] = Math.min(s.mn[a], p[a]); s.mx[a] = Math.max(s.mx[a], p[a]); }
    if (px) {
      const x = Math.min(W - 1, Math.max(0, UV.getX(i) * W | 0)), y = Math.min(H - 1, Math.max(0, UV.getY(i) * H | 0)), o = (y * W + x) * 4;
      s.col[0] += px[o]; s.col[1] += px[o + 1]; s.col[2] += px[o + 2];
      const lin = k => Math.pow(px[o + k] / 255, 2.2);
      s.lum += lin(0) * 0.3 + lin(1) * 0.59 + lin(2) * 0.11;
    }
  }
  for (let t = 0; t < I.length; t += 3) M.get(fd(I[t])).tris++;
  const out = [...M.values()];
  for (const s of out) { const n = s.verts.length; s.col = s.col.map(c => c / n); s.lum /= n; }
  return { list: out, root: fd };
}

function classify(kind, s) {
  const [r, g, b] = s.col, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const h = s.mx[1] - s.mn[1], wx = s.mx[0] - s.mn[0], ax = Math.max(Math.abs(s.mn[0]), Math.abs(s.mx[0]));
  if (kind === 'top') {
    if ((r > 170 && g < 90) || (g > r * 1.5 && g > b * 1.5)) return LY.HIDE;            // цветок в петлице и листья
    if (mn > 140 && Math.abs(r - b) < 45) return LY.SHIRT;                               // рубашка: воротник, манжеты, перед
    if (r < 100 && b < 35) return LY.BUTTON;                                             // пуговицы
    if (b > g + 8 && r < 135 && mx < 140) return h > 0.3 ? LY.VEST : LY.TIE;             // жилет и бабочка
    return (ax > 0.3 && s.mn[1] > 0.9) ? LY.SLEEVE : LY.JACKET;
  }
  if (kind === 'bottom') {
    if (mx < 95 && s.tris >= 60 && s.mn[1] > 0.95) return wx < 0.07 ? LY.BUCKLE : LY.BELT;
    return LY.LEG;
  }
  if (s.tris >= 150 && s.mx[1] < 0.045) return LY.SOLE;
  if (s.tris <= 40) return LY.LACE;
  return LY.UPPER;
}

// ---------- полнота: раздуваем геометрию в позе покоя (живот, бока, бёдра, руки) ----------
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function segDist(p, a, b) {   // ближайшая точка отрезка и параметр
  const ab = b.clone().sub(a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return { t, q: a.clone().addScaledVector(ab, t) };
}
export function inflate(geo, layerOf, rw, k) {
  const P = geo.attributes.position, p = new THREE.Vector3();
  const arms = [['LeftArm', 'LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm', 'RightHand']];
  const legs = [['LeftUpLeg', 'LeftLeg'], ['RightUpLeg', 'RightLeg']];
  for (let i = 0; i < P.count; i++) {
    p.set(P.getX(i), P.getY(i), P.getZ(i));
    const L = layerOf ? layerOf(i) : -1;
    if (L === LY.SLEEVE) {   // рука толще, у плеча — как было
      let best = null;
      for (const a of arms) for (let s = 0; s < 2; s++) {
        const d = segDist(p, rw[a[s]].p, rw[a[s + 1]].p), dist = d.q.distanceTo(p);
        if (!best || dist < best.dist) best = { ...d, dist, s };
      }
      const along = (best.s + best.t) / 2;
      const f = 1 + (k.arm - 1) * sstep(0.04, 0.2, along);
      p.sub(best.q).multiplyScalar(f).add(best.q);
    } else {
      // туловище: шире в боках и пояснице, у плеч и подмышек без изменений
      const wy = sstep(0.82, 0.98, p.y) * (1 - sstep(1.24, 1.42, p.y));
      const sx = 1 + (k.side - 1) * wy * (1 - sstep(0.2, 0.3, Math.abs(p.x)));
      const sz = 1 + (k.depth - 1) * wy;
      p.x *= sx; p.z = (p.z - 0.0) * sz;
      // живот вперёд
      const front = sstep(-0.04, 0.09, p.z);
      const g = Math.exp(-Math.pow((p.y - 1.11) / 0.17, 2)) * Math.exp(-Math.pow(p.x / 0.2, 2));
      p.z += k.belly * g * front;
      // бёдра
      if (p.y < 1.06) {
        const wl = 1 - sstep(0.95, 1.06, p.y);
        for (const a of legs) {
          if (Math.sign(p.x) !== Math.sign(rw[a[0]].p.x)) continue;
          const d = segDist(p, rw[a[0]].p, rw[a[1]].p);
          const f = 1 + (k.thigh - 1) * wl * (1 - sstep(0.55, 0.95, d.t));
          p.sub(d.q).multiplyScalar(f).add(d.q);
        }
      }
    }
    P.setXYZ(i, p.x, p.y, p.z);
  }
  P.needsUpdate = true; geo.computeVertexNormals();
}

// ---------- перекрой одежды ----------
// spec: { cut: высота подола пиджака (обрезает фалды), tie: оставить бабочку, glsl: { top, bottom, shoes } }
export function restyle(mesh, kind, spec, opts = {}) {
  const src = opts.srcMap || mesh.material.map;
  const geo = mesh.geometry.clone();
  const { list } = islands(geo, src && src.image);
  const P = geo.attributes.position, n = P.count;
  const layer = new Float32Array(n), norm = new Float32Array(n);
  for (const s of list) {
    let L = classify(kind, s);
    if (L === LY.TIE && spec.tie === false) L = LY.HIDE;
    if (L === LY.BUTTON && spec.buttons === false) L = LY.HIDE;
    const nm = s.lum > 0.005 ? 1 / s.lum : 1;
    for (const v of s.verts) { layer[v] = L; norm[v] = nm; }
  }
  // фалды пиджака: убираем всё ниже подола, края подтягиваем на ровную линию
  const I = geo.index.array, keep = [];
  const cut = spec.cut;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (layer[a] === LY.HIDE) continue;
    if (cut && layer[a] === LY.JACKET && P.getY(a) < cut && P.getY(b) < cut && P.getY(c) < cut) continue;
    keep.push(a, b, c);
  }
  if (cut) for (const v of keep) if (layer[v] === LY.JACKET && P.getY(v) < cut) P.setY(v, cut);
  geo.setIndex(keep);
  geo.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));
  geo.setAttribute('aNorm', new THREE.BufferAttribute(norm, 1));
  // кушак: пиджак «затянут» поясом — у талии одежда не выходит за эллипс пояса
  const ci = kind === 'top' && spec.cinch;
  if (ci) {
    for (let i = 0; i < n; i++) {
      const y = P.getY(i), w = 1 - sstep(ci.h * 0.5, ci.h, Math.abs(y - ci.y));
      if (w <= 0) continue;
      const x = P.getX(i), z = P.getZ(i) - ci.cz, e = Math.hypot(x / ci.rx, z / ci.rz);
      if (Math.abs(x) > 0.3 || layer[i] === LY.SLEEVE) continue;   // кисти рук в позе покоя на той же высоте
      if (e <= 1) continue;
      const k = 1 + (1 / e - 1) * w;
      P.setXYZ(i, x * k, y, z * k + ci.cz);
    }
  }
  if (opts.inflate) inflate(geo, i => layer[i], opts.rw, opts.inflate);
  else if (cut || ci) geo.computeVertexNormals();
  mesh.geometry = geo;
  return geo;
}

const HEAD = `
varying vec3 vBind; varying float vLayer; varying float vNorm;
float cRough = -1.0; float cMetal = -1.0; vec3 cEmis = vec3(0.0);
bool LY(float n) { return abs(vLayer - n) < 0.5; }
float band(float v, float c, float w) { return 1.0 - smoothstep(w * 0.6, w, abs(v - c)); }
float stripes(float v, float period, float w) { float f = fract(v / period); return 1.0 - smoothstep(w * 0.6, w, min(f, 1.0 - f)); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
// материал одежды: ткань с мягким блеском + раскраска из glsl-фрагмента (задаёт col, det, cRough, cMetal, cEmis)
export function clothMaterial(base, code, key, extra = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map: base.map, normalMap: base.normalMap, color: '#ffffff', roughness: 0.75, metalness: 0,
    sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), ...extra,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer; attribute float aNorm; varying vec3 vBind; varying float vLayer; varying float vNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vLayer = aLayer; vNorm = aNorm;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', `
        vec4 texel = vec4(1.0);
        #ifdef USE_MAP
          texel = texture2D(map, vMapUv);
        #endif
        float lum = clamp(dot(texel.rgb, vec3(0.3, 0.59, 0.11)) * vNorm, 0.35, 1.7);
        vec3 P = vBind; vec3 col = vec3(1.0); float det = 1.0;
        { ${code} }
        diffuseColor.rgb *= col * mix(1.0, lum, det);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (cRough >= 0.0) roughnessFactor = cRough; if (cMetal >= 0.0) metalnessFactor = cMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cEmis;');
  };
  m.customProgramCacheKey = () => 'costume_' + key;
  return m;
}

// ---------- костюмы ----------
// В glsl: P — точка в позе покоя (м; y вверх, z вперёд, +x — левая сторона бойца), LY(n) — слой, lum — фактура исходной ткани.
const L = LY;
export const COSTUME = {
  // Дед Гром: белое кимоно-роба с синим кантом, синий жилет, серебро
  ded: { cut: 0, tie: false, cinch: { y: 1.06, h: 0.12, rx: 0.165, rz: 0.13, cz: 0.012 },
    top: `
      vec3 robe = ${V('#ecebe4')}, blue = ${V('#1f57b8')}, gold = ${V('#d8b048')};
      col = robe;
      if (LY(${L.JACKET}.)) {
        float trim = band(P.y, 0.6, 0.035) + band(P.y, 0.66, 0.008);
        col = mix(robe, blue, clamp(trim, 0.0, 1.0));
        col = mix(col, gold, band(P.y, 0.64, 0.004));
      }
      if (LY(${L.SLEEVE}.)) { float d = abs(P.x); col = mix(robe, blue, smoothstep(0.405, 0.415, d)); col = mix(col, gold, band(d, 0.405, 0.006)); }
      if (LY(${L.VEST}.)) { col = ${V('#1b3f8a')}; float z = stripes(P.y + abs(P.x) * 0.9, 0.05, 0.08); col = mix(col, ${V('#2d6be0')}, z * 0.5); }
      if (LY(${L.SHIRT}.)) col = ${V('#f4f4f0')};
      if (LY(${L.BUTTON}.)) { col = ${V('#d0d4dc')}; cMetal = 1.0; cRough = 0.25; det = 0.3; }`,
    bottom: `col = ${V('#2a4a86')}; if (LY(${L.BELT}.)) col = ${V('#18326a')}; if (LY(${L.BUCKLE}.)) { col = ${V('#d0d4dc')}; cMetal = 1.0; cRough = 0.3; }
      col = mix(col, ${V('#e8e6de')}, smoothstep(0.42, 0.40, P.y) * 0.85);   // белые обмотки на голенях
      if (P.y < 0.42) col *= 0.85 + 0.15 * stripes(P.y + P.x * 0.3, 0.035, 0.12);`,
    shoes: `col = ${V('#3a2a1a')}; if (LY(${L.SOLE}.)) col = ${V('#1a120c')};`,
  },
  // Клык: чёрный фрак с алым жилетом (узор дамаск), белая рубашка, золото
  fang: { cut: 0, tie: false,
    top: `
      vec3 blk = ${V('#121014')};
      col = blk; cRough = 0.55;
      if (LY(${L.JACKET}.) || LY(${L.SLEEVE}.)) { col = blk * (0.85 + 0.3 * stripes(P.x, 0.012, 0.08)); }
      if (LY(${L.SLEEVE}.)) col = mix(col, ${V('#7a0a10')}, smoothstep(0.43, 0.44, abs(P.x)));
      if (LY(${L.VEST}.)) { float d = vnoise(vec3(P.x * 90.0, P.y * 60.0, 0.0)); col = mix(${V('#6a0610')}, ${V('#b01020')}, smoothstep(0.45, 0.6, d)); cRough = 0.4; }
      if (LY(${L.SHIRT}.)) col = ${V('#efe8e0')};
      if (LY(${L.BUTTON}.)) { col = ${V('#e0b030')}; cMetal = 1.0; cRough = 0.25; det = 0.2; }`,
    bottom: `col = ${V('#141216')}; if (LY(${L.BELT}.)) col = ${V('#0a0a0a')}; if (LY(${L.BUCKLE}.)) { col = ${V('#e0b030')}; cMetal = 1.0; cRough = 0.25; }`,
    shoes: `col = ${V('#0c0c0e')}; cRough = 0.2; if (LY(${L.SOLE}.)) col = ${V('#050505')};`,
  },
  // Жабоед: лягушачья кожа, светлое брюхо, фиолетовые штаны
  frog: { cut: 0.97, tie: false, buttons: false, frog: true, cinch: { y: 1.0, h: 0.1, rx: 0.165, rz: 0.13, cz: 0.012 },
    top: `
      det = 0.0; col = texel.rgb * 1.15; cRough = 0.35;
      if (LY(${L.VEST}.) || LY(${L.SHIRT}.) || LY(${L.BUTTON}.)) { float sp = vnoise(P * 140.0); col = mix(${V('#cfe08a')}, ${V('#e8eeb0')}, sp); cRough = 0.45; }
      if (LY(${L.SLEEVE}.)) col *= 0.9;`,
    bottom: `col = ${V('#3a1a52')}; if (LY(${L.BELT}.)) col = ${V('#9be04a')}; if (LY(${L.BUCKLE}.)) col = ${V('#d8f070')};
      col = mix(col, ${V('#9be04a')}, band(abs(abs(P.x) - 0.17), 0.0, 0.012) * step(0.25, P.y));`,
    shoes: `det = 0.0; col = texel.rgb; if (LY(${L.SOLE}.)) col = ${V('#d8e890')};`,
  },
  // Языкан: жёлтый ниндзя-ги, чёрная поддёвка, чёрные обмотки
  tongue: { cut: 0.9, tie: false, buttons: false, cinch: { y: 1.03, h: 0.12, rx: 0.165, rz: 0.13, cz: 0.012 },
    top: `
      vec3 yel = ${V('#f0b800')}, blk = ${V('#151210')};
      col = yel;
      if (LY(${L.JACKET}.)) col = mix(yel, blk, band(P.y, 0.93, 0.03));
      if (LY(${L.SLEEVE}.)) { float d = abs(P.x); col = mix(yel, blk, smoothstep(0.37, 0.38, d) * (0.55 + 0.45 * stripes(d + P.y * 0.4, 0.022, 0.25))); }
      if (LY(${L.VEST}.) || LY(${L.SHIRT}.)) { col = blk; det = 0.6; }`,
    bottom: `col = ${V('#1c1814')}; if (LY(${L.BELT}.) || LY(${L.BUCKLE}.)) col = ${V('#c0392b')};`,
    shoes: `col = ${V('#1a1410')}; if (LY(${L.SOLE}.)) col = ${V('#0a0806')};`,
  },
  // Крысачел: синий костюм в тонкую полоску
  rat: { cut: 0.78, tie: false,
    top: `
      vec3 blu = ${V('#2a56c4')};
      col = blu * (0.88 + 0.35 * stripes(P.x, 0.022, 0.06));
      if (LY(${L.VEST}.)) col = ${V('#1a2f78')};
      if (LY(${L.SHIRT}.)) col = ${V('#f2f2ee')};
      if (LY(${L.BUTTON}.)) { col = ${V('#c8ccd4')}; cMetal = 1.0; cRough = 0.3; det = 0.3; }`,
    bottom: `col = ${V('#2852b8')} * (0.88 + 0.35 * stripes(P.x + sign(P.x) * P.y * 0.03, 0.022, 0.06)); if (LY(${L.BELT}.)) col = ${V('#141414')}; if (LY(${L.BUCKLE}.)) { col = ${V('#d0d4dc')}; cMetal = 1.0; }`,
    shoes: `col = ${V('#141414')}; cRough = 0.15;`,
  },
  // Бабка: вязаная кофта, блузка в горошек
  babka: { cut: 0.86, tie: false,
    top: `
      vec3 plum = ${V('#6a2f4c')};
      float knit = stripes(P.y, 0.012, 0.35) * 0.5 + stripes(abs(P.x) + P.y * 0.1, 0.03, 0.18) * 0.5;
      col = plum * (0.82 + 0.3 * knit); det = 0.5; cRough = 0.95;
      if (LY(${L.JACKET}.)) col = mix(col, ${V('#d8c8a0')}, band(P.y, 0.885, 0.018));
      if (LY(${L.SLEEVE}.)) col = mix(col, ${V('#d8c8a0')}, smoothstep(0.415, 0.425, abs(P.x)));
      if (LY(${L.VEST}.) || LY(${L.SHIRT}.)) { col = ${V('#efe6d0')}; vec2 q = fract(vec2(P.x, P.y) * 55.0) - 0.5; col = mix(col, ${V('#3a5aa0')}, 1.0 - smoothstep(0.18, 0.24, length(q))); det = 0.6; cRough = 0.8; }
      if (LY(${L.BUTTON}.)) { col = ${V('#6a4020')}; cRough = 0.4; det = 0.3; }`,
    bottom: `col = ${V('#5a4438')}; det = 0.4;`,
    shoes: `col = ${V('#2a1c14')};`,
  },
  // Говновоз: оранжевая спецовка со светоотражающими полосами, зелёный комбинезон, резиновые сапоги
  poo: { cut: 0.92, tie: false, buttons: false,
    top: `
      vec3 org = ${V('#f07a18')}, refl = ${V('#d8dce0')};
      col = org;
      float r = 0.0;
      if (LY(${L.JACKET}.)) r = band(P.y, 1.16, 0.016) + band(P.y, 1.26, 0.016) + band(abs(P.x), 0.1, 0.012) * step(1.27, P.y) * step(0.0, P.z);
      if (LY(${L.SLEEVE}.)) r = band(abs(P.x), 0.36, 0.014);
      col = mix(col, refl, clamp(r, 0.0, 1.0));
      if (r > 0.5) { cRough = 0.2; cMetal = 0.6; cEmis = refl * 0.12; det = 0.2; }
      if (LY(${L.VEST}.)) col = ${V('#3c4a36')};
      if (LY(${L.SHIRT}.)) col = ${V('#5a6a7a')};`,
    bottom: `col = ${V('#3c4a36')}; float r = band(P.y, 0.48, 0.016);
      col = mix(col, ${V('#d8dce0')}, r); if (r > 0.5) { cEmis = vec3(0.1); cMetal = 0.6; cRough = 0.2; }
      if (LY(${L.BELT}.)) col = ${V('#1a1a1a')}; if (LY(${L.BUCKLE}.)) col = ${V('#888')};`,
    shoes: `col = ${V('#1e3a1e')}; cRough = 0.18; det = 0.3; if (LY(${L.SOLE}.)) col = ${V('#141414')};`,
  },
  // Толстяк: белый смокинг, чёрный жилет, золото; живот — раздутой геометрией
  fat: { cut: 0, tie: true,
    inflate: { side: 1.6, depth: 1.7, belly: 0.2, thigh: 1.45, arm: 1.35 },
    top: `
      col = ${V('#f0ece2')};
      if (LY(${L.VEST}.)) { col = ${V('#18161a')}; cRough = 0.35; }
      if (LY(${L.SHIRT}.)) col = ${V('#faf8f4')};
      if (LY(${L.TIE}.)) col = ${V('#101010')};
      if (LY(${L.BUTTON}.)) { col = ${V('#e8b830')}; cMetal = 1.0; cRough = 0.2; det = 0.2; }`,
    bottom: `col = ${V('#26365e')}; if (LY(${L.BELT}.)) col = ${V('#141414')}; if (LY(${L.BUCKLE}.)) { col = ${V('#e8b830')}; cMetal = 1.0; cRough = 0.2; }`,
    shoes: `col = ${V('#ecebe8')}; cRough = 0.25; if (LY(${L.SOLE}.)) col = ${V('#222')};`,
  },
};
