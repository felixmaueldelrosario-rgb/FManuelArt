import { Application, Container, Graphics, Sprite, Texture, Rectangle, Text } from 'pixi.js';
import { genMap, N, T, COST } from './map.js';
import { findPath, nearestOpen } from './path.js';
import { drawBuilding, palm as drawPalm, treeSprite, withCtx } from './art.js';
import walkUnarmedUrl from './assets/naboria-walk.webp';
import walkCoaUrl from './assets/coa-walk.webp';
import farmUrl from './assets/pose-farm.webp';
import fishUrl from './assets/pose-fish.webp';
import goldUrl from './assets/pose-gold.webp';
import craftUrl from './assets/pose-craft.webp';

const TW = 64, TH = 32;
const iso = (gx, gy) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 });
const toGrid = (x, y) => { const a = x / (TW / 2), b = y / (TH / 2); return { x: (a + b) / 2, y: (b - a) / 2 }; };
const $ = (id) => document.getElementById(id);
const RMq = matchMedia('(prefers-reduced-motion: reduce)');
const RM = () => RMq.matches;
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's' : s + 's'; };

const map = genMap(7);
const cost = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) cost[i] = COST[map.t[i]];
const tileAt = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? T.DEEP : map.t[Math.floor(y) * N + Math.floor(x)]);
const open = (x, y) => x >= 0 && y >= 0 && x < N && y < N && cost[Math.floor(y) * N + Math.floor(x)] < Infinity;

const app = new Application();
await app.init({ background: '#2d6f73', resizeTo: window, antialias: false, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1) });
app.canvas.id = 'game';
document.body.prepend(app.canvas);
window.app = app;

// ---------- Capas ----------
const world = new Container();
const isoLayer = () => { const a = new Container(), b = new Container(); a.scale.y = 0.5; b.rotation = Math.PI / 4; a.addChild(b); return [a, b]; };
const [groundA, groundB] = isoLayer();
const waves = new Container(), decals = new Container();
const objects = new Container(); objects.sortableChildren = true;
const [fogA, fogB] = isoLayer();
const fx = new Container(), labels = new Container();
world.addChild(groundA, waves, decals, objects, fogA, fx, labels);
app.stage.addChild(world);
const ISO_SIDE = N * 16 * Math.SQRT2 * 2; // una textura de N×N casillas cubre el mapa en isométrico

// ---------- Suelo pintado (sin casillas visibles) ----------
{
  const PX = 12, S = N * PX;
  const COL = { 0: [45, 111, 115], 1: [81, 151, 147], 2: [214, 198, 151], 3: [132, 149, 90], 4: [108, 134, 74], 5: [154, 148, 102], 6: [74, 152, 152], 7: [104, 134, 92], 8: [190, 192, 150] };
  const small = document.createElement('canvas'); small.width = small.height = N;
  const sctx = small.getContext('2d'), img = sctx.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const c = COL[map.t[i]]; img.data.set([c[0], c[1], c[2], 255], i * 4); }
  sctx.putImageData(img, 0, 0);
  const big = document.createElement('canvas'); big.width = big.height = S;
  const g = big.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, S, S);
  // Cauces nítidos y redondeados para el río.
  for (let i = 0; i < N * N; i++) { const k = map.t[i]; if (k !== T.RIVER && k !== T.FORD) continue; const x = i % N, y = (i / N) | 0;
    g.fillStyle = k === T.FORD ? 'rgb(176,186,146)' : 'rgb(70,146,148)'; g.beginPath(); g.arc((x + 0.5) * PX, (y + 0.5) * PX, PX * 0.78, 0, 7); g.fill(); }
  // Manchas de textura, como el pincel de la isla de Yucayeque.
  const TONES = { land: ['rgba(60,82,38,.10)', 'rgba(236,226,160,.08)', 'rgba(92,112,54,.09)'], sand: ['rgba(160,140,92,.16)', 'rgba(250,240,200,.16)'], water: ['rgba(255,255,255,.07)', 'rgba(16,58,64,.12)'], hill: ['rgba(110,100,66,.18)', 'rgba(220,210,160,.12)'] };
  for (let k = 0; k < 90000; k++) {
    const x = rnd() * S, y = rnd() * S, t = map.t[Math.floor(y / PX) * N + Math.floor(x / PX)];
    const set = t <= T.SHALLOW || t === T.RIVER ? TONES.water : t === T.BEACH || t === T.FORD ? TONES.sand : t === T.SIERRA ? TONES.hill : TONES.land;
    g.fillStyle = set[(rnd() * set.length) | 0]; g.beginPath(); g.ellipse(x, y, 1.2 + rnd() * 3.2, 1.2 + rnd() * 3.2, 0, 0, 7); g.fill();
  }
  const s = new Sprite(Texture.from(big)); s.width = s.height = ISO_SIDE; groundB.addChild(s);
}

// Brillos en el agua.
const waveList = [];
for (let i = 0; i < N * N; i++) {
  const k = map.t[i]; if (!((k === T.SHALLOW && rnd() < 0.06) || (k === T.RIVER && rnd() < 0.3) || (k === T.DEEP && rnd() < 0.008))) continue;
  const p = iso((i % N) + rnd(), ((i / N) | 0) + rnd());
  const g = new Graphics().moveTo(-6, 0).lineTo(6, -1).stroke({ width: 1.3, color: 0xdff2e6, cap: 'round' });
  g.position.set(p.x, p.y); g.alpha = 0.3; waves.addChild(g); waveList.push({ g, ph: rnd() * 6 });
}

// ---------- Texturas: arte de Yucayeque v2 horneado ----------
function canvasTex(w, h, ox, oy, draw) {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const x = c.getContext('2d'); x.scale(2, 2); x.translate(ox, oy);
  withCtx(x, draw);
  return { tex: Texture.from(c), ax: ox / w, ay: oy / h, k: 0.5 };
}
function gfxTex(draw) {
  const g = new Graphics(); draw(g); const b = g.getLocalBounds();
  const tex = app.renderer.generateTexture({ target: g, resolution: 2, antialias: true }); g.destroy();
  return { tex, ax: -b.minX / (b.maxX - b.minX), ay: -b.minY / (b.maxY - b.minY), k: 1 };
}
const TREES = Array.from({ length: 8 }, (_, i) => { const c = treeSprite(80 + i * 7); return { tex: Texture.from(c), ax: 43 / 98, ay: 85 / 102, k: 1 }; });
const PALMS = [[44, 1], [52, -1], [60, 1], [48, -1]].map(([h, l]) => canvasTex(140, 120, 70, 106, () => drawPalm({ gx: -0.5, gy: -0.5, h, l })));
const HILLS = [0, 1].map((v) => gfxTex((g) => {
  const w = 30 + v * 10, h = 16 + v * 8;
  g.ellipse(6, 2, w + 4, 8).fill({ color: 0x1c2d22, alpha: 0.18 });
  g.poly([-w, 0, -w * 0.4, -h * 0.9, 0, -h, w * 0.5, -h * 0.6, w, 0]).fill(0xa49c6c);
  g.poly([0, -h, w * 0.5, -h * 0.6, w, 0, 0, 0]).fill(0x857e55);
  g.ellipse(-w * 0.3, -h * 0.55, 7, 3).fill({ color: 0x6f8a4c, alpha: 0.85 }); g.ellipse(w * 0.2, -h * 0.3, 5, 2.4).fill({ color: 0x6f8a4c, alpha: 0.7 });
}));
const MANGLE = gfxTex((g) => {
  g.ellipse(0, 2, 16, 5).fill({ color: 0x1c2d22, alpha: 0.2 });
  for (let k = -3; k <= 3; k++) g.moveTo(k * 4, 2).quadraticCurveTo(k * 3, -6, 0, -10).stroke({ width: 1.3, color: 0x5d4a35 });
  for (let i = 0; i < 11; i++) g.ellipse((i - 5) * 3.2, -14 - (i % 3) * 3, 7, 5).fill([0x3e6a44, 0x4c7a4c, 0x587f4f][i % 3]);
});
const TUFT = gfxTex((g) => { for (const [x, h, c] of [[-3, 6, 0xa9bd79], [0, 8, 0x8ea65f], [3, 5, 0xb6c486]]) g.moveTo(x, 0).lineTo(x + 1, -h).stroke({ width: 1.2, color: c, cap: 'round' }); });
const btexCache = new Map();
function btex(t, L, stage) {
  const key = t + L + stage; if (btexCache.has(key)) return btexCache.get(key);
  const s = DEF[t].s, w = s * TW + 150, h = s * TH + 175;
  const r = canvasTex(w, h, w / 2, 150, () => drawBuilding(t, s, L, stage)); btexCache.set(key, r); return r;
}
const sprite = (t, x, y, scale = 1, parent = objects) => {
  const s = new Sprite(t.tex); s.anchor.set(t.ax, t.ay); s.scale.set(t.k * scale); s.position.set(x, y); s.zIndex = y; parent.addChild(s); return s;
};

// Vegetación, guardada por casilla para poder despejar al construir.
const statics = [], staticAt = new Map();
const addStatic = (s, i) => { statics.push(s); if (!staticAt.has(i)) staticAt.set(i, []); staticAt.get(i).push(s); };
for (let i = 0; i < N * N; i++) {
  const k = map.t[i], gx = i % N, gy = (i / N) | 0;
  const p = iso(gx + 0.25 + rnd() * 0.5, gy + 0.25 + rnd() * 0.5);
  if (k === T.FOREST && rnd() < 0.85) addStatic(sprite(TREES[(rnd() * 8) | 0], p.x, p.y, 0.55 + rnd() * 0.45), i);
  else if (k === T.PLAIN && rnd() < 0.035) addStatic(sprite(TREES[(rnd() * 8) | 0], p.x, p.y, 0.5 + rnd() * 0.3), i);
  else if (k === T.PLAIN && rnd() < 0.12) addStatic(sprite(TUFT, p.x, p.y, 0.8 + rnd() * 0.6), i);
  else if (k === T.BEACH && rnd() < 0.3) addStatic(sprite(PALMS[(rnd() * 4) | 0], p.x, p.y, 0.7 + rnd() * 0.3), i);
  else if (k === T.MANGROVE && rnd() < 0.7) addStatic(sprite(MANGLE, p.x, p.y, 0.8 + rnd() * 0.4), i);
  else if (k === T.SIERRA && rnd() < 0.55) addStatic(sprite(HILLS[(rnd() * 2) | 0], p.x, p.y, 0.8 + rnd() * 0.5), i);
}
function clearTiles(x0, y0, s) { for (let y = y0 - 1; y <= y0 + s; y++) for (let x = x0 - 1; x <= x0 + s; x++) { const l = staticAt.get(y * N + x); if (l) { l.forEach((sp) => { sp.visible = false; sp.cleared = true; }); staticAt.delete(y * N + x); } } }

// ---------- Edificios (datos de Yucayeque) ----------
const DEF = {
  caney: { n: 'Caney del cacique', s: 3, max: 3, c: [[0, 0], [800, 500], [2200, 1400]], bt: [0, 60, 120], pop: [8, 12, 16], d: 'Casa del cacique y almacén del pueblo: aquí se entregan las cargas.' },
  bohio: { n: 'Bohío', s: 2, max: 3, c: [[100, 0], [250, 60], [500, 160]], bt: [20, 25, 35], pop: [5, 7, 9], d: 'Vivienda de cana y yagua. Da lugar a más familias.' },
  conuco: { n: 'Conuco', s: 2, max: 3, c: [[60, 0], [200, 40], [450, 120]], bt: [15, 20, 30], rate: [0.55, 0.8, 1.05], d: 'Montones de yuca, batata y maíz. Las naborías lo cultivan.' },
  batey: { n: 'Batey', s: 3, max: 3, c: [[200, 60], [550, 220], [1100, 550]], bt: [35, 45, 60], d: 'Plaza de areítos y juego de pelota. Aquí se prepararán los guerreros.' },
  atalaya: { n: 'Atalaya', s: 2, max: 3, c: [[150, 100], [420, 260], [850, 520]], bt: [30, 40, 50], view: [11, 13, 15], d: 'Plataforma de vigía: ve más lejos sobre la niebla.' },
  cemi: { n: 'Cemí de Yúcahu', s: 1, max: 3, c: [[300, 300], [650, 650], [1300, 1300]], bt: [40, 50, 60], boost: [0.15, 0.25, 0.4], d: 'Trigonolito de Yúcahu: los conucos rinden más.' },
};
const LIM = { bohio: [4, 7, 10], conuco: [4, 6, 9], batey: [1, 1, 1], atalaya: [2, 3, 5], cemi: [0, 1, 2] };
const BUILD_MENU = ['bohio', 'conuco', 'batey', 'atalaya', 'cemi'];
const res = { sus: 250, oro: 120 };
const buildings = [];
const FLAT = new Set(['conuco', 'batey']); // a ras de suelo: la gente camina por encima
const V = map.village;
let caney = null;

function addBuilding(t, gx, gy, done = false, lvl = 1) {
  const d = DEF[t], b = { id: buildings.length, t, gx, gy, s: d.s, lvl, done, prog: done ? 1 : 0, up: null, queue: [], view: null };
  if (t !== 'conuco') for (let y = gy; y < gy + d.s; y++) for (let x = gx; x < gx + d.s; x++) cost[y * N + x] = Infinity;
  clearTiles(gx, gy, d.s);
  buildings.push(b); refreshBuildingView(b);
  for (const u of units) if (u.x >= gx && u.x < gx + d.s && u.y >= gy && u.y < gy + d.s && t !== 'conuco') { const o = nearestOpen(cost, N, u.x, u.y, 4); if (o) { u.x = o[0] + 0.5; u.y = o[1] + 0.5; } }
  return b;
}
function refreshBuildingView(b) {
  const stage = !b.done ? 'scaffold' : b.up ? 'upgrade' : 'done';
  const tx = btex(b.t, b.lvl, stage), p = iso(b.gx, b.gy);
  if (!b.view) { b.view = new Container(); b.spr = new Sprite(tx.tex); b.view.addChild(b.spr); b.bar = new Graphics(); b.view.addChild(b.bar); (FLAT.has(b.t) ? decals : objects).addChild(b.view); }
  b.spr.texture = tx.tex; b.spr.anchor.set(tx.ax, tx.ay); b.spr.scale.set(tx.k);
  b.view.position.set(p.x, p.y); b.view.zIndex = iso(b.gx + b.s, b.gy + b.s).y - 6;
}
function drawBuildingBar(b) {
  const g = b.bar; g.clear();
  const f = !b.done ? b.prog : b.up ? b.up.p : b.queue.length ? b.queue[0].p : -1;
  if (f < 0) return;
  const c = iso(b.s / 2, b.s / 2), y = c.y - 30 - b.s * 14;
  g.rect(c.x - 20, y, 40, 5).fill({ color: 0x000000, alpha: 0.6 }).rect(c.x - 19.5, y + 0.5, 39 * Math.max(0, Math.min(1, f)), 4).fill(!b.done ? 0xffd65a : b.up ? 0xf2cf63 : 0xa6d38a);
}

// ---------- Recursos del mapa ----------
const nodes = [];
const fishTex = gfxTex((g) => { for (const [x, y, r] of [[-7, 2, 0.3], [5, -2, -0.2], [1, 5, 0.1]]) { g.ellipse(x, y, 4.2, 1.6).fill({ color: 0x23504a, alpha: 0.75 }); g.poly([x - 4, y, x - 7, y - 1.6, x - 7, y + 1.6]).fill({ color: 0x23504a, alpha: 0.75 }); } g.ellipse(0, 0, 14, 6).stroke({ width: 1, color: 0xdff2e6, alpha: 0.6 }); });
const goldTex = gfxTex((g) => { g.ellipse(0, 0, 24, 9).fill(0x9b9779); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt((i + 1) / 26); g.ellipse(Math.cos(a) * 21 * r, Math.sin(a) * 7 * r, 2.4, 1.3).fill(i % 4 ? 0x756e57 : 0xba9145); if (i % 4 === 0) g.ellipse(Math.cos(a) * 21 * r - 0.4, Math.sin(a) * 7 * r - 0.6, 1.2, 0.7).fill(0xf5d376); } });
function addNode(kind, gx, gy, amount) {
  const p = iso(gx + 0.5, gy + 0.5), spr = sprite(kind === 'fish' ? fishTex : goldTex, p.x, p.y, 1, decals);
  const n = { kind, x: gx + 0.5, y: gy + 0.5, gx, gy, amount, max: amount, spr };
  if (kind === 'gold') clearTiles(gx, gy, 1);
  nodes.push(n); return n;
}
{
  const landNear = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => open(x + dx, y + dy));
  const fishCand = [], goldCand = [];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const k = map.t[y * N + x];
    if ((k === T.SHALLOW || k === T.RIVER) && landNear(x, y)) fishCand.push([x, y, k]);
    if ((k === T.PLAIN || k === T.BEACH) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(x + dx, y + dy) === T.RIVER)) goldCand.push([x, y]);
  }
  const spaced = (list, n, gap) => { const out = []; for (let tries = 0; out.length < n && tries < 4000; tries++) { const c = list[(rnd() * list.length) | 0]; if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) > gap)) out.push(c); } return out; };
  // Garantiza recursos cerca del yucayeque y repartidos por el resto del mapa.
  const near = (list, r) => list.filter(([x, y]) => Math.hypot(x - V.x, y - V.y) < r);
  for (const [x, y] of spaced(near(fishCand, 22), 3, 5)) addNode('fish', x, y, 400);
  for (const [x, y] of spaced(near(goldCand, 20), 2, 4)) addNode('gold', x, y, 300);
  for (const [x, y] of spaced(fishCand, 26, 9)) if (!nodes.some((n) => Math.hypot(n.gx - x, n.gy - y) < 5)) addNode('fish', x, y, 400);
  for (const [x, y] of spaced(goldCand, 10, 10)) if (!nodes.some((n) => Math.hypot(n.gx - x, n.gy - y) < 5)) addNode('gold', x, y, 300);
}

// ---------- Personas ----------
async function loadImg(url) { const img = new Image(); img.src = url; await img.decode(); return img; }
const [imgU, imgC, imgFarm, imgFish, imgGold, imgCraft] = await Promise.all([walkUnarmedUrl, walkCoaUrl, farmUrl, fishUrl, goldUrl, craftUrl].map(loadImg));
const frames = (img) => { const base = Texture.from(img), fw = img.width / 8; return Array.from({ length: 8 }, (_, i) => new Texture({ source: base.source, frame: new Rectangle(i * fw, 0, fw, img.height) })); };
const WALK = { naboria: frames(imgC), guerrero: frames(imgU) };
const POSE = { farm: [Texture.from(imgFarm), 44], fish: [Texture.from(imgFish), 45], gold: [Texture.from(imgGold), 31], craft: [Texture.from(imgCraft), 37] };
const WALK_H = 46;

const units = [];
function addUnit(kind, gx, gy) {
  const c = new Container(), shadow = new Graphics().ellipse(0, 0, 9, 3.5).fill({ color: 0x000000, alpha: 0.28 });
  const ring = new Graphics().ellipse(0, 0, 13, 5.5).stroke({ width: 2, color: 0xffd65a }); ring.visible = false;
  const fig = new Container(), body = new Sprite(WALK[kind][0]); body.anchor.set(0.5, 1); fig.addChild(body);
  if (kind === 'guerrero') { const m = new Graphics().rect(-1.2, -17, 2.4, 17).fill(0x5a3a22).poly([-3, -24, 3, -24, 2.2, -15, -2.2, -15]).fill(0x3b2616); m.position.set(7, -21); m.rotation = 0.35; fig.addChild(m); }
  const basket = new Graphics().ellipse(0, 2, 5.5, 2.4).fill(0x5b3d22).ellipse(0, 0, 5, 2).fill(0x8a6236); const load = new Graphics().ellipse(0, -1.2, 3.4, 1.2).fill(0xffffff);
  const carry = new Container(); carry.addChild(basket, load); carry.position.set(0, -50); carry.visible = false;
  c.addChild(shadow, ring, fig, carry); objects.addChild(c);
  const u = { id: units.length, kind, x: gx + 0.5, y: gy + 0.5, path: [], pending: null, face: 1, phase: 0, sel: false, view: c, ring, fig, body, carryV: carry, loadV: load, speed: kind === 'guerrero' ? 1.6 : 1.7, task: null, carry: 0, carryKind: null, pose: null };
  setWalkFrame(u, 0); units.push(u); return u;
}
function setWalkFrame(u, f) { u.body.texture = WALK[u.kind][f]; u.body.scale.set(WALK_H / u.body.texture.height); u.body.skew.x = 0; u.pose = null; }
function setPose(u, k, t) { const [tex, h] = POSE[k]; if (u.pose !== k) { u.body.texture = tex; u.body.scale.set(h / tex.height); u.pose = k; } u.body.skew.x = RM() ? 0 : Math.sin(t * 3 + u.id) * 0.06; }

// ---------- Inicio: yucayeque ----------
caney = addBuilding('caney', V.x - 1, V.y - 1, true);
addBuilding('bohio', V.x - 5, V.y - 1, true); addBuilding('bohio', V.x - 1, V.y - 5, true);
const firstConuco = addBuilding('conuco', V.x + 3, V.y - 4, true);
{
  const spots = [];
  for (let r = 2; spots.length < 10 && r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = V.x + dx, y = V.y + 3 + dy; if (open(x, y) && tileAt(x, y) === T.PLAIN && spots.length < 10) spots.push([x, y]);
  }
  spots.forEach(([x, y], i) => addUnit(i < 6 ? 'naboria' : 'guerrero', x, y));
}
const popCap = () => buildings.filter((b) => b.done && DEF[b.t].pop).reduce((a, b) => a + DEF[b.t].pop[b.lvl - 1], 0);
const popUsed = () => units.length + (caney.queue.length);
const cemiBoost = () => Math.max(0, ...buildings.filter((b) => b.t === 'cemi' && b.done).map((b) => DEF.cemi.boost[b.lvl - 1]));

// ---------- Niebla, nombres y visión ----------
const explored = new Uint8Array(N * N), visible = new Uint8Array(N * N);
const fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = N;
const fctx = fogCanvas.getContext('2d'), fimg = fctx.createImageData(N, N);
const fogTex = Texture.from(fogCanvas); const fogSprite = new Sprite(fogTex); fogSprite.width = fogSprite.height = ISO_SIDE; fogB.addChild(fogSprite);
let landTiles = 0; for (let i = 0; i < N * N; i++) if (map.t[i] > T.SHALLOW) landTiles++;
const labelList = map.labels.map((l) => {
  const t = new Text({ text: l.text, style: { fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: l.text === 'Vado' ? 14 : 19, fill: 0xf4e8cd, stroke: { color: 0x10262a, width: 4 }, letterSpacing: 1 } });
  t.anchor.set(0.5); const p = iso(l.x, l.y); t.position.set(p.x, p.y); t.visible = false; labels.addChild(t);
  return { t, gx: Math.floor(l.x), gy: Math.floor(l.y) };
});
function updateVision() {
  visible.fill(0);
  const see = (cx, cy, r) => { for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) { visible[y * N + x] = 1; explored[y * N + x] = 1; } };
  for (const b of buildings) if (b.done) see(b.gx + b.s / 2, b.gy + b.s / 2, b.t === 'atalaya' ? DEF.atalaya.view[b.lvl - 1] : b.t === 'caney' ? 9 : 5);
  for (const u of units) see(u.x, u.y, 7);
  let seen = 0;
  for (let i = 0; i < N * N; i++) { const o = i * 4; fimg.data[o] = 9; fimg.data[o + 1] = 22; fimg.data[o + 2] = 26; fimg.data[o + 3] = visible[i] ? 0 : explored[i] ? 115 : 248; if (explored[i] && map.t[i] > T.SHALLOW) seen++; }
  fctx.putImageData(fimg, 0, 0); fogTex.source.update();
  for (const l of labelList) l.t.visible = !!explored[l.gy * N + l.gx];
  for (const n of nodes) n.spr.visible = !!explored[n.gy * N + n.gx] && n.amount > 0;
  $('explored').textContent = 'Explorado ' + Math.round(100 * seen / landTiles) + '%';
}

// ---------- Cámara ----------
const portrait = () => app.screen.height > app.screen.width;
const cam = { ...iso(V.x + 0.5, V.y + 1.5), z: portrait() ? 0.8 : 1 };
const clampCam = () => { cam.z = Math.max(0.3, Math.min(2.2, cam.z)); cam.x = Math.max(-N * 32, Math.min(N * 32, cam.x)); cam.y = Math.max(0, Math.min(N * 32, cam.y)); };
const toWorld = (sx, sy) => ({ x: (sx - app.screen.width / 2) / cam.z + cam.x, y: (sy - app.screen.height / 2) / cam.z + cam.y });
const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + app.screen.width / 2, y: (y - cam.y) * cam.z + app.screen.height / 2 });
function zoomAt(z, sx, sy) { const w = toWorld(sx, sy); cam.z = z; clampCam(); cam.x = w.x - (sx - app.screen.width / 2) / cam.z; cam.y = w.y - (sy - app.screen.height / 2) / cam.z; clampCam(); }
const lookAt = (gx, gy) => { const p = iso(gx, gy); cam.x = p.x; cam.y = p.y; clampCam(); };

// ---------- Tareas: caminar, recolectar, construir ----------
const toast = (m) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); };
const floats = [];
function floatText(x, y, txt, col) { const t = new Text({ text: txt, style: { fontFamily: 'system-ui, sans-serif', fontWeight: '800', fontSize: 16, fill: col, stroke: { color: 0x10262a, width: 3 } } }); t.anchor.set(0.5); const p = iso(x, y); t.position.set(p.x, p.y - 52); fx.addChild(t); floats.push({ t, a: 0 }); }
function goTo(u, x, y) { const o = nearestOpen(cost, N, x, y, 6); if (!o) return false; u.pending = { tx: o[0], ty: o[1], x: o[0] + 0.5, y: o[1] + 0.5 }; return true; }
function ringTiles(b) { const out = []; for (let y = b.gy - 1; y <= b.gy + b.s; y++) for (let x = b.gx - 1; x <= b.gx + b.s; x++) { if (x >= b.gx && x < b.gx + b.s && y >= b.gy && y < b.gy + b.s) continue; if (open(x, y)) out.push([x, y]); } return out; }
const nearestOf = (u, list) => list.reduce((best, p) => (!best || Math.hypot(p[0] + 0.5 - u.x, p[1] + 0.5 - u.y) < Math.hypot(best[0] + 0.5 - u.x, best[1] + 0.5 - u.y) ? p : best), null);
function standFor(u, target) {
  if (target.kind === 'gold') return [target.gx, target.gy];
  if (target.kind === 'fish') { const c = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (open(target.gx + dx, target.gy + dy)) c.push([target.gx + dx, target.gy + dy]); return nearestOf(u, c); }
  if (target.t === 'conuco') return [target.gx + (u.id % 2), target.gy + ((u.id >> 1) % 2)];
  return nearestOf(u, ringTiles(target));
}
function assign(u, task) {
  u.task = task; u.path = []; u.pending = null;
  const st = standFor(u, task.target);
  if (!st) { u.task = null; return false; }
  task.stand = st; task.phase = 'go'; u.pending = { tx: st[0], ty: st[1], x: st[0] + 0.5, y: st[1] + 0.5 };
  return true;
}
const GATHER = { fish: { rate: 0.9, res: 'sus', pose: 'fish' }, gold: { rate: 0.55, res: 'oro', pose: 'gold' }, farm: { rate: 0, res: 'sus', pose: 'farm' } };
const CAP = 10;
function taskStep(u, dt, time) {
  const k = u.task, tg = k.target;
  if (k.phase === 'go') {
    if (u.path.length || u.pending) return;
    if (Math.hypot(u.x - (k.stand[0] + 0.5), u.y - (k.stand[1] + 0.5)) > 1.2) { if (!assign(u, k)) u.task = null; return; }
    k.phase = 'work';
  }
  if (k.phase === 'work') {
    if (k.type === 'build') {
      if (tg.done) { u.task = null; setWalkFrame(u, 0); return; }
      const builders = units.filter((w) => w.task && w.task.target === tg && w.task.phase === 'work').length;
      tg.prog += dt / DEF[tg.t].bt[0] * Math.pow(builders, 0.8) / builders; setPose(u, 'craft', time);
      u.face = (tg.gx + tg.s / 2 - u.x) - (tg.gy + tg.s / 2 - u.y) > 0 ? 1 : -1;
      if (tg.prog >= 1) finishBuilding(tg);
      return;
    }
    const G = GATHER[k.type];
    if (k.type !== 'farm' && tg.amount <= 0) { k.phase = 'return'; }
    else {
      const rate = k.type === 'farm' ? DEF.conuco.rate[tg.lvl - 1] * (1 + cemiBoost()) : G.rate;
      const got = Math.min(rate * dt, CAP - u.carry, k.type === 'farm' ? Infinity : tg.amount);
      u.carry += got; u.carryKind = G.res; if (k.type !== 'farm') tg.amount -= got;
      setPose(u, G.pose, time); u.face = (tg.x ?? tg.gx + 1) - u.x - ((tg.y ?? tg.gy + 1) - u.y) > 0 ? 1 : -1;
      if (u.carry >= CAP - 0.001 || (k.type !== 'farm' && tg.amount <= 0)) k.phase = 'return';
      else return;
    }
    const drop = nearestOf(u, ringTiles(caney)); setWalkFrame(u, 0);
    if (!drop) { u.task = null; return; }
    k.drop = drop; u.pending = { tx: drop[0], ty: drop[1], x: drop[0] + 0.5, y: drop[1] + 0.5 }; return;
  }
  if (k.phase === 'return') {
    if (u.path.length || u.pending) return;
    if (u.carry > 0) { res[u.carryKind] += Math.round(u.carry); floatText(u.x, u.y, '+' + Math.round(u.carry), u.carryKind === 'oro' ? 0xffd65a : 0xf0c27c); u.carry = 0; }
    if (k.type !== 'farm' && tg.amount <= 0) {
      const next = nodes.filter((n) => n.kind === tg.kind && n.amount > 0 && explored[n.gy * N + n.gx] && Math.hypot(n.x - tg.x, n.y - tg.y) < 14).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
      if (next) { k.target = next; assign(u, k); } else { u.task = null; toast('Se agotó ' + (tg.kind === 'fish' ? 'el banco de peces' : 'el placer de oro') + '; una naboría quedó ociosa'); }
      return;
    }
    assign(u, k);
  }
}
function finishBuilding(b) {
  b.done = true; b.prog = 1; refreshBuildingView(b);
  toast(DEF[b.t].n + ' terminado');
  if (b.t === 'conuco') for (const w of units) if (w.task && w.task.target === b) assign(w, { type: 'farm', target: b });
  for (const w of units) if (w.task && w.task.target === b && w.task.type === 'build') { w.task = null; setWalkFrame(w, 0); }
}

// ---------- Selección y órdenes ----------
let formation = 'linea', areaMode = false, selBuilding = null, placing = null;
const groups = {};
const selected = () => units.filter((u) => u.sel);
function setSelection(list, add = false) {
  if (!add) units.forEach((u) => { u.sel = false; });
  list.forEach((u) => { u.sel = true; });
  units.forEach((u) => { u.ring.visible = u.sel; });
  if (list.length || !add) selBuilding = null;
  hudDirty = true;
}
function selectBuilding(b) { setSelection([]); selBuilding = b; hudDirty = true; }
function unitAt(wx, wy) {
  let best = null, bd = 1e9;
  for (const u of units) { const p = iso(u.x, u.y); if (Math.abs(wx - p.x) < 14 && wy < p.y + 8 && wy > p.y - WALK_H - 4) { const d = Math.hypot(wx - p.x, wy - (p.y - 20)); if (d < bd) { bd = d; best = u; } } }
  return best;
}
const buildingAt = (gx, gy) => buildings.find((b) => gx >= b.gx - 0.2 && gx < b.gx + b.s + 0.2 && gy >= b.gy - 0.2 && gy < b.gy + b.s + 0.2);
const nodeAt = (gx, gy) => nodes.filter((n) => n.amount > 0 && explored[n.gy * N + n.gx]).find((n) => Math.hypot(n.x - gx, n.y - gy) < 1.3);
const markers = [];
function marker(x, y, col = 0xffd65a) { const p = iso(x, y), g = new Graphics().ellipse(0, 0, 18, 8).stroke({ width: 2.5, color: col }); g.position.set(p.x, p.y); fx.addChild(g); markers.push({ g, t: 0 }); }

function command(gx, gy) {
  const sel = selected(); if (!sel.length) return;
  const nb = sel.filter((u) => u.kind === 'naboria'), node = nodeAt(gx, gy), b = buildingAt(gx, gy);
  let workers = [];
  if (nb.length && node) { nb.forEach((u) => assign(u, { type: node.kind, target: node })); workers = nb; toast(nb.length + (nb.length > 1 ? ' naborías van a ' : ' naboría va a ') + (node.kind === 'fish' ? 'pescar' : 'lavar oro')); marker(node.x, node.y, 0xa6d38a); }
  else if (nb.length && b && !b.done) { nb.forEach((u) => assign(u, { type: 'build', target: b })); workers = nb; toast('A construir: ' + DEF[b.t].n); marker(b.gx + b.s / 2, b.gy + b.s / 2, 0xa6d38a); }
  else if (nb.length && b && b.t === 'conuco') { nb.forEach((u) => assign(u, { type: 'farm', target: b })); workers = nb; toast('A cultivar el conuco'); marker(b.gx + 1, b.gy + 1, 0xa6d38a); }
  const rest = sel.filter((u) => !workers.includes(u));
  if (rest.length) moveFormation(rest, gx, gy);
}
function moveFormation(sel, gx, gy) {
  const goal = nearestOpen(cost, N, gx, gy, 5);
  if (!goal) { toast('No se puede llegar allí'); return; }
  const tx = goal[0] + 0.5, ty = goal[1] + 0.5;
  const cxm = sel.reduce((a, u) => a + u.x, 0) / sel.length, cym = sel.reduce((a, u) => a + u.y, 0) / sel.length;
  let dx = tx - cxm, dy = ty - cym; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const px = -dy, py = dx, n = sel.length, slots = [];
  for (let k = 0; k < n; k++) {
    let ox, oy;
    if (formation === 'linea') { const row = Math.floor(k / 8), w = Math.min(n - row * 8, 8), col = (k % 8) - (w - 1) / 2; ox = px * col * 0.95 - dx * row; oy = py * col * 0.95 - dy * row; }
    else if (formation === 'cuna') { const r = Math.ceil(k / 2), side = k % 2 ? 1 : -1; ox = -dx * r * 0.85 + px * side * r * 0.85; oy = -dy * r * 0.85 + py * side * r * 0.85; }
    else { const cols = Math.ceil(Math.sqrt(n)), row = Math.floor(k / cols), col = (k % cols) - (cols - 1) / 2; ox = px * col * 1.7 - dx * row * 1.7; oy = py * col * 1.7 - dy * row * 1.7; }
    slots.push({ x: tx + ox, y: ty + oy });
  }
  // Cada puesto (del frente hacia atrás) lo toma la persona libre más cercana: guerreros primero.
  const pool = [...sel].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'guerrero' ? -1 : 1));
  const free = new Set(pool), gu = pool.filter((u) => u.kind === 'guerrero').length;
  slots.forEach((s, k) => {
    const cands = [...free].filter((u) => (k < gu ? u.kind === 'guerrero' : true));
    const u = cands.reduce((a, c) => (!a || Math.hypot(c.x - s.x, c.y - s.y) < Math.hypot(a.x - s.x, a.y - s.y) ? c : a), null);
    free.delete(u); u.task = null; u.carry = u.carry; setWalkFrame(u, 0);
    const o = nearestOpen(cost, N, s.x, s.y, 4) || goal;
    u.pending = { tx: o[0], ty: o[1], x: o[0] + 0.5 + Math.max(-0.4, Math.min(0.4, s.x - o[0] - 0.5)), y: o[1] + 0.5 + Math.max(-0.4, Math.min(0.4, s.y - o[1] - 0.5)) };
  });
  marker(tx, ty);
}
function planPaths(budget = 4) {
  for (const u of units) {
    if (!u.pending || budget <= 0) continue; budget--;
    const pt = u.pending; u.pending = null;
    const path = findPath(cost, N, Math.floor(u.x), Math.floor(u.y), pt.tx, pt.ty);
    if (!path) { u.path = []; if (u.task) u.task = null; if (u.sel) toast('No hay camino a pie hasta allí. El río se cruza por los vados; a las islas se llega en canoa'); continue; }
    u.path = path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
    if (u.path.length) u.path[u.path.length - 1] = { x: pt.x, y: pt.y }; else u.path = [{ x: pt.x, y: pt.y }];
  }
}

// ---------- Construir, mejorar y entrenar ----------
const canAfford = (c) => res.sus >= c[0] && res.oro >= c[1];
const pay = (c) => { res.sus -= c[0]; res.oro -= c[1]; };
const costTxt = (c) => (c[0] ? c[0] + ' sustento' : '') + (c[0] && c[1] ? ' · ' : '') + (c[1] ? c[1] + ' oro' : '') || 'Gratis';
function whyNotBuild(t) {
  const lim = LIM[t][caney.lvl - 1], n = buildings.filter((b) => b.t === t).length;
  if (n >= lim) return lim === 0 ? 'Requiere Caney nivel 2' : 'Límite: mejora el Caney';
  if (!canAfford(DEF[t].c[0])) return res.sus < DEF[t].c[0][0] ? 'Falta sustento' : 'Falta oro';
  return '';
}
function canPlace(t, gx, gy) {
  const s = DEF[t].s;
  for (let y = gy; y < gy + s; y++) for (let x = gx; x < gx + s; x++) {
    if (x < 0 || y < 0 || x >= N || y >= N || !explored[y * N + x]) return false;
    const k = map.t[y * N + x]; if (!(k === T.PLAIN || k === T.BEACH || k === T.FOREST) || !(cost[y * N + x] < Infinity)) return false;
    if (buildings.some((b) => x >= b.gx && x < b.gx + b.s && y >= b.gy && y < b.gy + b.s) || nodes.some((n) => n.amount > 0 && n.gx === x && n.gy === y)) return false;
  }
  return true;
}
const ghost = new Container(); const ghostFoot = new Graphics(); const ghostSpr = new Sprite(); ghost.addChild(ghostFoot, ghostSpr); ghost.visible = false; ghostSpr.alpha = 0.75; fx.addChild(ghost);
function startPlacing(t) {
  const w = whyNotBuild(t); if (w) { toast(w); return; }
  const g = toGrid(cam.x, cam.y); placing = { t, gx: Math.round(g.x - DEF[t].s / 2), gy: Math.round(g.y - DEF[t].s / 2) };
  const tx = btex(t, 1, 'done'); ghostSpr.texture = tx.tex; ghostSpr.anchor.set(tx.ax, tx.ay); ghostSpr.scale.set(tx.k);
  $('menu').classList.remove('on'); ghost.visible = true; updateGhost(); hudDirty = true;
  toast(matchMedia('(pointer:coarse)').matches ? 'Toca el terreno para mover la obra y pulsa «Colocar»' : 'Clic para colocar · clic derecho o Esc para cancelar');
}
function updateGhost() {
  if (!placing) return; const { t, gx, gy } = placing, s = DEF[t].s, ok = canPlace(t, gx, gy), p = iso(gx, gy);
  ghost.position.set(p.x, p.y); placing.ok = ok;
  const a = iso(0, 0), b = iso(s, 0), c = iso(s, s), d = iso(0, s);
  ghostFoot.clear().poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]).fill({ color: ok ? 0x78ff78 : 0xff5040, alpha: 0.32 }).stroke({ width: 2, color: ok ? 0xb8ffb0 : 0xff8a7a });
}
function confirmPlacing() {
  if (!placing) return; const { t, gx, gy } = placing;
  if (!canPlace(t, gx, gy)) { toast('Ahí no se puede construir: busca sabana despejada y ya explorada'); return; }
  const w = whyNotBuild(t); if (w) { toast(w); return; }
  pay(DEF[t].c[0]); const b = addBuilding(t, gx, gy, false);
  let builders = selected().filter((u) => u.kind === 'naboria');
  if (!builders.length) builders = units.filter((u) => u.kind === 'naboria').sort((a, c) => (!!a.task - !!c.task) || Math.hypot(a.x - gx, a.y - gy) - Math.hypot(c.x - gx, c.y - gy)).slice(0, 2);
  builders.forEach((u) => assign(u, { type: 'build', target: b }));
  toast(DEF[t].n + ': ' + builders.length + (builders.length > 1 ? ' naborías van a construirlo' : ' naboría va a construirlo'));
  cancelPlacing();
}
function cancelPlacing() { placing = null; ghost.visible = false; hudDirty = true; }
function upgrade(b) {
  const d = DEF[b.t]; if (!b.done || b.up) return;
  if (b.lvl >= d.max) { toast('Nivel máximo'); return; }
  if (b.t !== 'caney' && b.lvl >= caney.lvl) { toast('Primero mejora el Caney del cacique'); return; }
  const c = d.c[b.lvl]; if (!canAfford(c)) { toast(res.sus < c[0] ? 'Falta sustento' : 'Falta oro'); return; }
  pay(c); b.up = { p: 0, dur: d.bt[b.lvl] }; refreshBuildingView(b); hudDirty = true; toast('Mejorando ' + d.n + ' a nivel ' + (b.lvl + 1));
}
function trainNaboria() {
  if (popUsed() >= popCap()) { toast('No hay lugar: construye o mejora bohíos'); return; }
  if (res.sus < 50) { toast('Falta sustento'); return; }
  res.sus -= 50; caney.queue.push({ p: 0, dur: 12 }); hudDirty = true;
}
function buildingTick(dt) {
  for (const b of buildings) {
    if (b.up) { b.up.p += dt / b.up.dur; if (b.up.p >= 1) { b.up = null; b.lvl++; refreshBuildingView(b); toast(b.t === 'caney' ? 'El Caney sube a nivel ' + b.lvl + ': más edificios y mejoras' : DEF[b.t].n + ' · nivel ' + b.lvl); hudDirty = true; } }
    if (b.queue.length) { const q = b.queue[0]; q.p += dt / q.dur; if (q.p >= 1) { b.queue.shift(); const o = nearestOf({ x: b.gx + 1.5, y: b.gy + 4 }, ringTiles(b)); if (o) { const u = addUnit('naboria', o[0], o[1]); floatText(u.x, u.y, 'Nueva naboría', 0xa6ffa0); } hudDirty = true; } }
    if (b.view) drawBuildingBar(b);
  }
}

// ---------- Minimapa ----------
const mm = $('minimap').querySelector('canvas'), mctx = mm.getContext('2d');
const MW = mm.width, MH = mm.height, mmScale = MW / (2 * N);
const mmPos = (gx, gy) => ({ x: (gx - gy + N) * mmScale, y: (gx + gy) * mmScale / 2 });
const MMC = { 0: '#2d6f73', [T.SHALLOW]: '#4f9792', [T.BEACH]: '#d6c697', [T.PLAIN]: '#84955a', [T.FOREST]: '#5d7a44', [T.SIERRA]: '#9a9466', [T.RIVER]: '#57a7b0', [T.MANGROVE]: '#6b8a5e', [T.FORD]: '#c4d4b8' };
const mmBase = document.createElement('canvas'); mmBase.width = MW; mmBase.height = MH;
{ const b = mmBase.getContext('2d'); b.fillStyle = MMC[0]; b.fillRect(0, 0, MW, MH);
  for (let i = 0; i < N * N; i++) { const p = mmPos(i % N + 0.5, ((i / N) | 0) + 0.5); b.fillStyle = MMC[map.t[i]]; b.fillRect(p.x - mmScale, p.y - mmScale / 2, mmScale * 2, mmScale); } }
function drawMinimap() {
  mctx.drawImage(mmBase, 0, 0); mctx.fillStyle = 'rgba(9,22,26,.86)';
  for (let i = 0; i < N * N; i++) if (!explored[i]) { const p = mmPos(i % N + 0.5, ((i / N) | 0) + 0.5); mctx.fillRect(p.x - mmScale, p.y - mmScale / 2, mmScale * 2, mmScale); }
  for (const b of buildings) { const p = mmPos(b.gx + b.s / 2, b.gy + b.s / 2); mctx.fillStyle = '#f2d08a'; mctx.fillRect(p.x - 3 - b.s, p.y - 2 - b.s / 2, 6 + b.s * 2, 4 + b.s); }
  for (const n of nodes) if (n.amount > 0 && explored[n.gy * N + n.gx]) { const p = mmPos(n.x, n.y); mctx.fillStyle = n.kind === 'fish' ? '#bfe8e0' : '#ffd65a'; mctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
  for (const u of units) { const p = mmPos(u.x, u.y); mctx.fillStyle = u.sel ? '#ffd65a' : '#fff6e4'; mctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  const W = app.screen.width, H = app.screen.height, corners = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => { const w = toWorld(x, y), g = toGrid(w.x, w.y); return mmPos(g.x, g.y); });
  mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 2; mctx.beginPath(); corners.forEach((p, i) => (i ? mctx.lineTo(p.x, p.y) : mctx.moveTo(p.x, p.y))); mctx.closePath(); mctx.stroke();
}
function minimapJump(e) { const r = mm.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * MW, my = (e.clientY - r.top) / r.height * MH, a = mx / mmScale - N, b = 2 * my / mmScale; lookAt((a + b) / 2, (b - a) / 2); }
$('minimap').addEventListener('pointerdown', (e) => { e.stopPropagation(); minimapJump(e); $('minimap').setPointerCapture(e.pointerId); });
$('minimap').addEventListener('pointermove', (e) => { if (e.buttons) minimapJump(e); });

// ---------- Interfaz ----------
let hudDirty = true, lastCtx = '';
const ICONS = {}; for (const t of BUILD_MENU) { const r = btex(t, 1, 'done'); ICONS[t] = r.tex.source.resource.toDataURL(); }
function renderMenu() {
  const h = BUILD_MENU.map((t) => { const w = whyNotBuild(t); return `<button class="btn ${w ? 'off' : ''}" data-build="${t}"><img src="${ICONS[t]}" alt="">${DEF[t].n}<small>${w || costTxt(DEF[t].c[0])}</small></button>`; }).join('');
  if (h !== renderMenu.last) { $('menu').innerHTML = h; renderMenu.last = h; }
}
function renderHud() {
  $('rSus').textContent = Math.floor(res.sus); $('rOro').textContent = Math.floor(res.oro); $('rPop').textContent = popUsed() + '/' + popCap();
  const touch = matchMedia('(pointer:coarse)').matches;
  let info = '', ctx = '';
  const s = selected();
  if (placing) { info = 'Colocar: ' + DEF[placing.t].n + '<small>' + costTxt(DEF[placing.t].c[0]) + '</small>'; ctx = (touch ? '<button class="btn go" data-act="place">Colocar</button>' : '') + '<button class="btn" data-act="cancel">Cancelar</button>'; }
  else if (selBuilding) {
    const b = selBuilding, d = DEF[b.t];
    const stat = !b.done ? 'En obra · ' + Math.round(b.prog * 100) + '%' : b.up ? 'Mejorando a nivel ' + (b.lvl + 1) + ' · ' + Math.round(b.up.p * 100) + '%' : 'Nivel ' + b.lvl;
    const extra = b.t === 'caney' ? ' · Población ' + popUsed() + '/' + popCap() : b.t === 'conuco' ? ' · ' + units.filter((u) => u.task && u.task.target === b && u.task.type === 'farm').length + ' cultivando' : d.pop ? ' · +' + d.pop[b.lvl - 1] + ' de población' : '';
    info = d.n + '<small>' + stat + extra + '</small>';
    if (b.done && !b.up && b.lvl < d.max) { const c = d.c[b.lvl], lock = b.t !== 'caney' && b.lvl >= caney.lvl; ctx += `<button class="btn ${lock || !canAfford(c) ? 'off' : ''}" data-act="up">Mejorar a nivel ${b.lvl + 1}<small>${lock ? 'Requiere Caney nivel ' + (b.lvl + 1) : costTxt(c)}</small></button>`; }
    if (b.t === 'caney' && b.done) ctx += `<button class="btn ${res.sus < 50 || popUsed() >= popCap() ? 'off' : ''}" data-act="train">Nueva naboría<small>50 sustento · 12 s${b.queue.length ? ' · en fila ' + b.queue.length : ''}</small></button>`;
    if (!b.done) ctx += '<span style="color:var(--mut);font-size:13px">Toca la obra con naborías seleccionadas para sumar manos</span>';
  } else if (s.length) {
    const nb = s.filter((u) => u.kind === 'naboria'), gu = s.length - nb.length, parts = [];
    if (gu) parts.push(gu + (gu > 1 ? ' guerreros' : ' guerrero')); if (nb.length) parts.push(nb.length + (nb.length > 1 ? ' naborías' : ' naboría'));
    const doing = s.length === 1 && s[0].task ? { fish: 'Pescando', gold: 'Lavando oro', farm: 'Cultivando', build: 'Construyendo' }[s[0].task.type] + (s[0].carry > 0 ? ' · lleva ' + Math.floor(s[0].carry) : '') : '';
    info = parts.join(' · ') + '<small>' + (doing || (touch ? 'Toca terreno, peces, oro, un conuco o una obra' : 'Clic derecho en terreno, peces, oro, un conuco o una obra')) + '</small>';
    ctx = ['linea', 'cuna', 'dispersa'].map((f) => `<button class="btn" data-form="${f}" aria-pressed="${formation === f}">${{ linea: 'Línea', cuna: 'Cuña', dispersa: 'Dispersa' }[f]}</button>`).join('');
  } else {
    const idle = units.filter((u) => u.kind === 'naboria' && !u.task && !u.path.length).length;
    info = 'Cacicazgo de Higüey<small>' + (idle ? idle + (idle > 1 ? ' naborías ociosas' : ' naboría ociosa') + ' · tócalas y envíalas a pescar, lavar oro o cultivar' : 'Todas las naborías trabajan') + '</small>';
  }
  if ($('sel').innerHTML !== info) $('sel').innerHTML = info;
  if (ctx !== lastCtx) { $('ctx').innerHTML = ctx; lastCtx = ctx; }
  if ($('menu').classList.contains('on')) renderMenu();
  document.documentElement.style.setProperty('--barH', $('bar').offsetHeight + 'px');
}
$('ctx').addEventListener('click', (e) => {
  const el = e.target.closest('button'); if (!el) return;
  if (el.dataset.form) { formation = el.dataset.form; hudDirty = true; return; }
  const a = el.dataset.act;
  if (a === 'place') confirmPlacing(); else if (a === 'cancel') cancelPlacing(); else if (a === 'up') upgrade(selBuilding); else if (a === 'train') trainNaboria();
  hudDirty = true;
});
$('menu').addEventListener('click', (e) => { const el = e.target.closest('[data-build]'); if (el) startPlacing(el.dataset.build); });
$('bBuild').onclick = () => { const m = $('menu'); m.classList.toggle('on'); if (m.classList.contains('on')) { renderMenu(); m.querySelector('button')?.focus(); } };
function toggleArea(on = !areaMode) { areaMode = on; $('bArea').setAttribute('aria-pressed', String(on)); if (on) toast('Arrastra para marcar un recuadro'); }
$('bArea').onclick = () => toggleArea();
$('bIdle').onclick = () => { const idle = units.filter((u) => u.kind === 'naboria' && !u.task && !u.path.length); if (!idle.length) { toast('No hay naborías ociosas'); return; } setSelection(idle); lookAt(idle[0].x, idle[0].y); };
$('bHome').onclick = () => lookAt(V.x + 0.5, V.y + 1.5);
const help = $('help');
$('bHelp').onclick = () => { help.classList.add('on'); $('helpClose').focus(); };
$('helpClose').onclick = () => { help.classList.remove('on'); $('bHelp').focus(); };

// ---------- Entrada ----------
const ptrs = new Map(); let gesture = null, pinch = null, mouse = null, spaceDown = false;
const keys = new Set(), box = $('box');
app.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const gridAt = (sx, sy) => { const w = toWorld(sx, sy); return toGrid(w.x, w.y); };
app.canvas.addEventListener('pointerdown', (e) => {
  app.canvas.setPointerCapture(e.pointerId); $('menu').classList.remove('on');
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, button: e.button, shift: e.shiftKey });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z }; gesture = 'pinch'; box.style.display = 'none'; return; }
  gesture = null;
  if (e.pointerType === 'mouse' && e.button === 2) { if (placing) cancelPlacing(); else { const g = gridAt(e.clientX, e.clientY); command(g.x, g.y); } gesture = 'done'; }
  if (e.pointerType === 'mouse' && (e.button === 1 || spaceDown)) gesture = 'pan';
});
app.canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouse = { x: e.clientX, y: e.clientY }; if (placing && !ptrs.size) { const g = gridAt(e.clientX, e.clientY), s = DEF[placing.t].s; placing.gx = Math.round(g.x - s / 2); placing.gy = Math.round(g.y - s / 2); updateGhost(); } }
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (gesture === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
  if (!gesture && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) gesture = !placing && (areaMode || (p.type === 'mouse' && p.button === 0)) ? 'box' : 'pan';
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
  } else if (!gesture) tap(p);
  gesture = null;
}
function tap(p) {
  const g = gridAt(p.x, p.y);
  if (placing) { const s = DEF[placing.t].s; placing.gx = Math.round(g.x - s / 2); placing.gy = Math.round(g.y - s / 2); updateGhost(); if (p.type === 'mouse') confirmPlacing(); return; }
  const w = toWorld(p.x, p.y), u = unitAt(w.x, w.y);
  if (u) { if (p.shift) { u.sel = !u.sel; setSelection([], true); } else setSelection([u]); return; }
  if (p.type !== 'mouse' && selected().length) { command(g.x, g.y); return; }
  const b = buildingAt(g.x, g.y);
  if (b) { selectBuilding(b); return; }
  const n = nodeAt(g.x, g.y);
  if (n) { toast((n.kind === 'fish' ? 'Banco de peces' : 'Placer de oro') + ' · quedan ' + Math.floor(n.amount) + ' de ' + (n.kind === 'fish' ? 'sustento' : 'oro') + '. Selecciona naborías y tócalo'); return; }
  if (!p.shift) { setSelection([]); selBuilding = null; hudDirty = true; }
}
app.canvas.addEventListener('pointerup', (e) => endPointer(e, false));
app.canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
app.canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse = null; });
app.canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(cam.z * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (help.classList.contains('on')) $('helpClose').click(); else if ($('menu').classList.contains('on')) $('menu').classList.remove('on'); else if (placing) cancelPlacing(); else { setSelection([]); selBuilding = null; hudDirty = true; } return; }
  if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const k = e.key.toLowerCase();
  if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
  if (/^[1-9]$/.test(e.key)) { if (e.ctrlKey || e.metaKey) { e.preventDefault(); groups[e.key] = selected().map((u) => u.id); toast('Grupo ' + e.key + ' guardado'); } else if (groups[e.key]) setSelection(groups[e.key].map((i) => units[i])); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); e.preventDefault(); return; }
  if (k === '+' || k === '=') zoomAt(cam.z * 1.2, app.screen.width / 2, app.screen.height / 2);
  else if (k === '-' || k === '_') zoomAt(cam.z / 1.2, app.screen.width / 2, app.screen.height / 2);
  else if (k === 'f') { const f = ['linea', 'cuna', 'dispersa']; formation = f[(f.indexOf(formation) + 1) % 3]; hudDirty = true; toast('Formación: ' + { linea: 'Línea', cuna: 'Cuña', dispersa: 'Dispersa' }[formation]); }
  else if (k === 'b') $('bBuild').click(); else if (k === 'i') $('bIdle').click(); else if (k === 'h') $('bHome').click(); else if (k === '?') $('bHelp').click();
});
addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key === ' ') spaceDown = false; });
addEventListener('blur', () => { keys.clear(); spaceDown = false; mouse = null; });

// ---------- Bucle ----------
let visionT = 0, mmT = 0, hudT = 0, time = 0, fpsN = 0, fpsT = 0;
app.ticker.add((tk) => {
  const dt = Math.min(0.1, tk.deltaMS / 1000); time += dt;
  fpsN++; fpsT += tk.deltaMS; if (fpsT > 1000) { $('fps').textContent = Math.round(fpsN * 1000 / fpsT) + ' fps'; fpsN = 0; fpsT = 0; }
  const W = app.screen.width, H = app.screen.height;
  const kx = (keys.has('arrowright') || keys.has('d')) - (keys.has('arrowleft') || keys.has('a'));
  const ky = (keys.has('arrowdown') || keys.has('s')) - (keys.has('arrowup') || keys.has('w'));
  let ex = 0, ey = 0;
  if (mouse && !ptrs.size && document.hasFocus()) { const m = 14; ex = (mouse.x > W - m) - (mouse.x < m); ey = (mouse.y > H - m) - (mouse.y < m); }
  if (kx || ky || ex || ey) { cam.x += (kx + ex) * 700 * dt / cam.z; cam.y += (ky + ey) * 700 * dt / cam.z; clampCam(); }

  planPaths();
  buildingTick(dt);
  for (const u of units) {
    if (u.path.length) {
      const t = u.path[0], dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy);
      const v = u.speed / Math.max(1, COST[tileAt(u.x, u.y)] || 1) * dt, ox = u.x, oy = u.y;
      if (d <= v) { u.x = t.x; u.y = t.y; u.path.shift(); } else { u.x += dx / d * v; u.y += dy / d * v; }
      // Mira hacia donde avanza en pantalla; en marchas casi verticales conserva el lado.
      const sx = dx - dy; if (Math.abs(sx) > 0.25 * d) u.face = sx > 0 ? 1 : -1;
      // Los pasos siguen lo que la figura avanza en pantalla: un ciclo de 8 cuadros cada 48 px.
      const a0 = iso(ox, oy), a1 = iso(u.x, u.y);
      u.phase = (u.phase + Math.hypot(a1.x - a0.x, a1.y - a0.y) * (Math.PI * 2 / 48)) % (Math.PI * 2);
      setWalkFrame(u, (Math.round(u.phase * 4 / Math.PI) % 8 + 8) % 8);
    } else if (u.task && !u.pending) taskStep(u, dt, time);
    else if (!u.pending && u.pose === null && u.body.texture !== WALK[u.kind][0]) setWalkFrame(u, 0);
    u.carryV.visible = u.carry > 0; if (u.carry > 0) u.loadV.tint = u.carryKind === 'oro' ? 0xf2cf63 : 0x9fc2b6;
  }
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (!(d > 0.001 && d < 0.4)) continue;
    // Quien camina tiene paso: el que está quieto se aparta; quien trabaja no se mueve.
    const pinned = (w) => w.task && w.task.phase === 'work' && !w.path.length, moving = (w) => w.path.length > 0;
    const ma = moving(a), mb = moving(b);
    if (ma && mb) continue; // dos que caminan se cruzan sin empujarse
    if (ma !== mb) {
      // Quien está quieto se hace a un lado, perpendicular a la marcha del otro (no por delante).
      const m = ma ? a : b, o = ma ? b : a; if (pinned(o)) continue;
      const t = m.path[0], hx = t.x - m.x, hy = t.y - m.y, hl = Math.hypot(hx, hy) || 1, px = -hy / hl, py = hx / hl;
      const side = ((o.x - m.x) * px + (o.y - m.y) * py) >= 0 ? 1 : -1, step = (0.4 - d) * 0.9 + 0.02;
      for (const sd of [side, -side]) { const nx2 = o.x + px * sd * step, ny2 = o.y + py * sd * step; if (open(nx2, ny2)) { o.x = nx2; o.y = ny2; break; } }
      continue;
    }
    let wa = pinned(a) ? 0 : 1, wb = pinned(b) ? 0 : 1;
    if (!wa && !wb) continue; const tot = wa + wb, push = 0.4 - d, nx = dx / d * push, ny = dy / d * push;
    if (wa && open(a.x - nx * wa / tot, a.y - ny * wa / tot)) { a.x -= nx * wa / tot; a.y -= ny * wa / tot; }
    if (wb && open(b.x + nx * wb / tot, b.y + ny * wb / tot)) { b.x += nx * wb / tot; b.y += ny * wb / tot; }
  }
  for (const u of units) {
    const p = iso(u.x, u.y); let z = p.y;
    // Orden de profundidad con casas grandes: quien ya pasó el borde frontal o lateral
    // de la planta (en la cuadrícula) se dibuja delante, aunque sus pies estén más arriba en pantalla.
    for (const b of buildings) {
      if (FLAT.has(b.t) || u.x < b.gx - 1.5 || u.y < b.gy - 1.5 || u.x > b.gx + b.s + 1.5 || u.y > b.gy + b.s + 1.5) continue;
      if (u.x >= b.gx + b.s || u.y >= b.gy + b.s) z = Math.max(z, b.view.zIndex + 1);
      else z = Math.min(z, b.view.zIndex - 1);
    }
    u.view.position.set(p.x, p.y); u.view.zIndex = z; u.fig.scale.x = u.face;
  }

  if (!RM()) for (const w of waveList) w.g.alpha = 0.12 + 0.35 * Math.max(0, Math.sin(time * 1.6 + w.ph));
  for (const m of markers) { m.t += dt; m.g.scale.set(1 + m.t * 1.2); m.g.alpha = Math.max(0, 1 - m.t / 0.7); }
  while (markers.length && markers[0].t > 0.7) markers.shift().g.destroy();
  for (const f of floats) { f.a += dt; f.t.y -= 28 * dt; f.t.alpha = Math.max(0, 1 - f.a / 1.4); }
  while (floats.length && floats[0].a > 1.4) floats.shift().t.destroy();

  visionT -= dt; if (visionT <= 0) { visionT = 0.2; updateVision(); }
  mmT -= dt; if (mmT <= 0) { mmT = 0.25; drawMinimap(); }
  hudT -= dt; if (hudT <= 0 || hudDirty) { hudT = 0.25; hudDirty = false; renderHud(); }

  world.scale.set(cam.z); world.position.set(W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);
  const v0 = toWorld(-80, -140), v1 = toWorld(W + 80, H + 140);
  for (const s of statics) if (!s.cleared) s.visible = s.x > v0.x && s.x < v1.x && s.y > v0.y && s.y < v1.y + 60;
  for (const w of waveList) w.g.visible = w.g.x > v0.x && w.g.x < v1.x && w.g.y > v0.y && w.g.y < v1.y;
  for (const l of labelList) l.t.scale.set(Math.max(1, 0.9 / cam.z));
});

updateVision(); drawMinimap(); renderHud();
$('loading').remove();
// Dentro de la app Mundo Taíno (instalada), un botón vuelve al menú de juegos.
if (new URLSearchParams(location.search).has('app')) $('bMenu').hidden = false;
// Pantalla completa: oculta las barras del navegador y, en el celular, intenta fijar la vista horizontal.
{
  const d = document, el = d.documentElement, b = $('bFull');
  const can = d.fullscreenEnabled || d.webkitFullscreenEnabled;
  const standalone = matchMedia('(display-mode: fullscreen)').matches;
  const isFull = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  if (can && !standalone) b.hidden = false;
  const sync = () => { const on = isFull(); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '⛶ Salir' : '⛶ Pantalla completa'; };
  b.onclick = async () => {
    try {
      if (isFull()) { await (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
      if (screen.orientation && screen.orientation.lock && matchMedia('(pointer:coarse)').matches) screen.orientation.lock('landscape').catch(() => {});
    } catch (e) { toast('Este visor no permite pantalla completa: abre el juego desde la app Mundo Taíno o en Chrome'); }
  };
  d.addEventListener('fullscreenchange', sync); d.addEventListener('webkitfullscreenchange', sync);
}
setTimeout(() => toast(portrait() ? 'Gira el teléfono para ver más del cacicazgo · «?» muestra los controles' : 'Toca a tus naborías y envíalas a pescar, lavar oro o cultivar · «?» muestra los controles'), 400);
window.rts = { units, buildings, nodes, res, cam, map, cost, explored, command, setSelection, selected, iso, toScreen, startPlacing, confirmPlacing, upgrade, trainNaboria, caney: () => caney, firstConuco };
