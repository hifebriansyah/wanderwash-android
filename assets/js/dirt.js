// The dirt on a thing: a picture on the graphics chip with four values for each spot (mud, hard dirt, foam, wet),
// the tool that paints into it, and the material that shows it.
import * as THREE from 'three';
import { RULES_GLSL } from './rules.js';

const NOISE = `
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float cloudy(vec3 p) { return noise3(p) * .55 + noise3(p * 2.1 + 7.) * .28 + noise3(p * 4.3 + 3.) * .17; }
`;
const FLAT = 'out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = 'precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 outColor;\n';

const target = (size, type, filter) => new THREE.WebGLRenderTarget(size, size, {
  type, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false,
});

export class Dirt {
  constructor(renderer, thing, size) {
    this.renderer = renderer;
    this.count = thing.names.length;
    this.settle = new Uint8Array(this.count * 4);
    this.settleMap = new THREE.DataTexture(this.settle, this.count, 1);
    this.settleMap.needsUpdate = true;
    this.camera = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;

    // Where each spot of the picture is on the thing, and which way it looks. Made once.
    this.place = this.#lay(thing.geo, size, 'vec4(vPos, vPart + 1.)');
    this.facing = this.#lay(thing.geo, size, 'vec4(normalize(vNor), 1.)');
    this.a = target(size, THREE.UnsignedByteType, THREE.LinearFilter);
    this.b = target(size, THREE.UnsignedByteType, THREE.LinearFilter);
    this.uniforms = { dirtMap: { value: this.a.texture }, dirtTime: { value: 0 }, dirtShine: { value: 0 } };

    const box = thing.geo.boundingBox;
    this.start = this.#pass(`${NOISE}
      uniform sampler2D place; uniform vec2 tall; uniform float amount;
      void main() {
        vec4 p = texture(place, vUv);
        float low = 1. - clamp((p.y - tall.x) / (tall.y - tall.x), 0., 1.);
        float mud = clamp(.62 + low * .5 + (cloudy(p.xyz * 3.) - .5) * 1.1, .74, 1.);
        float grime = clamp(.75 + (cloudy(p.xyz * 5. + 20.) - .5) * .9, .5, 1.);
        outColor = vec4(mud, grime, 0., 0.) * amount;
      }`, { place: this.place.texture, tall: new THREE.Vector2(box.min.y, box.max.y), amount: 1 });
    this.paint = this.#pass(`${NOISE}${RULES_GLSL}
      uniform sampler2D place, facing, before, settleMap;
      uniform vec3 from, to, hitNormal; uniform float radius, dt; uniform int tool; uniform float parts;
      void main() {
        vec4 s = texture(before, vUv), p = texture(place, vUv);
        if (p.w < .5) { outColor = s; return; }
        vec2 r = tool < 0 ? vec2(0.) : reach(p.xyz, texture(facing, vUv).xyz, from, to, hitNormal, radius);
        // Uneven edges, and water that runs in streaks.
        r.x *= .65 + .7 * noise3(p.xyz * 22.);
        r.y *= smoothstep(.3, .65, noise3(vec3(p.x * 16., p.y * 1.5, p.z * 16.)));
        vec4 settle = step(.5, texture(settleMap, vec2((floor(p.w - 1. + .5) + .5) / parts, .5)));
        outColor = wash(s, tool, r.x, r.y, dt, settle);
      }`, {
      place: this.place.texture, facing: this.facing.texture, before: null, settleMap: this.settleMap, parts: this.count,
      from: new THREE.Vector3(), to: new THREE.Vector3(), hitNormal: new THREE.Vector3(), radius: 0.2, dt: 0, tool: -1,
    });
    this.fill(1);
  }

  #pass(code, values) {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: HEAD + code, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])),
    });
  }

  #run(material, out) {
    const { renderer } = this, was = renderer.getRenderTarget();
    this.quad.material = material;
    renderer.setRenderTarget(out);
    renderer.render(this.quad, this.camera);
    renderer.setRenderTarget(was);
  }

  /** Draws the thing laid out flat, then grows the edges a little so that no seam shows. */
  #lay(geo, size, what) {
    let a = target(size, THREE.HalfFloatType, THREE.NearestFilter), b = target(size, THREE.HalfFloatType, THREE.NearestFilter);
    const flat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
      vertexShader: `in vec2 dirtUv; in vec3 look; out vec3 vPos, vNor; out float vPart;
        void main() { vPos = position; vNor = normal; vPart = look.z; gl_Position = vec4(dirtUv * 2. - 1., 0., 1.); }`,
      fragmentShader: `precision highp float; in vec3 vPos, vNor; in float vPart; out vec4 outColor; void main() { outColor = ${what}; }`,
    });
    const mesh = new THREE.Mesh(geo, flat), { renderer } = this, was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    mesh.frustumCulled = false;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(a);
    renderer.clear();
    renderer.render(mesh, this.camera);
    renderer.setRenderTarget(was);
    renderer.setClearColor(clear, alpha);
    const grow = this.#pass(`uniform sampler2D tex; void main() {
      ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(tex, 0) - 1; vec4 s = texelFetch(tex, c, 0);
      if (s.w < .5) for (int i = 0; i < 9; i++) { vec4 t = texelFetch(tex, clamp(c + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), top), 0); if (t.w > .5) { s = t; break; } }
      outColor = s; }`, { tex: null });
    for (let i = 0; i < 4; i++) { grow.uniforms.tex.value = a.texture; this.#run(grow, b); [a, b] = [b, a]; }
    b.dispose(); flat.dispose(); grow.dispose();
    return a;
  }

  /** 1 = very dirty, 0 = clean. */
  fill(amount) {
    this.start.uniforms.amount.value = amount;
    this.settle.fill(amount ? 0 : 255);
    this.settleMap.needsUpdate = true;
    this.#run(this.start, this.a);
    this.uniforms.dirtMap.value = this.a.texture;
  }

  /** Shows the thing as dirty (1) or clean (0) while `draw` runs. The real dirt stays as it is: b is free between two steps. */
  pose(amount, draw) {
    const u = this.start.uniforms.amount, was = u.value;
    u.value = amount;
    this.#run(this.start, this.b);
    this.uniforms.dirtMap.value = this.b.texture;
    draw();
    this.uniforms.dirtMap.value = this.a.texture;
    u.value = was;
  }

  setSettle(part, flags) {
    let changed = false;
    flags.forEach((f, k) => { const v = f ? 255 : 0; if (this.settle[part * 4 + k] !== v) { this.settle[part * 4 + k] = v; changed = true; } });
    if (changed) this.settleMap.needsUpdate = true;
  }

  step(tool, from, to, normal, radius, dt) {
    const u = this.paint.uniforms;
    u.before.value = this.a.texture;
    u.tool.value = tool; u.radius.value = radius; u.dt.value = dt;
    if (tool >= 0) { u.from.value.copy(from); u.to.value.copy(to); u.hitNormal.value.copy(normal); }
    this.#run(this.paint, this.b);
    [this.a, this.b] = [this.b, this.a];
    this.uniforms.dirtMap.value = this.a.texture;
  }

  dispose() {
    for (const t of [this.a, this.b, this.place, this.facing, this.settleMap, this.start, this.paint, this.quad.geometry]) t.dispose();
  }

  /** The one material of the thing: its own colours, with the dirt, foam, water and shine on top. */
  material(map) {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, map, alphaTest: 0.5, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 dirtUv; attribute vec3 look; varying vec2 vDirtUv; varying vec3 vLook, vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDirtUv = dirtUv; vLook = look; vSpot = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vDirtUv; varying vec3 vLook, vSpot; uniform sampler2D dirtMap; uniform float dirtTime, dirtShine;
          ${NOISE}
          float mudOn, grimeOn, foamOn, wetOn, polished, bumpy;
          vec3 bump(vec3 n, float h, float k) { // tilts the surface by a height, from how it changes on the screen
            vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, n), r2 = cross(n, dx);
            float det = dot(dx, r1);
            return normalize(abs(det) * n - k * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 dirt = texture2D(dirtMap, vDirtUv);
          float fine = cloudy(vSpot * 17.), big = cloudy(vSpot * 5.), tiny = noise3(vSpot * 70.);
          mudOn = smoothstep(.34, .5, dirt.r + (fine - .5) * .42);
          grimeOn = smoothstep(.08, .75, dirt.g + (big - .5) * .35 + (fine - .5) * .2) * .86 * smoothstep(0., .12, dirt.g);
          foamOn = smoothstep(.22, .5, dirt.b + (fine - .5) * .5);
          foamOn *= mix(.5 * smoothstep(.42, .62, noise3(vSpot * 11.) * .5 + fine * .5), 1., smoothstep(.05, .5, dirt.g)); // scrubbed foam is thin
          wetOn = smoothstep(.15, .6, dirt.a);
          polished = (1. - mudOn) * (1. - grimeOn) * (1. - foamOn);
          vec3 own = diffuseColor.rgb;
          vec3 c = mix(own, mix(own * .22, vec3(.075, .07, .05), .72) * (.75 + big * .6), grimeOn);
          c *= mix(1., .82, wetOn * (1. - foamOn));
          c = mix(c, mix(vec3(.105, .057, .026), vec3(.21, .125, .06), smoothstep(.3, .7, big + (tiny - .5) * .25)) * mix(1., .62, wetOn), mudOn);
          float bubbles = noise3(vSpot * 46.) * .6 + noise3(vSpot * 95.) * .4;
          c = mix(c, mix(vec3(.93, .96, 1.), vec3(.66, .6, .5), grimeOn * .55) * (.86 + bubbles * .2), foamOn * .97);
          diffuseColor.rgb = c;
          bumpy = mudOn * (fine * .02 + tiny * .004 + .012 * smoothstep(0., 1., mudOn)) + foamOn * (bubbles * .022 + .03 * foamOn);
          bumpy += wetOn * (1. - mudOn) * (1. - foamOn) * smoothstep(.62, .8, noise3(vec3(vSpot.x * 38., vSpot.y * 30., vSpot.z * 38.))) * .005;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vLook.x;
          roughnessFactor = mix(roughnessFactor, .82, grimeOn);
          roughnessFactor = mix(roughnessFactor, .12, wetOn * (1. - grimeOn * .5));
          roughnessFactor = mix(roughnessFactor, mix(.95, .5, wetOn), mudOn);
          roughnessFactor = mix(roughnessFactor, .6, foamOn);`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y * (1. - max(max(mudOn, grimeOn), foamOn));')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bump(normal, bumpy, 1.);')
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normal;')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          material.clearcoat = polished * mix((1. - smoothstep(.5, .75, vLook.x)) * (1. - wetOn * .3), .9, wetOn);`)
        .replace('#include <opaque_fragment>', `
          float sweep = smoothstep(.07, 0., abs(fract((vSpot.x + vSpot.y * 1.2 + vSpot.z) * .16 - dirtTime * .22) - .5));
          outgoingLight += vec3(1., .97, .88) * sweep * dirtShine * polished * .16;
          #include <opaque_fragment>`);
    };
    return m;
  }
}
