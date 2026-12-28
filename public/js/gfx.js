// Графика «под Mortal Kombat»: общий свет бойцов (контровой свет, кожа с подповерхностным рассеянием, поры),
// карта окружения арены (PMREM из простой сцены-градиента с яркими пятнами огня/неона/луны),
// контактная тень под ногами. Всё создаётся один раз и переиспользуется — без лишних draw calls.
import * as THREE from 'three';

// ---- общие uniforms бойцов (меняются при смене арены, программы шейдеров не пересобираются) ----
export const FL = {
  rimCol: { value: new THREE.Color('#9ab0ff').multiplyScalar(0.5) },   // цвет контрового света по силуэту
  sss: { value: new THREE.Color(0.5, 0.15, 0.08) },                    // красноватый «терминатор» кожи
};

// мелкий рельеф кожи (поры) — одна общая текстура
let _pores = null;
function poresTex() {
  if (_pores) return _pores;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {   // поры — тёмные точки, складочки — светлые штрихи
    const x = Math.random() * S, y = Math.random() * S, r = 0.6 + Math.random() * 1.3;
    g.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.22})`;
    for (const dx of [0, S, -S]) for (const dy of [0, S, -S]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    g.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.08})`; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 3); g.stroke();
  }
  _pores = new THREE.CanvasTexture(c);
  _pores.wrapS = _pores.wrapT = THREE.RepeatWrapping; _pores.repeat.set(7, 7);
  _pores.colorSpace = THREE.NoColorSpace; _pores.anisotropy = 4;
  return _pores;
}

// кусок шейдера: контровой свет по силуэту (сильнее сверху), смешан с цветом поверхности
const RIM_GLSL = `
#ifdef FX_RIM
{ vec3 vv = normalize( vViewPosition );
  float fr = 1.0 - saturate( dot( normal, vv ) ); fr = fr * fr * fr;
  float up = saturate( normal.y * 0.6 + 0.55 );
  totalEmissiveRadiance += fxRimCol * fr * up * mix( vec3( 0.8 ), diffuseColor.rgb, 0.5 ); }
#endif`;
// освещение кожи: «обёрнутый» диффуз — у границы света и тени красноватое рассеяние (только в диффуз, не в блик)
const SSS_LINE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const SSS_GLSL = SSS_LINE + `
	#ifdef FX_SSS
	{ float fxNL = dot( geometryNormal, directLight.direction );
	  float fxWrap = saturate( ( fxNL + 0.5 ) / 1.5 );
	  reflectedLight.directDiffuse += fxSss * max( fxWrap - dotNL, 0.0 ) * directLight.color * diffuseBRDF; }
	#endif`;
if (!THREE.ShaderChunk.lights_physical_pars_fragment.includes(SSS_LINE)) console.warn('gfx: SSS patch not applied');
const PHYS_LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment.replace(SSS_LINE, SSS_GLSL);
// поры поверх основной карты нормалей (в three bump игнорируется, если есть normalMap)
const BUMP_EXTRA = `
#if defined( USE_BUMPMAP ) && ( defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_NORMALMAP_OBJECTSPACE ) )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`;

const _done = new WeakSet();
// доработать материал бойца: kind = 'skin' | 'other'
export function enhanceMaterial(m, kind = 'other') {
  if (!m || !m.isMeshStandardMaterial || _done.has(m)) return m;
  if (m.blending !== THREE.NormalBlending || m.toneMapped === false || m.userData.noFx) return m;
  _done.add(m);
  const skin = kind === 'skin';
  m.defines = Object.assign({}, m.defines, { FX_RIM: '' }, skin ? { FX_SSS: '' } : {});
  if (skin) {
    if (!m.bumpMap) { m.bumpMap = poresTex(); m.bumpScale = 0.55; }
    if (m.isMeshPhysicalMaterial) { m.sheen = Math.min(m.sheen, 0.12); }
    m.roughness = Math.min(m.roughness, 0.52);
  }
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  const hadCustom = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey');
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.fxRimCol = FL.rimCol; sh.uniforms.fxSss = FL.sss;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fxRimCol; uniform vec3 fxSss;')
      .replace('#include <lights_physical_pars_fragment>', PHYS_LIGHTS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP_EXTRA)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + RIM_GLSL);
  };
  const base = hadCustom ? prevKey.call(m) : (prev ? prev.toString() : '');
  m.customProgramCacheKey = () => base + '|fx' + (skin ? 's' : 'o');
  m.needsUpdate = true;
  return m;
}

// ---- контактная тень (мягкое пятно под ногами), общая геометрия/текстура ----
let _blobG = null, _blobM = null;
export function makeBlob() {
  if (!_blobG) {
    _blobG = new THREE.PlaneGeometry(1, 1); _blobG.rotateX(-Math.PI / 2);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    _blobM = new THREE.MeshBasicMaterial({ map: t, color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  const m = new THREE.Mesh(_blobG, _blobM.clone());   // своя прозрачность у каждого бойца, программа общая
  m.renderOrder = 1; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
  m.layers.set(1);   // не попадает в отражение воды
  return m;
}

// ---- карта окружения арены ----
// pal: { top, hor, bot — цвета неба/горизонта/земли (уже «яркость»), spots: [[цвет, яркость, x, y, z, размер]] }
export function makeEnv(renderer, pal) {
  const sc = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(pal.top) }, hor: { value: new THREE.Color(pal.hor) }, bot: { value: new THREE.Color(pal.bot) }, k: { value: pal.k || 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, hor, bot; uniform float k; varying vec3 vP;
      void main(){ float h = normalize(vP).y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, bot, pow(-h, 0.35));
        gl_FragColor = vec4(c * k, 1.0); }`,
  }));
  sc.add(sky);
  const geo = new THREE.SphereGeometry(1, 16, 8);
  for (const [col, k, x, y, z, s] of pal.spots || []) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) }));
    m.position.set(x, y, z); m.scale.setScalar(s || 3); sc.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(sc, 0.03, 0.1, 100);
  pm.dispose();
  sky.geometry.dispose(); sky.material.dispose(); geo.dispose();
  sc.traverse(o => { if (o.material) o.material.dispose(); });
  return rt;
}
