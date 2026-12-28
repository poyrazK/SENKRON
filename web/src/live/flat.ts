// The same campus as a flat drawing: for the single file, for browsers without 3D, and for anybody who prefers a map.
import { MAP, ownOf, placeAt, skyAt, type Hit, type Look, type Scene, type Stage } from './stage';

type Rgb = [number, number, number];
export const DAY: Record<string, Rgb> = { land: [250, 249, 245], green: [220, 230, 216], road: [226, 223, 212], build: [214, 210, 197], full: [67, 112, 95], ders: [23, 133, 107], ara: [207, 154, 30], ev: [106, 79, 179], etkinlik: [191, 58, 36], rest: [186, 198, 188], ink: [32, 36, 31], mark: [181, 69, 38] };
export const NIGHT: Record<string, Rgb> = { land: [32, 40, 56], green: [38, 56, 60], road: [50, 60, 78], build: [70, 83, 106], full: [240, 196, 110], ders: [34, 160, 127], ara: [193, 147, 31], ev: [139, 120, 230], etkinlik: [219, 79, 54], rest: [76, 92, 104], ink: [233, 236, 232], mark: [238, 130, 97] };
const LAYERS: [string, number][] = [['minor', 5], ['major', 14], ['foot', 3]];
/** A colour of the map between day (0) and night (1). */
export const hue = (n: string, dark: number): string => `rgb(${DAY[n].map((v, i) => Math.round(v + (NIGHT[n][i] - v) * dark)).join()})`;
export const pathOf = (p: number[], close = false): Path2D => { const q = new Path2D(); for (let i = 0; i < p.length; i += 2) q[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (close) q.closePath(); return q; };
let ground: { land: Path2D; green: Path2D[]; roads: [Path2D[], number][]; build: Path2D[] } | null = null;
/** The land, the green, the roads and the buildings. The drawing is in metres; k = pixels per metre. */
export const drawGround = (b: CanvasRenderingContext2D, dark: number, k: number): void => {
  ground ||= { land: pathOf(MAP.campus, true), green: [...MAP.greens, ...MAP.fields].map((p: number[]) => pathOf(p, true)), roads: LAYERS.map(([n, wide]) => [MAP[n].map((p: number[]) => pathOf(p)), wide]), build: MAP.buildings.map((p: number[]) => pathOf(p, true)) };
  b.lineCap = b.lineJoin = 'round'; b.fillStyle = hue('land', dark); b.fill(ground.land); b.fillStyle = hue('green', dark); for (const p of ground.green) b.fill(p);
  b.strokeStyle = hue('road', dark); for (const [l, wide] of ground.roads) { b.lineWidth = Math.max(.9 / k, wide); for (const p of l) b.stroke(p); } b.fillStyle = hue('build', dark); for (const p of ground.build) b.fill(p);
};

export class Flat implements Stage {
  readonly el = document.createElement('div'); readonly flat = true;
  private cv = document.createElement('canvas'); private g = this.cv.getContext('2d')!; private back = document.createElement('canvas'); private backKey = ''; private size: [number, number] = [0, 0];
  private is: Look = { x: 1700, y: 1700, wide: 2900 }; private to: Look = { ...this.is }; private last = 0; private seen: { a: number; b: number; g: unknown }[] = []; private fill = MAP.buildings.map((p: number[]) => pathOf(p, true)) as Path2D[];
  constructor() { this.el.className = 'picture'; this.el.append(this.cv); }
  private get k(): number { return Math.max(...this.size) / this.is.wide; }

  get at(): Look { return { ...this.to }; }
  look(to: Look, at = false): void { this.to = { x: Math.max(0, Math.min(3460, to.x)), y: Math.max(0, Math.min(2940, to.y)), wide: Math.max(170, Math.min(4600, to.wide)) }; if (at) this.is = { ...this.to }; }
  pan(dx: number, dy: number, glide = false): void { this.look({ ...this.to, x: this.to.x - dx / this.k, y: this.to.y - dy / this.k }); if (!glide) Object.assign(this.is, { x: this.to.x, y: this.to.y }); }
  zoom(f: number, px = this.size[0] / 2, py = this.size[1] / 2): void { const wide = Math.max(170, Math.min(4600, this.to.wide / f)), z = wide / this.to.wide, x = (px - this.size[0] / 2) / this.k + this.is.x, y = (py - this.size[1] / 2) / this.k + this.is.y; this.look({ x: x + (this.to.x - x) * z, y: y + (this.to.y - y) * z, wide }); }
  turn(): void { /* a map keeps north up */ }
  project(x: number, y: number): [number, number, number] { return [(x - this.is.x) * this.k + this.size[0] / 2, (y - this.is.y) * this.k + this.size[1] / 2, this.k]; }
  pick(px: number, py: number): Hit | null {
    let best = 1e9, g: unknown = null; for (const q of this.seen) { const d = Math.hypot(q.a - px, q.b - py); if (d < best) { best = d; g = q.g; } } if (best < 9) return { g };
    const hit = placeAt((px - this.size[0] / 2) / this.k + this.is.x, (py - this.size[1] / 2) / this.k + this.is.y); return hit ? { place: hit } : best < 16 ? { g } : null;
  }

  draw(s: Scene, now: number): boolean {
    const w = this.el.clientWidth, h = this.el.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w || !h) return false; const dt = this.last ? Math.min(.1, (now - this.last) / 1000) : .016; this.last = now;
    if (this.cv.width !== Math.round(w * r) || this.cv.height !== Math.round(h * r)) { for (const c of [this.cv, this.back]) { c.width = Math.round(w * r); c.height = Math.round(h * r); } this.size = [w, h]; }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, ease = still ? 1 : 1 - Math.exp(-dt * 7), z = Math.log(this.to.wide / this.is.wide); this.is.x += (this.to.x - this.is.x) * ease; this.is.y += (this.to.y - this.is.y) * ease; this.is.wide *= Math.exp(z * ease);
    const moving = Math.abs(z) > .0008 || Math.hypot(this.to.x - this.is.x, this.to.y - this.is.y) > this.is.wide * .0006, k = this.k, dark = Math.round(s.dark * 40) / 40, col = (n: string) => hue(n, dark), g = this.g;
    const place = (q: CanvasRenderingContext2D) => q.setTransform(r * k, 0, 0, r * k, r * (w / 2 - this.is.x * k), r * (h / 2 - this.is.y * k)), key = [w, h, r, this.is.x, this.is.y, this.is.wide, dark, s.storm].join();
    if (key !== this.backKey) {
      this.backKey = key; const b = this.back.getContext('2d')!; b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = `rgb(${skyAt(dark, s.storm).map(v => Math.round(v * 255)).join()})`; b.fillRect(0, 0, this.back.width, this.back.height); place(b); drawGround(b, dark, k);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.back, 0, 0); place(g); g.lineCap = g.lineJoin = 'round';
    for (const [p, n] of s.full) { g.globalAlpha = .1 + .75 * n; g.fillStyle = col(p[1] === ':' ? 'etkinlik' : 'full'); for (const i of ownOf(p)) g.fill(this.fill[i]); } g.globalAlpha = 1;
    if (s.picked) { g.strokeStyle = col('mark'); g.lineWidth = 3 / k; for (const i of ownOf(s.picked)) g.stroke(this.fill[i]); }
    if (s.student?.way) { const [x, y] = s.student.way; g.beginPath(); x.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v, y[i])); g.strokeStyle = col('mark'); g.globalAlpha = .6; g.lineWidth = 3 / k; g.stroke(); g.globalAlpha = 1; }
    g.setTransform(r, 0, 0, r, 0, 0); this.seen = []; const size = Math.max(1.7, Math.min(5, 1.1 + 2.3 * k)), sets = new Map<string, Path2D>();
    for (const v of s.walkers) { const [a, b] = this.project(v.x, v.y); if (a < -9 || b < -9 || a > w + 9 || b > h + 9) continue; const n = v.on ? v.why : 'rest', q = v.on ? v.why === 'etkinlik' ? size * 1.5 : size : size * .8; let p = sets.get(n); if (!p) sets.set(n, p = new Path2D()); p.moveTo(a + q, b); p.arc(a, b, q, 0, 7); if (v.on) this.seen.push({ a, b, g: v.g }); }
    for (const n of ['rest', 'ders', 'ara', 'ev', 'etkinlik']) { const p = sets.get(n); if (!p) continue; g.globalAlpha = n === 'rest' ? .5 : 1; if (n === 'etkinlik') { g.strokeStyle = col('land'); g.lineWidth = 2; g.stroke(p); } g.fillStyle = col(n); g.fill(p); } g.globalAlpha = 1;
    if (s.student) { const [a, b] = this.project(s.student.x, s.student.y); g.beginPath(); g.arc(a, b, 7, 0, 7); g.fillStyle = col('mark'); g.fill(); g.beginPath(); g.arc(a, b, 14, 0, 7); g.strokeStyle = col('mark'); g.lineWidth = 2.5; g.stroke(); }
    return moving;
  }
  close(): void { this.el.remove(); }
}
