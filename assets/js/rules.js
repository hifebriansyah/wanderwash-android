// What each tool does to one spot. The same rules run twice: on the graphics chip for what you see (dirt.js)
// and here for the count of how clean each part is. Change both together: RULES_GLSL is made from the numbers below.

export const TOOLS = ['water', 'foam', 'brush', 'cloth'];
export const RADIUS = { water: 0.24, foam: 0.27, brush: 0.22, cloth: 0.27 };

// Per second, at the middle of the tool.
const R = {
  waterMud: 5, waterFoam: 6, waterWet: 9, run: 0.4,
  foamFoam: 6, foamWet: 6,
  brushGrime: 5, brushDry: 0.5, brushMud: 1.2, brushFoam: 0.35,
  clothWet: 6,
  settle: 1.6, // how fast the last bits of a part go away by themselves
};
/** A stage of a part is done when this much of it is gone; the rest then goes by itself. */
export const ENOUGH = 0.86;
const RUN_LENGTH = 1.1; // how far water runs down

const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** How strongly a tool that moved from a to b reaches the spot p (normal n). Returns [touch, running water]. */
export function reach(p, n, a, b, hn, radius) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / Math.max(1e-6, ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2));
  const d = [ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t];
  const facing = smooth(-0.35, 0.15, n[0] * hn[0] + n[1] * hn[1] + n[2] * hn[2]);
  const touch = (1 - smooth(radius * 0.45, radius, Math.hypot(...d))) * facing;
  const run = d[1] < 0 ? (1 - smooth(radius * 0.3, radius * 0.75, Math.hypot(d[0], d[2]))) * (1 + Math.max(-1, d[1] / RUN_LENGTH)) * facing : 0;
  return [touch, run];
}

/** s = [mud, grime, foam, wet], changed in place. settle = four 0/1 flags of the part. */
export function wash(s, tool, touch, run, dt, settle) {
  if (tool === 'water') {
    const w = Math.max(touch, run * R.run);
    s[0] -= R.waterMud * w * dt; s[2] -= R.waterFoam * w * dt; s[3] += R.waterWet * Math.max(touch, run) * dt;
  } else if (tool === 'foam') {
    s[2] += R.foamFoam * touch * dt * (1 - 0.8 * smooth(0.3, 0.7, s[0])); s[3] += R.foamWet * touch * dt;
  } else if (tool === 'brush') {
    s[1] -= touch * dt * (R.brushDry + (R.brushGrime - R.brushDry) * smooth(0.1, 0.35, s[2])) * (1 - smooth(0.3, 0.7, s[0]));
    s[0] -= R.brushMud * touch * dt; s[2] -= R.brushFoam * touch * dt;
  } else if (tool === 'cloth') {
    s[3] -= R.clothWet * touch * dt * (1 - smooth(0.2, 0.5, s[2])) * (1 - smooth(0.3, 0.7, s[0]));
  }
  for (let i = 0; i < 4; i++) s[i] = clamp(s[i] - (settle[i] ? R.settle * dt : 0));
}

const f = (x) => x.toFixed(4);
export const RULES_GLSL = `
vec2 reach(vec3 p, vec3 n, vec3 a, vec3 b, vec3 hn, float radius) {
  vec3 ab = b - a, ap = p - a;
  float t = clamp(dot(ap, ab) / max(1e-6, dot(ab, ab)), 0., 1.);
  vec3 d = ap - ab * t;
  float facing = smoothstep(-.35, .15, dot(n, hn));
  float touch = (1. - smoothstep(radius * .45, radius, length(d))) * facing;
  float run = d.y < 0. ? (1. - smoothstep(radius * .3, radius * .75, length(d.xz))) * (1. + max(-1., d.y / ${f(RUN_LENGTH)})) * facing : 0.;
  return vec2(touch, run);
}
vec4 wash(vec4 s, int tool, float touch, float run, float dt, vec4 settle) {
  if (tool == 0) {
    float w = max(touch, run * ${f(R.run)});
    s.r -= ${f(R.waterMud)} * w * dt; s.b -= ${f(R.waterFoam)} * w * dt; s.a += ${f(R.waterWet)} * max(touch, run) * dt;
  } else if (tool == 1) {
    s.b += ${f(R.foamFoam)} * touch * dt * (1. - .8 * smoothstep(.3, .7, s.r)); s.a += ${f(R.foamWet)} * touch * dt;
  } else if (tool == 2) {
    s.g -= touch * dt * mix(${f(R.brushDry)}, ${f(R.brushGrime)}, smoothstep(.1, .35, s.b)) * (1. - smoothstep(.3, .7, s.r));
    s.r -= ${f(R.brushMud)} * touch * dt; s.b -= ${f(R.brushFoam)} * touch * dt;
  } else if (tool == 3) {
    s.a -= ${f(R.clothWet)} * touch * dt * (1. - smoothstep(.2, .5, s.b)) * (1. - smoothstep(.3, .7, s.r));
  }
  return clamp(s - settle * ${f(R.settle)} * dt, 0., 1.);
}`;

/** The count for one part: spots spread over its surface. */
export class PartState {
  constructor(name, spots) {
    this.name = name;
    this.spots = spots; // [{p, n}]
    this.s = spots.map(() => [1, 1, 0, 0]);
    this.settle = [0, 0, 0, 0];
    this.clean = false;
  }

  /** Returns 'clean' once, when the whole part shines; 'stage' when mud or hard dirt is gone; else nothing. */
  step(tool, a, b, hn, radius, dt) {
    if (this.clean) return;
    const left = [0, 0, 0, 0];
    this.s.forEach((s, i) => {
      const [touch, run] = tool ? reach(this.spots[i].p, this.spots[i].n, a, b, hn, radius) : [0, 0];
      wash(s, tool, touch, run, dt, this.settle);
      for (let k = 0; k < 4; k++) left[k] += s[k];
    });
    const n = this.s.length || 1;
    this.left = left.map((x) => x / n);
    const [mud, grime, foam, wet] = this.left;
    let news;
    if (!this.settle[0] && mud < 1 - ENOUGH) { this.settle[0] = 1; news = 'stage'; }
    if (!this.settle[1] && this.settle[0] && grime < 1 - ENOUGH) { this.settle[1] = 1; news = 'stage'; }
    // Foam and water come back when you want them to, so they only settle while they are nearly gone.
    const done = this.settle[0] && this.settle[1];
    this.settle[2] = done && tool === 'water' && foam < 1 - ENOUGH ? 1 : 0;
    this.settle[3] = done && tool === 'cloth' && foam < 0.05 && wet < 1 - ENOUGH ? 1 : 0;
    if (done && mud + grime < 0.02 && foam < 0.05 && wet < 0.05) {
      this.clean = true;
      this.settle = [1, 1, 1, 1];
      return 'clean';
    }
    return news;
  }

  /** 0 to 1 for the bar at the top. */
  get progress() {
    if (this.clean) return 1;
    const [mud, grime, foam, wet] = this.left ?? [1, 1, 0, 0];
    const washed = 0.35 * (1 - mud) + 0.45 * (1 - grime);
    return washed + 0.2 * (1 - Math.max(mud, grime)) * (1 - Math.max(foam, wet));
  }

  /** The tool that helps most now. */
  get next() {
    const [mud, grime, foam] = this.left ?? [1, 1, 0, 0];
    if (!this.settle[0] && mud > 1 - ENOUGH) return 'water';
    if (!this.settle[1]) return foam > 0.35 ? 'brush' : 'foam';
    return foam > 0.05 ? 'water' : 'cloth';
  }
}
