'use strict';
/* ============================================================
   UI: HUD・道具・パネル・トースト・浮かぶ文字
   ============================================================ */
const UI = {};
(function () {
  const $ = s => document.querySelector(s);
  const st = UI.state = { tool: 'auto', crop: 'turnip', decor: 'bench', panel: null, speed: 1, photo: false, sleeping: false };
  const TOOLS = [
    { id: 'auto', name: 'おまかせ', icon: 'tool_hat', desc: '耕す・植える・水やり・収穫を自動で選びます' },
    { id: 'hoe', name: 'くわ', icon: 'tool_hoe', desc: '草地を耕す' },
    { id: 'seed', name: 'たね', icon: 'tool_seedbag', desc: '選んだ種をまく(自動で耕します)' },
    { id: 'water', name: 'じょうろ', icon: 'tool_can', desc: '水をやる' },
    { id: 'harvest', name: '収穫', icon: 'tool_basket', desc: '実った作物を収穫する' },
    { id: 'place', name: '設置', icon: 'tool_lantern', desc: '飾りや設備を置く' },
    { id: 'clear', name: '片付け', icon: 'tool_shovel', desc: '作物を抜く・飾りを撤去(半額返金)' }
  ];
  UI.TOOLS = TOOLS;
  const DOCK = [
    { id: 'market', name: '市場', ic: 'i-market' }, { id: 'storage', name: '倉庫', ic: 'i-box' }, { id: 'orders', name: '注文', ic: 'i-order' },
    { id: 'ranch', name: '牧場', ic: 'i-paw' }, { id: 'shop', name: '設備', ic: 'i-sprout' }, { id: 'dex', name: '図鑑', ic: 'i-book' }, { id: 'ach', name: '実績', ic: 'i-trophy' }, { id: 'house', name: 'きろく', ic: 'i-home' }
  ];
  const WX_IC = { sunny: 'i-sun', cloudy: 'i-cloud', rain: 'i-rain', snow: 'i-snow', fog: 'i-fog' };
  const SEASON_DOT = { spring: '#f6a6c4', summer: '#6fd36f', autumn: '#f0a03a', winter: '#9fd4f0' };
  const ic = (n, c) => '<svg class="ic ' + (c || '') + '"><use href="#' + n + '"/></svg>';
  const img = k => ICONS[k] ? '<img alt="" src="' + ICONS[k] + '">' : '<span class="dsw"></span>';
  let dispCoins = 0, lastTime = '', panelDirty = true, labels = [], lastSpeedMark = -1, tutDone = false;

  /* ------------------------------------------------ 初期化 */
  UI.init = function () {
    $('#tools').innerHTML = TOOLS.map((t, i) => '<button class="tool" data-tool="' + t.id + '" aria-label="' + t.name + '">' + img(t.icon) + '<span class="key">' + (i + 1) + '</span><span class="name">' + t.name + '</span></button>').join('');
    $('#dock').innerHTML = DOCK.map(d => '<button class="dk" data-panel="' + d.id + '" title="' + d.name + '">' + ic(d.ic) + '<span>' + d.name + '</span><span class="badge" hidden></span></button>').join('');
    $('#tools').addEventListener('click', e => { const b = e.target.closest('.tool'); if (b) { UI.setTool(b.dataset.tool); Sound.sfx('tab'); } });
    $('#dock').addEventListener('click', e => { const b = e.target.closest('.dk'); if (b) { UI.togglePanel(b.dataset.panel); Sound.sfx('tab'); } });
    $('#bar').addEventListener('click', e => {
      const b = e.target.closest('.it'); if (!b) return;
      if (b.classList.contains('lock')) { UI.toast('レベル ' + b.dataset.lv + ' で使えるようになります', 'warn'); Sound.sfx('error'); return; }
      if (b.dataset.crop) st.crop = b.dataset.crop; if (b.dataset.decor) st.decor = b.dataset.decor;
      UI.renderBar(); Sound.sfx('tab');
    });
    document.querySelectorAll('.speed button').forEach(b => b.addEventListener('click', () => { UI.setSpeed(+b.dataset.speed); Sound.sfx('tab'); }));
    $('#sleep-btn').addEventListener('click', () => { if (UI.onSleep) UI.onSleep(); });
    $('#panel-close').addEventListener('click', () => UI.closePanel());
    $('#btn-settings').addEventListener('click', () => UI.togglePanel('settings'));
    $('#btn-photo').addEventListener('click', () => UI.photo(true));
    $('#btn-sound').addEventListener('click', () => { Sound.mute(!Sound.isMuted()); UI.refreshSound(); });
    document.querySelectorAll('#cam button').forEach(b => b.addEventListener('click', () => { if (UI.onCam) UI.onCam(b.dataset.cam); }));
    $('#panel-body').addEventListener('click', onPanelClick);
    $('#panel-body').addEventListener('input', onPanelInput);
    $('#panel-body').addEventListener('change', onPanelInput);
    $('#daycard').addEventListener('click', () => { $('#daycard').hidden = true; });
    $('#levelcard').addEventListener('click', () => { $('#levelcard').hidden = true; });
    $('#coins-card').addEventListener('click', () => UI.togglePanel('market'));
    // ゲームイベント
    Game.on('toast', d => UI.toast(d.text, d.kind));
    Game.on('coins', d => { const c = $('#coins-card'); c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 180); });
    Game.on('inv', () => { panelDirty = true; UI.refreshBadges(); });
    Game.on('stats', () => { panelDirty = true; UI.renderBar(); UI.refreshBadges(); });
    Game.on('levelup', d => { UI.levelCard(d); UI.renderBar(); panelDirty = true; });
    Game.on('ach', a => { UI.toast('実績: ' + a.name, 'ach'); Sound.sfx('ach'); panelDirty = true; });
    Game.on('order', d => { UI.toast(d.order.who + 'に届けました  +' + fmt(d.order.reward) + ' コイン', 'good'); Sound.sfx('order'); panelDirty = true; });
    Game.on('newday', d => { UI.dayCard(d); panelDirty = true; });
    Game.on('upgrade', () => { panelDirty = true; });
    Game.on('dexnew', d => { UI.toast('図鑑に登録: ' + d.name, 'ach'); Sound.sfx('dexnew'); panelDirty = true; });
    Game.on('fish', () => { panelDirty = true; UI.refreshBadges(); });
    Game.on('kiln', () => { panelDirty = true; });
    Game.on('kilndone', d => { UI.toast(ITEMS[d.rid].name + 'ができました！(' + d.n + '個)', 'good'); Sound.sfx('order'); panelDirty = true; UI.refreshBadges(); });
    Game.on('forage', () => { panelDirty = true; });
    bindFishing();
    UI.setTool('auto'); UI.setSpeed(1); UI.refreshSound(); UI.refreshBadges();
  };

  /* ------------------------------------------------ ツール・バー */
  UI.setTool = function (id) {
    st.tool = id;
    document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
    UI.renderBar();
  };
  UI.renderBar = function () {
    const bar = $('#bar'), lv = Game.level(), season = Game.season();
    if (st.tool === 'auto' || st.tool === 'seed') {
      let h = '';
      for (const id of CROP_ORDER) {
        const c = CROPS[id], lock = c.lv > lv, inS = c.seasons.includes(season);
        h += '<button class="it' + (st.crop === id ? ' on' : '') + (lock ? ' lock' : '') + '" data-crop="' + id + '" data-lv="' + c.lv + '" title="' + esc(c.name + ' — ' + c.desc) + '">' + img(id) +
          '<span class="n">' + c.name + '</span><span class="p">' + c.seed + ' コイン</span>' +
          (lock ? '<span class="tag">' + ic('i-lock') + 'Lv' + c.lv + '</span>' : inS ? '<span class="tag">旬</span>' : '') + '</button>';
      }
      bar.innerHTML = h;
    } else if (st.tool === 'place') {
      let h = '';
      for (const id of DECOR_ORDER) {
        const d = DECOR[id], lock = d.lv > lv;
        h += '<button class="it' + (st.decor === id ? ' on' : '') + (lock ? ' lock' : '') + '" data-decor="' + id + '" data-lv="' + d.lv + '" title="' + esc(d.name + ' — ' + d.desc) + '">' + img('d_' + id) +
          '<span class="n">' + d.name + '</span><span class="p">' + d.cost + ' コイン</span>' + (lock ? '<span class="tag">' + ic('i-lock') + 'Lv' + d.lv + '</span>' : '') + '</button>';
      }
      bar.innerHTML = h;
    } else {
      const t = TOOLS.find(x => x.id === st.tool);
      bar.innerHTML = '<div class="hintline">' + esc(t.name) + ': ' + esc(t.desc) + '</div>';
    }
    const on = bar.querySelector('.on'); if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* noop */ } }
  };
  UI.setSpeed = function (v) {
    st.speed = v;
    document.querySelectorAll('.speed button').forEach(b => b.classList.toggle('on', +b.dataset.speed === v));
  };
  /* 睡眠: 目標の朝6時を寝た瞬間に固定する */
  UI.sleep = function () {
    st.sleeping = true; st.sleepUntil = Game.sleepTarget(); st.speedBeforeSleep = st.speed;
    st.speed = 0; document.querySelectorAll('.speed button').forEach(b => b.classList.remove('on'));
    setSleepBtn(); UI.toast('おやすみなさい…');
  };
  UI.wake = function () {
    if (!st.sleeping) return;
    st.sleeping = false; UI.setSpeed(1);
    setSleepBtn();
    if (UI._pendingDay) { UI.dayCard(UI._pendingDay); UI._pendingDay = null; }
    UI.toast('おはようございます', 'good');
  };
  function setSleepBtn() {
    const b = $('#sleep-btn');
    b.innerHTML = ic(st.sleeping ? 'i-sun' : 'i-moon') + '<span>' + (st.sleeping ? 'おきる' : 'ねる') + '</span>';
    b.classList.toggle('waking', !!st.sleeping);
    b.hidden = !(st.sleeping || (Game.get().t % 1 * 24 >= 19.5 || Game.get().t % 1 * 24 < 4.5));
  }
  /* 留守中の進みの報告 */
  UI.awayCard = function (r, awaySec) {
    const c = $('#daycard'), mins = Math.round(awaySec / 60), days = Math.round(r.days * 10) / 10;
    c.innerHTML = '<h3>おかえりなさい</h3><p>' + (mins >= 60 ? Math.round(mins / 60) + '時間' : mins + '分') + '離れていました。(農園の時間を' + days + '日ぶん進めました)</p>' +
      '<dl><dt>収穫</dt><dd>' + r.harvest + '</dd><dt>稼いだコイン</dt><dd class="net">+' + fmt(r.earned) + '</dd></dl>';
    c.hidden = false; UI._dayUntil = performance.now() + 12000;
  };
  UI.refreshSound = function () { $('#btn-sound').innerHTML = ic(Sound.isMuted() ? 'i-mute' : 'i-vol'); };

  /* ------------------------------------------------ トースト・カード */
  UI.toast = function (text, kind) {
    const box = $('#toasts');
    while (box.children.length > 2) box.removeChild(box.firstChild);
    const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = text; box.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 3700);
  };
  UI.levelCard = function (d) {
    const c = $('#levelcard');
    c.innerHTML = '<h3>レベルアップ！</h3><div class="big">Lv.' + d.level + '</div>' + (d.unlocks.length ? '<p class="sub">あたらしく使えるもの</p><ul>' + d.unlocks.map(u => '<li>' + esc(u) + '</li>').join('') + '</ul>' : '');
    c.hidden = false; Sound.sfx('level');
    UI._lvUntil = performance.now() + 5200;
  };
  UI.dayCard = function (d) {
    if (st.sleeping || UI._quiet) { UI._pendingDay = d; return; }
    const r = d.report, S = Game.get(), c = $('#daycard'), net = r.income - r.expense - (r.wages || 0);
    const f = Game.festival();
    c.innerHTML = '<h3>おはようございます</h3><p>' + SEASON_JP[Game.season()] + 'の' + Game.dayOfSeason() + '日目 ・ 今日は' + WEATHER_JP[S.weather.type] + (f ? ' ・ ' + f.name : '') + '</p>' +
      (S.day > 0 ? '<dl><dt>きのうの収入</dt><dd>' + fmt(r.income) + '</dd><dt>えさ代・購入</dt><dd>' + fmt(r.expense) + '</dd>' + (r.wages ? '<dt>お手伝いさんの給料</dt><dd>' + fmt(r.wages) + '</dd>' : '') +
        '<dt>収穫した数</dt><dd>' + r.harvest + '</dd><dt>畜産物</dt><dd>+' + d.products + '</dd><dt>差し引き</dt><dd class="' + (net >= 0 ? 'net' : 'neg') + '">' + (net >= 0 ? '+' : '') + fmt(net) + '</dd></dl>' : '<p>さあ、畑を耕して一日をはじめましょう。</p>');
    c.hidden = false; Sound.sfx('newday');
    UI._dayUntil = performance.now() + 9000;
  };

  /* ------------------------------------------------ 浮かぶ文字 */
  UI.floatAt = function (x, y, z, text, cls) {
    const el = document.createElement('div'); el.className = 'flt ' + (cls || ''); el.textContent = text; $('#labels').appendChild(el);
    labels.push({ el, v: new THREE.Vector3(x, y, z), t: 0, dur: cls === 'name' ? 1.8 : 1.4 });
  };
  const _v = new THREE.Vector3();
  function updateLabels(dt) {
    const w = $('#app').clientWidth, h = $('#app').clientHeight;
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i]; l.t += dt;
      if (l.t > l.dur) { l.el.remove(); labels.splice(i, 1); continue; }
      const k = l.t / l.dur; _v.copy(l.v); _v.project(World.camera);
      if (_v.z > 1) { l.el.style.opacity = 0; continue; }
      const x = (_v.x * 0.5 + 0.5) * w, y = (-_v.y * 0.5 + 0.5) * h - easeOutCubic(k) * 46;
      l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (0.8 + Math.min(1, k * 6) * 0.2).toFixed(2) + ')';
      l.el.style.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }
  }

  /* ------------------------------------------------ ヒント */
  UI.tip = function (html, x, y) {
    const t = $('#tip');
    if (!html) { t.classList.remove('on'); return; }
    if (t._h !== html) { t.innerHTML = html; t._h = html; }
    t.classList.add('on');
    const W = window.innerWidth, H = window.innerHeight, tw = t.offsetWidth, th = t.offsetHeight;
    t.style.left = Math.min(x, W - tw - 30) + 'px'; t.style.top = Math.min(y, H - th - 30) + 'px';
  };

  /* ------------------------------------------------ フォトモード */
  UI.photo = function (on) {
    st.photo = on; $('#app').classList.toggle('photo', on);
    const hint = $('#photo-hint'); hint.hidden = !on;
    if (on) { hint.style.animation = 'none'; void hint.offsetWidth; hint.style.animation = ''; Game.get().flags.photo = 1; Game.checkAch(); }
    if (UI.onPhoto) UI.onPhoto(on);
  };
  UI.shutter = function () { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); Sound.sfx('photo'); };

  /* ------------------------------------------------ 毎フレーム */
  UI.update = function (dt) {
    const S = Game.get();
    dispCoins += (S.coins - dispCoins) * Math.min(1, dt * 9); if (Math.abs(S.coins - dispCoins) < 0.6) dispCoins = S.coins;
    $('#coins').textContent = fmt(dispCoins);
    const h = Game.hour(), hh = Math.floor(h), mm = Math.floor((h % 1) * 60 / 5) * 5, ts = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    if (ts !== lastTime) {
      lastTime = ts; $('#c-time').textContent = ts;
      const night = World.env.night > 0.5;
      $('#c-sunmoon').innerHTML = '<use href="#' + (night ? 'i-moon' : 'i-sun') + '"/>';
      const lp = Game.levelProgress();
      $('#lv').textContent = lp.l; $('#xp-bar').style.width = (lp.frac * 100).toFixed(1) + '%'; $('#lv-next').textContent = lp.need ? 'あと ' + (lp.need - lp.cur) : 'MAX';
      $('#serene').textContent = Game.serenity();
      setSleepBtn();
      const sea = Game.season();
      $('#c-season').textContent = SEASON_JP[sea]; $('#c-day').textContent = Game.dayOfSeason() + '日目'; $('#c-year').textContent = Game.year() + '年目';
      $('#season-dot').style.background = SEASON_DOT[sea];
      let wt = S.weather.type; if ((wt === 'rain' || wt === 'snow') && !(h >= S.weather.start && h <= S.weather.end)) wt = 'cloudy';
      $('#c-wx').textContent = WEATHER_JP[wt]; $('#c-wx-ic').innerHTML = '<use href="#' + WX_IC[wt] + '"/>';
      const f = Game.festival(), fe = $('#festival'); fe.hidden = !f; if (f) fe.textContent = f.name + ' ー 市場が+20%';
      UI.questUpdate();
    }
    if (panelDirty && st.panel) { UI.renderPanel(true); }
    panelDirty = false;
    updateLabels(dt);
    // 出たままになりがちなカードを時間で閉じる(タップでも閉じられる)
    const now = performance.now();
    if (!$('#daycard').hidden && now > (UI._dayUntil || 0)) $('#daycard').hidden = true;
    if (!$('#levelcard').hidden && now > (UI._lvUntil || 0)) $('#levelcard').hidden = true;
    UI.fishUpdate(dt);
  };
  UI.refreshBadges = function () {
    const n = Game.get().orders.filter(o => Game.canDeliver(o)).length + Game.missions().filter(m => !m.claimed && m.now >= m.n).length, b = document.querySelector('[data-panel=orders] .badge');
    if (b) { b.hidden = !n; b.textContent = n; }
  };

  /* ------------------------------------------------ クエスト */
  const QUEST = [['till', '土を耕す'], ['plant', 'たねをまく'], ['water', '水をやる'], ['harvest', '実ったら収穫する'], ['sell', '市場で売る']];
  UI.questUpdate = function () {
    const S = Game.get(), q = $('#quest');
    if (S.flags.tutDone) { q.hidden = true; return; }
    const done = QUEST.filter(x => S.tut[x[0]]).length;
    if (done === QUEST.length) { S.flags.tutDone = 1; Game.earn(100); UI.toast('はじめてのいちにち クリア！ +100 コイン', 'good'); Sound.sfx('level'); q.hidden = true; return; }
    const cur = QUEST.findIndex(x => !S.tut[x[0]]);
    q.hidden = false;
    q.innerHTML = '<h3>はじめてのいちにち</h3><ul>' + QUEST.map((x, i) => '<li class="' + (S.tut[x[0]] ? 'done' : i === cur ? 'cur' : '') + '"><i>' + ic('i-check') + '</i>' + x[1] + '</li>').join('') + '</ul>';
  };

  /* ------------------------------------------------ パネル */
  const TITLES = { market: '市場', storage: '倉庫', orders: '注文掲示板', ranch: '牧場', shop: '設備と雇用', dex: '図鑑', ach: '実績', house: 'きろく', settings: '設定' };
  UI.togglePanel = function (id) { if (st.panel === id) UI.closePanel(); else UI.openPanel(id); };
  UI.openPanel = function (id) {
    st.panel = id; $('#panel').hidden = false; $('#panel-title').textContent = TITLES[id];
    document.querySelectorAll('.dk').forEach(b => b.classList.toggle('on', b.dataset.panel === id));
    UI.renderPanel(false);
  };
  UI.closePanel = function () { st.panel = null; $('#panel').hidden = true; document.querySelectorAll('.dk').forEach(b => b.classList.remove('on')); };
  UI.renderPanel = function (keepScroll) {
    const body = $('#panel-body'), top = body.scrollTop;
    // 設定パネルはスライダー操作中に再描画しない
    if (st.panel === 'settings' && keepScroll) return;
    const fn = { market: rMarket, storage: rStorage, orders: rOrders, ranch: rRanch, shop: rShop, dex: rDex, ach: rAch, house: rHouse, settings: rSettings }[st.panel];
    if (!fn) return;
    body.innerHTML = fn();
    if (keepScroll) body.scrollTop = top; else body.scrollTop = 0;
    if (st.panel === 'settings') bindSettings();
  };

  const trendIc = id => { const t = Game.trend(id); return t > 0 ? '<span class="trend up">' + ic('i-up') + '</span>' : t < 0 ? '<span class="trend dn">' + ic('i-down') + '</span>' : ''; };

  function rMarket() {
    const lv = Game.level(), S = Game.get(), f = Game.festival(), pv = Game.previewAll();
    let h = '<p class="sub">相場は毎朝かわります。同じものを売りすぎると少し安くなり、数日で戻ります。' + (f ? '<br><b style="color:var(--gold)">' + f.name + 'の特売中! 全品+20%</b>' : '') + '<br>やすらぎ度ボーナス: +' + (Game.serenity() * 0.2).toFixed(0) + '%</p>';
    let any = false;
    for (const id of ITEM_ORDER) {
      const it = ITEMS[id], s = Game.stock(id);
      const show = it.kind === 'crop' ? it.lv <= lv || s[0] + s[1] > 0 : s[0] + s[1] > 0 || S.animals.some(a => ANIMALS[a.type].prod === id);
      if (!show) continue; any = true;
      const inS = it.seasons ? it.seasons.includes(Game.season()) : false;
      h += '<div class="card' + (s[0] + s[1] ? '' : ' dim') + '"><div class="row">' + img(id) + '<div class="grow"><div class="nm">' + it.name + (it.seasons ? '<span class="chip' + (inS ? ' in' : '') + '">' + (inS ? '旬' : '季節外れ') + '</span>' : '') + '</div>' +
        '<div class="dm">ふつう <span class="price">' + Game.price(id, false) + '</span> ' + trendIc(id) + ' ・ 上質 <span class="price">' + Game.price(id, true) + '</span></div></div></div>';
      for (let q = 0; q < 2; q++) if (s[q] > 0) {
        h += '<div class="stk"><span class="grow">' + (q ? '<span class="chip fine">上質</span>' : '<span class="chip">ふつう</span>') + ' ×' + s[q] + '</span>' +
          '<button class="btn sm" data-act="sell" data-id="' + id + '" data-q="' + q + '" data-n="1">1つ</button>' +
          '<button class="btn sm go" data-act="sell" data-id="' + id + '" data-q="' + q + '" data-n="all">すべて</button></div>';
      }
      h += '</div>';
    }
    if (!any) h += '<div class="empty">売れるものがまだありません</div>';
    h += '<button class="btn gold big" data-act="sellall"' + (pv.n ? '' : ' disabled') + '>持っているものを全部売る' + (pv.n ? '　+' + fmt(pv.total) + ' コイン' : '') + '</button>';
    return h;
  }
  function rStorage() {
    const used = Game.used(), cap = Game.capacity(), S = Game.get();
    let h = '<div class="card"><div class="row"><div class="grow nm">倉庫のようす</div><b>' + used + ' / ' + cap + '</b></div><div class="bar"><i style="width:' + Math.min(100, used / cap * 100) + '%"></i></div></div>';
    let any = false;
    for (const id of ITEM_ORDER) {
      const s = Game.stock(id); if (!s[0] && !s[1]) continue; any = true;
      h += '<div class="card"><div class="row">' + img(id) + '<div class="grow nm">' + ITEMS[id].name + '</div><div>ふつう ×' + s[0] + (s[1] ? '　<span class="chip fine">上質 ×' + s[1] + '</span>' : '') + '</div></div></div>';
    }
    if (!any) h += '<div class="empty">倉庫は空っぽです。収穫したものがここに入ります。</div>';
    h += upgradeCard('storage');
    return h;
  }
  function rOrders() {
    const S = Game.get();
    let h = '<div class="sec">今日のしごと</div>';
    const ms = Game.missions(), done = ms.filter(m => m.claimed).length;
    h += '<p class="sub">毎朝3つ届きます。 ' + done + ' / ' + ms.length + ' 達成' + (done === ms.length && ms.length ? '　ボーナスを受け取りました' : '　ぜんぶ達成すると ' + MISSION_BONUS + ' コインのボーナス') + '</p>';
    ms.forEach((m, k) => {
      const ok = m.now >= m.n;
      h += '<div class="card' + (m.claimed ? ' dim' : '') + '"><div class="row"><div class="grow"><div class="nm">' + esc(m.text) + '</div>' +
        '<div class="bar"><i style="width:' + Math.round(m.now / m.n * 100) + '%"></i></div><div class="dm">' + m.now + ' / ' + m.n + '</div></div>' +
        (m.claimed ? '<span class="chip in">受け取り済み</span>' : '<button class="btn ' + (ok ? 'gold' : 'sm') + '" data-act="claim" data-k="' + k + '"' + (ok ? '' : ' disabled') + '>' + (ok ? '+' + m.reward + ' コイン' : m.reward + ' コイン') + '</button>') + '</div></div>';
    });
    h += '<div class="sec">村の注文</div><p class="sub">村の人たちからの注文です。期限はありません。市場より高く買ってくれます。</p>';
    S.orders.forEach((o, k) => {
      const s = Game.stock(o.item), have = s[0] + s[1], ok = have >= o.qty;
      h += '<div class="card"><div class="row"><div class="grow"><div class="who">' + esc(o.who) + '</div><p class="quote">「' + esc(o.line) + '」</p></div></div>' +
        '<div class="need">' + img(o.item) + '<b>' + ITEMS[o.item].name + ' ×' + o.qty + '</b><span class="have' + (ok ? ' ok' : '') + '">持っている数 ' + have + '</span></div>' +
        '<div class="row"><div class="rew grow"><span class="price">' + ic('i-coin', 'gold') + ' ' + fmt(o.reward) + '</span><span class="dm">経験値 +' + o.xp + '</span></div><button class="btn go" data-act="deliver" data-k="' + k + '"' + (ok ? '' : ' disabled') + '>届ける</button></div></div>';
    });
    return h;
  }
  function rRanch() {
    const S = Game.get(), lv = Game.level();
    let h = '<p class="sub">動物は毎日えさ代 ' + ANIMAL_UPKEEP + ' コインがかかります。クリックでなでると機嫌がよくなり、上質な品がとれます。</p>';
    for (const id of ANIMAL_ORDER) {
      const d = ANIMALS[id], n = Game.animalCount(id), lock = d.lv > lv, full = n >= d.cap;
      h += '<div class="card' + (lock ? ' dim' : '') + '"><div class="row"><img alt="" src="' + (ICONS[d.prod] || '') + '"><div class="grow"><div class="nm">' + d.name + '<span class="chip">' + n + ' / ' + d.cap + '</span></div><div class="dm">' + d.desc + '</div></div>' +
        '<button class="btn go" data-act="buyanimal" data-id="' + id + '"' + (lock || full || S.coins < d.cost ? ' disabled' : '') + '>' + (lock ? 'Lv' + d.lv : full ? '満員' : d.cost + ' コイン') + '</button></div></div>';
    }
    if (S.animals.length) h += '<div class="sec">うちの子たち</div>';
    for (const a of S.animals) h += '<div class="card"><div class="row"><div class="grow"><div class="nm">' + esc(a.name) + '<span class="chip">' + ANIMALS[a.type].name + '</span></div></div><div class="hrow" title="機嫌"><i style="width:' + Math.round(a.happy * 100) + '%"></i></div></div></div>';
    return h;
  }
  function upgradeCard(kind) {
    const S = Game.get(), n = S.up[kind], list = UPGRADES[kind], u = list[n], lv = Game.level();
    const label = { land: '畑', range: '作業範囲', storage: '倉庫' }[kind];
    if (!u) return '<div class="card dim"><div class="row"><div class="grow nm">' + label + ': 最大まで強化済み</div>' + ic('i-check', 'leaf') + '</div></div>';
    return '<div class="card"><div class="row"><div class="grow"><div class="nm">' + u.name + '</div><div class="dm">' + (u.lv > lv ? 'Lv.' + u.lv + ' から' : '購入できます') + '</div></div>' +
      '<button class="btn gold" data-act="up" data-kind="' + kind + '"' + (u.lv > lv || S.coins < u.cost ? ' disabled' : '') + '>' + fmt(u.cost) + '</button></div></div>';
  }
  function rShop() {
    const S = Game.get(), lv = Game.level(), nh = S.helpers.length, hu = UPGRADES.helper[nh];
    let h = '<div class="sec">畑と道具</div>' + upgradeCard('land') + upgradeCard('range') + '<div class="sec">お手伝いさん</div>';
    h += '<p class="sub">毎朝' + HELPER_WAGE + 'コイン/人の給料で、実った作物の収穫と水やりを手伝ってくれます。</p>';
    if (hu) h += '<div class="card"><div class="row"><div class="grow"><div class="nm">お手伝いさんを雇う (' + nh + ' / ' + UPGRADES.helper.length + ')</div><div class="dm">' + (hu.lv > lv ? 'Lv.' + hu.lv + ' から' : '雇用費') + '</div></div><button class="btn gold" data-act="hire"' + (hu.lv > lv || S.coins < hu.cost ? ' disabled' : '') + '>' + fmt(hu.cost) + '</button></div></div>';
    else h += '<div class="card dim"><div class="row"><div class="grow nm">全員そろっています</div>' + ic('i-check', 'leaf') + '</div></div>';
    if (nh) {
      h += '<div class="card"><div class="row"><div class="grow"><div class="nm">たねまきも任せる</div><div class="dm">耕した空き地に、下の作物を自動でまきます</div></div><label class="sw"><input type="checkbox" data-act="auto"' + (S.auto.on ? ' checked' : '') + '><i></i></label></div>' +
        '<select data-act="autocrop">' + CROP_ORDER.filter(id => CROPS[id].lv <= lv).map(id => '<option value="' + id + '"' + (S.auto.crop === id ? ' selected' : '') + '>' + CROPS[id].name + ' (' + CROPS[id].seed + ')</option>').join('') + '</select></div>';
    }
    h += '<div class="card"><div class="row"><div class="grow"><div class="nm">収穫したら、その場で売る</div><div class="dm">オフにすると、収穫物は倉庫に入ります(市場で売るとお金になります)</div></div><label class="sw"><input type="checkbox" data-act="sellh"' + (S.sellOnHarvest ? ' checked' : '') + '><i></i></label></div></div>';
    const fl = S.fishLevel;
    h += '<div class="card"><div class="nm">釣りの難しさ</div><div class="dm">' + ({ easy: 'あわせる時間が長く、わくが広く、魚がゆっくり泳ぎます。', normal: 'すこしだけ、やさしめ。(おすすめ)', hard: '元の、きびしい釣りです。' })[fl] + '</div>' +
      '<div class="seg" id="seg-fish">' + [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']].map(x => '<button data-act="fishlv" data-v="' + x[0] + '" class="' + (fl === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div></div>';
    h += '<div class="sec">倉庫</div>' + upgradeCard('storage');
    h += rKiln();
    h += '<div class="sec">飾りと設備</div><div class="card"><div class="row"><div class="grow"><div class="nm">スプリンクラー・かかし・灯籠…</div><div class="dm">「設置」の道具で、畑の空きマスに置けます。飾りはやすらぎ度が上がります。</div></div><button class="btn go" data-act="gobuild">設置へ</button></div></div>';
    return h;
  }

  /* ------------------------------------------------ 図鑑 */
  const SEA_JP = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
  const seasonsOf = w => { const a = ['spring', 'summer', 'autumn', 'winter'].filter(k => w[k] > 0); return a.length === 4 ? '一年中' : a.map(k => SEA_JP[k]).join('・'); };
  function dexCard(id, isFish) {
    const it = ITEMS[id], d = Game.get().dex[id];
    if (!d) return '<div class="dexc unk"><img alt="" src="' + (ICONS[id] || '') + '"><div class="nm">？？？</div><div class="dm">' + (isFish ? '' : '') + seasonsOf(it.w) + 'に見つかる</div></div>';
    return '<div class="dexc"><img alt="" src="' + (ICONS[id] || '') + '"><div class="nm">' + it.name + '</div><div class="dm">' + esc(it.desc) + '<br>' + d.n + '回' + (isFish ? ' ・ 最大 ' + d.best + 'cm' : '') + '</div></div>';
  }
  function rDex() {
    const S = Game.get(), n = Game.dexCount(), tot = DEX_ORDER.length, nf = FISH_ORDER.filter(id => S.dex[id]).length, ng = FORAGE_ORDER.filter(id => S.dex[id]).length;
    let h = '<div class="card"><div class="row"><div class="grow nm">集めた種類</div><b>' + n + ' / ' + tot + '</b></div><div class="bar"><i style="width:' + (n / tot * 100) + '%"></i></div>' +
      '<p class="sub" style="margin:8px 0 0">たくさん集めるほど、やすらぎ度が少し上がります。(いま +' + Math.min(8, Math.floor(n / 3)) + ')</p></div>';
    h += '<p class="sub">作物がそだつのを待つあいだに、<b>桟橋で釣り</b>をしたり、<b>野山をお散歩</b>して光るものを拾ってみましょう。</p>';
    h += '<div class="sec">魚 ' + nf + ' / ' + FISH_ORDER.length + '</div><div class="dexgrid">' + FISH_ORDER.map(id => dexCard(id, true)).join('') + '</div>';
    h += '<div class="sec">採集物 ' + ng + ' / ' + FORAGE_ORDER.length + '</div><div class="dexgrid">' + FORAGE_ORDER.map(id => dexCard(id, false)).join('') + '</div>';
    h += '<div class="sec">達成ボーナス</div>' + DEX_REWARDS.map(r => '<div class="rewrow' + (S.flags['dexR' + r.n] ? ' got' : '') + '">' + ic('i-check') + r.n + '種類 → ' + fmt(r.coins) + ' コイン</div>').join('');
    return h;
  }

  /* ------------------------------------------------ 釣りのUI */
  let fhLast = '';
  function bindFishing() {
    $('#fh-stop').addEventListener('click', () => { Activities.stopFishing(); Sound.sfx('tab'); });
    $('#fh-hook').addEventListener('pointerdown', e => { e.preventDefault(); Activities.press(true); });
    $('#fh-again').addEventListener('click', () => { Activities.again(); Sound.sfx('ui'); });
    const hold = $('#fh-hold'), up = () => { hold.classList.remove('on'); Activities.press(false); };
    hold.addEventListener('pointerdown', e => { e.preventDefault(); hold.classList.add('on'); try { hold.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } Activities.press(true); });
    hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up); hold.addEventListener('lostpointercapture', up);
  }
  UI.fishOpen = function () { $('#fishing').hidden = false; $('#app').classList.add('fishing'); UI.closePanel(); fhLast = ''; UI.fishChanged(); };
  UI.fishClose = function () { $('#fishing').hidden = true; $('#app').classList.remove('fishing'); };
  UI.fishChanged = function () {
    const f = Activities.fish, st = f.state; fhLast = st;
    const msg = $('#fh-msg'), sub = $('#fh-sub'), hook = $('#fh-hook'), hold = $('#fh-hold'), again = $('#fh-again'), reel = $('#fh-reel'), res = $('#fh-result');
    msg.classList.remove('hot'); reel.hidden = true; res.hidden = true; hook.hidden = true; hold.hidden = true; again.hidden = true;
    if (st === 'walk') { msg.textContent = '桟橋へ向かいます…'; sub.textContent = ''; }
    else if (st === 'cast') { msg.textContent = 'えいっ！'; sub.textContent = ''; }
    else if (st === 'wait') { msg.textContent = 'うきを見つめて…'; sub.textContent = Game.get().fishLevel === 'easy' ? 'うきが沈んだら「あわせる」を押します。(やさしい釣り)' : 'うきが ぐっと沈んだら「あわせる」。早すぎると逃げます。'; hook.hidden = false; hook.textContent = 'あわせる！'; hook.classList.add('dim'); }
    else if (st === 'bite') { msg.textContent = 'いま！'; msg.classList.add('hot'); sub.textContent = ''; hook.hidden = false; hook.classList.remove('dim'); hook.textContent = 'あわせる！'; }
    else if (st === 'reel') { msg.textContent = 'ひいてる！'; sub.textContent = Game.get().fishLevel === 'easy' ? '緑のわくを、さかなの位置に合わせ続けましょう。押している間、わくが上がります。' : '緑のわくを、さかなの位置に合わせ続けましょう。(スペース / 長押し)'; reel.hidden = false; hold.hidden = false; }
    else if (st === 'result') {
      const r = f.result, it = ITEMS[r.id];
      msg.textContent = '釣れた！'; sub.textContent = '';
      res.hidden = false; again.hidden = false;
      $('#fh-ricon').src = ICONS[r.id] || '';
      $('#fh-rname').textContent = it.name + '  ' + r.size + 'cm';
      $('#fh-rmeta').innerHTML = (r.isNew ? '<span class="chip in">図鑑にあたらしく登録</span>' : '') + (r.big ? '<span class="chip fine">大物(上質)</span>' : '') + '<span>市場で 約' + Game.price(r.id, r.big) + ' コイン</span>';
    } else if (st === 'miss') { msg.textContent = f.result.title; sub.textContent = f.result.sub; again.hidden = false; }
  };
  UI.fishUpdate = function () {
    const f = Activities.fish; if (f.state === 'off') return;
    if (f.state !== fhLast) UI.fishChanged();
    if (f.state === 'reel') {
      const r = f.reel, z = $('#fh-zone');
      z.style.left = ((r.pos - r.zone / 2) * 100).toFixed(1) + '%'; z.style.width = (r.zone * 100).toFixed(1) + '%';
      z.classList.toggle('in', !!r.inside);
      $('#fh-fish').style.left = (r.fp * 100).toFixed(1) + '%';
      $('#fh-prog').style.width = Math.max(0, Math.min(100, r.prog * 100)).toFixed(1) + '%';
    }
  };

  function rKiln() {
    const S = Game.get(), lv = Game.level();
    let h = '<div class="sec">工房(加工)</div><p class="sub">収穫物を、高く売れる加工品にします。仕込みは時間がたつと終わります。出来上がりは倉庫に入ります。仕込み中は ' + S.kiln.length + ' / ' + KILN_SLOTS + '</p>';
    for (const k of S.kiln) {
      const R = RECIPES[k.rid], p = Math.round((1 - k.left / R.days) * 100);
      h += '<div class="card"><div class="row"><div class="grow"><div class="nm">' + R.name + 'を仕込み中</div><div class="bar"><i style="width:' + p + '%"></i></div></div><span class="chip">あと' + Math.ceil(k.left * 120) + '秒</span></div></div>';
    }
    for (const id of RECIPE_ORDER) {
      const R = RECIPES[id], locked = R.lv > lv, full = S.kiln.length >= KILN_SLOTS;
      const need = Object.keys(R.in).map(x => ITEMS[x].name + ' ' + R.in[x] + '個').join(' + ');
      const have = Object.keys(R.in).every(x => Game.stock(x)[0] + Game.stock(x)[1] >= R.in[x]);
      h += '<div class="card' + (locked ? ' dim' : '') + '"><div class="row"><div class="grow"><div class="nm">' + R.name + '<span class="chip">' + R.out + '個できる</span></div>' +
        '<div class="dm">材料: ' + need + '<br>' + ITEMS[id].desc + '</div></div>' +
        '<button class="btn ' + (have && !locked && !full ? 'go' : '') + '" data-act="craft" data-rid="' + id + '"' + (locked || full || !have ? ' disabled' : '') + '>' + (locked ? 'Lv' + R.lv : '仕込む') + '</button></div></div>';
    }
    return h;
  }
  function rAch() {
    const S = Game.get(), got = ACHIEVEMENTS.filter(a => S.ach[a.id]).length;
    let h = '<p class="sub">' + got + ' / ' + ACHIEVEMENTS.length + ' 個 解放</p>';
    for (const a of ACHIEVEMENTS) h += '<div class="card ach' + (S.ach[a.id] ? ' got' : '') + '"><div class="medal">' + ic('i-star') + '</div><div class="grow"><div class="nm">' + a.name + '</div><div class="dm">' + a.desc + '</div></div></div>';
    return h;
  }
  function rHouse() {
    const S = Game.get(), y = S.yesterday, lp = Game.levelProgress();
    let h = '<div class="card"><div class="nm">農園のあゆみ</div><dl class="kv"><dt>経過</dt><dd>' + Game.year() + '年目 ' + SEASON_JP[Game.season()] + ' ' + Game.dayOfSeason() + '日目</dd><dt>レベル</dt><dd>' + lp.l + '</dd><dt>収穫した数</dt><dd>' + fmt(S.stats.harvest) + '</dd><dt>売った数</dt><dd>' + fmt(S.stats.sold) + '</dd><dt>稼いだコイン</dt><dd>' + fmt(S.stats.earned) + '</dd><dt>届けた注文</dt><dd>' + S.stats.orders + '</dd><dt>なでた回数</dt><dd>' + S.stats.pets + '</dd><dt>やすらぎ度</dt><dd>' + Game.serenity() + '</dd></dl></div>';
    h += '<div class="card"><div class="nm">きょうの収支</div><dl class="kv"><dt>収入</dt><dd>' + fmt(S.today.income) + '</dd><dt>支出</dt><dd>' + fmt(S.today.expense) + '</dd><dt>収穫</dt><dd>' + S.today.harvest + '</dd></dl></div>';
    if (y) h += '<div class="card"><div class="nm">きのうの収支</div><dl class="kv"><dt>収入</dt><dd>' + fmt(y.income) + '</dd><dt>支出</dt><dd>' + fmt(y.expense) + '</dd><dt>給料</dt><dd>' + fmt(y.wages || 0) + '</dd></dl></div>';
    h += '<div class="grid2"><button class="btn go" data-act="save">セーブする</button><button class="btn" data-act="photo">フォトモード</button></div>';
    h += '<p class="sub">自動で保存されます。ブラウザの保存領域が使えない環境では、設定の「セーブコード」を控えてください。</p>';
    return h;
  }
  function rSettings() {
    const v = Sound.getVol(), q = World.quality || 'high';
    return '<div class="sec">画質</div><div class="seg" id="seg-q">' + [['high', '高'], ['mid', '中'], ['low', '低']].map(x => '<button data-act="quality" data-v="' + x[0] + '" class="' + (q === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="slider"><span>明るさ</span><input type="range" min="60" max="160" value="' + Math.round((World.exposure || 1) * 100) + '" data-act="exposure" aria-label="明るさ"></div>' +
      '<div class="sec">サウンド</div>' +
      [['master', '全体'], ['music', '音楽'], ['sfx', '効果音'], ['amb', '環境音']].map(x => '<div class="slider"><span>' + x[1] + '</span><input type="range" min="0" max="100" value="' + Math.round(v[x[0]] * 100) + '" data-act="vol" data-k="' + x[0] + '" aria-label="' + x[1] + '"></div>').join('') +
      '<div class="sec">そうさ</div><div class="keys">左クリック/タップ: 作業 ・ 右ドラッグ/2本指: 回転 ・ ホイール/ピンチ: ズーム<br>畑の外をドラッグ: 移動 ・ WASD/矢印: 移動 ・ Q/E: 回転<br>1〜7: 道具 ・ Space: 一時停止 ・ [ ]: 速さ ・ M: 市場 ・ F: フォトモード ・ Esc: 閉じる<br>動物をクリックするとなでられます。建物をクリックでメニューが開きます。</div>' +
      '<div class="sec">セーブコード</div><textarea id="save-code" placeholder="「コードを作る」で表示されます / ここに貼り付けて読み込み" aria-label="セーブコード"></textarea>' +
      '<div class="grid2"><button class="btn" data-act="export">コードを作る</button><button class="btn go" data-act="import">読み込む</button></div>' +
      '<button class="btn" data-act="reset" id="btn-reset" style="margin-top:6px">データを消して最初から</button>';
  }
  function bindSettings() { /* 入力は委譲で処理 */ }

  function onPanelClick(e) {
    const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const a = b.dataset.act, S = Game.get();
    switch (a) {
      case 'sell': {
        const id = b.dataset.id, q = +b.dataset.q, n = b.dataset.n === 'all' ? Infinity : +b.dataset.n;
        const r = Game.sellItem(id, q, n); if (r.ok) { Sound.sfx('sell'); const p = Actors.farmerPos(); UI.floatAt(p.x, 2.4, p.z, '+' + fmt(r.total), 'coin'); }
        break; }
      case 'sellall': { const r = Game.sellAll(); if (r.n) { Sound.sfx('sell'); Sound.sfx('coin'); UI.toast(r.n + '個を売って +' + fmt(r.total) + ' コイン', 'good'); } break; }
      case 'deliver': Game.deliver(+b.dataset.k); break;
      case 'claim': Game.claimMission(+b.dataset.k); break;
      case 'fishlv': { Game.setFishLevel(b.dataset.v); document.querySelectorAll('#seg-fish button').forEach(x => x.classList.toggle('on', x === b)); UI.toast('釣りの難しさ: ' + b.textContent, 'good'); break; }
      case 'craft': { const r = Game.craft(b.dataset.rid); if (r.ok) { Sound.sfx('tab'); UI.toast(RECIPES[b.dataset.rid].name + 'を仕込みはじめました'); } else UI.toast(r.msg, 'warn'); break; }
      case 'buyanimal': { const r = Game.buyAnimal(b.dataset.id); if (r.ok) { UI.toast(r.animal.name + 'が仲間になりました', 'good'); Sound.sfx('coin'); } else if (r.msg) UI.toast(r.msg, 'warn'); break; }
      case 'up': { const r = Game.buyUpgrade(b.dataset.kind); if (r.ok) { UI.toast('強化しました', 'good'); Sound.sfx('level'); } else if (r.msg) UI.toast(r.msg, 'warn'); break; }
      case 'hire': { const r = Game.hireHelper(); if (r.ok) { UI.toast('お手伝いさんが来てくれました', 'good'); Sound.sfx('level'); } else if (r.msg) UI.toast(r.msg, 'warn'); break; }
      case 'gobuild': UI.setTool('place'); UI.closePanel(); break;
      case 'save': UI.toast(Game.save() ? 'セーブしました' : 'この環境では保存できません。セーブコードをお使いください', Game.save() ? 'good' : 'warn'); break;
      case 'photo': UI.closePanel(); UI.photo(true); break;
      case 'quality': World.setQuality(b.dataset.v); try { localStorage.setItem('yasuragi-q', b.dataset.v); } catch (er) { /* noop */ } document.querySelectorAll('#seg-q button').forEach(x => x.classList.toggle('on', x === b)); break;
      case 'export': $('#save-code').value = Game.exportCode(); $('#save-code').select(); break;
      case 'import': {
        const o = Game.parseCode($('#save-code').value || '');
        if (!o) { UI.toast('コードを読み込めませんでした', 'warn'); break; }
        if (Game.importState(o)) { UI.toast('読み込みました。再読み込みします…', 'good'); setTimeout(() => location.reload(), 700); } else UI.toast('この環境では保存できません', 'warn');
        break; }
      case 'reset':
        if (b.dataset.sure) { Game.wipe(); location.reload(); } else { b.dataset.sure = 1; b.textContent = '本当に消しますか？もう一度押すと消えます'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'データを消して最初から'; }, 4000); }
        break;
    }
    panelDirty = true; UI.refreshBadges();
  }
  function onPanelInput(e) {
    const t = e.target, a = t.dataset && t.dataset.act; if (!a) return;
    if (a === 'vol') Sound.setVol(t.dataset.k, t.value / 100);
    else if (a === 'exposure') World.exposure = t.value / 100;
    else if (a === 'auto' && e.type === 'change') Game.setAuto(t.checked);
    else if (a === 'autocrop' && e.type === 'change') Game.setAuto(undefined, t.value);
    else if (a === 'sellh' && e.type === 'change') { Game.setSellOnHarvest(t.checked); UI.toast(t.checked ? '収穫したらその場で売ります' : '収穫物は倉庫に入ります', 'good'); }
  }
})();
