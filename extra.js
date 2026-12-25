'use strict';
/* ---- 設備グラフィック ---- */
const Gfx = (function () {
  const mats = {}, spin = [], flames = [], bubbles = [], lamps = [];
  const mat = (c, o) => mats[c + JSON.stringify(o || 0)] || (mats[c + JSON.stringify(o || 0)] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, flatShading: true }, o)));
  function add(g, geo, c, x, y, z, o) { const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
  const box = (g, c, x, y, z, w, h, d) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z);
  const cyl = (g, c, x, y, z, r, h, r2, o) => add(g, new THREE.CylinderGeometry(r, r2 === undefined ? r : r2, h, 14), c, x, y, z, o);
  const ball = (g, c, x, y, z, r, o) => add(g, new THREE.IcosahedronGeometry(r, 1), c, x, y, z, o);
  const ring = (g, c, x, y, z, r, t, flat) => { const m = add(g, new THREE.TorusGeometry(r, t, 6, 20), c, x, y, z); if (flat) m.rotation.x = Math.PI / 2; return m; };
  function wheel(g, c, x, y, z, r, speed) {
    const w = new THREE.Group(); w.position.set(x, y, z); g.add(w);
    ring(w, c, 0, 0, 0, r, 0.07);
    for (let i = 0; i < 4; i++) box(w, c, 0, 0, 0, r * 2, 0.06, 0.06).rotation.z = i * Math.PI / 4;
    cyl(w, '#4a3426', 0, 0, 0, 0.12, 0.2).rotation.x = Math.PI / 2;
    spin.push({ o: w, axis: 'z', speed });
  }
  function sign(g, text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 80;
    const x = c.getContext('2d');
    x.fillStyle = '#fff4d6'; x.fillRect(0, 0, 256, 80); x.strokeStyle = '#7a4b2a'; x.lineWidth = 10; x.strokeRect(5, 5, 246, 70);
    x.fillStyle = '#4a2f1b'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 42);
    add(g, new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 2.32, 1.17);
  }
  const PARTS = [
    g => { cyl(g, '#a9a59c', -0.2, 0.55, 0, 0.6, 0.35); cyl(g, '#c4c0b6', -0.2, 0.9, 0, 0.55, 0.3); cyl(g, '#d8a94e', -0.2, 1.3, 0, 0.4, 0.45, 0.1); wheel(g, '#8a5a36', 0.85, 0.95, 0.3, 0.6, 1.2); ball(g, '#efe3c4', 0.6, 0.5, -0.5, 0.3); },
    g => { [[-0.55, 0], [0.55, 0.2], [0, -0.5]].forEach(([x, z]) => { cyl(g, '#a8743f', x, 0.72, z, 0.38, 0.75, 0.32); ring(g, '#3f3a36', x, 0.55, z, 0.37, 0.035, 1); ring(g, '#3f3a36', x, 0.95, z, 0.39, 0.035, 1); ball(g, '#8f9296', x, 1.22, z, 0.2).scale.y = 0.6; }); ball(g, '#f2f5e8', 0.1, 0.55, 0.6, 0.22); },
    g => { box(g, '#e9eef0', 0, 0.7, -0.3, 0.9, 0.7, 0.5); cyl(g, '#bcd9e6', 0, 0.75, 0.3, 0.55, 0.6, 0.4, { transparent: true, opacity: 0.55 }); const w = new THREE.Group(); w.position.set(0, 0.9, 0.3); g.add(w); cyl(w, '#c9ced3', 0, 0.2, 0, 0.05, 0.9); ring(w, '#c9ced3', 0, -0.15, 0, 0.22, 0.04); spin.push({ o: w, axis: 'y', speed: 5 }); [-0.8, -0.65, 0.8].forEach(x => ball(g, '#fff6e0', x, 0.47, 0.35, 0.13).scale.y = 1.3); },
    g => { box(g, '#a4503d', 0, 0.65, 0, 1.3, 0.6, 1); const f = ball(g, '#ff8a2a', 0, 0.58, 0.5, 0.18, { emissive: '#ff5a00' }); flames.push(f); cyl(g, '#c9763f', 0, 1.2, 0, 0.55, 0.5, 0.45, { metalness: 0.6, roughness: 0.35 }); cyl(g, '#c2304a', 0, 1.46, 0, 0.5, 0.04); for (let i = 0; i < 5; i++) bubbles.push({ o: ball(g, '#e8647c', Math.sin(i * 2.5) * 0.3, 1.5, Math.cos(i * 2.5) * 0.3, 0.07), p: i }); [0.85, 1.1].forEach(x => { cyl(g, '#c2304a', x, 0.55, 0.5, 0.11, 0.3); cyl(g, '#f4e3b0', x, 0.74, 0.5, 0.13, 0.08); }); },
    g => { box(g, '#9b6b41', -0.4, 0.95, -0.3, 1, 0.1, 0.8); box(g, '#9b6b41', -0.9, 0.65, -0.3, 0.1, 0.7, 0.8); box(g, '#9b6b41', 0.1, 0.65, -0.3, 0.1, 0.7, 0.8); [[-0.4, 0.55], [-0.4, 1.12]].forEach(([x, y]) => cyl(g, '#f2c14e', x, y, -0.3, 0.35, 0.24)); cyl(g, '#f7d674', 0.65, 0.5, 0.35, 0.42, 0.26); cyl(g, '#d9dde0', 0.7, 0.95, -0.4, 0.25, 0.75); ball(g, '#d9dde0', 0.7, 1.4, -0.4, 0.16); },
    g => { wheel(g, '#8a5a36', -0.35, 1.15, 0, 0.7, 2); box(g, '#8a5a36', 0.1, 0.6, 0, 1.7, 0.14, 0.4); cyl(g, '#8a5a36', -0.35, 0.8, -0.14, 0.06, 0.7); cyl(g, '#e8e4d8', 0.8, 0.95, 0, 0.12, 0.4).rotation.z = 1.2; [['#e76f8a', 0.55], ['#6fa8dc', 0.9], ['#f2c14e', 0.72]].forEach(([c, x], i) => ball(g, c, x, 0.5, 0.45 + (i === 2 ? 0.25 : 0), 0.19)); }
  ];
  function machine(n, name) {
    const g = new THREE.Group(), roof = ['#c75b45', '#4f7f8f', '#e0a83c', '#8c4f7d', '#5b8a4a', '#5868a8'][n];
    box(g, '#b9b2a4', 0, 0.1, 0, 2.7, 0.2, 2.5); box(g, '#c99b66', 0, 0.27, 0, 2.5, 0.16, 2.3);
    for (const x of [-1.15, 1.15]) for (const z of [-1, 1]) cyl(g, '#6b4a2d', x, 1.35, z, 0.08, 2.1);
    for (const s of [-1, 1]) {
      const r = box(g, roof, 0, 2.8, s * 0.62, 2.8, 0.12, 1.45); r.rotation.x = s * 0.5;
      for (let i = -3; i <= 3; i++) box(g, '#fff1d0', i * 0.4, 2.45, s * 1.25, 0.2, 0.16, 0.06);
    }
    box(g, '#6b4a2d', 0, 3.17, 0, 2.9, 0.12, 0.14);
    box(g, '#a87a4d', 0, 1.2, -1.08, 2.3, 1.6, 0.1);
    const l = ball(g, new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb347' }), 1.15, 1.9, 1.15, 0.14); lamps.push(l);
    PARTS[n](g); sign(g, name);
    for (const x of [-1.6, 1.6]) { cyl(g, '#b5653f', x, 0.2, 1, 0.22, 0.4, 0.16); for (let i = 0; i < 5; i++) ball(g, ['#ff8fab', '#ffd166', '#ffffff', '#c49bff', '#ff7a59'][(i + n) % 5], x + Math.sin(i * 1.3) * 0.16, 0.5 + (i % 2) * 0.08, 1 + Math.cos(i * 1.3) * 0.16, 0.09); }
    return g;
  }
  function ranch() {
    const g = new THREE.Group(), at = (x, z) => { const p = new THREE.Group(); p.position.set(x, World.H(x, z), z); g.add(p); return p; };
    for (const [x, z] of [[29, 16], [42, 6], [28, -3.6]]) { const p = at(x, z); box(p, '#7a5133', 0, 0.3, 0, 2, 0.4, 0.8); box(p, '#6cc4e8', 0, 0.52, 0, 1.8, 0.05, 0.62); }
    for (const [x, z] of [[44.5, 16.5], [43, 16.5], [34.5, -3.2]]) { const p = at(x, z); const h = cyl(p, '#e3bb55', 0, 0.55, 0, 0.55, 1.1); h.rotation.z = Math.PI / 2; for (const d of [-0.3, 0.3]) ring(p, '#a8782c', d, 0.55, 0, 0.56, 0.03).rotation.y = Math.PI / 2; }
    return g;
  }
  let last = 0;
  (function loop(ms) {
    const t = (ms || 0) / 1000, dt = Math.min(0.05, t - last); last = t;
    for (const s of spin) s.o.rotation[s.axis] += s.speed * dt;
    for (const f of flames) f.scale.set(1, 1 + Math.sin(t * 13) * 0.25, 1);
    for (const b of bubbles) { const k = (t * 0.9 + b.p * 0.2) % 1; b.o.position.y = 1.46 + k * 0.12; b.o.scale.setScalar(Math.sin(k * Math.PI) + 0.1); }
    const night = (typeof World !== 'undefined' && World.env && World.env.night) || 0;
    for (const l of lamps) l.material.emissiveIntensity = 0.15 + night * 1.6;
    requestAnimationFrame(loop);
  })();
  const style = document.createElement('style');
  style.textContent = '#panel-body .sec{background:linear-gradient(90deg,#4f9a5b,#8cc36a);color:#fff;padding:8px 14px;border-radius:12px;font-weight:700;margin:16px 0 8px;box-shadow:0 3px 8px rgba(40,80,40,.25)}#panel-body .card{background:linear-gradient(180deg,#fffef8,#fbf0d8);color:#3d2b1c;border:1px solid #e3c995;border-radius:16px;box-shadow:0 4px 10px rgba(90,60,20,.16)}#panel-body .card .dm{color:#6d5640}#panel-body .gicon{font-size:30px;margin-right:8px}';
  document.head.appendChild(style);
  return { machine, ranch };
})();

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
  let ranchDeco = null;
  function caps() { for (const k in CAP) ANIMALS[k].cap = CAP[k] * [1, 2, 4, 6, 10][S().ranch || 0]; }
  function sync() {
    if (!S() || !World.scene) return;
    caps();
    for (const m of MADE) if (!ICONS[m[0]] && ICONS[m[2]]) ICONS[m[0]] = ICONS[m[2]];
    MADE.forEach((m, n) => {
      const own = !!(S().machines || {})[m[0]];
      if (own && !meshes[n]) {
        const g = Gfx.machine(n, m[5]), x = -8.5 + n * 3.4;
        g.position.set(x, World.H(x, -19.5), -19.5); World.scene.add(g); meshes[n] = g;
      } else if (!own && meshes[n]) { World.scene.remove(meshes[n]); meshes[n] = null; }
    });
    if (!ranchDeco) { ranchDeco = Gfx.ranch(); World.scene.add(ranchDeco); }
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
      h += card('<span class="gicon">' + { flour: '🌾', pickle: '🥒', mayo: '🥚', jam: '🍓', cheese: '🧀', yarn: '🧶' }[id] + '</span>' + machine + ' → ' + name, ITEMS[src].name + ' ' + n + '個で1個(定価' + price + ')　材料 ' + have(src) + '個', own ? 'つくる' : fmt(cost), (own ? 'make:' : 'buy:') + id, own ? have(src) < n : s.coins < cost);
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
  const BTN = 'display:block;width:100%;margin:8px 0;padding:14px;font-size:17px;font-weight:700;border:none;border-radius:10px;cursor:pointer;color:#fff;background:#3b8f4a';
  const BTN_SUB = 'display:block;width:100%;margin:8px 0;padding:12px;font-size:16px;font-weight:700;border:2px solid #888;border-radius:10px;cursor:pointer;color:#222;background:#fff';
  function modal() {
    let m = document.getElementById('dev-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'dev-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);padding:16px;box-sizing:border-box';
      m.addEventListener('click', e => { if (e.target === m) close(); });
      document.body.appendChild(m);
    }
    m.hidden = false; return m;
  }
  function panel(inner) {
    const m = modal();
    m.innerHTML = '<div style="position:relative;background:#ffffff;color:#222;border-radius:16px;padding:22px 20px 18px;width:min(92vw,380px);max-height:88vh;overflow:auto;font-family:sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.35);border:3px solid #3b8f4a">' +
      '<button id="dev-x" aria-label="閉じる" style="position:absolute;top:8px;right:8px;width:40px;height:40px;font-size:22px;font-weight:700;border:none;border-radius:20px;background:#e8e8e8;color:#222;cursor:pointer">✕</button>' +
      inner + '</div>';
    m.querySelector('#dev-x').onclick = close;
    return m;
  }
  function close() { const m = document.getElementById('dev-modal'); if (m) m.hidden = true; }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  function openGate() {
    const m = panel('<h3 style="margin:0 0 6px;font-size:22px">開発用メニュー</h3>' +
      '<p style="margin:0 0 12px;font-size:16px">パスワードを入れてください</p>' +
      '<input id="dev-pw" type="password" inputmode="numeric" placeholder="パスワード" style="font-size:20px;width:100%;box-sizing:border-box;padding:10px;border:2px solid #888;border-radius:8px">' +
      '<button id="dev-ok" style="' + BTN + '">OK</button><button id="dev-cancel" style="' + BTN_SUB + '">やめる</button>');
    const input = m.querySelector('#dev-pw');
    input.focus();
    const submit = () => { if (input.value === PASS) openMenu(); else { input.value = ''; input.placeholder = 'ちがいます。もう一度'; } };
    m.querySelector('#dev-ok').onclick = submit;
    m.querySelector('#dev-cancel').onclick = close;
    input.onkeydown = e => { if (e.key === 'Enter') submit(); };
  }
  function act(fn, msg) { fn(); Game.save(); Game.toast(msg, 'good'); openMenu(); }
  function openMenu() {
    const btn = (id, label) => '<button data-dev="' + id + '" style="' + BTN + '">' + label + '</button>';
    const m = panel('<h3 style="margin:0 0 8px;font-size:22px">開発用メニュー</h3>' +
      '<p style="margin:0 0 6px;font-size:14px;color:#555">押すと すぐ反映されます。</p>' +
      btn('coin', 'コイン +10,000') + btn('xp', '経験値 +1,000 (レベルアップ)') + btn('lv10', 'レベル10にする') +
      btn('stock', '在庫を埋める (各20個)') + btn('ranch', '牧場の定員を最大に') + btn('story', 'ものがたりを次の章へ') +
      '<button id="dev-close" style="' + BTN_SUB + '">閉じる（ゲームにもどる）</button>');
    m.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => {
      const S = Game.get(), id = b.dataset.dev;
      if (id === 'coin') act(() => Game.earn(10000), 'コインを10,000手に入れました');
      if (id === 'xp') act(() => Game.gainXp(1000), '経験値を1,000得ました');
      if (id === 'lv10') act(() => Game.gainXp(Math.max(0, LEVEL_XP[MAX_LEVEL - 1] - S.xp)), 'レベル10になりました');
      if (id === 'stock') act(() => { for (const k of ITEM_ORDER) Game.addItem(k, 1, 20); }, '在庫を埋めました');
      if (id === 'ranch') act(() => { S.ranch = 4; }, '牧場を最大まで拡張しました');
      if (id === 'story') act(() => { S.chapter = (S.chapter || 0) + 1; }, '次の章へ進めました');
    });
    m.querySelector('#dev-close').onclick = close;
  }
  const bind = () => {
    const c = document.getElementById('coins-card'); if (!c) return;
    c.addEventListener('pointerdown', hold);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => c.addEventListener(ev, cancel));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
