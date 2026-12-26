'use strict';
/* ============================================================
   main: 起動・メインループ・イベント接続
   ============================================================ */
(function () {
  const $ = s => document.querySelector(s);
  const app = $('#app'), canvas = $('#gl');
  let awaySec = 0;
  let started = false, last = 0, clock = 0, fpsAcc = 0, fpsN = 0, qualDrops = 0, qualTimer = 0, userQuality = false;

  function fatal(msg) {
    const e = $('#load-err'); e.hidden = false; e.textContent = msg;
    const t = $('#load-text'); if (t) t.textContent = '';
  }
  window.addEventListener('error', ev => { if (!started && $('#loading') && !$('#loading').classList.contains('done')) fatal('読み込み中にエラーが起きました: ' + (ev.message || '')); });

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* noop */ } }
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* noop */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* noop */ } }
  };

  // オフライン対応: Service Worker を登録(対応していない環境では何もしない)
  function registerOffline() {
    try {
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }
    } catch (e) { /* noop */ }
  }

  async function boot() {
    registerOffline();
    if (typeof THREE === 'undefined') { fatal('3Dライブラリ(three.js)を読み込めませんでした。ネットワークを確認して、ページを再読み込みしてください。'); return; }
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) { fatal('このブラウザでは3D表示(WebGL)が使えないようです。別のブラウザでお試しください。'); return; }

    const saved = Game.loadSaved();
    awaySec = saved && saved.savedAt ? (Date.now() - saved.savedAt) / 1000 : 0;
    Game.init(saved || undefined);

    const q = ls.get('yasuragi-q'); userQuality = !!q;
    const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    World.quality = q || (mobile ? 'mid' : 'high');
    World.canvasEl = canvas;
    const fill = $('#load-fill'), text = $('#load-text');
    try {
      await World.init(canvas, (f, label) => { fill.style.width = Math.round(f * 100) + '%'; if (label) text.textContent = label; });
    } catch (e) {
      console.error(e); fatal('3Dの準備に失敗しました: ' + (e && e.message ? e.message : e)); return;
    }
    text.textContent = '農園をととのえています…';
    await new Promise(r => setTimeout(r, 16));
    FX.init(World.scene);
    Field.init(World.scene);
    Actors.init(World.scene);
    Activities.init(World.scene);
    World.onSeason = (s0, bt) => Field.colorGrass(s0, bt);
    Actors.onBoom = big => Sound.sfx('boom');
    renderIcons(112);
    UI.init();
    Input.init(canvas);

    const resize = () => {
      const w = Math.max(2, app.clientWidth), h = Math.max(2, app.clientHeight);
      World.resize(w, h); FX.setScale(World.pixelH || h, World.camera.fov); Input.refreshRect();
    };
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(app); else window.addEventListener('resize', resize);
    World.onQuality = resize;

    wireGame();
    wireTitle(!!saved);
    fill.style.width = '100%';

    // タイトル画面
    app.classList.add('title');
    Input.auto = true; Input.enabled = false;
    $('#title').hidden = false;
    $('#loading').classList.add('done'); setTimeout(() => { $('#loading').style.display = 'none'; }, 900);

    if (ss.get('yasuragi-autostart')) { ss.del('yasuragi-autostart'); start(); }
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function wireTitle(hasSave) {
    const c = $('#btn-continue'), n = $('#btn-new');
    c.hidden = !hasSave;
    c.addEventListener('click', () => { Sound.start(); Sound.sfx('ui'); start(); });
    n.addEventListener('click', () => {
      Sound.start(); Sound.sfx('ui');
      if (hasSave) { Game.wipe(); ss.set('yasuragi-autostart', '1'); location.reload(); } else start();
    });
    if (hasSave) n.textContent = 'はじめから (データを消す)';
  }

  function start() {
    if (started) return;
    started = true;
    Sound.start();
    // 留守の間の進み(最大2日ぶん)
    if (awaySec > 30) {
      const days = Math.min(2, awaySec / DAY_SECONDS);
      UI._quiet = true;
      const r = Game.offline(days);
      UI._quiet = false;
      UI.awayCard(r, awaySec);
      awaySec = 0;
    }
    app.classList.remove('title'); $('#title').hidden = true;
    Input.auto = false; Input.enabled = true;
    Input.setView({ gaz: 0.55, gpol: 0.95, gdist: 40, gtx: 0, gtz: 3 });
    UI.renderBar(); UI.refreshBadges();
    const S = Game.get();
    if (S.day === 0 && !S.flags.tutDone) { UI.toast('ようこそ、やすらぎ農園へ', 'good'); setTimeout(() => UI.toast('草地をクリックして、畑を耕してみましょう'), 1200); }
    else UI.toast('おかえりなさい', 'good');
    Game.checkAch();
  }

  function wireGame() {
    const pos = d => ({ x: Field.tileX(d.i), z: Field.tileZ(d.j) });
    const farm = (kind, sfx) => d => { const p = pos(d); if (!d.helper) Actors.farmerAct(kind, p.x, p.z); if (sfx) Sound.sfx(sfx); };
    Game.on('till', farm('till', 'till'));
    Game.on('plant', farm('plant', 'plant'));
    Game.on('water', farm('water', 'water'));
    Game.on('clear', farm('clear', 'clear'));
    Game.on('place', farm('place', 'place'));
    Game.on('remove', () => Sound.sfx('clear'));
    Game.on('harvest', d => {
      const p = pos(d); if (!d.helper) Actors.farmerAct('harvest', p.x, p.z);
      Sound.sfx(d.q ? 'harvestQ' : 'harvest');
      if (d.sold) { Sound.sfx('coin'); UI.floatAt(p.x, 1.4, p.z, '+' + fmt(d.sold) + ' コイン', 'coin'); }
      else UI.floatAt(p.x, 1.4, p.z, '+' + d.n + ' ' + CROPS[d.crop].name + (d.q ? ' ✦' : ''), 'xp');
    });
    Game.on('upgrade', () => Sound.sfx('level'));
    Game.on('water', () => { const S = Game.get(); if (!S.flags.idleHint && S.tut.water) { S.flags.idleHint = 1; setTimeout(() => UI.toast('作物をまつ間は、桟橋で釣りや、野山の採集もできます'), 2500); } });
    UI.onSleep = () => {
      if (UI.state.sleeping) { UI.wake(); Sound.sfx('tab'); return; }   // もう一度押すと起きる
      Activities.stopFishing(); UI.sleep(); Sound.sfx('ui');
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden && started) Game.save(); });
    window.addEventListener('pagehide', () => { if (started) Game.save(); });
    setInterval(() => { if (started) Game.save(); }, 15000);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    clock += dt;

    if (started) {
      const st = UI.state;
      let dd = 0;
      if (st.sleeping) {
        // 目標の6時は寝た瞬間に固定する(日が変わるたびに目標がずれないように)
        const rem = st.sleepUntil - Game.get().t;
        dd = Math.max(0, Math.min(rem, dt * 45 / DAY_SECONDS));
      } else dd = dt * st.speed / DAY_SECONDS;
      if (dd > 0) Game.tick(dd);
      if (st.sleeping && Game.get().t >= st.sleepUntil - 1e-6) UI.wake();
      // 画質の自動調整
      if (!userQuality && World.quality !== 'low') {
        fpsAcc += dt; fpsN++; qualTimer += dt;
        if (qualTimer > 5) {
          const avg = fpsAcc / fpsN;
          if (avg > 1 / 28 && qualDrops < 2) { qualDrops++; World.setQuality(World.quality === 'high' ? 'mid' : 'low'); }
          fpsAcc = 0; fpsN = 0; qualTimer = 0;
        }
      }
    }
    Input.update(dt, clock);
    World.update(dt, clock, Input.target);
    Field.update(dt, clock);
    Actors.update(dt, clock, Input.target);
    Activities.update(dt, clock);
    FX.update(dt);
    if (started) UI.update(dt);
    Sound.update(dt, World.env);
    World.render();
  }

  let booted = false;
  const go = () => { if (booted) return; booted = true; boot().catch(e => { console.error(e); fatal('起動に失敗しました: ' + (e && e.message ? e.message : e)); }); };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', go); else go();
})();
