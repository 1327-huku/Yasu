'use strict';
/* ============================================================
   パーティクル (土ぼこり・水しぶき・きらめき・花火・煙)
   ============================================================ */
const FX = {};
(function () {
  const MAXP = 3600;
  let pts, pos, colA, siz, vel, life, maxLife, grav, drag, s0, s1, cur = 0, uScale;
  const P = new Array(MAXP);

  FX.init = function (scene) {
    pos = new Float32Array(MAXP * 3); colA = new Float32Array(MAXP * 4); siz = new Float32Array(MAXP);
    vel = new Float32Array(MAXP * 3); life = new Float32Array(MAXP); maxLife = new Float32Array(MAXP);
    grav = new Float32Array(MAXP); drag = new Float32Array(MAXP); s0 = new Float32Array(MAXP); s1 = new Float32Array(MAXP);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(colA, 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
    uScale = { value: 600 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale }, transparent: true, depthWrite: false, depthTest: true,
      vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uScale; varying vec4 vColor;\nvoid main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(0.1, -mv.z); }',
      fragmentShader: 'varying vec4 vColor;\nvoid main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vColor.a; if (a < 0.01) discard; gl_FragColor = vec4(vColor.rgb, a); }'
    });
    pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
    for (let i = 0; i < MAXP; i++) { P[i] = [1, 1, 1, 1]; }
  };
  FX.setScale = function (heightPx, fovDeg) { uScale.value = heightPx / 2 / Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2); };

  /** o: x,y,z, vx,vy,vz, life, size, size1, color(hex sRGB), alpha, grav, drag */
  FX.emit = function (o) {
    const i = cur; cur = (cur + 1) % MAXP;
    pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z;
    vel[i * 3] = o.vx || 0; vel[i * 3 + 1] = o.vy || 0; vel[i * 3 + 2] = o.vz || 0;
    life[i] = maxLife[i] = o.life || 1; grav[i] = o.grav || 0; drag[i] = o.drag || 0;
    s0[i] = o.size || 0.3; s1[i] = o.size1 === undefined ? s0[i] : o.size1;
    const c = P[i]; _c.set(o.color === undefined ? 0xffffff : o.color); c[0] = _c.r; c[1] = _c.g; c[2] = _c.b; c[3] = o.alpha === undefined ? 1 : o.alpha;
  };
  const _c = new THREE.Color();
  const R = (a, b) => a + Math.random() * (b - a);

  FX.update = function (dt) {
    for (let i = 0; i < MAXP; i++) {
      if (life[i] <= 0) { if (siz[i] !== 0) { siz[i] = 0; colA[i * 4 + 3] = 0; } continue; }
      life[i] -= dt;
      const t = 1 - Math.max(0, life[i]) / maxLife[i];
      const k = Math.exp(-drag[i] * dt);
      vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - grav[i] * dt; vel[i * 3 + 2] *= k;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      siz[i] = s0[i] + (s1[i] - s0[i]) * t;
      const c = P[i], fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      colA[i * 4] = c[0]; colA[i * 4 + 1] = c[1]; colA[i * 4 + 2] = c[2]; colA[i * 4 + 3] = c[3] * Math.max(0, fade);
    }
    pts.geometry.attributes.position.needsUpdate = true; pts.geometry.attributes.aColor.needsUpdate = true; pts.geometry.attributes.aSize.needsUpdate = true;
  };

  /* ---- プリセット ---- */
  FX.dirt = function (x, z, y) {
    for (let i = 0; i < 16; i++) FX.emit({ x: x + R(-0.7, 0.7), y: (y || 0.2) + 0.1, z: z + R(-0.7, 0.7), vx: R(-1.6, 1.6), vy: R(1.0, 2.8), vz: R(-1.6, 1.6), life: R(0.5, 0.9), size: R(0.18, 0.3), size1: 0.1, color: Math.random() < 0.5 ? 0x7a5a3a : 0x5a4129, alpha: 0.9, grav: 7, drag: 1.5 });
  };
  FX.drops = function (x, z, y, n) {
    for (let i = 0; i < (n || 14); i++) FX.emit({ x: x + R(-0.5, 0.5), y: (y || 0.8) + R(0, 0.4), z: z + R(-0.5, 0.5), vx: R(-0.8, 0.8), vy: R(-0.5, 1.2), vz: R(-0.8, 0.8), life: R(0.5, 0.8), size: R(0.12, 0.2), size1: 0.06, color: 0x9fd6ff, alpha: 0.95, grav: 9 });
    for (let i = 0; i < 4; i++) FX.emit({ x: x + R(-0.4, 0.4), y: 0.3, z: z + R(-0.4, 0.4), vx: R(-0.4, 0.4), vy: R(0.2, 0.6), vz: R(-0.4, 0.4), life: 0.6, size: 0.3, size1: 0.8, color: 0xcfe9ff, alpha: 0.35, grav: 0, drag: 3 });
  };
  FX.sparkle = function (x, y, z, n, color) {
    for (let i = 0; i < (n || 10); i++) FX.emit({ x: x + R(-0.5, 0.5), y: y + R(0, 0.6), z: z + R(-0.5, 0.5), vx: R(-0.7, 0.7), vy: R(0.6, 2.0), vz: R(-0.7, 0.7), life: R(0.7, 1.3), size: R(0.2, 0.34), size1: 0.04, color: color === undefined ? 0xffe27a : color, alpha: 1, grav: -0.3, drag: 1.2 });
  };
  FX.leafBits = function (x, z, y, color) {
    for (let i = 0; i < 12; i++) FX.emit({ x: x + R(-0.4, 0.4), y: (y || 0.8) + R(0, 0.5), z: z + R(-0.4, 0.4), vx: R(-2, 2), vy: R(1.5, 3.2), vz: R(-2, 2), life: R(0.6, 1.0), size: R(0.16, 0.26), size1: 0.08, color: color || 0x7cc65f, alpha: 1, grav: 6, drag: 1.2 });
  };
  FX.smoke = function (x, y, z, wind) {
    FX.emit({ x: x + R(-0.15, 0.15), y, z: z + R(-0.15, 0.15), vx: 0.5 + wind * 0.5 + R(-0.2, 0.2), vy: R(0.9, 1.4), vz: R(-0.2, 0.2), life: R(3.2, 4.6), size: 0.5, size1: 3.2, color: 0xe9e6e1, alpha: 0.38, grav: -0.1, drag: 0.35 });
  };
  FX.hearts = function (x, y, z) {
    for (let i = 0; i < 7; i++) FX.emit({ x: x + R(-0.4, 0.4), y: y + R(0, 0.5), z: z + R(-0.4, 0.4), vx: R(-0.3, 0.3), vy: R(1.0, 1.8), vz: R(-0.3, 0.3), life: R(0.9, 1.4), size: R(0.28, 0.42), size1: 0.1, color: 0xff8fb0, alpha: 1, grav: -0.2, drag: 1 });
  };
  FX.burst = function (x, y, z, color, count, speed, life, size, g) {
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u), sp = speed * (0.55 + Math.random() * 0.45);
      FX.emit({ x, y, z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: life * (0.75 + Math.random() * 0.5), size: size, size1: size * 0.25, color, alpha: 1, grav: g, drag: 1.5 });
    }
  };
  FX.spark = function (x, y, z, color) {
    FX.emit({ x, y, z, vx: R(-0.3, 0.3), vy: R(-0.6, 0.1), vz: R(-0.3, 0.3), life: 0.6, size: 0.5, size1: 0.1, color: color || 0xffd9a0, alpha: 0.9, drag: 1 });
  };
})();
