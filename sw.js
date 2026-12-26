/* やすらぎ農園 — オフライン対応 (Service Worker)
   更新したときは VERSION を書き換えてください(古いキャッシュは自動で消えます)。 */
const VERSION = 'v1.1.0';
const CACHE = 'yasuragi-' + VERSION;

const APP_FILES = [
  './', 'index.html', 'manifest.json', 'icon.svg', 'css/style.css',
  'js/data.js', 'js/game.js', 'js/util.js', 'js/models.js', 'js/models2.js', 'js/world.js',
  'js/fx.js', 'js/field.js', 'js/actors.js', 'js/activities.js', 'js/audio.js',
  'js/ui.js', 'js/input.js', 'js/main.js'
];
// 3D描画ライブラリ(外部)。初回のインストール時に取り込みます。
const CDN_FILES = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(APP_FILES);
    // 外部ファイルは失敗しても止めない(次回の通信で取り込みます)
    await Promise.all(CDN_FILES.map(u => fetch(u, { mode: 'no-cors' }).then(r => cache.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('yasuragi-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// 保存してあるものをすぐ使い、裏で最新を取りにいく(次に開いたとき新しくなる)
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ours = url.origin === self.location.origin;
  if (!ours && !CDN_HOSTS.includes(url.hostname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || new Response('オフラインのため読み込めません', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
