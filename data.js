'use strict';
/* ============================================================
   やすらぎ農園 — データ定義（作物・動物・設備・実績・イベント）
   ============================================================ */
const DAYS_PER_SEASON = 7;
const YEAR_DAYS = 28;
const DAY_SECONDS = 120;          // ×1 のとき 1日 = 実時間120秒
const GRID = 12;                  // 畑の最大マス数 (12x12)
const TILE = 2;                   // 1マスの大きさ(ワールド単位)
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_JP = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
const FESTIVALS = {
  spring: { name: 'お花見まつり', note: '桜の花びらが舞う、市場もにぎやかな一日。' },
  summer: { name: '夏まつり', note: '夜は花火があがります。市場もにぎやか。' },
  autumn: { name: '収穫祭', note: '実りに感謝する日。市場がにぎわいます。' },
  winter: { name: '雪あかりまつり', note: '灯りがやさしく雪を照らします。' }
};
const FESTIVAL_BONUS = 1.2;
const FESTIVAL_DAY = 3;           // 各季節の4日目 (0始まり)

/* ---- 作物 ---- */
const CROPS = {
  turnip:      { name: 'かぶ',         seasons: ['spring', 'autumn'], days: 2, seed: 12, price: 32,  lv: 1, yield: 1, fam: 'root',  desc: '育ちが早い入門作物。' },
  carrot:      { name: 'にんじん',     seasons: ['spring', 'autumn'], days: 3, seed: 20, price: 58,  lv: 1, yield: 1, fam: 'root',  desc: '甘くてみんなに人気。' },
  wheat:       { name: '小麦',         seasons: ['summer', 'autumn'], days: 3, seed: 16, price: 24,  lv: 2, yield: 2, fam: 'grain', desc: '一度に2つ収穫できる。' },
  tomato:      { name: 'トマト',       seasons: ['summer'],           days: 4, seed: 40, price: 42,  lv: 2, yield: 1, fam: 'tomato', regrow: 2, desc: '収穫後もまた実をつける。' },
  daikon:      { name: 'だいこん',     seasons: ['autumn', 'winter'], days: 3, seed: 26, price: 74,  lv: 3, yield: 1, fam: 'root',  desc: '寒い季節の味方。' },
  strawberry:  { name: 'いちご',       seasons: ['spring'],           days: 4, seed: 50, price: 34,  lv: 3, yield: 2, fam: 'berry', regrow: 2, desc: '甘い香り。何度も実る。' },
  pumpkin:     { name: 'かぼちゃ',     seasons: ['autumn'],           days: 5, seed: 60, price: 190, lv: 4, yield: 1, fam: 'vine',  desc: 'どっしり大きな秋の主役。' },
  corn:        { name: 'とうもろこし', seasons: ['summer'],           days: 4, seed: 45, price: 88,  lv: 4, yield: 1, fam: 'corn',  desc: '背が高く、夏空によく映える。' },
  sweetpotato: { name: 'さつまいも',   seasons: ['autumn'],           days: 4, seed: 55, price: 150, lv: 5, yield: 1, fam: 'root',  desc: 'ほくほく甘い焼きいも用。' },
  sunflower:   { name: 'ひまわり',     seasons: ['summer'],           days: 4, seed: 35, price: 96,  lv: 5, yield: 1, fam: 'sun',   serenity: 2, desc: '眺めるだけで、やすらぎ度アップ。' },
  broccoli:    { name: 'ブロッコリー', seasons: ['winter', 'spring'], days: 4, seed: 45, price: 120, lv: 6, yield: 1, fam: 'brassica', desc: '雪の下でも元気に育つ。' },
  watermelon:  { name: 'スイカ',       seasons: ['summer'],           days: 6, seed: 90, price: 330, lv: 7, yield: 1, fam: 'vine',  desc: '時間はかかるが高値で売れる。' }
};
const CROP_ORDER = ['turnip', 'carrot', 'wheat', 'tomato', 'daikon', 'strawberry', 'pumpkin', 'corn', 'sweetpotato', 'sunflower', 'broccoli', 'watermelon'];
for (const id of CROP_ORDER) { CROPS[id].id = id; CROPS[id].kind = 'crop'; }

/* ---- 動物 ---- */
const ANIMALS = {
  chicken: { id: 'chicken', name: 'にわとり', cost: 120, cap: 8, lv: 2, prod: 'egg',  every: 1, desc: '毎日たまごを産みます。' },
  sheep:   { id: 'sheep',   name: 'ひつじ',   cost: 380, cap: 4, lv: 3, prod: 'wool', every: 3, desc: '3日に1度、ふわふわの毛が取れます。' },
  cow:     { id: 'cow',     name: 'うし',     cost: 520, cap: 4, lv: 4, prod: 'milk', every: 1, desc: '毎日しぼりたてのミルク。' }
};
const ANIMAL_ORDER = ['chicken', 'sheep', 'cow'];
const ANIMAL_UPKEEP = 2;          // 1匹あたり/日 (えさ代)
const ANIMAL_NAMES = ['ももた', 'こむぎ', 'ぴよ', 'ふくちゃん', 'はなこ', 'ゆき', 'まる', 'だいふく', 'きなこ', 'もなか',
  'ぷりん', 'わたあめ', 'ごま', 'あずき', 'ちび', 'めい', 'そら', 'ほし', 'むぎ', 'こはる', 'つくし', 'ひなた', 'みるく', 'あんず'];

/* ---- 畜産物 ---- */
const PRODUCTS = {
  egg:  { id: 'egg',  name: 'たまご',       price: 28, kind: 'product' },
  milk: { id: 'milk', name: 'ぎゅうにゅう', price: 64, kind: 'product' },
  wool: { id: 'wool', name: 'ひつじの毛',   price: 96, kind: 'product' }
};
/* ---- 魚 (池で釣る) ---- w: 季節ごとの釣れやすさ / diff: 難しさ 0..1 / size: cm ---- */
const FISH = {
  moroko:   { id: 'moroko',   name: 'もろこ',     price: 18,  kind: 'fish', w: { spring: 20, summer: 22, autumn: 22, winter: 8 },  diff: 0.10, size: [6, 12],  desc: '群れで泳ぐ小さな魚。' },
  funa:     { id: 'funa',     name: 'ふな',       price: 24,  kind: 'fish', w: { spring: 30, summer: 28, autumn: 30, winter: 22 }, diff: 0.15, size: [12, 30], desc: '池ののんびり屋さん。' },
  wakasagi: { id: 'wakasagi', name: 'わかさぎ',   price: 42,  kind: 'fish', w: { spring: 8, summer: 0, autumn: 4, winter: 34 },    diff: 0.22, size: [8, 14],  desc: '冬の氷の下でよく釣れる。' },
  koi:      { id: 'koi',      name: 'こい',       price: 62,  kind: 'fish', w: { spring: 12, summer: 14, autumn: 14, winter: 3 },  diff: 0.36, size: [35, 70], desc: '堂々とした大きな魚。' },
  ayu:      { id: 'ayu',      name: 'あゆ',       price: 54,  kind: 'fish', w: { spring: 3, summer: 14, autumn: 10, winter: 0 },   diff: 0.40, size: [15, 25], desc: 'すがすがしい香りの川魚。' },
  nijimasu: { id: 'nijimasu', name: 'にじます',   price: 80,  kind: 'fish', w: { spring: 9, summer: 4, autumn: 9, winter: 7 },     diff: 0.50, size: [25, 50], desc: '虹色の帯が光る。' },
  namazu:   { id: 'namazu',   name: 'なまず',     price: 96,  kind: 'fish', w: { spring: 4, summer: 6, autumn: 5, winter: 0 },     diff: 0.60, size: [40, 80], desc: '雨の日や夜に現れる。', rain: 2.5, night: 2.5 },
  unagi:    { id: 'unagi',    name: 'うなぎ',     price: 135, kind: 'fish', w: { spring: 1, summer: 6, autumn: 3, winter: 0 },     diff: 0.70, size: [40, 90], desc: 'ぬるりと逃げる夜の魚。', night: 4 },
  nishiki:  { id: 'nishiki',  name: 'にしきごい', price: 420, kind: 'fish', w: { spring: 1, summer: 1, autumn: 1, winter: 0.6 },   diff: 0.85, size: [60, 90], desc: '池の主と言われる幻の魚。', rain: 2 }
};
const FISH_ORDER = ['moroko', 'funa', 'wakasagi', 'koi', 'ayu', 'nijimasu', 'namazu', 'unagi', 'nishiki'];

/* ---- 採集物 (野山で拾う) ---- */
const FORAGE = {
  tsukushi:     { id: 'tsukushi',     name: 'つくし',       price: 16,  kind: 'forage', w: { spring: 20 }, desc: '春の土手にひょっこり。' },
  warabi:       { id: 'warabi',       name: 'わらび',       price: 26,  kind: 'forage', w: { spring: 12 }, desc: 'くるんと丸まった山菜。' },
  nobaraichigo: { id: 'nobaraichigo', name: 'のいちご',     price: 22,  kind: 'forage', w: { summer: 16 }, desc: '甘酸っぱい野の実。' },
  ajisai:       { id: 'ajisai',       name: 'あじさい',     price: 34,  kind: 'forage', w: { summer: 10 }, desc: '梅雨を彩る青い花。' },
  kuri:         { id: 'kuri',         name: 'くり',         price: 36,  kind: 'forage', w: { autumn: 14 }, desc: 'いがの中にほくほく。' },
  kinoko:       { id: 'kinoko',       name: 'きのこ',       price: 42,  kind: 'forage', w: { autumn: 14 }, desc: '木の根もとに生える。' },
  matsutake:    { id: 'matsutake',    name: 'まつたけ',     price: 180, kind: 'forage', w: { autumn: 1.2 }, desc: '香り高い秋の王様。' },
  yuzu:         { id: 'yuzu',         name: 'ゆず',         price: 50,  kind: 'forage', w: { winter: 12 }, desc: 'お風呂にも料理にも。' },
  nanten:       { id: 'nanten',       name: 'なんてんの実', price: 38,  kind: 'forage', w: { winter: 12 }, desc: '雪に映える赤い実。' }
};
const FORAGE_ORDER = ['tsukushi', 'warabi', 'nobaraichigo', 'ajisai', 'kuri', 'kinoko', 'matsutake', 'yuzu', 'nanten'];
const DEX_ORDER = [...FISH_ORDER, ...FORAGE_ORDER];
const DEX_REWARDS = [{ n: 4, coins: 120 }, { n: 8, coins: 260 }, { n: 12, coins: 520 }, { n: 18, coins: 1500 }];

/* ---- 加工品 (工房で作る・高く売れる) ---- */
const PROCESSED = {
  jam:       { id: 'jam',       name: 'いちごジャム', price: 150, kind: 'processed', icon: 'strawberry', desc: 'いちご3つから2つ作れます。' },
  tsukemono: { id: 'tsukemono', name: 'たくあん',     price: 110, kind: 'processed', icon: 'daikon',     desc: 'だいこん2つから2つ作れます。' },
  tsukudani: { id: 'tsukudani', name: 'きのこの佃煮', price: 210, kind: 'processed', icon: 'kinoko',     desc: 'きのこ3つから2つ作れます。' }
};
/* 工房のレシピ。in: 材料と個数 / days: 仕込みの日数(1日=120秒) / out: できる数 */
const RECIPES = {
  jam:       { id: 'jam',       name: 'いちごジャム', in: { strawberry: 3 }, days: 0.5,  out: 2, lv: 2 },
  tsukemono: { id: 'tsukemono', name: 'たくあん',     in: { daikon: 2 },     days: 0.4,  out: 2, lv: 3 },
  tsukudani: { id: 'tsukudani', name: 'きのこの佃煮', in: { kinoko: 3 },     days: 0.6,  out: 2, lv: 4 }
};
const RECIPE_ORDER = ['jam', 'tsukemono', 'tsukudani'];
const KILN_SLOTS = 3;

/* ---- 今日のしごと (毎日3つ) ---- */
const MISSION_TEMPLATES = [
  { key: 'harvest', n: [6, 12], text: n => '作物を' + n + '個収穫する', reward: 14 },
  { key: 'sold',    n: [5, 12], text: n => '市場で' + n + '個売る',     reward: 12 },
  { key: 'fished',  n: [2, 4],  text: n => '魚を' + n + '匹釣る',       reward: 30 },
  { key: 'foraged', n: [2, 4],  text: n => '野山で' + n + '回採集する', reward: 22 },
  { key: 'pets',    n: [2, 3],  text: n => '動物を' + n + '回なでる',   reward: 10 },
  { key: 'crafted', n: [1, 2],  text: n => '工房で' + n + '回仕込む',   reward: 28 }
];
const MISSION_BONUS = 120;   // 3つ全部達成したときのボーナス

const ITEMS = Object.assign({}, CROPS, PRODUCTS, FISH, FORAGE, PROCESSED);
const ITEM_ORDER = [...CROP_ORDER, 'egg', 'milk', 'wool', ...FISH_ORDER, ...FORAGE_ORDER, ...Object.keys(PROCESSED)];

/* ---- 設置物 ---- */
const DECOR = {
  scarecrow: { id: 'scarecrow', name: 'かかし',          cost: 150, lv: 2, serenity: 3,  desc: '周囲2マスの作物が15%早く育つ。' },
  bench:     { id: 'bench',     name: 'ベンチ',          cost: 80,  lv: 2, serenity: 4,  desc: 'ひと休みできる木のベンチ。' },
  flowerbed: { id: 'flowerbed', name: '花壇',            cost: 60,  lv: 2, serenity: 5,  desc: '色とりどりの花が揺れる。' },
  sprinkler: { id: 'sprinkler', name: 'スプリンクラー',  cost: 180, lv: 3, serenity: 0,  desc: '毎朝、周囲3×3マスに水をまく。' },
  lantern:   { id: 'lantern',   name: '石灯籠',          cost: 140, lv: 3, serenity: 5,  desc: '夜にやわらかく灯る。' },
  fountain:  { id: 'fountain',  name: '噴水',            cost: 900, lv: 6, serenity: 14, desc: 'さらさらと水音が響く。' }
};
const DECOR_ORDER = ['scarecrow', 'bench', 'flowerbed', 'sprinkler', 'lantern', 'fountain'];

/* ---- アップグレード ---- */
const UPGRADES = {
  land: [
    { cost: 600,  lv: 2, size: 8,  name: '畑をひろげる (8×8)' },
    { cost: 1800, lv: 4, size: 10, name: '畑をひろげる (10×10)' },
    { cost: 4500, lv: 6, size: 12, name: '畑をひろげる (12×12)' }
  ],
  range: [
    { cost: 500,  lv: 3, name: 'ひろびろ農具 I (十字5マス)' },
    { cost: 2200, lv: 6, name: 'ひろびろ農具 II (3×3マス)' }
  ],
  storage: [
    { cost: 250,  lv: 1, cap: 120, name: '倉庫をひろげる (120個)' },
    { cost: 700,  lv: 3, cap: 180, name: '倉庫をひろげる (180個)' },
    { cost: 1500, lv: 5, cap: 260, name: '倉庫をひろげる (260個)' },
    { cost: 3200, lv: 7, cap: 400, name: '倉庫をひろげる (400個)' }
  ],
  helper: [
    { cost: 350,  lv: 4 }, { cost: 900, lv: 6 }, { cost: 2000, lv: 8 }
  ]
};
const BASE_STORAGE = 60;
const HELPER_WAGE = 45;
const HELPER_NAMES = ['ほのか', 'そうた', 'りん', 'はると'];

/* ---- レベル ---- */
const LEVEL_XP = [0, 40, 110, 220, 380, 600, 900, 1300, 1800, 2500];   // 到達に必要なXP (Lv1..Lv10)
const MAX_LEVEL = LEVEL_XP.length;

/* ---- 村人の注文 ---- */
const VILLAGERS = [
  { name: 'パン屋のミナ',     line: 'お店で使いたいの。いいのを選んでね。' },
  { name: '八百屋のケンさん', line: '今日はお客さんが多くてね、助かるよ。' },
  { name: 'ハナおばあちゃん', line: '孫が遊びにくるの。ごちそうを作らなくちゃ。' },
  { name: '旅の画家ソラ',     line: '絵のモデルにしたいんだ。いい色だね。' },
  { name: '食堂のダイスケ',   line: '今夜の定食にぴったりだ。' },
  { name: '学校の先生ユイ',   line: '子どもたちと料理をするの。楽しみ。' },
  { name: '宿屋のトミ',       line: 'お客さんに、とれたてを出したくて。' }
];

/* ---- 実績 ---- */
const ACHIEVEMENTS = [
  { id: 'harvest1',  name: 'はじめての収穫',     desc: '作物を1つ収穫する',          test: S => S.stats.harvest >= 1 },
  { id: 'harvest100', name: 'ベテラン農家',      desc: '作物を100個収穫する',        test: S => S.stats.harvest >= 100 },
  { id: 'harvest500', name: '大地の恵み',        desc: '作物を500個収穫する',        test: S => S.stats.harvest >= 500 },
  { id: 'sale1',     name: 'はじめてのお客さん', desc: '市場で何かを売る',           test: S => S.stats.sold >= 1 },
  { id: 'earn1k',    name: 'こつこつ貯金',       desc: '累計1,000コインを稼ぐ',      test: S => S.stats.earned >= 1000 },
  { id: 'earn10k',   name: '農園の評判',         desc: '累計10,000コインを稼ぐ',     test: S => S.stats.earned >= 10000 },
  { id: 'earn50k',   name: '豊かな暮らし',       desc: '累計50,000コインを稼ぐ',     test: S => S.stats.earned >= 50000 },
  { id: 'animal1',   name: 'なかま',             desc: '動物を迎える',               test: S => S.animals.length >= 1 },
  { id: 'animal10',  name: 'にぎやかな牧場',     desc: '動物が10匹になる',           test: S => S.animals.length >= 10 },
  { id: 'pet50',     name: 'なでなでマスター',   desc: '動物を50回なでる',           test: S => S.stats.pets >= 50 },
  { id: 'order5',    name: '頼れる農家さん',     desc: '注文を5件届ける',            test: S => S.stats.orders >= 5 },
  { id: 'order20',   name: '村のみんなの台所',   desc: '注文を20件届ける',           test: S => S.stats.orders >= 20 },
  { id: 'land',      name: '見渡すかぎりの畑',   desc: '畑を最大までひろげる',       test: S => S.up.land >= 3 },
  { id: 'helper1',   name: '心強い味方',         desc: 'お手伝いさんを雇う',         test: S => S.helpers.length >= 1 },
  { id: 'allcrops',  name: '作物図鑑コンプリート', desc: 'すべての作物を収穫する',   test: S => CROP_ORDER.every(c => S.stats.crops[c] > 0) },
  { id: 'year1',     name: '一年のめぐり',       desc: '春夏秋冬をひとめぐりする',   test: S => S.day >= YEAR_DAYS },
  { id: 'decor10',   name: '素敵なお庭',         desc: '飾りを10個おく',             test: S => S.items.filter(it => DECOR[it.type].serenity > 0).length >= 10 },
  { id: 'serene50',  name: 'やすらぎの農園',     desc: 'やすらぎ度が50になる',       test: (S, G) => G.serenity() >= 50 },
  { id: 'level5',    name: '一人前',             desc: 'Lv.5になる',                 test: (S, G) => G.level() >= 5 },
  { id: 'level10',   name: '農園の主',           desc: 'Lv.10になる',                test: (S, G) => G.level() >= 10 },
  { id: 'festival',  name: 'まつりの夜',         desc: 'まつりの日をむかえる',       test: S => S.stats.festivals >= 1 },
  { id: 'photo',     name: 'フォトグラファー',   desc: 'フォトモードを使う',         test: S => !!S.flags.photo },
  { id: 'fish1',     name: 'はじめての釣果',     desc: '池で魚を釣る',                test: S => (S.stats.fished || 0) >= 1 },
  { id: 'fish25',    name: '釣りの達人',         desc: '魚を25匹釣る',                test: S => (S.stats.fished || 0) >= 25 },
  { id: 'fishAll',   name: '池のぬし',           desc: '魚の図鑑をすべて埋める',      test: S => FISH_ORDER.every(id => S.dex && S.dex[id]) },
  { id: 'forage1',   name: 'はじめての採集',     desc: '野山で何かを拾う',            test: S => (S.stats.foraged || 0) >= 1 },
  { id: 'forage40',  name: '山のめぐみ',         desc: '採集を40回する',              test: S => (S.stats.foraged || 0) >= 40 },
  { id: 'kiln1',      name: 'はじめての仕込み',   desc: '工房で加工品を仕込む',        test: S => (S.stats.crafted || 0) >= 1 },
  { id: 'kiln20',    name: '町一番の漬物屋',     desc: '工房で20回仕込む',            test: S => (S.stats.crafted || 0) >= 20 },
  { id: 'mission10', name: 'しごとの達人',       desc: '今日のしごとを30個達成する',  test: S => (S.stats.missions || 0) >= 30 },
  { id: 'mission1',  name: 'まじめな農家',       desc: '今日のしごとを初めて全部達成', test: S => !!S.flags.allMissions },
  { id: 'dex12',     name: '図鑑づくり',         desc: '図鑑を12種類埋める',          test: S => Object.keys(S.dex || {}).length >= 12 },
];

/* ---- 天気の出やすさ ---- */
const WEATHER_TABLE = {
  spring: [['sunny', 0.50], ['cloudy', 0.20], ['rain', 0.25], ['fog', 0.05]],
  summer: [['sunny', 0.60], ['cloudy', 0.15], ['rain', 0.20], ['fog', 0.05]],
  autumn: [['sunny', 0.45], ['cloudy', 0.25], ['rain', 0.22], ['fog', 0.08]],
  winter: [['sunny', 0.45], ['cloudy', 0.25], ['snow', 0.25], ['fog', 0.05]]
};
const WEATHER_JP = { sunny: 'はれ', cloudy: 'くもり', rain: 'あめ', snow: 'ゆき', fog: 'きり' };

/* ---- 表示用ユーティリティ ---- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ja-JP');
