'use strict';
/* ============================================================
   手続き型 3D モデル (2): 建物・フェンス・キャラクター・動物・自然物
   ============================================================ */
const Models = {};

function signTexture(text, bg, fg, w, h) {
  return canvasTex(w || 256, h || 128, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 ' + Math.floor(H * 0.52) + 'px "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif';
    g.fillText(text, W / 2, H / 2 + 4);
  }, true);
}
function signMesh(text, bg, fg, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg), toneMapped: false }));
  return m;
}
function meshOf(geo, mat, cast, recv) {
  const m = new THREE.Mesh(geo, mat || MAT.vc); m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m;
}

/* ------------------------------------------------------------ 母屋 */
Models.farmhouse = function () {
  const g = new THREE.Group(), b = new GeoBuilder(), w = new GeoBuilder();
  const wall = '#f2e3c2', beam = '#6e4c30', roofC = '#b84c34', roofD = '#9a3d2a', stone = '#9b978d', white = '#fffaf0';
  b.box(stone, 0, -1.4, 0, 7.6, 1.85, 6.2);
  b.box(wall, 0, 0.45, 0, 7.0, 3.1, 5.6);
  for (const x of [-3.5, 3.5]) for (const z of [-2.8, 2.8]) b.box(beam, x, 0.45, z, 0.24, 3.1, 0.24);
  for (const z of [-2.83, 2.83]) { b.box(beam, 0, 3.3, z, 7.0, 0.16, 0.14); b.box(beam, 0, 1.75, z, 7.0, 0.12, 0.12); }
  const ang = Math.atan2(2.3, 3.35), sl = Math.hypot(3.35, 2.3);
  b.add(G.box, mat4(0, 4.72, 1.7, 7.9, 0.24, sl, ang, 0, 0), roofC);
  b.add(G.box, mat4(0, 4.72, -1.7, 7.9, 0.24, sl, -ang, 0, 0), roofD);
  b.box('#8c3626', 0, 5.8, 0, 7.95, 0.18, 0.34);
  for (const sx of [-3.5, 3.5]) b.add(prismGeo(5.6, 2.3, 0.24), mat4(sx, 3.55, 0, 1, 1, 1, 0, Math.PI / 2, 0), wall);
  b.box('#8a8479', 2.1, 3.5, -1.3, 0.8, 3.0, 0.8); b.box('#4f4a44', 2.1, 6.5, -1.3, 1.0, 0.14, 1.0);
  // ドアとポーチ
  b.box('#7a4a2a', -1.3, 0.45, 2.84, 1.1, 2.1, 0.12); b.box(white, -1.3, 0.45, 2.81, 1.38, 0.1, 0.1); b.box(white, -1.3, 2.5, 2.81, 1.38, 0.14, 0.1);
  b.box(white, -1.93, 0.45, 2.81, 0.14, 2.2, 0.1); b.box(white, -0.67, 0.45, 2.81, 0.14, 2.2, 0.1); b.sph('#e5bd4d', -0.9, 1.4, 2.93, 0.06);
  b.box('#a37b52', -1.3, 0.05, 3.7, 3.2, 0.28, 1.9); b.box('#8c8a80', -1.3, -0.1, 4.9, 1.9, 0.18, 0.5);
  for (const x of [-2.8, 0.2]) b.box(beam, x, 0.3, 4.5, 0.17, 2.6, 0.17);
  b.add(G.box, mat4(-1.3, 3.0, 3.7, 3.8, 0.14, 2.3, 0.18, 0, 0), roofD);
  // 窓 (正面 3 + 側面)
  for (const x of [-3.0, 1.0, 2.6]) {
    b.box(white, x, 1.25, 2.83, 1.1, 1.3, 0.1); w.box('#cfe6f2', x, 1.35, 2.89, 0.86, 1.08, 0.05);
    b.box(white, x, 1.35, 2.93, 0.06, 1.08, 0.05); b.box(white, x, 1.85, 2.93, 0.86, 0.06, 0.05);
    b.box('#5e8f77', x - 0.7, 1.3, 2.87, 0.3, 1.2, 0.07); b.box('#5e8f77', x + 0.7, 1.3, 2.87, 0.3, 1.2, 0.07);
    b.box('#8a5f3a', x, 0.93, 3.0, 1.1, 0.2, 0.28);
    const cols = ['#ff7aa8', '#ffd24a', '#ffffff', '#b58cff'];
    for (let i = 0; i < 5; i++) b.sph(cols[i % 4], x - 0.4 + i * 0.2, 1.1, 3.02, 0.09);
  }
  for (const sx of [-3.56, 3.56]) { b.box(white, sx, 1.25, 0.2, 0.1, 1.3, 1.1); w.box('#cfe6f2', sx + Math.sign(sx) * 0.04, 1.35, 0.2, 0.05, 1.08, 0.86); }
  for (const x of [-1.7, 1.7]) { b.box(white, x, 1.25, -2.83, 1.1, 1.3, 0.1); w.box('#cfe6f2', x, 1.35, -2.89, 0.86, 1.08, 0.05); }
  g.add(meshOf(b.build())); g.add(meshOf(w.build(), MAT.window, false));
  // 看板: 屋根に隠れないよう庭先に立て、文字は板の幅に合わせて縮める
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 288;
    const x = c.getContext('2d');
    x.fillStyle = '#8a5a34'; x.fillRect(0, 0, 1024, 288);
    x.fillStyle = '#f6ead0'; x.fillRect(28, 28, 968, 232);
    x.strokeStyle = '#5e8f77'; x.lineWidth = 10; x.strokeRect(48, 48, 928, 192);
    let fs = 130; do { x.font = 'bold ' + fs + 'px "Hiragino Mincho ProN", serif'; fs -= 4; } while (x.measureText('やすらぎ農園').width > 850);
    x.fillStyle = '#3f2a18'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('やすらぎ農園', 512, 150);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const wood = new THREE.MeshStandardMaterial({ color: '#6b4429', roughness: 0.9 });
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.2 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 0.12), [wood, wood, wood, wood, face, wood]);
    board.position.set(-3.4, 1.35, 5.4); board.castShadow = true; g.add(board);
    for (const dx of [-1.2, 1.2]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.9, 8), wood); post.position.set(-3.4 + dx, 0.85, 5.32); post.castShadow = true; g.add(post); }
  }
  g.userData.chimney = new THREE.Vector3(2.1, 6.6, -1.3);
  g.userData.radius = 5.5;
  return g;
};

/* ------------------------------------------------------------ 納屋 + サイロ */
Models.barn = function () {
  const g = new THREE.Group(), b = new GeoBuilder(), w = new GeoBuilder();
  const red = '#a8372e', redD = '#8a2a24', white = '#f7efe2', roof = '#59606a';
  b.box('#8f8b82', 0, -1.4, 0, 7.6, 1.6, 8.6);
  b.box(red, 0, 0.2, 0, 7.0, 3.4, 8.0);
  for (const x of [-3.5, 3.5]) for (const z of [-4, 4]) b.box(white, x, 0.2, z, 0.2, 3.4, 0.2);
  b.box(white, 0, 3.52, 4.02, 7.1, 0.16, 0.14);
  const ang = Math.atan2(2.8, 4.0), sl = Math.hypot(4.0, 2.8);
  b.add(G.box, mat4(-2.0, 4.95, 0, sl, 0.26, 8.8, 0, 0, ang), roof);
  b.add(G.box, mat4(2.0, 4.95, 0, sl, 0.26, 8.8, 0, 0, -ang), roof);
  b.box('#444a53', 0, 6.3, 0, 0.5, 0.2, 8.9);
  for (const sz of [-4, 4]) b.add(prismGeo(7.0, 2.8, 0.3), mat4(0, 3.6, sz, 1, 1, 1, 0, 0, 0), red);
  // 扉
  b.box(redD, -1.0, 0.2, 4.03, 1.9, 3.0, 0.12); b.box(redD, 1.0, 0.2, 4.03, 1.9, 3.0, 0.12);
  for (const x of [-1.0, 1.0]) {
    b.box(white, x, 0.2, 4.1, 2.04, 0.1, 0.08); b.box(white, x, 3.1, 4.1, 2.04, 0.1, 0.08); b.box(white, x - 1.0, 0.2, 4.1, 0.1, 3.0, 0.08); b.box(white, x + 1.0, 0.2, 4.1, 0.1, 3.0, 0.08);
    b.add(G.box, mat4(x, 1.7, 4.12, 2.9, 0.1, 0.06, 0, 0, 0.82), white); b.add(G.box, mat4(x, 1.7, 4.12, 2.9, 0.1, 0.06, 0, 0, -0.82), white);
  }
  b.box(white, 0, 4.15, 4.2, 1.3, 1.3, 0.1); b.box('#5a1f1b', 0, 4.25, 4.26, 1.1, 1.1, 0.06);
  b.box('#e0c070', -0.4, 4.25, 4.3, 0.18, 0.18, 0.1); b.box('#d5b45c', 0.35, 4.4, 4.3, 0.22, 0.2, 0.1);
  for (const sx of [-3.5, 3.5]) for (const z of [-1.8, 1.8]) { b.box(white, sx, 1.7, z, 0.1, 1.1, 1.0); w.box('#bcd2dc', sx + Math.sign(sx) * 0.04, 1.75, z, 0.05, 0.9, 0.8); }
  // 干し草
  b.cyl('#d9b95c', 4.9, 0, 3.2, 0.7, 0.9, 0, 0, Math.PI / 2); b.cyl('#cfae52', 5.0, 0, 2.2, 0.7, 0.9, 0, 0, Math.PI / 2); b.cyl('#d9b95c', 4.9, 0.0, 1.1, 0.7, 0.9, 0, 0, Math.PI / 2);
  // サイロ
  b.cyl('#cfd5da', 5.6, -0.2, -2.4, 1.5, 7.4); for (let i = 0; i < 5; i++) b.cyl('#aab2b9', 5.6, 0.8 + i * 1.35, -2.4, 1.53, 0.1);
  b.sph('#b9c1c8', 5.6, 7.2, -2.4, 1.5, 1.0, 1.5); b.cyl('#8a929a', 5.6, 8.1, -2.4, 0.12, 0.35);
  g.add(meshOf(b.build())); g.add(meshOf(w.build(), MAT.window, false));
  const sign = signMesh('倉庫', '#7a2822', '#fffaf0', 1.5, 0.6); sign.position.set(0, 3.95, 4.38); g.add(sign);
  g.userData.radius = 6;
  return g;
};

/* ------------------------------------------------------------ 風車 */
Models.windmill = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  b.cylT('#e9dcc0', 0, -0.5, 0, 1.3, 2.1, 6.5, 14); b.cylT('#c9b896', 0, 5.9, 0, 1.5, 1.4, 0.18, 14);
  b.cone('#7a5232', 0, 6.05, 0, 1.75, 2.0); b.sph('#5e4026', 0, 8.1, 0, 0.16);
  b.box('#6b4a2d', 0, -0.5, 2.0, 1.1, 2.3, 0.25); b.sph('#e5bd4d', 0.3, 0.7, 2.14, 0.06);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; b.box('#6b4a2d', Math.cos(a) * 1.5, 3.2 + i * 0.5, Math.sin(a) * 1.5, 0.5, 0.7, 0.2, -a); }
  g.add(meshOf(b.build()));
  const sb = new GeoBuilder();
  sb.cyl('#6b4a2d', 0, 0, 0, 0.3, 0.7, Math.PI / 2, 0, 0);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const arm = new THREE.Matrix4().makeRotationZ(a);
    const place = (geo, x, y, z, sx, sy, sz, col) => sb.add(geo, arm.clone().multiply(mat4(x, y, z, sx, sy, sz, 0, 0, 0)), col);
    place(G.box, 0, 2.7, 0, 0.18, 5.4, 0.14, '#7a5232');
    place(G.box, 0.62, 3.2, 0.02, 1.0, 3.6, 0.05, '#f3ead6');
    for (let i = 0; i < 5; i++) place(G.box, 0.62, 1.6 + i * 0.7, 0.05, 1.04, 0.07, 0.06, '#7a5232');
    place(G.box, 0.12, 3.2, 0.04, 0.06, 3.7, 0.05, '#7a5232');
  }
  const blades = meshOf(sb.build()); blades.position.set(0, 5.3, 2.05); g.add(blades);
  g.userData.blades = blades; g.userData.radius = 3.2;
  return g;
};

/* ------------------------------------------------------------ 鶏小屋 */
Models.coop = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  b.box('#8f8b82', 0, -0.5, 0, 3.0, 0.7, 2.6);
  b.box('#c9744f', 0, 0.2, 0, 2.7, 1.8, 2.3);
  b.box('#fff3e0', -1.35, 0.2, 1.15, 0.12, 1.8, 0.12); b.box('#fff3e0', 1.35, 0.2, 1.15, 0.12, 1.8, 0.12);
  const ang = Math.atan2(1.0, 1.5), sl = Math.hypot(1.5, 1.0);
  b.add(G.box, mat4(0, 2.55, 0.75, 3.1, 0.14, sl, ang, 0, 0), '#6f5a47'); b.add(G.box, mat4(0, 2.55, -0.75, 3.1, 0.14, sl, -ang, 0, 0), '#5f4c3b');
  for (const sx of [-1.35, 1.35]) b.add(prismGeo(2.3, 1.0, 0.16), mat4(sx, 2.0, 0, 1, 1, 1, 0, Math.PI / 2, 0), '#c9744f');
  b.box('#3b2a1c', 0.45, 0.2, 1.17, 0.7, 0.85, 0.1);
  b.add(G.box, mat4(0.45, -0.1, 1.9, 0.5, 0.07, 1.4, -0.4, 0, 0), '#a37b52');
  b.box('#fff3e0', -0.5, 1.0, 1.17, 0.7, 0.6, 0.1); b.box('#9fd0e0', -0.5, 1.05, 1.2, 0.54, 0.46, 0.05);
  b.box('#a37b52', -1.9, 0, 0.3, 0.9, 0.3, 0.7); b.cyl('#e3c274', -1.9, 0.3, 0.3, 0.3, 0.12);
  g.add(meshOf(b.build())); g.userData.radius = 2.5;
  return g;
};

/* ------------------------------------------------------------ 家畜小屋 (放牧地) */
Models.shelter = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  for (const x of [-2.4, 2.4]) for (const z of [-1.6, 1.6]) b.box('#7a5636', x, 0, z, 0.22, 2.6, 0.22);
  b.box('#8a6340', 0, 0, -1.7, 5.0, 2.3, 0.14);
  const ang = Math.atan2(0.9, 1.8), sl = Math.hypot(1.8, 0.9);
  b.add(G.box, mat4(0, 2.95, 0, 5.6, 0.16, 3.9, 0.0, 0, 0).multiply(new THREE.Matrix4().makeRotationX(0.22)), '#7a6a58');
  b.cyl('#d9b95c', -1.2, 0, -0.9, 0.5, 1.0, 0, 0, Math.PI / 2); b.cyl('#cfae52', -0.9, 0.0, 0.2, 0.5, 1.0, 0, 0, Math.PI / 2); b.cyl('#d9b95c', -1.2, 0.5, -0.4, 0.5, 1.0, 0, 0, Math.PI / 2);
  b.box('#a37b52', 1.4, 0, 0.6, 1.6, 0.35, 0.5); b.box('#4b8cb5', 1.4, 0.3, 0.6, 1.4, 0.05, 0.36);
  g.add(meshOf(b.build())); g.userData.radius = 3;
  return g;
};

/* ------------------------------------------------------------ 直売所 */
Models.market = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  const wood = '#a37b52', woodD = '#7a5636';
  for (const x of [-2.4, 2.4]) { b.box(woodD, x, 0, -1.2, 0.2, 3.2, 0.2); b.box(woodD, x, 0, 1.2, 0.2, 2.5, 0.2); }
  b.box(wood, 0, 0.9, 0.9, 5.0, 0.12, 1.2); b.box(woodD, 0, 0, 1.4, 4.9, 0.9, 0.2); b.box(woodD, 0, 0, 0.5, 4.9, 0.9, 0.12);
  b.box('#8a6340', 0, 0, -1.2, 5.0, 3.0, 0.1);
  for (let i = 0; i < 10; i++) b.add(G.box, mat4(-2.25 + i * 0.5, 3.2 - 0.15 * 0, 0.1, 0.5, 0.1, 3.5, 0.28, 0, 0), i % 2 ? '#f8f1e4' : '#e5533d');
  for (let i = 0; i < 10; i++) b.add(G.box, mat4(-2.25 + i * 0.5, 2.43, 1.75, 0.5, 0.2, 0.06, 0.28, 0, 0), i % 2 ? '#f8f1e4' : '#e5533d');
  // 品物
  const items = [['#e5432d', 0.14], ['#f2842c', 0.15], ['#6bb04a', 0.15], ['#f6d445', 0.13], ['#ee8a24', 0.19], ['#a65fc4', 0.14]];
  const r = rng(3);
  for (const [i, x] of [[0, -1.7], [1, -0.55], [2, 0.6], [3, 1.75]]) {
    b.box('#c79a5b', x, 1.02, 0.9, 0.95, 0.22, 0.8);
    for (let k = 0; k < 7; k++) { const it = items[(i * 2 + k) % items.length]; b.sph(it[0], x - 0.3 + (k % 4) * 0.2, 1.3, 0.7 + Math.floor(k / 4) * 0.28, it[1]); }
  }
  b.box('#c79a5b', -2.2, 0, 2.1, 0.8, 0.5, 0.6); b.sph('#ee8a24', -2.3, 0.62, 2.1, 0.2); b.sph('#ee8a24', -2.05, 0.6, 2.15, 0.18);
  b.box('#c79a5b', 2.2, 0, 2.1, 0.8, 0.5, 0.6); b.sph('#e5432d', 2.15, 0.62, 2.1, 0.17); b.sph('#e5432d', 2.35, 0.6, 2.05, 0.16);
  g.add(meshOf(b.build()));
  const sign = signMesh('市場', '#c8483a', '#fffaf0', 1.6, 0.7); sign.position.set(0, 3.55, 1.0); sign.rotation.x = 0.2; g.add(sign);
  g.userData.radius = 4;
  g.userData.postTops = [new THREE.Vector3(-2.4, 3.2, 1.2), new THREE.Vector3(2.4, 3.2, 1.2)];
  return g;
};

/* ------------------------------------------------------------ 注文掲示板 */
Models.board = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  for (const x of [-1.1, 1.1]) b.box('#6b4a2d', x, 0, 0, 0.18, 2.6, 0.18);
  b.box('#a37b52', 0, 1.0, 0.02, 2.7, 1.5, 0.12); b.box('#7a5636', 0, 2.4, 0, 2.9, 0.12, 0.5); b.box('#7a5636', 0, 2.52, 0, 2.5, 0.1, 0.4);
  const paps = [['#fffaf0', -0.7, 1.55], ['#ffe9a8', 0.0, 1.6], ['#d9f0d6', 0.7, 1.5], ['#ffd9d0', -0.4, 1.05], ['#fffaf0', 0.45, 1.1]];
  paps.forEach((p, i) => { b.box(p[0], p[1], p[2] - 0.3, 0.12, 0.5, 0.42, 0.04, 0.1 * (i - 2)); b.sph('#d84a3a', p[1], p[2] + 0.05, 0.14, 0.03); });
  g.add(meshOf(b.build()));
  const s = signMesh('ちゅうもん', '#5e8f77', '#fffaf0', 1.7, 0.5); s.position.set(0, 2.02, 0.1); g.add(s);
  g.userData.radius = 1.8;
  return g;
};

/* ------------------------------------------------------------ 井戸 */
Models.well = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  b.cyl('#9b978d', 0, -0.3, 0, 0.95, 1.2); b.cyl('#4d7aa3', 0, 0.55, 0, 0.7, 0.05);
  for (const x of [-0.95, 0.95]) b.box('#6b4a2d', x, 0.5, 0, 0.14, 2.0, 0.14);
  b.box('#6b4a2d', 0, 1.9, 0, 2.2, 0.1, 0.1);
  const ang = 0.7; b.add(G.box, mat4(-0.55, 2.55, 0, 1.4, 0.1, 1.7, 0, 0, ang), '#9a3d2a'); b.add(G.box, mat4(0.55, 2.55, 0, 1.4, 0.1, 1.7, 0, 0, -ang), '#b84c34');
  b.cyl('#a37b52', 0, 1.6, 0, 0.06, 0.3, 0, 0, Math.PI / 2); b.cyl('#b79055', 0.0, 1.0, 0.0, 0.015, 0.8); b.cylT('#7a5636', 0, 0.55, 0, 0.17, 0.13, 0.26);
  g.add(meshOf(b.build())); g.userData.radius = 1.2;
  return g;
};

/* ------------------------------------------------------------ 看板つき東屋風の小さな桟橋 */
Models.dock = function () {
  const g = new THREE.Group(), b = new GeoBuilder();
  for (let i = 0; i < 7; i++) b.box(i % 2 ? '#a37b52' : '#b08558', 0, 0, i * 0.45, 1.5, 0.1, 0.4);
  for (const z of [0.2, 1.5, 2.8]) for (const x of [-0.7, 0.7]) b.box('#6b4a2d', x, -0.8, z, 0.12, 1.1, 0.12);
  g.add(meshOf(b.build())); return g;
};

/* ------------------------------------------------------------ フェンス */
Models.fence = function (segs, gates) {
  const b = new GeoBuilder(), post = '#8f6b44', rail = '#b08558';
  for (const s of segs) {
    const [x1, z1, x2, z2] = s, dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const n = Math.max(1, Math.round(len / 2)), yaw = Math.atan2(-dz, dx);
    for (let i = 0; i <= n; i++) { const t = i / n; b.box(post, x1 + dx * t, 0, z1 + dz * t, 0.16, 1.05, 0.16); b.cone(post, x1 + dx * t, 1.05, z1 + dz * t, 0.1, 0.12, true); }
    for (const y of [0.35, 0.72]) b.box(rail, x1 + dx / 2, y, z1 + dz / 2, len, 0.1, 0.07, yaw);
  }
  return meshOf(b.build());
};

/* ------------------------------------------------------------ 万国旗 */
Models.bunting = function (a, c, sag, count) {
  const b = new GeoBuilder(), cols = ['#e5533d', '#f6c445', '#5aa8d6', '#7cc65f', '#f08ab0', '#ffffff'];
  const dir = new THREE.Vector3().subVectors(c, a), len = dir.length(), yaw = Math.atan2(-dir.z, dir.x);
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, p = new THREE.Vector3().lerpVectors(a, c, t); p.y -= Math.sin(t * Math.PI) * sag;
    b.add(G.sphLow, mat4(p.x, p.y, p.z, 0.04, 0.04, 0.04, 0, 0, 0), '#3b2a1c');
  }
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, p = new THREE.Vector3().lerpVectors(a, c, t); p.y -= Math.sin(t * Math.PI) * sag;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.5, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    b.add(tri, mat4(p.x, p.y, p.z, 1, 1, 1, 0, yaw, 0), cols[i % cols.length]);
    const tri2 = tri.clone(); tri2.attributes.normal.array.fill(0); for (let k = 2; k < 9; k += 3) tri2.attributes.normal.array[k] = -1;
    b.add(tri2, mat4(p.x, p.y, p.z, 1, 1, 1, 0, yaw + Math.PI, 0).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)), cols[i % cols.length]);
  }
  const m = meshOf(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), true, false);
  return m;
};

/* ------------------------------------------------------------ キャラクター */
Models.character = function (o) {
  o = Object.assign({ shirt: '#5e9bd0', pants: '#6a5a8a', skin: '#f2d3a8', hair: '#4a3223', hat: true, hatCol: '#e8cb83', ribbon: '#c84a3a', long: false }, o || {});
  const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot);
  const mk = (geo, parent, x, y, z) => { const m = meshOf(geo); m.position.set(x, y, z); parent.add(m); return m; };
  // 胴 + 頭
  const t = new GeoBuilder();
  t.box(o.shirt, 0, 0.62, 0, 0.5, 0.62, 0.3); t.box('#6b4a2d', 0, 0.62, 0, 0.52, 0.07, 0.32);
  t.sph(o.skin, 0, 1.46, 0, 0.25, 0.25, 0.24);
  t.sph(o.hair, 0, 1.52, -0.03, 0.27, 0.24, 0.26);
  if (o.long) { t.box(o.hair, 0, 0.98, -0.2, 0.46, 0.5, 0.12); }
  t.sph('#2b2118', -0.09, 1.45, 0.21, 0.035, 0.045, 0.02); t.sph('#2b2118', 0.09, 1.45, 0.21, 0.035, 0.045, 0.02);
  t.sph('#f0a090', -0.15, 1.38, 0.19, 0.04, 0.025, 0.015); t.sph('#f0a090', 0.15, 1.38, 0.19, 0.04, 0.025, 0.015);
  if (o.hat) {
    t.cyl(o.hatCol, 0, 1.63, 0, 0.5, 0.04); t.cylT(o.hatCol, 0, 1.65, 0, 0.2, 0.27, 0.2); t.sph(o.hatCol, 0, 1.85, 0, 0.2, 0.06, 0.2); t.cyl(o.ribbon, 0, 1.66, 0, 0.275, 0.06);
  }
  const body = mk(t.build(), pivot, 0, 0, 0);
  const legGeo = () => { const l = new GeoBuilder(); l.cylT(o.pants, 0, -0.62, 0, 0.085, 0.075, 0.58); l.box('#4a3a2a', 0, -0.64, 0.04, 0.17, 0.12, 0.26); return l.build(); };
  const legL = mk(legGeo(), pivot, -0.12, 0.62, 0), legR = mk(legGeo(), pivot, 0.12, 0.62, 0);
  const armGeo = () => { const a = new GeoBuilder(); a.cylT(o.shirt, 0, -0.45, 0, 0.07, 0.065, 0.5); a.sph(o.skin, 0, -0.5, 0, 0.075); return a.build(); };
  const armL = mk(armGeo(), pivot, -0.33, 1.18, 0), armR = mk(armGeo(), pivot, 0.33, 1.18, 0);
  const tool = new THREE.Group(); tool.position.set(0, -0.5, 0.06); armR.add(tool);
  const api = {
    root, pivot, legL, legR, armL, armR, body, tool, phase: 0, act: 0, toolName: null,
    setTool(name) {
      while (tool.children.length) tool.remove(tool.children[0]);
      api.toolName = name;
      if (!name) return;
      const m = meshOf(toolGeo(name)); const s = name === 'hoe' ? 0.78 : name === 'basket' ? 0.4 : 0.42;
      m.scale.setScalar(s);
      if (name === 'hoe') { m.position.set(0, -0.12, 0.08); m.rotation.set(0.3, 0, 0); }
      else if (name === 'basket') { m.position.set(0, -0.1, 0.22); m.rotation.set(0, 0, 0); }
      else if (name === 'rod') { m.scale.setScalar(0.8); m.position.set(0, -0.12, 0.12); m.rotation.set(1.0, 0, 0); }
      else m.position.set(0, -0.08, 0.16);
      tool.add(m);
    },
    /** 歩行・作業アニメ。moving: 0..1, dt: 秒 */
    animate(dt, moving, t) {
      api.phase += dt * (6 + moving * 6) * (moving > 0.05 ? 1 : 0);
      const sw = Math.sin(api.phase) * 0.7 * moving;
      legL.rotation.x = sw; legR.rotation.x = -sw;
      armL.rotation.x = -sw * 0.7;
      if (api.act > 0) {
        api.act = Math.max(0, api.act - dt * 2.4);
        const k = 1 - api.act;
        armR.rotation.x = -2.4 + Math.sin(k * Math.PI) * 1.6 + (k > 0.5 ? (k - 0.5) * 1.2 : 0);
        pivot.rotation.x = Math.sin(k * Math.PI) * 0.18;
      } else { armR.rotation.x = sw * 0.7; pivot.rotation.x = damp(pivot.rotation.x, 0, 10, dt); }
      pivot.position.y = Math.abs(Math.sin(api.phase)) * 0.06 * moving + (api.act > 0 ? -0.05 * Math.sin((1 - api.act) * Math.PI) : 0);
    }
  };
  root.userData.char = api;
  root.scale.setScalar(0.95);
  return api;
};

/* ------------------------------------------------------------ 動物 */
Models.chicken = function (variant) {
  const root = new THREE.Group(), b = new GeoBuilder();
  const cols = [['#fbf6ea', '#f0e6d0'], ['#b9774a', '#a8683c'], ['#3d3430', '#2e2724']][variant % 3];
  b.sph(cols[0], 0, 0.4, 0, 0.27, 0.24, 0.33);
  b.sph(cols[1], 0.2, 0.42, -0.02, 0.1, 0.17, 0.24, 0.0); b.sph(cols[1], -0.2, 0.42, -0.02, 0.1, 0.17, 0.24);
  b.sph(cols[1], 0, 0.62, -0.32, 0.1, 0.27, 0.12, 0); b.sph(cols[0], 0, 0.58, -0.3, 0.08, 0.2, 0.1);
  b.cyl('#f0a030', -0.08, 0.0, 0.0, 0.018, 0.22); b.cyl('#f0a030', 0.08, 0.0, 0.0, 0.018, 0.22);
  b.box('#f0a030', -0.08, 0, 0.05, 0.1, 0.02, 0.14); b.box('#f0a030', 0.08, 0, 0.05, 0.1, 0.02, 0.14);
  root.add(meshOf(b.build()));
  const hg = new THREE.Group(); hg.position.set(0, 0.66, 0.26);
  const h = new GeoBuilder();
  h.sph(cols[0], 0, 0.06, 0.02, 0.13); h.add(G.cone, mat4(0, 0.04, 0.17, 0.045, 0.1, 0.045, Math.PI / 2, 0, 0), '#f2a93a');
  h.sph('#d9382e', 0, 0.2, 0.0, 0.04, 0.07, 0.07); h.sph('#d9382e', 0, -0.03, 0.14, 0.035, 0.07, 0.03);
  h.sph('#1d1712', -0.09, 0.09, 0.09, 0.022); h.sph('#1d1712', 0.09, 0.09, 0.09, 0.022);
  hg.add(meshOf(h.build())); root.add(hg);
  root.userData.head = hg; root.userData.kind = 'chicken'; root.userData.hitR = 0.55;
  return root;
};
Models.sheep = function () {
  const root = new THREE.Group(), b = new GeoBuilder();
  const wool = ['#fbf8f1', '#f1ece0', '#f6f1e6'];
  [[0, 0.78, 0, 0.5, 0.45, 0.7], [0.28, 0.95, 0.15, 0.32], [-0.28, 0.95, 0.15, 0.32], [0, 1.02, -0.2, 0.36], [0.3, 0.8, -0.4, 0.3], [-0.3, 0.8, -0.4, 0.3], [0.25, 0.65, 0.4, 0.28], [-0.25, 0.65, 0.4, 0.28], [0, 0.98, 0.4, 0.3]].forEach((s, i) => b.ico(wool[i % 3], s[0], s[1], s[2], s[3], s[4] || s[3], s[5] || s[3]));
  for (const x of [-0.25, 0.25]) for (const z of [-0.38, 0.38]) { b.cyl('#3c3430', x, 0, z, 0.05, 0.5); b.box('#2a2320', x, 0, z + 0.02, 0.1, 0.05, 0.12); }
  b.sph(wool[0], 0, 0.95, -0.7, 0.18);
  root.add(meshOf(b.build()));
  const hg = new THREE.Group(); hg.position.set(0, 0.95, 0.62);
  const h = new GeoBuilder();
  h.sph('#3c3430', 0, 0, 0.12, 0.17, 0.2, 0.22); h.sph(wool[0], 0, 0.16, 0.02, 0.2, 0.1, 0.16);
  h.sph('#3c3430', -0.2, 0.04, 0.04, 0.12, 0.05, 0.07, 0.4); h.sph('#3c3430', 0.2, 0.04, 0.04, 0.12, 0.05, 0.07, -0.4);
  h.sph('#fffaf0', -0.08, 0.06, 0.3, 0.03); h.sph('#fffaf0', 0.08, 0.06, 0.3, 0.03); h.sph('#111', -0.08, 0.06, 0.32, 0.018); h.sph('#111', 0.08, 0.06, 0.32, 0.018);
  hg.add(meshOf(h.build())); root.add(hg);
  root.userData.head = hg; root.userData.kind = 'sheep'; root.userData.hitR = 0.95; root.scale.setScalar(0.95);
  return root;
};
Models.cow = function () {
  const root = new THREE.Group(), b = new GeoBuilder();
  const white = '#fbf6ee', dark = '#3a2e2a', pink = '#f2b3b3';
  b.sph(white, 0, 1.15, 0, 0.55, 0.52, 1.0); b.sph(white, 0, 1.12, 0.45, 0.52, 0.5, 0.6);
  [[0.38, 1.35, 0.2, 0.28, 0.2, 0.34], [-0.42, 1.2, -0.45, 0.22, 0.26, 0.3], [0.1, 1.6, -0.5, 0.3, 0.12, 0.3], [-0.3, 1.3, 0.55, 0.2, 0.2, 0.2], [0.5, 1.0, -0.4, 0.14, 0.3, 0.3]].forEach(s => b.sph(dark, s[0], s[1], s[2], s[3], s[4], s[5]));
  for (const x of [-0.33, 0.33]) for (const z of [-0.72, 0.62]) { b.cylT(white, x, 0.05, z, 0.12, 0.14, 0.75); b.cyl(dark, x, 0, z, 0.15, 0.12); }
  b.sph(pink, 0, 0.78, -0.55, 0.22, 0.14, 0.2); b.cyl(white, 0, 1.0, -1.0, 0.04, 0.7, 0.5, 0, 0); b.sph(dark, 0, 0.88, -1.28, 0.09, 0.15, 0.09);
  root.add(meshOf(b.build()));
  const hg = new THREE.Group(); hg.position.set(0, 1.4, 0.95);
  const h = new GeoBuilder();
  h.sph(white, 0, 0, 0.12, 0.3, 0.3, 0.38); h.sph(pink, 0, -0.1, 0.42, 0.22, 0.16, 0.14); h.sph('#a55', -0.07, -0.1, 0.55, 0.025); h.sph('#a55', 0.07, -0.1, 0.55, 0.025);
  h.sph(dark, 0.14, 0.1, 0.1, 0.17, 0.14, 0.18);
  h.sph(white, -0.34, 0.12, 0.02, 0.15, 0.07, 0.09, 0.4); h.sph(white, 0.34, 0.12, 0.02, 0.15, 0.07, 0.09, -0.4);
  h.cone('#efe4c8', -0.2, 0.22, 0.0, 0.05, 0.2); h.cone('#efe4c8', 0.2, 0.22, 0.0, 0.05, 0.2);
  h.sph('#fff', -0.15, 0.1, 0.38, 0.035); h.sph('#fff', 0.15, 0.1, 0.38, 0.035); h.sph('#111', -0.15, 0.1, 0.405, 0.02); h.sph('#111', 0.15, 0.1, 0.405, 0.02);
  hg.add(meshOf(h.build())); root.add(hg);
  root.userData.head = hg; root.userData.kind = 'cow'; root.userData.hitR = 1.3; root.scale.setScalar(0.92);
  return root;
};
Models.duck = function () {
  const root = new THREE.Group(), b = new GeoBuilder();
  b.sph('#fbf6ea', 0, 0.16, 0, 0.2, 0.15, 0.28); b.sph('#f0e6d0', 0, 0.28, -0.2, 0.1, 0.12, 0.12);
  b.sph('#f0e6d0', 0.17, 0.2, -0.02, 0.06, 0.1, 0.18); b.sph('#f0e6d0', -0.17, 0.2, -0.02, 0.06, 0.1, 0.18);
  b.cyl('#4f9a58', 0, 0.2, 0.2, 0.07, 0.2); b.sph('#2f8a5a', 0, 0.46, 0.25, 0.11); b.sph('#fff', 0, 0.36, 0.25, 0.115, 0.03, 0.115);
  b.add(G.sph, mat4(0, 0.44, 0.38, 0.06, 0.03, 0.1, 0, 0, 0), '#f2b53a'); b.sph('#111', -0.07, 0.49, 0.32, 0.016); b.sph('#111', 0.07, 0.49, 0.32, 0.016);
  root.add(meshOf(b.build())); root.userData.kind = 'duck';
  return root;
};
Models.dog = function () {
  const root = new THREE.Group(), b = new GeoBuilder();
  const fur = '#d9a066', furD = '#b97d45', white = '#fbf3e6';
  b.sph(fur, 0, 0.48, 0, 0.2, 0.2, 0.38); b.sph(white, 0, 0.4, 0.1, 0.18, 0.14, 0.26);
  const hg = new THREE.Group(); hg.position.set(0, 0.62, 0.34);
  const h = new GeoBuilder();
  h.sph(fur, 0, 0.08, 0.05, 0.16, 0.15, 0.16); h.sph(white, 0, 0.02, 0.2, 0.09, 0.07, 0.1); h.sph('#222', 0, 0.06, 0.28, 0.035, 0.03, 0.03);
  h.sph(furD, -0.14, 0.12, 0.02, 0.05, 0.12, 0.07, 0); h.sph(furD, 0.14, 0.12, 0.02, 0.05, 0.12, 0.07);
  h.sph('#111', -0.07, 0.12, 0.17, 0.02); h.sph('#111', 0.07, 0.12, 0.17, 0.02);
  hg.add(meshOf(h.build()));
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.36);
  const tb = new GeoBuilder(); tb.add(G.cone, mat4(0, 0.14, 0, 0.05, 0.3, 0.05, -0.5, 0, 0), furD); tail.add(meshOf(tb.build()));
  root.add(meshOf(b.build())); root.add(hg); root.add(tail);
  const legs = [];
  for (const x of [-0.11, 0.11]) for (const z of [-0.22, 0.24]) {
    const lb = new GeoBuilder(); lb.cylT(fur, 0, -0.34, 0, 0.045, 0.04, 0.34); lb.sph(white, 0, -0.34, 0.02, 0.055, 0.03, 0.07);
    const l = meshOf(lb.build()); l.position.set(x, 0.36, z); root.add(l); legs.push(l);
  }
  root.userData.head = hg; root.userData.tail = tail; root.userData.legs = legs; root.userData.kind = 'dog'; root.userData.hitR = 0.6;
  return root;
};
Models.bird = function () {
  const root = new THREE.Group(), b = new GeoBuilder();
  b.sph('#3b3f4a', 0, 0, 0, 0.1, 0.09, 0.22); b.sph('#3b3f4a', 0, 0.02, 0.2, 0.07); b.add(G.cone, mat4(0, 0.02, 0.3, 0.025, 0.06, 0.025, Math.PI / 2, 0, 0), '#f0a030');
  b.sph('#f4f1ea', 0, -0.04, 0.02, 0.07, 0.05, 0.14);
  root.add(meshOf(b.build(), MAT.vc, false, false));
  const wing = (s) => {
    const wb = new GeoBuilder(); wb.add(G.sph, mat4(s * 0.3, 0, 0, 0.32, 0.015, 0.12, 0, 0, 0), '#3b3f4a'); wb.add(G.sph, mat4(s * 0.55, 0, -0.03, 0.2, 0.012, 0.08, 0, 0, 0), '#2b2f38');
    const m = meshOf(wb.build(), MAT.vc, false, false); m.position.set(s * 0.06, 0.03, 0); root.add(m); return m;
  };
  root.userData.wingL = wing(-1); root.userData.wingR = wing(1);
  root.scale.setScalar(1.4);
  return root;
};
Models.butterfly = function (col) {
  const root = new THREE.Group();
  const wing = (s) => {
    const wb = new GeoBuilder(); wb.add(G.sph, mat4(s * 0.14, 0, 0.02, 0.15, 0.01, 0.12, 0, 0, 0), col); wb.add(G.sph, mat4(s * 0.1, 0, -0.1, 0.1, 0.01, 0.09, 0, 0, 0), '#fff4e0');
    const m = meshOf(wb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), false, false); root.add(m); return m;
  };
  const bb = new GeoBuilder(); bb.sph('#2b2118', 0, 0, 0, 0.025, 0.025, 0.12);
  root.add(meshOf(bb.build(), MAT.vc, false, false));
  root.userData.wingL = wing(-1); root.userData.wingR = wing(1);
  return root;
};

/* ------------------------------------------------------------ 自然物パーツ */
Models.treeParts = function () {
  const trunk = (() => { const b = new GeoBuilder(); b.cylT('#7a5636', 0, -0.2, 0, 0.17, 0.32, 3.6, 8); b.cylT('#6b4a2d', 0.2, 2.2, 0, 0.04, 0.09, 1.0, 5); const g = b.build(); g.computeBoundingSphere(); return g; })();
  const canopy = (() => {
    const b = new GeoBuilder();
    [[0, 4.5, 0, 2.2, 1.8, 2.2], [1.3, 3.8, 0.4, 1.5, 1.2, 1.5], [-1.2, 3.9, -0.5, 1.6, 1.3, 1.6], [0.2, 5.4, 0.2, 1.4, 1.1, 1.4], [0.2, 3.7, -1.3, 1.4, 1.1, 1.4], [-0.4, 3.8, 1.3, 1.3, 1.0, 1.3]].forEach(s => b.ico('#ffffff', s[0], s[1], s[2], s[3], s[4], s[5]));
    const g = b.build(); shadeByY(g, '#9aa09a', '#ffffff', 2.6, 6.4); return g;
  })();
  const pine = (() => {
    const b = new GeoBuilder();
    b.cylT('#6b4a2d', 0, -0.2, 0, 0.14, 0.25, 1.7, 6);
    [[1.0, 2.3, 1.9], [2.3, 1.9, 1.6], [3.5, 1.5, 1.4], [4.6, 1.1, 1.3]].forEach((s, i) => b.cone('#ffffff', 0, s[0], 0, s[1], s[2]));
    const g = b.build(); shadeByY(g, '#8d948d', '#ffffff', 1.0, 6.0); return g;
  })();
  const bush = (() => {
    const b = new GeoBuilder();
    [[0, 0.5, 0, 0.9, 0.7, 0.9], [0.7, 0.4, 0.2, 0.6, 0.5, 0.6], [-0.65, 0.4, -0.1, 0.65, 0.5, 0.6], [0.1, 0.4, -0.6, 0.55, 0.45, 0.55]].forEach(s => b.ico('#ffffff', s[0], s[1], s[2], s[3], s[4], s[5]));
    const g = b.build(); shadeByY(g, '#9aa09a', '#ffffff', 0, 1.2); return g;
  })();
  const rock = (() => { const b = new GeoBuilder(); b.add(G.ico, mat4(0, 0.35, 0, 0.9, 0.6, 0.75, 0.3, 0.4, 0.1), '#ffffff'); b.add(G.ico, mat4(0.7, 0.2, 0.2, 0.5, 0.35, 0.45, 0, 1, 0), '#d0d0d0'); const g = b.build(); shadeByY(g, '#9a9a96', '#ffffff', 0, 1.0); return g; })();
  return { trunk, canopy, pine, bush, rock };
};

/* 草むら 1 束: 細い三角形 3 枚を交差 */
Models.grassTuft = function () {
  const pos = [], nor = [], col = [];
  const lo = L('#3f7a34'), hi = L('#b5e06a');
  const blade = (ox, oz, yaw, h, w, lean) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pts = [[-w, 0, 0], [w, 0, 0], [lean, h, 0]];
    for (const p of pts) {
      pos.push(ox + p[0] * c + p[2] * s, p[1], oz - p[0] * s + p[2] * c);
      nor.push(0, 1, 0);
      const t = p[1] / h; col.push(lerp(lo.r, hi.r, t), lerp(lo.g, hi.g, t), lerp(lo.b, hi.b, t));
    }
  };
  const r = rng(5);
  for (let i = 0; i < 6; i++) blade((r() - 0.5) * 0.3, (r() - 0.5) * 0.3, r() * TAU, 0.55 + r() * 0.5, 0.05 + r() * 0.03, (r() - 0.5) * 0.25);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
};
Models.flowerParts = function () {
  const st = new GeoBuilder(); st.cyl('#5aa84a', 0, 0, 0, 0.012, 0.5);
  const hd = new GeoBuilder(); hd.sph('#ffffff', 0, 0.52, 0, 0.1, 0.06, 0.1); hd.sph('#ffe066', 0, 0.55, 0, 0.04, 0.03, 0.04);
  return { stem: st.build(), head: hd.build() };
};
