'use strict';
/* ============================================================
   いきもの: 農夫・お手伝いさん・犬・家畜・アヒル・小鳥・蝶・ホタル・花火
   ============================================================ */
const Actors = {};
(function () {
  let scene;
  const R = (a, b) => a + Math.random() * (b - a);
  const PEN = {
    chicken: { x0: 26.9, x1: 35.1, z0: -9.1, z1: -2.9 },
    cow: { x0: 27, x1: 45, z0: 5, z1: 17 },
    sheep: { x0: 27, x1: 45, z0: 5, z1: 17 }
  };
  const F = { x: 4, z: 9, yaw: 0, tx: 4, tz: 9, face: null, idle: 0, moving: 0 };
  let farmer, dog, helpers = [], animals = new Map(), ducks = [], birds = [], flies = [], fireflies, ffPos, ffCol, rockets = [], fwTimer = 3;
  const claimed = new Set();
  Actors.pickables = [];

  Actors.init = function (sc) {
    scene = sc;
    farmer = Models.character({ shirt: '#5e9bd0', pants: '#6a5a8a', hair: '#4a3223' });
    farmer.root.position.set(F.x, World.H(F.x, F.z), F.z); scene.add(farmer.root); farmer.setTool('basket');
    dog = Models.dog(); dog.position.set(F.x + 2, World.H(F.x + 2, F.z), F.z + 1); scene.add(dog);
    dog.userData.st = { x: F.x + 2, z: F.z + 1, yaw: 0, phase: 0, mov: 0 };
    for (let i = 0; i < 3; i++) {
      const d = Models.duck(); scene.add(d);
      ducks.push({ m: d, a: R(0, TAU), rad: R(2.5, 6), sp: R(0.12, 0.22) * (Math.random() < 0.5 ? -1 : 1), ph: R(0, 9) }); }
    for (let i = 0; i < 8; i++) {
      const b = Models.bird(); scene.add(b);
      birds.push({ m: b, a: R(0, TAU), rad: R(28, 80), h: R(34, 58), sp: R(0.05, 0.1) * (i % 2 ? 1 : -1), cx: R(-20, 20), cz: R(-30, 10), ph: R(0, 9) });
    }
    const bcol = ['#ffd24a', '#ff9a5c', '#ffffff', '#9fd0ff', '#f6a6d0'];
    for (let i = 0; i < 14; i++) {
      const b = Models.butterfly(bcol[i % bcol.length]); scene.add(b);
      let hx, hz, g = 0; do { const a = R(0, TAU), d = R(8, 48); hx = Math.cos(a) * d; hz = Math.sin(a) * d; } while (World.blocked(hx, hz, 0) && g++ < 30);
      flies.push({ m: b, hx, hz, ph: R(0, 99), amp: R(2, 5), sp: R(0.25, 0.5), h: R(0.7, 1.8) });
    }
    // ホタル
    const NF = 140; ffPos = new Float32Array(NF * 3); ffCol = new Float32Array(NF * 3);
    for (let i = 0; i < NF; i++) {
      const near = i % 2 === 0, a = R(0, TAU), d = near ? R(2, 9) : R(14, 34);
      const cxp = near ? World.POND.x : 0, czp = near ? World.POND.z : 0;
      ffPos[i * 3] = cxp + Math.cos(a) * d; ffPos[i * 3 + 2] = czp + Math.sin(a) * d; ffPos[i * 3 + 1] = R(0.6, 2.6);
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(ffPos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
    fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.42, map: softDotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    fireflies.frustumCulled = false; scene.add(fireflies);
    // 既存のどうぶつ / お手伝いさん
    Actors.syncAnimals(); Actors.syncHelpers();
    Game.on('animal+', () => Actors.syncAnimals());
    Game.on('helper+', () => Actors.syncHelpers());
  };

  /* ---------------- 農夫 ---------------- */
  Actors.farmerGo = function (x, z) {
    F.arrive = null;
    const dx = F.x - x, dz = F.z - z, d = Math.hypot(dx, dz);
    if (d > 1.7) { F.tx = x + dx / d * 1.6; F.tz = z + dz / d * 1.6; }
    F.face = { x, z };
  };
  Actors.farmerAct = function (kind, x, z) {
    F.arrive = null;
    const tool = { till: 'hoe', plant: 'seedbag', water: 'can', harvest: 'basket', clear: 'shovel', place: 'seedbag' }[kind] || 'basket';
    if (farmer.toolName !== tool) farmer.setTool(tool);
    if (farmer.act <= 0.1) farmer.act = 1;
    F.face = { x, z };
    const d = Math.hypot(F.x - x, F.z - z);
    if (d > 2.4) { const dx = F.x - x, dz = F.z - z; F.tx = x + dx / d * 1.6; F.tz = z + dz / d * 1.6; }
  };
  Actors.farmerPos = () => ({ x: F.x, z: F.z });
  /** 指定の場所まで歩く(正確に)。着いたら cb */
  Actors.farmerWalk = function (x, z, face, cb) { F.tx = x; F.tz = z; F.face = face || null; F.arrive = cb || null; };
  Actors.farmerTool = name => { if (farmer.toolName !== name) farmer.setTool(name); };
  Actors.farmerYaw = () => F.yaw;

  function moveToward(o, tx, tz, dt, maxSp) {
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const sp = Math.min(maxSp, d * 4.5 + 0.8);
    const step = Math.min(d, sp * dt);
    o.x += dx / d * step; o.z += dz / d * step;
    return sp / maxSp;
  }
  function turn(cur, target, dt, rate) { return cur + angDiff(cur, target) * (1 - Math.exp(-rate * dt)); }

  /* ---------------- お手伝いさん ---------------- */
  const HCOL = [['#e8a1b5', '#8a5a4a', true], ['#8cc7a1', '#3b2c22', false], ['#f2c46a', '#6a3a2a', true], ['#9fb7e8', '#2e2a3a', false]];
  Actors.syncHelpers = function () {
    const list = Game.get().helpers;
    if (helpers.length > list.length) { for (const h of helpers) scene.remove(h.ch.root); helpers = []; claimed.clear(); }
    while (helpers.length < list.length) {
      const i = helpers.length, c = HCOL[i % 4];
      const ch = Models.character({ shirt: c[0], hair: c[1], long: c[2], pants: '#5d6b86', hatCol: '#efd9a0', ribbon: '#5e8f77' });
      const x = -20 + i * 1.5, z = -8;
      ch.root.position.set(x, World.H(x, z), z); scene.add(ch.root); ch.setTool('basket');
      helpers.push({ ch, x, z, yaw: 0, state: 'idle', cd: 1 + i * 0.7, task: null, kind: null, timer: 0, mov: 0 });
    }
  };
  function helperUpdate(h, dt) {
    const S = Game.get();
    if (h.state === 'idle') {
      h.cd -= dt; h.mov = 0;
      if (h.cd <= 0) {
        let t = null, kind = null;
        for (const k of ['harvest', 'water', 'plant']) { t = Game.helperTask(k, claimed); if (t) { kind = k; break; } }
        if (t) { h.task = t; h.kind = kind; h.key = t.j * GRID + t.i; claimed.add(h.key); h.state = 'walk'; }
        else { h.cd = 1.5; h.wander = { x: R(-22, -10), z: R(-12, -4) }; h.state = 'home'; }
      }
    } else if (h.state === 'home') {
      const sp = moveToward(h, h.wander.x, h.wander.z, dt, 2.6); h.mov = sp;
      if (sp === 0) { h.state = 'idle'; h.cd = R(1, 2.5); }
      else { h.yaw = turn(h.yaw, Math.atan2(h.wander.x - h.x, h.wander.z - h.z), dt, 8); }
    } else if (h.state === 'walk') {
      const tx = Field.tileX(h.task.i), tz = Field.tileZ(h.task.j);
      const dx = h.x - tx, dz = h.z - tz, d = Math.hypot(dx, dz) || 1;
      const sx = tx + dx / d * 1.45, sz = tz + dz / d * 1.45;
      h.mov = moveToward(h, sx, sz, dt, 6.2);
      h.yaw = turn(h.yaw, Math.atan2(tx - h.x, tz - h.z), dt, 8);
      if (Math.hypot(h.x - sx, h.z - sz) < 0.25) { h.state = 'work'; h.timer = 0.6; h.ch.setTool({ harvest: 'basket', water: 'can', plant: 'seedbag' }[h.kind]); h.ch.act = 1; h.mov = 0; }
    } else if (h.state === 'work') {
      h.timer -= dt; h.mov = 0;
      h.yaw = turn(h.yaw, Math.atan2(Field.tileX(h.task.i) - h.x, Field.tileZ(h.task.j) - h.z), dt, 10);
      if (h.timer <= 0) {
        const { i, j } = h.task;
        if (h.kind === 'harvest') Game.harvest(i, j, true);
        else if (h.kind === 'water') Game.water(i, j);
        else if (h.kind === 'plant') Game.plant(i, j, S.auto.crop);
        claimed.delete(h.key); h.task = null; h.state = 'idle'; h.cd = 0.15;
      }
    }
    h.ch.root.position.set(h.x, World.H(h.x, h.z), h.z);
    h.ch.root.rotation.y = h.yaw;
    h.ch.animate(dt, h.mov, 0);
  }

  /* ---------------- 家畜 ---------------- */
  Actors.syncAnimals = function () {
    const list = Game.get().animals, ids = new Set(list.map(a => a.id));
    for (const [id, e] of animals) if (!ids.has(id)) { scene.remove(e.m); animals.delete(id); const k = Actors.pickables.indexOf(e.m); if (k >= 0) Actors.pickables.splice(k, 1); }
    for (const a of list) {
      if (animals.has(a.id)) continue;
      const m = a.type === 'chicken' ? Models.chicken(Math.floor(Game.get().animals.indexOf(a) % 3)) : a.type === 'sheep' ? Models.sheep() : Models.cow();
      const pen = PEN[a.type], x = R(pen.x0 + 1, pen.x1 - 1), z = R(pen.z0 + 1, pen.z1 - 1);
      m.position.set(x, 0, z); m.userData.animalId = a.id;
      const hit = new THREE.Mesh(new THREE.SphereGeometry(m.userData.hitR, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = m.userData.hitR * 0.8; m.add(hit);
      scene.add(m); Actors.pickables.push(m);
      animals.set(a.id, { m, a, x, z, yaw: R(0, TAU), tx: x, tz: z, state: 'idle', timer: R(0.5, 3), hop: 0, bob: 0, born: 1 });
      m.scale.multiplyScalar(0.01); m.userData.base = m.scale.x * 100;
    }
  };
  function animalUpdate(e, dt, time) {
    const a = e.a, pen = PEN[a.type], sp = a.type === 'chicken' ? 1.5 : a.type === 'sheep' ? 1.0 : 0.8;
    if (e.born > 0) { e.born = Math.max(0, e.born - dt * 1.4); const s = e.m.userData.base * easeOutBack(1 - e.born); e.m.scale.setScalar(Math.max(0.01, s)); }
    let moving = 0;
    if (e.state === 'idle') {
      e.timer -= dt;
      if (e.timer <= 0) { e.state = 'walk'; e.tx = R(pen.x0 + 1, pen.x1 - 1); e.tz = R(pen.z0 + 1, pen.z1 - 1); }
    } else {
      moving = moveToward(e, e.tx, e.tz, dt, sp);
      if (moving === 0) { e.state = 'idle'; e.timer = R(1.5, 5); }
      else e.yaw = turn(e.yaw, Math.atan2(e.tx - e.x, e.tz - e.z), dt, 4);
    }
    const head = e.m.userData.head;
    if (head) {
      const eating = e.state === 'idle';
      const pk = a.type === 'chicken' ? Math.max(0, Math.sin(time * 7 + e.x * 3)) * 0.9 : Math.max(0, Math.sin(time * 1.2 + e.x)) * 0.7;
      head.rotation.x = damp(head.rotation.x, eating ? pk : 0, 12, dt);
    }
    e.hop = Math.max(0, e.hop - dt * 2.2);
    const jump = Math.sin((1 - e.hop) * Math.PI) * (e.hop > 0 ? 0.55 : 0);
    e.bob += dt * (6 + moving * 4);
    e.m.position.set(e.x, World.H(e.x, e.z) + Math.abs(Math.sin(e.bob)) * 0.07 * moving + jump, e.z);
    e.m.rotation.y = e.yaw; e.m.rotation.z = Math.sin(e.bob) * 0.03 * moving;
  }
  Actors.petAnimal = function (id) {
    const e = animals.get(id); if (!e) return null;
    e.hop = 1; e.state = 'idle'; e.timer = 2;
    FX.hearts(e.x, 1.4, e.z);
    return { x: e.x, y: 1.8, z: e.z, name: e.a.name, type: e.a.type };
  };
  Actors.animalPos = id => { const e = animals.get(id); return e ? { x: e.x, z: e.z } : null; };

  /* ---------------- 毎フレーム ---------------- */
  Actors.update = function (dt, time, camTarget) {
    const env = World.env, S = Game.get();
    // 農夫
    const sp = moveToward(F, F.tx, F.tz, dt, 8.5); F.moving = sp;
    if (F.arrive && Math.hypot(F.tx - F.x, F.tz - F.z) < 0.12) { const cb = F.arrive; F.arrive = null; cb(); }
    if (sp > 0.05) F.yaw = turn(F.yaw, Math.atan2(F.tx - F.x, F.tz - F.z), dt, 10);
    else if (F.face) F.yaw = turn(F.yaw, Math.atan2(F.face.x - F.x, F.face.z - F.z), dt, 8);
    let fy = World.H(F.x, F.z); const dk = World.dock;
    if (dk && F.x < dk.x0 && F.x > dk.x1 - 0.6 && Math.abs(F.z - dk.z) < 0.9) fy = Math.max(fy, dk.y);
    farmer.root.position.set(F.x, fy, F.z); farmer.root.rotation.y = F.yaw;
    farmer.animate(dt, sp, time);
    // 犬
    const d = dog.userData, st = d.st;
    const dx = F.x - st.x, dz = F.z - st.z, dd = Math.hypot(dx, dz);
    let dm = 0;
    if (dd > 3.2) { const tx = F.x - dx / dd * 2.2, tz = F.z - dz / dd * 2.2; dm = moveToward(st, tx, tz, dt, 7.5); st.yaw = turn(st.yaw, Math.atan2(dx, dz), dt, 9); }
    else if (dd < 1.4) { dm = moveToward(st, st.x - dx / (dd || 1) * 2, st.z - dz / (dd || 1) * 2, dt, 3.2); }
    st.mov = damp(st.mov, dm, 8, dt); st.phase += dt * (10 + st.mov * 6);
    dog.position.set(st.x, World.H(st.x, st.z), st.z); dog.rotation.y = st.yaw;
    const sw = Math.sin(st.phase) * 0.7 * st.mov;
    d.legs[0].rotation.x = sw; d.legs[3].rotation.x = sw; d.legs[1].rotation.x = -sw; d.legs[2].rotation.x = -sw;
    d.tail.rotation.z = Math.sin(time * (st.mov > 0.2 ? 14 : 7)) * 0.5;
    d.head.rotation.x = Math.sin(time * 1.3) * 0.05;
    dog.position.y += Math.abs(Math.sin(st.phase)) * 0.05 * st.mov;
    // お手伝いさん
    for (const h of helpers) helperUpdate(h, dt);
    // 家畜
    for (const e of animals.values()) animalUpdate(e, dt, time);

    // アヒル
    const winter = env.season === 3, P = World.POND;
    for (const du of ducks) {
      du.m.visible = !winter;
      if (winter) continue;
      du.a += du.sp * dt;
      const rr = du.rad + Math.sin(time * 0.2 + du.ph) * 1.4, x = P.x + Math.cos(du.a) * rr, z = P.z + Math.sin(du.a) * rr;
      du.m.position.set(x, P.level + 0.02 + Math.sin(time * 2 + du.ph) * 0.02, z);
      du.m.rotation.y = Math.atan2(-Math.sin(du.a) * Math.sign(du.sp) * 1, Math.cos(du.a) * Math.sign(du.sp) * 1) + Math.PI / 2 * 0 + Math.atan2(0, 1);
      du.m.rotation.y = Math.atan2(-Math.sin(du.a) * du.sp, Math.cos(du.a) * du.sp);
      du.m.rotation.z = Math.sin(time * 2 + du.ph) * 0.03;
    }
    // 小鳥
    const birdVis = env.day > 0.4 && env.rain < 0.3 && env.snow < 0.3;
    const nb = winter ? 3 : 8;
    birds.forEach((b, i) => {
      b.m.visible = birdVis && i < nb; if (!b.m.visible) return;
      b.a += b.sp * dt;
      const x = b.cx + Math.cos(b.a) * b.rad, z = b.cz + Math.sin(b.a) * b.rad, y = b.h + Math.sin(time * 0.4 + b.ph) * 3;
      b.m.position.set(x, y, z);
      b.m.rotation.y = Math.atan2(-Math.sin(b.a) * b.sp, Math.cos(b.a) * b.sp);
      const f = Math.sin(time * 9 + b.ph) * 0.7;
      b.m.userData.wingL.rotation.z = f; b.m.userData.wingR.rotation.z = -f;
      b.m.rotation.z = Math.sin(time * 0.6 + b.ph) * 0.15;
    });
    // 蝶
    const bvis = env.day > 0.55 && env.rain < 0.2 && env.snow < 0.1 && env.season !== 3 && (env.s0 !== 2 || env.bt < 0.6);
    for (const f of flies) {
      f.m.visible = bvis; if (!bvis) continue;
      const t = time * f.sp + f.ph;
      const x = f.hx + Math.sin(t) * f.amp + Math.sin(t * 2.3) * 1.2, z = f.hz + Math.cos(t * 0.8) * f.amp + Math.cos(t * 1.9) * 1.1;
      const y = World.H(x, z) + f.h + Math.sin(t * 3.1) * 0.35;
      const px = f.m.position.x, pz = f.m.position.z;
      f.m.position.set(x, y, z);
      if (Math.abs(x - px) + Math.abs(z - pz) > 0.001) f.m.rotation.y = Math.atan2(x - px, z - pz);
      const w = Math.sin(time * 16 + f.ph) * 0.9;
      f.m.userData.wingL.rotation.z = w; f.m.userData.wingR.rotation.z = -w;
    }
    // ホタル
    const ffOn = env.night > 0.55 && env.rain < 0.2 && env.snow < 0.1 && env.season !== 3;
    fireflies.visible = ffOn;
    if (ffOn) {
      const n = ffPos.length / 3, k = (env.night - 0.55) / 0.45 * (env.season === 1 ? 1 : 0.55);
      for (let i = 0; i < n; i++) {
        ffPos[i * 3] += Math.sin(time * 0.5 + i) * 0.25 * dt; ffPos[i * 3 + 2] += Math.cos(time * 0.43 + i * 1.7) * 0.25 * dt; ffPos[i * 3 + 1] += Math.sin(time * 0.9 + i * 2.3) * 0.12 * dt;
        const fl = Math.max(0, Math.sin(time * (0.9 + (i % 5) * 0.25) + i * 3.1)); const v = fl * fl * k;
        ffCol[i * 3] = 0.85 * v; ffCol[i * 3 + 1] = 1.0 * v; ffCol[i * 3 + 2] = 0.35 * v;
      }
      fireflies.geometry.attributes.position.needsUpdate = true; fireflies.geometry.attributes.color.needsUpdate = true;
    }
    // 煙突の煙
    const smokeRate = env.season === 1 ? 1.2 : 4.5;
    if (World.chimney && (env.night > 0.2 || env.day < 0.9 || env.season === 3 || env.cloud > 0.5) && Math.random() < dt * smokeRate) FX.smoke(World.chimney.x, World.chimney.y, World.chimney.z, env.wind);
    // 花火
    if (Game.isFestival() && env.season === 1 && Game.hour() > 19.3 && Game.hour() < 21.8 && env.night > 0.5 && env.cloud < 0.9) {
      fwTimer -= dt;
      if (fwTimer <= 0) {
        fwTimer = R(1.1, 2.6);
        const x = R(-50, 50), z = R(-95, -60), y = R(38, 58);
        rockets.push({ x, y: 2, z: z, vy: (y - 2) / 0.95, ty: y, t: 0, col: [0xff6b6b, 0xffd24a, 0x7ad0ff, 0xb58cff, 0x7aff9c, 0xff9ad0][Math.floor(Math.random() * 6)], big: Math.random() < 0.4 });
      }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.t += dt; r.y += r.vy * dt;
      FX.spark(r.x, r.y, r.z, 0xffd9a0);
      if (r.y >= r.ty) {
        FX.burst(r.x, r.y, r.z, r.col, r.big ? 170 : 110, r.big ? 24 : 17, 2.1, 1.6, 7);
        if (r.big) FX.burst(r.x, r.y, r.z, 0xffffff, 60, 11, 1.8, 1.2, 6);
        FX.burst(r.x, r.y, r.z, 0xfff2c0, 14, 3, 0.5, 5, 0);
        if (Actors.onBoom) Actors.onBoom(r.big);
        rockets.splice(i, 1);
      }
    }
  };
})();
