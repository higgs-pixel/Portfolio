import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { skills } from '../content.js';

// Every shape fills the same number of points, so any shape can morph into any other.
//   pos: x, y, z, tag   tag 0 = neutral, 1 = accent colour, 2+n = network layer n
//   nor: surface normal, or 0,0,0 for shapes that are not lit

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const make = (n) => ({ pos: new Float32Array(n * 4), nor: new Float32Array(n * 3) });

function put(s, i, x, y, z, tag = 0) {
  s.pos.set([x, y, z, tag], i * 4);
}

function rock(s, from, count, seed, { radius, stretch, offset }) {
  const rand = rng(seed);
  const noise = new SimplexNoise({ random: rand });
  const craters = Array.from({ length: 16 }, () => {
    const z = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), r * Math.sin(a), z, 0.16 + rand() ** 2 * 0.46];
  });
  const surface = (x, y, z) => {
    const l = Math.hypot(x, y, z);
    x /= l; y /= l; z /= l;
    let r = 1 + 0.17 * noise.noise3d(x * 1.1, y * 1.1, z * 1.1)
      + 0.06 * noise.noise3d(x * 2.7, y * 2.7, z * 2.7)
      + 0.025 * noise.noise3d(x * 8, y * 8, z * 8);
    for (const [cx, cy, cz, size] of craters) {
      const d = Math.acos(Math.min(1, Math.max(-1, x * cx + y * cy + z * cz))) / size;
      if (d < 1) r -= size * 0.3 * (1 - d * d);
      else if (d < 1.35) r += size * 0.07 * (1 - (d - 1) / 0.35);
    }
    return [x * r * stretch[0] * radius, y * r * stretch[1] * radius, z * r * stretch[2] * radius];
  };
  const golden = Math.PI * (3 - Math.sqrt(5));
  const e = 0.012;
  for (let k = 0; k < count; k++) {
    const y = 1 - (2 * (k + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = golden * k + rand() * 0.02;
    const d = [Math.cos(a) * r, y, Math.sin(a) * r];
    const up = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const t = cross(up, d);
    const b = cross(d, t);
    const p = surface(...d);
    const p1 = surface(d[0] + t[0] * e, d[1] + t[1] * e, d[2] + t[2] * e);
    const p2 = surface(d[0] + b[0] * e, d[1] + b[1] * e, d[2] + b[2] * e);
    const nrm = cross(p1.map((v, i) => v - p[i]), p2.map((v, i) => v - p[i]));
    const l = Math.hypot(...nrm) || 1;
    const i = from + k;
    put(s, i, p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]);
    s.nor.set([nrm[0] / l, nrm[1] / l, nrm[2] / l], i * 3);
  }
}

function asteroid(n) {
  const s = make(n);
  rock(s, 0, n, 11, { radius: 1.12, stretch: [1.2, 0.9, 0.95], offset: [0, 0, 0] });
  return s;
}

function pair(n) {
  const s = make(n);
  const a = Math.floor(n * 0.68);
  rock(s, 0, a, 23, { radius: 0.72, stretch: [1.15, 0.95, 0.9], offset: [-0.35, 0.42, 0] });
  rock(s, a, n - a, 47, { radius: 0.4, stretch: [0.9, 1.25, 0.9], offset: [0.75, -0.75, 0.2] });
  return s;
}

function network(n) {
  const s = make(n);
  const rand = rng(5);
  const layers = skills.map((g, l) =>
    g.items.map((_, i) => {
      const c = g.items.length;
      return [
        -1.5 + (3 * l) / (skills.length - 1),
        (i - (c - 1) / 2) * Math.min(0.5, 2.5 / c),
        c > 1 ? (i % 2 ? 0.16 : -0.16) : 0,
      ];
    }),
  );
  const nodes = layers.flatMap((g, l) => g.map((p) => ({ p, l })));
  const edges = [];
  for (let l = 0; l < layers.length - 1; l++) {
    for (const a of layers[l]) for (const b of layers[l + 1]) edges.push({ a, b, l });
  }
  for (let i = 0; i < n; i++) {
    if (i < n * 0.5) {
      const { p, l } = nodes[i % nodes.length];
      const z = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const q = 0.075;
      put(s, i, p[0] + q * r * Math.cos(a), p[1] + q * r * Math.sin(a), p[2] + q * z, 2 + l);
    } else {
      const { a, b, l } = edges[i % edges.length];
      const t = rand();
      const j = 0.006;
      put(s, i, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (rand() - 0.5) * j,
        a[2] + (b[2] - a[2]) * t, 2 + (t < 0.5 ? l : l + 1));
    }
  }
  return s;
}

function orbits(n) {
  const s = make(n);
  const rand = rng(8);
  const core = Math.floor(n * 0.42);
  rock(s, 0, core, 71, { radius: 0.62, stretch: [1, 1, 1], offset: [0, 0, 0] });
  const rings = [[1.05, 0.25, 0.1], [1.35, -0.35, 0.5], [1.7, 0.12, -0.35]];
  for (let i = core; i < n; i++) {
    const k = i % 3;
    const [r, tx, tz] = rings[k];
    const sat = rand() < 0.05;
    const a = sat ? 0.9 + k * 2.1 : rand() * Math.PI * 2;
    const j = sat ? 0.05 : 0.008;
    let x = Math.cos(a) * r + (rand() - 0.5) * j;
    let y = (rand() - 0.5) * j;
    let z = Math.sin(a) * r + (rand() - 0.5) * j;
    [y, z] = [y * Math.cos(tx) - z * Math.sin(tx), y * Math.sin(tx) + z * Math.cos(tx)];
    [x, y] = [x * Math.cos(tz) - y * Math.sin(tz), x * Math.sin(tz) + y * Math.cos(tz)];
    put(s, i, x, y, z, sat ? 1 : 0);
  }
  return s;
}

function papers(n) {
  const s = make(n);
  const rand = rng(3);
  const w = 1.5;
  const h = 2.1;
  for (let i = 0; i < n; i++) {
    const sheet = i % 5 < 2 ? 0 : 1 + (i % 3);
    let x, y, tag = 0;
    const pick = rand();
    if (sheet > 0 || pick < 0.16) {
      const t = rand() * (w + h) * 2;
      if (t < w) [x, y] = [t - w / 2, h / 2];
      else if (t < w + h) [x, y] = [w / 2, h / 2 - (t - w)];
      else if (t < 2 * w + h) [x, y] = [t - w - h - w / 2, -h / 2];
      else [x, y] = [-w / 2, t - 2 * w - h - h / 2];
    } else if (pick < 0.32) {
      // Title block
      x = (rand() - 0.5) * 1.0;
      y = 0.8 - Math.floor(rand() * 2) * 0.13 + (rand() - 0.5) * 0.055;
      tag = 1;
    } else {
      // Two-column body, like a conference paper
      const col = rand() < 0.5 ? -1 : 1;
      const line = Math.floor(rand() * 19);
      const len = line % 7 === 6 ? 0.32 : 0.58;
      x = col * 0.34 - 0.29 + rand() * len;
      y = 0.46 - line * 0.076 + (rand() - 0.5) * 0.02;
    }
    put(s, i, x + sheet * 0.2, y + sheet * 0.14, -sheet * 0.38, tag);
  }
  return s;
}

function qr(n) {
  const s = make(n);
  const rand = rng(26);
  const size = 25;
  const cells = [];
  const finder = (r, c) => {
    const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
    return ring === 3 || ring <= 1;
  };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let on;
      let tag = 0;
      if (r < 8 && c < 8) on = r < 7 && c < 7 && finder(r, c);
      else if (r < 8 && c > size - 9) on = r < 7 && c > size - 8 && finder(r, c - size + 7);
      else if (r > size - 9 && c < 8) on = r > size - 8 && c < 7 && finder(r - size + 7, c);
      else if (r === 6 || c === 6) on = (r + c) % 2 === 0;
      else if (Math.abs(r - 18) <= 2 && Math.abs(c - 18) <= 2) {
        const k = Math.max(Math.abs(r - 18), Math.abs(c - 18));
        on = k !== 1;
        tag = 1;
      } else on = rand() < 0.48;
      if (on) cells.push([r, c, tag]);
    }
  }
  const u = 2.3 / size;
  for (let i = 0; i < n; i++) {
    const [r, c, tag] = cells[i % cells.length];
    put(s, i, (c - size / 2 + 0.08 + rand() * 0.84) * u, (size / 2 - r - 0.08 - rand() * 0.84) * u,
      (rand() - 0.5) * 0.12, tag);
  }
  return s;
}

function weave(n) {
  const s = make(n);
  const rand = rng(14);
  const threads = 20;
  const span = 2.5;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(rand() * threads);
    const across = i % 2;
    const t = rand();
    const fixed = (k / (threads - 1) - 0.5) * span + (rand() - 0.5) * 0.06;
    const along = (t - 0.5) * span;
    const under = Math.cos(t * (threads - 1) * Math.PI + (k + across) * Math.PI) * 0.045;
    const x = across ? along : fixed;
    const y = across ? fixed : along;
    const drape = 0.2 * Math.sin(x * 1.9 + y * 0.7) + 0.1 * Math.sin(y * 2.6);
    // A border stripe and a diamond motif, as on a handloom cloth
    const diamond = Math.abs((Math.abs(x) + Math.abs(y)) - 0.62) < 0.07;
    const border = Math.abs(Math.abs(y) - 1.02) < 0.05;
    put(s, i, x, y, drape + under, across && (diamond || border) ? 1 : 0);
  }
  return s;
}

function leaf(n) {
  const s = make(n);
  const rand = rng(9);
  const half = (t) => 0.86 * Math.sin(Math.PI * t ** 0.8) ** 0.85 * (1 - 0.25 * t);
  const spots = [[0.3, 0.12, 0.17], [-0.32, -0.3, 0.13], [0.2, -0.62, 0.1], [-0.2, 0.48, 0.08]];
  for (let i = 0; i < n; i++) {
    let x;
    let y;
    const kind = rand();
    if (kind < 0.09) {
      const t = rand() * 1.18 - 0.18;
      x = 0.05 * Math.sin(t * 3) + (rand() - 0.5) * 0.02 * (1.4 - t);
      y = -1.2 + t * 2.4;
    } else if (kind < 0.36) {
      const v = Math.floor(rand() * 8);
      const side = rand() < 0.5 ? -1 : 1;
      const base = 0.07 + v * 0.105;
      const u = rand();
      const t = base + u * 0.17;
      x = side * u * half(Math.min(0.999, t)) * 0.96;
      y = -1.2 + t * 2.4 + (rand() - 0.5) * 0.012;
    } else if (kind < 0.52) {
      const t = rand();
      x = (rand() < 0.5 ? -1 : 1) * half(t) * (1 + 0.02 * Math.sin(t * 60));
      y = -1.2 + t * 2.4;
    } else {
      const t = rand();
      x = (rand() * 2 - 1) * half(t);
      y = -1.2 + t * 2.4;
    }
    const sick = spots.some(([sx, sy, r]) => Math.hypot(x - sx, y - sy) < r * (0.8 + 0.3 * Math.sin(Math.atan2(y - sy, x - sx) * 5)));
    put(s, i, x, y, -0.28 * x * x + 0.12 * Math.sin(y * 1.8) + Math.abs(x) * 0.12, sick ? 1 : 0);
  }
  return s;
}

function route(n) {
  const s = make(n);
  const rand = rng(31);
  const lines = [-1.4, -0.95, -0.5, 0, 0.42, 0.9, 1.4];
  const path = [[-1.4, 1.4], [-0.5, 1.4], [-0.5, 0.42], [0.42, 0.42], [0.42, -0.5], [1.4, -0.5], [1.4, -1.4]];
  const lens = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    const kind = rand();
    if (kind < 0.24) {
      let d = rand() * total;
      let k = 0;
      while (k < lens.length - 1 && d > lens[k]) d -= lens[k++];
      const f = d / lens[k];
      put(s, i, path[k][0] + (path[k + 1][0] - path[k][0]) * f + (rand() - 0.5) * 0.045,
        path[k][1] + (path[k + 1][1] - path[k][1]) * f + (rand() - 0.5) * 0.045, 0.03 + rand() * 0.03, 1);
    } else if (kind < 0.62) {
      const c = lines[Math.floor(rand() * lines.length)] + (rand() < 0.5 ? -0.028 : 0.028);
      const t = (rand() - 0.5) * 3.1;
      if (rand() < 0.5) put(s, i, c, t, 0);
      else put(s, i, t, c, 0);
    } else {
      // City blocks, drawn as the edges of low buildings
      const bx = Math.floor(rand() * 6);
      const by = Math.floor(rand() * 6);
      const h = 0.08 + (((bx * 7 + by * 13) % 5) / 5) * 0.42;
      const x0 = lines[bx] + 0.09, x1 = lines[bx + 1] - 0.09;
      const y0 = lines[by] + 0.09, y1 = lines[by + 1] - 0.09;
      const e = rand();
      const t = rand();
      const corner = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      const k = Math.floor(rand() * 4);
      if (e < 0.3) put(s, i, ...corner[k], t * h);
      else {
        const a = corner[k];
        const b = corner[(k + 1) % 4];
        put(s, i, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h);
      }
    }
  }
  return s;
}

function field(n) {
  const s = make(n);
  const rand = rng(77);
  for (let i = 0; i < n; i++) {
    put(s, i, (rand() - 0.5) * 11, (rand() - 0.5) * 7, (rand() - 0.5) * 6 - 1, rand() < 0.004 ? 1 : 0);
  }
  return s;
}

export const builders = { asteroid, pair, network, orbits, papers, qr, weave, leaf, route, field };
