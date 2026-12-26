'use strict';
/* ============================================================
   手続き型 3D モデル (1): 作物・収穫物・道具・設置物
   すべて頂点カラーのマージ済みジオメトリで、外部アセット不要
   ============================================================ */
const MAT = {};
function initMaterials() {
  MAT.vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  MAT.crop = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }), 0.10, 'crop');
  MAT.glow = new THREE.MeshStandardMaterial({ color: L('#ffe2a0'), emissive: L('#ffc765'), emissiveIntensity: 0, roughness: 0.6 });
  MAT.window = new THREE.MeshStandardMaterial({ color: L('#cfe6f2'), emissive: L('#ffcf7a'), emissiveIntensity: 0, roughness: 0.25, metalness: 0.1 });
  MAT.water = new THREE.MeshStandardMaterial({ color: L('#7fc4e8'), roughness: 0.1, metalness: 0, transparent: true, opacity: 0.8 });
}

/* 三角柱 (切妻屋根の妻壁用): 底辺 w, 高さ h, 厚み d。三角形は XY 平面、奥行きは Z */
function prismGeo(w, h, d) {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

/* 親行列に子行列を掛けて追加 */
GeoBuilder.prototype.addM = function (geo, parent, local, col) {
  return this.add(geo, parent.clone().multiply(local), col);
};

/* ------------------------------------------------------------
   作物
   ------------------------------------------------------------ */
const CROP_STYLE = {
  turnip:      { leaf: '#5fae4b', leaf2: '#7cc75e', a: '#f7f1fb', b: '#a65fc4' },
  carrot:      { leaf: '#4f9f46', leaf2: '#7cc85a', a: '#f2842c' },
  daikon:      { leaf: '#58a84a', leaf2: '#88cd68', a: '#f5f7ee' },
  sweetpotato: { leaf: '#4e9a4a', leaf2: '#78be5a', a: '#a8446f' },
  wheat:       { leaf: '#86bb4e', leaf2: '#a2cf62', a: '#e3b84c' },
  tomato:      { leaf: '#4f9e44', leaf2: '#6ab653', a: '#e5432d' },
  strawberry:  { leaf: '#4c9a48', leaf2: '#6db857', a: '#e83c42' },
  pumpkin:     { leaf: '#4b9244', leaf2: '#6db657', a: '#ee8a24' },
  corn:        { leaf: '#6fae44', leaf2: '#8cc858', a: '#f3d34b' },
  sunflower:   { leaf: '#4f9a3f', leaf2: '#6fb94f', a: '#f7c31f' },
  broccoli:    { leaf: '#4a8f58', leaf2: '#63ab6d', a: '#3f8a3c' },
  watermelon:  { leaf: '#4a9547', leaf2: '#6cb55a', a: '#5aa84a' }
};

function sproutGeo(st) {
  const b = new GeoBuilder();
  b.leaf(st.leaf, 0, 0.02, 0, 0.3, 0.1, 0.95, 0.5);
  b.leaf(st.leaf2, 0, 0.02, 0, 0.26, 0.09, 1.0, 3.7);
  b.leaf(st.leaf, 0, 0.02, 0, 0.2, 0.08, 1.1, 2.1);
  return b.build();
}

function buildCrop(id, s) {
  const c = CROPS[id], st = CROP_STYLE[id], b = new GeoBuilder();
  const r = rng(id.charCodeAt(0) * 131 + id.length * 17 + s * 7);
  if (s === 0) return sproutGeo(st);
  const k = s;   // 1..3
  switch (c.fam) {
    case 'root': {
      const n = [0, 4, 6, 8][k], len = [0, 0.45, 0.72, 0.92][k];
      if (id === 'sweetpotato') {
        const m = [0, 5, 8, 11][k];
        for (let i = 0; i < m; i++) {
          const a = r() * TAU, rad = 0.12 + r() * 0.62;
          b.leaf(i % 2 ? st.leaf : st.leaf2, Math.cos(a) * rad * 0.4, 0.1 + r() * 0.12, Math.sin(a) * rad * 0.4, 0.34 + r() * 0.2, 0.2, 0.18 + r() * 0.2, a, 0.05);
        }
        if (k === 3) {
          b.sph(st.a, 0.3, 0.05, 0.12, 0.2, 0.13, 0.13, 0.5);
          b.sph(st.a, -0.25, 0.05, 0.22, 0.18, 0.12, 0.12, -0.7);
          b.sph(st.a, 0.0, 0.05, -0.3, 0.2, 0.13, 0.13, 1.9);
        }
        break;
      }
      for (let i = 0; i < n; i++) {
        const yaw = (i / n) * TAU + r() * 0.4;
        b.leaf(i % 2 ? st.leaf : st.leaf2, 0, 0.04, 0, len * (0.85 + r() * 0.3), id === 'daikon' ? 0.1 : 0.085, 1.0 + r() * 0.35, yaw);
      }
      if (k === 3) {
        if (id === 'turnip') { b.sph(st.a, 0, 0.1, 0, 0.3, 0.26, 0.3); b.sph(st.b, 0, 0.2, 0, 0.275, 0.1, 0.275); }
        else if (id === 'carrot') { b.cylT(st.a, 0, 0.0, 0, 0.14, 0.12, 0.13); b.sph(st.a, 0, 0.13, 0, 0.14, 0.04, 0.14); }
        else { b.cylT(st.a, 0, 0.0, 0, 0.17, 0.15, 0.46); b.cylT('#bcdc92', 0, 0.42, 0, 0.12, 0.17, 0.1); }
      }
      break;
    }
    case 'grain': {
      const n = [0, 6, 10, 14][k], h = [0, 0.38, 0.78, 0.98][k];
      const stalk = k === 3 ? '#d9b447' : '#8dc152';
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, rad = Math.sqrt(r()) * 0.62, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        const lean = 0.05 + r() * 0.12, ry = r() * TAU;
        b.cyl(stalk, x, 0, z, 0.02, h * (0.9 + r() * 0.2), Math.cos(a) * lean, ry, Math.sin(a) * lean);
        if (k < 3) b.leaf(st.leaf, x, h * 0.35, z, 0.3, 0.03, 0.8, a + 1, 0.012);
        else { b.sph('#e5bd4d', x + Math.cos(a) * lean * h, h + 0.1, z + Math.sin(a) * lean * h, 0.045, 0.16, 0.045); }
      }
      break;
    }
    case 'tomato': {
      const h = [0, 0.36, 0.72, 0.98][k];
      b.cyl('#6fae4a', 0, 0, 0, 0.04, h);
      b.cyl('#b79055', 0.24, 0, 0.0, 0.022, h + 0.2);
      const n = [0, 3, 6, 8][k];
      for (let i = 0; i < n; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, h * (0.25 + 0.7 * i / n), 0, 0.42, 0.13, 0.45, i * 2.4);
      if (k === 2) { for (let i = 0; i < 3; i++) { b.sph('#f5d94a', Math.cos(i * 2.1) * 0.2, h * (0.5 + i * 0.15), Math.sin(i * 2.1) * 0.2, 0.05); } b.sph('#78b45a', 0.16, h * 0.6, 0.12, 0.07); b.sph('#78b45a', -0.14, h * 0.45, -0.1, 0.07); }
      if (k === 3) for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3; b.sph(st.a, Math.cos(a) * 0.24, h * (0.28 + (i % 3) * 0.2), Math.sin(a) * 0.24, 0.125, 0.12, 0.125); b.sph('#4f9a3f', Math.cos(a) * 0.24, h * (0.28 + (i % 3) * 0.2) + 0.12, Math.sin(a) * 0.24, 0.07, 0.025, 0.07); }
      break;
    }
    case 'berry': {
      const n = [0, 5, 7, 8][k];
      for (let i = 0; i < n; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, Math.cos(i * 2.4) * 0.08, 0.04, Math.sin(i * 2.4) * 0.08, 0.38 + r() * 0.1, 0.17, 0.5 + r() * 0.3, i * 2.4 + 0.4, 0.04);
      if (k === 2) for (let i = 0; i < 5; i++) { const a = i * 1.3; b.sph('#fff7f0', Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3, 0.055, 0.04, 0.055); }
      if (k === 3) for (let i = 0; i < 6; i++) { const a = i * 1.07 + 0.4, rad = 0.32 + (i % 2) * 0.12; b.sph(st.a, Math.cos(a) * rad, 0.1, Math.sin(a) * rad, 0.095, 0.115, 0.095); b.sph('#4f9f3f', Math.cos(a) * rad, 0.2, Math.sin(a) * rad, 0.065, 0.025, 0.065); }
      break;
    }
    case 'vine': {
      const m = [0, 4, 7, 9][k];
      for (let i = 0; i < m; i++) {
        const a = r() * TAU, rad = 0.2 + r() * 0.62;
        b.leaf(i % 2 ? st.leaf : st.leaf2, Math.cos(a) * rad * 0.3, 0.08 + r() * 0.1, Math.sin(a) * rad * 0.3, 0.4 + r() * 0.15, 0.24, 0.2 + r() * 0.25, a, 0.05);
      }
      if (k === 2) { b.sph('#f6d445', 0.25, 0.2, 0.15, 0.08, 0.05, 0.08); b.sph(st.a, -0.2, 0.1, -0.2, 0.12); }
      if (k === 3) {
        if (id === 'pumpkin') {
          b.sph(st.a, 0, 0.32, 0, 0.36, 0.3, 0.36);
          for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.sph(i % 2 ? '#e87f1f' : '#f19430', Math.cos(a) * 0.26, 0.32, Math.sin(a) * 0.26, 0.17, 0.29, 0.17); }
          b.cylT('#6a8a30', 0, 0.55, 0, 0.04, 0.06, 0.16);
        } else {
          b.sph('#63b050', 0, 0.38, 0, 0.5, 0.38, 0.4);
          for (let i = 0; i < 5; i++) b.add(G.sph, mat4(0, 0.38, 0, 0.505, 0.385, 0.03, i * Math.PI / 5, 0, 0), '#2f7a3a');
        }
      }
      break;
    }
    case 'corn': {
      const P = [[0, 0], [0.38, 0.26], [-0.34, 0.3]];
      P.forEach((p, pi) => {
        const h = [0, 0.5, 1.25, 1.75][k] * (pi ? 0.86 : 1);
        b.cyl('#7bb248', p[0], 0, p[1], 0.05, h);
        const n = [0, 3, 5, 6][k];
        for (let i = 0; i < n; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, p[0], h * (0.2 + 0.7 * i / n), p[1], 0.8, 0.1, 0.55 - i * 0.04, i * 2.2 + pi, 0.03);
        if (k >= 2) for (let i = 0; i < 3; i++) b.leaf('#d9c56a', p[0], h, p[1], 0.3, 0.025, 1.1, i * 2.1, 0.02);
        if (k === 3) {
          b.cyl(st.a, p[0] + 0.1, h * 0.52, p[1], 0.07, 0.3, 0.45, 0, 0.5);
          b.cone('#8cc858', p[0] + 0.07, h * 0.5, p[1], 0.09, 0.14);
        }
      });
      break;
    }
    case 'sun': {
      const h = [0, 0.42, 1.15, 1.65][k];
      b.cyl('#6aa648', 0, 0, 0, 0.055, h);
      const n = [0, 3, 5, 6][k];
      for (let i = 0; i < n; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, h * (0.15 + 0.6 * i / n), 0, 0.5, 0.22, 0.4, i * 2.3, 0.04);
      if (k === 2) b.sph('#6fae44', 0, h + 0.05, 0, 0.13);
      if (k === 3) {
        const hm = mat4(0, h + 0.1, 0.05, 1, 1, 1, 0.55, 0, 0);
        b.addM(G.sph, hm, mat4(0, 0, 0, 0.3, 0.1, 0.3, 0, 0, 0), '#5b3a1e');
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * TAU;
          b.addM(G.sph, hm, mat4(Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4, 0.07, 0.025, 0.19, 0, -a + Math.PI / 2, 0), i % 2 ? '#f7c31f' : '#fbd23a');
        }
      }
      break;
    }
    case 'brassica': {
      const n = [0, 5, 7, 8][k];
      for (let i = 0; i < n; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, 0.05, 0, 0.5 + k * 0.12, 0.2, 0.75 + (i % 3) * 0.12, i / n * TAU, 0.04);
      if (k === 3) {
        b.cylT('#93c26d', 0, 0.1, 0, 0.09, 0.12, 0.3);
        b.sph('#3f8a3c', 0, 0.55, 0, 0.3, 0.22, 0.3);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.sph(i % 2 ? '#4a9a45' : '#3a823a', Math.cos(a) * 0.23, 0.52 + (i % 2) * 0.05, Math.sin(a) * 0.23, 0.14, 0.12, 0.14); }
      }
      break;
    }
  }
  return b.build();
}

const _cropCache = {};
function cropGeo(id, stage) {
  const key = id + stage;
  if (!_cropCache[key]) _cropCache[key] = buildCrop(id, stage);
  return _cropCache[key];
}

/* ------------------------------------------------------------
   収穫物 / 畜産物 (アイコン・演出用)
   ------------------------------------------------------------ */
function buildProduce(id) {
  if (typeof FISH !== 'undefined' && FISH[id]) return buildFish(id);
  if (typeof FORAGE !== 'undefined' && FORAGE[id]) return buildForage(id);
  const b = new GeoBuilder(), st = CROP_STYLE[id];
  let rot = 0;
  switch (id) {
    case 'turnip':
      b.sph(st.a, 0, 0.32, 0, 0.4, 0.36, 0.4); b.sph(st.b, 0, 0.5, 0, 0.37, 0.15, 0.37); b.cone('#efe6f4', 0, -0.05, 0, 0.07, 0.12);
      for (let i = 0; i < 4; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, 0.58, 0, 0.5, 0.11, 1.1, i * 1.6);
      break;
    case 'carrot':
      b.cylT(st.a, 0, 0, 0, 0.19, 0.025, 0.95); b.sph(st.a, 0, 0.95, 0, 0.19, 0.05, 0.19);
      for (let i = 0; i < 4; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, 0.97, 0, 0.45, 0.09, 1.0, i * 1.6);
      rot = -0.55; break;
    case 'daikon':
      b.cylT(st.a, 0, 0, 0, 0.22, 0.04, 1.0); b.cylT('#bcdc92', 0, 0.9, 0, 0.15, 0.22, 0.12);
      for (let i = 0; i < 5; i++) b.leaf(i % 2 ? st.leaf : st.leaf2, 0, 1.0, 0, 0.5, 0.1, 1.1, i * 1.3);
      rot = -0.6; break;
    case 'sweetpotato':
      b.sph(st.a, 0, 0.2, 0, 0.55, 0.26, 0.28, 0.3); b.sph('#b85a82', 0.1, 0.32, 0.05, 0.28, 0.1, 0.12, 0.3);
      break;
    case 'wheat':
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU, lean = 0.22;
        b.cyl('#d9b447', Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, 0.022, 1.0, Math.sin(a) * lean, 0, -Math.cos(a) * lean);
        b.sph('#e5bd4d', Math.cos(a) * (0.05 + lean), 1.0, Math.sin(a) * (0.05 + lean), 0.05, 0.19, 0.05);
      }
      b.cylT('#c84a3a', 0, 0.35, 0, 0.1, 0.1, 0.1);
      break;
    case 'tomato':
      b.sph(st.a, 0, 0.36, 0, 0.42, 0.37, 0.42);
      for (let i = 0; i < 5; i++) b.leaf('#4f9e44', 0, 0.7, 0, 0.2, 0.07, 0.25, i / 5 * TAU, 0.02);
      b.cylT('#4f9e44', 0, 0.68, 0, 0.025, 0.035, 0.1);
      break;
    case 'strawberry':
      b.sph(st.a, 0, 0.42, 0, 0.34, 0.36, 0.34); b.cone(st.a, 0, -0.06, 0, 0.32, 0.5, true);
      for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.15 + (i % 5) * 0.14, rr = 0.33 * (1 - Math.abs(y - 0.45) * 0.6); b.sph('#ffe48a', Math.cos(a) * rr, y + 0.02, Math.sin(a) * rr, 0.03, 0.04, 0.03); }
      for (let i = 0; i < 6; i++) b.leaf('#4f9f3f', 0, 0.75, 0, 0.22, 0.08, 0.3, i / 6 * TAU, 0.02);
      break;
    case 'pumpkin':
      b.sph(st.a, 0, 0.4, 0, 0.48, 0.38, 0.48);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.sph(i % 2 ? '#e87f1f' : '#f19430', Math.cos(a) * 0.33, 0.4, Math.sin(a) * 0.33, 0.22, 0.37, 0.22); }
      b.cylT('#6a8a30', 0, 0.7, 0, 0.05, 0.08, 0.2);
      break;
    case 'corn':
      b.cyl(st.a, 0, 0, 0, 0.2, 0.9);
      for (let i = 0; i < 24; i++) { const a = i * 0.9, y = 0.1 + (i % 8) * 0.1; b.sph('#fbe068', Math.cos(a) * 0.19, y, Math.sin(a) * 0.19, 0.055); }
      b.sph(st.a, 0, 0.92, 0, 0.2, 0.15, 0.2);
      for (let i = 0; i < 4; i++) b.leaf('#7fbf4a', 0, 0.05, 0, 0.75, 0.22, 0.12, i * 1.6 + 0.4, 0.03);
      rot = -0.5; break;
    case 'sunflower': {
      const hm = mat4(0, 0.3, 0, 1, 1, 1, 1.45, 0, 0);
      b.addM(G.sph, hm, mat4(0, 0, 0, 0.36, 0.12, 0.36, 0, 0, 0), '#5b3a1e');
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.addM(G.sph, hm, mat4(Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5, 0.085, 0.03, 0.22, 0, -a + Math.PI / 2, 0), i % 2 ? '#f7c31f' : '#fbd23a'); }
      break;
    }
    case 'broccoli':
      b.cylT('#93c26d', 0, 0, 0, 0.12, 0.17, 0.45);
      b.sph('#3f8a3c', 0, 0.7, 0, 0.42, 0.3, 0.42);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.sph(i % 2 ? '#4a9a45' : '#3a823a', Math.cos(a) * 0.32, 0.66 + (i % 2) * 0.05, Math.sin(a) * 0.32, 0.18, 0.16, 0.18); }
      break;
    case 'watermelon':
      b.sph('#63b050', 0, 0.42, 0, 0.58, 0.44, 0.46);
      for (let i = 0; i < 5; i++) b.add(G.sph, mat4(0, 0.42, 0, 0.585, 0.445, 0.035, i * Math.PI / 5, 0, 0), '#2f7a3a');
      break;
    case 'egg':
      b.sph('#fbf3df', 0, 0.38, 0, 0.3, 0.4, 0.3); b.sph('#fffaf0', 0.07, 0.5, 0.12, 0.1, 0.13, 0.05);
      rot = 0.25; break;
    case 'milk':
      b.cylT('#f7f8fb', 0, 0, 0, 0.28, 0.3, 0.62); b.cylT('#f7f8fb', 0, 0.62, 0, 0.13, 0.28, 0.2); b.cyl('#5aa0dc', 0, 0.82, 0, 0.15, 0.1);
      b.cyl('#6fb2ea', 0, 0.22, 0, 0.305, 0.24);
      break;
    case 'wool':
      for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = 0.2 + (i % 3) * 0.08; b.sph(i % 2 ? '#fbf8f1' : '#f1ece0', Math.cos(a) * rr, 0.35 + (i % 4) * 0.1, Math.sin(a) * rr, 0.26); }
      break;
  }
  const g = b.build();
  if (rot) g.rotateZ(rot);
  return g;
}


/* ------------------------------------------------------------
   魚・採集物 (アイコン / 地面に置く用)
   ------------------------------------------------------------ */
const FISH_STYLE = {
  moroko:   { a: '#a9b8c4', bl: '#e8eef2', f: '#cfd8de', len: 0.8, h: 0.15 },
  funa:     { a: '#8d8c68', bl: '#dcd6b2', f: '#6f6e56', len: 1.0, h: 0.3 },
  wakasagi: { a: '#cfd9d3', bl: '#f4f6f2', f: '#dde4df', len: 0.72, h: 0.12 },
  koi:      { a: '#4c4c55', bl: '#d4ccba', f: '#3d3d46', len: 1.4, h: 0.38, whisk: 2 },
  ayu:      { a: '#8fa65a', bl: '#f3eed0', f: '#d8b84a', len: 0.9, h: 0.19 },
  nijimasu: { a: '#9db4b0', bl: '#f1f1ea', f: '#b7c9c4', len: 1.2, h: 0.26, band: '#e0668a' },
  namazu:   { a: '#3f464c', bl: '#9ea4a4', f: '#2f353a', len: 1.3, h: 0.3, whisk: 4, flat: true },
  unagi:    { a: '#3a3f2e', bl: '#d8d4a8', f: '#2e3226', len: 1.9, h: 0.1, eel: true },
  nishiki:  { a: '#fbf7f0', bl: '#ffffff', f: '#f6b08a', len: 1.5, h: 0.42, patch: ['#e8452a', '#f08a2c', '#262626'] }
};
function buildFish(id) {
  const st = FISH_STYLE[id], b = new GeoBuilder(), L = st.len, H = st.h, y0 = H + 0.05;
  const N = st.eel ? 14 : 7;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), x = (0.5 - t) * L, prof = 0.38 + 0.62 * Math.sin(Math.PI * (0.12 + 0.78 * (1 - t * 0.85)));
    const r = H * (st.eel ? 1 : prof), z = st.eel ? Math.sin(t * 6) * 0.16 : 0, rl = L / N * 0.95;
    b.sph(i % 2 && !st.eel ? st.a : st.a, x, y0, z, rl, r, st.flat ? r * 1.25 : r * 0.78);
    b.sph(st.bl, x, y0 - r * 0.42, z, rl * 0.95, r * 0.55, (st.flat ? r * 1.15 : r * 0.7) * 0.9);
    if (st.band && i > 1 && i < N - 2 && i % 2) b.sph(st.band, x, y0 + r * 0.05, 0, rl * 0.55, r * 0.55, r * 0.8);
    if (st.patch && i > 0 && i < N - 1) b.sph(st.patch[i % 3], x + 0.03, y0 + r * 0.55, ((i % 2) - 0.5) * r * 0.5, rl * 0.7, r * 0.5, r * 0.5);
  }
  const tx = -L / 2 - L * 0.12;
  b.add(G.cone, mat4(tx, y0, st.eel ? Math.sin(6) * 0.16 : 0, H * 1.1, L * 0.3, 0.03, 0, 0, -Math.PI / 2), st.f);
  if (!st.eel) {
    b.add(G.cone, mat4(0.02 * L, y0 + H * 1.0, 0, L * 0.15, H * 0.8, 0.03, 0, 0, 0), st.f);
    b.add(G.cone, mat4(0.1 * L, y0 - H * 0.8, 0.12 * H, L * 0.07, H * 0.5, 0.03, 0.4, 0, 0), st.f);
    b.add(G.cone, mat4(0.1 * L, y0 - H * 0.8, -0.12 * H, L * 0.07, H * 0.5, 0.03, -0.4, 0, 0), st.f);
  } else b.add(G.cone, mat4(0, y0 + H * 0.9, 0, L * 0.5, H * 0.4, 0.02, 0, 0, 0), st.f);
  const hx = L / 2 - 0.02, ez = (st.flat ? H * 1.0 : H * 0.55);
  b.sph('#ffffff', hx - 0.06 * L, y0 + H * 0.2, ez, H * 0.2); b.sph('#ffffff', hx - 0.06 * L, y0 + H * 0.2, -ez, H * 0.2);
  b.sph('#1a1a1a', hx - 0.04 * L, y0 + H * 0.2, ez + H * 0.06, H * 0.12); b.sph('#1a1a1a', hx - 0.04 * L, y0 + H * 0.2, -ez - H * 0.06, H * 0.12);
  for (let k = 0; k < (st.whisk || 0); k++) {
    const sd = k % 2 ? 1 : -1, row = Math.floor(k / 2);
    b.add(G.cyl, mat4(hx + 0.03, y0 - H * 0.2 - row * 0.03, sd * (H * 0.6 + 0.04 + row * 0.04), 0.012, 0.26, 0.012, 0, 0, Math.PI / 2 + sd * 0.4), st.a);
  }
  return b.build();
}

const FORAGE_COL = { cap: '#b3643a', stem: '#efe3c6' };
function buildForage(id) {
  const b = new GeoBuilder();
  switch (id) {
    case 'tsukushi':
      for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12, h = 0.7 + (i % 2) * 0.2; b.cyl('#c8a070', x, 0, z, 0.035, h, Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06); b.sph('#7a5438', x, h, z, 0.06, 0.13, 0.06); b.cylT('#b88c5c', x, h * 0.42, z, 0.045, 0.045, 0.05); }
      b.sph('#6aa84a', 0, 0.02, 0, 0.26, 0.05, 0.26);
      break;
    case 'warabi':
      for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.16; b.cyl('#8fae52', x, 0, 0, 0.035, 0.6, 0, 0, (i - 1) * 0.1); for (let k = 0; k < 6; k++) { const a = k / 6 * 4.4; b.sph('#7f9f45', x + 0.02 + Math.sin(a) * 0.1 * (1.2 - k * 0.12), 0.62 + (1 - Math.cos(a)) * 0.1, 0, 0.045 - k * 0.004); } }
      break;
    case 'nobaraichigo':
      for (let i = 0; i < 6; i++) b.leaf(i % 2 ? '#4f9e44' : '#5fae50', 0, 0.12, 0, 0.35, 0.14, 0.5, i / 6 * TAU, 0.02);
      for (let i = 0; i < 5; i++) { const a = i * 1.3; b.sph('#d92b3a', Math.cos(a) * 0.17, 0.2 + (i % 3) * 0.05, Math.sin(a) * 0.17, 0.085, 0.09, 0.085); b.sph('#ffe58a', Math.cos(a) * 0.17, 0.27 + (i % 3) * 0.05, Math.sin(a) * 0.17, 0.02); }
      break;
    case 'ajisai':
      b.cyl('#5f9f4a', 0, 0, 0, 0.04, 0.35);
      for (let i = 0; i < 4; i++) b.leaf('#4f9e44', 0, 0.25, 0, 0.4, 0.2, 0.5, i * 1.6, 0.02);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = 0.26 * Math.sqrt(i / 26), y = 0.5 + 0.18 * Math.sqrt(1 - (rr / 0.28) * (rr / 0.28)); b.sph(i % 3 ? '#6f8cf0' : (i % 2 ? '#a07bf0' : '#8fb4ff'), Math.cos(a) * rr, y, Math.sin(a) * rr, 0.07); }
      break;
    case 'kuri':
      b.sph('#7aa04a', 0.12, 0.2, 0, 0.26);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = i / 16 * 2 - 1, rr = Math.sqrt(1 - y * y); b.cone('#6a9040', 0.12 + Math.cos(a) * rr * 0.24, 0.2 + y * 0.24 - 0.04, Math.sin(a) * rr * 0.24, 0.025, 0.1, true); }
      b.sph('#6b3a1e', -0.2, 0.14, 0.08, 0.15, 0.13, 0.15); b.sph('#e9c9a0', -0.2, 0.03, 0.08, 0.07, 0.03, 0.07);
      break;
    case 'kinoko':
      for (const [x, z, s, c] of [[0, 0, 1, '#b3643a'], [0.28, 0.1, 0.65, '#c47a48'], [-0.22, 0.14, 0.5, '#a85830']]) {
        b.cylT(FORAGE_COL.stem, x, 0, z, 0.07 * s, 0.1 * s, 0.38 * s);
        b.sph(c, x, 0.38 * s, z, 0.3 * s, 0.17 * s, 0.3 * s);
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.5; b.sph('#fff4dc', x + Math.cos(a) * 0.15 * s, 0.5 * s, z + Math.sin(a) * 0.15 * s, 0.035 * s, 0.02, 0.035 * s); }
      }
      break;
    case 'matsutake':
      for (const [x, z, s] of [[0, 0, 1], [0.3, 0.08, 0.7]]) {
        b.cylT('#f1e4c8', x, 0, z, 0.1 * s, 0.14 * s, 0.7 * s);
        b.sph('#7a5230', x, 0.68 * s, z, 0.24 * s, 0.17 * s, 0.24 * s); b.sph('#8a6038', x, 0.76 * s, z, 0.16 * s, 0.07 * s, 0.16 * s);
        b.cylT('#c8a56a', x, 0.3 * s, z, 0.11 * s, 0.11 * s, 0.05 * s);
      }
      break;
    case 'yuzu':
      b.sph('#f5cc2d', 0, 0.28, 0, 0.3, 0.27, 0.3); b.sph('#fbdc55', 0.08, 0.36, 0.14, 0.12, 0.1, 0.06);
      b.cylT('#5f8c3c', 0, 0.52, 0, 0.02, 0.03, 0.08); b.leaf('#4a8a3a', 0, 0.56, 0, 0.3, 0.14, 0.4, 0.6, 0.02); b.leaf('#5a9a45', 0, 0.56, 0, 0.28, 0.12, 0.45, 3.2, 0.02);
      break;
    case 'nanten':
      b.cyl('#7a5a3a', 0, 0, 0, 0.03, 0.5, 0, 0, 0.1);
      for (let i = 0; i < 5; i++) b.leaf('#4f8a44', 0, 0.3 + i * 0.05, 0, 0.35, 0.1, 0.6, i * 1.3, 0.02);
      for (let i = 0; i < 12; i++) { const a = i * 2.4; b.sph('#e5322d', Math.cos(a) * 0.14, 0.55 + (i % 4) * 0.05, Math.sin(a) * 0.14, 0.06); }
      break;
  }
  return b.build();
}

/* ------------------------------------------------------------
   道具 (アイコン + キャラクターの持ち物)
   ------------------------------------------------------------ */
function buildTool(name) {
  const b = new GeoBuilder();
  switch (name) {
    case 'hoe':
      b.cyl('#a8794a', 0, 0, 0, 0.05, 1.5);
      b.add(G.box, mat4(0.18, 1.5, 0, 0.5, 0.05, 0.22, 0, 0, -0.5), '#8e949c');
      b.cyl('#6b6f77', 0, 1.42, 0, 0.065, 0.12);
      break;
    case 'rod':
      b.cyl('#8a6238', 0, 0, 0, 0.035, 2.4); b.cyl('#6d4a28', 0, 0, 0, 0.05, 0.5); b.cyl('#d8d8d8', 0.06, 0.55, 0, 0.05, 0.08, 0, 0, Math.PI / 2);
      b.cyl('#8a6238', 0, 2.38, 0, 0.02, 0.35, 0.0, 0, -0.35);
      break;
    case 'shovel':
      b.cyl('#a8794a', 0, 0.3, 0, 0.05, 1.2); b.cyl('#a8794a', 0, 1.45, 0, 0.09, 0.05, 0, 0, Math.PI / 2);
      b.add(G.box, mat4(0, 0.15, 0, 0.36, 0.48, 0.05, 0, 0, 0), '#9ea4ac');
      break;
    case 'can':
      b.cylT('#5f95b6', 0, 0, 0, 0.3, 0.3, 0.5); b.cyl('#4a7f9f', 0, 0.5, 0, 0.3, 0.03);
      b.add(new THREE.CylinderGeometry(0.05, 0.09, 0.75, 8), mat4(0.5, 0.52, 0, 1, 1, 1, 0, 0, -0.95), '#5f95b6');
      b.cyl('#4a7f9f', 0.78, 0.78, 0, 0.12, 0.05, 0, 0, -0.95);
      b.add(new THREE.TorusGeometry(0.2, 0.035, 6, 14, Math.PI * 1.2), mat4(-0.3, 0.28, 0, 1, 1, 1, 0, 0, 1.8), '#4a7f9f');
      b.add(new THREE.TorusGeometry(0.28, 0.03, 6, 14, Math.PI), mat4(0, 0.5, 0, 1, 1, 1, 0, 0, 0), '#4a7f9f');
      break;
    case 'basket':
      b.cylT('#c79a5b', 0, 0, 0, 0.46, 0.32, 0.36); b.cylT('#7a5530', 0, 0.3, 0, 0.4, 0.41, 0.07);
      for (let i = 0; i < 4; i++) b.cyl('#b68649', 0, 0.06 + i * 0.08, 0, 0.4 - i * 0.012 + 0.0, 0.025);
      b.sph('#e5432d', 0.12, 0.44, 0.08, 0.15); b.sph('#f2842c', -0.14, 0.42, -0.06, 0.14); b.sph('#5aa84a', 0.02, 0.46, -0.18, 0.13); b.sph('#f6d445', -0.1, 0.45, 0.16, 0.12);
      b.add(new THREE.TorusGeometry(0.42, 0.035, 6, 16, Math.PI), mat4(0, 0.36, 0, 1, 1, 1, 0, 0, 0), '#a8794a');
      break;
    case 'seedbag':
      b.sph('#dcc590', 0, 0.38, 0, 0.4, 0.44, 0.32); b.cylT('#dcc590', 0, 0.68, 0, 0.1, 0.22, 0.22);
      b.cyl('#c84a3a', 0, 0.74, 0, 0.14, 0.06); b.leaf('#6fb94f', 0, 0.9, 0, 0.3, 0.1, 1.1, 0.5); b.leaf('#8cd05a', 0, 0.9, 0, 0.26, 0.09, 1.1, 3.6);
      b.add(G.box, mat4(0, 0.4, 0.3, 0.3, 0.22, 0.03, 0, 0, 0), '#f5ead2'); b.sph('#6fb94f', 0, 0.4, 0.325, 0.05, 0.05, 0.02);
      break;
    case 'hat':
      b.cyl('#e3c274', 0, 0, 0, 0.78, 0.07); b.cylT('#e8cb83', 0, 0.05, 0, 0.36, 0.46, 0.38); b.sph('#e8cb83', 0, 0.43, 0, 0.36, 0.1, 0.36);
      b.cyl('#c84a3a', 0, 0.12, 0, 0.475, 0.1);
      break;
    case 'lantern':
      b.cyl('#9a9a94', 0, 0, 0, 0.34, 0.14); b.cylT('#a8a8a1', 0, 0.14, 0, 0.1, 0.13, 0.5); b.cyl('#9a9a94', 0, 0.64, 0, 0.26, 0.1);
      b.box('#ffd88a', 0, 0.74, 0, 0.3, 0.3, 0.3); b.cone('#8d8d87', 0, 1.04, 0, 0.5, 0.3, true); b.sph('#9a9a94', 0, 1.36, 0, 0.1);
      break;
  }
  return b.build();
}
const _toolCache = {};
const toolGeo = n => _toolCache[n] || (_toolCache[n] = buildTool(n));

/* ------------------------------------------------------------
   設置物 (ワールドに置くもの) — Group を返す
   ------------------------------------------------------------ */
function buildDecor(type) {
  const g = new THREE.Group(), b = new GeoBuilder();
  g.userData.anim = null;
  const addMesh = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat || MAT.vc); m.castShadow = cast !== false; m.receiveShadow = true; g.add(m); return m; };
  switch (type) {
    case 'bench':
      for (const x of [-0.62, 0.62]) { b.box('#6b4a2d', x, 0, 0.0, 0.12, 0.5, 0.7); b.box('#6b4a2d', x, 0.5, -0.3, 0.12, 0.55, 0.1, 0, -0.2); }
      for (let i = 0; i < 3; i++) b.box(i % 2 ? '#a9794a' : '#b5834f', 0, 0.5, -0.25 + i * 0.25, 1.5, 0.07, 0.2);
      for (let i = 0; i < 2; i++) b.add(G.box, mat4(0, 0.78 + i * 0.22, -0.4, 1.5, 0.15, 0.05, -0.25, 0, 0), i ? '#b5834f' : '#a9794a');
      addMesh(b.build());
      break;
    case 'flowerbed': {
      b.box('#8a5f3a', 0, 0, 0, 1.6, 0.26, 1.6); b.box('#4e3524', 0, 0.2, 0, 1.4, 0.1, 1.4);
      const cols = ['#ff7aa8', '#ffd24a', '#ffffff', '#b58cff', '#ff9a5c', '#7ac8ff'], r = rng(7);
      for (let i = 0; i < 14; i++) {
        const x = (r() - 0.5) * 1.25, z = (r() - 0.5) * 1.25, h = 0.25 + r() * 0.3;
        b.cyl('#5aa84a', x, 0.25, z, 0.018, h); b.sph(cols[i % cols.length], x, 0.25 + h + 0.03, z, 0.095, 0.075, 0.095);
      }
      const m = addMesh(b.build(), MAT.crop); m.material = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.12, 'bed');
      break;
    }
    case 'scarecrow': {
      b.cyl('#8a5f3a', 0, 0, 0, 0.06, 2.0); b.add(G.box, mat4(0, 1.45, 0, 1.4, 0.08, 0.08, 0, 0, 0), '#8a5f3a');
      b.sph('#d9bd7a', 0, 1.15, 0, 0.3, 0.42, 0.22); b.box('#4f78b5', 0, 0.7, 0, 0.45, 0.55, 0.28);
      b.sph('#f2d3a8', 0, 1.88, 0, 0.22); b.sph('#3a2a1a', -0.07, 1.9, 0.19, 0.03); b.sph('#3a2a1a', 0.07, 1.9, 0.19, 0.03);
      b.cyl('#e3c274', 0, 2.03, 0, 0.42, 0.04); b.cylT('#e8cb83', 0, 2.05, 0, 0.17, 0.24, 0.2); b.cyl('#c84a3a', 0, 2.06, 0, 0.245, 0.05);
      for (const s of [-1, 1]) { b.add(G.cyl, mat4(s * 0.72, 1.42, 0, 0.02, 0.35, 0.02, 0, 0, 0.1), '#d9bd7a'); b.cyl('#d9bd7a', s * 0.62, 1.1, 0, 0.012, 0.35, 0, 0, 0.1 * s); }
      b.box('#c86a3a', 0, 1.2, 0.15, 0.12, 0.12, 0.03);
      addMesh(b.build());
      break;
    }
    case 'sprinkler': {
      b.cyl('#7f8b95', 0, 0, 0, 0.12, 0.08); b.cyl('#a7b2bb', 0, 0.08, 0, 0.045, 0.55);
      addMesh(b.build());
      const hb = new GeoBuilder();
      hb.cyl('#5f95b6', 0, 0, 0, 0.1, 0.12); hb.box('#7fb0d0', 0.15, 0.04, 0, 0.35, 0.05, 0.05); hb.box('#7fb0d0', -0.15, 0.04, 0, 0.35, 0.05, 0.05);
      const head = addMesh(hb.build(), MAT.vc, false); head.position.y = 0.62; g.userData.spin = head;
      break;
    }
    case 'lantern': {
      b.cyl('#a2a29a', 0, 0, 0, 0.42, 0.14); b.cylT('#b0b0a8', 0, 0.14, 0, 0.12, 0.16, 0.7); b.cyl('#a2a29a', 0, 0.84, 0, 0.3, 0.1);
      b.cone('#8d8d87', 0, 1.34, 0, 0.62, 0.34, true); b.sph('#a2a29a', 0, 1.7, 0, 0.11);
      for (const [x, z] of [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]]) b.box('#a2a29a', x, 0.94, z, 0.06, 0.4, 0.06);
      addMesh(b.build());
      const gm = addMesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), MAT.glow, false); gm.position.y = 1.13; g.userData.glow = gm;
      break;
    }
    case 'fountain': {
      b.cylT('#b9b9b0', 0, 0, 0, 0.95, 1.05, 0.38); b.cylT('#a8a89f', 0, 0.38, 0, 0.9, 0.95, 0.1);
      b.cylT('#b9b9b0', 0, 0.38, 0, 0.22, 0.3, 0.7); b.cylT('#c4c4bb', 0, 1.0, 0, 0.5, 0.2, 0.14); b.sph('#b9b9b0', 0, 1.2, 0, 0.14);
      addMesh(b.build());
      const w = addMesh(new THREE.CylinderGeometry(0.86, 0.86, 0.05, 28), MAT.water, false); w.position.y = 0.42; w.castShadow = false;
      const w2 = addMesh(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 20), MAT.water, false); w2.position.y = 1.12; w2.castShadow = false;
      g.userData.fountain = true;
      break;
    }
  }
  return g;
}

/* ------------------------------------------------------------
   アイコン生成: 別の小さなレンダラーで 3D モデルを撮影して dataURL にする
   ------------------------------------------------------------ */
const ICONS = {};
function renderIcons(size) {
  size = size || 112;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  let rd;
  try { rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  rd.setSize(size, size, false); rd.setPixelRatio(1);
  rd.outputEncoding = THREE.sRGBEncoding; rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.15;
  rd.setClearColor(0x000000, 0);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xfff4e0, 0x8a9a6a, 1.25));
  const dl = new THREE.DirectionalLight(0xffffff, 2.0); dl.position.set(2, 4, 3); sc.add(dl);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.7); rim.position.set(-3, 1, -2); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  function shoot(key, geo, opts) {
    opts = opts || {};
    const m = new THREE.Mesh(geo, mat); sc.add(m);
    m.rotation.y = opts.ry !== undefined ? opts.ry : -0.5;
    geo.computeBoundingBox();
    const bb = geo.boundingBox, ctr = new THREE.Vector3(); bb.getCenter(ctr);
    const sz = new THREE.Vector3(); bb.getSize(sz);
    const R = Math.max(sz.x, sz.y, sz.z) * 0.5 * (opts.zoom || 1);
    m.position.set(-ctr.x, -ctr.y, -ctr.z);
    const holder = new THREE.Group(); sc.remove(m); holder.add(m); sc.add(holder);
    holder.rotation.y = opts.ry !== undefined ? opts.ry : -0.5; m.rotation.y = 0;
    const dist = R / Math.tan(THREE.MathUtils.degToRad(16)) * 1.28;
    cam.position.set(0, dist * 0.34, dist); cam.lookAt(0, 0, 0);
    rd.render(sc, cam);
    ICONS[key] = cv.toDataURL('image/png');
    sc.remove(holder);
  }
  function shootObj(key, obj, zoom) {
    const holder = new THREE.Group(), inner = new THREE.Group(); inner.add(obj); holder.add(inner); sc.add(holder);
    inner.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(obj), ctr = new THREE.Vector3(), sz = new THREE.Vector3(); bb.getCenter(ctr); bb.getSize(sz);
    inner.position.set(-ctr.x, -ctr.y, -ctr.z); holder.rotation.y = -0.6;
    const R = Math.max(sz.x, sz.y, sz.z) * 0.5 * (zoom || 1), dist = R / Math.tan(THREE.MathUtils.degToRad(16)) * 1.3;
    cam.position.set(0, dist * 0.34, dist); cam.lookAt(0, 0, 0);
    rd.render(sc, cam); ICONS[key] = cv.toDataURL('image/png'); sc.remove(holder);
  }
  try {
    for (const id of DECOR_ORDER) { try { shootObj('d_' + id, buildDecor(id), 1); } catch (e2) { console.warn('decor icon', id, e2); } }
    for (const id of CROP_ORDER) shoot(id, buildProduce(id));
    for (const id of ['egg', 'milk', 'wool', ...FISH_ORDER, ...FORAGE_ORDER]) shoot(id, buildProduce(id));
    for (const t of ['hoe', 'can', 'basket', 'seedbag', 'hat', 'lantern', 'shovel']) shoot('tool_' + t, buildTool(t), { ry: t === 'hoe' || t === 'shovel' ? -0.3 : -0.55, zoom: t === 'hoe' || t === 'shovel' ? 0.78 : 1 });
  } catch (e) { console.error('icon render failed', e); }
  // 加工品は元の作物の絵を使う
  ICONS.jam = ICONS.strawberry; ICONS.tsukemono = ICONS.daikon; ICONS.tsukudani = ICONS.kinoko;
  rd.dispose();
  if (rd.forceContextLoss) rd.forceContextLoss();
}
