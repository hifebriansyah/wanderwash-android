// Finds where a ray hits the thing. The triangles are sorted into a tree of boxes, so a ray looks at a few of them, not at all 50,000.
// Without this, building a thing took more than 10 seconds on a phone.
import * as THREE from 'three';

const LEAF = 6;

export class Rays {
  /** parts: for each part, the list of its shapes. */
  constructor(parts) {
    const shapes = parts.flatMap((geos, part) => geos.map((geo) => ({ geo, part, n: (geo.index ?? geo.attributes.position).count / 3 })));
    const n = this.n = shapes.reduce((s, x) => s + x.n, 0);
    const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), part = new Uint16Array(n), mid = new Float32Array(n * 3);
    let t = 0;
    for (const s of shapes) {
      const P = s.geo.attributes.position, N = s.geo.attributes.normal, ix = s.geo.index?.array;
      for (let i = 0; i < s.n; i++, t++) {
        part[t] = s.part;
        for (let k = 0; k < 3; k++) {
          const v = ix ? ix[i * 3 + k] : i * 3 + k, o = t * 9 + k * 3;
          pos[o] = P.getX(v); pos[o + 1] = P.getY(v); pos[o + 2] = P.getZ(v);
          nor[o] = N.getX(v); nor[o + 1] = N.getY(v); nor[o + 2] = N.getZ(v);
          for (let a = 0; a < 3; a++) mid[t * 3 + a] += pos[o + a] / 3;
        }
      }
    }
    Object.assign(this, { pos, nor, part, order: Uint32Array.from({ length: n }, (_, i) => i), box: [], link: [] });
    this.#split(0, n, mid);
    this.box = Float32Array.from(this.box);
    this.link = Int32Array.from(this.link);
    this.stack = new Int32Array(64);
  }

  /** A node is a box and two numbers: [first triangle, how many], or [right child, 0] with the left child just after it. */
  #split(from, to, mid) {
    const { pos, order, box, link } = this, id = link.length / 2, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) {
      const t = order[i];
      for (let a = 0; a < 3; a++) {
        for (let k = a; k < 9; k += 3) { const v = pos[t * 9 + k]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
        const v = mid[t * 3 + a]; if (v < m[a]) m[a] = v; if (v > m[a + 3]) m[a + 3] = v;
      }
    }
    for (let a = 0; a < 3; a++) { b[a] -= 1e-5; b[a + 3] += 1e-5; } // flat boxes, and rounding
    box.push(...b);
    link.push(from, to - from);
    if (to - from <= LEAF) return;
    const size = [m[3] - m[0], m[4] - m[1], m[5] - m[2]], axis = size.indexOf(Math.max(...size)), half = (from + to) >> 1;
    order.subarray(from, to).sort((x, y) => mid[x * 3 + axis] - mid[y * 3 + axis]);
    this.#split(from, half, mid);
    link[id * 2] = link.length / 2; link[id * 2 + 1] = 0;
    this.#split(half, to, mid);
  }

  /** The nearest hit from o along d (length 1), both sides of a triangle count: { point, normal, part } or null. The normal looks at you. */
  hit(o, d, far = Infinity, upTo = Infinity) {
    const { pos, nor, part, order, box, link, stack } = this, ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
    const ix = 1 / (dx || 1e-20), iy = 1 / (dy || 1e-20), iz = 1 / (dz || 1e-20);
    let best = far, tri = -1, bu = 0, bv = 0, top = 0;
    stack[top++] = 0;
    while (top) {
      const id = stack[--top], q = id * 6;
      const x0 = (box[q] - ox) * ix, x1 = (box[q + 3] - ox) * ix, y0 = (box[q + 1] - oy) * iy, y1 = (box[q + 4] - oy) * iy, z0 = (box[q + 2] - oz) * iz, z1 = (box[q + 5] - oz) * iz;
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), end = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best);
      if (near > end) continue;
      const first = link[id * 2], count = link[id * 2 + 1];
      if (!count) { stack[top++] = first; stack[top++] = id + 1; continue; }
      for (let i = first; i < first + count; i++) {
        const t = order[i], k = t * 9;
        if (part[t] >= upTo) continue;
        const ax = pos[k], ay = pos[k + 1], az = pos[k + 2];
        const e1x = pos[k + 3] - ax, e1y = pos[k + 4] - ay, e1z = pos[k + 5] - az, e2x = pos[k + 6] - ax, e2y = pos[k + 7] - ay, e2z = pos[k + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det === 0) continue;
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const w = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (w >= 0 && w < best) { best = w; tri = t; bu = u; bv = v; }
      }
    }
    if (tri < 0) return null;
    const k = tri * 9, c = 1 - bu - bv, n = (a) => nor[k + a] * c + nor[k + 3 + a] * bu + nor[k + 6 + a] * bv;
    const normal = new THREE.Vector3(n(0), n(1), n(2));
    if (normal.dot(d) > 0) normal.negate();
    return { point: new THREE.Vector3(ox + dx * best, oy + dy * best, oz + dz * best), normal, part: part[tri] };
  }
}
