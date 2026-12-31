import * as THREE from 'three';

/* =========================================================
   Helpers
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMobile = matchMedia('(max-width: 640px)').matches || matchMedia('(pointer: coarse)').matches;
const isTouch = matchMedia('(hover: none)').matches || 'ontouchstart' in window;
const TAP = isTouch ? 'ketuk' : 'klik';
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* */ } };

const ease = {
  linear: (k) => k,
  outCubic: (k) => 1 - Math.pow(1 - k, 3),
  inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  inBack: (k) => 2.70158 * k * k * k - 1.70158 * k * k,
  outBack: (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2),
  outElastic: (k) => (k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

const tweens = [];
function tween({ dur = 1, delay = 0, fn = ease.outCubic, update, done }) {
  tweens.push({ t: -delay, dur, fn, update, done });
}
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    if (tw.t < 0) continue;
    const k = Math.min(1, tw.t / tw.dur);
    tw.update(tw.fn(k), k);
    if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}

function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* =========================================================
   State
   ========================================================= */
let CONFIG = null;
let MEM = { kenangan: [], musik: null };
const S = {
  opened: false,
  newYear: false,
  scroll: 0,
  mouse: new THREE.Vector2(),
  camBase: new THREE.Vector3(0, 1.6, 6.6),
  lookBase: new THREE.Vector3(0, 0.9, 0),
  lookCur: new THREE.Vector3(0, 0.9, 0),
  nextFw: 0,
  heroVisible: true,
};

/* =========================================================
   Three.js setup
   ========================================================= */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x150c30);
scene.fog = new THREE.Fog(0x150c30, 22, 70);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.copy(S.camBase);

scene.add(new THREE.HemisphereLight(0xffe0f2, 0x2a1b5c, 1.25));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
keyLight.position.set(4, 8, 6);
scene.add(keyLight);
const pinkLight = new THREE.PointLight(0xff7ab8, 40, 25);
pinkLight.position.set(-4, 3, -2);
scene.add(pinkLight);
const warmLight = new THREE.PointLight(0xffc77a, 20, 18);
warmLight.position.set(3, 2.5, 3);
scene.add(warmLight);

// toon shading -> tampilan kartun yang lucu
const gradTex = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
gradTex.needsUpdate = true;
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: gradTex, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.2, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.25)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const glowTex = makeGlowTexture();
const glowSprite = (color, scale, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(scale);
  return s;
};

const sphere = (r, mat, seg = 24) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);

/* ---------- Heart geometry ---------- */
const heartGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(5, 5);
  s.bezierCurveTo(5, 5, 4, 0, 0, 0);
  s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0);
  s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: true, bevelSegments: 4, steps: 1, bevelSize: 1.5, bevelThickness: 1.5, curveSegments: 20 });
  g.center();
  g.rotateZ(Math.PI);
  g.scale(0.045, 0.045, 0.045);
  return g;
})();
const heartMats = [toon(0xff4d8d), toon(0xff7eb6), toon(0xff9ecb), toon(0xe8335f)];

/* =========================================================
   World: stars, moon, island, bears, gift
   ========================================================= */
const world = new THREE.Group();
scene.add(world);

// Stars
const stars = (() => {
  const N = isMobile ? 900 : 1600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = rand(35, 90), th = rand(0, Math.PI * 2), ph = Math.acos(rand(-0.3, 1));
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) - 5, r * Math.sin(ph) * Math.sin(th)], i * 3);
    c.setHSL(pick([0.9, 0.12, 0.65, 0.0]), 0.6, rand(0.75, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: 0.55, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const p = new THREE.Points(g, m);
  scene.add(p);
  return p;
})();

// Moon
const moon = new THREE.Group();
moon.add(sphere(2.2, basic(0xfff2c8, { fog: false }), 32));
const moonGlow = glowSprite(0xffe6a8, 14, 0.55);
moonGlow.material.fog = false;
moon.add(moonGlow);
moon.position.set(-15, 12, -32);
scene.add(moon);

// Island
const island = new THREE.Group();
world.add(island);
{
  const top = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.05, 0.5, 48), toon(0x9fe3a8));
  top.position.y = -0.25;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.1, 10, 48), toon(0x86d494));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.05;
  const dirt = new THREE.Mesh(new THREE.ConeGeometry(3.05, 3, 48, 1), toon(0xc08a64));
  dirt.rotation.x = Math.PI;
  dirt.position.y = -2;
  const dirt2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 24), toon(0xa8734f));
  dirt2.rotation.x = Math.PI;
  dirt2.position.set(0.6, -3.2, 0.3);
  island.add(top, rim, dirt, dirt2);

  // flowers & bushes
  const flowerCols = [0xff7eb6, 0xffd27a, 0xffffff, 0xc3a6ff, 0xff9e7a];
  for (let i = 0; i < 34; i++) {
    const a = rand(0, Math.PI * 2), r = rand(1.5, 2.95);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x > 1.4 && z > 0.4) continue; // area papan
    const f = sphere(0.075, toon(pick(flowerCols)), 10);
    f.scale.y = 0.6;
    f.position.set(x, 0.05, z);
    const c = sphere(0.03, toon(0xffe066), 8);
    c.position.set(x, 0.09, z);
    island.add(f, c);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const b = sphere(rand(0.25, 0.4), toon(pick([0x7fd18d, 0x6cc47d, 0x93dea0])), 16);
    b.position.set(Math.cos(a) * 2.85, 0.1, Math.sin(a) * 2.85);
    b.scale.y = 0.75;
    if (Math.sin(a) > 0.6) continue; // jangan tutupi depan
    island.add(b);
  }
}

// Trees (sakura style)
function makeTree(x, z, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.3, 10), toon(0x9b6a4a));
  trunk.position.y = 0.65;
  g.add(trunk);
  const cols = [0xffb3d1, 0xff9ec6, 0xffc9de];
  [[0, 1.55, 0, 0.62], [-0.38, 1.35, 0.1, 0.45], [0.4, 1.4, -0.05, 0.48], [0.05, 1.95, 0.05, 0.42]].forEach(([px, py, pz, r], i) => {
    const b = sphere(r, toon(cols[i % 3]), 20);
    b.position.set(px, py, pz);
    g.add(b);
  });
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  island.add(g);
  return g;
}
const treeL = makeTree(-2.25, -1.05, 1.05);
const treeR = makeTree(2.3, -1.25, 0.95);

// Fairy lights between trees
const bulbs = [];
{
  const a = new THREE.Vector3(-2.05, 1.75, -1.05), b = new THREE.Vector3(2.1, 1.65, -1.25);
  const pts = [];
  const N = 15;
  const cols = [0xffd27a, 0xff7eb6, 0x9be7ff, 0xc3a6ff, 0xfff1a8];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const p = a.clone().lerp(b, u);
    p.y -= 0.55 * (1 - Math.pow(2 * u - 1, 2));
    pts.push(p);
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x5a3d4a }));
  island.add(line);
  for (let i = 1; i < N; i++) {
    const p = pts[Math.round((i / N) * 40)];
    const color = cols[i % cols.length];
    const bulb = sphere(0.05, basic(color), 8);
    bulb.position.copy(p).add(new THREE.Vector3(0, -0.05, 0));
    const glow = glowSprite(color, 0.45, 0.9);
    glow.position.copy(bulb.position);
    island.add(bulb, glow);
    bulbs.push({ glow, phase: i * 0.7 });
  }
}

// Sign board "Happy 2027"
const signCanvas = document.createElement('canvas');
signCanvas.width = 512; signCanvas.height = 256;
const signTex = new THREE.CanvasTexture(signCanvas);
signTex.colorSpace = THREE.SRGBColorSpace;
function drawSign(year = 2027) {
  const x = signCanvas.getContext('2d');
  x.clearRect(0, 0, 512, 256);
  x.fillStyle = '#d8996a';
  x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#a86b45'; x.lineWidth = 14;
  x.beginPath();
  if (x.roundRect) x.roundRect(14, 14, 484, 228, 30); else x.rect(14, 14, 484, 228);
  x.stroke();
  x.textAlign = 'center';
  x.fillStyle = '#fff3e3';
  x.font = '700 56px "Dancing Script", cursive';
  x.fillText('Happy New Year', 256, 92);
  x.font = '400 104px Pacifico, cursive';
  x.fillStyle = '#ff5c95';
  x.fillText(String(year), 256, 205);
  x.font = '48px serif';
  x.fillText('♥', 70, 200); x.fillText('♥', 442, 200);
  signTex.needsUpdate = true;
}
{
  const g = new THREE.Group();
  const wood = toon(0xc98b5a);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 8), wood);
  post.position.y = 0.55;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.07), [wood, wood, wood, wood, new THREE.MeshToonMaterial({ map: signTex, gradientMap: gradTex }), wood]);
  board.position.y = 1.08;
  g.add(post, board);
  g.position.set(2.05, 0, 1.05);
  g.rotation.y = -0.45;
  island.add(g);
}

// Clouds
const clouds = [];
function makeCloud(x, y, z, s) {
  const g = new THREE.Group();
  const m = toon(0xfdf6ff);
  [[0, 0, 0, 0.7], [0.7, -0.1, 0, 0.5], [-0.7, -0.12, 0.05, 0.55], [0.3, 0.35, 0, 0.5], [-0.3, 0.3, 0.1, 0.45]].forEach(([px, py, pz, r]) => {
    const b = sphere(r, m, 16);
    b.position.set(px, py, pz);
    g.add(b);
  });
  g.position.set(x, y, z);
  g.scale.set(s, s * 0.8, s * 0.8);
  world.add(g);
  clouds.push({ g, base: g.position.clone(), phase: rand(0, 6) });
}
makeCloud(-6.5, -1.2, -3, 1.1);
makeCloud(6.8, 0.8, -5, 1.3);
makeCloud(-4.6, -3.4, 2.4, 0.9);
makeCloud(5.2, -3, 1.6, 0.8);
makeCloud(0, 4.5, -9, 1.6);

/* ---------- Bears ---------- */
function makeBear({ fur, belly, accent, girl }) {
  const root = new THREE.Group();
  const g = new THREE.Group(); // inner (buat lompat/goyang)
  root.add(g);
  const m = toon(fur), mb = toon(belly), dark = toon(0x3a2730);

  const body = sphere(0.62, m, 32);
  body.scale.set(1, 1.05, 0.92);
  body.position.y = 0.66;
  const tummy = sphere(0.42, mb, 24);
  tummy.scale.set(1, 1.1, 0.5);
  tummy.position.set(0, 0.6, 0.42);
  g.add(body, tummy);

  // legs
  for (const s of [-1, 1]) {
    const leg = sphere(0.23, m, 16);
    leg.scale.set(1, 0.8, 1.2);
    leg.position.set(s * 0.3, 0.14, 0.18);
    const pad = sphere(0.12, mb, 12);
    pad.scale.set(1, 1, 0.4);
    pad.position.set(s * 0.3, 0.14, 0.44);
    g.add(leg, pad);
  }

  // arms (pivot di bahu)
  const arms = {};
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.5, 0.98, 0.05);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 6, 12), m);
    arm.position.y = -0.26;
    pivot.add(arm);
    pivot.rotation.z = s * 0.35;
    g.add(pivot);
    arms[s] = pivot;
  }

  // head
  const head = new THREE.Group();
  head.position.y = 1.58;
  g.add(head);
  const skull = sphere(0.58, m, 32);
  skull.scale.set(1.08, 0.95, 0.95);
  head.add(skull);
  for (const s of [-1, 1]) {
    const ear = sphere(0.2, m, 16);
    ear.position.set(s * 0.42, 0.42, 0);
    const inner = sphere(0.12, girl ? toon(0xffb6cf) : mb, 12);
    inner.scale.z = 0.5;
    inner.position.set(s * 0.42, 0.42, 0.12);
    head.add(ear, inner);
  }
  const muzzle = sphere(0.22, mb, 20);
  muzzle.scale.set(1.2, 0.85, 0.8);
  muzzle.position.set(0, -0.12, 0.48);
  const nose = sphere(0.07, dark, 12);
  nose.scale.set(1.3, 0.9, 0.9);
  nose.position.set(0, -0.05, 0.64);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 16, Math.PI), dark);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.16, 0.645);
  head.add(muzzle, nose, mouth);

  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.2, 0.06, 0.5);
    eye.add(sphere(0.07, dark, 12));
    const hl = sphere(0.024, basic(0xffffff), 8);
    hl.position.set(0.022, 0.026, 0.055);
    eye.add(hl);
    head.add(eye);
    eyes.push(eye);
    const blush = sphere(0.085, basic(0xff8fb5, { transparent: true, opacity: 0.75 }), 12);
    blush.scale.set(1, 0.6, 0.3);
    blush.position.set(s * 0.34, -0.1, 0.45);
    head.add(blush);
  }

  if (girl) {
    // pita di kepala
    const bow = new THREE.Group();
    const bm = toon(accent);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 12), bm);
      wing.rotation.z = s < 0 ? -Math.PI / 2 : Math.PI / 2;
      wing.position.x = s * 0.15;
      bow.add(wing);
    }
    bow.add(sphere(0.08, bm, 12));
    bow.position.set(0.3, 0.5, 0.12);
    bow.rotation.z = -0.4;
    head.add(bow);
  } else {
    // topi pesta tahun baru
    const hat = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.48, 20), toon(accent));
    cone.position.y = 0.24;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), toon(0xffd27a));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.06;
    const pom = sphere(0.075, toon(0xffffff), 12);
    pom.position.y = 0.5;
    hat.add(cone, band, pom);
    hat.position.set(-0.18, 0.5, 0);
    hat.rotation.z = 0.35;
    head.add(hat);
    // dasi kupu-kupu
    const tie = new THREE.Group();
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.17, 10), toon(0xff5c95));
      w.rotation.z = s < 0 ? -Math.PI / 2 : Math.PI / 2;
      w.position.x = s * 0.09;
      tie.add(w);
    }
    tie.add(sphere(0.05, toon(0xff5c95), 10));
    tie.position.set(0, 1.1, 0.52);
    g.add(tie);
  }

  root.userData = { kind: 'bear', inner: g, head, eyes, arms, jumpT: 1, nextBlink: rand(1, 4), blinkT: 0 };
  return root;
}

const bearBoy = makeBear({ fur: 0xc8946a, belly: 0xf3dcc0, accent: 0x7fb7ff, girl: false });
bearBoy.position.set(-0.78, 0, 0.25);
bearBoy.rotation.y = 0.38;
const bearGirl = makeBear({ fur: 0xf8e4d4, belly: 0xfffaf4, accent: 0xff5c95, girl: true });
bearGirl.position.set(0.78, 0, 0.25);
bearGirl.rotation.y = -0.38;
bearGirl.userData.phase = 1.4;
bearBoy.userData.phase = 0;
const bears = [bearBoy, bearGirl];
bears.forEach((b) => { b.scale.setScalar(0.001); island.add(b); });

// big heart above bears
const bigHeart = new THREE.Mesh(heartGeo, toon(0xff4d8d, { emissive: 0x551030 }));
bigHeart.position.set(0, 3.05, 0.25);
bigHeart.scale.setScalar(0.001);
const bigHeartGlow = glowSprite(0xff6fa5, 2.6, 0.55);
bigHeartGlow.position.copy(bigHeart.position);
bigHeartGlow.visible = false;
island.add(bigHeart, bigHeartGlow);

/* ---------- Gift ---------- */
const gift = new THREE.Group();
const giftBody = new THREE.Group();
const giftLid = new THREE.Group();
{
  const boxM = toon(0xff6f9f), ribM = toon(0xffd166);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), boxM);
  box.position.y = 0.6;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.21, 1.42), ribM);
  r1.position.y = 0.6;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.21, 0.28), ribM);
  r2.position.y = 0.6;
  giftBody.add(box, r1, r2);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.32, 1.56), boxM);
  lid.position.y = 0.16;
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.33, 1.58), ribM);
  l1.position.y = 0.16;
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.33, 0.3), ribM);
  l2.position.y = 0.16;
  const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 12, 24), ribM);
  loopL.position.set(-0.22, 0.52, 0);
  loopL.rotation.z = 0.55;
  const loopR = loopL.clone();
  loopR.position.x = 0.22;
  loopR.rotation.z = -0.55;
  const knot = sphere(0.12, ribM, 12);
  knot.position.y = 0.36;
  giftLid.add(lid, l1, l2, loopL, loopR, knot);
  giftLid.position.y = 1.2;
  gift.add(giftBody, giftLid);
  gift.position.set(0, 0, 0.35);
  gift.userData.kind = 'gift';
  island.add(gift);
}
const giftGlow = glowSprite(0xffc0dc, 4, 0.35);
giftGlow.position.set(0, 0.9, 0.35);
island.add(giftGlow);

/* ---------- Ambient floating hearts ---------- */
const floaters = [];
for (let i = 0; i < (isMobile ? 10 : 18); i++) {
  const m = new THREE.Mesh(heartGeo, pick(heartMats));
  const s = rand(0.18, 0.38);
  m.scale.setScalar(s);
  const a = rand(0, Math.PI * 2), r = rand(4, 9);
  m.position.set(Math.cos(a) * r, rand(-5, 8), Math.sin(a) * r - 2);
  world.add(m);
  floaters.push({ m, speed: rand(0.25, 0.6), spin: rand(-1, 1), phase: rand(0, 6), x0: m.position.x });
}

/* =========================================================
   Particles: heart bursts, confetti, fireworks, lanterns
   ========================================================= */
const bursts = [];
function popHearts(origin, n = 20, power = 1) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(heartGeo, pick(heartMats));
    m.position.copy(origin);
    m.scale.setScalar(0.001);
    scene.add(m);
    bursts.push({
      m, life: 0, max: rand(1.6, 2.6), size: rand(0.18, 0.4),
      v: new THREE.Vector3(rand(-1.6, 1.6) * power, rand(2.2, 4.5) * power, rand(-1, 1.6) * power),
      spin: rand(-4, 4),
    });
  }
}

const confettiGeo = new THREE.PlaneGeometry(0.07, 0.13);
const confettiMats = [0xff7eb6, 0xffd27a, 0x9be7ff, 0xc3a6ff, 0xffffff, 0x8ef0b2].map((c) => basic(c, { side: THREE.DoubleSide }));
const confetti = [];
function throwConfetti(origin, n = 140) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confettiGeo, pick(confettiMats));
    m.position.copy(origin);
    scene.add(m);
    const a = rand(0, Math.PI * 2), sp = rand(2, 6);
    confetti.push({
      m, life: 0, max: rand(3, 5),
      v: new THREE.Vector3(Math.cos(a) * sp * 0.7, rand(4, 8.5), Math.sin(a) * sp * 0.5 + 1),
      r: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)),
    });
  }
}

const fireworks = [];
function launchFirework(opt = {}) {
  const hue = opt.hue ?? Math.random();
  const col = new THREE.Color().setHSL(hue, 1, 0.62);
  const col2 = new THREE.Color().setHSL((hue + rand(0.05, 0.2)) % 1, 1, 0.78);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const rocket = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.7, map: glowTex, color: col2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const z = opt.z ?? rand(-18, -7);
  // sebar kembang api sesuai lebar layar (HP potret lebih sempit)
  const dist = camera.position.z - z;
  const halfW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist * camera.aspect;
  const xr = Math.min(13, halfW * 0.75);
  const portrait = camera.aspect < 0.8;
  rocket.position.set(opt.x != null ? THREE.MathUtils.clamp(opt.x, -xr, xr) : rand(-xr, xr), -7, z);
  scene.add(rocket);
  fireworks.push({ stage: 'rise', rocket, peak: opt.y ?? (portrait ? rand(5, 13) : rand(4, 10)), speed: rand(10, 13), col, col2, heart: opt.heart ?? Math.random() < 0.22, t: 0, small: portrait });
}
function explode(fw) {
  const N = isMobile ? 110 : 180;
  const pos = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const vel = [];
  const sp = rand(4.5, 6.5) * (fw.small ? 0.72 : 1);
  for (let i = 0; i < N; i++) {
    let v;
    if (fw.heart) {
      const t = (i / N) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      v = new THREE.Vector3(x / 17, y / 17 + 0.15, rand(-0.08, 0.08)).multiplyScalar(sp * rand(0.95, 1.05));
    } else {
      const u = rand(-1, 1), th = rand(0, Math.PI * 2), r = Math.sqrt(1 - u * u);
      v = new THREE.Vector3(r * Math.cos(th), u, r * Math.sin(th)).multiplyScalar(sp * rand(0.55, 1));
    }
    vel.push(v);
    const c = i % 3 === 0 ? fw.col2 : fw.col;
    colors.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.45, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.position.copy(fw.rocket.position);
  scene.add(pts);
  scene.remove(fw.rocket);
  fw.rocket.geometry.dispose(); fw.rocket.material.dispose();
  // flash
  const flash = glowSprite(fw.col, 6, 0.9);
  flash.position.copy(pts.position);
  scene.add(flash);
  Object.assign(fw, { stage: 'burst', pts, vel, flash, life: 0, max: rand(2, 2.6) });
}
function fireworkShow(count = 12, spread = 4000) {
  for (let i = 0; i < count; i++) setTimeout(() => launchFirework({ heart: i % 4 === 0 }), (i / count) * spread + rand(0, 300));
}

const lanterns = [];
const lanternMat = basic(0xffa94d, { transparent: true, side: THREE.DoubleSide });
const lanternTopMat = basic(0xd9622b, { transparent: true });
function releaseLanterns(n = 7) {
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 14, 1, true), lanternMat);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14), lanternTopMat);
      top.position.y = 0.22;
      const glow = glowSprite(0xffb347, 1.5, 0.85);
      const flame = glowSprite(0xfff1b0, 0.35, 1);
      flame.position.y = -0.17;
      g.add(body, top, glow, flame);
      g.position.set(rand(-2.2, 2.2), rand(0, 1), rand(-0.5, 2));
      scene.add(g);
      lanterns.push({ g, vy: rand(0.55, 0.95), phase: rand(0, 6), life: 0, glow });
    }, i * 380);
  }
}

/* =========================================================
   Gift opening sequence
   ========================================================= */
function openGift() {
  if (S.opened) return;
  S.opened = true;
  $('#intro').classList.add('gone');
  vibrate([30, 40, 60]);
  enableGyro();

  const music = $('#bgm');
  if (MEM.musik) {
    music.volume = 0.6;
    music.play().then(() => $('#btnMusic').classList.add('playing')).catch(() => {});
  }

  // shake
  tween({ dur: 0.7, fn: ease.linear, update: (k) => { gift.rotation.z = Math.sin(k * Math.PI * 9) * 0.12 * (1 - k); gift.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.08); } });
  // lid flies
  tween({
    dur: 1.1, delay: 0.7, fn: ease.outCubic,
    update: (k) => { giftLid.position.y = 1.2 + k * 4.5; giftLid.rotation.x = -k * 1.6; giftLid.rotation.z = k * 0.9; giftLid.position.x = k * 1.2; giftLid.scale.setScalar(1 - k * 0.999); },
  });
  setTimeout(() => {
    const o = new THREE.Vector3();
    gift.getWorldPosition(o);
    o.y += 1.2;
    popHearts(o, 26, 1);
    throwConfetti(o, isMobile ? 90 : 160);
  }, 800);
  // body shrink
  tween({ dur: 0.55, delay: 0.9, fn: ease.inBack, update: (k) => { giftBody.scale.setScalar(Math.max(0.001, 1 - k)); giftGlow.material.opacity = 0.35 * (1 - k); }, done: () => { gift.visible = false; giftGlow.visible = false; } });
  // bears pop out
  bears.forEach((b, i) => tween({ dur: 1.4, delay: 1.15 + i * 0.15, fn: ease.outElastic, update: (k) => b.scale.setScalar(Math.max(0.001, k)) }));
  tween({ dur: 1.2, delay: 1.8, fn: ease.outBack, update: (k) => bigHeart.scale.setScalar(Math.max(0.001, k * 0.85)), done: () => { bigHeartGlow.visible = true; } });
  // camera pulls back
  const from = S.camBase.clone(), to = new THREE.Vector3(0, 2.5, 10.2);
  const lFrom = S.lookBase.clone(), lTo = new THREE.Vector3(0, 1.35, 0);
  tween({ dur: 2.8, delay: 0.6, fn: ease.inOutCubic, update: (k) => { S.camBase.lerpVectors(from, to, k); S.lookBase.lerpVectors(lFrom, lTo, k); } });

  setTimeout(() => {
    document.body.classList.remove('locked');
    document.body.classList.add('opened');
    fireworkShow(5, 2000);
    S.nextFw = clock.elapsedTime + 4;
  }, 1900);
}

/* =========================================================
   Interaction (raycast click on bears / gift)
   ========================================================= */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function hitTest(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const targets = S.opened ? bears : [gift];
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return null;
  let o = hits[0].object;
  while (o && !o.userData.kind) o = o.parent;
  return o;
}
addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  const hit = hitTest(e);
  if (!hit) return;
  if (hit.userData.kind === 'gift') return openGift();
  if (hit.userData.kind === 'bear') {
    hit.userData.jumpT = 0;
    vibrate(25);
    const p = new THREE.Vector3();
    hit.userData.head.getWorldPosition(p);
    popHearts(p, 8, 0.6);
    const lines = hit === bearGirl
      ? ['Hehe, aku sayang kamu 💕', 'Jangan dicolek terus, malu 🙈', 'Tahun depan bareng lagi ya 🥺', 'Peluk dulu dong 🤗']
      : ['Aku juga sayang kamu! 💖', 'Siap jagain kamu di 2027 🫡', 'Kamu cantik banget hari ini ✨', 'Mau jalan-jalan nggak? 🍦'];
    toast(pick(lines));
  }
});
let hoverRaf = 0;
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  S.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (hoverRaf) return;
  hoverRaf = requestAnimationFrame(() => {
    hoverRaf = 0;
    canvas.style.cursor = e.target === canvas && hitTest(e) ? 'pointer' : 'default';
  });
});

/* =========================================================
   Animation loop
   ========================================================= */
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const tmpV = new THREE.Vector3();

function zoomMul() {
  const a = innerWidth / innerHeight;
  return a < 0.6 ? 1.9 : a < 0.8 ? 1.65 : a < 1.05 ? 1.3 : 1;
}

/* ---------- Gyroscope parallax (HP) ---------- */
let gyroOn = false;
function onOrient(e) {
  if (e.gamma == null) return;
  gyroOn = true;
  S.mouse.set(THREE.MathUtils.clamp(e.gamma / 30, -1, 1), THREE.MathUtils.clamp((e.beta - 45) / -30, -1, 1));
}
function enableGyro() {
  if (!isTouch) return;
  const D = window.DeviceOrientationEvent;
  if (!D) return;
  if (typeof D.requestPermission === 'function') {
    // iOS: wajib minta izin di dalam aksi klik
    D.requestPermission().then((r) => r === 'granted' && addEventListener('deviceorientation', onOrient)).catch(() => {});
  } else addEventListener('deviceorientation', onOrient);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  updateTweens(dt);

  // camera follows mouse + scroll
  const sp = S.scroll;
  const zm = zoomMul();
  const pm = isTouch ? 0.9 : 0.7;
  camTarget.set(S.camBase.x + S.mouse.x * pm, S.camBase.y + S.mouse.y * 0.35 + sp * 1.2, S.camBase.z * zm);
  camera.position.lerp(camTarget, 0.05);
  tmpV.copy(S.lookBase);
  tmpV.y += sp * 0.6;
  S.lookCur.lerp(tmpV, 0.08);
  camera.lookAt(S.lookCur);

  world.rotation.y = Math.sin(sp * Math.PI * 2) * 0.55 + Math.sin(t * 0.25) * 0.08;
  world.position.y = Math.sin(t * 0.8) * 0.08 - sp * 0.4;
  stars.rotation.y = t * 0.006;
  moonGlow.material.opacity = 0.5 + Math.sin(t * 0.8) * 0.06;

  // gift idle hop
  if (!S.opened) {
    const hop = Math.max(0, Math.sin(t * 3.2)) ;
    gift.position.y = Math.pow(hop, 3) * 0.12;
    giftLid.rotation.z = Math.sin(t * 6.4) * 0.03 * hop;
    giftGlow.material.opacity = 0.3 + Math.sin(t * 2) * 0.08;
  }

  // bears
  for (const b of bears) {
    const u = b.userData, ph = u.phase;
    let y = Math.abs(Math.sin(t * 2 + ph)) * 0.04;
    if (u.jumpT < 1) {
      u.jumpT = Math.min(1, u.jumpT + dt * 1.9);
      y += Math.sin(u.jumpT * Math.PI) * 0.7;
      u.inner.rotation.y = u.jumpT * Math.PI * 2;
    } else u.inner.rotation.y = 0;
    u.inner.position.y = y;
    u.inner.rotation.z = Math.sin(t * 1.6 + ph) * 0.04;
    u.head.rotation.z = Math.sin(t * 1.3 + ph) * 0.12;
    u.head.rotation.x = Math.sin(t * 0.9 + ph) * 0.06;
    // blink
    u.nextBlink -= dt;
    if (u.nextBlink <= 0) { u.blinkT = 0.16; u.nextBlink = rand(2, 5); }
    if (u.blinkT > 0) u.blinkT -= dt;
    const sy = u.blinkT > 0 ? 0.12 : 1;
    u.eyes.forEach((e) => (e.scale.y = sy));
  }
  // holding hands + waving
  bearBoy.userData.arms[1].rotation.z = 0.95 + Math.sin(t * 2) * 0.05;
  bearGirl.userData.arms[-1].rotation.z = -0.95 - Math.sin(t * 2) * 0.05;
  bearGirl.userData.arms[1].rotation.z = 2.5 + Math.sin(t * 7) * 0.35;
  bearBoy.userData.arms[-1].rotation.z = -0.35 - Math.max(0, Math.sin(t * 0.7)) * 0.25;

  // big heart beat
  if (bigHeart.scale.x > 0.5) {
    const beat = 0.85 * (1 + Math.max(0, Math.sin(t * 6)) * 0.12);
    bigHeart.scale.setScalar(beat);
  }
  bigHeart.rotation.y = Math.sin(t * 1.2) * 0.5;
  bigHeart.position.y = 3.05 + Math.sin(t * 1.5) * 0.1;
  bigHeartGlow.position.y = bigHeart.position.y;
  bigHeartGlow.material.opacity = 0.45 + Math.sin(t * 6) * 0.12;

  // fairy lights twinkle
  for (const b of bulbs) b.glow.material.opacity = 0.55 + Math.sin(t * 3 + b.phase) * 0.4;

  // clouds drift
  for (const c of clouds) {
    c.g.position.x = c.base.x + Math.sin(t * 0.2 + c.phase) * 0.6;
    c.g.position.y = c.base.y + Math.sin(t * 0.5 + c.phase) * 0.15;
  }

  // floating hearts
  for (const f of floaters) {
    f.m.position.y += f.speed * dt;
    f.m.position.x = f.x0 + Math.sin(t * 0.8 + f.phase) * 0.4;
    f.m.rotation.y += f.spin * dt;
    if (f.m.position.y > 9) f.m.position.y = -6;
  }

  // heart bursts
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    b.v.y -= 3.2 * dt;
    b.v.multiplyScalar(Math.pow(0.985, dt * 60));
    b.m.position.addScaledVector(b.v, dt);
    b.m.rotation.y += b.spin * dt;
    const k = b.life / b.max;
    const s = k < 0.15 ? (k / 0.15) * b.size : k > 0.75 ? ((1 - k) / 0.25) * b.size : b.size;
    b.m.scale.setScalar(Math.max(0.001, s));
    if (k >= 1) { scene.remove(b.m); bursts.splice(i, 1); }
  }

  // confetti
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.life += dt;
    c.v.y -= 6 * dt;
    c.v.multiplyScalar(Math.pow(0.96, dt * 60));
    c.v.y = Math.max(c.v.y, -1.4);
    c.m.position.addScaledVector(c.v, dt);
    c.m.position.x += Math.sin(c.life * 4 + i) * 0.01;
    c.m.rotation.x += c.r.x * dt; c.m.rotation.y += c.r.y * dt; c.m.rotation.z += c.r.z * dt;
    if (c.life > c.max) { scene.remove(c.m); confetti.splice(i, 1); }
  }

  // fireworks
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const fw = fireworks[i];
    if (fw.stage === 'rise') {
      fw.t += dt;
      fw.rocket.position.y += fw.speed * dt;
      fw.rocket.position.x += Math.sin(fw.t * 20) * 0.01;
      fw.rocket.material.opacity = 0.6 + Math.random() * 0.4;
      if (fw.rocket.position.y >= fw.peak) explode(fw);
    } else {
      fw.life += dt;
      const p = fw.pts.geometry.attributes.position;
      const drag = Math.pow(0.975, dt * 60);
      for (let j = 0; j < fw.vel.length; j++) {
        const v = fw.vel[j];
        v.multiplyScalar(drag);
        v.y -= 1.8 * dt;
        p.array[j * 3] += v.x * dt;
        p.array[j * 3 + 1] += v.y * dt;
        p.array[j * 3 + 2] += v.z * dt;
      }
      p.needsUpdate = true;
      const k = fw.life / fw.max;
      fw.pts.material.opacity = 1 - k * k;
      fw.pts.material.size = 0.45 * (1 - k * 0.5) * (0.85 + Math.random() * 0.3);
      fw.flash.material.opacity = Math.max(0, 0.9 - fw.life * 3);
      if (k >= 1) {
        scene.remove(fw.pts, fw.flash);
        fw.pts.geometry.dispose(); fw.pts.material.dispose(); fw.flash.material.dispose();
        fireworks.splice(i, 1);
      }
    }
  }
  if (S.opened && S.heroVisible && t > S.nextFw) {
    launchFirework();
    S.nextFw = t + (S.newYear ? rand(0.5, 1.4) : rand(2.5, 5));
  }

  // lanterns
  for (let i = lanterns.length - 1; i >= 0; i--) {
    const l = lanterns[i];
    l.life += dt;
    l.g.position.y += l.vy * dt;
    l.g.position.x += Math.sin(l.life * 0.9 + l.phase) * 0.006;
    l.g.rotation.z = Math.sin(l.life * 1.2 + l.phase) * 0.12;
    l.glow.material.opacity = 0.7 + Math.sin(l.life * 8 + l.phase) * 0.15;
    if (l.g.position.y > 22) { scene.remove(l.g); lanterns.splice(i, 1); }
  }

  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  S.scroll = max > 0 ? scrollY / max : 0;
}, { passive: true });

/* =========================================================
   Content (from config.json & data/memories.json)
   ========================================================= */
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url);
  return r.json();
}

function fillContent() {
  $$('[data-bind]').forEach((el) => {
    const v = CONFIG[el.dataset.bind];
    if (v != null) el.textContent = v;
  });
  document.title = `Selamat Tahun Baru ${CONFIG.tahunBaru}, ${CONFIG.namaKamu} 💖`;

  // terima kasih
  $('#thanksGrid').innerHTML = (CONFIG.terimaKasih || []).map((x, i) => `
    <article class="card reveal" style="--d:${(i % 3) * 110}ms">
      <div class="card-emoji">${esc(x.emoji)}</div>
      <h3>${esc(x.judul)}</h3>
      <p>${esc(x.isi)}</p>
    </article>`).join('');

  // kesalahan & maaf (kalau ada field "tapi", pakai flip-card; kalau tidak, pakai kartu biasa)
  $('#grumbleGrid').innerHTML = (CONFIG.kekesalan || []).map((x, i) => x.tapi ? `
    <div class="flip reveal" style="--d:${(i % 3) * 110}ms">
      <div class="flip-inner">
        <div class="flip-face front">
          <div class="card-emoji">${esc(x.emoji)}</div>
          <h3>${esc(x.judul)}</h3>
          <p>${esc(x.isi)}</p>
          <small>${TAP} buat lihat balasannya →</small>
        </div>
        <div class="flip-face back">
          <div class="card-emoji">🥰</div>
          <h3>Tapi…</h3>
          <p>${esc(x.tapi)}</p>
          <small>${TAP} lagi buat balik ↺</small>
        </div>
      </div>
    </div>` : `
    <article class="card reveal" style="--d:${(i % 3) * 110}ms">
      <div class="card-emoji">${esc(x.emoji)}</div>
      <h3>${esc(x.judul)}</h3>
      <p>${esc(x.isi)}</p>
    </article>`).join('');
  $$('.flip').forEach((f) => f.addEventListener('click', () => {
    f.classList.toggle('flipped');
    vibrate(15);
    if (f.classList.contains('flipped')) {
      const p = new THREE.Vector3();
      bearGirl.userData.head.getWorldPosition(p);
      popHearts(p, 4, 0.5);
    }
  }));

  // harapan
  $('#wishList').innerHTML = (CONFIG.harapan || []).map((w, i) => `
    <li class="reveal" style="--d:${i * 90}ms"><span class="lan">🏮</span><span>${esc(w)}</span></li>`).join('');

  buildGallery();
  buildNav();
  buildSwipeHints();

  // ganti kata "klik" jadi "ketuk" di HP
  if (isTouch) {
    $$('.bear-hint, #kekesalan .section-sub, #envHint').forEach((el) => (el.textContent = el.textContent.replace(/klik/g, 'ketuk')));
  }
}

/* ---------- Carousel geser (HP) ---------- */
function buildSwipeHints() {
  $$('.grid').forEach((grid) => {
    const n = grid.children.length;
    const hint = document.createElement('div');
    hint.className = 'swipe-hint';
    hint.innerHTML = `<div class="sw-dots">${'<i></i>'.repeat(n)}</div><span>geser ke samping 👉</span>`;
    grid.after(hint);
    const dots = $$('i', hint);
    const update = () => {
      const items = [...grid.children];
      const mid = grid.scrollLeft + grid.clientWidth / 2;
      let best = 0, bd = Infinity;
      items.forEach((it, i) => { const d = Math.abs(it.offsetLeft + it.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
      dots.forEach((d, i) => d.classList.toggle('on', i === best));
      if (best > 0) hint.classList.add('used');
    };
    grid.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    update();
  });
}

/* ---------- Gallery + Lightbox ---------- */
function buildGallery() {
  const items = MEM.kenangan || [];
  const gal = $('#gallery');
  if (!items.length) {
    const ph = [['📸', 'Foto pertama kita'], ['🎬', 'Video lucu kamu'], ['🌅', 'Jalan-jalan sore'], ['🍰', 'Ulang tahun kamu'], ['🎡', 'Kencan seru'], ['🌙', 'Malam tahun baru']];
    gal.innerHTML = ph.map(([e, t], i) => `
      <figure class="polaroid reveal" style="--r:${rand(-4, 4).toFixed(1)}deg;--d:${(i % 3) * 100}ms">
        <div class="media-wrap ph">${e}</div>
        <figcaption>${t}<span>segera diisi 💕</span></figcaption>
      </figure>`).join('');
    gal.insertAdjacentHTML('afterend', `<p class="gallery-note reveal">Taruh foto &amp; video kalian di folder <code>kenangan/</code> (contoh nama: <code>2026-02-14_Valentine pertama.jpg</code>), lalu refresh halaman ini ✨</p>`);
    return;
  }
  const f = MEM.jumlahFoto || 0, v = MEM.jumlahVideo || 0;
  const label = f && v ? `${f} foto & ${v} video` : v ? `${v} video kenangan` : `${f} foto kenangan`;
  $('#memoryCount').textContent = `${label} yang pengin aku abadikan selamanya`;
  gal.classList.toggle('few', items.length < 3);
  gal.innerHTML = items.map((m, i) => {
    const media = m.tipe === 'video'
      ? `<div class="media-wrap"><video src="${m.src}#t=0.1" muted playsinline loop preload="metadata"></video><span class="play">▶</span></div>`
      : `<div class="media-wrap"><img src="${m.src}" loading="lazy" alt="${esc(m.judul)}"></div>`;
    return `<figure class="polaroid reveal" data-i="${i}" style="--r:${rand(-4, 4).toFixed(1)}deg;--d:${(i % 3) * 100}ms">
      ${media}
      <figcaption>${esc(m.judul || 'Kenangan kita')}${m.tanggal ? `<span>${esc(m.tanggal)}</span>` : ''}</figcaption>
    </figure>`;
  }).join('');
  $$('.polaroid', gal).forEach((fig) => {
    fig.addEventListener('click', () => openLightbox(+fig.dataset.i));
    const v = $('video', fig);
    if (v && !isTouch) {
      fig.addEventListener('mouseenter', () => v.play().catch(() => {}));
      fig.addEventListener('mouseleave', () => v.pause());
    }
  });
}

let lbIndex = 0;
function openLightbox(i) {
  const items = MEM.kenangan;
  lbIndex = (i + items.length) % items.length;
  const m = items[lbIndex];
  const lb = $('#lightbox');
  const stage = $('.lb-stage', lb);
  stage.innerHTML = m.tipe === 'video'
    ? `<video src="${m.src}" controls autoplay playsinline></video>`
    : `<img src="${m.src}" alt="${esc(m.judul)}">`;
  $('.lb-caption', lb).innerHTML = `
    ${m.tanggal ? `<div class="tgl">${esc(m.tanggal)}</div>` : ''}
    <h3>${esc(m.judul || 'Kenangan kita')}</h3>
    ${m.cerita ? `<p>${esc(m.cerita)}</p>` : ''}`;
  lb.classList.remove('hidden');
  $('#bgm').volume = m.tipe === 'video' ? 0.12 : 0.6;
}
function closeLightbox() {
  const lb = $('#lightbox');
  lb.classList.add('hidden');
  $('.lb-stage', lb).innerHTML = '';
  $('#bgm').volume = 0.6;
}
$('.lb-close').addEventListener('click', closeLightbox);
$('.lb-prev').addEventListener('click', () => openLightbox(lbIndex - 1));
$('.lb-next').addEventListener('click', () => openLightbox(lbIndex + 1));
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox' || e.target.classList.contains('lb-stage')) closeLightbox(); });
// geser kiri/kanan di HP untuk ganti foto, geser ke bawah untuk tutup
{
  let sx = 0, sy = 0;
  const lb = $('#lightbox');
  lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (e.target.tagName === 'VIDEO' && Math.abs(e.changedTouches[0].clientX - sx) < 80) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) openLightbox(lbIndex + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLightbox();
  });
}
addEventListener('keydown', (e) => {
  if ($('#lightbox').classList.contains('hidden')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
  if (e.key === 'ArrowRight') openLightbox(lbIndex + 1);
});

/* ---------- Nav dots & reveal ---------- */
function buildNav() {
  const nav = $('#dots');
  const panels = $$('.panel');
  nav.innerHTML = panels.map((p) => `<a href="#${p.id}" data-id="${p.id}"><span>${p.dataset.label}</span></a>`).join('');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        $$('a', nav).forEach((a) => a.classList.toggle('active', a.dataset.id === en.target.id));
        S.heroVisible = en.target.id === 'hero' || en.target.id === 'penutup';
      }
    });
  }, { threshold: 0.45 });
  panels.forEach((p) => io.observe(p));
}
function observeReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('show'); io.unobserve(en.target); }
    });
  }, { threshold: 0.15 });
  $$('.reveal').forEach((el) => io.observe(el));
}

/* ---------- Countdown ---------- */
function startCountdown() {
  const target = new Date(CONFIG.tahunBaru, 0, 1, 0, 0, 0).getTime();
  const pad = (n) => String(n).padStart(2, '0');
  const big = $('#bigCount');
  let lastBig = null;
  const setNewYear = () => {
    S.newYear = true;
    $('#countdown').classList.add('hidden');
    const lbl = $('#cd-label');
    lbl.classList.add('party');
    lbl.textContent = `🎉 Selamat Tahun Baru ${CONFIG.tahunBaru}! Tahun ini juga bareng kamu ya 💖`;
  };
  if (Date.now() >= target) { setNewYear(); return; }

  const tick = () => {
    const diff = target - Date.now();
    if (diff <= 0) {
      clearInterval(iv);
      setNewYear();
      big.className = 'big-count party';
      big.innerHTML = `🎉<br>${CONFIG.tahunBaru}<br>💖`;
      fireworkShow(28, 7000);
      releaseLanterns(6);
      setTimeout(() => big.classList.add('hidden'), 6500);
      return;
    }
    const d = Math.floor(diff / 864e5), h = Math.floor(diff / 36e5) % 24, m = Math.floor(diff / 6e4) % 60, s = Math.floor(diff / 1e3) % 60;
    $('#cd-d').textContent = d;
    $('#cd-days-box').classList.toggle('hidden', d === 0);
    $('#cd-h').textContent = pad(h);
    $('#cd-m').textContent = pad(m);
    $('#cd-s').textContent = pad(s);
    const sec = Math.ceil(diff / 1000);
    if (S.opened && sec <= 10 && sec !== lastBig) {
      lastBig = sec;
      big.className = 'big-count';
      void big.offsetWidth;
      big.classList.add('tick');
      big.textContent = sec;
      launchFirework({ y: 7 });
    }
  };
  const iv = setInterval(tick, 200);
  tick();
}

/* ---------- Letter ---------- */
let letterOpened = false;
function openLetter() {
  if (letterOpened) return;
  letterOpened = true;
  const env = $('#envelope');
  env.classList.add('open');
  $('#envHint').textContent = 'dibaca pelan-pelan ya… (klik suratnya buat langsung lihat semua)';
  setTimeout(() => {
    env.classList.add('hidden');
    $('#letter').classList.remove('hidden');
    typeLetter();
  }, 1200);
}
function typeLetter() {
  const box = $('#letterText');
  const paras = String(CONFIG.surat || '').split(/\n\s*\n/);
  let pi = 0, ci = 0, p = null, skip = false;
  $('#letter').addEventListener('click', () => (skip = true));
  const done = () => {
    const last = (paras[paras.length - 1] || '').trim();
    if (!last.startsWith('Aku')) $('.letter-sign').classList.remove('hidden');
    launchFirework({ heart: true, y: 8, x: 0, z: -10 });
    setTimeout(() => launchFirework({ heart: true, y: 7, x: -6, z: -12 }), 500);
    setTimeout(() => launchFirework({ heart: true, y: 7, x: 6, z: -12 }), 900);
  };
  const step = () => {
    if (skip) {
      box.innerHTML = paras.map((x) => `<p>${esc(x)}</p>`).join('');
      return done();
    }
    if (pi >= paras.length) return done();
    const txt = paras[pi];
    if (!p) { p = document.createElement('p'); p.className = 'typing'; box.append(p); }
    ci++;
    p.textContent = txt.slice(0, ci);
    if (ci >= txt.length) {
      p.classList.remove('typing');
      p = null; pi++; ci = 0;
      setTimeout(step, 260);
      return;
    }
    setTimeout(step, /[.,!?…:]/.test(txt[ci - 1]) ? 85 : 16);
  };
  step();
}

/* ---------- Buttons ---------- */
$('#btnOpen').addEventListener('click', openGift);
$('#btnFireworks').addEventListener('click', () => {
  fireworkShow(16, 4500);
  toast('Selamat tahun baru, Sayang! 🎆💖');
});
$('#btnLantern').addEventListener('click', () => {
  const lis = $$('#wishList li');
  releaseLanterns(Math.max(5, lis.length));
  lis.forEach((li, i) => setTimeout(() => li.classList.add('flown'), i * 380));
  setTimeout(() => toast('Harapan kita udah terbang ke langit ✨🏮'), 600);
  window.scrollTo({ top: $('#harapan').offsetTop - 40, behavior: 'smooth' });
});
$('#envelope').addEventListener('click', openLetter);
$('#envelope').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openLetter(); });
$('#btnMusic').addEventListener('click', () => {
  const a = $('#bgm'), b = $('#btnMusic');
  if (a.paused) { a.play().then(() => b.classList.add('playing')).catch(() => {}); }
  else { a.pause(); b.classList.remove('playing'); }
});

/* =========================================================
   Boot
   ========================================================= */
async function boot() {
  animate();
  try {
    CONFIG = await getJSON('config.json');
  } catch {
    $('#loaderText').innerHTML = 'Website ini harus dijalankan lewat Python ya 💡<br><br>Buka terminal di folder ini lalu ketik:<br><code>python server.py</code>';
    return;
  }
  try { MEM = await getJSON('data/memories.json'); } catch { /* belum ada kenangan */ }

  fillContent();
  observeReveal();
  startCountdown();
  if (MEM.musik) {
    $('#bgm').src = MEM.musik;
    $('#btnMusic').classList.remove('hidden');
  }
  drawSign(CONFIG.tahunBaru);
  document.fonts.ready.then(() => drawSign(CONFIG.tahunBaru));
  setTimeout(() => $('#loader').classList.add('done'), 2200);
  if (new URLSearchParams(location.search).has('buka')) setTimeout(openGift, 900);
}
boot();
