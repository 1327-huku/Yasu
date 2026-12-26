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
    add(g, new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }), 2.2, 1.0, 2.47);
  }
  /* ---- 建物: 木目・石積み・漆喰・瓦を描いた本格的な造り ---- */
  const texCache = {};
  function tex(kind, color, rx, ry) {
    const key = kind + color + rx + ',' + ry;
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const shade = (px, py, w, h, a) => { x.fillStyle = a > 0 ? 'rgba(255,245,220,' + a + ')' : 'rgba(30,18,8,' + -a + ')'; x.fillRect(px, py, w, h); };
    x.fillStyle = color; x.fillRect(0, 0, 256, 256);
    if (kind === 'plank') for (let i = 0; i < 8; i++) { shade(i * 32, 0, 32, 256, (Math.random() - 0.5) * 0.24); shade(i * 32, 0, 3, 256, -0.45); for (let k = 0; k < 14; k++) shade(i * 32 + 4 + Math.random() * 24, Math.random() * 256, 1.5, 20 + Math.random() * 60, -0.14); }
    if (kind === 'stone' || kind === 'tile' || kind === 'brick') {
      const h = kind === 'stone' ? 51.2 : kind === 'brick' ? 21.34 : 64, w = kind === 'stone' ? 64 : kind === 'brick' ? 51.2 : 36.6;
      for (let r = 0; r * h < 256; r++) for (let k = -1; k * w < 256; k++) {
        const px = k * w + (r % 2) * w / 2, py = r * h;
        shade(px + 2, py + 2, w - 4, h - 4, (Math.random() - 0.5) * 0.36);
        shade(px, py, w, 4, -0.4); shade(px, py, 3, h, -0.35); shade(px + 3, py + 5, w - 6, 4, 0.14);
        if (kind === 'tile') shade(px, py + h - 14, w, 14, -0.18);
      }
    }
    for (let i = 0; i < 1800; i++) shade(Math.random() * 256, Math.random() * 256, 2, 2, (Math.random() - 0.5) * 0.22);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return (texCache[key] = t);
  }
  const tm = (kind, color, rx, ry) => mat('#ffffff', { map: tex(kind, color, rx, ry), flatShading: false, roughness: 0.85 });
  let glass = null;
  function opening(g, x, y, z, ry, w, h, door) {
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o);
    const frame = '#f3ead6';
    if (door) {
      box(o, frame, 0, h / 2, 0, w + 0.18, h + 0.1, 0.08);
      box(o, tm('plank', '#7a4a2a', 1, 1), 0, h / 2, 0.06, w, h, 0.08);
      for (const k of [0.25, 0.75]) box(o, '#2f2a26', 0, h * k, 0.11, w * 0.9, 0.06, 0.02);
      ball(o, '#e0b64a', w * 0.3, h * 0.48, 0.14, 0.05);
      box(o, '#a9a397', 0, 0.02, 0.3, w + 0.4, 0.12, 0.5);
      return;
    }
    if (!glass) { glass = new THREE.MeshStandardMaterial({ color: '#8fb8cc', emissive: '#ffb347', roughness: 0.15, metalness: 0.4 }); lamps.push({ material: glass }); }
    box(o, frame, 0, 0, 0, w + 0.14, h + 0.14, 0.08);
    box(o, glass, 0, 0, 0.05, w, h, 0.02);
    box(o, frame, 0, 0, 0.07, 0.05, h, 0.02); box(o, frame, 0, 0, 0.07, w, 0.05, 0.02);
    for (const s of [-1, 1]) box(o, tm('plank', '#4f7a62', 1, 1), s * (w * 0.75 + 0.08), 0, 0.02, w * 0.42, h + 0.08, 0.07);
    box(o, '#7a5133', 0, -h / 2 - 0.16, 0.16, w + 0.2, 0.18, 0.24);
    for (let i = 0; i < 7; i++) { const fx = (i / 6 - 0.5) * w; ball(o, '#4e8a3a', fx, -h / 2 - 0.04, 0.18, 0.09); ball(o, ['#ff6f91', '#ffd166', '#fff3f6'][i % 3], fx, -h / 2 + 0.04, 0.23, 0.055); }
  }
  /* L=棟方向の長さ, D=奥行き, H=壁の高さ。front=true で妻側が正面 */
  function house(L, D, H, wallKind, wallColor, roofColor, front) {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const rise = D * 0.36, half = D / 2 + 0.35, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    box(b, tm('stone', '#9d978b', L / 2, 1), 0, -0.35, 0, L + 0.3, 1.3, D + 0.3);
    box(b, tm(wallKind, wallColor, Math.max(1, L / 3), 1), 0, 0.3 + H / 2, 0, L, H, D);
    const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rise * (D / 2) / half + 0.08);
    for (const s of [-1, 1]) { const m = add(b, new THREE.ShapeGeometry(tri), mat(wallColor, { side: THREE.DoubleSide }), s * L / 2, 0.3 + H, 0); m.rotation.y = s * Math.PI / 2; }
    const beam = '#5d4029';
    for (const x of [-L / 2, L / 2]) for (const z of [-D / 2, D / 2]) box(b, beam, x, 0.3 + H / 2, z, 0.18, H, 0.18);
    for (const y of [0.38, 0.3 + H]) { for (const z of [-D / 2, D / 2]) box(b, beam, 0, y, z, L + 0.1, 0.14, 0.14); for (const x of [-L / 2, L / 2]) box(b, beam, x, y, 0, 0.14, 0.14, D); }
    const roof = tm('tile', roofColor, Math.ceil(L / 1.4), 1), rows = 6;
    for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
      const k = (i + 0.5) / rows;
      const t = box(b, roof, 0, 0.3 + H + rise * (1 - k) + 0.12, s * half * k, L + 0.6, 0.09, slope / rows + 0.1);
      t.rotation.x = s * (ang - 0.07);
    }
    const ridge = cyl(b, beam, 0, 0.3 + H + rise + 0.18, 0, 0.11, L + 0.7); ridge.rotation.z = Math.PI / 2;
    for (const x of [-L / 2 - 0.3, L / 2 + 0.3]) for (const s of [-1, 1]) box(b, '#f3ead6', x, 0.3 + H + rise / 2 + 0.08, s * half / 2, 0.1, 0.16, slope).rotation.x = s * ang;
    const wy = 0.3 + H * 0.56, ww = Math.min(0.75, H * 0.25);
    const dh = Math.min(2, H * 0.82);
    if (front) {
      b.rotation.y = -Math.PI / 2;
      opening(b, L / 2 + 0.05, 0.3, 0, Math.PI / 2, Math.min(2.2, D * 0.32), dh, true);
      for (const z of [-D * 0.33, D * 0.33]) opening(b, L / 2 + 0.05, wy, z, Math.PI / 2, ww, ww);
      for (const s of [-1, 1]) for (const x of [-L / 4, L / 4]) opening(b, x, wy, s * (D / 2 + 0.05), s > 0 ? 0 : Math.PI, ww, ww);
    } else {
      opening(b, 0, 0.3, D / 2 + 0.05, 0, Math.min(1.1, L * 0.22), dh, true);
      for (const x of [-L * 0.32, L * 0.32]) { opening(b, x, wy, D / 2 + 0.05, 0, ww, ww); opening(b, x, wy, -D / 2 - 0.05, Math.PI, ww, ww); }
      for (const s of [-1, 1]) opening(b, s * (L / 2 + 0.05), wy, 0, s * Math.PI / 2, ww, ww);
    }
    return g;
  }
  /* ---- 加工場: 実在の工房を手本にした造り ---- */
  const C = (g, c, x, y, z, rt, h, rb, o) => add(g, new THREE.CylinderGeometry(rt, rb === undefined ? rt : rb, h, 24), mat(c, Object.assign({ flatShading: false }, o)), x, y, z);
  const metal = { metalness: 0.65, roughness: 0.3 };
  const wood = (g, x, y, z, w, h, d, c) => box(g, tm('plank', c || '#8a623f', 1, 1), x, y, z, w, h, d);
  function barrel(g, x, y, z, r) {
    C(g, '#8b5e38', x, y + r * 0.55, z, r, r * 1.1, r * 0.86); C(g, '#8b5e38', x, y + r * 1.65, z, r * 0.86, r * 1.1, r);
    for (const [k, q] of [[0.15, 0.9], [0.7, 0.99], [1.5, 0.99], [2.05, 0.9]]) ring(g, mat('#3b3835', metal), x, y + r * k, z, r * q, r * 0.045, 1);
  }
  function sack(g, x, z) { const m = ball(g, '#cdb992', x, 0.52, z, 0.3, { flatShading: false }); m.scale.y = 1.35; C(g, '#bda67c', x, 0.97, z, 0.12, 0.16, 0.07); ring(g, '#6e553a', x, 0.9, z, 0.09, 0.025, 1); }
  function chimney(g, x, z, top) { box(g, tm('brick', '#9a5643', 1, 2), x, top - 1, z, 0.5, 2, 0.5); box(g, '#5d5a55', x, top + 0.05, z, 0.64, 0.12, 0.64); }
  function can(g, x, z) { C(g, '#c8ccd0', x, 0.58, z, 0.22, 0.6, 0.23, metal); C(g, '#c8ccd0', x, 0.96, z, 0.12, 0.18, 0.22, metal); C(g, '#aeb3b8', x, 1.09, z, 0.15, 0.08, undefined, metal); }
  const SPEC = [ // 幅, 奥行き, 高さ, 壁, 壁色, 屋根色
    [3.4, 3, 3.6, 'stone', '#a8a093', '#6b4a3a'], [4.2, 3, 2.7, 'plaster', '#e8e4da', '#3d4248'], [4.2, 2.8, 2.6, 'brick', '#9d5a45', '#4b5258'],
    [4, 2.8, 2.5, 'plaster', '#e6d7b8', '#8e4a38'], [4.2, 3, 2.6, 'stone', '#b4ab98', '#5c4636'], [4.2, 2.8, 2.5, 'plank', '#8c6a4c', '#54483f']
  ];
  const DESIGN = [
    g => { /* 製粉所: 水車と水路と石臼 */
      wheel(g, '#6e4c30', 2.15, 1.55, -0.4, 1.35, 0.7); wheel(g, '#6e4c30', 2.15, 1.55, -0.05, 1.35, 0.7);
      const w = new THREE.Group(); w.position.set(2.15, 1.55, -0.22); g.add(w);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; wood(w, Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0, 0.3, 0.07, 0.5).rotation.z = a; }
      spin.push({ o: w, axis: 'z', speed: 0.7 });
      box(g, '#5f8f9c', 2.15, 0.22, -0.2, 2.9, 0.06, 0.9); wood(g, 2.2, 3.05, -0.22, 2.4, 0.12, 0.45);
      C(g, '#8f8b83', -1.8, 0.45, 1.3, 0.55, 0.3); C(g, '#a5a198', -1.8, 0.72, 1.3, 0.5, 0.24); C(g, '#4a3626', -1.8, 0.95, 1.3, 0.07, 0.35);
      sack(g, -0.95, 1.15); sack(g, -1.15, 1.7); sack(g, 1.1, 1.3);
    },
    g => { /* 漬物蔵: なまこ壁・樽と重石・干し大根 */
      box(g, '#35383c', 0, 0.72, -0.8, 4.26, 0.86, 3.06);
      for (let i = -9; i <= 9; i++) for (const y of [0.55, 0.9]) { const l = box(g, '#d9d7d0', i * 0.22, y, 0.74, 0.04, 0.36, 0.03); l.rotation.z = (i % 2 ? 1 : -1) * 0.78; }
      for (const [x, z] of [[-1.6, 1.45], [-0.75, 1.75], [1.65, 1.5]]) { barrel(g, x, 0.2, z, 0.38); const s = ball(g, '#85827b', x, 1.12, z, 0.24); s.scale.y = 0.6; }
      for (const x of [0.25, 1.15]) wood(g, x, 1.0, 2.1, 0.07, 1.6, 0.07);
      wood(g, 0.7, 1.75, 2.1, 1.1, 0.07, 0.07);
      for (let i = 0; i < 6; i++) { const d = add(g, new THREE.ConeGeometry(0.07, 0.6, 10), mat('#efeadc'), 0.3 + i * 0.16, 1.37, 2.1); d.rotation.x = Math.PI; C(g, '#5f7f3a', 0.3 + i * 0.16, 1.7, 2.1, 0.02, 0.1); }
    },
    g => { /* マヨネーズ工場: ステンレスの釜と配管・卵の箱 */
      chimney(g, -1.5, -1.3, 4.4);
      C(g, '#cfd4d8', 2.55, 1.35, -0.5, 0.58, 1.9, undefined, metal); C(g, '#cfd4d8', 2.55, 2.45, -0.5, 0.12, 0.3, 0.58, metal);
      for (const y of [0.7, 1.35, 2.0]) ring(g, mat('#8d949b', metal), 2.55, y, -0.5, 0.59, 0.03, 1);
      for (const [x, y] of [[2.55, 2.85], [2.1, 3.05]]) C(g, '#9aa1a8', x, y, -0.5, 0.07, x > 2.3 ? 0.5 : 0.9, undefined, metal).rotation.z = x > 2.3 ? 0 : Math.PI / 2;
      for (const [x, y, z] of [[-1.6, 0.4, 1.4], [-0.95, 0.4, 1.5], [-1.3, 0.72, 1.45]]) { wood(g, x, y, z, 0.6, 0.28, 0.5, '#b08a5c'); for (let i = 0; i < 6; i++) ball(g, '#f3e4cc', x - 0.18 + (i % 3) * 0.18, y + 0.17, z - 0.1 + Math.floor(i / 3) * 0.2, 0.075, { flatShading: false }).scale.y = 1.25; }
      wood(g, 1.3, 0.75, 1.4, 1.3, 0.1, 0.6); for (let i = 0; i < 5; i++) { C(g, '#f0dc8c', 0.82 + i * 0.24, 0.98, 1.4, 0.09, 0.34); C(g, '#b8332c', 0.82 + i * 0.24, 1.19, 1.4, 0.06, 0.09); }
      for (const x of [0.75, 1.85]) wood(g, x, 0.45, 1.4, 0.08, 0.5, 0.5);
    },
    g => { /* ジャム工房: レンガのかまど・銅鍋・瓶の棚 */
      chimney(g, 1.3, -1.3, 4.2);
      box(g, tm('brick', '#9a5643', 1, 1), -1.5, 0.55, 1.5, 1.2, 0.7, 0.9); flames.push(ball(g, '#ff8a2a', -1.5, 0.45, 1.96, 0.14, { emissive: '#ff5a00' }));
      C(g, '#b8693a', -1.5, 1.12, 1.5, 0.5, 0.45, 0.36, metal); ring(g, mat('#c97b46', metal), -1.5, 1.35, 1.5, 0.5, 0.04, 1); C(g, '#7d1f30', -1.5, 1.33, 1.5, 0.47, 0.02);
      for (let i = 0; i < 4; i++) bubbles.push({ o: ball(g, '#a02b40', -1.5 + Math.sin(i * 2.4) * 0.25, 1.35, 1.5 + Math.cos(i * 2.4) * 0.25, 0.04), p: i, y: 1.33 });
      for (const y of [0.55, 1.1, 1.65]) { wood(g, 1.35, y, 1.2, 1.5, 0.08, 0.4); for (let i = 0; i < 6; i++) { C(g, ['#8e1f33', '#c25a1c', '#5b2350'][(i + Math.round(y * 2)) % 3], 0.75 + i * 0.24, y + 0.18, 1.2, 0.09, 0.26, undefined, { roughness: 0.15, metalness: 0.2 }); C(g, '#d8cfae', 0.75 + i * 0.24, y + 0.34, 1.2, 0.095, 0.06); } }
      for (const x of [0.62, 2.08]) wood(g, x, 1.0, 1.2, 0.09, 1.6, 0.42);
    },
    g => { /* チーズ工房: 熟成棚とミルク缶 */
      chimney(g, -1.4, -1.3, 4.2);
      for (const y of [0.6, 1.15]) { wood(g, -1.45, y, 1.35, 1.5, 0.09, 0.6); for (let i = 0; i < 3; i++) C(g, i % 2 ? '#d9a441' : '#e8bd62', -1.95 + i * 0.5, y + 0.18, 1.35, 0.23, 0.26); }
      for (const x of [-2.2, -0.7]) wood(g, x, 0.75, 1.35, 0.09, 1.1, 0.6);
      can(g, 1.1, 1.25); can(g, 1.62, 1.35); can(g, 1.35, 1.75); barrel(g, 2.55, 0.2, -0.3, 0.42);
    },
    g => { /* 織物工房: 糸車・染めた糸かせの干し場 */
      wheel(g, '#6e4c30', -1.55, 1.15, 1.45, 0.65, 1.6); wood(g, -1.25, 0.55, 1.45, 1.4, 0.12, 0.35); for (const x of [-1.8, -0.75]) wood(g, x, 0.38, 1.45, 0.08, 0.35, 0.3); wood(g, -1.55, 0.85, 1.32, 0.07, 0.6, 0.07);
      for (const x of [0.35, 2.15]) wood(g, x, 1.05, 1.55, 0.09, 1.7, 0.09);
      wood(g, 1.25, 1.88, 1.55, 1.9, 0.08, 0.08);
      ['#7d3f4a', '#c08a3e', '#3f5f7d', '#6d7d46', '#d8d0bd'].forEach((c, i) => { for (const d of [-0.05, 0.05]) { const r = ring(g, mat(c, { flatShading: false }), 0.6 + i * 0.33 + d, 1.52, 1.55, 0.11, 0.035); r.scale.y = 3; } });
    }
  ];
  function machine(n, name) {
    const g = new THREE.Group(), s = SPEC[n];
    const h = house(s[0], s[1], s[2], s[3], s[4], s[5]); h.position.z = -0.8; g.add(h);
    box(g, tm('stone', '#8f877a', 3, 2), 0, 0.06, 0.45, 5, 0.22, 4.2);
    DESIGN[n](g);
    for (let i = 0; i < 14; i++) { const x = (i % 2 ? 1 : -1) * (2.4 + (i % 3) * 0.12), t = ball(g, ['#4f6b32', '#5d7a3a'][i % 2], x, 0.24, -1.4 + Math.floor(i / 2) * 0.55, 0.17); t.scale.y = 0.7; }
    wood(g, 2.2, 0.55, 2.4, 0.1, 0.8, 0.1); sign(g, name);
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
    for (const b of bubbles) { const k = (t * 0.9 + b.p * 0.2) % 1; b.o.position.y = b.y + k * 0.18; b.o.scale.setScalar(Math.sin(k * Math.PI) + 0.1); }
    const night = (typeof World !== 'undefined' && World.env && World.env.night) || 0;
    for (const l of lamps) if (l.material.emissive) l.material.emissiveIntensity = 0.15 + night * 1.6;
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
        const g = Gfx.machine(n, m[5]), x = -15 + n * 6;
        g.position.set(x, World.H(x, -23), -23); World.scene.add(g); meshes[n] = g;
      } else if (!own && meshes[n]) { World.scene.remove(meshes[n]); meshes[n] = null; }
    });
    if (!ranchDeco && World.buildings) { ranchDeco = Gfx.ranch(); World.scene.add(ranchDeco); }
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
    if (act === 'buy' && Game.spend(m[6])) { s.machines = s.machines || {}; s.machines[v] = 1; Game.toast(m[5] + 'を畑の北側に設置しました', 'good'); Input.focus(-15 + MADE.indexOf(m) * 6, -21); }
    if (act === 'make' && have(m[2]) >= m[3]) {
      const inv = s.inv[m[2]], a = Math.min(inv[0], m[3]); inv[0] -= a; inv[1] -= m[3] - a;
      Game.addItem(v, 0, 1); s.made = (s.made || 0) + 1;
    }
    Sound.sfx('place'); sync(); Game.save(); UI.renderPanel(true);
  });
  setInterval(sync, 1500);
  return { html };
})();

/* ---- 開発用の裏機能: 右上のコイン表示を2.5秒長押し → パスワード → 開発者ツール ---- */
(function () {
  const PASS = '7878', HOLD_MS = 2500;
  let timer = null, armed = false;
  const hold = () => { timer = setTimeout(() => { timer = null; openGate(); }, HOLD_MS); };
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const S = () => Game.get();
  const BTN = 'display:block;width:100%;margin:6px 0;padding:13px;font-size:16px;font-weight:700;border:none;border-radius:10px;cursor:pointer;color:#fff;background:#3b8f4a;text-align:left';
  const BTN_SUB = 'display:block;width:100%;margin:8px 0;padding:12px;font-size:16px;font-weight:700;border:2px solid #888;border-radius:10px;cursor:pointer;color:#222;background:#fff';
  const BTN_RED = BTN.replace('#3b8f4a', '#b5452f');
  const SEC = 'margin:16px 0 4px;font-size:15px;color:#2f6b3b;border-bottom:2px solid #cfe5d2;padding-bottom:3px';
  function modal() {
    let m = document.getElementById('dev-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'dev-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.35);padding:12px;box-sizing:border-box';
      m.addEventListener('click', e => { if (e.target === m) close(); });
      document.body.appendChild(m);
    }
    m.style.display = 'flex'; return m;
  }
  function panel(inner) {
    const m = modal();
    m.innerHTML = '<div style="position:relative;background:#ffffff;color:#222;border-radius:16px;padding:20px 18px 16px;width:min(94vw,400px);max-height:90vh;overflow:auto;-webkit-overflow-scrolling:touch;font-family:sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.35);border:3px solid #3b8f4a;box-sizing:border-box">' +
      '<button id="dev-x" aria-label="閉じる" style="position:sticky;top:0;float:right;width:40px;height:40px;font-size:22px;font-weight:700;border:none;border-radius:20px;background:#e8e8e8;color:#222;cursor:pointer">✕</button>' +
      inner + '</div>';
    m.querySelector('#dev-x').onclick = close;
    return m;
  }
  function close() { armed = false; const m = document.getElementById('dev-modal'); if (m) m.style.display = 'none'; }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  function openGate() {
    const m = panel('<h3 style="margin:0 0 6px;font-size:22px">開発者ツール</h3>' +
      '<p style="margin:0 0 12px;font-size:16px">パスワードを入れてください</p>' +
      '<input id="dev-pw" type="password" inputmode="numeric" placeholder="パスワード" style="font-size:20px;width:100%;box-sizing:border-box;padding:10px;border:2px solid #888;border-radius:8px">' +
      '<button id="dev-ok" style="' + BTN + ';text-align:center">OK</button><button id="dev-cancel" style="' + BTN_SUB + '">やめる</button>');
    const input = m.querySelector('#dev-pw');
    input.focus();
    const submit = () => { if (input.value === PASS) openMenu(); else { input.value = ''; input.placeholder = 'ちがいます。もう一度'; } };
    m.querySelector('#dev-ok').onclick = submit;
    m.querySelector('#dev-cancel').onclick = close;
    input.onkeydown = e => { if (e.key === 'Enter') submit(); };
  }

  // 1つの操作を実行し、結果を知らせて、ツールの画面を開いたままにする
  function run(fn, msg) {
    let r; try { r = fn(); } catch (e) { r = false; console.error(e); }
    if (r === false) Game.toast('できませんでした（条件を確認してください）', 'warn');
    else Game.toast(msg, 'good');
    Game.save(); openMenu();
  }
  const sleepToMorning = () => { const d0 = S().day; for (let i = 0; i < 4000 && S().day === d0; i++) Game.tick(0.05); };
  const setHour = h => { const s = S(); s.t = Math.floor(s.t) + h / 24; };
  const setWeather = type => { const s = S(); s.weather = { type, start: s.t, end: s.t + 1 }; };

  const ACTIONS = {
    coin1k: () => Game.earn(1000),
    coin10k: () => Game.earn(10000),
    coin100k: () => Game.earn(100000),
    coin0: () => { S().coins = 0; },
    xp1k: () => Game.gainXp(1000),
    lv10: () => Game.gainXp(Math.max(0, LEVEL_XP[MAX_LEVEL - 1] - S().xp)),
    hour6: () => setHour(6),
    hour12: () => setHour(12),
    hour18: () => setHour(18),
    hour22: () => setHour(22),
    nextMorning: sleepToMorning,
    nextSeason: () => { const s = S(); s.day = (Math.floor(s.day / DAYS_PER_SEASON) + 1) * DAYS_PER_SEASON; },
    wSun: () => setWeather('sunny'),
    wRain: () => setWeather('rain'),
    wSnow: () => setWeather('snow'),
    storageMax: () => { S().up.storage = UPGRADES.storage.length; },
    landMax: () => { S().up.land = 5; },
    rangeMax: () => { if (UPGRADES.range) S().up.range = UPGRADES.range.length; },
    stockFill: () => { S().up.storage = UPGRADES.storage.length; for (const id of ITEM_ORDER) Game.addItem(id, 1, 20); for (const id of ['turnip', 'carrot', 'wheat']) Game.addItem(id, 0, 20); },
    stockClear: () => { S().inv = {}; },
    ranchMax: () => { S().ranch = 4; },
    animals10: () => { Game.gainXp(Math.max(0, LEVEL_XP[MAX_LEVEL - 1] - S().xp)); for (const a of ['chicken', 'sheep', 'cow']) for (let i = animalCount(a); i < 10; i++) { S().coins += ANIMALS[a].cost; if (!Game.buyAnimal(a).ok) { S().coins -= ANIMALS[a].cost; break; } } },
    ordersNew: () => { const s = S(); s.orders = []; for (let k = 0; k < 3; k++) s.orders.push(Game.genOrder()); },
    achAll: () => { const s = S(); for (const a of ACHIEVEMENTS) if (!s.ach[a.id]) s.ach[a.id] = s.day + 1; },
    dexAll: () => { const s = S(); for (const id of Object.keys(FISH).concat(Object.keys(FORAGE))) if (!s.dex[id]) s.dex[id] = { n: 1, best: 0 }; },
    dailyReset: () => { S().daily = null; },
  };
  function animalCount(t) { return S().animals.filter(a => a.type === t).length; }

  function openMenu() {
    const s = S();
    const b = (k, label, red) => '<button data-dev="' + k + '" style="' + (red ? BTN_RED : BTN) + '">' + label + '</button>';
    const status = '<div style="background:#f1f8ef;border-radius:10px;padding:10px;font-size:14px;line-height:1.6">' +
      '日: ' + (s.day + 1) + '日目（' + SEASONS[Math.floor((s.day % YEAR_DAYS) / DAYS_PER_SEASON)] + '）／ 時刻: ' + String(Math.floor(((s.t % 1) + 1) % 1 * 24)).padStart(2, '0') + ':00' +
      '<br>コイン: ' + s.coins + ' ／ 経験値: ' + s.xp + ' ／ 動物: ' + s.animals.length + '匹 ／ 雇用: ' + s.helpers.length + '人</div>';
    const m = panel('<h3 style="margin:0 0 8px;font-size:22px">開発者ツール</h3>' + status +
      '<div style="' + SEC + '">お金・経験値</div>' + b('coin1k', 'コイン +1,000') + b('coin10k', 'コイン +10,000') + b('coin100k', 'コイン +100,000') + b('coin0', 'コインを 0 にする', true) + b('xp1k', '経験値 +1,000') + b('lv10', 'レベル10にする') +
      '<div style="' + SEC + '">時間・季節</div>' + b('hour6', '朝 6:00 にする') + b('hour12', '昼 12:00 にする') + b('hour18', '夕方 18:00 にする') + b('hour22', '夜 22:00 にする') + b('nextMorning', '翌朝まで一気に進める（作物も育つ）') + b('nextSeason', '次の季節へ進める') +
      '<div style="' + SEC + '">天気</div>' + b('wSun', '晴れにする') + b('wRain', '雨にする（水やり不要）') + b('wSnow', '雪にする') +
      '<div style="' + SEC + '">畑・倉庫・牧場</div>' + b('landMax', '畑を最大（16×16）にする') + b('storageMax', '倉庫を最大にする') + b('stockFill', '在庫を埋める（作物20個、材料20個）') + b('stockClear', '在庫を空にする', true) + b('ranchMax', '牧場の定員を最大にする') + b('animals10', '動物を各10匹まで買う') +
      '<div style="' + SEC + '">注文・実績・図鑑</div>' + b('ordersNew', '注文を3件つくり直す') + b('achAll', '実績をすべて解除') + b('dexAll', '図鑑をすべて登録') + b('dailyReset', '今日の目標をリセット') +
      '<div style="' + SEC + '">セーブ</div>' + b('wipe', 'セーブを消して最初からにする（2回押し）', true) +
      '<button id="dev-close" style="' + BTN_SUB + ';margin-top:14px">閉じる（ゲームにもどる）</button>');
    m.querySelectorAll('[data-dev]').forEach(el => el.onclick = () => {
      const k = el.dataset.dev;
      if (k === 'wipe') {
        if (el.dataset.armed) { Game.wipe(); location.reload(); return; }
        el.dataset.armed = '1'; el.textContent = 'もう一度押すと消えます'; return;
      }
      const map = {
        coin1k: 'コインを1,000増やしました', coin10k: 'コインを10,000増やしました', coin100k: 'コインを100,000増やしました', coin0: 'コインを0にしました',
        xp1k: '経験値を1,000得ました', lv10: 'レベル10になりました', hour6: '朝6時にしました', hour12: '昼12時にしました', hour18: '夕方18時にしました', hour22: '夜22時にしました',
        nextMorning: '翌朝まで進めました', nextSeason: '次の季節になりました', wSun: '晴れにしました', wRain: '雨にしました', wSnow: '雪にしました',
        storageMax: '倉庫を最大にしました', landMax: '畑を最大にしました', stockFill: '在庫を埋めました', stockClear: '在庫を空にしました', ranchMax: '牧場を最大にしました',
        animals10: '動物を買い足しました', ordersNew: '注文をつくり直しました', achAll: '実績をすべて解除しました', dexAll: '図鑑をすべて登録しました', dailyReset: '今日の目標をリセットしました'
      };
      run(ACTIONS[k], map[k] || '実行しました');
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

/* ---- あそび場: ミニゲーム3種と毎日の目標 ---- */
(function () {
  const $ = id => document.getElementById(id);
  const cool = {};
  let timers = [];
  const stop = () => { timers.forEach(clearInterval); timers = []; };
  const BTN = 'display:block;width:100%;margin:8px 0;padding:13px;font-size:16px;font-weight:700;border:none;border-radius:12px;color:#fff;background:#3b8f4a';
  const open = document.createElement('button');
  open.textContent = '🎯 あそぶ';
  open.style.cssText = 'position:fixed;left:10px;bottom:calc(128px + env(safe-area-inset-bottom,0px));z-index:20;padding:9px 14px;font-size:14px;font-weight:700;border-radius:20px;border:2px solid #fff;background:#e9883a;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.3)';
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:900;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.4)';
  wrap.innerHTML = '<div style="width:min(92vw,380px);max-height:88vh;overflow:auto;box-sizing:border-box;padding:16px;border-radius:18px;background:#fffaf0;color:#3d2b1c;touch-action:manipulation;user-select:none;-webkit-user-select:none"><button style="float:right;width:40px;height:40px;border:none;border-radius:20px;background:#eadfc6;font-size:20px;color:#3d2b1c">✕</button><div class="asobi-body"></div></div>';
  document.body.appendChild(wrap);
  const body = wrap.querySelector('.asobi-body');
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  const close = () => { stop(); wrap.style.display = 'none'; };
  wrap.querySelector('button').onclick = close;
  open.onclick = () => { wrap.style.display = 'flex'; menu(); };

  const GOALS = [
    { name: '作物を10個収穫', need: 10, pay: 120, get: s => s.stats.harvest },
    { name: '注文を1件届ける', need: 1, pay: 150, get: s => s.stats.orders },
    { name: 'ミニゲームを3回遊ぶ', need: 3, pay: 100, get: s => s.played || 0 }
  ];
  function daily() {
    const s = Game.get(); if (!s) return null;
    if (!s.daily || s.daily.day !== s.day) s.daily = { day: s.day, base: GOALS.map(g => g.get(s)), done: [] };
    GOALS.forEach((g, i) => {
      if (!s.daily.done[i] && g.get(s) - s.daily.base[i] >= g.need) { s.daily.done[i] = 1; Game.earn(g.pay); Game.toast('今日の目標「' + g.name + '」達成！ +' + g.pay, 'good'); Game.save(); }
    });
    return s.daily;
  }
  function menu() {
    stop(); const s = Game.get(), d = daily();
    body.innerHTML = '<h3 style="margin:4px 0 8px">あそび場</h3>' +
      [['chop', '🪓 薪割り（タイミング）'], ['weed', '🌿 草むしり（花は抜かない）'], ['bug', '🦋 ちょうちょ集め']].map(g => '<button data-g="' + g[0] + '" style="' + BTN + '">' + g[1] + '</button>').join('') +
      '<h4 style="margin:12px 0 4px">今日の目標</h4>' + GOALS.map((g, i) => '<div style="margin:4px 0">' + (d.done[i] ? '✅ ' : '⬜ ') + g.name + '（' + Math.min(g.need, g.get(s) - d.base[i]) + '/' + g.need + '）+' + g.pay + '</div>').join('');
    body.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      if ((cool[b.dataset.g] || 0) <= Date.now()) GAMES[b.dataset.g]();
    });
    const tick = () => body.querySelectorAll('[data-g]').forEach(b => {
      b.dataset.name = b.dataset.name || b.textContent;
      const wait = Math.ceil(((cool[b.dataset.g] || 0) - Date.now()) / 1000);
      b.disabled = wait > 0; b.style.opacity = wait > 0 ? 0.55 : 1;
      b.textContent = b.dataset.name + (wait > 0 ? '（あと' + wait + '秒）' : '');
    });
    tick(); timers.push(setInterval(tick, 500));
    body.insertAdjacentHTML('beforeend', '<button data-close style="' + BTN + ';background:#8a7a66">閉じる（ゲームにもどる）</button>');
    body.querySelector('[data-close]').onclick = close;
  }
  function finish(id, coins, text) {
    stop(); cool[id] = Date.now() + 45000;
    const s = Game.get(); s.played = (s.played || 0) + 1;
    if (coins > 0) Game.earn(coins);
    daily(); Game.save();
    body.innerHTML = '<h3>' + text + '</h3><p style="font-size:20px">+' + coins + ' コイン</p><button style="' + BTN + '">もどる</button>';
    body.querySelector('button').onclick = menu;
  }
  const GAMES = {
    chop() {
      let pos = 0, dir = 1, round = 0, coins = 0, combo = 0;
      body.innerHTML = '<h3>薪割り</h3><p>緑の場所で「割る！」（5回）</p><div style="position:relative;height:34px;background:#d8c6a0;border-radius:8px;overflow:hidden"><div style="position:absolute;left:40%;width:20%;height:100%;background:#5cb85c"></div><div id="mk" style="position:absolute;width:6px;height:100%;background:#4a2f1b"></div></div><div id="msg" style="height:26px;margin-top:6px;font-weight:700"></div><button id="hit" style="' + BTN + '">割る！</button>';
      timers.push(setInterval(() => { pos += dir * (1.6 + round * 0.4); if (pos >= 98 || pos <= 0) { dir *= -1; pos = Math.max(0, Math.min(98, pos)); } $('mk').style.left = pos + '%'; }, 16));
      $('hit').onpointerdown = () => {
        const ok = pos > 38 && pos < 60; combo = ok ? combo + 1 : 0; coins += ok ? 10 + combo * 4 : 0;
        $('msg').textContent = ok ? 'パカッ！ ' + combo + 'コンボ' : 'はずれ…'; Sound.sfx(ok ? 'place' : 'ui');
        if (++round >= 5) finish('chop', coins, '薪割り おしまい');
      };
    },
    weed() {
      let score = 0, left = 20;
      body.innerHTML = '<h3>草むしり</h3><p id="info"></p><div id="grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"></div>';
      const cells = Array.from({ length: 9 }, () => { const b = document.createElement('button'); b.style.cssText = 'height:72px;font-size:36px;border:none;border-radius:12px;background:#8a6a45'; $('grid').appendChild(b); b.onpointerdown = () => { if (!b.textContent) return; score = Math.max(0, score + (b.textContent === '🌿' ? 1 : -2)); b.textContent = ''; Sound.sfx('ui'); }; return b; });
      const info = () => { $('info').textContent = '残り' + left + '秒　抜いた数 ' + score; };
      timers.push(setInterval(() => { cells.forEach(c => { if (Math.random() < 0.45) c.textContent = ''; }); const c = cells[Math.floor(Math.random() * 9)]; c.textContent = Math.random() < 0.75 ? '🌿' : '🌷'; info(); }, 550));
      timers.push(setInterval(() => { if (--left <= 0) finish('weed', score * 6, '草むしり おしまい'); else info(); }, 1000));
      info();
    },
    bug() {
      let score = 0, left = 20;
      body.innerHTML = '<h3>ちょうちょ集め</h3><p id="info"></p><div id="field" style="position:relative;height:300px;border-radius:14px;background:linear-gradient(#bfe6ff,#9fd27a);overflow:hidden"><button id="fly" style="position:absolute;width:64px;height:64px;font-size:38px;border:none;background:transparent;transition:left .7s,top .7s">🦋</button></div>';
      const fly = $('fly'), move = () => { fly.style.left = Math.random() * 78 + '%'; fly.style.top = Math.random() * 75 + '%'; };
      const info = () => { $('info').textContent = '残り' + left + '秒　つかまえた数 ' + score; };
      fly.onpointerdown = () => { score++; Sound.sfx('place'); fly.style.transition = 'none'; move(); fly.offsetWidth; fly.style.transition = 'left .7s,top .7s'; info(); };
      move(); info();
      timers.push(setInterval(move, 850));
      timers.push(setInterval(() => { if (--left <= 0) finish('bug', score * 8, 'ちょうちょ集め おしまい'); else info(); }, 1000));
    }
  };
  setInterval(() => {
    if (typeof Game === 'undefined' || !Game.get()) return;
    daily();
    // お知らせや「眠る」ボタンで時計の枠が伸びても、視点ボタンが重ならないようにする
    const cam = $('cam'), clock = $('clock');
    if (cam && clock && cam.getBoundingClientRect().top < window.innerHeight / 2) cam.style.top = (clock.getBoundingClientRect().bottom + 8 - (cam.offsetParent ? cam.offsetParent.getBoundingClientRect().top : 0)) + 'px';
  }, 700);
})();

/* ---- わかりやすい操作: 収穫の設定・育ち具合・使い方、データ削除の安全化 ---- */
(function () {
  const $ = id => document.getElementById(id);
  const BIG = 'display:block;width:100%;margin:10px 0;padding:16px;font-size:20px;font-weight:700;border-radius:14px;border:3px solid transparent;cursor:pointer;line-height:1.4;text-align:left;box-sizing:border-box';
  const GREEN = BIG + ';background:#3b8f4a;color:#fff';
  const CREAM = BIG + ';background:#fff;color:#222;border-color:#8a8a8a';
  const GREY = 'display:block;width:100%;margin:14px 0 0;padding:12px;font-size:17px;font-weight:700;border-radius:12px;border:2px solid #888;background:#fff;color:#222;cursor:pointer';

  // 大きめの小窓（閉じ方は3つ: ✕、下の「閉じる」、外側をタップ）
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:950;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.4);padding:12px;box-sizing:border-box';
  wrap.innerHTML = '<div id="kz-box" style="position:relative;width:min(94vw,420px);max-height:90vh;overflow:auto;box-sizing:border-box;padding:22px 18px 18px;border-radius:18px;background:#fffdf6;color:#222;font-family:sans-serif;font-size:19px;line-height:1.5;border:3px solid #3b8f4a;box-shadow:0 10px 40px rgba(0,0,0,.35)"><button id="kz-x" aria-label="閉じる" style="position:absolute;top:10px;right:10px;width:48px;height:48px;font-size:26px;font-weight:700;border:none;border-radius:24px;background:#e6e6e6;color:#222;cursor:pointer">✕</button><div id="kz-body" style="padding-right:50px"></div></div>';
  document.body.appendChild(wrap);
  const body = $('kz-body');
  const close = () => { wrap.style.display = 'none'; };
  $('kz-x').onclick = close;
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const show = html => { body.innerHTML = html + '<button id="kz-close" style="' + GREY + '">閉じる（ゲームにもどる）</button>'; $('kz-close').onclick = close; wrap.style.display = 'flex'; };

  // 収穫の設定
  function harvestPanel() {
    const on = !!Game.get().sellOnHarvest;
    show('<h2 style="margin:0 0 6px;font-size:26px">収穫した作物の使い道</h2>' +
      '<p style="margin:0 0 6px">どちらか一つを選んでください。</p>' +
      '<button id="kz-sell" style="' + (on ? GREEN : CREAM) + '">' + (on ? '✅ ' : '') + 'すぐ売る<br><small style="font-size:16px;font-weight:400">収穫した瞬間にお金になります</small></button>' +
      '<button id="kz-keep" style="' + (!on ? GREEN : CREAM) + '">' + (!on ? '✅ ' : '') + '持っておく<br><small style="font-size:16px;font-weight:400">倉庫に入ります。あとで市場で売れます</small></button>' +
      '<p style="font-size:16px;color:#555">今の設定: <b>' + (on ? 'すぐ売る' : '持っておく') + '</b></p>');
    $('kz-sell').onclick = () => { Game.setSellOnHarvest(true); Game.save(); Game.toast('収穫したらすぐ売るようにしました', 'good'); harvestPanel(); };
    $('kz-keep').onclick = () => { Game.setSellOnHarvest(false); Game.save(); Game.toast('収穫物は倉庫に残すようにしました', 'good'); harvestPanel(); };
  }

  // 育ち具合（残り時間を畑ごとに表示）
  let growTimer = null;
  function growRows() {
    const s = Game.get(), rows = [];
    s.tiles.forEach((t, k) => {
      if (!t || !t.c) return;
      const need = Game.needDays(t), left = Math.max(0, need - t.g), pct = Math.min(100, Math.round(t.g / need * 100));
      const name = (CROPS[t.c] && CROPS[t.c].name) || t.c;
      const where = (Math.floor(k / GRID) + 1) + '行目 ' + (k % GRID + 1) + '列目';
      const ripe = Game.isRipe(t);
      rows.push('<div style="border:2px solid ' + (ripe ? '#3b8f4a' : '#cfc7b4') + ';background:' + (ripe ? '#eaf6e6' : '#fff') + ';border-radius:14px;padding:12px;margin:10px 0">' +
        '<div style="font-size:20px;font-weight:700">' + name + '　<span style="font-size:15px;color:#555">' + where + '</span></div>' +
        '<div style="height:20px;background:#e5e0d2;border-radius:10px;overflow:hidden;margin:8px 0"><div style="height:100%;width:' + pct + '%;background:' + (ripe ? '#3b8f4a' : '#e0a030') + '"></div></div>' +
        '<div style="font-size:19px;font-weight:700;color:' + (ripe ? '#2d7a3a' : '#333') + '">' + (ripe ? '🌾 収穫できます！' : 'あと 約' + (Math.ceil(left * 10) / 10) + ' 日で収穫（' + pct + '%）') + '</div></div>');
    });
    return rows.length ? rows.join('') : '<p style="font-size:18px">今は育てている作物がありません。畑に種をまいてみましょう。</p>';
  }
  function growPanel() {
    show('<h2 style="margin:0 0 4px;font-size:26px">作物の育ち具合</h2><p style="margin:0 0 4px;font-size:16px;color:#555">緑の枠は、収穫できる作物です。</p><div id="kz-grow">' + growRows() + '</div>');
    clearInterval(growTimer);
    growTimer = setInterval(() => { const g = $('kz-grow'); if (!g || wrap.style.display === 'none') return clearInterval(growTimer); g.innerHTML = growRows(); }, 1000);
  }

  // 使い方（わかりやすい4ステップ）
  function helpPanel() {
    const step = (n, title, text) => '<div style="display:flex;gap:12px;margin:14px 0"><div style="flex:0 0 40px;height:40px;border-radius:20px;background:#3b8f4a;color:#fff;font-size:22px;font-weight:700;display:flex;align-items:center;justify-content:center">' + n + '</div><div><div style="font-size:20px;font-weight:700">' + title + '</div><div style="font-size:18px">' + text + '</div></div></div>';
    show('<h2 style="margin:0 0 6px;font-size:26px">あそびかた</h2>' +
      step(1, '種をまく', '下の作物バーで育てたい作物を選び、畑のマスをタップします。') +
      step(2, '残り時間を見る', '左下の「🌱 育ち具合」で、あと何日で収穫できるかわかります。') +
      step(3, '収穫の使い道を決める', '左下の「🧺 収穫の設定」で、すぐ売るか持っておくかを選べます。') +
      step(4, 'ちょっとした遊び', '「🎯 あそぶ」で遊ぶと、コインと毎日の目標のごほうびがもらえます。'));
  }

  // 左下のボタンは「メニュー」1つだけ。中で4つを選ぶ
  const menuBtn = document.createElement('button');
  menuBtn.textContent = '☰ メニュー';
  menuBtn.style.cssText = 'position:fixed;left:10px;bottom:calc(128px + env(safe-area-inset-bottom,0px));z-index:21;padding:12px 18px;font-size:18px;font-weight:700;border-radius:22px;border:2px solid #fff;background:#2f6b3b;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer';
  document.body.appendChild(menuBtn);
  function menuPanel() {
    const B = 'display:block;width:100%;margin:10px 0;padding:16px;font-size:20px;font-weight:700;border-radius:14px;border:none;background:#3b8f4a;color:#fff;text-align:left;cursor:pointer';
    const BG = B.replace('#3b8f4a', '#8a7a66').replace('font-size:20px', 'font-size:17px');
    show('<h2 style="margin:0 0 8px;font-size:26px">メニュー</h2>' +
      '<button data-m="harvest" style="' + B + '">🧺 収穫した作物の使い道</button>' +
      '<button data-m="grow" style="' + B + '">🌱 作物の育ち具合</button>' +
      '<button data-m="play" style="' + B + '">🎯 あそぶ（ごほうびがもらえる）</button>' +
      '<button data-m="rules" style="' + B + '">🎣 釣りのルール</button>' +
      '<button data-m="streak" style="' + B + '">🏆 連続ボーナス</button>' +
      '<button data-m="help" style="' + B + '">❓ あそびかた</button>' +
      '<button data-m="hide" style="' + BG + '">メニューボタンを隠す（小さい ☰ で戻せます）</button>');
    body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const k = b.dataset.m;
      if (k === 'harvest') harvestPanel(); else if (k === 'grow') growPanel(); else if (k === 'help') helpPanel(); else if (k === 'rules') fishRules(); else if (k === 'streak') streakPanel(); else if (k === 'hide') { close(); setHidden(true); } else { close(); open.click(); }
    });
  }
  const HIDE_KEY = 'kz-menu-hidden';
  const mini = document.createElement('button');
  mini.textContent = '☰'; mini.title = 'メニューを表示';
  mini.style.cssText = 'position:fixed;left:10px;bottom:calc(128px + env(safe-area-inset-bottom,0px));z-index:21;width:40px;height:40px;border-radius:20px;border:2px solid rgba(255,255,255,.7);background:rgba(47,107,59,.55);color:#fff;font-size:18px;cursor:pointer;display:none';
  document.body.appendChild(mini);
  function setHidden(v) {
    try { localStorage.setItem(HIDE_KEY, v ? '1' : ''); } catch (e) {}
    menuBtn.style.display = v ? 'none' : 'block'; mini.style.display = v ? 'block' : 'none';
  }
  setHidden(!!(function () { try { return localStorage.getItem(HIDE_KEY); } catch (e) { return ''; } })());
  mini.onclick = () => setHidden(false);
  menuBtn.onclick = menuPanel;

  // 作物をタップすると、残り時間を小さく表示する（収穫できるときは何もしない＝いつも通り収穫）
  let bubble = null, bubbleTimer = null;
  function showBubble(x, y, text) {
    if (!bubble) { bubble = document.createElement('div'); bubble.style.cssText = 'position:fixed;z-index:940;pointer-events:none;padding:10px 14px;border-radius:14px;background:#fffdf6;color:#222;font-size:17px;font-weight:700;border:2px solid #3b8f4a;box-shadow:0 4px 14px rgba(0,0,0,.3);transform:translate(-50%,-120%);white-space:nowrap'; document.body.appendChild(bubble); }
    bubble.textContent = text; bubble.style.left = x + 'px'; bubble.style.top = y + 'px'; bubble.style.display = 'block';
    clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => { bubble.style.display = 'none'; }, 2600);
  }
  document.addEventListener('click', e => {
    if (!e.target.closest || !e.target.closest('#gl')) return;
    if (typeof Field === 'undefined' || typeof World === 'undefined' || !World.groundPoint) return;
    const s = Game.get(), rect = e.target.getBoundingClientRect();
    const p = World.groundPoint(e.clientX, e.clientY, rect); if (!p) return;
    const tile = Field.tileAt(p.x, p.z); if (!tile || !tile.c) return;
    const k = s.tiles.indexOf(tile); if (k < 0) return;
    if (Game.isRipe(tile)) return;
    const name = (CROPS[tile.c] && CROPS[tile.c].name) || tile.c;
    const need = Game.needDays(tile), left = Math.max(0, need - tile.g);
    const i = k % GRID, j = Math.floor(k / GRID);
    const rate = Game.growMult(tile, i, j), speed = UI.state.speed;
    let line;
    if (speed <= 0) line = 'ねている間は止まっています';
    else if (rate <= 0) line = '今は育ちません';
    else {
      const min = Math.max(1, Math.round(left / rate * DAY_SECONDS / speed / 60));
      line = 'あと約 ' + min + ' 分で収穫';
    }
    const hint = !tile.w ? '　水をまくと早く育ちます' : '';
    showBubble(e.clientX, e.clientY, name + '：' + line + hint);
  }, false);

  // 釣りのルール（初めて釣りを始めたときに自動で出る。メニューからもいつでも見られる）
  function fishRules() {
    show('<h2 style="margin:0 0 6px;font-size:26px">🎣 釣りのルール</h2>' +
      '<div style="display:flex;gap:10px;margin:10px 0"><b style="flex:0 0 34px;height:34px;border-radius:17px;background:#3b8f4a;color:#fff;text-align:center;line-height:34px">1</b><div><b>糸をたらす</b><br>「えいっ」と投げると、うきが浮かびます。</div></div>' +
      '<div style="display:flex;gap:10px;margin:10px 0"><b style="flex:0 0 34px;height:34px;border-radius:17px;background:#3b8f4a;color:#fff;text-align:center;line-height:34px">2</b><div><b>うきが沈んだら「釣る！」</b><br>ぐっと沈んだ瞬間に押します。早すぎても大丈夫です。</div></div>' +
      '<div style="display:flex;gap:10px;margin:10px 0"><b style="flex:0 0 34px;height:34px;border-radius:17px;background:#3b8f4a;color:#fff;text-align:center;line-height:34px">3</b><div><b>緑のわくに魚を入れる</b><br>押している間はわくが上がり、離すと下がります。（スペースキーでも同じ）</div></div>' +
      '<div style="display:flex;gap:10px;margin:10px 0"><b style="flex:0 0 34px;height:34px;border-radius:17px;background:#3b8f4a;color:#fff;text-align:center;line-height:34px">4</b><div><b>ゲージがいっぱいになると釣れます</b><br>わくから魚が外れ続けると、逃げられます。</div></div>' +
      '<p style="font-size:16px;color:#555;margin:8px 0 0">うまく釣れたら、魚が図鑑に登録されます。</p>');
    body.insertAdjacentHTML('beforeend', '');
  }
  try {
    const seen = localStorage.getItem('kz-fish-rules-seen');
    const fishing = document.getElementById('fishing');
    if (fishing) new MutationObserver(() => {
      if (!fishing.hidden && !localStorage.getItem('kz-fish-rules-seen')) { localStorage.setItem('kz-fish-rules-seen', '1'); fishRules(); }
    }).observe(fishing, { attributes: true, attributeFilter: ['hidden'] });
  } catch (e) { /* noop */ }

  // 連続ボーナス: 今日の目標を3つすべて達成した日が続くほど、ごほうびが増える
  function streakPanel() {
    const s = Game.get(); const n = s.streak || 0;
    show('<h2 style="margin:0 0 6px;font-size:26px">🏆 連続ボーナス</h2>' +
      '<p style="font-size:22px;margin:10px 0"><b>今 ' + n + ' 日</b> つづいています</p>' +
      '<p style="margin:0 0 8px">毎日、今日の目標（あそび場の画面）を3つ達成すると、1日つづくごとに <b>ごほうびが増えます</b>。</p>' +
      '<ul style="margin:0 0 8px;padding-left:22px;font-size:18px"><li>1日達成: +200 コイン</li><li>3日つづけて達成: 追加で +500 コイン</li><li>7日つづけて達成: 追加で +2,000 コイン</li></ul>' +
      '<p style="font-size:16px;color:#555">途中で1日でも達成できなかったら、また1日目からです。</p>');
  }
  setInterval(() => {
    if (typeof Game === 'undefined' || !Game.get) return;
    const s = Game.get(); const d = s.daily;
    if (!d || !d.done || d.done.length < 3 || !d.done.every(x => x) || d.bonusDay === d.day) return;
    d.bonusDay = d.day;
    s.streak = (s.streakDay === d.day - 1) ? (s.streak || 0) + 1 : 1;
    s.streakDay = d.day;
    let reward = 200;
    if (s.streak === 3) reward += 500;
    if (s.streak === 7) reward += 2000;
    Game.earn(reward);
    Game.toast('連続 ' + s.streak + ' 日達成！ +' + reward + ' コイン', 'good');
    Game.save();
  }, 2000);

  // データ削除: 小さく、確認の言葉を入れないと消えない
  function confirmWipe(onOk) {
    wrap.style.display = 'flex';
    body.innerHTML = '<h2 style="margin:0 0 8px;font-size:24px;color:#b5452f">データを消しますか？</h2>' +
      '<p style="margin:0 0 10px">今までの農園・お金・動物がすべて消えて、元に戻せません。</p>' +
      '<p style="margin:0 0 6px">消す場合は、下の四角に <b>「消す」</b> と入力してください。</p>' +
      '<input id="kz-word" placeholder="消す" style="font-size:20px;width:100%;box-sizing:border-box;padding:12px;border:2px solid #888;border-radius:10px">' +
      '<button id="kz-do" disabled style="' + BIG.replace('left', 'center') + ';background:#b5452f;color:#fff;opacity:.4;text-align:center">消す</button>' +
      '<button id="kz-no" style="' + GREY + '">やめる（消さない）</button>';
    const w = $('kz-word'), go = $('kz-do');
    w.oninput = () => { const ok = w.value.trim() === '消す'; go.disabled = !ok; go.style.opacity = ok ? 1 : .4; };
    go.onclick = () => { if (w.value.trim() === '消す') onOk(); };
    $('kz-no').onclick = close;
    w.focus();
  }
  const wipeNow = () => { try { Game.wipe(); } catch (e) {} try { sessionStorage.setItem('yasuragi-autostart', '1'); } catch (e) {} location.reload(); };
  // タイトルの「はじめから」（セーブがあるとき）と、設定の「データを消して最初から」を、確認付きに置きかえる
  document.addEventListener('click', e => {
    const n = e.target.closest && e.target.closest('#btn-new');
    if (n && Game.hasSave && Game.hasSave()) { e.preventDefault(); e.stopImmediatePropagation(); confirmWipe(wipeNow); return; }
    const r = e.target.closest && e.target.closest('#btn-reset');
    if (r) { e.preventDefault(); e.stopImmediatePropagation(); confirmWipe(wipeNow); }
  }, true);
  const st = document.createElement('style');
  st.textContent = '#btn-reset{font-size:12px !important;padding:4px 8px !important;opacity:.55;margin-top:14px !important;width:auto !important;box-shadow:none !important}';
  document.head.appendChild(st);
})();

/* ---- 釣りの文字を読みやすく（白・大きめ・影つき） ---- */
(function () {
  const st = document.createElement('style');
  st.textContent = '.fh-sub{font-size:16px !important;font-weight:600 !important;color:#ffffff !important;text-shadow:0 1px 4px rgba(0,0,0,.85) !important;line-height:1.5 !important}' +
    '.fh-msg{color:#ffffff !important;text-shadow:0 1px 4px rgba(0,0,0,.85) !important;font-size:23px !important}' +
    '.fh-msg.hot{color:#ffe27a !important}';
  document.head.appendChild(st);
})();
