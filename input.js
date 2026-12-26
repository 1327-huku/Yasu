'use strict';
/* ============================================================
   Input: オービットカメラ・ポインタ操作・キーボード
   ============================================================ */
const Input = {};
(function () {
  const cam = { az: 0.55, pol: 0.95, dist: 42, tx: 0, tz: 3, gaz: 0.55, gpol: 0.95, gdist: 42, gtx: 0, gtz: 3, shake: 0 };
  const target = Input.target = new THREE.Vector3(0, 0, 3);
  Input.auto = false;          // タイトル画面の自動回転
  Input.enabled = false;       // ゲーム開始前は操作しない
  let el, rect, hoverTile = null, lastHoverKey = '', painting = false, lastPaintKey = '', downInfo = null, mouseXY = { x: 0, y: 0, in: false };
  const pointers = new Map();
  let pinch = null, errT = 0, lastErr = '', lastFailAt = 0;
  const keys = new Set();
  let prevSpeed = 1;

  Input.setView = function (o) { Object.assign(cam, o); };

  function clampGoal() {
    cam.gpol = Math.max(0.25, Math.min(1.38, cam.gpol));
    cam.gdist = Math.max(10, Math.min(85, cam.gdist));
    cam.gtx = Math.max(-60, Math.min(60, cam.gtx)); cam.gtz = Math.max(-60, Math.min(60, cam.gtz));
  }
  Input.focus = (x, z) => { cam.gtx = x; cam.gtz = z; cam.gdist = 24; };
  function panBy(dx, dz) { cam.gtx += dx; cam.gtz += dz; clampGoal(); }
  function panScreen(px, py) {
    const k = 2 * cam.dist * Math.tan(THREE.MathUtils.degToRad(21)) / (rect.height || 600);
    const sa = Math.sin(cam.az), ca = Math.cos(cam.az);
    // 画面右 = (ca, -sa), 画面奥 = (-sa, -ca)
    panBy((-px * ca - py * sa) * k, (px * sa - py * ca) * k);
  }
  Input.cam = function (what) {
    if (what === 'left') cam.gaz -= 0.45; else if (what === 'right') cam.gaz += 0.45;
    else if (what === 'in') cam.gdist *= 0.8; else if (what === 'out') cam.gdist *= 1.25;
    clampGoal();
  };

  Input.init = function (canvas) {
    el = canvas; rect = el.getBoundingClientRect();
    UI.onCam = Input.cam;
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', () => { mouseXY.in = false; });
    el.addEventListener('wheel', e => { if (!Input.enabled) return; e.preventDefault(); cam.gdist *= Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.0016); clampGoal(); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', e => { keys.delete(e.code); if ((e.code === 'Space' || e.code === 'Enter') && Activities.active()) Activities.press(false); });
    window.addEventListener('blur', () => keys.clear());
    window.addEventListener('resize', () => { rect = el.getBoundingClientRect(); });
  };
  Input.refreshRect = () => { rect = el.getBoundingClientRect(); };

  /* ---------- ポインタ ---------- */
  function tileAtPointer(cx, cy) {
    const p = World.groundPoint(cx, cy, rect); if (!p) return null;
    const t = Field.tileAt(p.x, p.z); if (!t) return null;
    t.x = p.x; t.z = p.z; return t;
  }
  function onDown(e) {
    if (!Input.enabled) return;
    rect = el.getBoundingClientRect();
    try { el.setPointerCapture(e.pointerId); } catch (er) { /* noop */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, btn: e.button, type: e.pointerType });
    Sound.start();
    if (UI.state.photo) { if (e.button === 0) UI.shutter(); return; }
    if (pointers.size >= 2) { painting = false; downInfo = null; startPinch(); return; }
    if (e.button === 0) {
      const hit = World.pick(e.clientX, e.clientY, rect, Actors.pickables.concat(Activities.pickables));
      const tl = tileAtPointer(e.clientX, e.clientY);
      const onField = tl && Game.unlocked(tl.i, tl.j);
      const fs = Activities.fish.state;
      if (fs === 'bite' || fs === 'reel') { Activities.press(true); downInfo = { x: e.clientX, y: e.clientY, moved: false, mode: 'fishhold' }; return; }
      downInfo = { x: e.clientX, y: e.clientY, hit, moved: false, mode: hit && !onField ? 'click' : onField ? 'paint' : 'pan' };
      if (onField && Activities.active()) Activities.stopFishing();
      if (downInfo.mode === 'paint') { painting = true; lastPaintKey = ''; doAct(tl); }
    } else {
      downInfo = { x: e.clientX, y: e.clientY, moved: false, mode: e.button === 2 ? 'rotate' : 'pan' };
    }
  }
  function onMove(e) {
    mouseXY.x = e.clientX; mouseXY.y = e.clientY;
    const p = pointers.get(e.pointerId);
    mouseXY.in = e.target === el || !!p;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pointers.size >= 2) { updatePinch(); return; }
    if (!downInfo) return;
    if (!downInfo.moved && Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) > 5) downInfo.moved = true;
    if (downInfo.mode === 'rotate') { cam.gaz -= dx * 0.006; cam.gpol -= dy * 0.005; clampGoal(); }
    else if (downInfo.mode === 'pan' && downInfo.moved) panScreen(dx, dy);
    else if (downInfo.mode === 'paint' && painting && UI.state.tool !== 'place') {
      const tl = tileAtPointer(e.clientX, e.clientY); if (tl) doAct(tl);
    }
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId); if (!p) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0 && downInfo && downInfo.mode === 'fishhold') Activities.press(false);
    if (pointers.size === 0 && downInfo) {
      if (downInfo.mode === 'click' && !downInfo.moved && downInfo.hit) onClickObject(downInfo.hit);
      else if (downInfo.mode === 'pan' && !downInfo.moved) { /* 何もない所をタップ */ }
    }
    if (pointers.size === 0) { downInfo = null; painting = false; }
  }
  function startPinch() {
    const a = [...pointers.values()];
    pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), ang: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x), cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 };
  }
  function updatePinch() {
    if (!pinch) { startPinch(); return; }
    const a = [...pointers.values()]; if (a.length < 2) return;
    const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), ang = Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x), cx = (a[0].x + a[1].x) / 2, cy = (a[0].y + a[1].y) / 2;
    if (pinch.d > 8 && d > 8) cam.gdist *= pinch.d / d;
    let da = ang - pinch.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    cam.gaz -= da;
    panScreen(cx - pinch.cx, cy - pinch.cy);
    pinch.d = d; pinch.ang = ang; pinch.cx = cx; pinch.cy = cy; clampGoal();
  }

  /* ---------- 作業 ---------- */
  function doAct(tl) {
    const key = tl.i + ',' + tl.j + ',' + UI.state.tool;
    if (key === lastPaintKey) return; lastPaintKey = key;
    const st = UI.state;
    const r = Game.useTool(st.tool, tl.i, tl.j, { crop: st.crop, decor: st.decor });
    if (r.ok) { Actors.farmerGo(Field.tileX(tl.i), Field.tileZ(tl.j)); return; }
    const f = r.fail; if (!f || !f.msg) return;
    const now = performance.now();
    if (f.msg === lastErr && now - lastFailAt < 1500) return;
    lastErr = f.msg; lastFailAt = now;
    UI.toast(f.msg, 'warn'); Sound.sfx('error');
    UI.floatAt(Field.tileX(tl.i), 1.2, Field.tileZ(tl.j), f.msg.length > 10 ? '…' : f.msg, 'warn');
  }
  function onClickObject(hit) {
    const o = hit.obj, u = o.userData;
    if (u.animalId !== undefined) {
      const info = Actors.petAnimal(u.animalId);
      if (info && Game.pet(u.animalId)) {
        UI.floatAt(info.x, info.y, info.z, info.name, 'name'); UI.floatAt(info.x, info.y + 0.5, info.z, '♥', 'heart');
        Sound.sfx(info.type === 'chicken' ? 'cluck' : info.type === 'cow' ? 'moo' : 'baa'); Sound.sfx('pet');
      }
      return;
    }
    if (u.pickKind === 'forage') { if (Activities.active()) Activities.stopFishing(); Activities.collect(u.spot); return; }
    const k = u.interact && u.interact.kind;
    if (k === 'fish') { Activities.startFishing(); return; }
    const map = { market: 'market', board: 'orders', animals: 'ranch', barn: 'storage', house: 'house' };
    if (map[k]) { UI.openPanel(map[k]); Sound.sfx('tab'); }
    else if (k === 'mill') { UI.toast('風車が、ゆっくりまわっています。', ''); Sound.sfx('ui'); }
    else if (k === 'well') { UI.toast('つめたい水が湧いています。', ''); Sound.sfx('ui'); }
  }

  /* ---------- キーボード ---------- */
  function onKey(e) {
    const tg = e.target && e.target.tagName;
    if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') { if (e.code === 'Escape') e.target.blur(); return; }
    if (!Input.enabled) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    keys.add(e.code);
    const st = UI.state;
    if (/^Digit[1-7]$/.test(e.code)) { UI.setTool(UI.TOOLS[+e.code[5] - 1].id); Sound.sfx('tab'); return; }
    if (Activities.active() && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (!e.repeat) Activities.press(true); return; }
    switch (e.code) {
      case 'Space': e.preventDefault(); if (st.photo) { UI.shutter(); break; } if (st.speed === 0) UI.setSpeed(prevSpeed || 1); else { prevSpeed = st.speed; UI.setSpeed(0); } break;
      case 'BracketRight': { const s = [0, 1, 2, 4], k = Math.min(3, s.indexOf(st.speed) + 1); UI.setSpeed(s[k]); break; }
      case 'BracketLeft': { const s = [0, 1, 2, 4], k = Math.max(0, s.indexOf(st.speed) - 1); UI.setSpeed(s[k]); break; }
      case 'KeyM': UI.togglePanel('market'); break;
      case 'KeyO': UI.togglePanel('orders'); break;
      case 'KeyF': UI.photo(!st.photo); break;
      case 'Escape': if (Activities.active()) Activities.stopFishing(); else if (st.photo) UI.photo(false); else if (st.panel) UI.closePanel(); break;
      case 'Enter': if (st.photo) UI.shutter(); break;
      default: break;
    }
  }

  /* ---------- 毎フレーム ---------- */
  const _tip = { html: '' };
  Input.update = function (dt, time) {
    if (Input.auto) { cam.gaz += dt * 0.045; cam.gdist += (50 - cam.gdist) * Math.min(1, dt); cam.gpol += (0.86 - cam.gpol) * Math.min(1, dt); }
    if (Input.enabled && keys.size) {
      const sp = 22 * dt * (cam.dist / 40);
      let fx = 0, fz = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
      if (fx || fz) { const sa = Math.sin(cam.az), ca = Math.cos(cam.az); panBy((fx * ca - fz * sa) * sp, (-fx * sa - fz * ca) * sp); }
      if (keys.has('KeyQ')) cam.gaz -= dt * 1.4; if (keys.has('KeyE')) cam.gaz += dt * 1.4;
    }
    clampGoal();
    const k = 1 - Math.exp(-dt * 9);
    cam.az += (cam.gaz - cam.az) * k; cam.pol += (cam.gpol - cam.pol) * k; cam.dist += (cam.gdist - cam.dist) * k;
    cam.tx += (cam.gtx - cam.tx) * k; cam.tz += (cam.gtz - cam.tz) * k;
    target.set(cam.tx, World.H(cam.tx, cam.tz), cam.tz);
    const sp = Math.sin(cam.pol), c = World.camera;
    c.position.set(target.x + cam.dist * sp * Math.sin(cam.az), target.y + cam.dist * Math.cos(cam.pol), target.z + cam.dist * sp * Math.cos(cam.az));
    const gh = World.H(c.position.x, c.position.z) + 1.2; if (c.position.y < gh) c.position.y = gh;
    c.lookAt(target.x, target.y + 0.5, target.z);
    c.updateMatrixWorld();

    // ホバー(マウスのみ)
    if (!Input.enabled || UI.state.photo || !mouseXY.in || (pointers.size && [...pointers.values()][0].type !== 'mouse')) { Field.highlight(null, time); UI.tip(null); return; }
    const tg = document.elementFromPoint(mouseXY.x, mouseXY.y);
    if (tg !== el) { Field.highlight(null, time); UI.tip(null); return; }
    const hit = World.pick(mouseXY.x, mouseXY.y, rect, Actors.pickables.concat(Activities.pickables));
    const tl = tileAtPointer(mouseXY.x, mouseXY.y);
    const onField = tl && Game.unlocked(tl.i, tl.j);
    if (hit && !onField) {
      const u = hit.obj.userData; let html = '';
      if (u.pickKind === 'forage') html = '<b>' + esc(ITEMS[u.spot.id].name) + '</b><span>クリックで採集</span>';
      else if (u.animalId !== undefined) { const a = Game.get().animals.find(x => x.id === u.animalId); if (a) html = '<b>' + esc(a.name) + '</b><span>クリックでなでる</span>'; }
      else if (u.interact) html = '<b>' + esc(u.interact.label) + '</b>';
      Field.highlight(null, time); UI.tip(html, mouseXY.x + 16, mouseXY.y + 16); el.style.cursor = html ? 'pointer' : '';
      return;
    }
    el.style.cursor = '';
    if (!onField) { Field.highlight(null, time); UI.tip(null); return; }
    const list = Game.areaOffsets().map(o => ({ i: tl.i + o[0], j: tl.j + o[1], ok: Game.inGrid(tl.i + o[0], tl.j + o[1]) && Game.unlocked(tl.i + o[0], tl.j + o[1]) })).filter(h => Game.inGrid(h.i, h.j));
    Field.highlight(list, time);
    const t = Game.tile(tl.i, tl.j); let html = '';
    if (t.it) html = '<b>' + esc(DECOR[t.it].name) + '</b>';
    else if (t.c) {
      const c = CROPS[t.c], ripe = Game.isRipe(t), pct = Math.min(100, Math.round(t.g / Game.needDays(t) * 100));
      html = '<b>' + c.name + '</b><span>' + (ripe ? '収穫できます' : 'そだっています ' + pct + '%') + (t.w ? '' : ' ・ かわいている') + '</span>';
    } else html = t.s === 1 ? '<span>耕した土' + (t.w ? ' ・ しめっている' : '') + '</span>' : '<span>草地</span>';
    UI.tip(html, mouseXY.x + 16, mouseXY.y + 16);
  };
})();
