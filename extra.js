'use strict';
/* 加工場・牧場拡張・解雇・ものがたり */
const Extra = (function () {
  const S = () => Game.get();
  const RANCH = [1500, 6000, 18000, 50000], CAP = { chicken: 8, sheep: 4, cow: 4 };
  const STORY = [
    ['祖父の手紙', '「荒れた畑を頼む」。まずは作物を20個収穫しよう。', s => s.stats.harvest >= 20, 200],
    ['村のなかま', 'パン屋のミナが待っている。注文を3件届けよう。', s => s.stats.orders >= 3, 400],
    ['にぎやかな庭', '祖父は動物好きだった。5匹の家族を迎えよう。', s => s.animals.length >= 5, 800],
    ['手づくりの味', '古い納屋の道具を直そう。加工品を5個つくる。', s => (s.made || 0) >= 5, 1500],
    ['谷いちばんの農園', '空き地を開拓し、畑を16×16に。', s => s.up.land >= 5, 10000],
    ['約束の景色', '動物を50匹。祖父の夢がかないます。', s => s.animals.length >= 50, 30000]
  ];
  const meshes = [];
  function caps() { for (const k in CAP) ANIMALS[k].cap = CAP[k] * [1, 2, 4, 6, 10][S().ranch || 0]; }
  function sync() {
    if (!S() || !World.scene) return;
    caps();
    for (const m of MADE) if (!ICONS[m[0]] && ICONS[m[2]]) ICONS[m[0]] = ICONS[m[2]];
    MADE.forEach((m, n) => {
      const own = !!(S().machines || {})[m[0]];
      if (own && !meshes[n]) {
        const g = new THREE.Group(), x = -7.5 + n * 3;
        const part = (geo, c, y) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c })); o.position.y = y; o.castShadow = true; g.add(o); };
        part(new THREE.CylinderGeometry(0.8, 0.9, 1.4, 10), ['#c9a26b', '#8a5a36', '#e8e4d8', '#c4505a', '#e5b83f', '#7d8fb3'][n], 0.7);
        part(new THREE.ConeGeometry(1.1, 0.7, 10), '#9b4a3a', 1.75);
        g.position.set(x, World.H(x, -19), -19); World.scene.add(g); meshes[n] = g;
      } else if (!own && meshes[n]) { World.scene.remove(meshes[n]); meshes[n] = null; }
    });
    const s = S(); s.chapter = s.chapter || 0;
    const c = STORY[s.chapter];
    if (c && c[2](s)) { s.chapter++; Game.earn(c[3]); Game.toast('ものがたり「' + c[0] + '」達成！ +' + fmt(c[3]) + ' コイン', 'good'); Game.save(); }
  }
  const have = id => Game.stock(id)[0] + Game.stock(id)[1];
  const card = (name, sub, btn, attr, off) => '<div class="card"><div class="row"><div class="grow"><div class="nm">' + name + '</div><div class="dm">' + sub + '</div></div>' + (btn ? '<button class="btn gold" data-x="' + attr + '"' + (off ? ' disabled' : '') + '>' + btn + '</button>' : '') + '</div></div>';
  function html() {
    const s = S(); sync();
    const c = STORY[s.chapter || 0];
    let h = '<div class="sec">ものがたり</div>' + (c ? card('第' + ((s.chapter || 0) + 1) + '章 ' + c[0], c[1] + ' (ごほうび ' + fmt(c[3]) + ')') : card('おしまい、そしてつづく', 'すてきな農園になりました。'));
    h += '<div class="sec">加工場</div><p class="sub">① 機械を買う → ② 畑の北側に自動で設置 → ③「つくる」。倉庫の材料が、すぐ商品になります。「収穫したら、その場で売る」はオフにしてね。</p>';
    for (const [id, name, src, n, price, machine, cost] of MADE) {
      const own = (s.machines || {})[id];
      h += card(machine + ' → ' + name, ITEMS[src].name + ' ' + n + '個で1個(定価' + price + ')　材料 ' + have(src) + '個', own ? 'つくる' : fmt(cost), (own ? 'make:' : 'buy:') + id, own ? have(src) < n : s.coins < cost);
    }
    const r = s.ranch || 0;
    h += '<div class="sec">牧場の拡張</div>' + card('定員アップ (段階 ' + r + '/4)', 'にわとり最大80・ひつじ40・うし40まで', r < 4 ? fmt(RANCH[r]) : '', 'ranch', s.coins < RANCH[r]);
    if (s.helpers.length) h += '<div class="sec">お手伝いさんの解雇</div>' + s.helpers.map((p, k) => card(p.name + 'さん', '給料 ' + HELPER_WAGE + '/日', '解雇', 'fire:' + k)).join('');
    h += '<div class="sec">飾りの置き方</div><p class="sub">① 下の「設置へ」を押す → ② 画面下のバーで物を選ぶ → ③ 畑の空いているマスをタップ。片付けの道具で撤去できます(半額返金)。</p>';
    return h;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b || b.disabled) return;
    const [act, v] = b.dataset.x.split(':'), s = S();
    if (act === 'see') { UI.closePanel(); Input.focus(34, 5); return; }
    if (act === 'fire') { if (b.textContent === '解雇') { b.textContent = 'もう一度で解雇'; return; } s.helpers.splice(+v, 1); Actors.syncHelpers(); }
    if (act === 'ranch' && Game.spend(RANCH[s.ranch || 0])) s.ranch = (s.ranch || 0) + 1;
    const m = MADE.find(x => x[0] === v);
    if (act === 'buy' && Game.spend(m[6])) { s.machines = s.machines || {}; s.machines[v] = 1; Game.toast(m[5] + 'を畑の北側に設置しました', 'good'); Input.focus(0, -17); }
    if (act === 'make' && have(m[2]) >= m[3]) {
      const inv = s.inv[m[2]], a = Math.min(inv[0], m[3]); inv[0] -= a; inv[1] -= m[3] - a;
      Game.addItem(v, 0, 1); s.made = (s.made || 0) + 1;
    }
    Sound.sfx('place'); sync(); Game.save(); UI.renderPanel(true);
  });
  setInterval(sync, 1500);
  return { html };
})();

/* ---- 開発用の裏機能: 右上のコイン表示を2.5秒長押し → パスワード → 裏メニュー ---- */
(function () {
  const PASS = '7878', HOLD_MS = 2500;
  let timer = null;
  const hold = () => { timer = setTimeout(() => { timer = null; openGate(); }, HOLD_MS); };
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  function box(html) {
    let m = document.getElementById('dev-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'dev-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45)';
      document.body.appendChild(m);
    }
    m.innerHTML = '<div style="background:#fffdf5;color:#333;border-radius:14px;padding:20px;min-width:260px;max-width:90vw;font-family:sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)">' + html + '</div>';
    m.hidden = false; return m;
  }
  const close = () => { const m = document.getElementById('dev-modal'); if (m) m.hidden = true; };
  function openGate() {
    const m = box('<b>開発用メニュー</b><p style="font-size:13px">パスワードを入力</p><input id="dev-pw" type="password" inputmode="numeric" style="font-size:18px;width:100%;box-sizing:border-box;padding:6px"><div style="margin-top:12px;text-align:right"><button id="dev-cancel">やめる</button> <button id="dev-ok">OK</button></div>');
    const input = m.querySelector('#dev-pw');
    input.focus();
    const submit = () => { input.value === PASS ? openMenu() : (input.value = '', input.placeholder = 'ちがいます'); };
    m.querySelector('#dev-ok').onclick = submit;
    m.querySelector('#dev-cancel').onclick = close;
    input.onkeydown = e => { if (e.key === 'Enter') submit(); };
  }
  function act(fn, msg) { fn(); Game.save(); Game.toast(msg, 'good'); openMenu(); }
  function openMenu() {
    const btn = (id, label) => '<button data-dev="' + id + '" style="display:block;width:100%;margin:6px 0;padding:8px;font-size:15px;cursor:pointer">' + label + '</button>';
    const m = box('<b>開発用メニュー</b>' +
      btn('coin', 'コイン +10,000') + btn('xp', '経験値 +1,000 (レベルアップ)') + btn('lv10', 'レベル10にする') +
      btn('stock', '在庫を埋める (作物・商品を各20個)') + btn('ranch', '牧場の定員を最大に') +
      btn('story', 'ものがたりを次の章へ') + btn('close', '閉じる'));
    m.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => {
      const S = Game.get(), id = b.dataset.dev;
      if (id === 'close') return close();
      if (id === 'coin') act(() => Game.earn(10000), 'コインを10,000手に入れました');
      if (id === 'xp') act(() => Game.gainXp(1000), '経験値を1,000得ました');
      if (id === 'lv10') act(() => Game.gainXp(Math.max(0, LEVEL_XP[MAX_LEVEL - 1] - S.xp)), 'レベル10になりました');
      if (id === 'stock') act(() => { for (const k of ITEM_ORDER) Game.addItem(k, 1, 20); }, '在庫を埋めました');
      if (id === 'ranch') act(() => { S.ranch = 4; }, '牧場を最大まで拡張しました');
      if (id === 'story') act(() => { S.chapter = (S.chapter || 0) + 1; }, '次の章へ進めました');
    });
  }
  const bind = () => {
    const c = document.getElementById('coins-card'); if (!c) return;
    c.addEventListener('pointerdown', hold);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => c.addEventListener(ev, cancel));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
