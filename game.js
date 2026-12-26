'use strict';
/* ============================================================
   やすらぎ農園 — ゲームロジック (描画に依存しない)
   ============================================================ */
const Game = (function () {
  const SAVE_KEY = 'yasuragi-nouen-v1';
  const listeners = {};
  let S = null;

  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  function emit(ev, d) {
    const l = listeners[ev]; if (!l) return;
    for (const f of l) { try { f(d); } catch (e) { console.error('[event ' + ev + ']', e); } }
  }
  function toast(text, kind) { emit('toast', { text, kind: kind || '' }); }

  /* ---------- 乱数 (保存可能) ---------- */
  function rand() {
    S.rs = (S.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const randInt = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 状態 ---------- */
  const blankTile = () => ({ s: 0, w: 0, c: null, g: 0, wt: 0, tt: 0, r: 0, it: null });
  const freshToday = () => ({ income: 0, expense: 0, harvest: 0, sold: 0, products: 0 });

  function newState() {
    const st = {
      v: 1, rs: (Date.now() ^ 0x5bd1e995) | 0,
      t: 0.25, day: 0, coins: 300, xp: 0,
      stats: { harvest: 0, sold: 0, earned: 0, orders: 0, pets: 0, festivals: 0, crops: {}, fished: 0, foraged: 0, crafted: 0, missions: 0 },
      inv: {}, dex: {}, tiles: [], items: [], animals: [], helpers: [],
      auto: { on: false, crop: 'turnip' },
      up: { land: 0, range: 0, storage: 0 },
      market: { mul: {}, sat: {}, prev: {} },
      orders: [], weather: { type: 'sunny', start: 0, end: 0 }, rainDay: -1,
      ach: {}, flags: {}, tut: {}, today: freshToday(), yesterday: null, lastLv: 1, sellOnHarvest: true,
      fishLevel: 'normal', kiln: [], missions: [], savedAt: 0
    };
    for (let i = 0; i < GRID * GRID; i++) st.tiles.push(blankTile());
    for (const id of ITEM_ORDER) { st.market.mul[id] = 1; st.market.sat[id] = 1; st.market.prev[id] = ITEMS[id].price; }
    return st;
  }

  function init(state) {
    S = state || newState();
    // 古い/壊れたデータへの保険
    const base = newState();
    for (const k of Object.keys(base)) if (S[k] === undefined) S[k] = base[k];
    while (S.tiles.length < GRID * GRID) S.tiles.push(blankTile());
    for (const k of ['fished', 'foraged', 'crafted', 'missions']) S.stats[k] = S.stats[k] || 0;
    for (const id of ITEM_ORDER) {
      if (S.market.mul[id] === undefined) S.market.mul[id] = 1;
      if (S.market.sat[id] === undefined) S.market.sat[id] = 1;
      if (S.market.prev[id] === undefined) S.market.prev[id] = ITEMS[id].price;
    }
    boostDirty = true;
    if (!S.orders.length) for (let k = 0; k < 3; k++) S.orders.push(genOrder());
    if (!S.missions || !S.missions.length) newMissions();
    return S;
  }

  const get = () => S;
  const idx = (i, j) => j * GRID + i;
  const tile = (i, j) => S.tiles[idx(i, j)];
  const inGrid = (i, j) => i >= 0 && j >= 0 && i < GRID && j < GRID;
  const landSize = () => [6, 8, 10, 12][S.up.land];
  function unlocked(i, j) {
    const n = landSize(), lo = (GRID - n) / 2;
    return i >= lo && i < lo + n && j >= lo && j < lo + n;
  }
  const lockedRing = () => (GRID - landSize()) / 2;

  /* ---------- 時間・季節 ---------- */
  const hour = () => (((S.t % 1) + 1) % 1) * 24;
  const clockFrac = () => (((S.t - 0.25) % 1) + 1) % 1;       // 朝6時=0
  const season = () => SEASONS[Math.floor((S.day % YEAR_DAYS) / DAYS_PER_SEASON)];
  const seasonIndex = () => Math.floor((S.day % YEAR_DAYS) / DAYS_PER_SEASON);
  const dayOfSeason = () => (S.day % DAYS_PER_SEASON) + 1;
  const year = () => Math.floor(S.day / YEAR_DAYS) + 1;
  const yearPos = () => ((S.day % YEAR_DAYS) + clockFrac()) / YEAR_DAYS;
  const isFestival = () => (S.day % DAYS_PER_SEASON) === FESTIVAL_DAY;
  const festival = () => isFestival() ? FESTIVALS[season()] : null;

  /* ---------- レベル ---------- */
  function level() { let l = 1; for (let i = 1; i < LEVEL_XP.length; i++) if (S.xp >= LEVEL_XP[i]) l = i + 1; return l; }
  function levelProgress() {
    const l = level();
    if (l >= MAX_LEVEL) return { l, cur: S.xp - LEVEL_XP[MAX_LEVEL - 1], need: 0, frac: 1 };
    const a = LEVEL_XP[l - 1], b = LEVEL_XP[l];
    return { l, cur: S.xp - a, need: b - a, frac: (S.xp - a) / (b - a) };
  }
  function unlocksAt(lv) {
    const out = [];
    for (const id of CROP_ORDER) if (CROPS[id].lv === lv) out.push(CROPS[id].name + 'の種');
    for (const id of ANIMAL_ORDER) if (ANIMALS[id].lv === lv) out.push(ANIMALS[id].name);
    for (const id of DECOR_ORDER) if (DECOR[id].lv === lv) out.push(DECOR[id].name);
    UPGRADES.land.forEach(u => { if (u.lv === lv) out.push('畑の拡張'); });
    UPGRADES.range.forEach(u => { if (u.lv === lv) out.push('ひろびろ農具'); });
    UPGRADES.helper.forEach(u => { if (u.lv === lv) out.push('お手伝いさん'); });
    return [...new Set(out)];
  }
  function gainXp(n) {
    if (n <= 0) return;
    const before = level();
    S.xp += n;
    const after = level();
    if (after > before) {
      const un = unlocksAt(after);
      emit('levelup', { level: after, unlocks: un });
    }
    emit('stats');
  }

  /* ---------- お金 ---------- */
  function earn(n) { S.coins += n; S.stats.earned += n; S.today.income += n; emit('coins', { delta: n }); }
  function spend(n) {
    if (S.coins < n) return false;
    S.coins -= n; S.today.expense += n; emit('coins', { delta: -n }); return true;
  }

  /* ---------- 在庫 ---------- */
  const stock = id => S.inv[id] || [0, 0];
  function used() { let n = 0; for (const k in S.inv) n += S.inv[k][0] + S.inv[k][1]; return n; }
  const capacity = () => S.up.storage > 0 ? UPGRADES.storage[S.up.storage - 1].cap : BASE_STORAGE;
  function addItem(id, q, n) {
    if (used() + n > capacity()) return false;
    if (!S.inv[id]) S.inv[id] = [0, 0];
    S.inv[id][q] += n; emit('inv'); return true;
  }

  /* ---------- 畑 ---------- */
  let boost = new Array(GRID * GRID).fill(0), boostDirty = true;
  function calcBoost() {
    boost.fill(0);
    for (const it of S.items) if (it.type === 'scarecrow') {
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const i = it.i + di, j = it.j + dj;
        if (inGrid(i, j)) boost[idx(i, j)] = Math.min(0.3, boost[idx(i, j)] + 0.15);
      }
    }
    boostDirty = false;
  }
  const needDays = t => t.r ? CROPS[t.c].regrow : CROPS[t.c].days;
  function stageOf(t) {
    if (!t.c) return -1;
    const c = CROPS[t.c];
    const f = t.g / needDays(t);
    if (t.r) return f >= 1 ? 3 : 2;
    return f >= 1 ? 3 : f >= 0.6 ? 2 : f >= 0.25 ? 1 : 0;
  }
  const isRipe = t => !!t.c && t.g >= needDays(t);
  function growMult(t, i, j) {
    const c = CROPS[t.c];
    let m = c.seasons.includes(season()) ? 1 : 0.35;
    m *= t.w ? 1 : 0.45;
    m *= 1 + boost[idx(i, j)];
    return m;
  }
  function growAll(dt) {
    if (boostDirty) calcBoost();
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const t = S.tiles[idx(i, j)];
      if (!t.c) continue;
      const need = needDays(t);
      if (t.g < need) {
        t.g = Math.min(need, t.g + dt * growMult(t, i, j));
        t.tt += dt; if (t.w) t.wt += dt;
      }
      const st = stageOf(t);
      if (t._st !== st) {
        t._st = st; emit('tile', { i, j });
        if (st === 3) emit('ripe', { i, j });
      }
    }
  }
  function precipActive() {
    const w = S.weather;
    if (w.type !== 'rain' && w.type !== 'snow') return false;
    const h = hour(); return h >= w.start && h <= w.end;
  }
  function waterAll() {
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const t = S.tiles[idx(i, j)];
      if (t.s === 1 && !t.w) { t.w = 1; emit('tile', { i, j }); }
    }
  }

  const TOOL_MSG = {
    locked: 'まだ開墾していない土地です',
    item: 'ここには物が置いてあります',
    crop: 'ここには作物があります',
    tilled: 'もう耕してあります',
    needtill: '先に耕しましょう',
    nocoin: 'コインがたりません',
    nolv: 'まだ使えません (レベル不足)',
    full: '倉庫がいっぱいです。市場で売りましょう',
    notripe: 'まだ実っていません',
    nocrop: 'ここには作物がありません'
  };
  const fail = k => ({ ok: false, why: k, msg: TOOL_MSG[k] });

  function till(i, j) {
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const t = tile(i, j);
    if (t.it) return fail('item');
    if (t.c) return fail('crop');
    if (t.s === 1) return fail('tilled');
    t.s = 1; t.w = 0; emit('till', { i, j }); emit('tile', { i, j });
    S.tut.till = 1;
    return { ok: true };
  }
  function plant(i, j, id) {
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const c = CROPS[id]; if (!c) return fail('crop');
    if (c.lv > level()) return fail('nolv');
    const t = tile(i, j);
    if (t.it) return fail('item');
    if (t.c) return fail('crop');
    if (S.coins < c.seed) return fail('nocoin');
    spend(c.seed);
    if (t.s === 0) { t.s = 1; t.w = 0; }
    t.c = id; t.g = 0; t.wt = 0; t.tt = 0; t.r = 0; t._st = 0;
    emit('plant', { i, j, crop: id }); emit('tile', { i, j });
    S.tut.plant = 1;
    return { ok: true };
  }
  function water(i, j) {
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const t = tile(i, j);
    if (t.it) return fail('item');
    if (t.s !== 1) return fail('needtill');
    if (t.w) return { ok: false, why: 'wet', msg: 'もう水がたっぷりです' };
    t.w = 1; emit('water', { i, j }); emit('tile', { i, j });
    if (t.c) S.tut.water = 1;
    return { ok: true };
  }
  function harvest(i, j, byHelper) {
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const t = tile(i, j);
    if (!t.c) return fail('nocrop');
    if (!isRipe(t)) return fail('notripe');
    const c = CROPS[t.c];
    const q = t.tt > 0 && t.wt / t.tt >= 0.8 ? 1 : 0;
    const n = c.yield;
    if (!addItem(t.c, q, n)) return fail('full');
    S.stats.harvest += n; S.today.harvest += n;
    // 収穫した分をその場で市場に売る設定(初期値はオン)
    let sold = 0;
    if (S.sellOnHarvest) { const r = sellItem(t.c, q, n); sold = r.total || 0; }
    S.stats.crops[t.c] = (S.stats.crops[t.c] || 0) + n;
    const id = t.c;
    if (c.regrow) { t.r = 1; t.g = 0; t.wt = 0; t.tt = 0; t._st = 2; }
    else { t.c = null; t.g = 0; t.r = 0; t._st = -1; }
    emit('harvest', { i, j, crop: id, q, n, sold, helper: !!byHelper });
    emit('tile', { i, j });
    gainXp(2 + c.lv * 2 + (q ? 2 : 0));
    S.tut.harvest = 1;
    checkAch();
    return { ok: true, crop: id, q, n, sold };
  }
  function clearTile(i, j) {   // 片付け: 作物を抜く / 耕地を草地に戻す
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const t = tile(i, j);
    if (t.it) return removeItem(i, j);
    if (t.c) { t.c = null; t.g = 0; t.r = 0; emit('clear', { i, j }); emit('tile', { i, j }); return { ok: true }; }
    if (t.s === 1) { t.s = 0; t.w = 0; emit('clear', { i, j }); emit('tile', { i, j }); return { ok: true }; }
    return { ok: false, why: 'empty', msg: '片付けるものがありません' };
  }

  /* ---------- 設置物 ---------- */
  function place(i, j, type) {
    const d = DECOR[type]; if (!d) return fail('nocrop');
    if (!inGrid(i, j) || !unlocked(i, j)) return fail('locked');
    const t = tile(i, j);
    if (t.it) return fail('item');
    if (t.c) return fail('crop');
    if (d.lv > level()) return fail('nolv');
    if (S.coins < d.cost) return fail('nocoin');
    spend(d.cost);
    t.it = type; t.s = 0; t.w = 0;
    S.items.push({ type, i, j }); boostDirty = true;
    emit('place', { i, j, type }); emit('tile', { i, j }); emit('stats');
    gainXp(3);
    checkAch();
    return { ok: true };
  }
  function removeItem(i, j) {
    const t = tile(i, j); if (!t.it) return fail('nocrop');
    const d = DECOR[t.it];
    S.items = S.items.filter(it => !(it.i === i && it.j === j));
    const type = t.it; t.it = null; boostDirty = true;
    const refund = Math.floor(d.cost * 0.5); S.coins += refund; emit('coins', { delta: refund });
    emit('remove', { i, j, type }); emit('tile', { i, j }); emit('stats');
    return { ok: true };
  }
  function sprinkle() {
    for (const it of S.items) if (it.type === 'sprinkler') {
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = it.i + di, j = it.j + dj;
        if (!inGrid(i, j)) continue;
        const t = tile(i, j);
        if (t.s === 1 && !t.w) { t.w = 1; emit('tile', { i, j }); }
      }
      emit('sprinkle', { i: it.i, j: it.j });
    }
  }

  /* ---------- 道具 (範囲対応) ---------- */
  function areaOffsets() {
    const r = S.up.range;
    if (r === 0) return [[0, 0]];
    if (r === 1) return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const a = []; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) a.push([di, dj]); return a;
  }
  function autoAct(i, j, cropSel) {
    const t = tile(i, j);
    if (!unlocked(i, j)) return fail('locked');
    if (t.it) return fail('item');
    if (t.c && isRipe(t)) return harvest(i, j);
    if (t.c && !t.w) return water(i, j);
    if (t.c) return { ok: false, why: 'grow', msg: '育っています…あと少し' };
    if (t.s === 0) { const r = till(i, j); if (r.ok && cropSel) plant(i, j, cropSel); return r; }
    if (t.s === 1 && cropSel) return plant(i, j, cropSel);
    return fail('tilled');
  }
  function useTool(tool, ci, cj, sel) {
    const offs = areaOffsets();
    let okCount = 0, firstFail = null;
    for (const [di, dj] of offs) {
      const i = ci + di, j = cj + dj;
      if (!inGrid(i, j) || !unlocked(i, j)) { if (offs.length === 1) firstFail = firstFail || fail('locked'); continue; }
      let r;
      switch (tool) {
        case 'auto': r = autoAct(i, j, sel.crop); break;
        case 'hoe': r = till(i, j); break;
        case 'seed': r = plant(i, j, sel.crop); if (!r.ok && r.why === 'tilled') r = fail('crop'); break;
        case 'water': r = water(i, j); break;
        case 'harvest': r = harvest(i, j); break;
        case 'clear': r = clearTile(i, j); break;
        case 'place': r = (di === 0 && dj === 0) ? place(i, j, sel.decor) : null; break;
        default: r = null;
      }
      if (!r) continue;
      if (r.ok) okCount++;
      else {
        if (r.why === 'nocoin' || r.why === 'full' || r.why === 'nolv') { firstFail = r; break; }
        if (!firstFail) firstFail = r;
      }
    }
    if (offs.length > 1 && firstFail && ['wet', 'tilled', 'crop', 'locked', 'item', 'grow', 'notripe', 'nocrop', 'needtill', 'empty'].includes(firstFail.why)) firstFail = null;
    return { ok: okCount > 0, count: okCount, fail: okCount > 0 ? null : firstFail };
  }

  /* ---------- 市場 ---------- */
  function serenity() {
    let p = 0;
    for (const it of S.items) p += DECOR[it.type].serenity;
    for (const a of S.animals) p += 2 * a.happy;
    for (const t of S.tiles) if (t.c && CROPS[t.c].serenity && t.g > 0) p += CROPS[t.c].serenity * 0.5;
    p += S.helpers.length * 2;
    p += Math.min(8, Math.floor(Object.keys(S.dex || {}).length / 3));
    return Math.min(100, Math.round(p));
  }
  function seasonFactor(id) {
    const it = ITEMS[id];
    if (!it.seasons) return 1;
    return it.seasons.includes(season()) ? 0.95 : 1.18;
  }
  function price(id, fine) {
    const m = S.market;
    let p = ITEMS[id].price * m.mul[id] * m.sat[id] * seasonFactor(id);
    if (isFestival()) p *= FESTIVAL_BONUS;
    p *= 1 + serenity() / 100 * 0.2;
    if (fine) p *= 1.25;
    return Math.max(1, Math.round(p));
  }
  function sellItem(id, q, n) {
    const have = stock(id)[q];
    n = Math.min(n, have);
    if (n <= 0) return { ok: false, total: 0 };
    let total = 0;
    for (let k = 0; k < n; k++) {
      total += price(id, q === 1);
      S.market.sat[id] = Math.max(0.55, S.market.sat[id] * 0.985);
    }
    S.inv[id][q] -= n;
    S.stats.sold += n; S.today.sold += n;
    earn(total);
    emit('sell', { id, q, n, total }); emit('inv');
    S.tut.sell = 1;
    gainXp(Math.floor(total / 45));
    checkAch();
    return { ok: true, total, n };
  }
  function sellAll() {
    let total = 0, n = 0;
    for (const id of ITEM_ORDER) for (let q = 0; q < 2; q++) {
      const r = sellItem(id, q, Infinity); if (r.ok) { total += r.total; n += r.n; }
    }
    return { total, n };
  }
  function previewAll() {
    let total = 0, n = 0;
    for (const id of ITEM_ORDER) {
      const s = stock(id);
      let sat = S.market.sat[id];
      for (let q = 0; q < 2; q++) for (let k = 0; k < s[q]; k++) {
        let p = ITEMS[id].price * S.market.mul[id] * sat * seasonFactor(id) * (isFestival() ? FESTIVAL_BONUS : 1) * (1 + serenity() / 100 * 0.2) * (q ? 1.25 : 1);
        total += Math.max(1, Math.round(p)); n++; sat = Math.max(0.55, sat * 0.985);
      }
    }
    return { total, n };
  }
  function marketDaily() {
    const m = S.market;
    for (const id of ITEM_ORDER) {
      m.prev[id] = price(id, false);
      m.mul[id] = clamp(m.mul[id] + (rand() - 0.5) * 0.24 + (1 - m.mul[id]) * 0.25, 0.75, 1.35);
      m.sat[id] = Math.min(1, m.sat[id] + (1 - m.sat[id]) * 0.35 + 0.02);
    }
  }
  const trend = id => { const p = price(id, false), q = S.market.prev[id]; return p > q * 1.04 ? 1 : p < q * 0.96 ? -1 : 0; };

  /* ---------- 注文 ---------- */
  function genOrder() {
    const lv = level();
    const pool = CROP_ORDER.filter(id => CROPS[id].lv <= lv);
    if (S.animals.some(a => a.type === 'chicken')) pool.push('egg', 'egg');
    if (S.animals.some(a => a.type === 'cow')) pool.push('milk');
    if (S.animals.some(a => a.type === 'sheep')) pool.push('wool');
    for (const id of Object.keys(S.dex || {})) if (ITEMS[id]) pool.push(id);
    const item = pick(pool.length ? pool : ['turnip']);
    const prod = ITEMS[item].kind !== 'crop';
    const qty = prod ? randInt(2, 4 + Math.floor(lv / 3)) : clamp(randInt(3, 5) + Math.floor(lv * 0.7), 3, 14);
    const v = pick(VILLAGERS);
    const reward = Math.round(qty * ITEMS[item].price * 1.6 + 18);
    return { item, qty, reward, who: v.name, line: v.line, xp: 20 + qty * 3 };
  }
  function canDeliver(o) { const s = stock(o.item); return s[0] + s[1] >= o.qty; }
  function deliver(k) {
    const o = S.orders[k]; if (!o || !canDeliver(o)) return false;
    let need = o.qty; const s = S.inv[o.item];
    const a = Math.min(s[0], need); s[0] -= a; need -= a; s[1] -= need;
    earn(o.reward); S.stats.orders++;
    S.orders[k] = genOrder();
    emit('order', { order: o, k }); emit('inv');
    gainXp(o.xp); checkAch();
    return true;
  }

  /* ---------- 動物 ---------- */
  const animalCount = type => S.animals.filter(a => a.type === type).length;
  function buyAnimal(type) {
    const d = ANIMALS[type];
    if (d.lv > level()) return fail('nolv');
    if (animalCount(type) >= d.cap) return { ok: false, msg: 'もう満員です' };
    if (!spend(d.cost)) return fail('nocoin');
    const used = new Set(S.animals.map(a => a.name));
    const free = ANIMAL_NAMES.filter(n => !used.has(n));
    const a = { id: Date.now() + Math.floor(rand() * 1000), type, name: pick(free.length ? free : ANIMAL_NAMES), happy: 0.7, cd: 0, petDay: -1, pets: 0 };
    S.animals.push(a);
    emit('animal+', a); emit('stats'); gainXp(8); checkAch();
    return { ok: true, animal: a };
  }
  function pet(id) {
    const a = S.animals.find(x => x.id === id); if (!a) return false;
    if (a.petDay !== S.day) { a.petDay = S.day; a.pets = 0; }
    a.happy = Math.min(1, a.happy + 0.3);
    a.pets++;
    S.stats.pets++;
    if (a.pets <= 3) gainXp(1);
    emit('pet', a); emit('stats'); checkAch();
    return true;
  }
  function animalsDaily() {
    let eggs = 0;
    for (const a of S.animals) {
      const d = ANIMALS[a.type];
      let fed = false;
      if (S.coins >= ANIMAL_UPKEEP) { spend(ANIMAL_UPKEEP); fed = true; }
      if (fed) {
        a.cd = (a.cd || 0) + 1;
        if (a.cd >= d.every) {
          a.cd = 0;
          const q = a.happy >= 0.6 ? 1 : 0;
          if (addItem(d.prod, q, 1)) { S.today.products++; eggs++; }
          else toast('倉庫がいっぱいで、' + ITEMS[d.prod].name + 'を置けませんでした', 'warn');
        }
        a.happy = Math.max(0, a.happy - 0.22);
      } else a.happy = Math.max(0, a.happy - 0.1);
    }
    return eggs;
  }

  /* ---------- お手伝いさん ---------- */
  function hireHelper() {
    const n = S.helpers.length, u = UPGRADES.helper[n];
    if (!u) return { ok: false, msg: 'これ以上は雇えません' };
    if (u.lv > level()) return fail('nolv');
    if (!spend(u.cost)) return fail('nocoin');
    S.helpers.push({ name: HELPER_NAMES[n % HELPER_NAMES.length], idx: n });
    emit('helper+', S.helpers[n]); emit('stats'); checkAch();
    return { ok: true };
  }
  function setAuto(on, crop) { if (on !== undefined) S.auto.on = !!on; if (crop && CROPS[crop]) S.auto.crop = crop; emit('stats'); }
  function helperTask(kind, claimed) {
    // kind: 'harvest' | 'water' | 'plant' → 最も手前の候補を返す
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      if (!unlocked(i, j)) continue;
      const k = idx(i, j); if (claimed && claimed.has(k)) continue;
      const t = S.tiles[k]; if (t.it) continue;
      if (kind === 'harvest' && t.c && isRipe(t)) return { i, j };
      if (kind === 'water' && t.s === 1 && t.c && !t.w) return { i, j };
      if (kind === 'plant' && t.s === 1 && !t.c && S.auto.on) {
        const c = CROPS[S.auto.crop];
        if (c.lv <= level() && S.coins >= c.seed) return { i, j };
      }
    }
    return null;
  }

  /* ---------- 実績 ---------- */
  function checkAch() {
    for (const a of ACHIEVEMENTS) {
      if (S.ach[a.id]) continue;
      let ok = false; try { ok = a.test(S, api); } catch (e) { ok = false; }
      if (ok) { S.ach[a.id] = S.day + 1; emit('ach', a); }
    }
  }


  /* ---------- 釣り・採集・図鑑 ---------- */
  const isNight = () => { const h = hour(); return h >= 19 || h < 5; };
  const dexCount = () => Object.keys(S.dex).length;
  function weightedPick(list) {
    let tot = 0; for (const [, w] of list) tot += w;
    if (tot <= 0) return null;
    let r = rand() * tot;
    for (const [id, w] of list) { if (r < w) return id; r -= w; }
    return list[list.length - 1][0];
  }
  /** いま釣れる魚をひとつ決める。size は cm */
  function rollFish() {
    const sea = season(), night = isNight(), rain = precipActive() && S.weather.type === 'rain';
    const list = FISH_ORDER.map(id => {
      const f = FISH[id]; let w = f.w[sea] || 0;
      if (rain && f.rain) w *= f.rain; if (night && f.night) w *= f.night;
      return [id, w];
    }).filter(x => x[1] > 0);
    const id = weightedPick(list) || 'funa', f = FISH[id];
    const t = Math.pow(rand(), 1.3);
    const size = Math.round(f.size[0] + (f.size[1] - f.size[0]) * t);
    return { id, size, big: t > 0.82, diff: f.diff };
  }
  function rollForage() {
    const sea = season();
    const list = FORAGE_ORDER.map(id => [id, FORAGE[id].w[sea] || 0]).filter(x => x[1] > 0);
    return weightedPick(list);
  }
  function discover(id) {
    const isNew = !S.dex[id];
    if (isNew) {
      S.dex[id] = { n: 0, best: 0, day: S.day + 1 };
      emit('dexnew', { id, name: ITEMS[id].name });
      const n = dexCount();
      for (const r of DEX_REWARDS) {
        const key = 'dexR' + r.n;
        if (n >= r.n && !S.flags[key]) { S.flags[key] = 1; earn(r.coins); toast('図鑑 ' + r.n + '種類 達成！ +' + r.coins + ' コイン', 'good'); }
      }
    }
    return isNew;
  }
  function catchFish(id, size, big) {
    if (!FISH[id]) return { ok: false };
    if (!addItem(id, big ? 1 : 0, 1)) { toast('倉庫がいっぱいで、魚を持ち帰れませんでした', 'warn'); return { ok: false, full: true }; }
    const isNew = discover(id), d = S.dex[id];
    d.n++; d.best = Math.max(d.best, size);
    S.stats.fished++;
    gainXp(4 + Math.round(FISH[id].diff * 14) + (isNew ? 10 : 0));
    emit('fish', { id, size, big, isNew }); checkAch();
    return { ok: true, isNew };
  }
  function collectForage(id) {
    if (!FORAGE[id]) return { ok: false };
    if (!addItem(id, 0, 1)) { toast('倉庫がいっぱいです', 'warn'); return { ok: false, full: true }; }
    const isNew = discover(id), d = S.dex[id];
    d.n++;
    S.stats.foraged++;
    gainXp(3 + (isNew ? 8 : 0) + (id === 'matsutake' ? 10 : 0));
    emit('forage', { id, isNew }); checkAch();
    return { ok: true, isNew };
  }


  /* ---------- 今日のしごと ---------- */
  function newMissions() {
    const pool = MISSION_TEMPLATES.slice(), picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    S.missions = picks.map(t => {
      const n = randInt(t.n[0], t.n[1]);
      return { key: t.key, n, base: S.stats[t.key] || 0, text: t.text(n), reward: t.reward + Math.round(level() * 2), claimed: false };
    });
    emit('stats');
  }
  function missions() {
    return S.missions.map(m => ({ ...m, now: Math.min(m.n, (S.stats[m.key] || 0) - m.base) }));
  }
  function claimMission(k) {
    const m = S.missions[k];
    if (!m || m.claimed || (S.stats[m.key] || 0) - m.base < m.n) return { ok: false };
    m.claimed = true; S.stats.missions++;
    earn(m.reward); gainXp(10);
    toast('しごと達成！ +' + m.reward + ' コイン', 'good');
    if (S.missions.every(x => x.claimed)) {
      S.flags.allMissions = 1; earn(MISSION_BONUS); gainXp(30);
      toast('今日のしごと、ぜんぶ達成！ボーナス +' + MISSION_BONUS + ' コイン', 'good');
    }
    emit('stats'); checkAch(); save();
    return { ok: true, reward: m.reward };
  }

  /* ---------- 工房 (加工) ---------- */
  function craft(rid) {
    const R = RECIPES[rid];
    if (!R) return { ok: false, msg: 'そのレシピはありません' };
    if (level() < R.lv) return { ok: false, msg: 'レベル ' + R.lv + ' で作れるようになります' };
    if (S.kiln.length >= KILN_SLOTS) return { ok: false, msg: '工房がいっぱいです(仕込み中: ' + KILN_SLOTS + 'つ)' };
    for (const id in R.in) { let have = 0; const s = stock(id); have = s[0] + s[1]; if (have < R.in[id]) return { ok: false, msg: ITEMS[id].name + 'が足りません' }; }
    for (const id in R.in) {
      let need = R.in[id];
      for (const q of [0, 1]) { const take = Math.min(need, S.inv[id][q]); S.inv[id][q] -= take; need -= take; }
    }
    S.kiln.push({ rid, left: R.days });
    S.stats.crafted++;
    emit('inv'); emit('kiln'); emit('stats'); checkAch();
    return { ok: true };
  }
  function tickKiln(dt) {
    if (!S.kiln.length) return;
    for (const k of S.kiln) if (k.left > 0) k.left = Math.max(0, k.left - dt);
    for (let i = S.kiln.length - 1; i >= 0; i--) {
      const k = S.kiln[i], R = RECIPES[k.rid];
      if (k.left > 0) continue;
      if (addItem(R.out_id || k.rid, 0, R.out)) { S.kiln.splice(i, 1); emit('kilndone', { rid: k.rid, n: R.out }); }
    }
  }

  /* ---------- 留守中の進み ---------- */
  /** 離れていた日数ぶん時間を進める (1回の訪問で最大2日) */
  function offline(days) {
    const before = S.stats.earned, h0 = S.stats.harvest;
    let rem = Math.max(0, days);
    while (rem > 1e-6) { const st = Math.min(0.05, rem); tick(st); rem -= st; }
    return { days, earned: S.stats.earned - before, harvest: S.stats.harvest - h0 };
  }
  function setFishLevel(v) { S.fishLevel = ['easy', 'normal', 'hard'].includes(v) ? v : 'normal'; emit('stats'); }

  /* ---------- 天気 ---------- */
  function rollWeather() {
    if (S.day === 0) { S.weather = { type: 'sunny', start: 0, end: 0 }; return; }
    const tbl = WEATHER_TABLE[season()]; let r = rand(), type = tbl[0][0];
    for (const [id, p] of tbl) { if (r < p) { type = id; break; } r -= p; }
    const start = 7 + rand() * 7;
    S.weather = { type, start, end: start + 3 + rand() * 6 };
  }

  /* ---------- 1日の始まり ---------- */
  function newDay() {
    const rep = S.today; S.yesterday = rep; S.today = freshToday();
    for (const t of S.tiles) t.w = 0;
    rollWeather();
    sprinkle();
    marketDaily();
    const prods = animalsDaily();
    // お手伝いさんの給料
    let wages = 0;
    if (S.helpers.length) { wages = Math.min(S.coins, HELPER_WAGE * S.helpers.length); if (wages > 0) spend(wages); }
    if (isFestival()) { S.stats.festivals++; }
    // 注文の補充(空きがあれば)
    while (S.orders.length < 3) S.orders.push(genOrder());
    newMissions();
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) emit('tile', { i, j });
    rep.wages = wages;
    emit('newday', { report: rep, products: prods });
    checkAch();
    save();
  }

  function tick(dt) {
    S.t += dt;
    if (precipActive() && S.rainDay !== S.day) { S.rainDay = S.day; waterAll(); }
    growAll(dt);
    tickKiln(dt);
    while (Math.floor(S.t - 0.25) > S.day) { S.day++; newDay(); }
  }
  /** 朝6時まで時間を進める */
  function sleepTarget() { return S.day + 1 + 0.25; }

  /* ---------- アップグレード ---------- */
  function buyUpgrade(kind) {
    const list = UPGRADES[kind], n = S.up[kind];
    if (!list || n >= list.length) return { ok: false, msg: 'これ以上は強化できません' };
    const u = list[n];
    if (u.lv > level()) return fail('nolv');
    if (!spend(u.cost)) return fail('nocoin');
    S.up[kind]++;
    emit('upgrade', { kind, n: S.up[kind] });
    if (kind === 'land') for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) emit('tile', { i, j });
    emit('stats'); gainXp(15); checkAch();
    return { ok: true };
  }

  /* ---------- セーブ ---------- */
  function save() {
    S.savedAt = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
  }
  function loadSaved() {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  const hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
  function wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* noop */ } }
  function importState(o) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function parseCode(code) {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!o || typeof o !== 'object' || !Array.isArray(o.tiles) || typeof o.coins !== 'number') return null;
      return o;
    } catch (e) { return null; }
  }

  const api = {
    on, emit, toast, init, get, newState, tile, idx, inGrid, unlocked, landSize, lockedRing,
    hour, clockFrac, season, seasonIndex, dayOfSeason, year, yearPos, isFestival, festival,
    level, levelProgress, unlocksAt, gainXp, earn, spend,
    stock, used, capacity, addItem,
    stageOf, isRipe, needDays, growMult, precipActive,
    till, plant, water, harvest, clearTile, place, removeItem, useTool, areaOffsets,
    serenity, price, sellItem, sellAll, previewAll, trend, setSellOnHarvest: v => { S.sellOnHarvest = !!v; emit('inv'); },
    canDeliver, deliver, genOrder,
    animalCount, buyAnimal, pet, hireHelper, setAuto, helperTask,
    checkAch, tick, sleepTarget, buyUpgrade, save, loadSaved, hasSave, wipe, exportCode, parseCode, importState,
    rollFish, rollForage, catchFish, collectForage, dexCount, isNight,
    missions, claimMission, craft, offline, setFishLevel, RECIPES_ORDER: RECIPE_ORDER,
    rand, randInt, pick, weather: () => S.weather
  };
  return api;
})();
