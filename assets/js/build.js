// Shapes made in code, and how they are laid out flat on the dirt picture (the atlas).
// Every piece keeps its own natural flat layout; each face group becomes one rectangle ("chart") that nothing else uses.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Move, turn and scale a shape. */
export function at(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  geo.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  return geo;
}

/** A box with round edges. mid = cuts between the corners, for shapes that are bent later. */
export function rbox(w, h, d, r, mid = 1, k = 3) {
  const size = [w, h, d], half = size.map((s) => s / 2), n = 2 * k + mid;
  r = Math.min(r, ...half);
  const geo = new THREE.BoxGeometry(w, h, d, n, n, n), p = geo.attributes.position, uv = geo.attributes.uv, nor = geo.attributes.normal;
  const perFace = p.count / 6, place = (c, a) => {
    const i = Math.round((c / size[a] + 0.5) * n), corner = (j) => -half[a] + r - r * Math.tan((Math.PI / 4) * (1 - j / k));
    if (i <= k) return corner(i);
    if (i >= n - k) return -corner(n - i);
    return (-half[a] + r) + ((i - k) / mid) * 2 * (half[a] - r);
  };
  const dir = V(), inner = V();
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)].map(place), axis = Math.floor(i / perFace / 2), [a, b] = [0, 1, 2].filter((x) => x !== axis);
    uv.setXY(i, c[a] / size[a] + 0.5, c[b] / size[b] + 0.5);
    inner.set(...c.map((x, j) => Math.max(-half[j] + r, Math.min(half[j] - r, x))));
    dir.set(...c).sub(inner).normalize();
    nor.setXYZ(i, dir.x, dir.y, dir.z);
    p.setXYZ(i, inner.x + dir.x * r, inner.y + dir.y * r, inner.z + dir.z * r);
  }
  return geo;
}

export const ball = (r, w = 40, h = 28) => new THREE.SphereGeometry(r, w, h);
export const ring = (r, t, arc = Math.PI * 2, seg = 40) => new THREE.TorusGeometry(r, t, 12, seg, arc);
export const rod = (r, len, seg = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, len, seg, 1);
export const pill = (r, len) => new THREE.CapsuleGeometry(r, len, 8, 20);
export const tube = (points, r, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), seg, r, 10);
export const turned = (points, seg = 40) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Bend a shape: fn changes the point it gets. Then the light on it is worked out again, smooth over the seams. */
export function bend(geo, fn) {
  const p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  const sums = new Map(), key = (i) => `${Math.round(p.getX(i) * 4000)},${Math.round(p.getY(i) * 4000)},${Math.round(p.getZ(i) * 4000)}`;
  const keys = Array.from({ length: p.count }, (_, i) => key(i)), ix = geo.index.array, a = V(), b = V(), c = V();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
    b.sub(a); c.sub(a); b.cross(c);
    for (let j = 0; j < 3; j++) { const k = keys[ix[i + j]]; if (!sums.has(k)) sums.set(k, V()); sums.get(k).add(b); }
  }
  for (const s of sums.values()) s.normalize();
  keys.forEach((k, i) => { const s = sums.get(k) ?? V(0, 1, 0); geo.attributes.normal.setXYZ(i, s.x, s.y, s.z); });
  return geo;
}

/** Collects the parts of one thing, then makes one mesh of it. */
export class Builder {
  constructor() { this.parts = []; this.labels = []; }

  /** pieces: [shape, colour, roughness, metal]; the colour may be a function of the point. */
  part(name, ...pieces) {
    this.parts.push({ name, pieces: pieces.map(([geo, color, rough = 0.45, metal = 0]) => ({ geo, color, rough, metal })) });
    return this;
  }

  /** A sticker, thrown from `from` along `dir` onto the parts that exist now. It belongs to the part it lands on. */
  sticker(draw, from, dir, w, h) {
    this.labels.push({ draw, from: V(...from), dir: V(...dir).normalize(), w, h, upTo: this.parts.length });
    return this;
  }

  build() {
    const pickers = this.parts.map((part, i) => part.pieces.map(({ geo }) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.userData.part = i;
      m.updateMatrixWorld();
      return m;
    }));
    const map = this.#stickers(pickers);
    const charts = [];
    this.parts.forEach((part, pi) => part.pieces.forEach((piece) => charts.push(...chartsOf(piece, pi))));
    pack(charts);

    const out = { position: [], normal: [], color: [], uv: [], dirtUv: [], look: [] }, index = [];
    const col = new THREE.Color(), v = V();
    for (const c of charts) {
      const { geo, color, rough, metal, sheet } = c.piece, A = geo.attributes, base = out.position.length / 3, seen = new Map();
      for (const i of c.tris) {
        if (!seen.has(i)) {
          seen.set(i, base + seen.size);
          v.fromBufferAttribute(A.position, i);
          out.position.push(v.x, v.y, v.z);
          out.normal.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i));
          col.set(typeof color === 'function' ? color(v) : color);
          out.color.push(col.r, col.g, col.b);
          const u = A.uv.getX(i), w = A.uv.getY(i);
          if (sheet) out.uv.push(sheet[0] + u * sheet[2], sheet[1] + w * sheet[3]); else out.uv.push(0.002, 0.002);
          out.dirtUv.push(c.x + ((u - c.u0) / (c.u1 - c.u0)) * c.w, c.y + ((w - c.v0) / (c.v1 - c.v0)) * c.h);
          out.look.push(rough, metal, c.part);
        }
        index.push(seen.get(i));
      }
    }
    const geo = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(out)) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, { uv: 2, dirtUv: 2 }[k] ?? 3));
    geo.setIndex(index);
    geo.computeBoundingBox();
    const flat = pickers.flat();
    return { geo, map, pickers: flat, names: this.parts.map((p) => p.name), spots: this.parts.map((p, i) => spotsOf(p, i, flat)) };
  }

  #stickers(pickers) {
    const S = 1024, T = 2048, canvas = document.createElement('canvas');
    canvas.width = S; canvas.height = T;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, T - 16, 16, 16); // the plain colour of everything that is not a sticker
    const ray = new THREE.Raycaster();
    let y = 12;
    for (const l of this.labels) {
      const W = Math.min(S - 16, 900), H = Math.round((W * l.h) / l.w), scale = Math.min(1, 260 / H), w = Math.round(W * scale), h = Math.round(H * scale);
      g.save(); g.translate(8, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); l.draw(g, w, h); g.restore();
      const geo = new THREE.PlaneGeometry(l.w, l.h, 16, 6), p = geo.attributes.position, nor = geo.attributes.normal;
      const right = V().crossVectors(l.dir, V(0, 1, 0)).normalize(), up = V().crossVectors(right, l.dir), targets = pickers.slice(0, l.upTo).flat(), votes = {}, o = V();
      let last = l.from.clone().addScaledVector(l.dir, 0.5), lastN = l.dir.clone().negate();
      for (let i = 0; i < p.count; i++) {
        o.copy(l.from).addScaledVector(right, p.getX(i)).addScaledVector(up, p.getY(i));
        ray.set(o, l.dir);
        const hit = ray.intersectObjects(targets, false)[0];
        if (hit) {
          last = hit.point; lastN = hit.normal.clone(); if (lastN.dot(l.dir) > 0) lastN.negate();
          votes[hit.object.userData.part] = (votes[hit.object.userData.part] ?? 0) + 1;
        } else last = o.clone().addScaledVector(l.dir, last.clone().sub(o).dot(l.dir));
        p.setXYZ(i, last.x + lastN.x * 0.006, last.y + lastN.y * 0.006, last.z + lastN.z * 0.006);
        nor.setXYZ(i, lastN.x, lastN.y, lastN.z);
      }
      const part = Number(Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0);
      this.parts[part].pieces.push({ geo, color: '#fff', rough: 0.4, metal: 0, sheet: [8 / S, 1 - (y + h) / T, w / S, h / T] });
      y += h + 6;
    }
    if (y > T - 20) throw new Error('the stickers do not fit on their sheet');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }
}

function chartsOf(piece, part) {
  const { geo } = piece, P = geo.attributes.position, U = geo.attributes.uv;
  const ix = geo.index ? geo.index.array : Uint32Array.from({ length: P.count }, (_, i) => i);
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: ix.length }];
  const a = V(), b = V(), c = V();
  return groups.map(({ start, count }) => {
    const tris = ix.slice(start, start + count);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, area = 0, du = 0, dv = 0;
    for (const i of tris) { u0 = Math.min(u0, U.getX(i)); u1 = Math.max(u1, U.getX(i)); v0 = Math.min(v0, U.getY(i)); v1 = Math.max(v1, U.getY(i)); }
    for (let i = 0; i < tris.length; i += 3) {
      const [i0, i1, i2] = [tris[i], tris[i + 1], tris[i + 2]];
      a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1).sub(a); c.fromBufferAttribute(P, i2).sub(a);
      const x1 = U.getX(i1) - U.getX(i0), y1 = U.getY(i1) - U.getY(i0), x2 = U.getX(i2) - U.getX(i0), y2 = U.getY(i2) - U.getY(i0), det = x1 * y2 - x2 * y1;
      const s = V().crossVectors(b, c).length() / 2;
      if (Math.abs(det) < 1e-9 || s < 1e-12) continue;
      area += s;
      du += s * V().addScaledVector(b, y2 / det).addScaledVector(c, -y1 / det).length();
      dv += s * V().addScaledVector(b, -x2 / det).addScaledVector(c, x1 / det).length();
    }
    const w = Math.max(0.02, (du / (area || 1)) * (u1 - u0)), h = Math.max(0.02, (dv / (area || 1)) * (v1 - v0));
    return { piece, part, tris, u0, u1, v0, v1, W: w, H: h };
  }).filter((c) => c.tris.length);
}

/** Puts all charts on one square, as big as they fit. */
function pack(charts) {
  const PAD = 5 / 1024, order = [...charts].sort((a, b) => b.H - a.H);
  const fits = (s) => {
    let x = PAD, y = PAD, row = 0;
    for (const c of order) {
      const w = Math.min(c.W * s, 1 - 2 * PAD), h = c.H * s;
      if (x + w + PAD > 1) { x = PAD; y += row + PAD; row = 0; }
      if (y + h + PAD > 1) return false;
      c.x = x; c.y = y; c.w = w; c.h = h;
      x += w + PAD; row = Math.max(row, h);
    }
    return true;
  };
  let lo = 0, hi = 2;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
  fits(lo);
}

/** Spots spread evenly over a part, without the ones nobody can reach (inside other parts, or on the underside). */
function spotsOf(part, index, pickers, want = 70) {
  const tris = [], a = V(), b = V(), c = V();
  let total = 0, seed = 7 + index * 131;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const { geo } of part.pieces) {
    const P = geo.attributes.position, N = geo.attributes.normal, ix = geo.index?.array ?? Uint32Array.from({ length: P.count }, (_, i) => i);
    for (let i = 0; i < ix.length; i += 3) {
      a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]).sub(a); c.fromBufferAttribute(P, ix[i + 2]).sub(a);
      total += b.cross(c).length() / 2;
      tris.push({ P, N, i: [ix[i], ix[i + 1], ix[i + 2]], sum: total });
    }
  }
  const out = [], ray = new THREE.Raycaster(), p = V(), n = V(), t = V();
  for (let tries = 0; tries < want * 4 && out.length < want; tries++) {
    const x = rnd() * total;
    let lo = 0, hi = tris.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m].sum < x) lo = m + 1; else hi = m; }
    const T = tris[lo];
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    p.set(0, 0, 0); n.set(0, 0, 0);
    [1 - u - v, u, v].forEach((w, k) => { p.addScaledVector(t.fromBufferAttribute(T.P, T.i[k]), w); n.addScaledVector(t.fromBufferAttribute(T.N, T.i[k]), w); });
    n.normalize();
    if (n.y < -0.55 || p.y < 0.04) continue;
    // Free view in at least one of a few directions?
    const free = [[0, 0], [0.7, 0], [-0.7, 0]].some(([side]) => {
      t.copy(n).add(V(n.z * side, 0.25, -n.x * side)).normalize();
      ray.set(p.clone().addScaledVector(n, 0.012), t);
      ray.far = 3;
      return !ray.intersectObjects(pickers, false).length;
    });
    if (free) out.push({ p: p.toArray(), n: n.toArray() });
  }
  return out;
}
