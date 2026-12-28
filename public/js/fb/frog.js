// Смертельный удар Жабы: кваканье с раздутым горлом, язык хватает и подтягивает жертву, удар головой (рентген черепа),
// прыжок и приземление на грудь (рентген рёбер), язык обвивает шею и дёргает (рентген шеи), удар ластами в прыжке — «КВА!».
import { dizzyPose } from '../poses.js';

const sm = (x) => x * x * (3 - 2 * x);
let PZ = null, RING = null;
function poses(k) {
  if (PZ) return PZ;
  const P = k.P;
  PZ = {
    croak: P({ hip: [0, -0.48, 0], hp: 0.25, sp: 0.35, hdp: -0.7, hL: [0.3, 0.32, 0.38], hR: [-0.3, 0.32, 0.38], peL: [1, -0.3, 0], peR: [-1, -0.3, 0],
      fL: [0.3, 0.084, 0.22], fR: [-0.3, 0.084, -0.12], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    lick: P({ hip: [0, -0.3, 0.06], hp: 0.2, sp: 0.4, hdp: 0.0, hL: [0.32, 0.9, 0.1], hR: [-0.32, 0.9, 0.05], fL: [0.28, 0.084, 0.25], fR: [-0.28, 0.084, -0.2], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    pull: P({ hip: [0, -0.38, -0.14], hp: 0.05, sp: -0.2, hdp: 0.15, hL: [0.3, 1.0, -0.1], hR: [-0.3, 1.0, -0.12], fL: [0.28, 0.084, 0.35], fR: [-0.28, 0.084, -0.2], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    butt0: P({ hip: [0, -0.3, -0.1], sp: -0.45, hdp: -0.7, hL: [0.35, 1.1, -0.2], hR: [-0.35, 1.1, -0.2], fL: [0.25, 0.084, 0.25], fR: [-0.25, 0.084, -0.2], hy: 0, sy: 0 }),
    butt: P({ hip: [0, -0.1, 0.2], sp: 0.8, hdp: 0.7, hL: [0.4, 1.05, -0.35], hR: [-0.4, 1.05, -0.35], peL: [1, 0, 0], peR: [-1, 0, 0], fL: [0.2, 0.084, 0.4], fR: [-0.22, 0.14, -0.4], fpR: 0.7, hy: 0, sy: 0 }),
    squat: P({ hip: [0, -0.6, 0], hp: 0.3, sp: 0.55, hdp: -0.4, hL: [0.3, 0.3, 0.3], hR: [-0.3, 0.3, 0.3], fL: [0.3, 0.084, 0.15], fR: [-0.3, 0.084, -0.1], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    leap: P({ hip: [0, 0.05, 0], sp: -0.3, hdp: -0.4, hL: [0.3, 2.0, 0.2], hR: [-0.3, 2.0, 0.2], peL: [1, 0, 0], peR: [-1, 0, 0], fL: [0.14, 0.12, -0.25], fR: [-0.14, 0.12, -0.3], hy: 0, sy: 0 }),
    tuck: P({ hip: [0, 0.1, 0], sp: 0.35, hdp: -0.2, fL: [0.25, 0.62, 0.3], fR: [-0.25, 0.62, 0.25], pkL: [1, 0.5, 0.6], pkR: [-1, 0.5, 0.6], hL: [0.4, 1.4, 0.3], hR: [-0.4, 1.4, 0.3], hy: 0, sy: 0 }),
    stomp: P({ hip: [0, -0.5, 0], hp: 0.25, sp: 0.45, hdp: -0.55, hL: [0.5, 1.5, 0.1], hR: [-0.5, 1.5, 0.1], peL: [1, 0, 0], peR: [-1, 0, 0], fL: [0.22, 0.084, 0.12], fR: [-0.22, 0.084, -0.08], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    yank: P({ hip: [0, -0.4, -0.18], sp: -0.4, hdp: -0.1, hdr: 0.0, hL: [0.35, 1.0, -0.15], hR: [-0.35, 1.0, -0.15], fL: [0.3, 0.084, 0.35], fR: [-0.3, 0.084, -0.25], pkL: [1, 0, 1], pkR: [-1, 0, 1], hy: 0, sy: 0 }),
    kick: P({ hip: [0, 0.05, -0.15], sp: -0.55, hp: -0.35, hdp: 0.25, hL: [0.4, 1.2, -0.35], hR: [-0.4, 1.2, -0.35], peL: [1, 0, 0], peR: [-1, 0, 0],
      fL: [0.12, 1.05, 0.8], fR: [-0.12, 1.0, 0.82], pkL: [0, 1, 0.2], pkR: [0, 1, 0.2], fpL: -0.5, fpR: -0.5, hy: 0, sy: 0 }),
  };
  return PZ;
}

export default {
  frame(k) {
    const T = k.THREE, el = k.el, d = k.dirx, A = k.A, V = k.V, st = k.st, Z = poses(k);
    const dt = Math.min(0.05, Math.max(0, (el - (st.lastEl ?? el)) / 1000)); st.lastEl = el;
    const head = k.bone(V, 'Head'), neck = k.bone(V, 'Neck'), s1 = k.bone(V, 'Spine1'), s2 = k.bone(V, 'Spine2');
    const ahead = k.bone(A, 'Head'), mouth = ahead.clone().add(k.v3(d * 0.13, -0.02, 0.02));
    const mid = (A.x + V.x) / 2;
    let ap, vp, ak = 34, vk = 28, adx = 0, ady = 0, vdx = 0, vdy = 0, cam;
    const shot = (id, pos, look) => { const cut = st.shot !== id; st.shot = id; return { pos, look, cut }; };

    // ---------- замедление ----------
    let slow;
    if (el < 420) slow = 1; else if (el < 1450) slow = 0.4; else if (el < 2250) slow = 0.2; else if (el < 2750) slow = 0.5;
    else if (el < 3700) slow = 0.2; else if (el < 4150) slow = 0.45; else if (el < 5050) slow = 0.2; else if (el < 5380) slow = 0.5;
    else if (el < 6150) slow = 0.25 + 0.75 * sm(k.seg(5650, 6150)); else slow = 1;
    k.slow(slow);

    // ---------- язык (k.fx.tongue, длина и направление под нашим управлением) ----------
    const tongueTo = (key, target, ext) => {   // ext 0..1 — насколько вытянут
      let tg = st[key];
      if (!tg && ext > 0) {
        tg = st[key] = k.fx.tongue(mouth, d, 1, 30, '#e8607e', 0.032); k.track(tg.g);
        tg.follow = () => k.bone(A, 'Head').add(k.v3(d * 0.13, -0.02, 0.02));
      }
      if (!tg) return;
      const dx = Math.abs(target.x - mouth.x), dy = target.y - mouth.y, L = Math.hypot(dx, dy);
      tg.t = 0.4 * tg.dur; tg.len = Math.max(0.01, L * ext);
      tg.g.rotation.set(0, 0, d * Math.atan2(dy, Math.max(0.01, dx)));
      tg.g.visible = ext > 0.01;
    };

    // ---------- горловой мешок ----------
    const sac = A.rig.frogSac;
    if (sac) {
      let inf = 0;
      if (el < 700) inf = Math.max(0, Math.sin(el / 700 * Math.PI * 2 - 0.3)) * (el < 350 ? 1 : 1.2);
      else if (el > 5850 && el < 6350) inf = Math.sin(k.seg(5850, 6350) * Math.PI) * 1.4;
      sac.scale.set(1.1 * (1 + inf * 0.9), 0.8 * (1 + inf * 1.1), 1 * (1 + inf * 0.9));
    }

    // ---------- базовое смещение жертвы ----------
    let vb = 0;
    if (el < 900) vb = 0;
    else if (el < 1450) vb = -0.55 * sm(k.seg(900, 1450));
    else if (el < 1560) vb = -0.55;
    else if (el < 1950) vb = -0.55 + 0.3 * sm(k.seg(1560, 1950));
    else if (el < 5400) vb = -0.25;
    else vb = -0.25 + 1.05 * (1 - Math.pow(1 - k.seg(5400, 6000), 2.2));
    vdx = d * vb;

    // ---------- позы атакующего ----------
    const chest = s1.clone();
    if (el < 650) { ap = Z.croak; ak = 30; }
    else if (el < 900) { ap = Z.lick; ak = 50; }
    else if (el < 1450) { ap = Z.pull; ak = 40; }
    else if (el < 1560) { ap = Z.butt0; ak = 60; }
    else if (el < 1950) { ap = Z.butt; ak = 60; adx = d * 0.18; }
    else if (el < 2150) { ap = Z.squat; ak = 55; }
    else if (el < 2760) {   // прыжок высоко и падение на грудь
      const u = k.seg(2150, 2760);
      if (!st.jx) st.jx = 0;
      const tx = chest.x - A.x, ty = Math.max(0, chest.y + 0.1);
      adx = tx * sm(u); ady = Math.sin(u * Math.PI) * 1.5 + ty * u * u;
      ap = u < 0.75 ? (u < 0.25 ? Z.leap : Z.tuck) : Z.stomp; ak = 50;
    } else if (el < 3650) {   // стоит на груди, второй прыжок-притоп в момент перелома
      const hop = el > 2960 && el < 3140 ? Math.sin(k.seg(2960, 3140) * Math.PI) * 0.4 : 0;
      adx = chest.x - A.x; ady = Math.max(0, chest.y + 0.1) + hop;
      ap = hop > 0.05 ? Z.tuck : Z.stomp; ak = 60;
    } else if (el < 3950) {   // соскакивает назад
      const u = k.seg(3650, 3950), cx = st.cx ?? (st.cx = chest.x - A.x), cy = st.cy ?? (st.cy = Math.max(0, chest.y + 0.1));
      adx = cx * (1 - u); ady = cy * (1 - u) + Math.sin(u * Math.PI) * 0.5; ap = u < 0.8 ? Z.tuck : Z.squat; ak = 50;
    } else if (el < 4150) { ap = Z.lick; ak = 50; }
    else if (el < 5050) { ap = el < 4560 ? Z.lick : Z.yank; ak = 60; }
    else if (el < 5170) { ap = Z.squat; ak = 60; }
    else if (el < 5400) { const u = k.seg(5170, 5400); ap = u < 0.4 ? Z.tuck : Z.kick; ak = 60; adx = d * 0.3 * u; ady = Math.sin(u * Math.PI * 0.6) * 0.7; }
    else if (el < 5850) { const u = k.seg(5400, 5850); ap = u < 0.3 ? Z.kick : Z.tuck; ak = 50; adx = d * 0.3 * (1 - u); ady = Math.max(0, 0.6 * (1 - u) + Math.sin(u * Math.PI) * 0.3); }
    else { ap = el < 6350 ? Z.croak : k.POSE.stance; ak = 30; }

    // ---------- позы жертвы ----------
    const fl = el / 1000;
    if (el < 800) vp = k.POSE.hitHigh;
    else if (el < 1560) {   // тянет языком: спотыкается вперёд
      vp = k.P({ sp: 0.55, hdp: 0.35, hL: [0.22, 1.25, 0.5], hR: [-0.22, 1.25, 0.48], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], hip: [0, -0.12, 0.12],
        fL: [0.14, 0.084 + 0.08 * Math.max(0, Math.sin(fl * 14)), 0.2], fR: [-0.16, 0.084, -0.35], hy: 0, sy: 0 }); vk = 40;
    } else if (el < 1950) { vp = k.P({ hdp: -1.0, sp: -0.55, hp: -0.15, hip: [0, -0.06, -0.18], hL: [0.4, 1.3, -0.05], hR: [-0.38, 1.25, -0.1], hy: 0, sy: 0 }); vk = 60; }
    else if (el < 4150) {   // лежит на спине, при ударах дёргается
      const jolt = (el > 2760 && el < 2900) || (el > 3140 && el < 3300);
      vp = jolt ? k.P({ sp: 0.55, hdp: 0.6, fL: [0.14, 0.4, 0.3], fR: [-0.12, 0.45, 0.25], pkL: [0, 1, 0.5], pkR: [0, 1, 0.5], hL: [0.5, 1.5, 0.3], hR: [-0.5, 1.5, 0.3] }, k.POSE.down) : k.POSE.down;
      vk = jolt ? 60 : 22;
    } else if (el < 5400) {   // поднят языком за шею
      const br = el > 4580;
      vp = k.P({ hdp: br ? 0.7 : -0.6, hdr: br ? -0.9 : 0, hdy: br ? 0.5 : 0, sp: br ? 0.2 : -0.25, hL: [0.1, 1.55, 0.14], hR: [-0.1, 1.52, 0.14], peL: [1, -0.2, 0], peR: [-1, -0.2, 0],
        fL: [0.1, 0.15 + 0.06 * Math.sin(fl * 11), 0.05], fR: [-0.1, 0.22 + 0.06 * Math.sin(fl * 13), -0.05], hip: [0, 0, 0], hy: 0, sy: 0 });
      vk = br ? 60 : 30; vdy = 0.18 * sm(k.seg(4150, 4450));
      if (el > 5050) vp = k.P({}, dizzyPose(fl));
    } else {
      const u = k.seg(5400, 6000);
      vp = u < 0.85 ? k.POSE.airhit : k.POSE.down; vk = u < 0.85 ? 50 : 20;
      vdy = Math.sin(Math.min(1, u) * Math.PI) * 0.8 * (1 - u * 0.3) + 0.18 * (1 - u);
    }

    // ---------- языки ----------
    if (el > 700 && el < 1560) {   // язык № 1 — в грудь, подтягивает
      const ext = el < 820 ? k.seg(700, 820) : el < 1450 ? 1 : 1 - k.seg(1450, 1560);
      tongueTo('tg1', s2, ext);
    } else if (st.tg1) tongueTo('tg1', s2, 0);
    if (el > 3950 && el < 5150) {   // язык № 2 — обвивает шею
      const ext = el < 4060 ? k.seg(3950, 4060) : el < 5050 ? 1 : 1 - k.seg(5050, 5150);
      tongueTo('tg2', neck, ext);
    } else if (st.tg2) tongueTo('tg2', neck, 0);
    // кольца языка вокруг шеи
    if (!st.rings && el > 4000) {
      if (!RING) { RING = { g: new T.TorusGeometry(0.07, 0.024, 6, 18), m: new T.MeshStandardMaterial({ color: '#e8607e', roughness: 0.3, emissive: '#400010' }) }; RING.g.userData.keep = true; }
      st.rings = [0, 1].map(() => { const m = k.track(new T.Mesh(RING.g, RING.m)); m.visible = false; return m; });
    }
    if (st.rings) {
      const on = el > 4060 && el < 5050, nh = head.clone().sub(neck).normalize();
      st.rings.forEach((m, i) => {
        m.visible = on;
        if (!on) return;
        const tight = el > 4560 ? 0.8 : 1;
        m.position.copy(neck).addScaledVector(nh, 0.02 + i * 0.05);
        m.quaternion.setFromUnitVectors(k.v3(0, 0, 1), nh);
        m.scale.setScalar((0.85 + (i ? 0.1 : 0)) * tight * Math.min(1, (el - 4060) / 90));
      });
    }

    // ---------- события ----------
    k.at(0, 'start', () => { k.sfx('whooshBig'); k.zoomFx(0.6); });
    k.at(150, 'croak1', () => { k.sfx('burp'); });
    k.at(420, 'slowin', () => { k.sfx('slowin'); k.desat(1600); k.chroma(0.02); });
    k.at(470, 'croak2', () => { k.sfx('burp'); k.smallText('КВА-А…', '#9be04a', 700); });
    k.at(700, 'tongue1', () => { k.sfx('tongue'); k.sfx('whoosh'); });
    k.at(820, 'stick', () => { k.sfx('splat'); k.fx.spark(s2, '#ff8aa0', 18, 2, 0.4, 2); k.hurt(); k.smallText('ШЛЁП!', '#ff8aa0', 600); });
    k.at(1000, 'drag', () => { k.sfx('grab'); k.fx.dust(k.v3(V.x, 0.05, 0), 10, '#7a6a60', 0.7, 1.2); });
    k.at(1560, 'butt', () => { k.hit(head, '#9be04a', 1.3); k.crunch(head, 2); k.hurt(); k.blood(head, k.v3(d, 0.7, 0), 60, 3.2, 1); k.smallText('БАШКОЙ!', '#9be04a', 700); });
    k.at(1580, 'xrSkull', () => k.xray('Head', 650, 'ЧЕРЕП!'));
    k.at(1860, 'skullBreak', () => { k.crunch(head, 2); k.fx.mist(head, 5, '#7a0000', 0.5); k.redFlash(0.5); });
    k.at(2050, 'fall', () => { k.sfx('thud'); k.fx.dust(k.v3(V.x + d * -0.25, 0.05, 0), 18, '#7a6a60', 1, 1.8); k.shake(0.2); });
    k.at(2160, 'leap', () => { k.sfx('whooshBig'); k.fx.dust(k.v3(A.x, 0.05, 0), 16, '#7a6a60', 0.9, 2); k.smallText('ПРЫГ!', '#9be04a', 600); });
    k.at(2760, 'land', () => {
      k.hit(chest, '#9be04a', 1.6); k.sfx('slam'); k.crunch(chest, 2); k.hurt();
      k.fx.ring(k.v3(chest.x, 0.05, 0), '#c8a080', 'y', 2.6, 0.5, 0.06); k.fx.dust(k.v3(chest.x, 0.05, 0), 26, '#8a7a70', 1, 2.6);
      k.blood(chest, k.v3(0, 1, 0), 80, 3.5, 1.3); k.shake(0.45);
    });
    k.at(2770, 'xrRibs', () => k.xray('Spine1', 900, 'РЁБРА!'));
    k.at(3140, 'ribBreak', () => { k.crunch(chest, 3); k.sfx('slam'); k.fx.gib(chest, '#7a0000', 4); k.blood(chest, k.v3(0, 1, 0), 60, 4, 1.4); k.fx.fountain(chest, 8); k.redFlash(0.6); k.hurt(); });
    k.at(3950, 'tongue2', () => { k.sfx('tongue'); });
    k.at(4060, 'wrap', () => { k.sfx('splat'); k.sfx('grab'); k.smallText('ЯЗЫК НА ШЕЕ!', '#ff8aa0', 800); });
    k.at(4170, 'lift', () => { k.sfx('whooshBig'); k.hurt(); });
    k.at(4190, 'xrNeck', () => k.xray('Neck', 900, 'ШЕЯ!'));
    k.at(4570, 'yank', () => { k.crunch(neck, 3); k.sfx('fbhit'); k.blood(neck, k.v3(-d, 0.8, 0), 70, 3, 1.2); k.fx.fountain(neck, 10); k.redFlash(0.6); k.shake(0.35); });
    k.at(5060, 'release', () => { k.sfx('tongue'); });
    k.at(5170, 'jump', () => { k.sfx('whooshBig'); k.fx.dust(k.v3(A.x, 0.05, 0), 16, '#7a6a60', 0.9, 2); });
    k.at(5400, 'final', () => {
      const p = s2.clone();
      k.hit(p, '#9be04a', 2.2); k.crunch(p, 2); k.sfx('boom'); k.sfx('slam');
      k.fx.ring(p, '#c8ff90', 'x', 2.8, 0.5, 0.08); k.fx.gib(p, '#7a0000', 6);
      k.blood(p, k.v3(d, 0.6, 0), 120, 4.5, 1.3); k.blood(head, k.v3(d, 1, 0), 60, 3.5, 1.2);
      k.shake(0.55); k.chroma(0.04); k.whiteFlash(0.5); k.redFlash(0.8); k.zoomFx(0.9); k.hurt();
    });
    k.at(5880, 'kva', () => { k.sfx('burp'); setTimeout(() => k.sfx('burp'), 160); k.smallText('КВА!', '#9be04a', 1300); k.say && k.say('Ква!'); });
    k.at(6000, 'vland', () => { const x = V.x + d * 0.8; k.sfx('thud'); k.fx.dust(k.v3(x, 0.05, 0), 20, '#7a6a60', 1, 2.2); k.shake(0.25); k.blood(k.v3(x, 0.2, 0), k.v3(0, 0.5, 0), 30, 2, 1); });
    if (el >= 6420) { k.at(6420, 'xfer', () => { V.x += d * 0.8; }); vdx = 0; vdy = 0; }

    // ---------- камера ----------
    if (el < 650) {   // крупно: раздутое горло
      cam = shot('c0', ahead.clone().add(k.v3(d * 0.8, -0.02, 1.2)), ahead.clone().add(k.v3(0, -0.05, 0)));
    } else if (el < 1450) {   // из-за плеча жертвы: язык летит в камеру и тащит
      const u = k.seg(650, 1450);
      cam = shot('c1', k.v3(mid + d * 0.35, 1.45, 2.3 + u * 0.25), k.v3(mid - d * 0.05, 1.2, 0));
    } else if (el < 2150) {   // профиль голов: удар головой и рентген черепа
      const a = 0.15 + 0.5 * k.seg(1450, 2150);
      const c = head.clone().lerp(ahead, 0.35);
      cam = shot('c2', c.clone().add(k.v3(-d * Math.sin(a) * 0.75, 0.08, Math.cos(a) * 1.4)), c);
    } else if (el < 2760) {   // низкий общий план: жаба взлетает и падает на грудь
      cam = shot('c3', k.v3(mid - d * 0.1, 0.6, 4.6), k.v3(chest.x - d * 0.2, 0.9 + ady * 0.45, 0));
    } else if (el < 3650) {   // рентген рёбер сверху
      const a = k.seg(2760, 3650) * 0.6;
      cam = shot('c4', chest.clone().add(k.v3(-d * (0.25 + Math.sin(a) * 0.3), 0.45, 1.7)), chest.clone().add(k.v3(0, 0.15, 0)));
    } else if (el < 4170) {   // средний план: соскок и язык к шее
      cam = shot('c5', k.v3(mid, 1.0, 3.2), k.v3(mid, 0.7, 0));
    } else if (el < 5060) {   // рентген шеи — облёт
      const a = -0.2 + 0.7 * k.seg(4170, 5060);
      cam = shot('c6', neck.clone().add(k.v3(-d * Math.sin(a) * 1.6, 0.25, Math.cos(a) * 1.6)), neck.clone().add(k.v3(-d * 0.1, 0.12, 0)));
    } else if (el < 5400) {   // низкий план: прыжок с ластами
      cam = shot('c7', k.v3(mid, 0.45, 4.2), k.v3(mid, 1.25, 0));
    } else if (el < 6200) {   // удар и полёт
      cam = shot('c8', k.v3(mid + d * 0.4, 1.6, 5.2), k.v3(V.x + vdx - d * 0.3, 1.0 + vdy * 0.6, 0));
    } else {
      const sep = Math.abs(A.x - V.x - d * 0.8);
      cam = { pos: k.v3(mid + d * 0.4, 1.85, Math.max(4.3, 3.4 + sep * 0.62)), look: k.v3(mid + d * 0.4, 1.0, 0), cut: false };
    }
    if (el >= 6200) k.slow(1);
    return { ap, vp, ak, vk, adx, ady, vdx, vdy, cam, xcam: false };
  }
};
