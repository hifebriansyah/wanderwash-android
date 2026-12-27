import * as THREE from 'three';
import { Bits } from './bits.js';
import { bend, rbox, at } from './build.js';
import { givePicture, makePicture } from './picture.js';
import { Dirt } from './dirt.js';
import { icon } from './icons.js';
import { PartState, RADIUS, TOOLS } from './rules.js';
import { Sound } from './sound.js';
import { THINGS } from './things.js';

const $ = (id) => document.getElementById(id);
const LOOK = { water: ['droplets', 'Water'], foam: ['soap-dispenser-droplet', 'Foam'], brush: ['brush', 'Brush'], cloth: ['sparkles', 'Cloth'] };
const HINTS = {
  water: 'Drag to spray. The mud comes off first.', foam: 'Now cover it with foam.',
  brush: 'Scrub where the foam is.', cloth: 'Rinse, then dry it until it shines.',
};

const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem(`wanderwash.${k}`)) ?? or; } catch { return or; } },
  set(k, v) { try { localStorage.setItem(`wanderwash.${k}`, JSON.stringify(v)); } catch { /* private window: nothing is kept */ } },
};
const phone = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { $('sorry').hidden = false; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
let sharp = Math.min(devicePixelRatio, phone ? 1.75 : 2);

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
const sun = new THREE.DirectionalLight('#fff0d2', 3);
sun.position.set(3.4, 6, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 6;
scene.add(sun);
scene.environment = sky();
scene.environmentIntensity = 0.7;
const ground = yard();
scene.add(ground.mesh);
const bits = new Bits();
scene.add(bits.mesh);

/** What shiny things mirror: a bright morning sky, a warm floor and two big soft windows of light. */
function sky() {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; void main() { float h = p.y;
      vec3 c = mix(vec3(.95, .82, .6), vec3(.36, .68, .85), smoothstep(-.02, .5, h)); c = mix(vec3(.42, .33, .24), c, smoothstep(-.1, .03, h)); gl_FragColor = vec4(c, 1.); }`,
  })));
  for (const [x, y, z, w, h, k] of [[7, 9, 6, 6, 3, 9], [-9, 6, 4, 2.5, 6, 5], [0, 8, -10, 8, 2, 4]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.96, k * 0.88), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  return pm.fromScene(s, 0.02).texture;
}

/** The tiled yard. It gets wet where you wash. */
function yard() {
  const c = document.createElement('canvas'), S = c.width = c.height = 1024, g = c.getContext('2d'), N = 16;
  g.fillStyle = '#b9a88a'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const l = 74 + ((x * 7 + y * 13) % 5) * 1.6;
    g.fillStyle = (x + y) % 2 ? `hsl(38 45% ${l + 8}%)` : `hsl(172 26% ${l - 4}%)`;
    g.beginPath(); g.roundRect((x * S) / N + 2, (y * S) / N + 2, S / N - 4, S / N - 4, 5); g.fill();
  }
  const map = new THREE.CanvasTexture(c), wet = { value: 0 };
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.85 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.wetYard = wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat; uniform float wetYard;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float far = length(vFlat), edge = sin(vFlat.x * 3.1 + 1.) * .22 + sin(vFlat.y * 4.3) * .18 + sin((vFlat.x + vFlat.y) * 7.) * .08;
        float puddle = smoothstep(.0, .25, wetYard * 2.7 - far + edge - .1) * step(.001, wetYard);
        diffuseColor.rgb *= mix(1., .62, puddle); diffuseColor.a *= smoothstep(5.6, 2.6, far);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .08, puddle);');
  };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(6, 64), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return { mesh, wet };
}

// ---- the tools you see ----
const hand = {};
{
  const mat = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
  hand.brush = new THREE.Group();
  hand.brush.add(new THREE.Mesh(at(rbox(0.36, 0.07, 0.17, 0.034), 0, 0.15, 0), mat('#d99a4e', 0.4)), new THREE.Mesh(at(rbox(0.32, 0.11, 0.14, 0.02), 0, 0.06, 0), mat('#2fa8bd', 0.9)));
  hand.cloth = new THREE.Group();
  hand.cloth.add(new THREE.Mesh(at(bend(rbox(0.4, 0.05, 0.32, 0.024, 10), (p) => { p.y += Math.sin(p.x * 17) * 0.014 + Math.sin(p.z * 21 + p.x * 9) * 0.012; }), 0, 0.045, 0), mat('#ffd34d', 0.95)));
  for (const g of Object.values(hand)) { g.visible = false; scene.add(g); }
}
const jet = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.12, 1, 16, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, foam: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float time, foam;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
    void main() { vec2 q = vec2(floor(vUv.x * 26.), vUv.y * 3. - time * 7.); float a = h(vec2(q.x, floor(q.y + h(vec2(q.x, 1.)) * 9.)));
      gl_FragColor = vec4(mix(vec3(.78, .93, .98), vec3(1.), foam), smoothstep(.35, 1., a) * .5 * smoothstep(0., .1, vUv.y) + .07); }`,
}));
jet.visible = false;
scene.add(jet);

// ---- the thing that is washed ----
let now, tool = 'water', parts = [], over = false, busyUntil = 0, finishedAt = 0;
const view = { az: 0.4, el: 0.24, far: 6, zoom: 1, vaz: 0, look: new THREE.Vector3(), pan: 0, back: 1 };
const sound = new Sound(store.get('sound', true));
const done = new Set(store.get('done', []));

/** Bigger tools for bigger things. */
const reachOf = (t) => (RADIUS[t] ?? 0) * (now.spec.big ?? 1);

function open(id) {
  const spec = THINGS.find((t) => t.id === id) ?? THINGS[0];
  if (now) { scene.remove(now.mesh); now.dirt.dispose(); now.mesh.material.dispose(); now.mesh.geometry.dispose(); now.thing.map.dispose(); }
  const thing = spec.make().build();
  const dirt = new Dirt(renderer, thing, phone ? 1024 : 2048);
  const mesh = new THREE.Mesh(thing.geo, dirt.material(thing.map));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  const box = thing.geo.boundingBox;
  now = { spec, thing, dirt, mesh, long: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) };
  parts = thing.spots.map((s, i) => new PartState(thing.names[i], s));
  view.az = spec.turn; view.el = 0.24; view.zoom = 1; view.vaz = 0;
  view.look.set(0, spec.look[1], 0);
  store.set('last', spec.id);
  restart(false);
}

function restart(dirty = true) {
  over = false; finishedAt = 0;
  document.body.classList.remove('over');
  $('end').hidden = true;
  if (dirty) { parts = parts.map((p) => new PartState(p.name, p.spots)); now.dirt.fill(1); }
  ground.wet.value = 0;
  now.dirt.uniforms.dirtShine.value = 0;
  renderer.shadowMap.needsUpdate = true;
  busyUntil = 0; hinted = null;
  choose('water');
  drawThings();
}

function drawThings() {
  $('things').innerHTML = THINGS.map((t) => `<button data-id="${t.id}" aria-current="${t === now.spec}">${icon(t.icon)}<b>${t.name}</b><span>${t.land}</span>${done.has(t.id) ? `<i class="done" role="img" aria-label="clean">${icon('check')}</i>` : ''}</button>`).join('');
  $('here').innerHTML = `${icon(now.spec.icon)}<span><b>${now.spec.name}</b>${now.spec.land}</span>${icon('chevron-down')}`;
}
function drawSound() { $('sound').innerHTML = icon(sound.on ? 'volume-2' : 'volume-x'); $('sound').setAttribute('aria-label', sound.on ? 'Turn sound off' : 'Turn sound on'); }
$('tools').innerHTML = TOOLS.map((t) => `<button role="radio" data-tool="${t}">${icon(LOOK[t][0])}<span>${LOOK[t][1]}</span></button>`).join('');
$('again').innerHTML = icon('rotate-ccw');
$('picture').innerHTML = `${icon('image-down')}Picture`;
$('close').innerHTML = icon('x');
$('next').innerHTML = `Next${icon('arrow-right')}`;

let hinted;
function choose(t) {
  tool = t;
  for (const b of $('tools').children) b.setAttribute('aria-checked', b.dataset.tool === t);
  if (hinted !== t && !done.size) { hinted = t; $('hint').textContent = HINTS[t]; }
}
$('tools').onclick = (e) => { const b = e.target.closest('button'); if (b) { sound.wake(); choose(b.dataset.tool); } };
$('things').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $('world').close(); if (b.dataset.id !== now.spec.id) open(b.dataset.id); };
$('here').onclick = () => { stopWork(); $('world').showModal(); };
$('close').onclick = () => $('world').close();
$('world').onclick = (e) => { if (e.target === $('world')) $('world').close(); }; // beside the card
$('sound').onclick = () => { sound.set(!sound.on); store.set('sound', sound.on); drawSound(); };
$('again').onclick = () => restart();
$('picture').onclick = () => givePicture(takePicture(), `wanderwash-${now.spec.id}.jpg`);
$('next').onclick = () => open(THINGS[(THINGS.indexOf(now.spec) + 1) % THINGS.length].id);

function buzz(ms, strength = 60) {
  if (window.WanderwashShell) window.WanderwashShell.buzz(ms, strength);
  else if (window.webkit?.messageHandlers?.buzz) window.webkit.messageHandlers.buzz.postMessage(strength / 255);
  else navigator.vibrate?.(ms);
}

function finish() {
  over = true; finishedAt = performance.now();
  parts.forEach((p, i) => { p.clean = true; now.dirt.setSettle(i, [1, 1, 1, 1]); });
  busyUntil = performance.now() + 1500;
  done.add(now.spec.id); store.set('done', [...done]);
  drawThings();
  $('hint').textContent = '';
  $('shout').textContent = now.spec.shout;
  $('means').textContent = now.spec.means;
  $('line').textContent = now.spec.line;
  $('end').hidden = false;
  document.body.classList.add('over');
  sound.fanfare(); buzz(60, 160);
  stopWork();
}

// ---- fingers and mouse: on the thing = wash, beside it = turn, two fingers = turn and zoom ----
const ray = new THREE.Raycaster(), stage = $('stage'), fingers = new Map();
let mode = null, aim = new THREE.Vector2(), hit = null, last = null, speed = 0;

function find(x, y) {
  if (!now) return null; // still being built
  aim.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  ray.setFromCamera(aim, camera);
  const h = now.thing.rays.hit(ray.ray.origin, ray.ray.direction);
  return h && { p: h.point, n: h.normal };
}
function stopWork() { mode = mode === 'wash' ? null : mode; hit = last = null; speed = 0; }

stage.addEventListener('pointerdown', (e) => {
  sound.wake();
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  try { stage.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
  if (fingers.size > 1) { stopWork(); mode = 'two'; return; }
  mode = !over && e.button === 0 && find(e.clientX, e.clientY) ? 'wash' : 'turn';
});
stage.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was) { if (e.pointerType === 'mouse') stage.className = !over && find(e.clientX, e.clientY) ? 'wash' : 'turn'; if (e.pointerType === 'mouse') hover = [e.clientX, e.clientY]; return; }
  const dx = e.clientX - was[0], dy = e.clientY - was[1];
  if (mode === 'two' && fingers.size === 2) {
    const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
    const before = Math.hypot(was[0] - other[0], was[1] - other[1]), after = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
    if (before > 10) zoom(before / Math.max(10, after));
    turn(dx / 2, dy / 2);
  } else if (mode === 'turn') turn(dx, dy);
  hover = [e.clientX, e.clientY];
  fingers.set(e.pointerId, hover);
});
let hover = null;
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, (e) => {
  fingers.delete(e.pointerId);
  if (!fingers.size || mode === 'wash') { stopWork(); mode = null; }
  if (e.pointerType !== 'mouse') hover = null;
});
stage.addEventListener('pointerleave', () => { if (!fingers.size) hover = null; });
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -25], ArrowDown: [0, 25] }[e.key];
  if (step && !e.target.closest('button')) turn(...step);
  if (/^[1-4]$/.test(e.key) && !over) choose(TOOLS[e.key - 1]);
});
function turn(dx, dy) {
  view.az -= dx * 0.0075; view.vaz = -dx * 0.0075;
  view.el = Math.max(0.03, Math.min(1.25, view.el + dy * 0.006));
}
function zoom(k) { view.zoom = Math.max(0.45, Math.min(1.35, view.zoom * k)); }

/** Draws the thing twice, very dirty and clean, for the picture. The screen does not show it: it is put back in the same moment. */
function takePicture() {
  const W = 1080, H = 620, hidden = [bits.mesh, jet, ...Object.values(hand)], was = hidden.map((o) => o.visible), u = now.dirt.uniforms, shine = u.dirtShine.value, wet = ground.wet.value;
  hidden.forEach((o) => { o.visible = false; });
  u.dirtShine.value = 0; ground.wet.value = 0;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  camera.clearViewOffset(); camera.aspect = W / H;
  const el = 0.2;
  camera.position.set(Math.sin(now.spec.turn) * Math.cos(el), Math.sin(el), Math.cos(now.spec.turn) * Math.cos(el)).multiplyScalar(now.spec.far * 1.02).add(view.look);
  camera.lookAt(view.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const shots = makePicture(W, H, now.spec, (dirty) => { now.dirt.pose(dirty ? 1 : 0, () => renderer.render(scene, camera)); return renderer.domElement; });
  hidden.forEach((o, i) => { o.visible = was[i]; });
  u.dirtShine.value = shine; ground.wet.value = wet;
  size();
  frame(0.001, performance.now());
  return shots;
}

function size() {
  renderer.setPixelRatio(sharp);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  bits.uniforms.high.value = innerHeight * sharp;
}
addEventListener('resize', size);
document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.sleep(); stopWork(); fingers.clear(); mode = null; } else if (sound.ctx) sound.wake(); });

// ---- every frame ----
const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), nozzle = new THREE.Vector3(), out = new THREE.Vector3();

function washStep(dt) {
  if (!hit) return;
  if (!last || last.p.distanceTo(hit.p) > 1.2) last = hit;
  now.dirt.step(TOOLS.indexOf(tool), last.p, hit.p, hit.n, reachOf(tool), dt);
  count(tool, last.p.toArray(), hit.p.toArray(), hit.n.toArray(), dt);
}
function count(t, a, b, n, dt) {
  let left = 0;
  parts.forEach((p, i) => {
    if (p.spots.length < 8) return; // nearly hidden: it follows at the end
    const news = p.step(t, a, b, n, reachOf(t), dt);
    if (news === 'clean') {
      sound.ting(); buzz(25, 120);
      const mid = p.spots.reduce((v, s) => v.add(tmp.fromArray(s.p)), new THREE.Vector3()).divideScalar(p.spots.length);
      for (let k = 0; k < 9; k++) { const s = p.spots[Math.floor(Math.random() * p.spots.length)]; bits.add('star', tmp.fromArray(s.p).addScaledVector(out.fromArray(s.n), 0.06), out, 0.25, 0.1, 0.2); }
      p.mid = mid;
    } else if (news === 'stage') { sound.tick(); }
    now.dirt.setSettle(i, p.settle);
    if (!p.clean) left++;
  });
  if (!left && !over) finish();
}

function frame(dt, t) {
  // Camera
  if (mode !== 'turn' && mode !== 'two') { view.az += view.vaz; view.vaz *= Math.exp(-5 * dt); }
  if (over && !mode && !calm) view.az += dt * 0.35;
  const tall = innerWidth / innerHeight, near = now.spec.far * Math.max(1, 0.73 / tall);
  // At the end it turns by itself: far enough away to see all of it, also on a narrow phone.
  const all = over ? Math.max(1, now.long / (0.58 * tall) / near) : 1;
  view.back += (all - view.back) * Math.min(1, dt * 2);
  const far = near * view.back * view.zoom, lift = over ? -0.42 : -0.1;
  view.pan += (lift - view.pan) * Math.min(1, dt * 3);
  camera.position.set(Math.sin(view.az) * Math.cos(view.el), Math.sin(view.el), Math.cos(view.az) * Math.cos(view.el)).multiplyScalar(far).add(view.look);
  camera.position.y = Math.max(0.12, camera.position.y);
  camera.lookAt(view.look);
  camera.setViewOffset(innerWidth, innerHeight, 0, -view.pan * 0.5 * innerHeight * 0.5, innerWidth, innerHeight);
  camera.updateMatrixWorld();

  // Work
  const washing = mode === 'wash' && !over && hover;
  if (washing) {
    const h = find(...hover);
    if (h) {
      last = hit; hit = h;
      const v = last ? Math.min(1, last.p.distanceTo(hit.p) / dt / 1.6) : 0;
      speed += (v - speed) * Math.min(1, dt * 14);
      washStep(dt);
      busyUntil = t + 1500;
      fly(dt);
    } else { hit = last = null; speed *= 0.8; }
  } else if (t < busyUntil) {
    now.dirt.step(-1, null, null, null, 0, dt);
    if (!over) count(null, [0, 0, 0], [0, 0, 0], [0, 1, 0], dt);
  }
  sound.work(washing && hit ? tool : null, speed);
  show(washing, t, dt);
  bits.step(dt);

  const u = now.dirt.uniforms;
  u.dirtTime.value = t / 1000;
  u.dirtShine.value += ((over ? 1 : 0) - u.dirtShine.value) * Math.min(1, dt * 2);
  if (over && Math.random() < dt * 7) { const p = parts[Math.floor(Math.random() * parts.length)], s = p.spots[Math.floor(Math.random() * p.spots.length)]; if (s) bits.add('star', tmp.fromArray(s.p).addScaledVector(out.fromArray(s.n), 0.06), out, 0.15, 0.05, 0.2); }

  if (Math.floor(t / 200) !== Math.floor((t - dt * 1000) / 200)) {
    const real = parts.filter((p) => p.spots.length >= 8), k = over ? 1 : real.reduce((s, p) => s + p.progress, 0) / real.length;
    $('bar').firstElementChild.style.transform = `scaleX(${k})`;
    $('bar').setAttribute('aria-valuenow', Math.round(k * 100));
    const votes = {};
    for (const p of real) if (!p.clean) votes[p.next] = (votes[p.next] ?? 0) + 1;
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0];
    for (const b of $('tools').children) b.classList.toggle('good', b.dataset.tool === best && best !== tool);
    if ($('hint').textContent && k > { water: 0.12, foam: 0.4, brush: 0.55, cloth: 0.9 }[tool]) $('hint').textContent = '';
  }
  renderer.render(scene, camera);
}

/** Drops, mud and bubbles that jump off. */
function fly(dt) {
  const n = hit.n, chance = (perSecond) => Math.random() < perSecond * dt;
  const state = nearest(hit.p);
  if (tool === 'water') {
    ground.wet.value = Math.min(1, ground.wet.value + dt * 0.05);
    for (let i = 0; i < 3; i++) if (chance(45)) bits.add('drop', hit.p, n, 1.3, 0.9, 0.028);
    if (state?.[0] > 0.3) for (let i = 0; i < 2; i++) if (chance(32)) bits.add('mud', hit.p, n, 1.1, 0.8, 0.034);
    if (state?.[2] > 0.2 && chance(20)) bits.add('bubble', hit.p, n, 0.6, 0.4, 0.05);
  } else if (tool === 'foam') { if (chance(16)) bits.add('bubble', hit.p, n, 0.5, 0.35, 0.05); }
  else if (tool === 'brush') { if (chance(22 * speed)) bits.add(state?.[2] > 0.2 ? 'bubble' : 'drop', hit.p, n, 0.5, 0.5, state?.[2] > 0.2 ? 0.045 : 0.018); if (chance(12 * speed)) buzz(8, 35); }
}
function nearest(p) {
  let best = 1e9, s;
  for (const part of parts) for (let i = 0; i < part.spots.length; i++) {
    const q = part.spots[i].p, d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2;
    if (d < best) { best = d; s = part.s[i]; }
  }
  return s;
}

const turnTo = new THREE.Quaternion();
function show(washing, t, dt) {
  const spot = washing ? hit : (!phone && !over && !mode && hover ? find(...hover) : null);
  const sprays = tool === 'water' || tool === 'foam';
  jet.visible = !!(washing && hit && sprays);
  if (jet.visible) {
    nozzle.set(0.55, -0.62, -1.5).applyMatrix4(camera.matrixWorld);
    jet.position.copy(nozzle);
    tmp.copy(hit.p).sub(nozzle);
    const len = tmp.length(), wide = reachOf(tool) * (0.62 + Math.sin(t * 0.03) * 0.03);
    jet.quaternion.setFromUnitVectors(up, tmp.normalize());
    jet.scale.set(wide, len, wide);
    jet.material.uniforms.time.value = t / 1000;
    jet.material.uniforms.foam.value = tool === 'foam' ? 1 : 0;
  }
  for (const k of ['brush', 'cloth']) {
    const g = hand[k];
    const on = tool === k && !!spot;
    if (on) {
      const wiggle = washing ? Math.sin(t * 0.03) * 0.025 * speed : 0;
      tmp.copy(spot.p).addScaledVector(spot.n, washing ? 0.01 : 0.1);
      tmp.x += wiggle;
      turnTo.setFromUnitVectors(up, spot.n);
      if (g.visible) { g.position.lerp(tmp, Math.min(1, dt * 30)); g.quaternion.slerp(turnTo, Math.min(1, dt * 14)); } else { g.position.copy(tmp); g.quaternion.copy(turnTo); }
    }
    g.visible = on;
    g.scale.setScalar(now.spec.big ?? 1);
  }
  stage.style.cursor = !phone && sprays && spot ? 'crosshair' : '';
}

let before = 0, slow = 0, seen = 0;
size();
drawSound();
await new Promise((go) => { requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 300); }); // show the sky and the buttons first
open(new URLSearchParams(location.search).get('thing') ?? store.get('last', 'cat'));
renderer.setAnimationLoop((t) => {
  const real = (t - before) / 1000; before = t;
  // Too slow for this phone? Then fewer pixels.
  if (real < 0.2) { slow += real; if (++seen === 50) { if (slow / seen > 0.024 && sharp > 0.9) { sharp = Math.max(0.9, sharp * 0.8); size(); } slow = seen = 0; } }
  frame(Math.min(0.05, Math.max(0.001, real)), t);
});

// For tests: ?test gives window.wanderwash, which can wash everything with one tool.
if (new URLSearchParams(location.search).has('test')) {
  window.wanderwash = {
    parts: () => parts.map((p) => ({ name: p.name, spots: p.spots.length, clean: p.clean, left: p.left })),
    view, choose, open, takePicture, info: () => ({ sharp, triangles: now.thing.geo.index.count / 3, over, draws: renderer.info.render }),
    wash(t, only = () => true) {
      for (const p of [...parts]) for (const s of p.spots) if (!over && only(s.p, p)) {
        const a = new THREE.Vector3(...s.p), n = new THREE.Vector3(...s.n);
        for (let k = 0; k < 4 && !over; k++) { now.dirt.step(TOOLS.indexOf(t), a, a, n, reachOf(t), 0.05); count(t, s.p, s.p, s.n, 0.05); }
      }
      for (let k = 0; k < 30 && !over; k++) { now.dirt.step(-1, null, null, null, 0, 0.05); count(null, [0, 0, 0], [0, 0, 0], [0, 1, 0], 0.05); }
    },
    frame,
  };
}
