'use strict';
/* ============================================================
   共通ユーティリティ (数学・ノイズ・ジオメトリ結合・風シェーダ)
   three.js r128 を前提にしています
   ============================================================ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/* シード付き乱数 */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 2Dバリューノイズ + fbm */
const noise2 = (function () {
  const r = rng(20240607), P = new Uint8Array(512), base = [];
  for (let i = 0; i < 256; i++) base.push(i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = base[i]; base[i] = base[j]; base[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = base[i & 255];
  const val = (x, y) => P[P[x & 255] + (y & 255)] / 255;
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
    const a = val(xi, yi), b = val(xi + 1, yi), c = val(xi, yi + 1), d = val(xi + 1, yi + 1);
    return (lerp(lerp(a, b, u), lerp(c, d, u), v)) * 2 - 1;
  };
})();
function fbm(x, y, oct) {
  oct = oct || 4;
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f + i * 17.3, y * f - i * 9.1); f *= 2; a *= 0.5; }
  return s;
}

/* 色: sRGB の16進 → リニア (r128 は自動変換しないため) */
function L(hex) { const c = new THREE.Color(hex); c.convertSRGBToLinear(); return c; }
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function mixHex(a, b, t) { _c1.set(a); _c2.set(b); _c1.lerp(_c2, t); return _c1.getHex(); }

/* ---- 基本ジオメトリ(単位サイズ)をキャッシュ ---- */
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 14, 10),
  sphLow: new THREE.SphereGeometry(1, 8, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12, 1),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 7, 1),
  cone: new THREE.ConeGeometry(1, 1, 12, 1),
  coneLow: new THREE.ConeGeometry(1, 1, 7, 1),
  ico: new THREE.IcosahedronGeometry(1, 1)
};
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function mat4(x, y, z, sx, sy, sz, rx, ry, rz) {
  _e.set(rx || 0, ry || 0, rz || 0, 'XYZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

/** 頂点カラー付きジオメトリを結合するビルダー */
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, m, color) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    const pa = g.attributes.position.array, na = g.attributes.normal.array;
    const col = color.isColor ? color : L(color);
    for (let i = 0; i < pa.length; i++) { this.p.push(pa[i]); this.n.push(na[i]); }
    for (let i = 0; i < pa.length / 3; i++) this.c.push(col.r, col.g, col.b);
    g.dispose();
    return this;
  }
  /* 底面が y0 のボックス */
  box(col, x, y0, z, w, h, d, ry, rx, rz) { return this.add(G.box, mat4(x, y0 + h / 2, z, w, h, d, rx, ry, rz), col); }
  /* 中心指定の楕円体 */
  sph(col, x, y, z, rx, ry, rz, rotY, low) { return this.add(low ? G.sphLow : G.sph, mat4(x, y, z, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, 0, rotY || 0, 0), col); }
  ico(col, x, y, z, rx, ry, rz, rotY) { return this.add(G.ico, mat4(x, y, z, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz, 0, rotY || 0, 0), col); }
  /* 底面が y0 の円柱 */
  cyl(col, x, y0, z, r, h, rx, ry, rz) { return this.add(G.cyl, mat4(x, y0 + h / 2, z, r, h, r, rx, ry, rz), col); }
  cylLow(col, x, y0, z, r, h) { return this.add(G.cylLow, mat4(x, y0 + h / 2, z, r, h, r, 0, 0, 0), col); }
  /* 上下で半径が違う円柱 */
  cylT(col, x, y0, z, rTop, rBot, h, seg) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg || 10, 1);
    this.add(g, mat4(x, y0 + h / 2, z, 1, 1, 1, 0, 0, 0), col); g.dispose(); return this;
  }
  /* 底面が y0 の円錐 */
  cone(col, x, y0, z, r, h, low) { return this.add(low ? G.coneLow : G.cone, mat4(x, y0 + h / 2, z, r, h, r, 0, 0, 0), col); }
  /* 葉っぱ: 付け根(x,y,z)から yaw 方向へ tilt の角度で len 伸びる平たい楕円体 */
  leaf(col, x, y, z, len, wid, tilt, yaw, thick) {
    const e = new THREE.Euler(-tilt, yaw, 0, 'YXZ'), q = new THREE.Quaternion().setFromEuler(e);
    const d = new THREE.Vector3(0, 0, 1).applyQuaternion(q).multiplyScalar(len * 0.5);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x + d.x, y + d.y, z + d.z), q, new THREE.Vector3(wid, thick || wid * 0.18, len * 0.5));
    return this.add(G.sphLow, m, col);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** y 座標に応じて頂点カラーをグラデーションにする(雲の下側を暗くするなど) */
function shadeByY(geo, lo, hi, y0, y1) {
  const pos = geo.attributes.position, col = geo.attributes.color;
  const a = L(lo), b = L(hi);
  for (let i = 0; i < pos.count; i++) {
    const t = clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1);
    col.setXYZ(i, lerp(a.r, b.r, t), lerp(a.g, b.g, t), lerp(a.b, b.b, t));
  }
  col.needsUpdate = true;
}

/* ---- 風で揺れるマテリアル ---- */
const WIND = { uTime: { value: 0 }, uWind: { value: 1 } };
function windify(material, strength, key) {
  const s1 = strength.toFixed(4), s2 = (strength * 0.6).toFixed(4);
  material.onBeforeCompile = function (sh) {
    sh.uniforms.uTime = WIND.uTime; sh.uniforms.uWind = WIND.uWind;
    sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
      '#include <begin_vertex>',
      '#ifdef USE_INSTANCING',
      '  vec4 wp_ = modelMatrix * instanceMatrix * vec4(position, 1.0);',
      '#else',
      '  vec4 wp_ = modelMatrix * vec4(position, 1.0);',
      '#endif',
      'float hh_ = max(position.y, 0.0);',
      'float ph_ = wp_.x * 0.31 + wp_.z * 0.23;',
      'transformed.x += (sin(uTime * 1.6 + ph_) + 0.5 * sin(uTime * 3.1 + ph_ * 1.7)) * hh_ * ' + s1 + ' * uWind;',
      'transformed.z += cos(uTime * 1.3 + ph_ * 1.2) * hh_ * ' + s2 + ' * uWind;'
    ].join('\n'));
  };
  material.customProgramCacheKey = () => 'wind' + s1 + (key || '');
  return material;
}

/* ---- キャンバステクスチャ ---- */
function canvasTex(w, h, draw, srgb) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  return t;
}
function softDotTexture() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, false);
}
/* 継ぎ目のない芝のディテールテクスチャ */
function grassDetailTexture() {
  const t = canvasTex(256, 256, (g, w, h) => {
    const r = rng(99);
    g.fillStyle = '#dedede'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const x = r() * w, y = r() * h, rad = 2 + r() * 7, v = 165 + Math.floor(r() * 90);
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.06 + r() * 0.12) + ')';
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.arc(x + ox, y + oy, rad, 0, TAU); g.fill(); }
    }
  }, true);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
