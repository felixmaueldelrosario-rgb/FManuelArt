// A* en 4 direcciones sobre la cuadrícula del mapa. `cost[i]` es el coste de entrar
// en la casilla i (Infinity si está bloqueada). No corta esquinas entre bloqueos.

class Heap {
  constructor() { this.a = []; this.f = []; }
  get size() { return this.a.length; }
  push(n, f) {
    const a = this.a, F = this.f; a.push(n); F.push(f);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (F[p] <= F[i]) break; [a[p], a[i]] = [a[i], a[p]]; [F[p], F[i]] = [F[i], F[p]]; i = p; }
  }
  pop() {
    const a = this.a, F = this.f, top = a[0], lastA = a.pop(), lastF = F.pop();
    if (a.length) {
      a[0] = lastA; F[0] = lastF; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && F[l] < F[m]) m = l;
        if (r < a.length && F[r] < F[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; [F[m], F[i]] = [F[i], F[m]]; i = m;
      }
    }
    return top;
  }
}

// Solo los ejes de la cuadrícula: en isométrico se ven como diagonales de pantalla, que es
// como lee bien el arte de perfil de las naborías (igual que en Yucayeque v2).
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]];

export function findPath(cost, N, sx, sy, tx, ty) {
  const start = sy * N + sx, goal = ty * N + tx;
  if (!(cost[goal] < Infinity)) return null;
  if (start === goal) return [];
  const g = new Float32Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N);
  const h = (x, y) => Math.abs(x - tx) + Math.abs(y - ty);
  const open = new Heap();
  g[start] = 0; open.push(start, h(sx, sy));
  while (open.size) {
    const cur = open.pop();
    if (cur === goal) break;
    if (done[cur]) continue; done[cur] = 1;
    const cx = cur % N, cy = (cur / N) | 0;
    for (const [dx, dy, len] of DIRS) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const n = y * N + x, c = cost[n];
      if (!(c < Infinity) || done[n]) continue;
      if (dx && dy && !(cost[cy * N + x] < Infinity && cost[y * N + cx] < Infinity)) continue;
      // Penaliza un poco cada giro: tramos rectos largos en vez de escalones (sin cambiar de lado a cada paso).
      const pf = from[cur], turn = pf >= 0 && (cx - (pf % N) !== dx || cy - ((pf / N) | 0) !== dy) ? 0.35 : 0;
      const ng = g[cur] + len * c + turn;
      if (ng < g[n]) { g[n] = ng; from[n] = cur; open.push(n, ng + h(x, y)); }
    }
  }
  if (from[goal] < 0) return null;
  const out = [];
  for (let n = goal; n !== start; n = from[n]) out.push([n % N, (n / N) | 0]);
  return out.reverse();
}

// La casilla transitable más cercana a (x, y), buscando en anillos.
export function nearestOpen(cost, N, x, y, maxR = 6) {
  x = Math.max(0, Math.min(N - 1, Math.floor(x))); y = Math.max(0, Math.min(N - 1, Math.floor(y)));
  if (cost[y * N + x] < Infinity) return [x, y];
  for (let r = 1; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const X = x + dx, Y = y + dy;
    if (X >= 0 && Y >= 0 && X < N && Y < N && cost[Y * N + X] < Infinity) return [X, Y];
  }
  return null;
}
