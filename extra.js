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
    add(g, new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }), 0, 0.62, 2.75);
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
    if (kind === 'stone' || kind === 'tile') {
      const h = kind === 'stone' ? 51.2 : 64, w = kind === 'stone' ? 64 : 36.6;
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
  function upgrade() {
    const B = World.buildings;
    const swap = (old, neu) => { old.children.forEach(c => { c.visible = false; }); old.add(neu); };
    const h = house(7, 5.6, 3.1, 'plaster', '#f0dfbb', '#b4503a');
    const c = B.house.userData.chimney;
    box(h, tm('stone', '#a4644c', 1, 2), c.x, c.y - 1.3, c.z, 0.75, 2.4, 0.75); box(h, '#5b554e', c.x, c.y - 0.05, c.z, 0.95, 0.18, 0.95);
    box(h, tm('plank', '#9a6c43', 3, 1), 0, 0.2, 3.5, 4.4, 0.18, 1.4);
    for (const x of [-2, 2]) cyl(h, '#f3ead6', x, 1.45, 4.05, 0.09, 2.4);
    box(h, tm('tile', '#8f3f30', 3, 1), 0, 2.75, 3.55, 4.8, 0.12, 1.6).rotation.x = 0.25;
    swap(B.house, h);
    swap(B.barn, house(8, 7, 3.4, 'plank', '#a63a2e', '#4d5666', true));
    swap(B.coop, house(2.7, 2.3, 1.7, 'plank', '#c8875a', '#7a5a44'));
  }
  /* ---- 大型設備: 6つそれぞれ違うシルエット ---- */
  const glossy = c => mat(c, { roughness: 0.35, flatShading: false });
  const sph = (g, c, x, y, z, r, sy) => { const m = add(g, new THREE.SphereGeometry(r, 24, 18), glossy(c), x, y, z); m.scale.y = sy || 1; return m; };
  const tube = (g, c, x, y, z, rt, h, rb) => add(g, new THREE.CylinderGeometry(rt, rb === undefined ? rt : rb, h, 24), glossy(c), x, y, z);
  const cone = (g, c, x, y, z, r, h) => add(g, new THREE.ConeGeometry(r, h, 20), glossy(c), x, y, z);
  const hoop = (g, c, y, r, t) => ring(g, glossy(c), 0, y, 0, r, t || 0.09, 1);
  const door = (g, z, y) => { box(g, '#fff2cf', 0, y || 0.95, z, 1.0, 1.35, 0.1); box(g, '#8a4b24', 0, (y || 0.95) - 0.05, z + 0.07, 0.8, 1.2, 0.08); ball(g, '#ffd54a', 0.24, y || 0.95, z + 0.14, 0.07); };
  const turnip = (g, x, y, z, r) => { sph(g, '#fff6f2', x, y, z, r, 0.9); sph(g, '#c44f9b', x, y + r * 0.35, z, r * 0.86, 0.65); for (const a of [-0.5, 0, 0.5]) sph(g, '#4fae3c', x + a * r, y + r * 1.25, z, r * 0.24, 2.2).rotation.z = -a; };
  const berry = (g, x, y, z, r) => { const m = cone(g, '#e8263f', x, y, z, r, r * 1.6); m.rotation.x = Math.PI; sph(g, '#e8263f', x, y + r * 0.7, z, r, 0.6); for (let i = 0; i < 6; i++) sph(g, '#3fa03a', x + Math.cos(i) * r * 0.5, y + r * 1.25, z + Math.sin(i) * r * 0.5, r * 0.28, 0.35); for (let i = 0; i < 9; i++) ball(g, '#ffe27a', x + Math.sin(i * 0.9) * r * 0.75, y + (i % 3) * r * 0.3, z + Math.abs(Math.cos(i * 0.9)) * r * 0.75, r * 0.07); };
  const DESIGN = [
    g => { /* 製粉機: 風車の塔 */
      tube(g, '#f3e6c4', 0, 1.9, -0.4, 1.0, 3.4, 1.5); cone(g, '#d8452f', 0, 4.3, -0.4, 1.35, 1.5); hoop(g, '#8a5a36', 0.5, 0); door(g, 1.02);
      const w = new THREE.Group(); w.position.set(0, 3.2, 0.95); g.add(w);
      for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; w.add(a); box(a, '#8a5a36', 0, 1.1, 0, 0.12, 2.2, 0.1); box(a, ['#ffffff', '#ffcf3f'][i % 2], 0.32, 1.35, 0, 0.52, 1.6, 0.05); }
      sph(w, '#d8452f', 0, 0, 0.1, 0.24); spin.push({ o: w, axis: 'z', speed: 0.9 });
      for (const [x, z] of [[1.5, 0.9], [2.0, 0.4], [1.75, 0.65]]) { sph(g, '#efe0bd', x, 0.6, z, 0.36, 1.25); hoop(g, '#b0793c', 0, 0); ring(g, '#b0793c', x, 0.98, z, 0.14, 0.04, 1); }
      for (let i = 0; i < 9; i++) cone(g, '#f2bd3a', -1.9 + (i % 3) * 0.22, 0.8, 0.5 + Math.floor(i / 3) * 0.22, 0.12, 1.1).rotation.x = Math.PI;
    },
    g => { /* 漬物: 巨大な樽の工房 */
      tube(g, '#c9853f', 0, 0.95, -0.3, 1.75, 1.3, 1.45); tube(g, '#c9853f', 0, 2.25, -0.3, 1.45, 1.3, 1.75);
      for (const [y, r] of [[0.45, 1.5], [1.6, 1.78], [2.8, 1.5]]) ring(g, glossy('#3d6fb5'), 0, y, -0.3, r, 0.1, 1);
      tube(g, '#8fd05a', 0, 3.02, -0.3, 1.5, 0.2); turnip(g, 0, 3.9, -0.3, 0.85); door(g, 1.45);
      for (const x of [-2, 2]) { box(g, '#a9713a', x, 0.55, 0.9, 0.9, 0.55, 0.8); turnip(g, x - 0.2, 1.0, 0.9, 0.26); turnip(g, x + 0.22, 0.98, 1.05, 0.24); }
    },
    g => { /* マヨ: 大きなたまごの家 */
      sph(g, '#fffaf0', 0, 1.9, -0.4, 1.6, 1.3); tube(g, '#ffc928', 0, 0.55, -0.4, 1.55, 0.6, 1.7); hoop(g, '#ff8a3d', 0, 0); ring(g, glossy('#ff8a3d'), 0, 2.1, -0.4, 1.62, 0.1, 1); door(g, 1.3);
      for (const x of [-0.7, 0.7]) { sph(g, '#7fd0f5', x, 2.65, 1.0, 0.27); ring(g, glossy('#ffc928'), x, 2.65, 1.22, 0.3, 0.06); }
      tube(g, '#ffe680', 2.05, 1.15, 0.4, 0.42, 1.5, 0.55); tube(g, '#e8333f', 2.05, 2.05, 0.4, 0.16, 0.35, 0.3); box(g, '#e8333f', 2.05, 1.15, 0.92, 0.55, 0.45, 0.05);
      for (const [x, z] of [[-1.9, 1.0], [-2.25, 0.3]]) { sph(g, '#ffd83a', x, 0.55, z, 0.3); sph(g, '#ffd83a', x, 0.95, z + 0.08, 0.2); cone(g, '#ff8a1e', x, 0.93, z + 0.3, 0.07, 0.18).rotation.x = Math.PI / 2; }
    },
    g => { /* ジャム: 巨大ジャム瓶といちご */
      add(g, new THREE.CylinderGeometry(1.55, 1.55, 2.5, 28), mat('#e0314f', { roughness: 0.15, metalness: 0.2, flatShading: false }), 0, 1.55, -0.4);
      tube(g, '#fff3d0', 0, 1.75, -0.4, 1.58, 0.9); tube(g, '#ff5d73', 0, 2.95, -0.4, 1.68, 0.4); for (let i = 0; i < 14; i++) sph(g, i % 2 ? '#ffffff' : '#ff5d73', Math.cos(i * 0.449) * 1.65, 2.75, -0.4 + Math.sin(i * 0.449) * 1.65, 0.24, 0.8);
      berry(g, 0, 3.75, -0.4, 0.75); door(g, 1.2);
      tube(g, '#d9822f', 2.15, 0.9, 0.6, 0.65, 0.75, 0.5); tube(g, '#c2183a', 2.15, 1.29, 0.6, 0.6, 0.04);
      flames.push(sph(g, '#ff9a1e', 2.15, 0.45, 1.05, 0.22));
      for (let i = 0; i < 5; i++) bubbles.push({ o: sph(g, '#ff6b81', 2.15 + Math.sin(i * 2.4) * 0.35, 1.34, 0.6 + Math.cos(i * 2.4) * 0.35, 0.1), p: i, y: 1.3 });
      berry(g, -2.0, 0.85, 0.8, 0.4); berry(g, -2.4, 0.65, 0.2, 0.28);
    },
    g => { /* チーズ: 三角チーズの館 */
      const s = new THREE.Shape(); s.moveTo(-1.9, 0); s.lineTo(1.9, 0); s.lineTo(1.9, 2.9); s.lineTo(-1.9, 1.3);
      add(g, new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }), glossy('#ffc21f'), 0, 0.3, -1.3);
      for (const [x, y, r] of [[-1.25, 0.75, 0.22], [1.2, 1.9, 0.34], [1.35, 0.7, 0.18], [0.35, 1.9, 0.2], [-0.8, 1.45, 0.14]]) sph(g, '#e09000', x, y, 0.6, r).scale.z = 0.25;
      const roof = box(g, '#2f7fd0', 0, 2.58, -0.4, 4.35, 0.2, 2.3); roof.rotation.z = Math.atan2(1.6, 3.8); door(g, 0.68);
      for (const x of [-2.3, 2.3]) { tube(g, '#dfe6ee', x, 0.85, 0.7, 0.34, 1.0, 0.4); tube(g, '#3d6fb5', x, 1.45, 0.7, 0.22, 0.2); }
      for (let i = 0; i < 3; i++) tube(g, '#ffd95c', -1.3, 0.45 + i * 0.27, 1.45, 0.5 - i * 0.06, 0.24);
    },
    g => { /* 毛糸: 巨大な毛糸玉の工房 */
      sph(g, '#e95f9b', 0, 1.85, -0.4, 1.65); for (let i = 0; i < 9; i++) ring(g, glossy(i % 2 ? '#ff9cc4' : '#c73f7c'), 0, 1.85, -0.4, 1.66, 0.07).rotation.set(i * 0.7, i * 0.45, 0);
      for (const s of [-1, 1]) { const n = tube(g, '#3fc7c0', s * 0.55, 3.9, -0.5, 0.09, 2.4); n.rotation.z = -s * 0.55; sph(g, '#ffd23f', s * 1.18, 4.92, -0.5, 0.22); }
      door(g, 1.3); wheel(g, '#a8632c', 2.15, 1.2, 0.7, 0.8, 1.8); box(g, '#a8632c', 2.15, 0.5, 0.7, 1.2, 0.2, 0.45);
      for (const x of [-2.6, -1.5]) box(g, '#a8632c', x, 1.1, 0.8, 0.1, 1.8, 0.1);
      box(g, '#a8632c', -2.05, 2.0, 0.8, 1.2, 0.08, 0.08); ['#ffd23f', '#5aa9ff', '#8fd05a'].forEach((c, i) => { box(g, c, -2.4 + i * 0.36, 1.55, 0.8, 0.3, 0.85, 0.07); sph(g, c, -2.4 + i * 0.36, 0.6, 1.4, 0.26); });
    }
  ];
  function machine(n, name) {
    const g = new THREE.Group(), main = ['#ffcf3f', '#8fd05a', '#ff9a3d', '#ff5d73', '#4aa8ff', '#c77dff'][n];
    tube(g, '#d9cdb4', 0, 0.1, 0, 2.75, 0.2, 2.85); hoop(g, main, 0.22, 2.7, 0.08);
    DESIGN[n](g);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = Math.cos(a) * 2.6, z = Math.sin(a) * 2.6; if (z > 1.5 && Math.abs(x) < 1.2) continue; sph(g, '#46a23c', x, 0.3, z, 0.2, 0.8); ball(g, ['#ff5d8f', '#ffe14d', '#ffffff', '#b77dff'][i % 4], x, 0.5, z, 0.11); }
    for (const x of [-1.6, 1.6]) { tube(g, '#fff3d0', x, 1.4, 2.1, 0.07, 2.4); lamps.push(sph(g, new THREE.Color(main).getStyle(), x, 2.7, 2.1, 0.16)); }
    for (let i = 0; i < 9; i++) { const f = cone(g, ['#ff4d6d', '#ffd23f', '#3fc7c0'][i % 3], -1.44 + i * 0.36, 2.35 - Math.sin(i / 8 * Math.PI) * 0.25, 2.1, 0.13, 0.3); f.rotation.x = Math.PI; }
    sign(g, name);
    g.scale.setScalar(0.95);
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
  return { machine, ranch, upgrade };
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
    if (!ranchDeco && World.buildings) { ranchDeco = Gfx.ranch(); World.scene.add(ranchDeco); Gfx.upgrade(); }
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

/* ---- 写実化: 素材の質感・凹凸、空の映り込み、小石や下草、画面の周辺減光 ---- */
(function () {
  const NOISE = `varying vec3 vRPos;
float rh3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float rn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(rh3(i),rh3(i+vec3(1,0,0)),f.x), mix(rh3(i+vec3(0,1,0)),rh3(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(rh3(i+vec3(0,0,1)),rh3(i+vec3(1,0,1)),f.x), mix(rh3(i+vec3(0,1,1)),rh3(i+vec3(1,1,1)),f.x), f.y), f.z); }`;
  function enhance(mat, bump) {
    if (!mat.isMeshStandardMaterial || mat.userData.real) return;
    mat.userData.real = true;
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r);
      sh.vertexShader = 'varying vec3 vRPos;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vRPos = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vRPos = position;
        #endif`);
      let f = NOISE + '\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float rFade = 1.0 - smoothstep(35.0, 110.0, length(vViewPosition));
        float rBig = rn(vRPos*0.35), rMid = rn(vRPos*2.3), rFine = rn(vRPos*11.0);
        diffuseColor.rgb *= 1.0 + (rBig-0.5)*0.24 + ((rMid-0.5)*0.22 + (rFine-0.5)*0.18)*rFade;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.07, 1.0, 0.9), smoothstep(0.55, 0.85, rn(vRPos*0.13)));`);
      if (bump) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float h = (rn(vRPos*5.0) + rn(vRPos*14.0)*0.4) * (1.0 - smoothstep(20.0, 60.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det)*normal - sign(det)*(dFdx(h)*r1 + dFdy(h)*r2)*0.09);
        }`);
      sh.fragmentShader = f;
    };
    mat.customProgramCacheKey = () => key + (bump ? '|realB' : '|real');
    mat.envMapIntensity = 0.3;
    mat.needsUpdate = true;
  }
  function environment() {
    const sky = new THREE.Scene(), c = document.createElement('canvas'); c.width = 16; c.height = 128;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#5f8fd0'); g.addColorStop(0.48, '#e8f1f8'); g.addColorStop(0.52, '#8a8f5c'); g.addColorStop(1, '#3d3a26');
    x.fillStyle = g; x.fillRect(0, 0, 16, 128);
    sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(World.renderer);
    World.scene.environment = pm.fromScene(sky, 0.04).texture; pm.dispose();
  }
  function clutter() {
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    function scatter(geo, colors, n, size, flat, lift) {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), n);
      let i = 0, guard = 0, cx = 0, cz = 0;
      while (i < n && guard++ < n * 10) {
        if (i % 6 === 0 || guard % 9 === 0) { const a = r() * Math.PI * 2, d = 14 + Math.sqrt(r()) * 46; cx = Math.cos(a) * d; cz = Math.sin(a) * d; }
        const x = cx + (r() - 0.5) * 2.4, z = cz + (r() - 0.5) * 2.4;
        if (World.blocked(x, z, 0.2) || World.H(x, z) < 0) continue;
        const k = size * (0.5 + r());
        e.set(flat ? -Math.PI / 2 + (r() - 0.5) * 0.4 : r() * 3, flat ? 0 : r() * 3, r() * 6); q.setFromEuler(e);
        m.compose(p.set(x, World.H(x, z) + lift, z), q, s.set(k, flat ? k : k * 0.6, k));
        mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(colors[Math.floor(r() * colors.length)])); i++;
      }
      mesh.count = i; mesh.receiveShadow = true; mesh.castShadow = !flat; mesh.frustumCulled = false; World.scene.add(mesh);
    }
    scatter(new THREE.DodecahedronGeometry(1, 0), ['#9b958a', '#7f7a70', '#b4ab9b', '#6e675c'], 700, 0.2, false, 0.04);
    scatter(new THREE.CircleGeometry(1, 3), ['#5f8a32', '#78a43e', '#4d7a2c'], 1800, 0.22, true, 0.07);
    scatter(new THREE.CircleGeometry(1, 5), ['#a87c3c', '#8c5f2e', '#c49a4a'], 600, 0.11, true, 0.05);
  }
  let ready = false, ticks = 0;
  setInterval(() => {
    if (typeof World === 'undefined' || !World.renderer || !World.buildings) return;
    if (!ready) {
      ready = true; environment(); clutter();
      const v = document.createElement('div');
      v.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(10,20,15,.38) 100%)';
      document.getElementById('gl').insertAdjacentElement('afterend', v);
    }
    const low = World.quality === 'low', bumpOk = !low && World.renderer.capabilities.isWebGL2;
    const night = (World.env && World.env.night) || 0, scan = ticks++ % 3 === 0;
    World.scene.traverse(o => {
      if (!o.material) return;
      for (const mat of [].concat(o.material)) {
        if (scan && !low) enhance(mat, bumpOk && !o.isInstancedMesh);
        if (mat.userData.real) mat.envMapIntensity = 0.3 * (1 - night * 0.85);
      }
    });
  }, 1000);
})();
