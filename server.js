// «Кровавый турнир» — онлайн-файтинг один на один
// Запуск: npm install && npm start  → http://localhost:3000

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(__dirname + '/public'));

// ---------- Мир ----------
const STAGE_W = 1000;           // ширина сцены
const GRAVITY = 2800;
const WALK = 270, WALK_BACK = 200;
const JUMP_V = 980, JUMP_VX = 300;
const MAX_HP = 100;
const ROUND_TIME = 60;          // секунд
const WINS_NEEDED = 2;
const BODY_W = 34;              // полуширина тела (для толкания)
const TICK = 60, SEND_EVERY = 2;

// ---------- Бойцы ----------
const CHARS = {
  ded:    { name: 'Дед Гром',  color: '#3fa9f5', special: 'bolt',   desc: 'Молния через всю сцену' },
  fang:   { name: 'Клык',      color: '#c0392b', special: 'bite',   desc: 'Рывок-укус, лечит себя' },
  hair:   { name: 'Патлатый',  color: '#27ae60', special: 'scream', desc: 'Звуковая волна, отбрасывает' },
  frog:   { name: 'Жабоед',    color: '#8e44ad', special: 'tongue', desc: 'Язык-аркан, тянет к себе' },
  tongue: { name: 'Языкан',    color: '#e6b800', special: 'spit',   desc: 'Плевок дугой' },
  ball:   { name: 'Бомбардир', color: '#e88fb4', special: 'ball',   desc: 'Мяч-рикошет от пола и стен' },
};

// ---------- Приёмы ----------
// startup/active/recovery — мс; range — дальность от центра; hit: high/mid/low
const MOVES = {
  punch:  { startup: 70,  active: 90,  recovery: 170, dmg: 5,  range: 78,  hit: 'high', stun: 260, push: 140 },
  kick:   { startup: 120, active: 100, recovery: 270, dmg: 8,  range: 102, hit: 'mid',  stun: 320, push: 220 },
  upper:  { startup: 130, active: 110, recovery: 430, dmg: 13, range: 76,  hit: 'mid',  launch: true, push: 160 },
  sweep:  { startup: 110, active: 110, recovery: 360, dmg: 7,  range: 112, hit: 'low',  knock: true, push: 90 },
  jpunch: { startup: 50,  active: 220, recovery: 90,  dmg: 6,  range: 76,  hit: 'air',  stun: 260, push: 120 },
  jkick:  { startup: 70,  active: 260, recovery: 110, dmg: 9,  range: 98,  hit: 'air',  stun: 320, push: 200 },
};
const SPECIAL_CD = 2600;

let players = {};      // все подключённые, кто вошёл
let queue = [];        // очередь id: первые двое дерутся
let fighters = [];     // [id, id] текущий бой
let match = null;      // состояние боя
let projectiles = [];
let projId = 1;

function now() { return Date.now(); }

function newFighterState(p, side) {
  Object.assign(p, {
    x: side < 0 ? 300 : 700, y: 0, vx: 0, vy: 0, facing: side < 0 ? 1 : -1,
    hp: MAX_HP, action: null, actionT: 0, hitDone: false,
    stunUntil: 0, downUntil: 0, blockUntil: 0, airHit: false, specialReady: 0,
    dizzy: false, dead: false, hidden: false, crouch: false, blocking: false, dash: 0,
    input: { l: 0, r: 0, u: 0, d: 0, b: 0 }, lastHitBy: null,
  });
}

// ---------- Матч ----------
function startMatchIfPossible() {
  if (match || queue.length < 2) return;
  fighters = [queue[0], queue[1]];
  const [a, b] = fighters.map(id => players[id]);
  a.wins = 0; b.wins = 0;
  match = { round: 0, phase: 'intro', phaseUntil: 0, timer: ROUND_TIME, winner: null, roundWinner: null, finisher: null };
  startRound();
  io.emit('feed', `⚔️ Бой: ${a.name} против ${b.name}`);
}

function startRound() {
  const [a, b] = fighters.map(id => players[id]);
  match.round++;
  newFighterState(a, -1); newFighterState(b, 1);
  projectiles = [];
  match.phase = 'intro';
  match.phaseUntil = now() + 2600;
  match.timer = ROUND_TIME;
  match.roundWinner = null;
  io.emit('announce', { text: `Раунд ${match.round}`, sub: 'Бой!', say: `Раунд ${match.round}. Бой!` });
}

function endRound(winnerId, reason) {
  const w = players[winnerId], l = players[fighters.find(id => id !== winnerId)];
  match.roundWinner = winnerId;
  w.wins++;
  if (w.wins >= WINS_NEEDED && reason === 'ko') {
    // ДОБИВАЙ ЕГО!
    match.phase = 'finish';
    match.phaseUntil = now() + 4500;
    l.dead = false; l.dizzy = true; l.hp = 1; l.action = null; l.downUntil = 0; l.stunUntil = 0; l.vx = 0;
    io.emit('announce', { text: 'ДОБИВАЙ ЕГО!', sub: `${w.name}: подойди и жми спецприём (I)`, say: 'Добивай его!' });
  } else if (w.wins >= WINS_NEEDED) {
    finishMatch(winnerId, false);
  } else {
    match.phase = 'roundEnd';
    match.phaseUntil = now() + 2800;
    io.emit('announce', { text: `${w.name} побеждает`, sub: reason === 'time' ? 'по времени' : '', say: `${w.name} побеждает` });
  }
}

function finishMatch(winnerId, fatality) {
  const w = players[winnerId];
  match.phase = 'matchEnd';
  match.winner = winnerId;
  match.phaseUntil = now() + (fatality ? 5200 : 3800);
  if (!fatality) io.emit('announce', { text: `${w.name} ПОБЕДИЛ`, sub: 'без добивания', say: `${w.name} победил` });
  w.score = (w.score || 0) + 1;
  io.emit('feed', `🏆 ${w.name} выиграл бой${fatality ? ' с добиванием!' : ''}`);
}

function afterMatch() {
  // проигравший уходит в конец очереди, победитель остаётся
  const loser = fighters.find(id => id !== match.winner);
  if (loser && queue.includes(loser)) { queue = queue.filter(id => id !== loser); queue.push(loser); }
  if (match.winner && queue.includes(match.winner)) { queue = queue.filter(id => id !== match.winner); queue.unshift(match.winner); }
  match = null; fighters = []; projectiles = [];
  startMatchIfPossible();
}

// ---------- Бой ----------
function opponentOf(p) { return players[fighters.find(id => id !== p.id)]; }
function grounded(p) { return p.y <= 0.01; }
function busy(p, t) { return p.action || t < p.stunUntil || t < p.downUntil || p.dead || p.dizzy; }

function startAction(p, type, t) {
  p.action = type; p.actionT = t; p.hitDone = false;
  if (type === 'special') p.specialReady = t + SPECIAL_CD;
}

function onAttack(p, btn, t) {
  if (!match || !['fight', 'finish'].includes(match.phase) || !fighters.includes(p.id)) return;
  const o = opponentOf(p);
  if (match.phase === 'finish') {
    // добивание: только победитель, спецприём рядом с соперником
    if (p.id !== match.roundWinner || btn !== 's' || !o) return;
    if (Math.abs(o.x - p.x) > 170 || busy(p, t)) return;
    match.phase = 'fatality';
    match.finisher = { by: p.id, victim: o.id, kind: CHARS[p.char].special, t };
    match.phaseUntil = t + 3200;
    p.action = 'fatality'; p.actionT = t;
    io.emit('fatality', { by: p.id, victim: o.id, kind: CHARS[p.char].special, x: o.x, name: p.name });
    return;
  }
  if (busy(p, t) || p.blockUntil > t) return;
  if (btn === 's') {
    if (t < p.specialReady || !grounded(p)) return;
    startAction(p, 'special', t);
    return;
  }
  if (!grounded(p)) startAction(p, btn === 'p' ? 'jpunch' : 'jkick', t);
  else if (p.input.d) startAction(p, btn === 'p' ? 'upper' : 'sweep', t);
  else startAction(p, btn === 'p' ? 'punch' : 'kick', t);
}

function applyHit(att, def, m, t, opts = {}) {
  const blocked = def.blocking && grounded(def) && !def.dizzy && (att.x - def.x) * def.facing > 0 && !opts.unblockable;
  let dmg = blocked ? Math.ceil(m.dmg * 0.2) : m.dmg;
  def.hp = Math.max(0, def.hp - dmg);
  const dir = Math.sign(def.x - att.x) || att.facing;
  def.vx = dir * (blocked ? m.push * 0.6 : m.push) * 2;
  def.action = null;
  if (blocked) {
    def.blockUntil = t + 160;
  } else if (m.launch) {
    def.vy = 950; def.airHit = true; def.stunUntil = t + 2000;
  } else if (m.knock) {
    def.downUntil = t + 850;
  } else {
    def.stunUntil = t + (m.stun || 300);
    if (!grounded(def)) { def.airHit = true; def.vy = Math.max(def.vy, 300); }
  }
  def.lastHitBy = att.id;
  io.emit('hit', { x: (att.x + def.x) / 2, y: opts.y || (def.crouch ? 70 : 120), dmg, blocked, kind: opts.kind || 'hit', id: def.id, ko: def.hp <= 0 });
  if (def.hp <= 0) {
    def.dead = true; def.vy = Math.max(def.vy, 600); def.vx = dir * 350; def.stunUntil = 0;
    endRound(att.id, 'ko');
  }
}

function inReach(att, def, range, hitType) {
  const dx = (def.x - att.x) * att.facing;
  if (dx < -10 || dx > range + 22) return false;
  if (Math.abs(att.y - def.y) > 150) return false;
  if (hitType === 'high' && def.crouch && grounded(def)) return false;   // высокий удар проходит над присевшим
  if (hitType === 'low' && !grounded(def)) return false;
  return true;
}

function doSpecial(p, o, t) {
  const kind = CHARS[p.char].special;
  if (kind === 'bolt') {
    projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + p.facing * 60, y: 125, vx: p.facing * 900, vy: 0, dmg: 10, push: 180, w: 40, h: 26, born: t });
  } else if (kind === 'scream') {
    projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + p.facing * 60, y: 110, vx: p.facing * 520, vy: 0, dmg: 8, push: 520, w: 55, h: 90, born: t });
  } else if (kind === 'spit') {
    projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + p.facing * 50, y: 150, vx: p.facing * 560, vy: 520, grav: true, dmg: 9, push: 150, w: 26, h: 26, born: t });
  } else if (kind === 'ball') {
    // мяч: летит дугой, отскакивает от пола и один раз от стены
    projectiles.push({ id: projId++, owner: p.id, kind, x: p.x + p.facing * 55, y: 60, vx: p.facing * 760, vy: 650, grav: true, bounce: true, dmg: 11, push: 260, w: 34, h: 34, born: t });
  } else if (kind === 'bite') {
    p.dash = t + 300; p.vx = p.facing * 1050;
  } else if (kind === 'tongue') {
    io.emit('tongue', { id: p.id, x: p.x, facing: p.facing, len: 420 });
    if (o && !o.dead && inReach(p, o, 420, 'mid') && grounded(o)) {
      const blocked = o.blocking && (p.x - o.x) * o.facing > 0;
      if (!blocked) { o.x = p.x + p.facing * 85; o.vx = 0; }
      applyHit(p, o, { dmg: 6, push: 0, stun: 650 }, t, { kind: 'tongue' });
    }
  }
}

function updateFighter(p, t, dt) {
  const o = opponentOf(p);
  const fightOn = match.phase === 'fight' || (match.phase === 'finish' && p.id === match.roundWinner);
  const inp = p.input;

  // действие (атака / спецприём)
  if (p.action && p.action !== 'fatality') {
    const m = MOVES[p.action];
    const el = t - p.actionT;
    if (p.action === 'special') {
      if (el >= 260 && !p.hitDone) { p.hitDone = true; doSpecial(p, o, t); }
      if (el >= 600) p.action = null;
    } else if (m) {
      if (!p.hitDone && el >= m.startup && el <= m.startup + m.active && o && !o.dead && match.phase === 'fight') {
        if (inReach(p, o, m.range, m.hit)) { p.hitDone = true; applyHit(p, o, m, t); }
      }
      if (el >= m.startup + m.active + m.recovery || (m.hit === 'air' && grounded(p) && el > 80)) p.action = null;
    }
  }
  // рывок-укус
  if (t < p.dash && o && !o.dead && !p.hitDone && match.phase === 'fight') {
    if (Math.abs(o.x - p.x) < 80 && Math.abs(o.y - p.y) < 120) {
      p.hitDone = true; p.dash = 0; p.vx = 0;
      applyHit(p, o, { dmg: 12, push: 200, stun: 400 }, t, { kind: 'bite' });
      p.hp = Math.min(MAX_HP, p.hp + 5);
    }
  }

  const free = fightOn && !busy(p, t) && t >= p.blockUntil && !(t < p.dash);
  p.crouch = false; p.blocking = false;
  if (free && grounded(p)) {
    // лицом к сопернику
    if (o) p.facing = o.x >= p.x ? 1 : -1;
    if (inp.b) { p.blocking = true; p.vx = 0; p.crouch = !!inp.d; }
    else if (inp.d) { p.crouch = true; p.vx = 0; }
    else if (inp.u) { p.vy = JUMP_V; p.vx = (inp.r - inp.l) * JUMP_VX; }
    else {
      const dir = inp.r - inp.l;
      p.vx = dir === 0 ? 0 : dir * (dir === p.facing ? WALK : WALK_BACK);
    }
  } else if (grounded(p) && !(t < p.dash)) {
    // в стане / после удара — гасим скорость
    p.vx *= Math.pow(0.0005, dt);
  }
  if (p.dizzy || p.dead) { if (grounded(p)) p.vx *= Math.pow(0.001, dt); }

  // физика
  p.vy -= GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.y <= 0) {
    if (p.airHit && !p.dead) { p.downUntil = t + 800; p.stunUntil = 0; }
    p.y = 0; p.vy = 0; p.airHit = false;
    if (p.action && MOVES[p.action] && MOVES[p.action].hit === 'air') p.action = null;
  }
  p.x = Math.max(40, Math.min(STAGE_W - 40, p.x));
}

function updateProjectiles(t, dt) {
  for (const pr of [...projectiles]) {
    pr.x += pr.vx * dt;
    if (pr.grav) { pr.vy -= GRAVITY * 0.6 * dt; pr.y += pr.vy * dt; }
    if (pr.bounce) {
      if (pr.y < 17) { pr.y = 17; pr.vy = Math.abs(pr.vy) * 0.72; if (pr.vy < 200) pr.vy = 420; }
      if ((pr.x < 20 || pr.x > STAGE_W - 20) && !pr.walled) { pr.walled = true; pr.vx = -pr.vx; pr.x = Math.max(20, Math.min(STAGE_W - 20, pr.x)); }
    }
    const owner = players[pr.owner];
    const o = owner && opponentOf(owner);
    let gone = pr.x < -50 || pr.x > STAGE_W + 50 || pr.y < 0 || t - pr.born > (pr.bounce ? 3200 : 4000);
    if (!gone && o && !o.dead && match.phase === 'fight') {
      const top = o.y + (o.crouch ? 105 : 175), bottom = o.y;
      if (Math.abs(o.x - pr.x) < 30 + pr.w / 2 && pr.y - pr.h / 2 < top && pr.y + pr.h / 2 > bottom) {
        applyHit(owner, o, { dmg: pr.dmg, push: pr.push, stun: 380 }, t, { kind: pr.kind, y: pr.y });
        gone = true;
      }
    }
    if (gone) projectiles = projectiles.filter(x => x !== pr);
  }
}

function separate(a, b) {
  if (Math.abs(a.y - b.y) > 140) return;
  const d = b.x - a.x, min = BODY_W * 2;
  if (Math.abs(d) < min) {
    const push = (min - Math.abs(d)) / 2 * (Math.sign(d) || 1);
    a.x -= push; b.x += push;
    a.x = Math.max(40, Math.min(STAGE_W - 40, a.x)); b.x = Math.max(40, Math.min(STAGE_W - 40, b.x));
  }
}

let last = now(), tickN = 0;
setInterval(() => {
  const t = now();
  const dt = Math.min((t - last) / 1000, 0.05);
  last = t;
  tickN++;

  if (match) {
    const [a, b] = fighters.map(id => players[id]);
    if (!a || !b) return;
    if (match.phase === 'intro' && t >= match.phaseUntil) match.phase = 'fight';
    if (match.phase === 'fight') {
      match.timer -= dt;
      if (match.timer <= 0) {
        match.timer = 0;
        const w = a.hp === b.hp ? (Math.random() < 0.5 ? a : b) : (a.hp > b.hp ? a : b);
        const l = w === a ? b : a;
        l.dead = true; l.downUntil = t + 99999;
        endRound(w.id, 'time');
      }
    }
    if (['intro', 'fight', 'roundEnd', 'finish', 'fatality', 'matchEnd'].includes(match.phase)) {
      updateFighter(a, t, dt); updateFighter(b, t, dt);
      if (!a.dead && !b.dead) separate(a, b);
      updateProjectiles(t, dt);
    }
    if (match.phase === 'roundEnd' && t >= match.phaseUntil) startRound();
    else if (match.phase === 'finish' && t >= match.phaseUntil) {
      // не успел добить — победа без добивания
      const l = players[fighters.find(id => id !== match.roundWinner)];
      l.dizzy = false; l.dead = true;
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
      hp: p.hp, wins: p.wins, action: p.action, at: p.action ? t - p.actionT : 0,
      stun: t < p.stunUntil || t < p.blockUntil, down: t < p.downUntil, air: p.airHit, dead: p.dead, dizzy: p.dizzy,
      crouch: p.crouch, block: p.blocking, vx: Math.round(p.vx), jump: p.y > 1, dash: t < p.dash,
      sp: Math.max(0, p.specialReady - t), hidden: !!p.hidden,
    }));
    io.emit('state', {
      phase: match ? match.phase : 'waiting', round: match ? match.round : 0,
      timer: match ? Math.ceil(match.timer) : 0, fighters: fs,
      queue: queue.map(id => players[id] && { id, name: players[id].name, char: players[id].char, score: players[id].score || 0 }).filter(Boolean),
      proj: projectiles.map(p => ({ id: p.id, k: p.kind, x: Math.round(p.x), y: Math.round(p.y), f: Math.sign(p.vx) })),
      fin: match && match.finisher ? { ...match.finisher, el: t - match.finisher.t } : null,
      roundWinner: match ? match.roundWinner : null,
    });
  }
}, 1000 / TICK);

// ---------- Подключения ----------
io.on('connection', (socket) => {
  socket.emit('chars', CHARS);

  socket.on('join', (data) => {
    if (players[socket.id]) return;
    const name = String((data && data.name) || 'Боец').trim().slice(0, 14) || 'Боец';
    const char = data && CHARS[data.char] ? data.char : 'ded';
    players[socket.id] = { id: socket.id, name, char, score: 0, input: { l: 0, r: 0, u: 0, d: 0, b: 0 } };
    queue.push(socket.id);
    socket.emit('welcome', { id: socket.id });
    io.emit('feed', `${name} (${CHARS[char].name}) в очереди на бой`);
    startMatchIfPossible();
  });

  socket.on('char', (c) => {
    const p = players[socket.id];
    if (!p || !CHARS[c] || fighters.includes(socket.id)) return;   // менять бойца можно только в очереди
    p.char = c;
  });

  socket.on('in', (inp) => {
    const p = players[socket.id];
    if (!p || typeof inp !== 'object') return;
    for (const k of ['l', 'r', 'u', 'd', 'b']) p.input[k] = inp[k] ? 1 : 0;
  });

  socket.on('atk', (btn) => {
    const p = players[socket.id];
    if (!p || !['p', 'k', 's'].includes(btn)) return;
    onAttack(p, btn, now());
  });

  socket.on('disconnect', () => {
    const p = players[socket.id];
    if (!p) return;
    io.emit('feed', `${p.name} ушёл`);
    queue = queue.filter(id => id !== socket.id);
    if (fighters.includes(socket.id) && match) {
      const other = fighters.find(id => id !== socket.id);
      delete players[socket.id];
      if (other && players[other]) {
        io.emit('announce', { text: `${players[other].name} ПОБЕДИЛ`, sub: 'соперник сбежал', say: 'Соперник сбежал' });
        players[other].score = (players[other].score || 0) + 1;
      }
      match = null; fighters = []; projectiles = [];
      setTimeout(startMatchIfPossible, 2500);
      return;
    }
    delete players[socket.id];
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🩸 Кровавый турнир: http://localhost:${PORT}`));
