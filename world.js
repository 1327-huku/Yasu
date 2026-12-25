'use strict';
/* ============================================================
   3Dワールド本体: 地形・空・光・季節・天気・植生・建物
   ============================================================ */
const World = {};
(function () {
  const POND = { x: -28, z: 18, r: 9.5, level: -0.45 };
  const FLAT = [[0, 0, 22, 10], [-26, -18, 10, 6], [24, -22, 11, 6], [-6, -34, 6, 5], [32, -6, 9, 5], [36, 11, 15, 6], [14, 22, 8, 6], [-12, 17, 5, 5], [-15, -14, 3, 3], [0, -10, 10, 8]];
  function flatness(x, z) {
    let f = 0;
    for (const a of FLAT) { const d = Math.hypot(x - a[0], z - a[1]); f = Math.max(f, 1 - smoothstep(a[2], a[2] + a[3], d)); }
    return f;
  }
  function H(x, z) {
    const r = Math.hypot(x, z), fl = flatness(x, z);
    let h = fbm(x * 0.035 + 5, z * 0.035 - 3, 3) * 1.7 * (1 - fl);
    const far = smoothstep(52, 125, r);
    h += far * far * (12 + fbm(x * 0.018 + 30, z * 0.018 + 10, 4) * 30);
    h += smoothstep(110, 200, r) * (30 + fbm(x * 0.012 - 20, z * 0.012 + 40, 3) * 30);
    const pd = Math.hypot(x - POND.x, z - POND.z);
    h -= 2.5 * Math.exp(-Math.pow(pd / (POND.r * 0.76), 2.6));
    return h;
  }
  World.H = H; World.POND = POND;

  /* 植生を置かない場所 */
  const CIRC = [[-15, -23, 3.5], [-9, -23, 3.5], [-3, -23, 3.5], [3, -23, 3.5], [9, -23, 3.5], [15, -23, 3.5], [0, -19, 9], [-26, -18, 9], [24, -22, 9.5], [-6, -34, 4.5], [14, 22, 5.5], [-12, 17, 3.2], [-15, -14, 2.4], [-28, 18, 12.5], [34, -7.5, 3.5]];
  const PATHS = [
    [[-22.5, -14], [-17, -9.5], [-13.5, -5]],
    [[0, 13], [3, 16], [8, 19.5], [12, 21.5]],
    [[13, -8], [16, -14], [19, -19]],
    [[-3, 15], [-9, 16.5], [-12, 17.5]],
    [[13, 4], [19, 8], [25, 11]],
    [[13, -4], [20, -5.5], [25, -6]]
  ];
  function distToPath(x, z) {
    let best = 1e9;
    for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) {
      const [x1, z1] = p[i], [x2, z2] = p[i + 1], dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz;
      const t = clamp(((x - x1) * dx + (z - z1) * dz) / l2, 0, 1);
      best = Math.min(best, Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)));
    }
    return best;
  }
  function blocked(x, z, margin, forTree) {
    margin = margin || 0;
    for (const c of CIRC) if (Math.hypot(x - c[0], z - c[1]) < c[2] + margin) return true;
    const fm = forTree ? 20 : 17.3;
    if (Math.abs(x) < fm + margin * 0.5 && Math.abs(z) < fm + margin * 0.5) return true;
    if (forTree && x > 23 && x < 49 && z > -12 && z < 20) return true;
    if (distToPath(x, z) < 1.6 + margin) return true;
    return false;
  }
  World.blocked = blocked;

  /* ---------- 季節パレット (sRGB) ---------- */
  const PAL = [
    { low: '#86c85e', high: '#63ad4c', light: '#a8da72', forest: '#4c8f48', snowLine: 75, snowAmt: 0.45, gs: 0 },
    { low: '#62ac48', high: '#418f3c', light: '#88c455', forest: '#2f7a38', snowLine: 90, snowAmt: 0.2, gs: 0 },
    { low: '#b5aa4a', high: '#9a8a3c', light: '#d2ba58', forest: '#7d6a2e', snowLine: 62, snowAmt: 0.45, gs: 0 },
    { low: '#d9e4e8', high: '#c3d2d8', light: '#eef4f6', forest: '#93aa9e', snowLine: 8, snowAmt: 1, gs: 0.8 }
  ];
  const TREE_COL = {
    0: ['#8fd05f', '#4f9a3c', '#e1a030', '#dce6ec'],
    1: ['#ffbcd4', '#62a944', '#d96e3c', '#e9e2e8'],
    2: ['#a6d65a', '#5bab3e', '#f3c82e', '#ece9dd'],
    3: ['#9dce55', '#3f8f3a', '#d6342b', '#e6e9ee'],
    pine: ['#4a8a52', '#3a7a47', '#44784a', '#c9dbd8'],
    bush: ['#6fb852', '#55a044', '#b08a3a', '#cfdde0']
  };
  const TINT = ['#ffffff', '#f6ffe8', '#ecc880', '#dfe8ee'];   // 草の色味
  const pal = PAL.map(p => ({ low: L(p.low), high: L(p.high), light: L(p.light), forest: L(p.forest), snowLine: p.snowLine, snowAmt: p.snowAmt, gs: p.gs }));
  const ROCK = L('#8d8a82'), SNOW = L('#f6f9fb'), MUD = L('#7a6a52');

  /* ---------- 環境(毎フレーム計算) ---------- */
  const env = World.env = {
    hour: 8, e: 0.5, day: 1, night: 0, tw: 0, sunDir: new THREE.Vector3(0, 1, 0), s0: 0, bt: 0, season: 0,
    cloud: 0.1, rain: 0, snow: 0, fog: 0, wind: 1, sunI: 1, festival: false
  };
  let renderer, scene, camera, sun, hemi, fog, skyMesh, skyU, terrain, tGeo, tCols, tN, tN2, tH, pondMat, grassMat, fieldGrass, grassMesh, flowerHeads, flowerMats, cloudMat;
  const clouds = [], trees = {}, signals = { lastSeasonKey: '' };
  World.interactables = []; World.dynamic = [];
  const tmpC = new THREE.Color();

  const SKY = {
    topDay: new THREE.Color('#3b82d4'), topNight: new THREE.Color('#040816'), topTw: new THREE.Color('#4a5f9c'), topGray: new THREE.Color('#8794a0'),
    horDay: new THREE.Color('#b4dcf2'), horNight: new THREE.Color('#10172f'), horTw: new THREE.Color('#ffae78'), horGray: new THREE.Color('#bfc7cd'),
    sunDay: new THREE.Color('#fff1d4'), sunTw: new THREE.Color('#ff9650'), moon: new THREE.Color('#8fa6ff')
  };

  /* ============================================================ 初期化 */
  World.init = async function (canvas, progress) {
    const step = async (f, label) => { if (progress) progress(f, label); await new Promise(r => setTimeout(r, 16)); };
    initMaterials();
    renderer = World.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = World.scene = new THREE.Scene();
    fog = scene.fog = new THREE.Fog(0xbfe0f2, 70, 480);
    camera = World.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 1600);
    camera.position.set(30, 30, 40);

    hemi = new THREE.HemisphereLight(0xcfe6ff, 0x8a9a6a, 0.9); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
    sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
    scene.add(sun); scene.add(sun.target);
    World.sun = sun;

    await step(0.08, '空をひろげています');
    buildSky();
    await step(0.16, '大地をつくっています');
    buildTerrain();
    await step(0.3, '池に水をそそいでいます');
    buildPond();
    await step(0.4, '草花を植えています');
    buildVegetation();
    await step(0.55, '建物をたてています');
    buildBuildings();
    await step(0.7, '雲を浮かべています');
    buildClouds();
    buildWeatherParticles();
    await step(0.8, '');
    World.setQuality(World.quality || 'high');
    return World;
  };

  World.resize = function (w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    World.pixelH = h * renderer.getPixelRatio();
  };
  World.setQuality = function (q) {
    World.quality = q;
    const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const dpr = window.devicePixelRatio || 1;
    const pr = q === 'high' ? Math.min(dpr, 2) : q === 'mid' ? Math.min(dpr, 1.5) : 1;
    renderer.setPixelRatio(pr);
    const sm = q === 'high' ? (mobile ? 2048 : 4096) : q === 'mid' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sm || !sun.shadow.map) {
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      sun.shadow.mapSize.set(sm, sm);
    }
    const f = q === 'high' ? 1 : q === 'mid' ? 0.6 : 0.3;
    World.grassFrac = f;
    if (grassMesh) grassMesh.count = Math.floor(grassMesh.userData.max * f * World.grassSeason);
    if (World.canvasEl) World.resize(World.canvasEl.clientWidth, World.canvasEl.clientHeight);
    if (World.onQuality) World.onQuality(q);
  };
  World.grassSeason = 1;

  /* ============================================================ 空 */
  function buildSky() {
    skyU = {
      uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uStars: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
      fragmentShader: [
        'varying vec3 vDir; uniform vec3 uTop, uHor, uBottom, uSunDir, uSunCol, uMoonDir; uniform float uStars, uTime, uCloud;',
        'float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
        'void main(){',
        '  vec3 d = normalize(vDir); float h = d.y;',
        '  vec3 col = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5));',
        '  col = mix(col, uBottom, smoothstep(0.0, -0.3, h));',
        '  float sd = max(dot(d, uSunDir), 0.0);',
        '  float vis = 1.0 - uCloud * 0.75;',
        '  col += uSunCol * (pow(sd, 5.0) * 0.18 + pow(sd, 90.0) * 0.5 + smoothstep(0.99935, 0.9998, sd) * 2.2) * vis;',
        '  float md = max(dot(d, uMoonDir), 0.0);',
        '  col += vec3(0.9, 0.93, 1.0) * smoothstep(0.9991, 0.9995, md) * uStars * (1.0 - uCloud * 0.8);',
        '  col += vec3(0.35, 0.45, 0.8) * pow(md, 30.0) * 0.1 * uStars;',
        '  vec3 sp = d * 240.0; vec3 id = floor(sp); float s = hash(id);',
        '  float star = step(0.9962, s) * smoothstep(0.38, 0.0, length(fract(sp) - 0.5)) * smoothstep(-0.02, 0.25, h);',
        '  col += vec3(1.0, 0.97, 0.9) * star * uStars * (0.55 + 0.45 * sin(uTime * 2.0 + s * 90.0)) * (1.0 - uCloud);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    skyMesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 18), mat);
    skyMesh.frustumCulled = false; skyMesh.renderOrder = -100;
    scene.add(skyMesh);
  }

  /* ============================================================ 地形 */
  function buildTerrain() {
    const SIZE = 440, SEG = 200;
    const geo = tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, n = pos.count;
    tH = new Float32Array(n); tN = new Float32Array(n); tN2 = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = H(x, z);
      pos.setY(i, h); tH[i] = h;
      tN[i] = fbm(x * 0.08, z * 0.08, 3) * 0.5 + 0.5;
      tN2[i] = noise2(x * 0.45, z * 0.45) * 0.5 + 0.5;
    }
    geo.computeVertexNormals();
    tCols = [0, 1, 2, 3].map(s => {
      const arr = new Float32Array(n * 3), P = pal[s];
      for (let i = 0; i < n; i++) {
        const h = tH[i], a = tN[i], b = tN2[i];
        let r = lerp(P.low.r, P.high.r, a), g = lerp(P.low.g, P.high.g, a), bl = lerp(P.low.b, P.high.b, a);
        let t = b * 0.3; r = lerp(r, P.light.r, t); g = lerp(g, P.light.g, t); bl = lerp(bl, P.light.b, t);
        t = smoothstep(5, 26, h) * 0.8; r = lerp(r, P.forest.r, t); g = lerp(g, P.forest.g, t); bl = lerp(bl, P.forest.b, t);
        t = smoothstep(32, 50, h + a * 9); r = lerp(r, ROCK.r, t); g = lerp(g, ROCK.g, t); bl = lerp(bl, ROCK.b, t);
        t = clamp(smoothstep(P.snowLine, P.snowLine + 16, h + a * 7) * P.snowAmt + P.gs * (0.7 + 0.3 * a), 0, 1);
        r = lerp(r, SNOW.r, t); g = lerp(g, SNOW.g, t); bl = lerp(bl, SNOW.b, t);
        t = smoothstep(-0.15, -1.0, h); r = lerp(r, MUD.r, t); g = lerp(g, MUD.g, t); bl = lerp(bl, MUD.b, t);
        arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = bl;
      }
      return arr;
    });
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tCols[0]), 3));
    const tex = grassDetailTexture(); tex.repeat.set(95, 95);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 1, metalness: 0 });
    mat.color.setScalar(1.3);
    terrain = new THREE.Mesh(geo, mat); terrain.receiveShadow = true; terrain.matrixAutoUpdate = false; terrain.updateMatrix();
    scene.add(terrain);
    World.terrain = terrain;
  }

  function buildPond() {
    const C = (h) => new THREE.Color(h);
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSunI: { value: 1 },
      uSky: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uShallow: { value: L('#8fd3d0') }, uDeep: { value: L('#2a6f96') },
      uFrozen: { value: 0 }, uCenter: { value: new THREE.Vector2(POND.x, POND.z) }, uR: { value: POND.r }
    }]);
    pondMat = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, fog: true,
      vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: [
        'varying vec3 vW; uniform float uTime, uFrozen, uSunI, uR; uniform vec3 uSunDir, uSunCol, uSky, uTop, uShallow, uDeep; uniform vec2 uCenter;',
        '#include <common>', '#include <fog_pars_fragment>',
        'void main(){',
        '  vec3 V = normalize(cameraPosition - vW); float t = uTime; vec2 p = vW.xz;',
        '  float k = 1.0 - uFrozen;',
        '  float nx = (0.06 * cos(p.x * 1.3 + t * 1.1) + 0.04 * cos((p.x + p.y) * 2.3 + t * 1.7) + 0.03 * cos((p.x - p.y) * 3.1 - t * 2.1)) * k;',
        '  float nz = (0.06 * cos(p.y * 1.7 - t * 0.9) + 0.04 * cos((p.x + p.y) * 2.3 + t * 1.7) - 0.03 * cos((p.x - p.y) * 3.1 - t * 2.1)) * k;',
        '  vec3 N = normalize(vec3(nx, 1.0, nz));',
        '  float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);',
        '  float d = length(vW.xz - uCenter) / uR;',
        '  vec3 base = mix(uDeep, uShallow, smoothstep(0.25, 1.0, d));',
        '  vec3 refl = mix(uSky, uTop, 0.35 + 0.4 * fr);',
        '  vec3 col = mix(base, refl, 0.16 + 0.72 * fr);',
        '  vec3 Hh = normalize(uSunDir + V); col += uSunCol * pow(max(dot(N, Hh), 0.0), 160.0) * uSunI * 2.2;',
        '  col = mix(col, vec3(0.74, 0.85, 0.9), uFrozen * 0.85);',
        '  gl_FragColor = vec4(col, 0.93);',
        '  #include <tonemapping_fragment>', '  #include <encodings_fragment>', '  #include <fog_fragment>',
        '}'
      ].join('\n')
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 3.5, 56), pondMat);
    disc.rotation.x = -Math.PI / 2; disc.position.set(POND.x, POND.level, POND.z); disc.renderOrder = 2;
    scene.add(disc);
    // 睡蓮の葉と花
    const lp = new GeoBuilder(), r = rng(11);
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, d = r() * (POND.r - 3.2), x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d, s = 0.4 + r() * 0.3;
      lp.cyl('#4f9a3f', x, POND.level + 0.02, z, s, 0.03);
      if (i % 3 === 0) { lp.sph('#ffb7d2', x, POND.level + 0.12, z, 0.14, 0.1, 0.14); lp.sph('#fff0f5', x, POND.level + 0.16, z, 0.07, 0.07, 0.07); }
    }
    const lm = new THREE.Mesh(lp.build(), MAT.vc); lm.receiveShadow = true; scene.add(lm);
    // 岸の葦
    const rb = new GeoBuilder();
    for (let i = 0; i < 70; i++) {
      const a = r() * TAU, d = POND.r - 1.2 + r() * 2.2, x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d, h = H(x, z);
      if (h > 0.8 || h < -0.9) continue;
      const hh = 1.4 + r() * 1.0;
      rb.cyl('#7fae52', x, h, z, 0.025, hh, (r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2);
      if (i % 4 === 0) rb.cyl('#7a4a2a', x, h + hh - 0.1, z, 0.06, 0.4);
    }
    const reeds = new THREE.Mesh(rb.build(), windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.09, 'reed')); reeds.castShadow = true; scene.add(reeds);
    // 桟橋
    const dock = Models.dock(); dock.rotation.y = -Math.PI / 2;
    dock.position.set(POND.x + 8.9, POND.level + 0.32, POND.z - 0.5); scene.add(dock);
    // 釣りの場所: 桟橋のさきっぽ
    const hit = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 7.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.5, 1.5); hit.visible = false; dock.add(hit);
    dock.userData.interact = { kind: 'fish', label: '桟橋 (釣りをする)' }; World.interactables.push(dock);
    World.dock = { y: POND.level + 0.32 + 0.1, x0: POND.x + 9.4, x1: POND.x + 5.6, z: POND.z - 0.5, spot: { x: POND.x + 6.3, z: POND.z - 0.5 }, target: { x: POND.x + 1.6, z: POND.z - 0.5 } };
  }

  /* ============================================================ 植生 */
  function buildVegetation() {
    const r = rng(4242);
    // 草むら
    const tuft = Models.grassTuft();
    grassMat = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 0.16, 'grass');
    const MAXG = 26000;
    grassMesh = new THREE.InstancedMesh(tuft, grassMat, MAXG);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    let gi = 0, guard = 0;
    while (gi < MAXG && guard++ < MAXG * 8) {
      const a = r() * TAU, d = Math.sqrt(r()) * 72, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, 0.3)) continue;
      const y = H(x, z); if (y < -0.2) continue;
      e.set(0, r() * TAU, 0); q.setFromEuler(e); const sc = 0.7 + r() * 0.9;
      m.compose(p.set(x, y - 0.03, z), q, s.set(sc, sc * (0.8 + r() * 0.6), sc));
      grassMesh.setMatrixAt(gi, m);
      const v = 0.75 + r() * 0.4; col.setRGB(v, v * (0.95 + r() * 0.1), v * 0.92); grassMesh.setColorAt(gi, col);
      gi++;
    }
    grassMesh.userData.max = gi; grassMesh.count = gi; grassMesh.frustumCulled = false; grassMesh.receiveShadow = true;
    scene.add(grassMesh);
    // 未開墾マスの野草(畑拡張で消える)
    const FG = 22, per = [];
    fieldGrass = new THREE.InstancedMesh(tuft, grassMat, GRID * GRID * FG);
    fieldGrass.frustumCulled = false; fieldGrass.receiveShadow = true;
    fieldGrass.userData.tiles = [];
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) for (let k = 0; k < FG; k++) {
      const idx = (j * GRID + i) * FG + k, cx = (i - GRID / 2 + 0.5) * TILE, cz = (j - GRID / 2 + 0.5) * TILE;
      e.set(0, r() * TAU, 0); q.setFromEuler(e); const sc = 0.8 + r() * 0.9;
      m.compose(p.set(cx + (r() - 0.5) * 1.8, -0.02, cz + (r() - 0.5) * 1.8), q, s.set(sc, sc * (0.9 + r() * 0.6), sc));
      fieldGrass.setMatrixAt(idx, m);
      const v = 0.8 + r() * 0.35; col.setRGB(v, v, v * 0.92); fieldGrass.setColorAt(idx, col);
    }
    World.fieldGrassPer = FG;
    World.fieldGrassBase = fieldGrass.instanceMatrix.array.slice();
    scene.add(fieldGrass);
    // 花
    const fp = Models.flowerParts();
    const FN = 1100;
    const stem = new THREE.InstancedMesh(fp.stem, windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.2, 'fstem'), FN);
    const head = new THREE.InstancedMesh(fp.head, windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 0.2, 'fhead'), FN);
    const fcols = ['#ffffff', '#ffd54a', '#ff7aa8', '#b58cff', '#ff9a5c', '#7ac8ff', '#ffe9f0'];
    let fi = 0; guard = 0;
    while (fi < FN && guard++ < FN * 20) {
      const a = r() * TAU, d = Math.sqrt(r()) * 62, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, 0.3) || noise2(x * 0.06, z * 0.06) < -0.05) continue;
      const y = H(x, z); if (y < -0.1) continue;
      e.set(0, r() * TAU, 0); q.setFromEuler(e); const sc = 0.7 + r() * 0.7;
      m.compose(p.set(x, y - 0.02, z), q, s.set(sc, sc, sc));
      stem.setMatrixAt(fi, m); head.setMatrixAt(fi, m);
      col.set(fcols[Math.floor(r() * fcols.length)]).convertSRGBToLinear(); head.setColorAt(fi, col);
      fi++;
    }
    stem.count = head.count = fi; stem.userData.max = head.userData.max = fi;
    for (const o of [stem, head]) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; scene.add(o); }
    flowerHeads = [stem, head];

    // 木・低木・岩
    const tp = Models.treeParts();
    const treeMat = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.028, 'tree');
    const pineMat = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.012, 'pine');
    const bushMat = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0.03, 'bush');
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const list = { dec: [], pine: [], bush: [], rock: [] };
    // 手置き: 桜と主役級の木
    const hand = [[-34, -9, 1, 1.25], [-31, -27, 1, 1.15], [-20, -27, 1, 1.0], [-40, -20, 1, 1.2], [18, 28, 1, 1.1], [-3, 28, 2, 1.2], [-20, 8, 3, 1.15], [44, -26, 2, 1.1], [-16, 30, 0, 1.2], [20, -35, 3, 1.1]];
    for (const h of hand) list.dec.push({ x: h[0], z: h[1], kind: h[2], s: h[3], rot: r() * TAU });
    for (let i = 0; i < 150; i++) {
      const a = r() * TAU, d = 34 + Math.sqrt(r()) * 44, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, 2.5, true) || noise2(x * 0.05 + 9, z * 0.05) < -0.2) continue;
      list.dec.push({ x, z, kind: Math.floor(r() * 4) === 1 && r() < 0.5 ? 1 : Math.floor(r() * 4), s: 0.8 + r() * 0.7, rot: r() * TAU });
    }
    for (let i = 0; i < 1100 && list.pine.length < 360; i++) {
      const a = r() * TAU, d = 58 + r() * 95, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (H(x, z) > 40 || noise2(x * 0.03 + 3, z * 0.03) < -0.15 || blocked(x, z, 2, true)) continue;
      list.pine.push({ x, z, s: 0.8 + r() * 1.0, rot: r() * TAU });
    }
    for (let i = 0; i < 400 && list.bush.length < 110; i++) {
      const a = r() * TAU, d = 22 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, 1.5, true)) continue;
      list.bush.push({ x, z, s: 0.7 + r() * 0.8, rot: r() * TAU });
    }
    for (let i = 0; i < 300 && list.rock.length < 70; i++) {
      const a = r() * TAU, d = 20 + r() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, 1.5, true)) continue;
      list.rock.push({ x, z, s: 0.6 + r() * 1.4, rot: r() * TAU });
    }
    const mk = (geo, mat, arr, cast, yoff) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, arr.length));
      arr.forEach((o, i) => {
        e.set(0, o.rot, 0); q.setFromEuler(e);
        m.compose(p.set(o.x, H(o.x, o.z) + (yoff || 0), o.z), q, s.set(o.s, o.s, o.s)); im.setMatrixAt(i, m);
      });
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
    };
    trees.dec = list.dec; trees.pine = list.pine; trees.bush = list.bush;
    mk(tp.trunk, MAT.vc, list.dec, true);
    trees.decMesh = mk(tp.canopy, treeMat, list.dec, true);
    trees.pineMesh = mk(tp.pine, pineMat, list.pine, true);
    trees.bushMesh = mk(tp.bush, bushMat, list.bush, false);
    const rm = mk(tp.rock, rockMat, list.rock, true);
    const rc = new THREE.Color();
    for (let i = 0; i < list.rock.length; i++) { const v = 0.7 + Math.random() * 0.4; rc.setRGB(v, v, v * 0.97); rm.setColorAt(i, rc); }
    // 敷石の小道
    const stones = [];
    for (const path of PATHS) for (let i = 0; i < path.length - 1; i++) {
      const [x1, z1] = path[i], [x2, z2] = path[i + 1], len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / 1.35);
      const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
      for (let k = 0; k <= n; k++) { const t = k / n, w = (r() - 0.5) * 0.9; stones.push([x1 + (x2 - x1) * t + nx * w, z1 + (z2 - z1) * t + nz * w, 0.5 + r() * 0.3]); }
    }
    const sg = new THREE.CylinderGeometry(1, 1.06, 0.16, 8);
    const sim = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: 0.95 }), stones.length);
    stones.forEach((st, i) => {
      e.set(0, r() * TAU, 0); q.setFromEuler(e);
      m.compose(p.set(st[0], H(st[0], st[1]) + 0.02, st[1]), q, s.set(st[2], 1, st[2] * (0.8 + r() * 0.3)));
      sim.setMatrixAt(i, m); const v = 0.62 + r() * 0.3; col.setRGB(v, v * 0.97, v * 0.9); sim.setColorAt(i, col);
    });
    sim.receiveShadow = true; scene.add(sim);
    World.onSeasonColors = applyTreeColors;
  }

  /* 季節で変わる色 (地形・木・草) */
  const _col = new THREE.Color(), _col2 = new THREE.Color();
  function applyTreeColors(s0, bt) {
    const s1 = (s0 + 1) % 4, rr = rng(31);
    const setAll = (mesh, list, kindOf) => {
      list.forEach((o, i) => {
        const k = kindOf(o), arr = TREE_COL[k];
        _col.set(arr[s0]); _col2.set(arr[s1]); _col.lerp(_col2, bt); _col.convertSRGBToLinear();
        const v = 0.88 + rr() * 0.22; _col.multiplyScalar(v);
        mesh.setColorAt(i, _col);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    setAll(trees.decMesh, trees.dec, o => o.kind);
    setAll(trees.pineMesh, trees.pine, () => 'pine');
    setAll(trees.bushMesh, trees.bush, () => 'bush');
    _col.set(TINT[s0]); _col2.set(TINT[s1]); _col.lerp(_col2, bt); _col.convertSRGBToLinear();
    grassMat.color.copy(_col);
  }
  function applySeason(s0, bt) {
    const a = tCols[s0], b = tCols[(s0 + 1) % 4], dst = tGeo.attributes.color.array;
    for (let i = 0; i < dst.length; i++) dst[i] = a[i] + (b[i] - a[i]) * bt;
    tGeo.attributes.color.needsUpdate = true;
    applyTreeColors(s0, bt);
    // 草の量 / 花の量
    const gs = [1, 1, 0.85, 0.35], fs = [1, 1, 0.35, 0];
    World.grassSeason = lerp(gs[s0], gs[(s0 + 1) % 4], bt);
    grassMesh.count = Math.floor(grassMesh.userData.max * (World.grassFrac || 1) * World.grassSeason);
    const f = lerp(fs[s0], fs[(s0 + 1) % 4], bt);
    for (const o of flowerHeads) o.count = Math.floor(o.userData.max * f * (World.grassFrac || 1));
    if (World.onSeason) World.onSeason(s0, bt);
  }
  World.revealFieldTile = function (i, j, unlocked) {
    // 耕せる土地: 草を全部消さず、低い草を数本だけ残して周りの草地となじませる
    if (!unlocked || !World.fieldGrassBase) return;
    const FG = World.fieldGrassPer, base = World.fieldGrassBase, m = new THREE.Matrix4();
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let k = 0; k < FG; k++) {
      const id = (j * GRID + i) * FG + k;
      if (k < 4) { m.fromArray(base, id * 16).decompose(p, q, s); s.multiplyScalar(0.28); m.compose(p, q, s); }
      else m.makeScale(0, 0, 0);
      fieldGrass.setMatrixAt(id, m);
    }
    fieldGrass.instanceMatrix.needsUpdate = true;
  };

  /* ============================================================ 建物配置 */
  function place(group, x, z, faceX, faceZ, name, label, y) {
    group.position.set(x, (y !== undefined ? y : H(x, z)), z);
    if (faceX !== undefined) group.rotation.y = Math.atan2(faceX - x, faceZ - z);
    scene.add(group);
    if (name) { group.userData.interact = { kind: name, label }; World.interactables.push(group); }
    return group;
  }
  function buildBuildings() {
    const house = place(Models.farmhouse(), -26, -18, 0, 0, 'house', 'おうち (きょうの記録・設定)');
    const barn = place(Models.barn(), 24, -22, 0, 0, 'barn', '倉庫 (在庫を見る)');
    const mill = place(Models.windmill(), -6, -34, 0, 20, 'mill', '風車');
    const coop = place(Models.coop(), 34, -7.5, 0, 0, 'animals', '鶏小屋 (どうぶつを迎える)'); coop.rotation.y = -Math.PI / 2;
    const shelter = place(Models.shelter(), 44, 10.5, 0, 0, 'animals', '放牧地 (どうぶつを迎える)'); shelter.rotation.y = -Math.PI / 2;
    const market = place(Models.market(), 14, 22, 0, 0, 'market', '市場 (作物を売る)');
    const board = place(Models.board(), -12, 17, 0, 0, 'board', '注文掲示板');
    const well = place(Models.well(), -15, -14, 0, 0, 'well', '井戸');
    World.buildings = { house, barn, mill, coop, shelter, market, board, well };
    World.chimney = house.localToWorld(house.userData.chimney.clone());
    World.mill = mill;
    // 万国旗 (まつりの日)
    const tops = market.userData.postTops.map(v => market.localToWorld(v.clone()));
    const bunting = new THREE.Group();
    const lamp1 = new THREE.Vector3(tops[0].x - 5.0, 4.0, tops[0].z + 2), lamp2 = new THREE.Vector3(tops[1].x + 5.0, 4.0, tops[1].z + 2);
    for (const pole of [lamp1, lamp2]) { const pm = new GeoBuilder(); pm.cyl('#6b4a2d', pole.x, H(pole.x, pole.z), pole.z, 0.1, 4.2); const mesh = meshOf(pm.build()); scene.add(mesh); }
    bunting.add(Models.bunting(lamp1, tops[0].clone().add(new THREE.Vector3(0, 0.5, 0)), 0.5, 7));
    bunting.add(Models.bunting(tops[0].clone().add(new THREE.Vector3(0, 0.5, 0)), tops[1].clone().add(new THREE.Vector3(0, 0.5, 0)), 0.7, 10));
    bunting.add(Models.bunting(tops[1].clone().add(new THREE.Vector3(0, 0.5, 0)), lamp2, 0.5, 7));
    bunting.visible = false; scene.add(bunting); World.bunting = bunting;
    // フェンス: 鶏の庭 / 放牧地
    scene.add(Models.fence([[26, -10, 36, -10], [36, -10, 36, -2], [36, -2, 26, -2], [26, -2, 26, -4.5], [26, -7.5, 26, -10]]));
    scene.add(Models.fence([[26, 4, 46, 4], [46, 4, 46, 18], [46, 18, 26, 18], [26, 18, 26, 12.5], [26, 9.5, 26, 4]]));
    // 家の前の小さな柵
    scene.add(Models.fence([[-30, -12.5, -27, -12.5]]));
    // 畑のフェンス
    World.fieldFence = null; World.rebuildFence();
  }
  World.rebuildFence = function () {
    if (World.fieldFence) { scene.remove(World.fieldFence); World.fieldFence.geometry.dispose(); }
    const n = Game.landSize(), half = n * TILE / 2 + 0.55, g = 1.7;
    const segs = [[-half, -half, half, -half], [half, -half, half, half], [half, half, g, half], [-g, half, -half, half], [-half, half, -half, -half]];
    World.fieldFence = Models.fence(segs); scene.add(World.fieldFence);
    World.fieldHalf = half;
  };

  /* ============================================================ 雲 */
  function buildClouds() {
    const r = rng(909), geos = [];
    for (let k = 0; k < 4; k++) {
      const b = new GeoBuilder(), n = 5 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const x = (i - n / 2) * 5 + (r() - 0.5) * 4, rad = 5 + r() * 4;
        b.ico('#ffffff', x, rad * 0.35 + (r() - 0.5) * 2, (r() - 0.5) * 6, rad, rad * 0.62, rad * 0.85);
      }
      const g = b.build(); shadeByY(g, '#aab4c0', '#ffffff', -2, 9); geos.push(g);
    }
    cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.3, transparent: true, opacity: 0.96, fog: true });
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(geos[i % 4], cloudMat); m.castShadow = false; m.receiveShadow = false;
      const a = r() * TAU, d = 60 + r() * 330;
      m.position.set(Math.cos(a) * d, 85 + r() * 55, Math.sin(a) * d);
      m.userData = { thr: i / 22, base: 0.9 + r() * 1.3, speed: 1.0 + r() * 1.6, s: 0 };
      m.scale.setScalar(0.001); m.rotation.y = r() * TAU; scene.add(m); clouds.push(m);
    }
  }

  /* ============================================================ 降雨・降雪・花びら */
  let rainLines, rainPos, floaters, floatPos, floatVel, FL = 1500, RN = 2600;
  function buildWeatherParticles() {
    rainPos = new Float32Array(RN * 6);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainLines = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb9d0e4, transparent: true, opacity: 0.42, fog: false, depthWrite: false }));
    rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
    rainLines.userData.seed = new Float32Array(RN * 3);
    for (let i = 0; i < RN * 3; i++) rainLines.userData.seed[i] = Math.random();
    floatPos = new Float32Array(FL * 3); floatVel = new Float32Array(FL * 4);
    for (let i = 0; i < FL; i++) { floatPos[i * 3] = (Math.random() - 0.5) * 90; floatPos[i * 3 + 1] = Math.random() * 28; floatPos[i * 3 + 2] = (Math.random() - 0.5) * 90; floatVel[i * 4] = Math.random(); floatVel[i * 4 + 1] = Math.random() * TAU; floatVel[i * 4 + 2] = 0.6 + Math.random() * 0.8; }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(floatPos, 3));
    floaters = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.28, map: softDotTexture(), transparent: true, depthWrite: false, color: 0xffffff, sizeAttenuation: true, opacity: 0.9, fog: false }));
    floaters.frustumCulled = false; scene.add(floaters);
  }

  /* ============================================================ 毎フレーム更新 */
  const _sunCol = new THREE.Color(), _top = new THREE.Color(), _hor = new THREE.Color(), _tmp = new THREE.Color();
  let wCloud = 0.1, wRain = 0, wSnow = 0, wFog = 0, lastCamTarget = new THREE.Vector3();
  const WTYPE = { sunny: 0.1, cloudy: 0.78, rain: 0.92, snow: 0.86, fog: 0.5 };

  World.update = function (dt, time, camTarget) {
    // 時間と季節
    const h = env.hour = Game.hour(), yp = Game.yearPos();
    const sf = Math.sin(TAU * (yp - 0.125));
    const dayLen = 12 + 2.2 * sf, sr = 12 - dayLen / 2, ss = 12 + dayLen / 2;
    let phi;
    if (h >= sr && h <= ss) phi = (h - sr) / dayLen * Math.PI;
    else { const nl = 24 - dayLen, b = (h > ss ? h - ss : h + 24 - ss) / nl; phi = Math.PI + b * Math.PI; }
    const elevK = 0.6 + 0.3 * sf;
    env.sunDir.set(Math.cos(phi), Math.sin(phi) * elevK, -0.36 * Math.sin(phi) - 0.08).normalize();
    const e = env.e = env.sunDir.y;
    const dayF = env.day = smoothstep(-0.07, 0.3, e), night = env.night = 1 - smoothstep(-0.12, 0.1, e);
    const tw = env.tw = Math.exp(-Math.pow((e - 0.03) / 0.13, 2));
    // 季節ブレンド
    const q = yp * 4, s0 = Math.min(3, Math.floor(q)), bt = smoothstep(0.7, 1.0, q - s0);
    env.s0 = s0; env.bt = bt; env.season = Math.floor(q);
    const key = s0 + ':' + Math.round(bt * 48);
    if (key !== signals.lastSeasonKey) { signals.lastSeasonKey = key; applySeason(s0, bt); }
    // 天気 (なめらかに遷移)
    const W = Game.weather(), active = h >= W.start && h <= W.end;
    let tCloud = WTYPE[W.type], tRain = W.type === 'rain' && active ? 1 : 0, tSnow = W.type === 'snow' && active ? 1 : 0, tFog = 0;
    if (W.type === 'fog') tFog = h < 8.5 ? 1 : h < 12 ? 1 - (h - 8.5) / 3.5 * 0.75 : 0.22;
    if (tRain) tFog = 0.22; if (tSnow) tFog = 0.28;
    if ((W.type === 'rain' || W.type === 'snow') && !active) tCloud = 0.55;
    const k = 1 - Math.exp(-dt * 0.5);
    wCloud += (tCloud - wCloud) * k; wRain += (tRain - wRain) * (1 - Math.exp(-dt * 0.8)); wSnow += (tSnow - wSnow) * (1 - Math.exp(-dt * 0.8)); wFog += (tFog - wFog) * k;
    env.cloud = wCloud; env.rain = wRain; env.snow = wSnow; env.fog = wFog; env.wind = 0.8 + wCloud * 0.9 + wRain * 0.8;
    env.festival = Game.isFestival();

    // 空の色
    _top.copy(SKY.topNight).lerp(SKY.topDay, dayF).lerp(SKY.topTw, tw * 0.55);
    _hor.copy(SKY.horNight).lerp(SKY.horDay, dayF).lerp(SKY.horTw, tw * 0.9);
    const gray = _tmp.copy(SKY.topGray).multiplyScalar(0.25 + 0.75 * dayF); _top.lerp(gray, wCloud * 0.72);
    _tmp.copy(SKY.horGray).multiplyScalar(0.15 + 0.85 * dayF); _hor.lerp(_tmp, wCloud * 0.78 + wFog * 0.2);
    if (s0 === 2 || (s0 === 1 && bt > 0)) { const au = s0 === 2 ? 1 - bt : bt; _hor.lerp(_tmp.set('#ffd9a8'), au * 0.1 * dayF); }
    if (wFog > 0.01) _hor.lerp(_tmp.set('#d5dbe0').multiplyScalar(0.3 + 0.7 * dayF), wFog * 0.65);
    skyU.uTop.value.copy(_top); skyU.uHor.value.copy(_hor); skyU.uBottom.value.copy(_hor).multiplyScalar(0.8);
    skyU.uSunDir.value.copy(env.sunDir); skyU.uMoonDir.value.copy(env.sunDir).negate();
    _sunCol.copy(SKY.sunDay).lerp(SKY.sunTw, clamp(tw * 1.2, 0, 1));
    skyU.uSunCol.value.copy(_sunCol); skyU.uStars.value = night; skyU.uCloud.value = wCloud; skyU.uTime.value = time;
    skyMesh.position.copy(camera.position);
    fog.color.copy(_hor); renderer.setClearColor(_hor, 1);
    const clear = 1 - wCloud * 0.5;
    fog.near = lerp(70, 8, wFog) * (1 - wRain * 0.4); fog.far = lerp(480, 120, wFog) * (1 - wRain * 0.3) * (1 - wSnow * 0.2);

    // 光
    const moon = e < -0.02;
    const sunI = smoothstep(-0.03, 0.32, e) * 2.5 * (1 - 0.68 * wCloud);
    const moonI = (1 - dayF) * 0.5 * (1 - 0.55 * wCloud);
    if (!moon) { sun.color.copy(_sunCol); sun.intensity = sunI; sun.position.copy(env.sunDir).multiplyScalar(160); }
    else { sun.color.copy(SKY.moon); sun.intensity = moonI; sun.position.copy(env.sunDir).negate().multiplyScalar(160); }
    env.sunI = sunI;
    const tx = Math.round(camTarget.x * 2) / 2, tz = Math.round(camTarget.z * 2) / 2;
    sun.target.position.set(tx, 0, tz); sun.position.add(sun.target.position);
    const sc = sun.shadow.camera, ext = World.shadowExt || 58;
    if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); }
    hemi.color.set('#cfe6ff').lerp(_tmp.set('#ffc9a0'), tw * 0.5).lerp(_tmp.set('#3a4c86'), night * 0.8);
    hemi.groundColor.set('#8a9a6a').lerp(_tmp.set('#6a5a4a'), tw * 0.4).lerp(_tmp.set('#1a2236'), night * 0.8);
    hemi.intensity = lerp(0.34, 0.95, dayF) * (1 - 0.1 * wCloud) + tw * 0.08 + wCloud * 0.1 * dayF;
    renderer.toneMappingExposure = (World.exposure || 1) * (1 + night * 0.32);
    // 夜の灯り
    const glowK = clamp(night + wCloud * 0.35 * dayF * (1 - night), 0, 1);
    MAT.window.emissiveIntensity = glowK * 1.7; MAT.glow.emissiveIntensity = glowK * 2.4;
    env.glow = glowK;

    // 水
    const pu = pondMat.uniforms;
    pu.uTime.value = time; pu.uSunDir.value.copy(env.sunDir); pu.uSunCol.value.copy(_sunCol); pu.uSunI.value = Math.max(0, sunI / 2.5) * (1 - wCloud);
    pu.uSky.value.copy(_hor); pu.uTop.value.copy(_top);
    pu.uFrozen.value = s0 === 3 ? 1 - bt : s0 === 2 ? bt : 0;

    // 風
    WIND.uTime.value = time; WIND.uWind.value = env.wind;

    // 雲
    const cover = clamp((wCloud - 0.05) / 0.9, 0, 1);
    cloudMat.color.setRGB(1, 1, 1).lerp(_tmp.set('#8a949e'), wCloud * 0.5 * (wRain + wSnow > 0.2 ? 1.2 : 0.6));
    cloudMat.emissive.copy(_tmp.set('#ffffff').lerp(_hor, 0.4));
    cloudMat.emissiveIntensity = (0.12 + 0.38 * dayF) * (1 - 0.35 * wCloud) + tw * 0.2;
    cloudMat.color.multiplyScalar(0.25 + 0.75 * dayF);
    for (const c of clouds) {
      const u = c.userData, want = cover > u.thr ? u.base * (0.8 + cover * 0.5) : 0;
      u.s += (want - u.s) * Math.min(1, dt * 0.35);
      c.scale.set(u.s, u.s * (0.8 + wCloud * 0.2), u.s);
      c.position.x += dt * u.speed * (0.8 + env.wind * 0.6);
      if (c.position.x > 380) c.position.x = -380;
      c.visible = u.s > 0.02;
    }

    // 雨
    rainLines.visible = wRain > 0.03;
    if (rainLines.visible) {
      rainLines.material.opacity = 0.42 * Math.min(1, wRain * 1.4);
      const sd = rainLines.userData.seed, n = Math.floor(RN * Math.min(1, wRain * 1.2));
      const fall = (time * 38) , slant = 0.18 * env.wind;
      for (let i = 0; i < RN; i++) {
        const o = i * 6, vis = i < n;
        const x = camTarget.x + (sd[i * 3] - 0.5) * 70, z = camTarget.z + (sd[i * 3 + 1] - 0.5) * 70;
        const y = 34 - ((sd[i * 3 + 2] * 34 + fall + i * 0.37) % 34);
        const len = vis ? 1.3 : 0;
        rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
        rainPos[o + 3] = x - slant * len; rainPos[o + 4] = y + len; rainPos[o + 5] = z;
      }
      rainLines.geometry.attributes.position.needsUpdate = true;
    }
    // 舞うもの: 春=花びら 秋=落ち葉 冬=雪
    let ftype = 'none', amount = 0;
    if (wSnow > 0.03) { ftype = 'snow'; amount = wSnow; }
    else if (s0 === 0 || (s0 === 3 && bt > 0.5)) { ftype = 'petal'; amount = (s0 === 0 ? (1 - bt) : bt) * (env.festival ? 1 : 0.35) * dayF; }
    else if (s0 === 2 || (s0 === 1 && bt > 0.5)) { ftype = 'leaf'; amount = (s0 === 2 ? 0.5 : bt * 0.3) * dayF; }
    const fm = floaters.material;
    if (ftype === 'snow') { fm.color.set('#ffffff'); fm.size = 0.3; }
    else if (ftype === 'petal') { fm.color.set('#ffc2d6'); fm.size = 0.26; }
    else if (ftype === 'leaf') { fm.color.set(Math.floor(time * 0.1) % 2 ? '#e9a03a' : '#d9532c'); fm.size = 0.3; }
    floaters.visible = amount > 0.02;
    if (floaters.visible) {
      const n = Math.floor(FL * Math.min(1, amount)), speed = ftype === 'snow' ? 1.6 : ftype === 'petal' ? 0.9 : 1.2;
      for (let i = 0; i < FL; i++) {
        const o = i * 3, v = i * 4;
        if (i >= n) { floatPos[o + 1] = -50; continue; }
        const ph = floatVel[v + 1], sp = floatVel[v + 2];
        floatPos[o] += (Math.sin(time * 0.7 * sp + ph) * 0.6 + env.wind * 0.9) * dt;
        floatPos[o + 2] += Math.cos(time * 0.55 * sp + ph) * 0.6 * dt;
        floatPos[o + 1] -= speed * sp * dt;
        if (floatPos[o + 1] < 0 || Math.abs(floatPos[o] - camTarget.x) > 48 || Math.abs(floatPos[o + 2] - camTarget.z) > 48) {
          floatPos[o] = camTarget.x + (Math.random() - 0.5) * 90; floatPos[o + 2] = camTarget.z + (Math.random() - 0.5) * 90; floatPos[o + 1] = 22 + Math.random() * 6;
        }
      }
      floaters.geometry.attributes.position.needsUpdate = true;
    }

    // 風車・万国旗
    if (World.mill) World.mill.userData.blades.rotation.z -= dt * (0.25 + env.wind * 0.45);
    if (World.bunting) World.bunting.visible = env.festival;
    lastCamTarget.copy(camTarget);
  };

  /* ============================================================ 描画・ピッキング */
  World.render = function () { renderer.render(scene, camera); };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  World.setNdc = function (cx, cy, rect) { ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  World.groundPoint = function (cx, cy, rect) {
    World.setNdc(cx, cy, rect);
    return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null;
  };
  /** 建物 / どうぶつをクリックしたか */
  World.pick = function (cx, cy, rect, extra) {
    World.setNdc(cx, cy, rect);
    const objs = World.interactables.concat(extra || []);
    const hits = ray.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o) { if (o.userData && (o.userData.interact || o.userData.animalId !== undefined || o.userData.pickKind)) return { obj: o, point: h.point }; o = o.parent; }
    }
    return null;
  };
})();
