// Small flying things: water drops, mud, bubbles and stars. One draw call for all of them.
import * as THREE from 'three';

const MAX = 420, KINDS = { drop: 0, mud: 1, bubble: 2, star: 3 };
const LIFE = [0.55, 0.7, 1.1, 1.0], PULL = [-6, -7.5, 0.35, -0.3];

export class Bits {
  constructor() {
    this.pos = new Float32Array(MAX * 3); this.vel = new Float32Array(MAX * 3);
    this.look = new Float32Array(MAX * 3); // kind, size, life left (1 to 0)
    this.i = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 3).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { high: { value: 800 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.uniforms,
      vertexShader: `attribute vec3 look; varying vec3 vLook; uniform float high;
        void main() { vLook = look; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p;
          float s = look.x > 2.5 ? sin(look.z * 3.1416) : look.x > 1.5 ? 1. : .5 + .5 * look.z;
          gl_PointSize = look.z > 0. ? max(1., look.y * s * high * 1.6 / -p.z) : 0.; if (look.z <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 vLook;
        void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a; vec3 c;
          if (vLook.x < .5) { a = smoothstep(1., .5, r) * .75; c = mix(vec3(.55, .82, .92), vec3(1.), smoothstep(.6, .0, length(q + .3))); }
          else if (vLook.x < 1.5) { a = smoothstep(1., .8, r); c = vec3(.27, .17, .09) * (1.1 - q.y * .3); }
          else if (vLook.x < 2.5) { a = (smoothstep(1., .9, r) * smoothstep(.55, .98, r) * .8 + smoothstep(.3, .0, length(q + vec2(.4, .4)))) * min(1., vLook.z * 4.); c = vec3(.95, .98, 1.); }
          else { float s = max(0., 1. - abs(q.x) * abs(q.y) * 26. - r); a = smoothstep(0., .3, s); c = mix(vec3(1., .82, .25), vec3(1., 1., .92), s); }
          if (a < .02) discard; gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  add(kind, p, dir, speed, spread, size) {
    const i = this.i = (this.i + 1) % MAX, r = () => (Math.random() - 0.5) * 2 * spread;
    p.toArray(this.pos, i * 3);
    this.vel[i * 3] = dir.x * speed + r(); this.vel[i * 3 + 1] = dir.y * speed + r(); this.vel[i * 3 + 2] = dir.z * speed + r();
    this.look.set([KINDS[kind], size * (0.6 + Math.random() * 0.8), 1], i * 3);
  }

  step(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.look[i * 3 + 2] <= 0) continue;
      const k = this.look[i * 3];
      this.look[i * 3 + 2] -= dt / LIFE[k];
      this.vel[i * 3 + 1] += PULL[k] * dt;
      if (k > 1) for (let j = 0; j < 3; j++) this.vel[i * 3 + j] *= 1 - 2.2 * dt;
      for (let j = 0; j < 3; j++) this.pos[i * 3 + j] += this.vel[i * 3 + j] * dt;
      if (this.pos[i * 3 + 1] < 0.01 && k < 2) this.look[i * 3 + 2] = 0;
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.look.needsUpdate = true;
  }
}
