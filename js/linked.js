// Missing Link hero: words become the link.
// A cloud of light particles spells STRATEGY, then BRAND, then GROWTH; then every particle spirals
// into the Missing Link mark and it locks with a flash. The cursor pushes particles aside.
// All motion runs on the GPU from one clock (uTime), so replay just rewinds it.
//   0.2  to 1.9   the cloud sweeps in and forms STRATEGY (cyan)
//   2.6  to 4.1   it breaks apart and re-forms as BRAND (blue)
//   4.6  to 6.1   then GROWTH (magenta)
//   6.6  to 9.0   every particle spirals into the mark, coloured like the logo
//   LOCK          the mark locks: flash and a shockwave
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// The composer encodes the clear colour twice and ACES darkens it; calibrated to read as night #13142B.
const CLEAR = new THREE.Color().setRGB(0.001636, 0.001623, 0.004000);
const STAGGER = 0.45;  // particles leave and arrive up to this many seconds apart
const LOCK = 8.75;     // the mark is complete
const END = 9.8;

const WORDS = ['STRATEGY', 'BRAND', 'GROWTH'];
// the mark, from the #ml-mark sprite (viewBox 0 0 100 50)
const LOGO = [
  { d: 'M36.5 15.5 L29 8 Q25 4 21 8 L8 21 Q4 25 8 29 L21 42 Q25 46 29 42 L36.5 34.5', w: 9.5, grad: [[10, 6], [34, 44], ['#14F1F2', '#0A63FF', '#2450E6'], [0, 0.55, 1]] },
  { d: 'M63.5 34.5 L71 42 Q75 46 79 42 L92 29 Q96 25 92 21 L79 8 Q75 4 71 8 L63.5 15.5', w: 9.5, grad: [[90, 6], [66, 44], ['#FF55E6', '#9A14E6', '#6A2BE6'], [0, 0.5, 1]] },
  { d: 'M38.25 30.35 L43.35 36.05 M41.93 27.07 L47.03 32.77 M45.61 23.79 L50.71 29.49 M49.29 20.51 L54.39 26.21 M52.97 17.23 L58.07 22.93 M56.65 13.95 L61.75 19.65', w: 2.3, grad: [[38, 14], [62, 36], ['#14F1F2', '#3A2BFF', '#FF3FE0'], [0, 0.5, 1]] },
];
const LOGO_WIDTH = 1.35; // in the same units as the words (STRATEGY spans -1..1, so 2 wide)

// Every lit pixel of a drawing, as points. `draw` paints on a fresh canvas of the given size.
function pixels(w, h, draw, step = 2) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g);
  const data = g.getImageData(0, 0, w, h).data;
  const pts = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > 128) pts.push(x, y);
  return pts;
}
function pick(pts, n, step, map, out, offset) { // n random points from pts, jittered inside their pixel cell
  const count = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const k = (Math.random() * count) | 0;
    map(pts[k * 2] + Math.random() * step, pts[k * 2 + 1] + Math.random() * step, out, (offset + i) * 3);
  }
}
function gradient([ax, ay], [bx, by], hexes, stops) {
  const cols = hexes.map((h) => new THREE.Color(h));
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  return (x, y, out) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2));
    let k = 1;
    while (k < stops.length - 1 && t > stops[k]) k++;
    return out.copy(cols[k - 1]).lerp(cols[k], (t - stops[k - 1]) / (stops[k] - stops[k - 1]));
  };
}

function buildTargets(n, font) {
  const FS = 160, STEP = 2;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `${FS}px ${font}`;
  const widths = WORDS.map((w) => measure.measureText(w).width);
  const ref = Math.max(...widths); // the longest word spans -1..1
  const words = WORDS.map((word, i) => {
    const w = Math.ceil(widths[i] + 40), h = Math.ceil(FS * 1.4);
    const pts = pixels(w, h, (g) => {
      g.font = `${FS}px ${font}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(word, w / 2, h / 2);
    }, STEP);
    const arr = new Float32Array(n * 3);
    pick(pts, n, STEP, (x, y, out, o) => {
      out[o] = ((x - w / 2) / ref) * 2;
      out[o + 1] = (-(y - h / 2) / ref) * 2;
      out[o + 2] = (Math.random() - 0.5) * 0.06;
    }, arr, 0);
    return arr;
  });

  // the mark: each stroke gets particles in proportion to its area, and the logo's own colours
  const S = 12, LW = 100 * S, LH = 50 * S;
  const parts = LOGO.map((p) => pixels(LW, LH, (g) => {
    g.scale(S, S); g.lineJoin = 'round'; g.lineCap = p.w < 5 ? 'round' : 'butt'; g.lineWidth = p.w; g.strokeStyle = '#fff';
    g.stroke(new Path2D(p.d));
  }, STEP));
  const total = parts.reduce((a, p) => a + p.length, 0);
  const logo = new Float32Array(n * 3), logoCol = new Float32Array(n * 3);
  const col = new THREE.Color();
  let at = 0;
  parts.forEach((pts, i) => {
    const count = i === parts.length - 1 ? n - at : Math.round((pts.length / total) * n);
    const grad = gradient(...LOGO[i].grad);
    pick(pts, count, STEP, (x, y, out, o) => {
      const lx = x / S, ly = y / S; // back in logo units
      out[o] = ((lx - 50) / 92) * LOGO_WIDTH; // centred, LOGO_WIDTH wide
      out[o + 1] = (-(ly - 25) / 92) * LOGO_WIDTH;
      out[o + 2] = (Math.random() - 0.5) * 0.05;
      grad(lx, ly, col);
      logoCol[o] = col.r; logoCol[o + 1] = col.g; logoCol[o + 2] = col.b;
    }, logo, at);
    at += count;
  });
  return { words, logo, logoCol };
}

const vertexShader = /* glsl */ `
  uniform float uTime, uSize, uPR, uFlash, uMouseK, uScale;
  uniform vec2 uCenter;
  uniform vec3 uMouse; // world x, y and radius
  attribute vec3 aP0, aP1, aP2, aP3, aP4, aC4;
  attribute vec4 aRnd;
  varying vec3 vColor;
  const vec3 CYAN = vec3(0.027, 0.79, 0.89), BLUE = vec3(0.069, 0.147, 1.0), MAGENTA = vec3(0.905, 0.105, 0.79);
  float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  float prog(float s, float d) { return clamp((uTime - s - aRnd.x * ${STAGGER.toFixed(2)}) / d, 0.0, 1.0); }
  void main() {
    float p1 = prog(0.2, 1.3), p2 = prog(2.6, 1.05), p3 = prog(4.6, 1.05), p4 = prog(6.6, 1.7);
    float e1 = ease(p1), e2 = ease(p2), e3 = ease(p3), e4 = ease(p4);
    vec3 pos = mix(aP0, aP1, e1);
    pos = mix(pos, aP2, e2);
    pos = mix(pos, aP3, e3);
    pos = mix(pos, aP4, e4);
    // the final move spirals in around the centre
    float ang = sin(p4 * 3.14159) * (1.6 + aRnd.y * 1.6);
    float ca = cos(ang), sa = sin(ang);
    pos.xy = mat2(ca, sa, -sa, ca) * pos.xy;
    // each change of shape bursts outward a little before it settles
    float burst = sin(p1 * 3.14159) * 0.5 + sin(p2 * 3.14159) + sin(p3 * 3.14159) + sin(p4 * 3.14159) * 0.7;
    pos += (aRnd.yzw - 0.5) * burst * vec3(0.55, 0.35, 1.6);
    // a living shimmer once formed
    pos.xy += vec2(sin(uTime * 1.3 + aRnd.y * 40.0), cos(uTime * 1.1 + aRnd.z * 40.0)) * 0.0035;
    pos.z += sin(uTime * 0.7 + aRnd.w * 30.0) * 0.03;

    vec3 w = vec3(pos.xy * uScale + uCenter, pos.z * uScale);
    vec2 d = w.xy - uMouse.xy;
    float l = length(d);
    float push = (1.0 - smoothstep(0.0, uMouse.z, l)) * uMouseK;
    w.xy += (d / max(l, 0.0001)) * push * uMouse.z * 0.55;
    w.z += push * uMouse.z * 0.8;

    vec3 c = mix(vec3(0.55, 0.6, 1.0), CYAN, e1);
    c = mix(c, BLUE, e2);
    c = mix(c, MAGENTA, e3);
    c = mix(c, aC4 * 1.35, e4);
    float twinkle = 0.75 + 0.25 * sin(uTime * 3.0 + aRnd.z * 60.0);
    vColor = c * twinkle * (1.0 + uFlash * 1.1 + push * 1.5);
    vec4 mv = modelViewMatrix * vec4(w, 1.0);
    gl_PointSize = uSize * uPR * (0.55 + aRnd.w * 0.9) * (1.0 + uFlash * 0.4) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = pow(1.0 - d * 2.0, 1.6);
    gl_FragColor = vec4(vColor * a, a);
  }`;

export function createLinkedScene(canvas, { reducedMotion = false, onBeat = () => {} } = {}) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const N = small ? 14000 : 28000;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setClearColor(CLEAR, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  // deep background: slow, dim stars
  const STARS = small ? 700 : 1400;
  const starPos = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) starPos.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 34, -8 - Math.random() * 30], i * 3);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.09, map: dot, color: 0x8c93d8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(stars);

  // the shockwave when the mark locks
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 128), new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.35, 0.45, 1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  scene.add(ring);

  const U = {
    uTime: { value: reducedMotion ? END : 0 }, uSize: { value: 26 }, uPR: { value: renderer.getPixelRatio() },
    uFlash: { value: 0 }, uMouseK: { value: 0 }, uScale: { value: 1 },
    uCenter: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector3(99, 99, 1) },
  };
  let points = null;

  function build(font) {
    const { words, logo, logoCol } = buildTargets(N, font);
    const scatter = new Float32Array(N * 3), rnd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      // the cloud starts wide and deep, off the edges of the frame
      const a = Math.random() * Math.PI * 2, r = 1.4 + Math.random() * 1.8;
      scatter.set([Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.9, (Math.random() - 0.5) * 6], i * 3);
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aP0', new THREE.BufferAttribute(scatter, 3));
    words.forEach((w, i) => geo.setAttribute(`aP${i + 1}`, new THREE.BufferAttribute(w, 3)));
    geo.setAttribute('aP4', new THREE.BufferAttribute(logo, 3));
    geo.setAttribute('aC4', new THREE.BufferAttribute(logoCol, 3));
    geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
    points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: U, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    points.frustumCulled = false;
    scene.add(points);
  }

  // ---------- post ----------
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.5, 0.12);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- framing ----------
  let visW = 1, visH = 1, lastW = 0, lastH = 0;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    visW = visH * camera.aspect;
    const phone = camera.aspect < 0.75;
    // the words span most of the width; the mark must also fit the height above the headline
    U.uScale.value = Math.min(visW * (phone ? 0.44 : 0.36), visH * 0.5);
    // sit in the upper part of the frame, clear of the headline
    U.uCenter.value.set(0, visH * (phone ? 0.27 : 0.19));
    U.uMouse.value.z = U.uScale.value * 0.32;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---------- state ----------
  const state = { mouseX: 0, mouseY: 0, pointer: false };
  let playing = false, active = true, mx = 0, my = 0, shockAt = -1;
  const beats = [['lock', LOCK], ['end', END]].map(([name, at]) => ({ name, at, fired: false }));
  const clock = new THREE.Clock();

  const ready = (document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load('160px Michroma'), new Promise((r) => setTimeout(r, 2000))])
    : Promise.resolve()
  ).then(() => {
    const ok = document.fonts && document.fonts.check && document.fonts.check('160px Michroma');
    build(ok ? 'Michroma' : '"Arial Black", Arial, sans-serif');
    playing = !reducedMotion;
    clock.getDelta();
  });

  function update(dt, time) {
    if (playing) U.uTime.value = Math.min(U.uTime.value + dt, END + 1000);
    const t = U.uTime.value;
    beats.forEach((b) => { if (!b.fired && t >= b.at) { b.fired = true; onBeat(b.name); } });

    mx += (state.mouseX - mx) * 0.06;
    my += (state.mouseY - my) * 0.06;
    camera.position.x = mx * 0.35;
    camera.position.y = my * 0.22;
    camera.lookAt(0, U.uCenter.value.y * 0.4, 0);
    // the cursor in world space, on the plane of the particles
    U.uMouse.value.x = state.mouseX * visW * 0.5;
    U.uMouse.value.y = state.mouseY * visH * 0.5;
    U.uMouseK.value += ((state.pointer ? 1 : 0) - U.uMouseK.value) * 0.08;

    const flash = Math.max(0, 1 - Math.abs(t - LOCK) / 0.35) * (t < LOCK + 0.35 ? 1 : 0);
    U.uFlash.value = flash;
    bloom.strength = 0.75 + flash * 0.5;
    if (t >= LOCK && shockAt < 0) shockAt = t;
    if (t < LOCK) shockAt = -1;
    const s = shockAt < 0 ? 0 : Math.min(1, (t - shockAt) / 1.1);
    ring.visible = s > 0 && s < 1;
    ring.position.set(U.uCenter.value.x, U.uCenter.value.y, 0);
    ring.scale.setScalar(U.uScale.value * (0.5 + s * 2.2));
    ring.material.opacity = (1 - s) * 0.9;

    stars.rotation.z = time * 0.004;
    stars.position.x = -mx * 0.6;
    stars.position.y = -my * 0.4;
    composer.render();
  }
  function loop() {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    if (active && points) update(dt, clock.elapsedTime);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    state,
    ready,
    setActive(on) { active = on; },
    replay() { U.uTime.value = 0; playing = true; beats.forEach((b) => { b.fired = false; }); },
    seek(v) { U.uTime.value = v; playing = false; }, // for checking a moment of the story
  };
}
