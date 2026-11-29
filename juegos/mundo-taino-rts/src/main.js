import { Application, Container, Graphics, Sprite, Texture, Rectangle, Text } from 'pixi.js';
import { genMap, N, T, COST } from './map.js';
import { findPath, nearestOpen } from './path.js';
import naboriaUrl from './assets/naboria-walk.webp';
import coaUrl from './assets/coa-walk.webp';

const TW = 64, TH = 32;
const iso = (gx, gy) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 });
const toGrid = (x, y) => { const a = x / (TW / 2), b = y / (TH / 2); return { x: (a + b) / 2, y: (b - a) / 2 }; };
const $ = (id) => document.getElementById(id);
const RMq = matchMedia('(prefers-reduced-motion: reduce)');
const RM = () => RMq.matches;
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const map = genMap(7);
const cost = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) cost[i] = COST[map.t[i]];

const app = new Application();
await app.init({ background: '#173f47', resizeTo: window, antialias: false, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1) });
app.canvas.id = 'game';
document.body.prepend(app.canvas);
window.app = app;

// ---------- Capas ----------
const world = new Container();
const ground = new Container({ isRenderGroup: true });
const waves = new Container();
const objects = new Container(); objects.sortableChildren = true;
const fogA = new Container(), fogB = new Container();
const labels = new Container(), fx = new Container();
fogA.scale.y = 0.5; fogB.rotation = Math.PI / 4; fogA.addChild(fogB);
world.addChild(ground, waves, objects, fogA, fx, labels);
app.stage.addChild(world);

// ---------- Terreno por trozos (16×16 casillas) ----------
const PAL = {
  [T.SHALLOW]: [0x3f8c8a, 0x43918e, 0x3b8786], [T.BEACH]: [0xd8c48e, 0xdecb96, 0xd2bd86],
  [T.PLAIN]: [0x7d9550, 0x809753, 0x7a924d], [T.FOREST]: [0x5f7f45, 0x5d7c43, 0x618147],
  [T.SIERRA]: [0x8b8a5c, 0x8e8c5f, 0x878558], [T.RIVER]: [0x3e8a92, 0x41909a, 0x3a838b],
  [T.MANGROVE]: [0x5b7b56, 0x56755a, 0x60805a], [T.FORD]: [0xa8b9a0, 0xb1c1a6, 0x9fb197],
};
const CH = 16, chunks = [];
for (let cy = 0; cy < N / CH; cy++) for (let cx = 0; cx < N / CH; cx++) {
  const g = new Graphics();
  for (let gy = cy * CH; gy < (cy + 1) * CH; gy++) for (let gx = cx * CH; gx < (cx + 1) * CH; gx++) {
    const k = map.t[gy * N + gx]; if (k === T.DEEP) continue;
    const a = iso(gx, gy), b = iso(gx + 1, gy), c = iso(gx + 1, gy + 1), d = iso(gx, gy + 1);
    g.poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]).fill(PAL[k][(((gx * 73856093) ^ (gy * 19349663)) >>> 0) % 3]);
  }
  const p0 = iso(cx * CH, cy * CH), p1 = iso((cx + 1) * CH, cy * CH), p2 = iso((cx + 1) * CH, (cy + 1) * CH), p3 = iso(cx * CH, (cy + 1) * CH);
  chunks.push({ g, minX: p3.x, maxX: p1.x, minY: p0.y - 80, maxY: p2.y + 20 });
  ground.addChild(g);
}

// Brillos de agua en bajíos y río.
const waveList = [];
for (let i = 0; i < N * N; i++) {
  const k = map.t[i]; if (!((k === T.SHALLOW && rnd() < 0.07) || (k === T.RIVER && rnd() < 0.35))) continue;
  const p = iso((i % N) + rnd(), ((i / N) | 0) + rnd());
  const g = new Graphics().moveTo(-5, 0).lineTo(5, -1).stroke({ width: 1.4, color: 0xdff2e6, cap: 'round' });
  g.position.set(p.x, p.y); g.alpha = 0.3; waves.addChild(g); waveList.push({ g, ph: rnd() * 6 });
}

// ---------- Texturas dibujadas una vez ----------
function bake(draw) {
  const g = new Graphics(); draw(g);
  const b = g.getLocalBounds();
  const tex = app.renderer.generateTexture({ target: g, resolution: 2, antialias: true });
  g.destroy();
  return { tex, ax: -b.minX / (b.maxX - b.minX), ay: -b.minY / (b.maxY - b.minY) };
}
const TEX = {
  tree: [0, 1, 2].map((v) => bake((g) => {
    const h = 22 + v * 6;
    g.ellipse(8, 2, 20, 6).fill({ color: 0x1c2d22, alpha: 0.25 });
    g.poly([-3, 0, -1, -h, 3, -h, 4, 0]).fill(0x5a4630);
    const cols = [0x86a057, 0x668548, 0x4d7045, 0x3a5f40];
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt((i + 1) / 16); g.ellipse(Math.cos(a) * 15 * r, -h - 6 + Math.sin(a) * 8 * r, 7 + (i % 3) * 2, 6 + (i % 2) * 2).fill(cols[(i + v) % 4]); }
  })),
  palm: bake((g) => {
    g.ellipse(9, 2, 14, 5).fill({ color: 0x1c2d22, alpha: 0.22 });
    g.moveTo(0, 0).quadraticCurveTo(2, -26, 9, -46).stroke({ width: 4, color: 0x6e4b2a, cap: 'round' });
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, ex = 9 + Math.cos(a) * 24, ey = -46 + Math.sin(a) * 9 + 7; g.moveTo(9, -46).quadraticCurveTo((9 + ex) / 2, -56, ex, ey).stroke({ width: 3.5, color: k % 2 ? 0x2f6b2a : 0x3f8a35, cap: 'round' }); }
  }),
  mangle: bake((g) => {
    g.ellipse(0, 2, 16, 5).fill({ color: 0x1c2d22, alpha: 0.2 });
    for (let k = -3; k <= 3; k++) g.moveTo(k * 4, 2).quadraticCurveTo(k * 3, -6, 0, -10).stroke({ width: 1.3, color: 0x5d4a35 });
    for (let i = 0; i < 9; i++) g.ellipse((i - 4) * 3.5, -14 - (i % 3) * 3, 7, 5).fill(i % 2 ? 0x3e6a44 : 0x4c7a4c);
  }),
  hill: [0, 1].map((v) => bake((g) => {
    const w = 30 + v * 10, h = 16 + v * 8;
    g.ellipse(6, 2, w + 4, 8).fill({ color: 0x1c2d22, alpha: 0.2 });
    g.poly([-w, 0, -w * 0.4, -h * 0.9, 0, -h, w * 0.5, -h * 0.6, w, 0]).fill(0x8f8a5a);
    g.poly([0, -h, w * 0.5, -h * 0.6, w, 0, 0, 0]).fill(0x726e47);
    g.ellipse(-w * 0.3, -h * 0.55, 6, 3).fill({ color: 0x5f7f45, alpha: 0.8 });
  })),
  bohio: bake((g) => {
    const r = 18, h = 14, rh = 24;
    g.ellipse(7, 3, r * 1.4, r * 0.7).fill({ color: 0x000000, alpha: 0.25 });
    g.rect(-r, -h, r * 2, h).fill(0x8a5a2e); g.ellipse(0, 0, r, r / 2).fill(0x6e4422);
    g.rect(-r * 0.17, -h * 0.8, r * 0.34, h * 0.8 + r / 2 - 1).fill(0x24120a);
    g.poly([-r * 1.25, -h, 0, -h - rh, r * 1.25, -h]).fill(0xc8913f);
    g.ellipse(0, -h, r * 1.25, r * 0.6).fill(0xb37f35); g.poly([-r * 1.25, -h, 0, -h - rh, 0, -h]).fill(0xe2ad5c);
  }),
  caney: bake((g) => {
    // Casa rectangular larga (eje gx) con techo a dos aguas de yagua.
    const h = 22, rh = 26, P = (x, y, z = 0) => { const p = iso(x, y); return [p.x, p.y - z]; };
    const A = P(-1.4, -0.85), B = P(1.4, -0.85), C = P(1.4, 0.85), D = P(-1.4, 0.85);
    g.poly([...P(-1.2, 0.95), ...P(1.6, 0.95), ...P(1.6, -0.6), ...P(-1.2, -0.6)].map((v, i) => v + (i % 2 ? 6 : 14))).fill({ color: 0x000000, alpha: 0.25 });
    g.poly([...D, ...C, C[0], C[1] - h, D[0], D[1] - h]).fill(0x8a552b);
    g.poly([...C, ...B, B[0], B[1] - h, C[0], C[1] - h]).fill(0x5a3217);
    const door = P(0, 0.85); g.rect(door[0] - 5, door[1] - 15, 10, 15).fill(0x22110a);
    const R1 = P(-1.55, 0, h + rh), R2 = P(1.55, 0, h + rh);
    g.poly([...P(-1.55, -1, h - 2), ...P(1.55, -1, h - 2), ...R2, ...R1]).fill(0x8a5a22);
    g.poly([...P(1.4, 0.85, h), ...P(1.4, -0.85, h), ...P(1.4, 0, h + rh - 3)]).fill(0x6a3c1c);
    g.poly([...P(-1.55, 1, h - 2), ...P(1.55, 1, h - 2), ...R2, ...R1]).fill(0xe0ae5e);
    g.moveTo(...R1).lineTo(...R2).stroke({ width: 3, color: 0x5a3410 });
  }),
};
const place = (t, x, y, scale = 1) => {
  const s = new Sprite(t.tex); s.anchor.set(t.ax, t.ay); s.scale.set(scale); s.position.set(x, y); s.zIndex = y; objects.addChild(s); return s;
};

// Vegetación y cerros.
const statics = [];
for (let i = 0; i < N * N; i++) {
  const k = map.t[i], gx = i % N, gy = (i / N) | 0;
  const p = iso(gx + 0.3 + rnd() * 0.4, gy + 0.3 + rnd() * 0.4);
  if (k === T.FOREST && rnd() < 0.85) statics.push(place(TEX.tree[(rnd() * 3) | 0], p.x, p.y, 0.8 + rnd() * 0.4));
  else if (k === T.PLAIN && rnd() < 0.04) statics.push(place(TEX.tree[(rnd() * 3) | 0], p.x, p.y, 0.7 + rnd() * 0.3));
  else if (k === T.BEACH && rnd() < 0.3) statics.push(place(TEX.palm, p.x, p.y, 0.8 + rnd() * 0.3));
  else if (k === T.MANGROVE && rnd() < 0.7) statics.push(place(TEX.mangle, p.x, p.y, 0.8 + rnd() * 0.4));
  else if (k === T.SIERRA && rnd() < 0.55) statics.push(place(TEX.hill[(rnd() * 2) | 0], p.x, p.y, 0.8 + rnd() * 0.5));
}

// El yucayeque: caney y bohíos. Sus casillas quedan ocupadas.
const V = map.village;
const block = (x0, y0, s) => { for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) cost[y * N + x] = Infinity; };
const clearAround = (x0, y0, s) => { for (const st of statics) { const g = toGrid(st.x, st.y); if (g.x > x0 - 0.6 && g.x < x0 + s + 0.6 && g.y > y0 - 0.6 && g.y < y0 + s + 0.6) st.visible = st.renderable = false; } };
{
  block(V.x - 1, V.y - 1, 3); clearAround(V.x - 1, V.y - 1, 3);
  const c = iso(V.x + 0.5, V.y + 0.5); statics.push(place(TEX.caney, c.x, c.y));
  for (const [dx, dy] of [[-5, -1], [-1, -5], [3, -4], [-5, 3], [3, 3]]) {
    const x0 = V.x + dx, y0 = V.y + dy; block(x0, y0, 2); clearAround(x0, y0, 2);
    const p = iso(x0 + 1, y0 + 1); statics.push(place(TEX.bohio, p.x, p.y));
  }
}
const hiddenStatics = statics.filter((s) => !s.renderable); hiddenStatics.forEach((s) => s.destroy());
const liveStatics = statics.filter((s) => !s.destroyed);

// Nombres de lugares (aparecen al explorarlos).
const labelList = map.labels.map((l) => {
  const t = new Text({ text: l.text, style: { fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: l.text === 'Vado' ? 14 : 19, fill: 0xf4e8cd, stroke: { color: 0x10262a, width: 4 }, letterSpacing: 1 } });
  t.anchor.set(0.5); const p = iso(l.x, l.y); t.position.set(p.x, p.y); t.visible = false; labels.addChild(t);
  return { t, gx: Math.floor(l.x), gy: Math.floor(l.y) };
});

// ---------- Personas ----------
async function loadImg(url) { const img = new Image(); img.src = url; await img.decode(); return img; }
const [imgN, imgC] = await Promise.all([loadImg(naboriaUrl), loadImg(coaUrl)]);
const frames = (img) => { const base = Texture.from(img), fw = img.width / 8; return Array.from({ length: 8 }, (_, i) => new Texture({ source: base.source, frame: new Rectangle(i * fw, 0, fw, img.height) })); };
const FR = { naboria: frames(imgN), guerrero: frames(imgC) };
const BODY_H = 44;

const units = [];
function addUnit(kind, gx, gy) {
  const c = new Container(), shadow = new Graphics().ellipse(0, 0, 9, 3.5).fill({ color: 0x000000, alpha: 0.28 });
  const ring = new Graphics().ellipse(0, 0, 13, 5.5).stroke({ width: 2, color: 0xffd65a }); ring.visible = false;
  const fig = new Container(), body = new Sprite(FR[kind][0]);
  body.anchor.set(0.5, 1); const sc = BODY_H / body.texture.height; body.scale.set(sc); fig.addChild(body);
  if (kind === 'guerrero') {
    const m = new Graphics().rect(-1.2, -17, 2.4, 17).fill(0x5a3a22).poly([-3, -24, 3, -24, 2.2, -15, -2.2, -15]).fill(0x3b2616);
    m.position.set(9, -20); m.rotation = 0.35; fig.addChild(m);
  }
  c.addChild(shadow, ring, fig); objects.addChild(c);
  const u = { id: units.length, kind, x: gx + 0.5, y: gy + 0.5, path: [], end: null, face: 1, phase: 0, sel: false, view: c, ring, fig, body, speed: kind === 'guerrero' ? 1.55 : 1.7, pending: null };
  units.push(u); return u;
}
{
  const spots = [];
  for (let r = 2; spots.length < 14 && r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = V.x + dx, y = V.y + 3 + dy; if (cost[y * N + x] === 1 && spots.length < 14) spots.push([x, y]);
  }
  spots.forEach(([x, y], i) => addUnit(i < 8 ? 'naboria' : 'guerrero', x, y));
}

// ---------- Niebla de guerra ----------
const explored = new Uint8Array(N * N), visible = new Uint8Array(N * N);
const fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = N;
const fctx = fogCanvas.getContext('2d'), fimg = fctx.createImageData(N, N);
const fogTex = Texture.from(fogCanvas);
const fogSprite = new Sprite(fogTex); fogSprite.width = fogSprite.height = N * 16 * Math.SQRT2 * 2; fogB.addChild(fogSprite);
let landTiles = 0; for (let i = 0; i < N * N; i++) if (map.t[i] > T.SHALLOW) landTiles++;
function updateVision() {
  visible.fill(0);
  const see = (cx, cy, r) => { for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) { visible[y * N + x] = 1; explored[y * N + x] = 1; } };
  see(V.x + 0.5, V.y + 0.5, 9);
  for (const u of units) see(u.x, u.y, 7);
  let seen = 0;
  for (let i = 0; i < N * N; i++) {
    const a = visible[i] ? 0 : explored[i] ? 115 : 248, o = i * 4;
    fimg.data[o] = 9; fimg.data[o + 1] = 22; fimg.data[o + 2] = 26; fimg.data[o + 3] = a;
    if (explored[i] && map.t[i] > T.SHALLOW) seen++;
  }
  fctx.putImageData(fimg, 0, 0); fogTex.source.update();
  for (const l of labelList) l.t.visible = !!explored[l.gy * N + l.gx];
  $('explored').textContent = 'Explorado ' + Math.round(100 * seen / landTiles) + '% del cacicazgo';
}

// ---------- Cámara ----------
const cam = { ...iso(V.x + 0.5, V.y + 2.5), z: 1 };
const clampCam = () => { cam.z = Math.max(0.3, Math.min(2.2, cam.z)); cam.x = Math.max(-N * 32, Math.min(N * 32, cam.x)); cam.y = Math.max(0, Math.min(N * 32, cam.y)); };
const toWorld = (sx, sy) => ({ x: (sx - app.screen.width / 2) / cam.z + cam.x, y: (sy - app.screen.height / 2) / cam.z + cam.y });
const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + app.screen.width / 2, y: (y - cam.y) * cam.z + app.screen.height / 2 });
function zoomAt(z, sx, sy) { const w = toWorld(sx, sy); cam.z = z; clampCam(); cam.x = w.x - (sx - app.screen.width / 2) / cam.z; cam.y = w.y - (sy - app.screen.height / 2) / cam.z; clampCam(); }

// ---------- Selección y órdenes ----------
let formation = 'linea', areaMode = false;
const groups = {};
const toast = (m) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400); };
const selected = () => units.filter((u) => u.sel);
function setSelection(list, add = false) {
  if (!add) units.forEach((u) => { u.sel = false; });
  list.forEach((u) => { u.sel = true; });
  units.forEach((u) => { u.ring.visible = u.sel; });
  const s = selected(), nb = s.filter((u) => u.kind === 'naboria').length, gu = s.length - nb;
  const parts = []; if (gu) parts.push(gu + (gu > 1 ? ' guerreros' : ' guerrero')); if (nb) parts.push(nb + (nb > 1 ? ' naborías' : ' naboría'));
  $('sel').innerHTML = s.length ? parts.join(' · ') + '<small>' + (matchMedia('(pointer:coarse)').matches ? 'Toca el terreno para enviarlos' : 'Clic derecho en el terreno para enviarlos') + '</small>' : 'Nada seleccionado<small>Toca una persona o usa «Seleccionar área»</small>';
}
function unitAt(wx, wy) {
  let best = null, bd = 1e9;
  for (const u of units) { const p = iso(u.x, u.y); if (Math.abs(wx - p.x) < 14 && wy < p.y + 8 && wy > p.y - BODY_H - 4) { const d = Math.hypot(wx - p.x, wy - (p.y - 20)); if (d < bd) { bd = d; best = u; } } }
  return best;
}
const markers = [];
function order(gx, gy) {
  const sel = selected(); if (!sel.length) return;
  const goal = nearestOpen(cost, N, gx, gy, 5);
  if (!goal) { toast('No se puede llegar allí'); return; }
  const tx = goal[0] + 0.5, ty = goal[1] + 0.5;
  const cxm = sel.reduce((a, u) => a + u.x, 0) / sel.length, cym = sel.reduce((a, u) => a + u.y, 0) / sel.length;
  let dx = tx - cxm, dy = ty - cym; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const px = -dy, py = dx;
  const ordered = [...sel].sort((a, b) => (a.kind === b.kind ? a.id - b.id : a.kind === 'guerrero' ? -1 : 1));
  const n = ordered.length;
  ordered.forEach((u, k) => {
    let ox, oy;
    if (formation === 'linea') { const row = Math.floor(k / 8), w = Math.min(n - row * 8, 8), col = (k % 8) - (w - 1) / 2; ox = px * col * 0.95 - dx * row * 1.0; oy = py * col * 0.95 - dy * row * 1.0; }
    else if (formation === 'cuna') { const r = Math.ceil(k / 2), side = k % 2 ? 1 : -1; ox = -dx * r * 0.85 + px * side * r * 0.85; oy = -dy * r * 0.85 + py * side * r * 0.85; }
    else { const cols = Math.ceil(Math.sqrt(n)), row = Math.floor(k / cols), col = (k % cols) - (cols - 1) / 2; ox = px * col * 1.7 - dx * row * 1.7; oy = py * col * 1.7 - dy * row * 1.7; }
    const slot = nearestOpen(cost, N, tx + ox, ty + oy, 4) || goal;
    u.pending = { x: slot[0] + 0.5 + (tx + ox - Math.floor(tx + ox) - 0.5) * 0.5, y: slot[1] + 0.5 + (ty + oy - Math.floor(ty + oy) - 0.5) * 0.5, tx: slot[0], ty: slot[1] };
  });
  const p = iso(tx, ty), g = new Graphics().ellipse(0, 0, 18, 8).stroke({ width: 2.5, color: 0xffd65a });
  g.position.set(p.x, p.y); fx.addChild(g); markers.push({ g, t: 0 });
}
function planPaths(budget = 3) {
  for (const u of units) {
    if (!u.pending || budget <= 0) continue; budget--;
    const pt = u.pending; u.pending = null;
    const path = findPath(cost, N, Math.floor(u.x), Math.floor(u.y), pt.tx, pt.ty);
    if (!path) { u.path = []; u.end = null; if (u.sel) toast('No hay camino a pie hasta allí. El río se cruza por los vados; a las islas se llega en canoa'); continue; }
    u.path = path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
    if (u.path.length) u.path[u.path.length - 1] = { x: pt.x, y: pt.y }; else u.path = [{ x: pt.x, y: pt.y }];
  }
}

// ---------- Minimapa ----------
const mm = $('minimap').querySelector('canvas'), mctx = mm.getContext('2d');
const MW = mm.width, MH = mm.height, mmScale = MW / (2 * N);
const mmPos = (gx, gy) => ({ x: (gx - gy + N) * mmScale, y: (gx + gy) * mmScale / 2 });
const MMC = { 0: '#1d4a52', [T.SHALLOW]: '#3f8c8a', [T.BEACH]: '#d8c48e', [T.PLAIN]: '#7d9550', [T.FOREST]: '#4f6f3e', [T.SIERRA]: '#8b8a5c', [T.RIVER]: '#57a7b0', [T.MANGROVE]: '#5b7b56', [T.FORD]: '#c4d4b8' };
const mmBase = document.createElement('canvas'); mmBase.width = MW; mmBase.height = MH;
{ const b = mmBase.getContext('2d'); b.fillStyle = MMC[0]; b.fillRect(0, 0, MW, MH);
  for (let i = 0; i < N * N; i++) { const p = mmPos(i % N + 0.5, ((i / N) | 0) + 0.5); b.fillStyle = MMC[map.t[i]]; b.fillRect(p.x - mmScale, p.y - mmScale / 2, mmScale * 2, mmScale); } }
function drawMinimap() {
  mctx.drawImage(mmBase, 0, 0);
  mctx.fillStyle = 'rgba(9,22,26,.86)';
  for (let i = 0; i < N * N; i++) if (!explored[i]) { const p = mmPos(i % N + 0.5, ((i / N) | 0) + 0.5); mctx.fillRect(p.x - mmScale, p.y - mmScale / 2, mmScale * 2, mmScale); }
  const v = mmPos(V.x + 0.5, V.y + 0.5); mctx.fillStyle = '#f2d08a'; mctx.fillRect(v.x - 5, v.y - 3, 10, 6);
  for (const u of units) { const p = mmPos(u.x, u.y); mctx.fillStyle = u.sel ? '#ffd65a' : '#fff6e4'; mctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  const W = app.screen.width, H = app.screen.height, corners = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => { const w = toWorld(x, y), g = toGrid(w.x, w.y); return mmPos(g.x, g.y); });
  mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 2; mctx.beginPath(); corners.forEach((p, i) => (i ? mctx.lineTo(p.x, p.y) : mctx.moveTo(p.x, p.y))); mctx.closePath(); mctx.stroke();
}
function minimapJump(e) {
  const r = mm.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * MW, my = (e.clientY - r.top) / r.height * MH;
  const a = mx / mmScale - N, b = 2 * my / mmScale, gx = (a + b) / 2, gy = (b - a) / 2, p = iso(gx, gy); cam.x = p.x; cam.y = p.y; clampCam();
}
$('minimap').addEventListener('pointerdown', (e) => { e.stopPropagation(); minimapJump(e); $('minimap').setPointerCapture(e.pointerId); });
$('minimap').addEventListener('pointermove', (e) => { if (e.buttons) minimapJump(e); });

// ---------- Entrada ----------
const ptrs = new Map(); let gesture = null, pinch = null, mouse = null, spaceDown = false;
const keys = new Set();
const box = $('box');
app.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
app.canvas.addEventListener('pointerdown', (e) => {
  app.canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, button: e.button, shift: e.shiftKey });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z }; gesture = 'pinch'; box.style.display = 'none'; return; }
  gesture = null;
  if (e.pointerType === 'mouse' && e.button === 2) { const w = toWorld(e.clientX, e.clientY), g = toGrid(w.x, w.y); order(g.x, g.y); gesture = 'done'; }
  if (e.pointerType === 'mouse' && (e.button === 1 || spaceDown)) gesture = 'pan';
});
app.canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY };
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (gesture === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
  if (!gesture && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) gesture = areaMode || (p.type === 'mouse' && p.button === 0) ? 'box' : 'pan';
  if (gesture === 'pan') { cam.x -= dx / cam.z; cam.y -= dy / cam.z; clampCam(); }
  if (gesture === 'box') { const x = Math.min(p.sx, p.x), y = Math.min(p.sy, p.y); Object.assign(box.style, { display: 'block', left: x + 'px', top: y + 'px', width: Math.abs(p.x - p.sx) + 'px', height: Math.abs(p.y - p.sy) + 'px' }); }
});
function endPointer(e, cancel) {
  const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
  if (gesture === 'pinch') { if (!ptrs.size) gesture = null; return; }
  if (cancel) { gesture = null; box.style.display = 'none'; return; }
  if (gesture === 'box') {
    const x0 = Math.min(p.sx, p.x), x1 = Math.max(p.sx, p.x), y0 = Math.min(p.sy, p.y), y1 = Math.max(p.sy, p.y);
    setSelection(units.filter((u) => { const w = iso(u.x, u.y), s = toScreen(w.x, w.y - 18); return s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1; }), p.shift);
    box.style.display = 'none'; if (areaMode) toggleArea(false);
  } else if (!gesture) {
    const w = toWorld(p.x, p.y), u = unitAt(w.x, w.y);
    if (u) { if (p.shift) { u.sel = !u.sel; setSelection([], true); } else setSelection([u]); }
    else if (p.type !== 'mouse' && selected().length) { const g = toGrid(w.x, w.y); order(g.x, g.y); }
    else if (!p.shift) setSelection([]);
  }
  gesture = null;
}
app.canvas.addEventListener('pointerup', (e) => endPointer(e, false));
app.canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
app.canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse = null; });
app.canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(cam.z * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });

function setFormation(f) { formation = f; document.querySelectorAll('[data-form]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.form === f))); }
function toggleArea(on = !areaMode) { areaMode = on; $('bArea').setAttribute('aria-pressed', String(on)); if (on) toast('Arrastra para marcar un recuadro'); }
document.querySelectorAll('[data-form]').forEach((b) => b.addEventListener('click', () => { setFormation(b.dataset.form); if (selected().length) toast('Formación: ' + b.textContent); }));
$('bArea').onclick = () => toggleArea();
$('bAll').onclick = () => setSelection(units);
const goHome = () => { const p = iso(V.x + 0.5, V.y + 2.5); cam.x = p.x; cam.y = p.y; clampCam(); };
$('bHome').onclick = goHome;
const help = $('help');
$('bHelp').onclick = () => { help.classList.add('on'); $('helpClose').focus(); };
$('helpClose').onclick = () => { help.classList.remove('on'); $('bHelp').focus(); };

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (help.classList.contains('on')) $('helpClose').click(); else setSelection([]); return; }
  if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const k = e.key.toLowerCase();
  if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
  if (/^[1-9]$/.test(e.key)) { if (e.ctrlKey || e.metaKey) { e.preventDefault(); groups[e.key] = selected().map((u) => u.id); toast('Grupo ' + e.key + ' guardado'); } else if (groups[e.key]) setSelection(groups[e.key].map((i) => units[i])); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); e.preventDefault(); return; }
  if (k === '+' || k === '=') zoomAt(cam.z * 1.2, app.screen.width / 2, app.screen.height / 2);
  else if (k === '-' || k === '_') zoomAt(cam.z / 1.2, app.screen.width / 2, app.screen.height / 2);
  else if (k === 'f') { const f = ['linea', 'cuna', 'dispersa']; setFormation(f[(f.indexOf(formation) + 1) % 3]); toast('Formación: ' + { linea: 'Línea', cuna: 'Cuña', dispersa: 'Dispersa' }[formation]); }
  else if (k === 'h') goHome();
  else if (k === '?') $('bHelp').click();
});
addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key === ' ') spaceDown = false; });
addEventListener('blur', () => { keys.clear(); spaceDown = false; mouse = null; });

// ---------- Bucle ----------
let visionT = 0, mmT = 0, time = 0, fpsN = 0, fpsT = 0, fpsShown = 0;
app.ticker.add((tk) => {
  const dt = Math.min(0.1, tk.deltaMS / 1000); time += dt;
  fpsN++; fpsT += tk.deltaMS; if (fpsT > 1000) { fpsShown = Math.round(fpsN * 1000 / fpsT); fpsN = 0; fpsT = 0; $('fps').textContent = (innerWidth > 700 ? ' · ' : '') + fpsShown + ' fps'; }
  const W = app.screen.width, H = app.screen.height;
  // Cámara con teclado y bordes de pantalla.
  const kx = (keys.has('arrowright') || keys.has('d')) - (keys.has('arrowleft') || keys.has('a'));
  const ky = (keys.has('arrowdown') || keys.has('s')) - (keys.has('arrowup') || keys.has('w'));
  let ex = 0, ey = 0;
  if (mouse && !ptrs.size && document.hasFocus()) { const m = 18; ex = (mouse.x > W - m) - (mouse.x < m); ey = (mouse.y > H - m) - (mouse.y < m); }
  if (kx || ky || ex || ey) { cam.x += (kx + ex) * 700 * dt / cam.z; cam.y += (ky + ey) * 700 * dt / cam.z; clampCam(); }

  // Personas.
  planPaths();
  for (const u of units) {
    if (!u.path.length) { u.body.texture = FR[u.kind][0]; continue; }
    const t = u.path[0], dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy);
    const tile = map.t[Math.floor(u.y) * N + Math.floor(u.x)], v = u.speed / Math.max(1, COST[tile] || 1) * dt;
    if (d <= v) { u.x = t.x; u.y = t.y; u.path.shift(); } else { u.x += dx / d * v; u.y += dy / d * v; }
    if (Math.abs(dx - dy) > 0.02) u.face = dx - dy > 0 ? 1 : -1;
    u.phase = (u.phase + v * 7) % (Math.PI * 2);
    u.body.texture = FR[u.kind][(Math.round(u.phase * 4 / Math.PI) % 8 + 8) % 8];
  }
  // Separación suave para que no se encimen.
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.001 && d < 0.42) { const push = (0.42 - d) * 0.5, nx = dx / d * push, ny = dy / d * push;
      if (cost[Math.floor(a.y - ny) * N + Math.floor(a.x - nx)] < Infinity) { a.x -= nx; a.y -= ny; }
      if (cost[Math.floor(b.y + ny) * N + Math.floor(b.x + nx)] < Infinity) { b.x += nx; b.y += ny; } }
  }
  for (const u of units) { const p = iso(u.x, u.y); u.view.position.set(p.x, p.y); u.view.zIndex = p.y; u.fig.scale.x = u.face; }

  // Agua y marcas de orden.
  if (!RM()) for (const w of waveList) w.g.alpha = 0.15 + 0.35 * Math.max(0, Math.sin(time * 1.6 + w.ph));
  for (const m of markers) { m.t += dt; m.g.scale.set(1 + m.t * 1.2); m.g.alpha = Math.max(0, 1 - m.t / 0.7); }
  while (markers.length && markers[0].t > 0.7) markers.shift().g.destroy();

  visionT -= dt; if (visionT <= 0) { visionT = 0.2; updateVision(); }
  mmT -= dt; if (mmT <= 0) { mmT = 0.25; drawMinimap(); }

  // Cámara y recorte de lo que no se ve.
  world.scale.set(cam.z); world.position.set(W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);
  const v0 = toWorld(-80, -120), v1 = toWorld(W + 80, H + 120);
  for (const c of chunks) c.g.visible = c.maxX > v0.x && c.minX < v1.x && c.maxY > v0.y && c.minY < v1.y;
  for (const s of liveStatics) s.visible = s.x > v0.x && s.x < v1.x && s.y > v0.y && s.y < v1.y + 60;
  for (const w of waveList) w.g.visible = w.g.x > v0.x && w.g.x < v1.x && w.g.y > v0.y && w.g.y < v1.y;
  for (const l of labelList) l.t.scale.set(Math.max(1, 0.9 / cam.z));
});

updateVision(); drawMinimap(); setSelection([]);
$('loading').remove();
setTimeout(() => toast('Selecciona a tu gente y explora el cacicazgo · «?» muestra los controles'), 400);
window.rts = { units, cam, map, cost, explored, order, setSelection, selected, iso, toScreen };
