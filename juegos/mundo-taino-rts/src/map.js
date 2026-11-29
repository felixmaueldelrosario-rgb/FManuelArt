// Generador del mapa del Cacicazgo de Higüey (oriente de Quisqueya).
// Coordenadas: gx, gy son casillas. En pantalla isométrica, u = (gx-gy)/N crece hacia
// el este y v = (gx+gy)/(2N) crece hacia el sur, así que la costa se define en u, v.

export const N = 128;
export const T = { DEEP: 0, SHALLOW: 1, BEACH: 2, PLAIN: 3, FOREST: 4, SIERRA: 5, RIVER: 6, MANGROVE: 7, FORD: 8 };
export const NAMES = ['Mar abierto', 'Bajío', 'Playa', 'Sabana', 'Bosque', 'Sierra', 'Río', 'Manglar', 'Vado'];
// Coste de paso (Infinity = no se puede cruzar). La velocidad es 1/coste.
export const COST = [Infinity, Infinity, 1.1, 1, 1.6, 2.2, Infinity, 2.4, 1.8];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const value = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y, oct = 4) => {
    let sum = 0, amp = 1, norm = 0, f = 1;
    for (let i = 0; i < oct; i++) { sum += value(x * f, y * f) * amp; norm += amp; amp *= 0.5; f *= 2; }
    return sum / norm;
  };
}

export const toGridUV = (u, v) => ({ x: N * (v + u / 2), y: N * (v - u / 2) });

// Curso del río Yuma: nace en la sierra y desemboca en el sur.
export function riverPoint(t) {
  return { u: -0.05 + 0.3 * t + 0.05 * Math.sin(5 * t), v: 0.2 + 0.58 * t };
}

export function genMap(seed = 7) {
  const noise = makeNoise(seed), rand = mulberry32(seed);
  const t = new Uint8Array(N * N);
  const at = (x, y) => t[y * N + x];
  const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

  // 1. Tierra y mar: costa este (Canal de la Mona) y sur (Mar Caribe), más la isla Saona.
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const u = (gx - gy) / N, v = (gx + gy) / (2 * N);
    const east = u - (0.42 + 0.2 * (noise(v * 4, 1.7, 3) - 0.5));
    const south = v - (0.74 + 0.12 * (noise(u * 4, 5.1, 3) - 0.5));
    const corner = east > -0.1 && south > -0.08 && (east + 0.1) * (south + 0.08) > 0.0016;
    const land = east < 0 && south < 0 && !corner;
    const su = (u - 0.3) / 0.17, sv = (v - 0.875) / 0.03;
    const saona = su * su + sv * sv < 1 + 0.35 * (noise(gx / 6, gy / 6, 2) - 0.5);
    t[gy * N + gx] = land || saona ? T.PLAIN : T.DEEP;
  }

  // 2. Sierra al norte y bosques en la sabana.
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const i = gy * N + gx; if (t[i] !== T.PLAIN) continue;
    const u = (gx - gy) / N, v = (gx + gy) / (2 * N);
    const band = 0.25 + 0.07 * (noise(u * 5, 9.3, 3) - 0.5);
    if (v < band && noise(gx / 9 + 20, gy / 9 + 20, 4) > 0.4) t[i] = T.SIERRA;
    else if (noise(gx / 13 + 50, gy / 13 + 50, 4) > 0.55) t[i] = T.FOREST;
  }

  // 3. Río Yuma con dos vados.
  const river = [];
  for (let k = 0; k <= 400; k++) { const p = riverPoint(k / 400); river.push(toGridUV(p.u, p.v)); }
  const fords = [0.36, 0.68].map((f) => { const p = riverPoint(f); return toGridUV(p.u, p.v); });
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const i = gy * N + gx; if (t[i] === T.DEEP) continue;
    const cx = gx + 0.5, cy = gy + 0.5;
    let d = Infinity;
    for (let k = 0; k < river.length; k += 2) d = Math.min(d, Math.hypot(river[k].x - cx, river[k].y - cy));
    if (d < 0.95) t[i] = fords.some((f) => Math.hypot(f.x - cx, f.y - cy) < 1.6) ? T.FORD : T.RIVER;
  }

  // 4. Playas y manglares junto al mar; el manglar se da en la costa sur.
  const seaNear = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (inside(X, Y) && at(X, Y) === T.DEEP) return true; } return false; };
  const coast = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const i = gy * N + gx; if (t[i] === T.DEEP || t[i] === T.RIVER || t[i] === T.FORD) continue;
    if (seaNear(gx, gy, 1)) coast.push(i);
  }
  for (const i of coast) {
    const gx = i % N, gy = (i / N) | 0, v = (gx + gy) / (2 * N);
    t[i] = v > 0.55 && noise(gx / 5 + 80, gy / 5, 2) > 0.5 ? T.MANGROVE : T.BEACH;
  }

  // 5. Bajíos: mar a menos de 3 casillas de tierra.
  const land = (x, y) => inside(x, y) && at(x, y) !== T.DEEP && at(x, y) !== T.SHALLOW;
  const shallow = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    if (at(gx, gy) !== T.DEEP) continue;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (land(gx + dx, gy + dy)) { near = true; break; }
    if (near) shallow.push(gy * N + gx);
  }
  for (const i of shallow) t[i] = T.SHALLOW;

  // 6. El yucayeque: claro de sabana al este del río.
  const village = toGridUV(0.24, 0.5);
  const vx = Math.round(village.x), vy = Math.round(village.y);
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const X = vx + dx, Y = vy + dy;
    if (inside(X, Y) && Math.hypot(dx, dy) < 6.5 && [T.FOREST, T.SIERRA, T.MANGROVE, T.BEACH].includes(at(X, Y))) t[Y * N + X] = T.PLAIN;
  }

  const lp = (u, v) => toGridUV(u, v);
  const labels = [
    { text: 'Río Yuma', ...(() => { const p = riverPoint(0.55); return lp(p.u + 0.035, p.v); })() },
    { text: 'Sierra de El Seibo', ...lp(-0.12, 0.13) },
    { text: 'Isla Saona', ...lp(0.3, 0.875) },
    { text: 'Canal de la Mona', ...lp(0.62, 0.42) },
    { text: 'Mar Caribe', ...lp(-0.05, 0.9) },
    ...fords.map((f) => ({ text: 'Vado', x: f.x + 1.5, y: f.y })),
  ];
  return { t, village: { x: vx, y: vy }, labels, fords, rand };
}
