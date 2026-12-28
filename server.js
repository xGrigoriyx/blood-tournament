// «Кровавый турнир» — онлайн-файтинг один на один (3D-версия)
// Запуск: npm install && npm start  → http://localhost:3000

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(require('compression')());   // gzip для js/json — загрузка быстрее
// модели, звуки и картинки кешируются браузером, код проверяется на обновления
app.use(express.static(__dirname + '/public', { setHeaders: (res, path) => { if (/\.(glb|mp3|m4a|jpg|png|webp)$/.test(path)) res.setHeader('Cache-Control', 'public, max-age=86400'); } }));
app.use('/three', express.static(__dirname + '/node_modules/three', { maxAge: '30d', immutable: true }));

// ---------- Мир (1 единица = 1 см) ----------
const STAGE_W = 1000;
const GRAVITY = 2800;
const WALK = 260, WALK_BACK = 190;
const JUMP_V = 1000, JUMP_VX = 310;
const MAX_HP = 100;
const ROUND_TIME = 90;
const WINS_NEEDED = 2;
const BODY_W = 34;
const TICK = 60, SEND_EVERY = 1;
const FB_HP = 30, FB_DMG = 30;

// ---------- Бойцы ----------
const CHARS = {
  ded:    { name: 'Дед Гром',  color: '#3fa9f5', s1: 'bolt',   s2: 'teleport',
            d1: 'Молния через всю сцену', d2: 'Телепорт за спину' },
  fang:   { name: 'Клык',      color: '#d03a2b', s1: 'bite',   s2: 'claw',
            d1: 'Рывок-укус, лечит себя', d2: 'Когти вверх — подбрасывают' },
  hair:   { name: 'Патлатый',  color: '#2fb565', s1: 'scream', s2: 'whirl',
            d1: 'Звуковая волна', d2: 'Вихрь волос — 3 удара' },
  frog:   { name: 'Жабоед',    color: '#9b4fc0', s1: 'tongue', s2: 'leap',
            d1: 'Язык-аркан тянет к себе', d2: 'Прыжок-плюх сверху' },
  tongue: { name: 'Языкан',    color: '#e6b800', s1: 'spit',   s2: 'whip',
            d1: 'Плевок дугой', d2: 'Язык-кнут издалека' },
  ball:   { name: 'Бомбардир', color: '#e88fb4', s1: 'ball',   s2: 'slide',
            d1: 'Мяч с рикошетом', d2: 'Подкат в ноги' },
  poo:    { name: 'Говновоз',  color: '#8a5a2a', s1: 'hose',   s2: 'stink',
            d1: 'Шланг: струя какашек', d2: 'Вонючее облако — оглушает' },
  rat:    { name: 'Крысачел',  color: '#3a6ad0', s1: 'cheese', s2: 'rats',
            d1: 'Бросок сыра', d2: 'Крысиная стая по полу (блок — сидя)' },
  babka:  { name: 'Бабка',     color: '#e0302a', s1: 'cane',   s2: 'knees',
            d1: 'Бросок трости — летит и возвращается', d2: 'Удар тростью по коленям — враг падает на колени (блок — сидя)' },
  fat:    { name: 'Толстяк',   color: '#f0a030', s1: 'belly',  s2: 'buttslam',
            d1: 'Таран пузом — сносит с ног', d2: 'Прыжок и удар задом — волна по полу' },
};

// ---------- Приёмы ----------
// st — начало удара, hits — окна попадания [с, по, урон], end — конец приёма (мс)
// lvl: high (пролетает над присевшим), mid, low (блок только сидя), over (блок только стоя)
const M = (o) => {
  if (!o.hits && o.dmg) o.hits = [[o.st, o.st + o.ac, o.dmg]];
  if (!o.end) o.end = o.st + (o.ac || 0) + (o.rc || 0);
  o.hitEnd = o.hits ? o.hits[o.hits.length - 1][1] : o.st;
  return o;
};
const MOVES = {
  jab:   M({ st: 60,  ac: 80,  rc: 190, dmg: 4,  rng: 82,  lvl: 'high', stun: 300, push: 110, chain: { p: 'cross', k: 'knee' } }),
  cross: M({ st: 80,  ac: 80,  rc: 230, dmg: 6,  rng: 88,  lvl: 'high', stun: 330, push: 150, chain: { k: 'kfin', dp: 'upper' } }),
  kfin:  M({ st: 120, ac: 100, rc: 400, dmg: 9,  rng: 108, lvl: 'mid',  knock: true, push: 330, ender: 'ТРОЙКА' }),
  knee:  M({ st: 90,  ac: 90,  rc: 320, dmg: 7,  rng: 72,  lvl: 'mid',  stun: 450, push: 70, chain: { p: 'upper' } }),
  kick:  M({ st: 110, ac: 100, rc: 290, dmg: 7,  rng: 108, lvl: 'mid',  stun: 330, push: 190, chain: { k: 'kick2', p: 'elbow' } }),
  kick2: M({ st: 110, ac: 100, rc: 320, dmg: 7,  rng: 110, lvl: 'mid',  stun: 340, push: 170, chain: { k: 'spin' } }),
  spin:  M({ st: 160, ac: 110, rc: 440, dmg: 11, rng: 115, lvl: 'high', knock: true, push: 380, ender: 'ВЕРТУШКА' }),
  elbow: M({ st: 90,  ac: 90,  rc: 300, dmg: 7,  rng: 78,  lvl: 'mid',  stun: 430, push: 100, chain: { p: 'upper' } }),
  upper: M({ st: 130, ac: 110, rc: 430, dmg: 12, rng: 84,  lvl: 'mid',  launch: true, push: 150, ender: 'РАКЕТА' }),
  sweep: M({ st: 110, ac: 110, rc: 380, dmg: 7,  rng: 118, lvl: 'low',  knock: true, sweep: true, push: 90 }),
  rh:    M({ st: 170, ac: 110, rc: 420, dmg: 12, rng: 120, lvl: 'high', knock: true, push: 430 }),
  over:  M({ st: 230, ac: 90,  rc: 330, dmg: 9,  rng: 88,  lvl: 'over', stun: 520, push: 140 }),
  jpunch:M({ st: 50,  ac: 230, rc: 90,  dmg: 6,  rng: 80,  lvl: 'over', stun: 380, push: 120, air: true }),
  jkick: M({ st: 70,  ac: 270, rc: 110, dmg: 9,  rng: 104, lvl: 'over', stun: 420, push: 200, air: true }),
  grab:  M({ st: 80,  ac: 70,  rc: 420 }),
  throw: M({ st: 0, end: 900 }),
  thrown:M({ st: 0, end: 900 }),
  fb:    M({ st: 380, ac: 160, rc: 600, rng: 135, vel: [0, 380, 520] }),
  // ---- спецприёмы ----
  bolt:    M({ st: 260, end: 600, cd: 2600 }),
  scream:  M({ st: 260, end: 620, cd: 2600 }),
  spit:    M({ st: 260, end: 600, cd: 2600 }),
  ball:    M({ st: 260, end: 600, cd: 2600 }),
  laser:   M({ st: 240, end: 620, cd: 3600 }),
  cheese:  M({ st: 240, end: 600, cd: 2600 }),
  hose:    M({ st: 200, end: 860, cd: 3400 }),
  stink:   M({ st: 260, end: 640, cd: 4200 }),
  receipts:M({ st: 220, end: 640, cd: 5500 }),
  rats:    M({ st: 200, end: 560, cd: 3200 }),
  hat:     M({ st: 260, end: 680, cd: 4500 }),
  cane:    M({ st: 240, end: 640, cd: 3000 }),
  knees:   M({ st: 160, hits: [[160, 300, 8]], end: 640, rng: 125, lvl: 'low', kneel: 1000, push: 50, vel: [80, 260, 320], cd: 3800 }),
  tongue:  M({ st: 260, end: 700, cd: 2600 }),
  bite:    M({ st: 60, hits: [[60, 360, 12]], end: 560, rng: 75, lvl: 'mid', stun: 420, push: 220, vel: [60, 360, 1050], heal: 5, cd: 2600 }),
  teleport:M({ st: 200, end: 640, cd: 3200 }),
  claw:    M({ st: 80, hits: [[80, 240, 10]], end: 680, rng: 88, lvl: 'mid', launch: true, push: 140, hop: 520, cd: 3200 }),
  whirl:   M({ st: 120, hits: [[120, 200, 4], [280, 360, 4], [440, 520, 5]], end: 760, rng: 102, lvl: 'mid', stun: 320, push: 90, vel: [100, 520, 200], cd: 3200 }),
  leap:    M({ st: 140, end: 2000, cd: 3200 }),
  whip:    M({ st: 220, hits: [[220, 330, 8]], end: 680, rng: 285, lvl: 'mid', stun: 520, push: 200, cd: 3200 }),
  belly:   M({ st: 140, hits: [[140, 440, 11]], end: 760, rng: 85, lvl: 'mid', knock: true, push: 460, vel: [80, 440, 720], cd: 3000 }),
  buttslam: M({ st: 180, end: 2000, cd: 3600 }),
  slide:   M({ st: 80, hits: [[80, 430, 10]], end: 720, rng: 80, lvl: 'low', knock: true, sweep: true, push: 220, vel: [60, 430, 760], cd: 3200 }),
};
// арены (клиент: public/js/arenas.js); на каждый матч — следующая из перемешанного круга
const ARENAS = ['temple', 'pit', 'junk', 'forest'];
const FB_LEN = 6500;   // длительность постановки смертельного удара (мс)
const NORMALS = new Set(['jab', 'cross', 'kfin', 'knee', 'kick', 'kick2', 'spin', 'elbow', 'upper', 'sweep', 'rh', 'over']);

// ---------- Комната: свой бой, своя очередь (общая арена или тренировка) ----------
function createRoom(roomName, opts = {}) {
const TRAINING = !!opts.training;
let interval = null;
const emit = (ev, d) => io.to(roomName).emit(ev, d);
let players = {};      // все подключённые, кто вошёл
let queue = [];        // очередь id: первые двое дерутся
let fighters = [];     // [id, id] текущий бой
let match = null;
let projectiles = [];
let projId = 1;
let botN = 0;
let arenaBag = [];     // перемешанный круг арен: все по разу, затем новый круг
function nextArena() {
  if (process.env.TEST_ARENA) return process.env.TEST_ARENA;
  if (!arenaBag.length) arenaBag = ARENAS.slice().sort(() => Math.random() - 0.5);
  return arenaBag.shift();
}

const T0 = Date.now(), SLOW = +process.env.TEST_SLOW || 1;
function now() { return SLOW === 1 ? Date.now() : T0 + (Date.now() - T0) / SLOW; }

function newFighterState(p, side) {
  Object.assign(p, {
    x: side < 0 ? 330 : 670, y: 0, vx: 0, vy: 0, facing: side < 0 ? 1 : -1,
    hp: +process.env.TEST_HP || MAX_HP, action: null, actionT: 0, hitIdx: 0, connected: false, buf: null, hopped: false,
    stunUntil: 0, downUntil: 0, blockUntil: 0, invulnUntil: 0, airHit: false, juggle: 0,
    cd1: 0, cd2: 0, cd3: 0, dizzy: false, dead: false, hidden: false, crouch: false, blocking: false,
    dash: 0, dashDir: 0, combo: 0, comboDmg: 0, react: null, reactT: 0, dirHist: [],
    leaping: false, fbCd: 0,
  });
  if (p.meter === undefined) p.meter = 0;
  if (p.bot && process.env.TEST_BOTWEAK) p.hp = 4;
}

// ---------- Матч ----------
function startMatchIfPossible() {
  if (match || queue.length < 2) return;
  fighters = [queue[0], queue[1]];
  const [a, b] = fighters.map(id => players[id]);
  a.wins = process.env.TEST_FINISH ? 1 : 0; b.wins = a.wins; a.meter = 0; b.meter = 0; a.fbUsed = false; b.fbUsed = false;
  match = { round: 0, phase: 'intro', phaseUntil: 0, timer: ROUND_TIME, winner: null, roundWinner: null, finisher: null, cine: null, freezeUntil: 0, arena: nextArena() };
  startRound();
  emit('feed', `⚔️ Бой: ${a.name} против ${b.name}`);
}

function startRound() {
  const [a, b] = fighters.map(id => players[id]);
  match.round++;
  newFighterState(a, -1); newFighterState(b, 1);
  projectiles = [];
  match.phase = 'intro';
  match.phaseUntil = now() + 3000;
  match.timer = ROUND_TIME;
  match.roundWinner = null;
  match.cine = null;
  const last = a.wins === 1 && b.wins === 1;
  emit('announce', { text: last ? 'ПОСЛЕДНИЙ РАУНД' : `РАУНД ${match.round}`, sub: 'В БОЙ!', say: last ? 'Последний раунд. В бой!' : `Раунд ${match.round}. В бой!`, kind: 'round' });
}

function endRound(winnerId, reason) {
  const w = players[winnerId], l = players[fighters.find(id => id !== winnerId)];
  match.roundWinner = winnerId;
  w.wins++;
  const flawless = w.hp >= MAX_HP && reason === 'ko';
  if (w.wins >= WINS_NEEDED && reason === 'ko') {
    match.phase = 'finish';
    match.phaseUntil = now() + 6000;
    l.dead = false; l.dizzy = true; l.hp = 1; l.action = null; l.downUntil = 0; l.stunUntil = 0; l.vx = 0; l.airHit = false;
    emit('announce', { text: 'ДОБИВАЙ ЕГО!', sub: `${w.name}: жми I или O`, say: 'Добивай его!', kind: 'finish' });
  } else if (w.wins >= WINS_NEEDED) {
    finishMatch(winnerId, false);
  } else {
    match.phase = 'roundEnd';
    match.phaseUntil = now() + 3200;
    emit('announce', { text: flawless ? 'БЕЗУПРЕЧНАЯ ПОБЕДА' : `${w.name} ПОБЕЖДАЕТ`, sub: reason === 'time' ? 'по времени' : '',
      say: flawless ? 'Безупречная победа!' : `${w.name} побеждает`, kind: 'win' });
  }
}

function finishMatch(winnerId, fatality) {
  const w = players[winnerId];
  match.phase = 'matchEnd';
  match.winner = winnerId;
  match.phaseUntil = now() + (fatality ? 5600 : 4200);
  if (!fatality) emit('announce', { text: `${w.name} ПОБЕДИЛ`, sub: 'без добивания', say: `${w.name} победил`, kind: 'win' });
  w.score = (w.score || 0) + 1;
  emit('feed', `🏆 ${w.name} выиграл бой${fatality ? ' с добиванием!' : ''}`);
}

function afterMatch() {
  const loser = fighters.find(id => id !== match.winner);
  if (loser && queue.includes(loser)) { queue = queue.filter(id => id !== loser); queue.push(loser); }
  if (match.winner && queue.includes(match.winner)) { queue = queue.filter(id => id !== match.winner); queue.unshift(match.winner); }
  match = null; fighters = []; projectiles = [];
  // бот уходит, если людей уже двое или людей не осталось
  const humans = queue.filter(id => players[id] && !players[id].bot).length;
  if (humans >= 2 || humans === 0) for (const id of queue.filter(id => players[id] && players[id].bot)) removeBot(id);
  startMatchIfPossible();
}

// ---------- Бой ----------
function opponentOf(p) { return players[fighters.find(id => id !== p.id)]; }
function grounded(p) { return p.y <= 0.01; }
function busy(p, t) { return p.action || t < p.stunUntil || t < p.downUntil || p.dead || p.dizzy || p.airHit || t < p.blockUntil; }
function fwdHeld(p) { return p.facing > 0 ? p.input.r : p.input.l; }
function backHeld(p) { return p.facing > 0 ? p.input.l : p.input.r; }

function startAction(p, type, t) {
  p.action = type; p.actionT = t; p.hitIdx = 0; p.connected = false; p.buf = null; p.leaping = false; p.hopped = false;
}

function canSpecial(p, which, t) {
  if (which === 3 && !CHARS[p.char].s3) return false;
  if (t < (p.specLock || 0)) return false;
  return grounded(p) && t >= (which === 1 ? p.cd1 : which === 2 ? p.cd2 : p.cd3);
}

function motion(p, seq, t) {
  const h = p.dirHist.filter(e => t - e.t < 450).map(e => e.k).join('');
  return h.endsWith(seq);
}

function onAttack(p, btn, t) {
  if (!match || !fighters.includes(p.id)) return;
  const o = opponentOf(p);
  if (match.phase === 'finish') {
    if (p.id !== match.roundWinner || !o || p.dead) return;
    let kind = null;
    if (btn === 's1' || btn === 's3') kind = CHARS[p.char].s1;
    if (btn === 's2') kind = 'sky';
    if (!kind) return;
    // добивание с любого расстояния: победитель встаёт рядом с жертвой
    const want = kind === 'sky' ? 95 : 140;
    let side = Math.sign(p.x - o.x) || -1;
    if (o.x + side * want < 40 || o.x + side * want > STAGE_W - 40) side = -side;
    p.x = o.x + side * want; p.y = 0; p.vy = 0; p.airHit = false; p.stunUntil = 0; p.downUntil = 0; p.blockUntil = 0; p.dash = 0;
    emit('teleport', { id: p.id, x: p.x, quiet: true });
    match.phase = 'fatality';
    match.finisher = { by: p.id, victim: o.id, kind, t };
    match.phaseUntil = t + (kind === 'sky' ? 4400 : kind === 'hose' ? 5600 : 3800);
    p.action = 'fatality'; p.actionT = t; p.vx = 0; p.facing = o.x >= p.x ? 1 : -1;
    emit('fatality', { by: p.id, victim: o.id, kind, x: o.x, name: p.name, char: p.char });
    return;
  }
  if (match.phase !== 'fight' || match.cine) return;

  // пролом комбо: блок во время чужого комбо, стоит полшкалы
  if (btn === 'br') {
    if ((t < p.stunUntil || p.airHit) && !p.dead && p.combo >= 2 && p.meter >= 50 && o) {
      p.meter -= 50;
      p.stunUntil = 0; p.combo = 0; p.comboDmg = 0;
      if (p.airHit) p.vy = Math.min(p.vy, 0);
      o.action = null; o.vx = o.facing * -900; o.vy = 300; o.airHit = true; o.juggle = 9; o.stunUntil = t + 500;
      p.invulnUntil = t + 500;
      emit('breaker', { id: p.id, x: (p.x + o.x) / 2 });
      emit('announce', { text: 'ПРОЛОМ!', sub: '', say: 'Пролом!', kind: 'small' });
    }
    return;
  }

  // буфер для цепочек: жмём во время удара — продолжение комбо
  if (p.action && NORMALS.has(p.action)) {
    if (btn !== 'br' && btn !== 'g') p.buf = { btn, d: !!p.input.d, t };
    return;
  }
  if (busy(p, t)) return;

  if (btn === 'fb') {
    if ((p.fbUsed && !TRAINING) || (p.hp > FB_HP && !TRAINING) || t < p.fbCd || !grounded(p)) return;
    startAction(p, 'fb', t);
    emit('fbStart', { id: p.id });
    return;
  }
  if (btn === 'g') { if (grounded(p)) startAction(p, 'grab', t); return; }

  // ввод движением: ↓→ + J = спецприём 1, ←→ + K = спецприём 2
  if (btn === 'p' && motion(p, '26', t) && canSpecial(p, 1, t)) btn = 's1';
  else if (btn === 'k' && motion(p, '46', t) && canSpecial(p, 2, t)) btn = 's2';

  if (btn === 's1' || btn === 's2' || btn === 's3') {
    const which = btn === 's1' ? 1 : btn === 's2' ? 2 : 3;
    if (!canSpecial(p, which, t)) return;
    startSpecial(p, which, t);
    return;
  }
  if (!grounded(p)) startAction(p, btn === 'p' ? 'jpunch' : 'jkick', t);
  else if (p.input.d) startAction(p, btn === 'p' ? 'upper' : 'sweep', t);
  else if (btn === 'p') startAction(p, fwdHeld(p) ? 'over' : 'jab', t);
  else startAction(p, backHeld(p) ? 'rh' : 'kick', t);
}

function startSpecial(p, which, t) {
  const kind = which === 1 ? CHARS[p.char].s1 : which === 2 ? CHARS[p.char].s2 : CHARS[p.char].s3;
  startAction(p, kind, t);
  p.specLock = t + 1100;
  if (which === 1) p.cd1 = t + MOVES[kind].cd; else if (which === 2) p.cd2 = t + MOVES[kind].cd; else p.cd3 = t + MOVES[kind].cd;
  emit('special', { id: p.id, kind });
}

function blockedBy(att, def, lvl) {
  if (!def.blocking || !grounded(def) || def.dizzy) return false;
  if ((att.x - def.x) * def.facing <= 0) return false;
  if (lvl === 'low' && !def.crouch) return false;
  if (lvl === 'over' && def.crouch) return false;
  return true;
}

function applyHit(att, def, m, t, opts = {}) {
  if (t < def.invulnUntil || def.dead || t < def.downUntil) return false;
  const lvl = opts.lvl || m.lvl || 'mid';
  const blocked = !opts.unblockable && blockedBy(att, def, lvl);
  const inCombo = (t < def.stunUntil || def.airHit) && !blocked;
  if (inCombo) def.combo++; else if (!blocked) { def.combo = 1; def.comboDmg = 0; }
  const scale = blocked ? 0.2 : Math.max(0.45, 1 - 0.11 * (def.combo - 1));
  const dmg = Math.max(1, Math.round((opts.dmg || m.dmg || 5) * scale));
  // броня смертельного удара: урон проходит, но приём не сбивается
  const armored = def.action === 'fb' && t - def.actionT < MOVES.fb.st + 40;
  def.hp = Math.max(TRAINING ? 1 : 0, def.hp - dmg);
  def.lastHitT = t;
  if (!blocked) def.comboDmg += dmg;
  att.meter = Math.min(100, att.meter + dmg * (blocked ? 0.4 : 1.1));
  def.meter = Math.min(100, def.meter + dmg * 0.8);
  const dir = Math.sign(def.x - att.x) || att.facing;
  const push = m.push || 150;
  let react = 'mid';
  if (blocked) {
    def.vx = dir * push * 1.1;
    def.blockUntil = t + 150 + (m.dmg || 5) * 8;
    react = 'block';
  } else if (!armored) {
    def.action = null; def.leaping = false; def.buf = null;
    def.vx = dir * push * 2;
    if (m.launch) {
      def.vy = def.airHit ? 760 : 1000; def.airHit = true; def.juggle = 0; def.stunUntil = t + 2000; react = 'launch';
    } else if (def.airHit) {
      def.juggle++;
      def.vy = Math.max(def.vy, Math.max(120, 600 - def.juggle * 110));
      def.vx = dir * push * 1.2;
      react = m.knock ? 'knock' : 'air';
    } else if (m.kneel && grounded(def)) {   // удар по коленям — падает на колени
      def.vx = dir * push; def.stunUntil = t + m.kneel; react = 'kneel';
    } else if (m.knock) {
      def.vy = m.sweep ? 280 : 480; def.airHit = true; def.juggle = 9; def.stunUntil = t + 2000; react = m.sweep ? 'swept' : 'knock';
    } else {
      def.stunUntil = t + (m.stun || 300) + (def.combo > 1 ? 40 : 0);
      react = lvl === 'high' || lvl === 'over' ? 'high' : lvl === 'low' ? 'low' : 'mid';
      if (!grounded(def)) { def.airHit = true; def.vy = Math.max(def.vy, 320); def.juggle = 3; react = 'air'; }
    }
  }
  def.react = react; def.reactT = t;
  def.lastHitBy = att.id;
  const heavy = dmg >= 9 || !!m.launch || !!m.knock;
  match.freezeUntil = Math.max(match.freezeUntil, t + (blocked ? 40 : heavy ? 110 : 65));
  emit('hit', { x: Math.round((att.x + def.x) / 2), y: Math.round(opts.y || (def.crouch ? 80 : def.y + 135)), dmg, blocked, kind: opts.kind || 'hit',
    id: def.id, by: att.id, ko: def.hp <= 0, heavy, combo: blocked ? 0 : def.combo, cdmg: def.comboDmg, react });
  if (!blocked && m.ender && def.combo >= 3) emit('combo', { id: att.id, name: m.ender });
  if (def.hp <= 0) {
    def.dead = true; def.action = null; def.vy = Math.max(def.vy, 650); def.vx = dir * 380; def.stunUntil = 0; def.airHit = true;
    match.freezeUntil = t + 260;
    endRound(att.id, 'ko');
  }
  return !blocked;
}

function inReach(att, def, range, lvl) {
  const dx = (def.x - att.x) * att.facing;
  if (dx < -10 || dx > range + 22) return false;
  if (Math.abs(att.y - def.y) > 160) return false;
  if (lvl === 'high' && def.crouch && grounded(def)) return false;
  if (lvl === 'low' && !grounded(def)) return false;
  return true;
}

function fireProjectile(p, kind, t) {
  const f = p.facing;
  if (kind === 'bolt') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 60, y: 130, vx: f * 950, vy: 0, dmg: 10, push: 180, w: 40, h: 30, born: t });
  else if (kind === 'scream') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 60, y: 115, vx: f * 540, vy: 0, dmg: 8, push: 560, w: 60, h: 100, born: t });
  else if (kind === 'spit') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 50, y: 155, vx: f * 580, vy: 520, grav: true, dmg: 9, push: 150, w: 28, h: 28, born: t });
  else if (kind === 'stink') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 80, y: 110, vx: f * 260, vy: 0, dmg: 7, push: 60, stun: 900, w: 110, h: 170, born: t, life: 2800 });
  else if (kind === 'receipts') for (const vy of [60, 360]) projectiles.push({ id: projId++, owner: p.id, kind: 'receipt', x: p.x + f * 55, y: 140, vx: f * (760 + Math.random() * 100), vy, grav: true, gk: 0.25, dmg: 3, push: 110, w: 30, h: 22, born: t });
  else if (kind === 'cheese') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 50, y: 160, vx: f * 640, vy: 560, grav: true, dmg: 10, push: 180, w: 30, h: 26, born: t });
  else if (kind === 'rats') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 60, y: 14, vx: f * 560, vy: 0, dmg: 9, push: 200, w: 70, h: 26, born: t, lvl: 'low', knock: true });
  else if (kind === 'laser') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 70, y: 140, vx: f * 1300, vy: 0, dmg: 7, push: 140, w: 60, h: 18, born: t });
  else if (kind === 'cane') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 55, y: 125, vx: f * 820, vy: 0, dmg: 8, push: 200, w: 60, h: 34, born: t, boomer: true });
  else if (kind === 'hat') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 50, y: 150, vx: f * 760, vy: 0, dmg: 7, push: 200, w: 46, h: 30, born: t, boomer: true });
  else if (kind === 'ball') projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + f * 55, y: 40, vx: f * 780, vy: 650, grav: true, bounce: true, dmg: 11, push: 260, w: 34, h: 34, born: t });
}

function updateAction(p, o, t) {
  const m = MOVES[p.action];
  if (!m) return;
  const el = t - p.actionT;
  const live = o && !o.dead && match.phase === 'fight' && !match.cine;

  // движение во время приёма
  if (m.vel && el >= m.vel[0] && el <= m.vel[1] && !(p.connected && p.action !== 'whirl')) p.vx = p.facing * m.vel[2];
  else if (m.vel && el > m.vel[1]) p.vx *= 0.8;

  switch (p.action) {
    case 'bolt': case 'scream': case 'spit': case 'ball': case 'laser': case 'hat': case 'cane': case 'cheese': case 'rats': case 'receipts': case 'stink':
      if (el >= m.st && p.hitIdx === 0) { p.hitIdx = 1; fireProjectile(p, p.action, t); }
      break;
    case 'hose':   // очередь из четырёх какашек
      while (p.hitIdx < 4 && el >= m.st + p.hitIdx * 120) {
        p.hitIdx++;
        projectiles.push({ id: projId++, owner: p.id, kind: 'poo', x: p.x + p.facing * 70, y: 105, vx: p.facing * (650 + Math.random() * 120), vy: 260 + Math.random() * 160, grav: true, gk: 0.45, dmg: 3, push: 90, w: 26, h: 24, born: t });
      }
      break;
    case 'tongue':
      if (el >= m.st && p.hitIdx === 0) {
        p.hitIdx = 1;
        emit('tongue', { id: p.id, x: p.x, facing: p.facing, len: 420 });
        if (live && inReach(p, o, 420, 'mid') && grounded(o) && t >= o.invulnUntil && t >= o.downUntil) {
          if (!blockedBy(p, o, 'mid')) { o.x = p.x + p.facing * 85; o.vx = 0; }
          if (applyHit(p, o, { dmg: 6, push: 0, stun: 700, lvl: 'mid' }, t, { kind: 'tongue' })) p.connected = true;
        }
      }
      break;
    case 'teleport':
      if (el >= m.st && p.hitIdx === 0) { p.hitIdx = 1; p.hidden = true; }
      if (el >= m.st + 130 && p.hitIdx === 1) {
        p.hitIdx = 2; p.hidden = false;
        if (o) { p.x = Math.max(40, Math.min(STAGE_W - 40, o.x - o.facing * 95)); p.facing = o.x >= p.x ? 1 : -1; p.y = 0; }
        emit('teleport', { id: p.id, x: p.x });
      }
      break;
    case 'leap': case 'buttslam':
      if (el >= m.st && p.hitIdx === 0) {
        p.hitIdx = 1; p.leaping = true; p.vy = p.action === 'buttslam' ? 1100 : 980;
        const target = o ? o.x : p.x + p.facing * 300;
        p.vx = Math.max(-950, Math.min(950, (target - p.x) / 0.7));
      }
      if (p.hitIdx === 1 && el > m.st + 150 && grounded(p)) {
        p.hitIdx = 2; p.leaping = false; p.vx = 0; p.actionT = t - (m.end - 300);  // короткое восстановление
        const big = p.action === 'buttslam';
        emit('slam', { id: p.id, x: p.x, big });
        // удар задом: волна по полу задевает и тех, кто рядом (прыгнувших — нет)
        if (live && Math.abs(o.x - p.x) < (big ? 175 : 105) && Math.abs(o.y - p.y) < (big ? 60 : 120))
          if (applyHit(p, o, { dmg: big ? 13 : 12, push: big ? 320 : 260, knock: true, lvl: big ? 'low' : 'over' }, t, { kind: p.action })) p.connected = true;
      }
      break;
    case 'grab':
      if (el >= m.st && el <= m.st + m.ac && p.hitIdx === 0 && live && grounded(o) && !o.airHit && t >= o.downUntil && t >= o.invulnUntil
          && !['throw', 'thrown', 'fb'].includes(o.action) && Math.abs(o.x - p.x) < 95) {
        p.action = 'throw'; p.actionT = t; p.hitIdx = 0; o.action = 'thrown'; o.actionT = t;
        o.vx = 0; p.vx = 0; o.blocking = false; o.combo = 0; o.stunUntil = 0;
        emit('throw', { id: p.id, victim: o.id });
      }
      break;
    case 'throw':
      if (el >= 520 && p.hitIdx === 0 && o) {
        p.hitIdx = 1;
        o.action = null;
        o.x = Math.max(40, Math.min(STAGE_W - 40, p.x - p.facing * 110));
        applyHit(p, o, { dmg: 11, push: 200, knock: true, lvl: 'mid' }, t, { kind: 'throw', unblockable: true });
        o.vx = -p.facing * 300;
      }
      break;
    case 'thrown':
      if (o && o.action === 'throw') { p.x = o.x + o.facing * 70; p.vx = 0; }
      else if (el > 1000) p.action = null;
      break;
    case 'fb':
      if (el >= m.st && el <= m.st + m.ac && p.hitIdx === 0 && live && inReach(p, o, m.rng, 'mid') && t >= o.invulnUntil && t >= o.downUntil) {
        p.hitIdx = 1; p.fbUsed = true; p.vx = 0; o.vx = 0; o.action = null; o.blocking = false; o.stunUntil = 0; o.airHit = false;
        o.x = Math.max(40, Math.min(STAGE_W - 40, p.x + p.facing * 90)); o.y = 0; o.vy = 0;
        match.cine = { by: p.id, victim: o.id, t, until: t + FB_LEN };
        projectiles = [];
        emit('fatalBlow', { by: p.id, victim: o.id, char: p.char, len: FB_LEN });
      }
      if (el > m.st + m.ac && p.hitIdx === 0) { p.hitIdx = 2; p.fbCd = t + 6000; }
      break;
    default:
      if (m.hits) {
        while (p.hitIdx < m.hits.length && el > m.hits[p.hitIdx][1]) p.hitIdx++;
        const h = m.hits[p.hitIdx];
        if (h && el >= h[0] && el <= h[1] && live && inReach(p, o, m.rng, m.lvl)) {
          p.hitIdx++;
          p.connected = true;
          const hitOk = applyHit(p, o, { ...m, dmg: h[2] }, t, { kind: p.action });
          if (hitOk && m.heal) p.hp = Math.min(MAX_HP, p.hp + m.heal);
          if (m.vel && p.action !== 'whirl') p.vx = 0;
        }
      }
      if (m.hop && el >= m.st && !p.hopped) { p.hopped = true; p.vy = m.hop; }
  }
  if (!p.action) return;   // мог закончиться (KO и т.п.)

  // цепочки: следующий удар из буфера
  if (p.buf && NORMALS.has(p.action) && el >= m.hitEnd - 10) {
    const b = p.buf;
    if (t - b.t > 420) p.buf = null;
    else if (b.btn === 's1' || b.btn === 's2' || b.btn === 's3') {
      // отмена в спецприём, если удар попал
      const w = b.btn === 's1' ? 1 : b.btn === 's2' ? 2 : 3;
      if (p.connected && canSpecial(p, w, t)) { startSpecial(p, w, t); return; }
      if (el > m.end - 30) p.buf = null;
    } else if (m.chain && (b.btn === 'p' || b.btn === 'k')) {
      const next = m.chain[(b.d ? 'd' : '') + b.btn] || m.chain[b.btn];
      if (next) { startAction(p, next, t); return; }
      p.buf = null;
    } else p.buf = null;
  }

  const ended = el >= m.end || (m.air && grounded(p) && el > 80);
  if (ended && p.action !== 'thrown') {
    p.action = null; p.hidden = false; p.leaping = false;
    if (p.buf && t - p.buf.t < 200) { const b = p.buf; p.buf = null; onAttack(p, b.btn, t); }
  }
}

function updateFighter(p, t, dt) {
  const o = opponentOf(p);
  const fightOn = (match.phase === 'fight' && !match.cine) || (match.phase === 'finish' && p.id === match.roundWinner);
  const inp = p.input;

  if (p.action && p.action !== 'fatality') updateAction(p, o, t);

  // конец комбо — счётчик сбрасывается
  if (t >= p.stunUntil && !p.airHit && grounded(p) && t >= p.downUntil) { p.combo = 0; p.comboDmg = 0; }

  const free = fightOn && !busy(p, t) && t >= p.dash;
  p.crouch = false; p.blocking = false;
  if (free && grounded(p)) {
    if (o) p.facing = o.x >= p.x ? 1 : -1;
    if (inp.b) { p.blocking = true; p.vx = 0; p.crouch = !!inp.d; }
    else if (inp.d) { p.crouch = true; p.vx = 0; }
    else if (inp.u) { p.vy = JUMP_V; p.vx = (inp.r - inp.l) * JUMP_VX; }
    else {
      const dir = inp.r - inp.l;
      p.vx = dir === 0 ? 0 : dir * (dir === p.facing ? WALK : WALK_BACK);
    }
  } else if (t < p.dash && !p.action) {
    p.vx = p.dashDir * (p.dashDir === p.facing ? 720 : 640);
  } else if (grounded(p) && !(p.action && MOVES[p.action] && MOVES[p.action].vel)) {
    p.vx *= Math.pow(0.0005, dt);
  }
  if ((p.dizzy || p.dead) && grounded(p)) p.vx *= Math.pow(0.001, dt);
  if (p.action === 'thrown' || p.action === 'fatality') p.vx = 0;

  // физика
  if (p.action !== 'thrown') {
    p.vy -= GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (p.y <= 0) {
    if (p.airHit) emit('land', { id: p.id, x: Math.round(p.x), hard: p.vy < -700 });
    if (p.airHit && !p.dead) { p.downUntil = t + 750; p.invulnUntil = t + 1000; p.stunUntil = 0; p.combo = 0; p.comboDmg = 0; }
    p.y = 0; p.vy = 0; p.airHit = false; p.juggle = 0;
    if (p.action && MOVES[p.action] && MOVES[p.action].air) p.action = null;
  }
  p.x = Math.max(40, Math.min(STAGE_W - 40, p.x));
}

function updateProjectiles(t, dt) {
  for (const pr of [...projectiles]) {
    pr.x += pr.vx * dt;
    if (pr.grav) { pr.vy -= GRAVITY * (pr.gk || 0.6) * dt; pr.y += pr.vy * dt; }
    if (pr.boomer) pr.x = Math.max(-40, Math.min(STAGE_W + 40, pr.x));
    if (pr.bounce) {
      if (pr.y < 17) { pr.y = 17; pr.vy = Math.abs(pr.vy) * 0.72; if (pr.vy < 200) pr.vy = 420; }
      if ((pr.x < 20 || pr.x > STAGE_W - 20) && !pr.walled) { pr.walled = true; pr.vx = -pr.vx; pr.x = Math.max(20, Math.min(STAGE_W - 20, pr.x)); }
    }
    const owner = players[pr.owner];
    const o = owner && opponentOf(owner);
    if (pr.boomer && owner) {   // шляпа летит назад к хозяйке
      if (!pr.back && t - pr.born > 520) { pr.back = true; }
      if (pr.back) { pr.vx += Math.sign(owner.x - pr.x) * 3200 * dt; pr.vx = Math.max(-1000, Math.min(1000, pr.vx)); if (Math.abs(owner.x - pr.x) < 40 && t - pr.born > 700) { projectiles = projectiles.filter(x => x !== pr); continue; } }
    }
    let gone = pr.x < -50 || pr.x > STAGE_W + 50 || pr.y < 0 || t - pr.born > (pr.life || (pr.bounce ? 3200 : pr.boomer ? 2600 : 4000));
    if (!gone && o && !o.dead && match.phase === 'fight' && t >= o.invulnUntil && t >= o.downUntil && !o.hidden) {
      const top = o.y + (o.crouch ? 110 : 180), bottom = o.y;
      if (Math.abs(o.x - pr.x) < 30 + pr.w / 2 && pr.y - pr.h / 2 < top && pr.y + pr.h / 2 > bottom) {
        applyHit(owner, o, { dmg: pr.dmg, push: pr.push, stun: pr.stun || 400, lvl: pr.lvl || 'mid', knock: pr.knock, sweep: pr.knock }, t, { kind: pr.kind, y: pr.y });
        gone = true;
      }
    }
    if (gone) projectiles = projectiles.filter(x => x !== pr);
  }
}

function separate(a, b) {
  if (Math.abs(a.y - b.y) > 140 || a.hidden || b.hidden) return;
  if (a.action === 'thrown' || b.action === 'thrown') return;
  const d = b.x - a.x, min = BODY_W * 2;
  if (Math.abs(d) < min) {
    const push = (min - Math.abs(d)) / 2 * (Math.sign(d) || 1);
    a.x -= push; b.x += push;
    a.x = Math.max(40, Math.min(STAGE_W - 40, a.x)); b.x = Math.max(40, Math.min(STAGE_W - 40, b.x));
  }
}

function freezeShift(p, ms) {
  for (const k of ['actionT', 'stunUntil', 'downUntil', 'blockUntil', 'invulnUntil', 'dash', 'cd1', 'cd2', 'cd3', 'reactT', 'fbCd'])
    if (p[k]) p[k] += ms;
}

// ---------- Бот ----------
function addBot() {
  const id = 'bot' + (++botN);
  const keys = Object.keys(CHARS);
  const char = process.env.TEST_BOTCHAR || keys[Math.floor(Math.random() * keys.length)];
  players[id] = { id, name: TRAINING ? 'Манекен' : 'Компьютер', char, score: 0, bot: { next: 0, plan: [], lvl: 0.6 }, input: { l: 0, r: 0, u: 0, d: 0, b: 0 } };
  queue.push(id);
  emit('feed', TRAINING ? `Тренировка: манекен ${CHARS[char].name}. T — режим манекена, Esc — выход` : `🤖 Компьютер (${CHARS[char].name}) вышел на бой`);
  startMatchIfPossible();
}
function removeBot(id) {
  queue = queue.filter(x => x !== id);
  delete players[id];
}
function botThink(p, t) {
  const B = p.bot || p.ai, o = opponentOf(p);
  if (!o || !match) return;
  const inp = p.input;
  if (TRAINING && p.bot && (p.bot.mode || 'stand') !== 'fight') {   // манекен
    const md = p.bot.mode || 'stand';
    inp.l = inp.r = inp.u = 0; inp.b = md === 'block' || md === 'crouch' ? 1 : 0; inp.d = md === 'crouch' ? 1 : 0;
    if (md === 'jump') inp.u = Math.floor(t / 900) % 2;
    return;
  }
  const setDir = (dir) => { inp.l = dir < 0 ? 1 : 0; inp.r = dir > 0 ? 1 : 0; };
  if (t < B.next) return;
  B.next = t + 70 + Math.random() * 90;
  inp.u = 0; inp.d = 0; inp.b = 0; setDir(0);
  const dist = Math.abs(o.x - p.x), toward = Math.sign(o.x - p.x) || 1;
  const C = CHARS[p.char];
  if (match.phase === 'finish') {
    if (p.id === match.roundWinner) {
      if (dist > 110) setDir(toward);
      else onAttack(p, process.env.TEST_FATAL ? (process.env.TEST_FATAL === 'sky' ? 's2' : 's1') : Math.random() < 0.5 ? 's1' : 's2', t);
    }
    return;
  }
  if (match.phase !== 'fight' || match.cine) return;
  if (B.plan.length) {
    const step = B.plan[0];
    if (step === 'd') { B.plan.shift(); inp.d = 1; onAttack(p, B.plan.shift() || 'p', t); return; }
    if (!p.action || t - p.actionT > 110) { B.plan.shift(); onAttack(p, step, t); }
    if (busy(p, t) && !p.action) B.plan = [];
    return;
  }
  if (t < p.stunUntil && p.combo >= 3 && p.meter >= 50 && Math.random() < 0.25) { onAttack(p, 'br', t); return; }
  if (busy(p, t)) return;
  // защита
  const om = o.action && MOVES[o.action];
  if (om && om.hits && t - o.actionT < om.st + 60 && dist < (om.rng || 120) + 60 && Math.random() < B.lvl * 0.8) {
    inp.b = 1; if (om.lvl === 'low') inp.d = 1;
    B.next = t + 260; return;
  }
  if (projectiles.some(pr => pr.owner === o.id && Math.abs(pr.x - p.x) < 280 && Math.sign(p.x - pr.x) === Math.sign(pr.vx)) && Math.random() < B.lvl) {
    if (Math.random() < 0.4) { inp.u = 1; setDir(toward); } else inp.b = 1;
    B.next = t + 300; return;
  }
  if (p.hp <= FB_HP && !p.fbUsed && t >= p.fbCd && dist < 140 && Math.random() < 0.3) { onAttack(p, 'fb', t); return; }
  if (o.airHit && !o.dead && dist < 120) { onAttack(p, Math.random() < 0.6 ? 'p' : 'k', t); return; }
  const r = Math.random();
  if (dist > 300) {
    if (t >= p.cd1 && r < 0.15 && C.s1 !== 'bite' && (C.s1 !== 'tongue' || dist < 420) && (C.s1 !== 'belly' || dist < 260)) { onAttack(p, 's1', t); return; }
    if (t >= p.cd2 && r < 0.22 && ['teleport', 'leap', 'buttslam', 'whip', 'hat', 'rats', 'stink'].includes(C.s2) && (C.s2 !== 'whip' || dist < 300)) { onAttack(p, 's2', t); return; }
    if (C.s3 && t >= p.cd3 && r < 0.3) { onAttack(p, 's3', t); return; }
    if (r < 0.3) { p.dash = t + 230; p.dashDir = toward; return; }
    setDir(toward); return;
  }
  if (dist > 125) {
    if (r < 0.06) { inp.u = 1; setDir(toward); B.plan = ['k']; return; }
    if (r < 0.13 && t >= p.cd2 && ['slide', 'whip', 'leap', 'whirl', 'hat', 'rats', 'knees'].includes(C.s2) && (C.s2 !== 'knees' || dist < 200)) { onAttack(p, 's2', t); return; }
    if (r < 0.2 && t >= p.cd1) { onAttack(p, 's1', t); return; }
    setDir(toward); return;
  }
  // ближний бой
  if (r < 0.1) { onAttack(p, 'g', t); return; }
  if (r < 0.2) { inp.d = 1; onAttack(p, 'k', t); return; }
  if (r < 0.3) { inp.b = 1; B.next = t + 300; return; }
  if (r < 0.37) { setDir(-toward); return; }
  if (r < 0.43 && t >= p.cd1 && C.s1 === 'belly') { onAttack(p, 's1', t); return; }
  if (r < 0.43 && t >= p.cd2 && ['claw', 'whirl', 'slide', 'knees'].includes(C.s2)) { onAttack(p, 's2', t); return; }
  const strings = [['p', 'p', 'k'], ['k', 'k', 'k'], ['p', 'k', 'p'], ['k', 'p', 'p'], ['p', 'p', 's1'], ['p'], ['k'], ['d', 'p']];
  B.plan = strings[Math.floor(Math.random() * strings.length)].slice();
  const first = B.plan.shift();
  if (first === 'd') { inp.d = 1; onAttack(p, B.plan.shift(), t); } else onAttack(p, first, t);
}

let last = now(), tickN = 0, lastQ = '';
interval = setInterval(() => {
  const t = now();
  const dt = Math.min((t - last) / 1000, 0.05);
  last = t;
  tickN++;

  if (match) {
    const [a, b] = fighters.map(id => players[id]);
    if (!a || !b) return;
    for (const p of [a, b]) if (p.bot || p.ai) botThink(p, t);
    if (TRAINING) for (const p of [a, b]) { if (t - (p.lastHitT || 0) > 1800 && p.hp < MAX_HP) p.hp = MAX_HP; if (!p.bot) p.meter = 100; }
    if (t < match.freezeUntil) {
      // стоп-кадр удара
      freezeShift(a, dt * 1000); freezeShift(b, dt * 1000);
      if (match.phase !== 'fight') match.phaseUntil += dt * 1000;
    } else if (match.cine) {
      if (t >= match.cine.until) {
        const v = players[match.cine.victim], by = players[match.cine.by];
        match.cine = null;
        if (v && by) {
          by.action = null;
          applyHit(by, v, { dmg: FB_DMG, push: 300, knock: true, lvl: 'mid' }, t, { kind: 'fb', unblockable: true });
        }
      }
    } else {
      if (match.phase === 'intro' && t >= match.phaseUntil) match.phase = 'fight';
      if (match.phase === 'fight') {
        if (!TRAINING) match.timer -= dt;
        if (match.timer <= 0) {
          match.timer = 0;
          const w = a.hp === b.hp ? (Math.random() < 0.5 ? a : b) : (a.hp > b.hp ? a : b);
          const l = w === a ? b : a;
          l.dead = true; l.downUntil = t + 99999;
          endRound(w.id, 'time');
        }
      }
      updateFighter(a, t, dt); updateFighter(b, t, dt);
      if (!a.dead && !b.dead) separate(a, b);
      updateProjectiles(t, dt);
    }
    if (match.phase === 'roundEnd' && t >= match.phaseUntil) startRound();
    else if (match.phase === 'finish' && t >= match.phaseUntil) {
      const l = players[fighters.find(id => id !== match.roundWinner)];
      l.dizzy = false; l.dead = true; l.airHit = true; l.vy = 200;
      finishMatch(match.roundWinner, false);
    } else if (match.phase === 'fatality' && t >= match.phaseUntil) {
      const l = players[match.finisher.victim];
      l.dead = true; l.hidden = true;
      finishMatch(match.finisher.by, true);
    } else if (match.phase === 'matchEnd' && t >= match.phaseUntil) afterMatch();
  }

  if (tickN % SEND_EVERY === 0) {
    const fs = fighters.map(id => players[id]).filter(Boolean).map(p => ({
      id: p.id, name: p.name, char: p.char, x: Math.round(p.x), y: Math.round(p.y), facing: p.facing,
      hp: p.hp, wins: p.wins, act: p.action, at: p.action ? t - p.actionT : 0,
      stun: t < p.stunUntil, bst: t < p.blockUntil, down: t < p.downUntil, air: p.airHit, dead: p.dead, dizzy: p.dizzy,
      crouch: p.crouch, block: p.blocking, vx: Math.round(p.vx), vy: Math.round(p.vy), dash: t < p.dash ? p.dashDir * p.facing : 0,
      cd1: Math.max(0, p.cd1 - t), cd2: Math.max(0, p.cd2 - t), cd3: CHARS[p.char].s3 ? Math.max(0, p.cd3 - t) : -1, hidden: !!p.hidden, meter: Math.round(p.meter),
      fb: (TRAINING || (!p.fbUsed && p.hp <= FB_HP)) && t >= p.fbCd && !p.dead && match && match.phase === 'fight', combo: p.combo, react: p.react, rt: t - p.reactT, bot: !!p.bot,
      leap: p.leaping, inv: t < p.invulnUntil,
    }));
    const qArr = queue.map(id => players[id] && { id, name: players[id].name, char: players[id].char, score: players[id].score || 0, bot: !!players[id].bot }).filter(Boolean);
    const qJson = JSON.stringify(qArr);
    const qOut = (qJson !== lastQ || tickN % 60 === 0) ? qArr : undefined; lastQ = qJson;
    emit('state', {
      phase: match ? match.phase : 'waiting', round: match ? match.round : 0,
      timer: match ? Math.ceil(match.timer) : 0, fighters: fs,
      queue: qOut,
      proj: projectiles.map(p => ({ id: p.id, k: p.kind, x: Math.round(p.x), y: Math.round(p.y), f: Math.sign(p.vx), o: p.owner })),
      fin: match && match.finisher ? { ...match.finisher, el: t - match.finisher.t } : null,
      cine: match && match.cine ? { by: match.cine.by, victim: match.cine.victim, el: t - match.cine.t } : null,
      freeze: match ? t < match.freezeUntil : false,
      roundWinner: match ? match.roundWinner : null,
      arena: match ? match.arena : null,
    });
  }
}, 1000 / TICK);

// ---------- Подключения ----------
function destroy() { clearInterval(interval); rooms.delete(roomName); }
function attach(socket, data) {
  {
    if (players[socket.id]) return;
    const name = String((data && data.name) || 'Боец').trim().slice(0, 14) || 'Боец';
    const char = data && CHARS[data.char] ? data.char : 'ded';
    players[socket.id] = { id: socket.id, name, char, score: 0, input: { l: 0, r: 0, u: 0, d: 0, b: 0 } };
    if (process.env.TEST_AI) players[socket.id].ai = { next: 0, plan: [], lvl: 0.6 };
    queue.push(socket.id);
    socket.emit('welcome', { id: socket.id });
    emit('feed', `${name} (${CHARS[char].name}) в очереди на бой`);
    const humans = queue.filter(id => !players[id].bot).length;
    if (TRAINING) addBot();
    else if (data && data.vsBot && humans === 1 && !queue.some(id => players[id].bot)) addBot();
    startMatchIfPossible();
  }

  socket.on('bot', () => {
    const p = players[socket.id];
    if (!p || match) return;
    const humans = queue.filter(id => !players[id].bot).length;
    if (humans === 1 && !queue.some(id => players[id].bot)) addBot();
  });

  socket.on('char', (c) => {
    const p = players[socket.id];
    if (!p || !CHARS[c] || fighters.includes(socket.id)) return;
    p.char = c;
  });

  socket.on('in', (inp) => {
    const p = players[socket.id];
    if (!p || typeof inp !== 'object') return;
    const t = now();
    const prev = { ...p.input };
    for (const k of ['l', 'r', 'u', 'd', 'b']) p.input[k] = inp[k] ? 1 : 0;
    if (!p.dirHist) return;
    // история направлений: ввод движением и рывки
    const f = p.facing || 1;
    const pressed = [];
    if (p.input.d && !prev.d) pressed.push('2');
    if (p.input.r && !prev.r) pressed.push(f > 0 ? '6' : '4');
    if (p.input.l && !prev.l) pressed.push(f > 0 ? '4' : '6');
    for (const k of pressed) {
      const lastE = p.dirHist[p.dirHist.length - 1];
      if (match && match.phase === 'fight' && !match.cine && fighters.includes(p.id) && (k === '6' || k === '4') && lastE && lastE.k === k && t - lastE.t < 260
          && !busy(p, t) && grounded(p) && t >= p.dash) {
        p.dash = t + (k === '6' ? 230 : 260); p.dashDir = k === '6' ? f : -f;
        if (k === '4') p.invulnUntil = t + 140;
        emit('dash', { id: p.id, dir: k === '6' ? 1 : -1 });
      }
      p.dirHist.push({ k, t });
      if (p.dirHist.length > 8) p.dirHist.shift();
    }
  });

  socket.on('atk', (btn) => {
    const p = players[socket.id];
    if (!p || !['p', 'k', 's1', 's2', 's3', 'g', 'fb', 'br', 's'].includes(btn)) return;
    onAttack(p, btn === 's' ? 's1' : btn, now());
  });

  socket.on('tmode', () => {   // режим манекена в тренировке
    if (!TRAINING) return;
    const d = fighters.map(id => players[id]).find(p => p && p.bot);
    if (!d) return;
    const modes = ['stand', 'block', 'crouch', 'jump', 'fight'];
    d.bot.mode = modes[(modes.indexOf(d.bot.mode || 'stand') + 1) % modes.length];
    socket.emit('feed', 'Манекен: ' + { stand: 'стоит', block: 'блокирует стоя', crouch: 'блокирует сидя', jump: 'прыгает', fight: 'дерётся' }[d.bot.mode]);
  });

  socket.on('disconnect', () => {
    if (TRAINING) { destroy(); return; }
    const p = players[socket.id];
    if (!p) return;
    emit('feed', `${p.name} ушёл`);
    queue = queue.filter(id => id !== socket.id);
    const humansLeft = queue.filter(id => players[id] && !players[id].bot).length;
    if (fighters.includes(socket.id) && match) {
      const other = fighters.find(id => id !== socket.id);
      delete players[socket.id];
      if (other && players[other] && !players[other].bot) {
        emit('announce', { text: `${players[other].name} ПОБЕДИЛ`, sub: 'соперник сбежал', say: 'Соперник сбежал', kind: 'win' });
        players[other].score = (players[other].score || 0) + 1;
      }
      match = null; fighters = []; projectiles = [];
      if (humansLeft < 2) for (const id of queue.filter(id => players[id] && players[id].bot)) removeBot(id);
      setTimeout(startMatchIfPossible, 2500);
      return;
    }
    delete players[socket.id];
    if (humansLeft === 0) for (const id of queue.filter(id => players[id] && players[id].bot)) removeBot(id);
  });
}
return { name: roomName, attach, setTick: (iv) => interval = iv };
}

const rooms = new Map();
const mainRoom = createRoom('main');
rooms.set('main', mainRoom);
io.on('connection', (socket) => {
  socket.emit('chars', CHARS);
  socket.on('pg', (cb) => { if (typeof cb === 'function') cb(); });   // замер пинга
  socket.once('join', (data) => {
    let room = mainRoom;
    if (data && data.mode === 'training') { room = createRoom('tr_' + socket.id, { training: true }); rooms.set(room.name, room); }
    socket.join(room.name);
    room.attach(socket, data);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🩸 Кровавый турнир: http://localhost:${PORT}`));
