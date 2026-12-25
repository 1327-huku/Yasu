'use strict';
/* ============================================================
   畑: 区画・土・作物・設置物・ハイライトの見た目
   ============================================================ */
const Field = {};
(function () {
  let scene, grassPatch, soil, hlPool = [], hlTex;
  const N = GRID * GRID;
  const crops = new Array(N).fill(null), items = new Array(N).fill(null);
  const anim = new Array(N);            // {s: 0..1 目標, k: 現在, pop: 秒}
  const dirty = new Set();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();
  const GRASS_PAL = ['#7ec457', '#5fa84a', '#a8a047', '#d3e0e4'];
  let grassCol = new THREE.Color();

  const cx = i => (i - GRID / 2 + 0.5) * TILE, cz = j => (j - GRID / 2 + 0.5) * TILE;
  Field.tileX = cx; Field.tileZ = cz;
  Field.tileAt = function (x, z) {
    const i = Math.floor(x / TILE + GRID / 2), j = Math.floor(z / TILE + GRID / 2);
    return Game.inGrid(i, j) ? { i, j } : null;
  };

  Field.init = function (sc) {
    scene = sc;
    const gg = new THREE.BoxGeometry(1.86, 0.14, 1.86); gg.translate(0, 0.02, 0);
    grassPatch = new THREE.InstancedMesh(gg, new THREE.MeshStandardMaterial({ roughness: 1, map: grassDetailTexture() }), N);
    grassPatch.material.map.repeat.set(1, 1);
    grassPatch.receiveShadow = true; grassPatch.frustumCulled = false;
    const sb = new GeoBuilder();
    sb.box('#6a4a2e', 0, -0.08, 0, 1.86, 0.24, 1.86);
    for (const z of [-0.66, -0.22, 0.22, 0.66]) { sb.box('#7c5838', 0, 0.16, z, 1.7, 0.1, 0.3); sb.box('#8a6342', 0, 0.2, z, 1.64, 0.04, 0.2); }
    soil = new THREE.InstancedMesh(sb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), N);
    soil.receiveShadow = true; soil.castShadow = false; soil.frustumCulled = false;
    scene.add(grassPatch); scene.add(soil);
    for (let k = 0; k < N; k++) { anim[k] = { g: 0, gk: 0, s: 0, sk: 0, pop: 0 }; }
    // ハイライト用
    hlTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 9;
      const r = 20, x = 8, y = 8, W = w - 16, H = h - 16;
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + W, y, x + W, y + H, r); g.arcTo(x + W, y + H, x, y + H, r); g.arcTo(x, y + H, x, y, r); g.arcTo(x, y, x + W, y, r); g.closePath(); g.fill(); g.stroke();
    }, true);
    for (let k = 0; k < 9; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: hlTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.8 }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.32; m.visible = false; m.renderOrder = 3; scene.add(m); hlPool.push(m);
    }
    Field.colorGrass(0, 0);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) Field.sync(i, j, true);
    Game.on('tile', d => dirty.add(d.j * GRID + d.i));
    Game.on('till', d => { anim[d.j * GRID + d.i].pop = 0.32; FX.dirt(cx(d.i), cz(d.j)); });
    Game.on('plant', d => { anim[d.j * GRID + d.i].cpop = 0.5; FX.dirt(cx(d.i), cz(d.j), 0.25); });
    Game.on('water', d => { FX.drops(cx(d.i), cz(d.j), 1.0, 18); });
    Game.on('clear', d => FX.dirt(cx(d.i), cz(d.j)));
    Game.on('place', d => { FX.sparkle(cx(d.i), 0.4, cz(d.j), 12, 0xfff0b0); const it = items[d.j * GRID + d.i]; });
    Game.on('upgrade', d => { if (d.kind === 'land') { World.rebuildFence(); } });
    Game.on('sprinkle', d => { sprays.push({ x: cx(d.i), z: cz(d.j), t: 0 }); });
    Game.on('harvest', d => {
      const col = CROP_STYLE[d.crop] ? new THREE.Color(CROP_STYLE[d.crop].a).getHex() : 0x7cc65f;
      FX.leafBits(cx(d.i), cz(d.j), 0.8, col); FX.sparkle(cx(d.i), 0.7, cz(d.j), d.q ? 14 : 7, d.q ? 0xffe27a : 0xffffff);
    });
  };
  const sprays = [];

  /* 季節で変わる区画の草色 */
  Field.colorGrass = function (s0, bt) {
    _c.set(GRASS_PAL[s0]); const b = new THREE.Color(GRASS_PAL[(s0 + 1) % 4]); _c.lerp(b, bt).convertSRGBToLinear();
    grassCol.copy(_c);
    for (let k = 0; k < N; k++) {
      const v = 0.92 + ((k * 37) % 11) / 11 * 0.16;
      _c.copy(grassCol).multiplyScalar(v * 1.25); grassPatch.setColorAt(k, _c);
    }
    grassPatch.instanceColor.needsUpdate = true;
  };

  function setInst(mesh, k, i, j, y, sx, sy, sz) {
    _p.set(cx(i), y, cz(j)); _s.set(sx, sy, sz); _q.identity();
    mesh.setMatrixAt(k, _m.compose(_p, _q, _s));
  }
  const wetCol = new THREE.Color(0.5, 0.45, 0.45), dryCol = new THREE.Color(1.05, 1.0, 1.0);
  function writeTile(k, bounce) {
    const a = anim[k], i = k % GRID, j = Math.floor(k / GRID);
    const sv = a.sk > 0.02, gv = a.gk > 0.02;
    setInst(soil, k, i, j, 0, sv ? 1 : 0, sv ? Math.max(0.05, a.sk) * bounce : 0, sv ? 1 : 0);
    setInst(grassPatch, k, i, j, 0, gv ? 1 : 0, gv ? 1 : 0, gv ? 1 : 0);
    soil.instanceMatrix.needsUpdate = true; grassPatch.instanceMatrix.needsUpdate = true;
  }

  Field.sync = function (i, j, init) {
    const k = j * GRID + i, st = Game.tile(i, j), a = anim[k];
    const unl = Game.unlocked(i, j);
    // 区画
    const wantSoil = unl && st.s === 1 && !st.it ? 1 : 0, wantGrass = unl && !(st.s === 1 && !st.it) ? 1 : 0;
    a.s = wantSoil; a.g = wantGrass;
    if (init) { a.sk = a.s; a.gk = a.g; writeTile(k, 1); }
    soil.setColorAt(k, st.w ? wetCol : dryCol);
    soil.instanceColor.needsUpdate = true;
    World.revealFieldTile(i, j, unl);
    // 作物
    const old = crops[k];
    if (!st.c) {
      if (old) { old.userData.dying = 1; }
    } else {
      const stage = Game.stageOf(st), key = st.c + stage;
      let m = old;
      if (!m || m.userData.dying) {
        if (m) { scene.remove(m); }
        m = new THREE.Mesh(cropGeo(st.c, stage), MAT.crop);
        m.castShadow = true; m.receiveShadow = false;
        m.position.set(cx(i) + ((k * 13) % 7 - 3) * 0.02, 0.2, cz(j) + ((k * 7) % 5 - 2) * 0.02);
        m.rotation.y = (k * 2.399) % TAU;
        m.scale.setScalar(init ? 1 : 0.01); m.userData = { key, grow: init ? 1 : 0, pop: 0 };
        scene.add(m); crops[k] = m;
      } else if (m.userData.key !== key) {
        m.geometry = cropGeo(st.c, stage); m.userData.key = key; m.userData.pop = 0.45;
        if (stage === 3 && !init) FX.sparkle(cx(i), 0.8, cz(j), 8, 0xfff2a0);
      }
    }
    // 設置物
    const oi = items[k];
    if (st.it && (!oi || oi.userData.type !== st.it)) {
      if (oi) scene.remove(oi);
      const g = buildDecor(st.it); g.userData.type = st.it; g.position.set(cx(i), 0.05, cz(j));
      g.rotation.y = ((k * 1.7) % 1) * 0.6 - 0.3;
      if (st.it === 'bench') g.rotation.y = 0;
      g.scale.setScalar(init ? 1 : 0.01); g.userData.pop = init ? 0 : 0.5; g.userData.k = init ? 1 : 0; g.userData.ti = i; g.userData.tj = j;
      if (st.it === 'lantern') {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: 0xffcf80, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, fog: false }));
        sp.scale.set(3.4, 3.4, 1); sp.position.y = 1.15; g.add(sp); g.userData.sprite = sp;
      }
      scene.add(g); items[k] = g;
    } else if (!st.it && oi) { scene.remove(oi); items[k] = null; }
  };

  const bounds = [0, 0.25, 0.6, 1];
  let accum = 0, rt = 0;
  Field.update = function (dt, time) {
    rt = time;
    for (const k of dirty) { Field.sync(k % GRID, Math.floor(k / GRID)); }
    dirty.clear();
    // 区画アニメ
    for (let k = 0; k < N; k++) {
      const a = anim[k];
      if (Math.abs(a.sk - a.s) > 0.001 || Math.abs(a.gk - a.g) > 0.001 || a.pop > 0) {
        a.sk += (a.s - a.sk) * Math.min(1, dt * 14); a.gk += (a.g - a.gk) * Math.min(1, dt * 14);
        let bounce = 1;
        if (a.pop > 0) { a.pop = Math.max(0, a.pop - dt); bounce = 1 + Math.sin((1 - a.pop / 0.32) * Math.PI) * 0.22; }
        writeTile(k, bounce);
      }
    }
    // 作物の成長スケール
    let ripeList = null;
    for (let k = 0; k < N; k++) {
      const m = crops[k]; if (!m) continue;
      const u = m.userData;
      if (u.dying) { u.grow = Math.max(0, u.grow - dt * 5); m.scale.setScalar(Math.max(0.001, u.grow)); if (u.grow <= 0) { scene.remove(m); crops[k] = null; } continue; }
      const st = Game.tile(k % GRID, Math.floor(k / GRID)); if (!st.c) continue;
      const stage = Game.stageOf(st), need = Game.needDays(st), f = st.g / need;
      let frac;
      if (st.r) frac = clamp(f, 0, 1);
      else { const lo = bounds[stage], hi = bounds[stage + 1] || 1; frac = stage === 3 ? 1 : clamp((f - lo) / (hi - lo), 0, 1); }
      let target = 0.8 + 0.2 * frac;
      u.grow += (target - u.grow) * Math.min(1, dt * 4);
      let sc = u.grow;
      if (u.pop > 0) { u.pop = Math.max(0, u.pop - dt); sc *= 1 + Math.sin((1 - u.pop / 0.45) * Math.PI) * 0.18; }
      const wob = stage === 3 ? 1 + Math.sin(time * 2.2 + k) * 0.015 : 1;
      m.scale.set(sc * wob, sc * (stage === 3 ? 1 + Math.sin(time * 2.2 + k) * 0.02 : 1), sc * wob);
      if (stage === 3) (ripeList = ripeList || []).push(k);
    }
    accum += dt;
    if (accum > 0.7 && ripeList) { accum = 0; const k = ripeList[Math.floor(Math.random() * ripeList.length)]; FX.sparkle(cx(k % GRID), 0.9, cz(Math.floor(k / GRID)), 2, 0xfff2a0); }
    // 設置物
    const glow = World.env.glow || 0;
    for (let k = 0; k < N; k++) {
      const g = items[k]; if (!g) continue; const u = g.userData;
      if (u.k < 1) { u.pop = Math.max(0, u.pop - dt); u.k = 1 - u.pop / 0.5; g.scale.setScalar(Math.max(0.01, easeOutBack(clamp(u.k, 0, 1)))); }
      if (u.spin) u.spin.rotation.y += dt * 2.5;
      if (u.sprite) u.sprite.material.opacity = glow * 0.85;
      if (u.fountain && Math.random() < dt * 20) { const px = cx(u.ti), pz = cz(u.tj); FX.emit({ x: px, y: 1.35, z: pz, vx: (Math.random() - 0.5) * 0.8, vy: 2.6 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.8, life: 0.9, size: 0.14, size1: 0.07, color: 0xbfe6ff, alpha: 0.9, grav: 8 }); }
    }
    // スプリンクラーの噴霧
    for (let n = sprays.length - 1; n >= 0; n--) {
      const s = sprays[n]; s.t += dt;
      if (s.t > 2.4) { sprays.splice(n, 1); continue; }
      for (let r = 0; r < 3; r++) {
        const a = time * 6 + r * 2.1;
        FX.emit({ x: s.x, y: 0.75, z: s.z, vx: Math.cos(a) * 3.2, vy: 3.4, vz: Math.sin(a) * 3.2, life: 0.8, size: 0.14, size1: 0.07, color: 0xa8dcff, alpha: 0.85, grav: 9 });
      }
    }
  };

  /* ハイライト: list = [{i,j,ok}] */
  Field.highlight = function (list, time) {
    for (let n = 0; n < hlPool.length; n++) {
      const m = hlPool[n], h = list && list[n];
      if (!h) { m.visible = false; continue; }
      m.visible = true; m.position.x = cx(h.i); m.position.z = cz(h.j);
      m.material.color.set(h.ok ? 0xffffff : 0xff9a8a);
      const pulse = 1 + Math.sin(time * 5) * 0.025; m.scale.set(pulse, pulse, 1);
      m.material.opacity = (h.ok ? 0.85 : 0.6) * (n === 0 ? 1 : 0.7);
    }
  };
})();
