// Набор арен и переключатель: сервер выбирает арену на матч (поле state.arena),
// клиент перестраивает сцену, освобождая память старой арены.
// ArenaHost повторяет интерфейс buildArena (update, key, waterEvery, onJet, onThunder),
// поэтому main.js работает с ним как с одной ареной.
import * as THREE from 'three';
import { buildArena } from './arena.js';
import { buildPit } from './arena_pit.js';
import { buildJunk } from './arena_junk.js';
import { buildForest } from './arena_forest.js';
import { disposeTree } from './arena_util.js';
import { makeEnv, FL } from './gfx.js';

// env — карта окружения для отражений и мягкого заполняющего света (gfx.makeEnv): небо/горизонт/земля и яркие пятна
// [цвет, яркость, x, y, z, размер]; i — scene.environmentIntensity; rim — контровой свет на силуэтах бойцов
export const ARENAS = [
  { id: 'temple', name: 'Кровавый двор', build: buildArena,
    env: { top: '#140a16', hor: '#2a1420', bot: '#100a0c', i: 0.3, hemiK: 0.55,
      spots: [['#ff7a30', 8, -14, 3, -2, 3], ['#ff7a30', 8, 14, 3, -2, 3], ['#ff3010', 3, 0, 4, -20, 4], ['#c8c0ff', 3, -12, 30, -40, 6], ['#ffe0c0', 2.2, 10, 25, 25, 12]] },
    rim: '#a8b4ff', rimK: 0.55 },
  { id: 'pit', name: 'Яма', build: buildPit,
    env: { top: '#0e1630', hor: '#2c3a5c', bot: '#120c0c', i: 0.3, hemiK: 0.55,
      spots: [['#ff8a40', 8, -13, 4, -3, 3], ['#ff8a40', 8, 13, 4, -3, 3], ['#ff2a10', 7, 0, -12, -25, 10], ['#dde6ff', 4, 8, 28, -40, 7], ['#c0d0ff', 2, -10, 25, 25, 12]] },
    rim: '#ffb080', rimK: 0.5 },
  { id: 'junk', name: 'Двор говновоза', build: buildJunk,
    env: { top: '#120c1c', hor: '#2e2234', bot: '#0e0c10', i: 0.32, hemiK: 0.6,
      spots: [['#ff2ad0', 7, -4, 6, -20, 4], ['#2af0ff', 7, 14, 5, -18, 4], ['#ff7a30', 7, -14, 2, -4, 2.5], ['#ffe0a0', 5, 3, 16, -6, 3], ['#d0c8ff', 2, 0, 25, 25, 12]] },
    rim: '#90f0ff', rimK: 0.5 },
  { id: 'forest', name: 'Лес мёртвых', build: buildForest,
    env: { top: '#0c1418', hor: '#1a2a24', bot: '#0a0c08', i: 0.3, hemiK: 0.45,
      spots: [['#e8f4ff', 5, 4, 24, -40, 7], ['#5aff6a', 3, 0, 2, -14, 4], ['#d0d8e0', 2, -10, 25, 25, 12]] },
    rim: '#d0e4ff', rimK: 0.5 },
];
const KEEP = 'temple';   // храм не выгружаем (лобби, и у воды свой буфер отражения без dispose)

export class ArenaHost {
  // opts.forced — арена из ?arena= (не меняется сервером), opts.canCycle() — можно ли листать клавишей N
  constructor(scene, opts = {}) {
    this.scene = scene; this.opts = opts;
    this.cur = null; this.id = null; this.cache = {};
    this._we = 1; this._onJet = null; this._onThunder = null; this._round = -1;
    this.forced = ARENAS.some(a => a.id === opts.forced) ? opts.forced : null;
    this.set(this.forced || KEEP);
    this.label = document.createElement('div');
    this.label.style.cssText = 'position:fixed;left:0;right:0;top:19%;text-align:center;pointer-events:none;z-index:5;opacity:0;transition:opacity .5s;font-family:Impact,"Arial Black",sans-serif;letter-spacing:6px;color:#e8d9c0;font-size:34px;text-shadow:0 0 18px #900,3px 3px 0 #000;text-transform:uppercase';
    document.body.appendChild(this.label);
    addEventListener('keydown', e => {
      if (e.code !== 'KeyN' || e.repeat || !(opts.canCycle && opts.canCycle())) return;
      const i = ARENAS.findIndex(a => a.id === this.id);
      this.forced = ARENAS[(i + 1) % ARENAS.length].id;
      this.set(this.forced); this.showName();
    });
  }
  get key() { return this.cur.key; }
  get waterEvery() { return this._we; }
  set waterEvery(v) { this._we = v; if (this.cur) this.cur.waterEvery = v; }
  get onJet() { return this._onJet; }
  set onJet(f) { this._onJet = f; if (this.cur) this.cur.onJet = f; }
  get onThunder() { return this._onThunder; }
  set onThunder(f) { this._onThunder = f; if (this.cur) this.cur.onThunder = f; }
  get name() { const d = ARENAS.find(a => a.id === this.id); return d ? d.name : ''; }

  set(id) {
    const def = ARENAS.find(a => a.id === id) || ARENAS[0];
    if (def.id === this.id) return;
    if (this.cur) {
      this.scene.remove(this.cur.root);
      if (this.id === KEEP) this.cache[KEEP] = this.cur;
      else { disposeTree(this.cur.root); this.cur.dispose && this.cur.dispose(); if (this.cur.envRT) this.cur.envRT.dispose(); }
    }
    let A = this.cache[def.id];
    if (!A) {
      const root = new THREE.Group(); root.name = 'arena:' + def.id;
      A = def.build(root); A.root = root; A.bg = root.background; A.fog = root.fog;
      if (this.opts.renderer && def.env) {
        try { A.envRT = makeEnv(this.opts.renderer, def.env); } catch (e) { console.warn('env', e); }
        // рассеянный свет теперь частично даёт карта окружения — плоскую «полусферу» ослабляем (контрастнее, объёмнее)
        if (A.envRT && def.env.hemiK) root.traverse(o => { if (o.isHemisphereLight) { o.intensity *= def.env.hemiK; o.userData.base = o.intensity; } });
      }
    }
    this.scene.add(A.root);
    this.scene.background = A.bg; this.scene.fog = A.fog;
    if (A.envRT) { this.scene.environment = A.envRT.texture; this.scene.environmentIntensity = def.env.i; }
    if (def.rim) FL.rimCol.value.set(def.rim).multiplyScalar(def.rimK);
    A.waterEvery = this._we; A.onJet = this._onJet; A.onThunder = this._onThunder;
    this.cur = A; this.id = def.id;
    // материалы бойцов пересобираются под новый туман/свет автоматически (три.js сравнивает параметры программы)
  }
  update(t, dt) { this.cur.update(t, dt); }

  // вызывается на каждое состояние сервера
  sync(s) {
    const inLobby = document.getElementById('lobby').style.display !== 'none';
    if (!inLobby && !this.forced && s.arena && s.arena !== this.id) this.set(s.arena);
    if (!inLobby && s.phase === 'intro' && s.round !== this._round) this.showName();
    this._round = s.round;
  }
  showName() {
    clearTimeout(this._tm);
    this.label.textContent = 'Арена: ' + this.name;
    this.label.style.opacity = 1;
    this._tm = setTimeout(() => { this.label.style.opacity = 0; }, 2600);
  }
}
