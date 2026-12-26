'use strict';
/* ============================================================
   Activities: 待ち時間のあそび (採集・釣り)
   ============================================================ */
const Activities = {};
(function () {
  let scene, nextId = 1, spawnT = 8, inited = false;
  const spots = [];
  const geoCache = {};
  Activities.pickables = [];
  const R = (a, b) => a + Math.random() * (b - a);
  const MAXSPOT = () => ({ spring: 8, summer: 8, autumn: 10, winter: 6 }[Game.season()] || 8);

  /* ------------------------------------------------ 採集 ------ */
  function spotGeo(id) { return geoCache[id] || (geoCache[id] = buildForage(id)); }
  function farFromOthers(x, z) { for (const s of spots) if (Math.hypot(s.x - x, s.z - z) < 4) return false; return true; }
  function spawnSpot(animate) {
    const id = Game.rollForage(); if (!id) return null;
    const P = World.POND;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = R(15, 58), x = Math.cos(a) * d, z = Math.sin(a) * d + 4;
      if (World.blocked(x, z, 2, true)) continue;
      if (Math.hypot(x - P.x, z - P.z) < P.r + 3.5) continue;
      if (!farFromOthers(x, z)) continue;
      const m = meshOf(spotGeo(id)); m.scale.setScalar(1.45);
      const g = new THREE.Group(); g.add(m);
      const y = World.H(x, z);
      g.position.set(x, y, z); g.rotation.y = Math.random() * 6.28;
      g.userData.pickKind = 'forage';
      const sp = { id, x, z, y, g, m, sid: nextId++, t: animate ? 0 : 1, gone: false, sparkle: R(0, 3), ph: Math.random() * 6 };
      g.userData.spot = sp; g.scale.setScalar(animate ? 0.001 : 1);
      scene.add(g); spots.push(sp); Activities.pickables.push(g);
      return sp;
    }
    return null;
  }
  function removeSpot(sp) {
    sp.gone = true; sp.t = 1;
    const i = Activities.pickables.indexOf(sp.g); if (i >= 0) Activities.pickables.splice(i, 1);
  }
  function refill() {
    for (const sp of spots) if (!sp.gone) removeSpot(sp);
    const n = Math.round(MAXSPOT() * 0.8);
    for (let i = 0; i < n; i++) spawnSpot(true);
  }
  Activities.collect = function (sp) {
    if (!sp || sp.gone) return false;
    const r = Game.collectForage(sp.id); if (!r.ok) { Sound.sfx('error'); return false; }
    Actors.farmerGo(sp.x, sp.z); Actors.farmerAct('harvest', sp.x, sp.z);
    FX.sparkle(sp.x, sp.y + 0.4, sp.z, 14, 0xfff2b0);
    Sound.sfx('forage'); UI.floatAt(sp.x, 1.5, sp.z, '+1 ' + ITEMS[sp.id].name, 'xp');
    removeSpot(sp); spawnT = Math.min(spawnT, 6) + R(2, 6);
    return true;
  };
  Activities.label = sp => (ITEMS[sp.id] ? ITEMS[sp.id].name : '') + ' — クリックで採集';

  /* ------------------------------------------------ 釣り ------ */
  const fish = Activities.fish = {
    state: 'off',     // off walk cast wait bite reel result miss
    t: 0, wait: 0, nibble: 0, holding: false,
    cur: null,        // 釣れかけの魚 {id,size,big,diff}
    reel: { pos: 0.5, vel: 0, fp: 0.5, ft: 0.5, ftT: 0, prog: 0.3, zone: 0.3, time: 0 },
    result: null, msg: ''
  };
  let bobber, ring, line, linePos, hole;
  function buildFishingGear() {
    bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color('#e5412d').convertSRGBToLinear(), roughness: 0.5 }));
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color('#f6f3ea').convertSRGBToLinear(), roughness: 0.5 }));
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color('#e5412d').convertSRGBToLinear() }));
    stick.position.y = 0.19;
    bobber.add(top, bot, stick); bobber.visible = false; scene.add(bobber);
    ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 4; ring.visible = false; scene.add(ring);
    linePos = new Float32Array(7 * 3);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.85 }));
    line.frustumCulled = false; line.visible = false; scene.add(line);
  }
  Activities.init = function (sc) {
    scene = sc; inited = true;
    buildFishingGear();
    for (let i = 0; i < 5; i++) spawnSpot(false);
    Game.on('newday', () => refill());
  };

  const sp0 = () => World.dock.spot;
  // 釣りの難しさ: やさしい(0) ・ ふつう(0.5) ・ むずかしい(1) の間を数値で補間する
  const K = () => ({ easy: 0, normal: 0.5, hard: 1 })[Game.get().fishLevel] ?? 0.5;
  const mix = (easyV, hardV) => easyV + (hardV - easyV) * K();
  function tip(out) {
    const p = Actors.farmerPos(), yaw = Actors.farmerYaw(), dk = World.dock;
    out.x = p.x + Math.sin(yaw) * 1.85; out.z = p.z + Math.cos(yaw) * 1.85; out.y = dk.y + 2.05; return out;
  }
  const _tip = { x: 0, y: 0, z: 0 };

  Activities.active = () => fish.state !== 'off';
  Activities.startFishing = function () {
    if (fish.state !== 'off') return;
    const dk = World.dock, s = sp0();
    fish.state = 'walk'; fish.t = 0; fish.result = null; fish.msg = '';
    Actors.farmerTool('rod');
    Actors.farmerWalk(s.x, s.z, { x: dk.target.x, z: dk.target.z }, () => { if (fish.state === 'walk') beginCast(); });
    UI.fishOpen();
    Sound.sfx('ui');
  };
  Activities.stopFishing = function () {
    if (fish.state === 'off') return;
    fish.state = 'off'; bobber.visible = false; ring.visible = false; line.visible = false; fish.holding = false;
    Actors.farmerTool('basket');
    UI.fishClose();
  };
  function beginCast() {
    fish.state = 'cast'; fish.t = 0; fish.cur = null; fish.msg = ''; fish.result = null;
    Sound.sfx('cast');
    bobber.visible = true; line.visible = true;
  }
  Activities.again = function () { if (fish.state === 'result' || fish.state === 'miss') beginCast(); };

  /** 押した/離した。 あわせる・リール共通 */
  Activities.press = function (down) {
    const st = fish.state;
    if (st === 'reel') { fish.holding = down; return; }
    if (!down) return;
    if (st === 'bite') { hook(); return; }
    if (st === 'wait') { if (K() < 0.5) return; miss('早すぎました…', 'うきが沈むまで、もう少し待ちましょう。'); Sound.sfx('error'); return; }
    if (st === 'result' || st === 'miss') Activities.again();
  };
  function hook() {
    const r = fish.reel, f = fish.cur;
    fish.state = 'reel'; fish.t = 0; fish.holding = false;
    r.pos = 0.4; r.vel = 0; r.fp = 0.5; r.ft = 0.5; r.ftT = 0.3; r.prog = mix(0.4, 0.32); r.time = 0;
    r.zone = mix(0.5 - f.diff * 0.12, 0.34 - f.diff * 0.17);
    Sound.sfx('splash'); FX.drops(bobber.position.x, bobber.position.z, World.POND.level + 0.1, 16);
  }
  function miss(title, sub) { fish.state = 'miss'; fish.msg = title; fish.result = { title, sub }; bobber.visible = true; UI.fishChanged(); }

  function succeed() {
    const f = fish.cur, r = Game.catchFish(f.id, f.size, f.big);
    if (!r.ok) { miss('持ち帰れませんでした', '倉庫がいっぱいです。市場で売って空けましょう。'); return; }
    fish.state = 'result'; fish.result = { id: f.id, size: f.size, big: f.big, isNew: r.isNew };
    bobber.visible = false; line.visible = false;
    const p = bobber.position; FX.drops(p.x, p.z, World.POND.level + 0.2, 22); FX.sparkle(p.x, World.POND.level + 0.6, p.z, 14, 0xdff4ff);
    Sound.sfx('catch');
    UI.fishChanged();
  }

  function updateFish(dt, time) {
    const st = fish.state; if (st === 'off') return;
    const dk = World.dock, P = World.POND, wy = P.level + 0.06;
    fish.t += dt;
    if (st === 'walk') return;
    tip(_tip);
    const tx = dk.target.x, tz = dk.target.z;
    if (st === 'cast') {
      const k = Math.min(1, fish.t / 0.85), e = 1 - (1 - k) * (1 - k);
      const x = _tip.x + (tx - _tip.x) * e, z = _tip.z + (tz - _tip.z) * e, y = _tip.y + (wy - _tip.y) * k + Math.sin(k * Math.PI) * 2.6;
      bobber.position.set(x, y, z);
      if (k >= 1) {
        fish.state = 'wait'; fish.t = 0;
        const rainy = Game.precipActive() && Game.get().weather.type === 'rain';
        fish.wait = R(mix(1.6, 2.6), mix(3.4, 6.4)) * (rainy ? 0.7 : 1) * (Game.isNight() ? 1 + 0.1 * K() : 1);
        fish.nibble = fish.wait * R(0.35, 0.7);
        Sound.sfx('splash'); FX.drops(tx, tz, wy + 0.1, 14);
        ring.visible = true; fish.ringT = 0; UI.fishChanged();
      }
    } else if (st === 'wait') {
      bobber.position.set(tx, wy + Math.sin(time * 2.2) * 0.012 + 0.04, tz);
      if (fish.nibble > 0 && fish.t > fish.nibble) { fish.nibble = -1; bobber.position.y -= 0.1; Sound.sfx('nibble'); fish.ringT = 0; }
      if (fish.t > fish.wait) {
        fish.cur = Game.rollFish(); fish.state = 'bite'; fish.t = 0;
        fish.bw = mix(4.2 - fish.cur.diff * 1.4, 1.7 - fish.cur.diff * 0.7);
        Sound.sfx('bite'); FX.drops(tx, tz, wy + 0.1, 10); fish.ringT = 0; UI.fishChanged();
      }
    } else if (st === 'bite') {
      bobber.position.set(tx + Math.sin(time * 40) * 0.03, wy - 0.12 + Math.sin(time * 12) * 0.03, tz);
      if (fish.t > fish.bw) { miss('逃げられた…', '次はうきが沈んだらすぐに！'); }
    } else if (st === 'reel') {
      const r = fish.reel, f = fish.cur; r.time += dt;
      // さかな: ときどき目標を変えて泳ぐ
      r.ftT -= dt;
      if (r.ftT <= 0) { r.ft = Math.random(); r.ftT = R(0.5, 1.5) * (1.2 - f.diff * 0.6); }
      const sp = mix(0.16 + f.diff * 0.42, 0.35 + f.diff * 1.1);
      r.fp += Math.max(-sp * dt, Math.min(sp * dt, r.ft - r.fp));
      // あみ(ゾーン): 押すと右、離すと左へ
      r.vel += (fish.holding ? 2.6 : -2.6) * dt; r.vel *= Math.pow(0.04, dt);
      r.pos += r.vel * dt;
      const half = r.zone / 2;
      if (r.pos < half) { r.pos = half; r.vel = Math.abs(r.vel) * 0.25; }
      if (r.pos > 1 - half) { r.pos = 1 - half; r.vel = -Math.abs(r.vel) * 0.25; }
      const inside = Math.abs(r.fp - r.pos) <= half;
      r.inside = inside;
      r.prog += (inside ? mix(0.3, 0.26) : mix(-0.1 - f.diff * 0.04, -0.2 - f.diff * 0.08)) * dt;
      if (inside && Math.random() < dt * 8) Sound.sfx('reel');
      bobber.position.set(tx + Math.sin(time * 30) * 0.08, wy - 0.02, tz + (r.fp - 0.5) * 1.6);
      if (Math.random() < dt * 7) FX.drops(bobber.position.x, bobber.position.z, wy + 0.1, 3);
      if (r.prog >= 1) succeed();
      else if (r.prog <= 0 || r.time > mix(70, 28)) { miss('逃げられた…', 'さかなに気づかれてしまいました。'); Sound.sfx('error'); }
    } else if (st === 'miss') {
      bobber.position.set(tx, wy + 0.04, tz);
    }
    // 糸
    if (line.visible) {
      const b = bobber.position, N = 7;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), sag = (st === 'cast' || st === 'miss') ? 0.5 : 0.18;
        linePos[i * 3] = _tip.x + (b.x - _tip.x) * u;
        linePos[i * 3 + 1] = _tip.y + (b.y + 0.2 - _tip.y) * u - Math.sin(u * Math.PI) * sag;
        linePos[i * 3 + 2] = _tip.z + (b.z - _tip.z) * u;
      }
      line.geometry.attributes.position.needsUpdate = true;
    }
    // さざ波
    if (ring.visible) {
      fish.ringT = (fish.ringT || 0) + dt;
      const k = (fish.ringT % 1.6) / 1.6, a = st === 'bite' || st === 'reel' ? 0.7 : 0.35;
      ring.position.set(tx, wy + 0.02, bobber.position.z); ring.scale.setScalar(0.6 + k * 3.4); ring.material.opacity = (1 - k) * a;
      if (st === 'result' || st === 'off') ring.visible = false;
    }
  }

  /* ------------------------------------------------ 毎フレーム ------ */
  Activities.update = function (dt, time) {
    if (!inited) return;
    // 採集スポットの出現・ゆらぎ
    for (let i = spots.length - 1; i >= 0; i--) {
      const sp = spots[i];
      if (sp.gone) { sp.t -= dt * 3; const k = Math.max(0, sp.t); sp.g.scale.setScalar(k * k); if (sp.t <= 0) { scene.remove(sp.g); spots.splice(i, 1); } continue; }
      if (sp.t < 1) { sp.t = Math.min(1, sp.t + dt * 2.2); sp.g.scale.setScalar(easeOutBack(sp.t)); }
      sp.g.position.y = sp.y + Math.sin(time * 1.6 + sp.ph) * 0.04 + 0.03;
      sp.sparkle -= dt;
      if (sp.sparkle <= 0) { sp.sparkle = R(2.2, 4.2); FX.sparkle(sp.x, sp.y + 0.5, sp.z, 3, 0xfff4c0); }
    }
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = R(14, 24); if (spots.filter(s => !s.gone).length < MAXSPOT()) spawnSpot(true); }
    updateFish(dt, time);
  };
})();
