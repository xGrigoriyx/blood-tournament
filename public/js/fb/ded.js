// Дед Гром — смертельный удар «Гнев небес».
// 0.0 заряд молний в ладонях (крупно лицо) → 0.52 телепорт → 0.76 появляется за спиной →
// 0.95 удар молнией в позвоночник (рентген: позвоночник ломается) → 2.2 телепорт вперёд, бросок
// электрической шляпой → 2.8 электрический хук в челюсть (рентген черепа) → 3.8 молния с неба
// (просвечивает скелет, шея трещит) → 4.8 электрический апперкот, жертва улетает обугленной → 6.2 общий план.
const PI = Math.PI;
let PZ = null;   // позы строим один раз
function poses(k) {
  if (PZ) return PZ;
  const P = k.P, S = k.POSE.stance;
  PZ = {
    charge: P({ hip: [0, -0.2, 0], sp: -0.12, hdp: -0.28, hy: 0, sy: 0, hL: [0.38, 1.25, 0.32], hR: [-0.38, 1.25, 0.32], peL: [1, -0.3, 0], peR: [-1, -0.3, 0], fL: [0.22, 0.084, 0.12], fR: [-0.22, 0.084, -0.12] }),
    chargeHi: P({ hip: [0, -0.26, 0], sp: -0.2, hdp: -0.4, hy: 0, sy: 0, hL: [0.45, 2.0, -0.12], hR: [-0.45, 2.0, -0.12], peL: [1, -0.2, 0], peR: [-1, -0.2, 0], fL: [0.24, 0.084, 0.12], fR: [-0.24, 0.084, -0.12] }),
    // за спиной жертвы (развёрнут на 180°)
    bWind: P({ ry: PI, hdy: 0.7, hR: [-0.32, 1.32, -0.18], hL: [0.18, 1.42, 0.36], hy: 0.55, sy: 0.25, sp: 0.05, hip: [0, -0.16, -0.03], peR: [-0.6, 0.2, -0.5] }),
    bStrike: P({ ry: PI, hdy: 0.7, hR: [-0.02, 1.27, 0.66], hL: [0.2, 1.32, 0.22], hy: -0.42, sy: -0.22, sp: 0.22, hip: [0, -0.17, 0.09], fR: [-0.15, 0.1, -0.36], fpR: 0.6, peR: [-1, -0.2, 0] }),
    bPush: P({ ry: PI, hdy: 0.7, hR: [-0.02, 1.25, 0.72], hL: [0.04, 1.27, 0.68], hy: -0.1, sy: 0, sp: 0.28, hip: [0, -0.2, 0.1], fR: [-0.15, 0.1, -0.4], fpR: 0.6, peR: [-1, -0.2, 0], peL: [1, -0.2, 0] }),
    jawWind: P({ hR: [-0.28, 0.98, -0.02], hL: [0.16, 1.4, 0.34], hip: [0, -0.27, 0], sp: 0.32, hy: -0.45, sy: -0.2, hdp: 0.1, peR: [-0.6, -0.4, -0.4] }),
    jawHit: P({ hR: [0.0, 1.62, 0.74], peR: [-1, -0.25, 0], hL: [0.18, 1.3, 0.15], hy: 0.5, sy: 0.27, sp: -0.12, hip: [0, -0.06, 0.09], fR: [-0.14, 0.13, -0.2], fpR: 0.6, hdp: -0.12 }),
    sky: P({ hR: [-0.12, 2.18, 0.12], peR: [-1, 0, 0], hL: [0.1, 1.45, 0.72], peL: [1, -0.3, 0], sp: -0.18, hdp: -0.5, hip: [0, -0.14, 0], fL: [0.22, 0.084, 0.16], fR: [-0.22, 0.084, -0.16] }),
    dash: P({ sp: 0.45, hip: [0, -0.3, 0.1], hR: [-0.14, 0.85, 0.2], hL: [0.16, 1.2, 0.35], fL: [0.16, 0.12, 0.38], fR: [-0.16, 0.2, -0.38], fpR: 0.8, hdp: 0.1 }),
    victory: P({ hy: -0.25, sy: -0.1, sp: -0.12, hdp: -0.25, hip: [0, 0, 0], hR: [-0.12, 2.08, 0.12], peR: [-1, 0, 0], hL: [0.3, 1.1, 0.2], peL: [1, 0.2, -0.5], fL: [0.15, 0.084, 0.06], fR: [-0.15, 0.084, -0.06] }),
    // жертва
    vArch: P({ hip: [0, -0.04, 0.12], sp: -0.5, hdp: -0.75, hy: 0, sy: 0, hL: [0.48, 1.55, -0.12], hR: [-0.48, 1.5, -0.12], peL: [1, 0, 0], peR: [-1, 0, 0], fL: [0.15, 0.084, 0.2], fR: [-0.15, 0.12, -0.1] }),
    vSag: P({ hip: [0, -0.3, 0.04], sp: 0.6, hdp: 0.55, hy: 0, sy: 0.15, sr: 0.2, hL: [0.26, 0.82, 0.25], hR: [-0.22, 0.78, 0.16], peL: [1, -0.6, 0], peR: [-1, -0.6, 0], fL: [0.17, 0.084, 0.12], fR: [-0.17, 0.084, -0.06] }),
    vHat: P({ hdp: -0.5, hdr: 0.55, hdy: 0.4, sp: -0.25, hip: [0, -0.12, -0.04], hL: [0.3, 1.55, 0.05], hR: [-0.25, 1.1, 0.1], fL: [0.15, 0.084, 0.1], fR: [-0.15, 0.084, -0.12] }),
    vJaw: P({ hdp: -0.95, hdr: -0.6, hdy: -0.5, sp: -0.45, sr: 0.3, hip: [0, -0.02, -0.1], hL: [0.5, 1.7, -0.15], hR: [-0.42, 1.35, -0.2], peL: [1, 0.3, 0], peR: [-1, 0.2, 0], fL: [0.14, 0.2, 0.15], fR: [-0.16, 0.084, -0.2] }),
  };
  void S;
  return PZ;
}

// плавная камера: внутри плана — сглаживание, при смене плана — резкая склейка
function shot(k, id, pos, look, rate = 7) {
  const s = k.st, dt = s.ct ? Math.min(0.1, Math.max(0, k.t - s.ct)) : 0; s.ct = k.t;
  if (s.shot !== id || !s.cp) { s.shot = id; s.cp = pos.clone(); s.cl = look.clone(); }
  else { const a = 1 - Math.exp(-rate * dt); s.cp.lerp(pos, a); s.cl.lerp(look, a); }
  return { pos: s.cp.clone(), look: s.cl.clone(), cut: true };
}
function every(k, key, ms, fn) { const s = k.st; if (!s[key] || k.el - s[key] >= ms) { s[key] = k.el; fn(); } }
function hatExtra(rig) {
  if (rig._fbHat !== undefined) return rig._fbHat;
  const e = (rig.extras || []).find(x => x.b === rig.bones.Head && x.mesh.children.some(c => c.geometry && c.geometry.type === 'ConeGeometry'));
  return (rig._fbHat = e || null);
}

export default {
  frame(k) {
    const { el, dirx, A, V, fx, THREE } = k, s = k.st, Z = poses(k);
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    if (s.d0 === undefined) { s.d0 = Math.abs(V.x - A.x); s.ax0 = A.x; }
    const D = s.d0;
    if (s.hat && (el >= 3500 || el < 2380)) { k.untrack(s.hat); s.hat = null; }
    const G = V.rig.look && V.rig.look.fat ? 1.35 : 1;   // толстую жертву снимаем дальше
    const behind = dirx * (D + 0.72);   // смещение деда за спину жертвы
    const front = dirx * Math.max(0, D - 0.78);
    let ap = Z.charge, ak = 30, adx = 0, ady = 0, vp = k.POSE.dizzy, vk = 22, vdx = 0, vdy = 0, cam;
    const hand = () => k.bone(A, 'RightHand'), handL = () => k.bone(A, 'LeftHand');
    const spine = () => k.bone(V, 'Spine1'), head = () => k.bone(V, 'Head'), neck = () => k.bone(V, 'Neck');
    const BLUE = '#9ad0ff', WHITE = '#e8f4ff';
    const hideA = () => A.rig.setVisible(false);
    const tpFlash = (p) => { fx.flash(p, 1.3, BLUE); fx.shock(p, 1.8, BLUE, 0.35); fx.spark(p, BLUE, 14, 4, 0.4, 1); fx.pulse(p, BLUE, 30); fx.lightning(v3(p.x, 0, 0), v3(p.x + k.rnd(-0.3, 0.3), 3.2, 0), WHITE, 0.2, 8, 0.25); k.sfx('teleport'); };

    // ---------- 0–520: заряд, крупно лицо со светящимися глазами ----------
    if (el < 520) {
      ap = el < 260 ? Z.charge : Z.chargeHi; ak = 26;
      vp = k.POSE.dizzy;
      every(k, 'arc', 70, () => { fx.lightning(hand(), handL(), Math.random() < 0.5 ? WHITE : BLUE, 0.12, 6, 0.07); fx.glowAt(k.head(A), BLUE, 0.2); });
      k.at(0, 'start', () => { k.sfx('bolt'); k.desat(700); k.zoomFx(0.5); });
      k.at(300, 'slow', () => { k.slow(0.35); k.sfx('slowin'); k.smallText('ГНЕВ НЕБЕС!', '#9ad0ff', 900); });
      const h = k.head(A), e = k.ease(k.seg(0, 520));
      cam = shot(k, 'face', v3(h.x + dirx * (0.55 - e * 0.15), h.y - 0.1 + e * 0.04, 1.4 - e * 0.2), v3(h.x, h.y + 0.02, h.z), 6);
    }
    // ---------- 520–760: телепорт ----------
    else if (el < 760) {
      k.at(520, 'tp1', () => { tpFlash(k.bone(A, 'Spine1')); k.shake(0.15); });
      ap = k.POSE.crouch; adx = el < 640 ? 0 : behind; if (el < 735) hideA();
      vp = k.P({ hdy: Math.sin(el * 0.012) * 0.6, hdp: 0.1 }, k.POSE.dizzy); vk = 20;
      k.at(735, 'tp2', () => tpFlash(v3(V.x + behind, 1.1, 0)));
      const sp = spine();
      cam = shot(k, 'victimLook', v3(V.x - dirx * 0.9, 1.35, 1.9), v3(V.x, 1.25, 0), 5);
    }
    // ---------- 760–2200: удар молнией в позвоночник + рентген ----------
    else if (el < 2200) {
      adx = behind;
      const imp = 950;
      ap = el < imp - 60 ? Z.bWind : el < 1700 ? Z.bStrike : Z.bPush; ak = el < imp ? 34 : 45;
      vp = el < imp ? k.P({ hdy: 0.3 }, k.POSE.dizzy) : el < 1484 ? Z.vArch : Z.vSag; vk = el < 1484 ? 40 : 18;
      if (el < imp) every(k, 'arc', 60, () => fx.lightning(k.bone(A, 'RightForeArm'), hand(), BLUE, 0.1, 5, 0.06));
      k.at(imp, 'spineHit', () => {
        const p = spine();
        k.hit(p, BLUE, 0.6); fx.lightning(hand(), p, WHITE, 0.3, 10, 0.12); fx.ring(p, BLUE, 'x', 1.0, 0.3);
        k.sfx('bolt'); k.hurt(); k.chroma(0.04);
        k.smallText('РАЗРЯД!', '#9ad0ff', 600);
      });
      k.at(imp + 30, 'xr1', () => { k.xray('Spine1', 1200, 'ПОЗВОНОЧНИК!'); k.slow(0.18); k.desat(1300); });
      // ток бежит по позвоночнику
      if (el > imp && el < 2000) every(k, 'zap', 160, () => {
        const a = k.bone(V, 'Hips'), b = neck();
        fx.lightning(a, b, BLUE, 0.1, 7, 0.04);
      });
      k.at(imp + 30 + 504, 'crunch1', () => {
        const p = spine();
        k.crunch(p, 3); setTimeout(() => k.sfx('crack'), 260); k.blood(p, v3(-dirx, 0.3, 0.3), 50, 2.5, 1);
        k.redFlash(0.5); k.hurt();
      });
      k.at(1800, 'slowUp', () => k.slow(0.45));
      const sp = spine(), e = k.seg(imp, 2100);
      if (el < imp + 30) cam = shot(k, 'overShoulder', v3(V.x + dirx * 1.95, 1.55, 1.55), v3(V.x + dirx * 0.2, 1.25, 0), 6);
      else cam = shot(k, 'spineX', v3(sp.x - dirx * (0.45 - e * 0.1), sp.y + 0.15, (1.65 - e * 0.25) * G), sp, 8);
    }
    // ---------- 2200–3800: телепорт вперёд, шляпа, хук в челюсть + рентген черепа ----------
    else if (el < 3800) {
      k.at(2200, 'tp3', () => { tpFlash(k.bone(A, 'Spine1')); k.slow(0.6); });
      adx = el < 2280 ? behind : front;
      if (el < 2330) hideA();
      k.at(2330, 'tp4', () => tpFlash(v3(V.x - dirx * 0.78, 1.1, 0)));
      // шляпа-бумеранг
      const HE = hatExtra(A.rig);
      if (HE && el >= 2380 && el < 3500) {
        if (!s.hat) {
          s.hat = HE.mesh.clone(true); s.hat.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; });
          k.track(s.hat); s.hatFrom = HE.mesh.position.clone();
        }
        HE.mesh.visible = false;
        const hp = head();
        let p;
        if (el < 2580) { const q = k.seg(2380, 2580); p = s.hatFrom.clone().lerp(hp, q); p.y += Math.sin(q * PI) * 0.15; }
        else { const q = k.ease(k.seg(2580, 3450)); const back = HE.mesh.position.clone(); p = hp.clone().lerp(back, q); p.y += Math.sin(q * PI) * 0.9; p.z += Math.sin(q * PI) * 0.5; }
        s.hat.position.copy(p); s.hat.rotation.set(0.35, el * 0.035, 0.2);
        every(k, 'hatArc', 80, () => fx.lightning(p.clone().add(v3(-0.3, -0.05, 0)), p.clone().add(v3(0.3, -0.05, 0)), BLUE, 0.1, 6, 0.08));
      }
      k.at(2380, 'hatThrow', () => { k.sfx('whooshBig'); k.smallText('ШЛЯПОЙ!', '#d9c27a', 600); });
      k.at(2580, 'hatHit', () => { const p = head(); k.hit(p, BLUE, 0.5); fx.lightning(p, p.clone().add(v3(0, 0.5, 0)), WHITE, 0.12, 5, 0.1); k.hurt(); });
      // электрический хук в челюсть
      const imp = 2800;
      const tw = el - 2330;
      if (el < 2580) ap = k.seqPose('hat', 200 + tw * 0.75, {});
      else if (el < imp - 90) ap = Z.jawWind;
      else ap = Z.jawHit;
      ak = el > imp - 100 && el < imp + 200 ? 55 : 30;
      if (el > 2600 && el < imp) every(k, 'fist', 110, () => fx.lightning(k.bone(A, 'RightForeArm'), hand(), Math.random() < 0.5 ? WHITE : BLUE, 0.08, 5, 0.07));
      vp = el < 2580 ? Z.vSag : el < imp ? Z.vHat : Z.vJaw; vk = el < imp ? 26 : 45;
      k.at(imp, 'jawHit', () => {
        const p = head();
        k.hit(p, BLUE, 0.7); fx.lightning(hand(), p, BLUE, 0.25, 8, 0.1); k.sfx('bolt'); k.hurt(); k.chroma(0.05);
      });
      k.at(imp + 10, 'xr2', () => { k.xray('Head', 1000, 'ЧЕЛЮСТЬ!'); k.slow(0.18); k.desat(1100); });
      k.at(imp + 430, 'crunch2', () => {
        const p = head();
        k.crunch(p, 3); setTimeout(() => k.sfx('crack'), 200);
        fx.spark(p.clone().add(v3(-dirx * 0.05, -0.08, 0.05)), '#ffffff', 14, 3, 0.6, 6);   // зубы
        k.blood(p, v3(dirx, 0.2, 0.4), 70, 3, 1.1); k.redFlash(0.6);
        k.smallText('ХРУСТЬ!', '#ffffff', 700);
      });
      k.at(3500, 'slowUp2', () => k.slow(0.5));
      const h = head();
      if (el < 2580) { const hp = s.hat ? s.hat.position : h; cam = shot(k, 'hatCam', v3((A.x + front + V.x) / 2 - dirx * 0.2, 1.45, 1.9), hp, 9); }
      else if (el < imp + 10) cam = shot(k, 'fistCam', v3(V.x - dirx * 0.35, 1.3, 1.75), v3(V.x - dirx * 0.3, 1.5, 0), 7);
      else { const e = k.seg(imp, 3700); cam = shot(k, 'jawX', v3(h.x - dirx * (0.3 - e * 0.05), h.y - 0.02, (1.3 - e * 0.15) * G), h, 9); }
    }
    // ---------- 3800–4650: молния с неба, просвечивает скелет ----------
    else if (el < 4650) {
      const back = dirx * Math.max(0, D - 1.6);
      adx = front + (back - front) * k.ease(k.seg(3800, 3950));
      ap = el < 3880 ? Z.dash : Z.sky; ak = 28;
      k.at(3800, 'skyUp', () => { k.slow(0.55); k.smallText('С НЕБЕС!', '#bfe4ff', 900); k.sfx('thunder'); });
      const strike = el >= 3950;
      if (strike) {
        // жертву трясёт током
        const r = k.rnd;
        vp = k.P({ hL: [r(0.3, 0.6), r(1.4, 2.0), r(-0.1, 0.3)], hR: [r(-0.6, -0.3), r(1.4, 2.0), r(-0.1, 0.3)], sp: r(-0.45, 0.05), hdp: r(-0.8, 0.2), hdr: r(-0.4, 0.4), hip: [0, r(-0.05, 0.04), 0], hy: 0, sy: 0, peL: [1, 0, 0], peR: [-1, 0, 0] }, k.POSE.stance);
        vk = 55;
        every(k, 'sky', 230, () => {
          const to = spine().add(v3(r(-0.1, 0.1), r(-0.3, 0.45), 0));
          fx.lightning(v3(V.x + r(-1.2, 1.2), 9, r(-1, 0)), to, BLUE, 0.16, 8, 0.4);
          k.shake(0.12);
          if (Math.random() < 0.5) k.sfx('bolt');
        });
        every(k, 'skyHand', 260, () => fx.lightning(k.bone(A, 'RightHand'), v3(A.x + adx + r(-0.3, 0.3), 9, -0.5), WHITE, 0.15, 10, 0.3));
        V.rig.setTint('#141414', Math.min(0.85, k.seg(3950, 4600) * 0.85));
      } else vp = Z.vSag;
      k.at(3950, 'bigBolt', () => {
        const p = spine();
        fx.lightning(v3(V.x, 10, -0.3), k.bone(V, 'Head'), BLUE, 0.45, 14, 0.7);
        fx.ring(v3(V.x, 0.05, 0), BLUE, 'y', 2.0, 0.4); fx.pulse(p, '#cfe8ff', 20); fx.dust(v3(V.x, 0.1, 0), 14, '#6a6a70', 0.9, 1.6);
        k.whiteFlash(0.25); k.shake(0.5); k.sfx('thunder'); k.sfx('boom'); k.chroma(0.05); k.hurt();
      });
      k.at(3980, 'xr3', () => { k.xray('Neck', 680, 'ПРОЖАРКА!'); k.slow(0.3); });
      k.at(3980 + 290, 'crunch3', () => { k.crunch(neck(), 2); k.sfx('sizzle'); });
      const sp = spine();
      if (el < 3950) cam = shot(k, 'skyWide', v3(V.x - dirx * 1.6, 0.35, 3.3), v3(V.x - dirx * 0.3, 2.3, 0), 4);
      else { const e = k.seg(3950, 4650); cam = shot(k, 'skel', v3(V.x - dirx * (1.0 - e * 0.2), 1.35, (2.5 - e * 0.35) * G), v3(sp.x, sp.y + 0.15, 0), 6); }
    }
    // ---------- 4650–5700: финальный электрический апперкот ----------
    else if (el < 5700) {
      const back = dirx * Math.max(0, D - 1.6), near = dirx * Math.max(0, D - 0.62);
      adx = back + (near - back) * k.ease(k.seg(4650, 4790));
      const imp = 4800;
      ap = k.seqPose('upper', Math.min(500, 130 + (el - imp) * (el < imp ? 1 : 0.45)), {}); ak = 55;
      if (el < imp) every(k, 'upArc', 45, () => fx.lightning(k.bone(A, 'RightForeArm'), hand(), WHITE, 0.08, 5, 0.08));
      k.at(4650, 'upWind', () => { k.slow(0.7); k.sfx('whooshBig'); });
      k.at(imp, 'upHit', () => {
        const p = head();
        k.hit(p, BLUE, 0.9); fx.lightning(hand(), v3(p.x, 10, -0.2), BLUE, 0.4, 14, 0.5);
        fx.lightning(v3(p.x, 0, 0), v3(p.x, 10, -0.4), BLUE, 0.35, 14, 0.5);
        fx.ring(p, BLUE, 'z', 1.2, 0.3); fx.pulse(p, '#cfe8ff', 25);
        k.blood(p, v3(dirx * 0.3, 1, 0.2), 90, 4, 1.2);
        k.sfx('thunder'); k.sfx('boom'); k.sfx('slam'); k.hurt(); k.shake(0.7); k.whiteFlash(0.2); k.chroma(0.06); k.zoomFx(1);
        k.slow(0.25); k.smallText('ГРОМ!', '#bfe4ff', 1100);
      });
      k.at(5050, 'upSlow', () => k.slow(0.6));
      k.at(5400, 'upNorm', () => k.slow(1));
      // полёт: вверх и чуть назад
      const f = k.seg(imp, 5900);
      if (el >= imp) {
        vdy = Math.max(0, Math.sin(Math.min(1, f) * PI) * 2.3);
        vdx = dirx * 0.55 * Math.sin(Math.min(1, f) * PI * 0.5);
        vp = k.P({ rp: -0.9 - f * 1.6 }, k.POSE.airhit); vk = 20;
        every(k, 'smoke', 70, () => { fx.dust(spine(), 2, '#2a2a2a', 0.5, 0.4); if (Math.random() < 0.5) fx.spark(spine(), BLUE, 4, 2, 0.3, 1); });
      } else vp = k.P({ hdp: 0.4 }, Z.vSag);
      V.rig.setTint('#141414', 0.85);
      const vh = spine();
      if (el < imp) cam = shot(k, 'upLow', v3(V.x - dirx * 1.35, 0.55, 1.6), v3(V.x - dirx * 0.2, 1.45, 0), 8);
      else cam = shot(k, 'upWide', v3(V.x - dirx * 2.4, 0.9, 4.8), v3(V.x - dirx * 0.3, Math.max(1.2, vh.y * 0.8), 0), 5);
    }
    // ---------- 5700–6500: приземление, дед уходит на место, общий план ----------
    else {
      const f = k.seg(4800, 5900);
      vdy = el < 5900 ? Math.max(0, Math.sin(f * PI) * 2.3) : 0;
      vdx = dirx * 0.55 * (el < 5900 ? Math.sin(f * PI * 0.5) : 1 - k.ease(k.seg(6000, 6450)));
      vp = el < 5900 ? k.P({ rp: -0.9 - f * 1.6 }, k.POSE.airhit) : k.POSE.down; vk = el < 5900 ? 20 : 26;
      k.at(5900, 'land', () => { const p = v3(V.x + vdx, 0.15, 0); fx.dust(p, 16, '#4a4a4a', 1.0, 1.6); k.sfx('thud'); k.sfx('slam'); k.shake(0.35); k.blood(p, v3(0, 1, 0), 30, 2, 1); });
      if (el > 5900 && el < 6400) every(k, 'steam', 110, () => fx.dust(k.bone(V, 'Spine1'), 1, '#3a3a3a', 0.45, 0.5));
      V.rig.setTint('#141414', 0.85 * (1 - k.seg(6000, 6450)));
      k.at(6450, 'untint', () => V.rig.setTint('#000', 0));
      // дед телепортом назад на своё место
      const near = dirx * Math.max(0, D - 0.62);
      k.at(5750, 'tpBack', () => tpFlash(k.bone(A, 'Spine1')));
      adx = el < 5820 ? near : 0;
      if (el >= 5750 && el < 5850) hideA();
      if (el >= 5850) k.at(5850, 'tpBack2', () => tpFlash(v3(A.x, 1.1, 0)));
      ap = el < 5820 ? Z.jawHit : Z.victory; ak = 22;
      if (el > 5850) every(k, 'vicArc', 110, () => fx.lightning(k.bone(A, 'RightForeArm'), hand(), BLUE, 0.1, 5, 0.06));
      k.at(6200, 'norm', () => { k.slow(1); });
      const mid = (A.x + V.x) / 2, sep = Math.abs(A.x - V.x), dist = Math.min(7.6, Math.max(4.3, 3.4 + sep * 0.62));
      const e = k.ease(k.seg(5800, 6350));
      const p0 = v3(V.x - dirx * 1.6, 0.9, 3.4), l0 = v3(V.x, 0.6 + vdy, 0);
      const p1 = v3(mid, 1.85, dist), l1 = v3(mid, 1.0, 0);
      cam = shot(k, 'end', p0.lerp(p1, e), l0.lerp(l1, e), 10);
      if (el >= 6300) k.slow(1);
    }
    return { ap, ak, adx, ady, vp, vk, vdx, vdy, cam, xcam: false };
  }
};
