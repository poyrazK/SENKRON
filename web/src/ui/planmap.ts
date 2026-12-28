// The quiet campus map of the two planners: routes, halls, stands and stops. It moves only when the answer does.
import { E, M } from '../core/engine';
import { S, save } from '../core/state';
import type { Any } from '../core/types';
import { drawGround, hue } from '../live/flat';
import { MAP, skyAt } from '../live/stage';
import { calm } from './hall';

export interface Mark { x: number; y: number; t: string }
const MIN = .12, MAX = 3, NEAR = 20, BIG = ['muh', 'edb', 'tip', 'huk', 'spr'], HUBS = [['kutup', 'Kütüphane'], ['yemek', 'Merkezi yemekhane']];
export const isDark = (): boolean => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

export class PlanMap {
  readonly el = document.createElement('div'); /** what the pointer can ask about, in pixels */ marks: Mark[] = []; k = 0; /** a place that must be in the picture */ also: [number, number][] = []; private pose: number[] | null = null; private words: [string, number, number, string][] = [];
  private cv = document.createElement('canvas'); private back = document.createElement('canvas'); private g = this.cv.getContext('2d')!; private backKey = ''; private w = 0; private h = 0; private x = 1660; private y = 1540; private dark = 0; private own = false;
  private boxes: number[][] = []; private frame = 0; private began = 0; private span = 0; private fixing = false; private grips = document.createElement('div'); private tip = document.createElement('div'); private size = new ResizeObserver(() => this.refresh());

  /** paint = what this planner draws on the map; share goes from 0 to 1 after a new answer. moved = a stop has a new place. */
  constructor(label: string, private paint: (m: PlanMap, share: number) => void, private moved: () => void) {
    this.el.className = 'planmap'; this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', label); this.grips.className = 'grips'; this.tip.className = 'tip'; this.tip.hidden = true;
    const tools = document.createElement('div'); tools.className = 'maptools'; tools.innerHTML = '<button class="btn quiet" data-fix aria-pressed="false">Durakları düzelt</button><button class="knob text" data-glyph="minus" data-zoom="0.714" aria-label="Uzaklaş"></button><button class="knob text" data-glyph="plus" data-zoom="1.4" aria-label="Yakınlaş"></button>';
    const osm = document.createElement('p'); osm.className = 'osm'; osm.innerHTML = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları';
    this.el.append(this.cv, this.grips, this.tip, tools, osm); this.size.observe(this.el); document.fonts.ready.then(() => this.refresh());
    tools.onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; if (b.dataset.zoom) this.zoom(+b.dataset.zoom); else { this.fixing = !this.fixing; b.setAttribute('aria-pressed', String(this.fixing)); b.textContent = this.fixing ? 'Sürükleyin, bitince dokunun' : 'Durakları düzelt'; this.el.classList.toggle('fixing', this.fixing); this.drawGrips(); this.refresh(); } };
    this.hands(); Object.assign(this.el, { marks: () => this.marks.map(m => m.t) });          // tools/compare-tools.mjs reads what lies on the map
  }
  close(): void { cancelAnimationFrame(this.frame); this.size.disconnect(); this.el.remove(); }

  /** Draws once, or lets a new answer arrive over so many milliseconds. */
  refresh(span = 0): void { if (span && !calm() && !document.hidden) { this.began = performance.now(); this.span = span; } else if (span) this.span = 0; if (!this.frame) this.frame = requestAnimationFrame(t => { this.frame = 0; const s = this.span ? Math.min(1, Math.max(0, (t - this.began) / this.span)) : 1; if (s >= 1) this.span = 0; this.draw(1 - (1 - s) ** 3); if (s < 1) this.refresh(); }); }

  /* ---------- pens ---------- */
  sx(x: number): number { return (x - this.x) * this.k + this.w / 2; }
  sy(y: number): number { return (y - this.y) * this.k + this.h / 2; }
  col(n: string): string { return hue(n, this.dark); }
  /** Many pieces of one width and colour. */
  strokes(l: [number, number, number, number][], width: number, color: string, alpha = 1): void { if (!l.length) return; const g = this.g; g.beginPath(); for (const [a, b, c, d] of l) { g.moveTo(this.sx(a), this.sy(b)); g.lineTo(this.sx(c), this.sy(d)); } g.strokeStyle = this.col(color); g.lineWidth = width; g.globalAlpha = alpha; g.stroke(); g.globalAlpha = 1; }
  dot(x: number, y: number, r: number, fill: string, ring = 'land', t = '', keep = false): void { const g = this.g, a = this.sx(x), b = this.sy(y); g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = this.col(fill); g.fill(); g.lineWidth = ring === 'land' ? 2 : 3; g.strokeStyle = this.col(ring); g.stroke(); if (keep) this.keep(a, b, r + 1); if (t) this.marks.push({ x: a, y: b, t }); }
  diamond(x: number, y: number, t: string): void { const g = this.g, a = this.sx(x), b = this.sy(y); g.beginPath(); g.moveTo(a, b - 10); g.lineTo(a + 10, b); g.lineTo(a, b + 10); g.lineTo(a - 10, b); g.closePath(); g.fillStyle = this.col('land'); g.fill(); g.lineWidth = 3; g.strokeStyle = this.col('etkinlik'); g.stroke(); this.keep(a, b, 11); this.marks.push({ x: a, y: b, t }); }
  private keep(a: number, b: number, r: number): void { this.boxes.push([a - r, b - r, a + r, b + r]); }
  /** Writes a name at the first of these places, in pixels from the point, where nothing else stands. */
  name(t: string, x: number, y: number, at: [number, number][] = [[0, 0]], size = 13, bold = false): boolean {
    const g = this.g; g.font = `${bold ? 600 : 400} ${size}px 'Gothic A1', sans-serif`; g.textAlign = 'center'; const w = g.measureText(t).width + 6;
    for (const [dx, dy] of at) {
      let a = this.sx(x) + dx; const b = this.sy(y) + dy; if (bold && a > 0 && a < this.w) a = Math.max(w / 2 + 4, Math.min(this.w - w / 2 - 4, a)); if (a < w / 2 || a > this.w - w / 2 || b < size || b > this.h) continue; const box = [a - w / 2, b - size - 3, a + w / 2, b + 4]; if (this.boxes.some(c => box[0] < c[2] && box[2] > c[0] && box[1] < c[3] && box[3] > c[1])) continue;
      this.boxes.push(box); this.words.push([t, a, b, g.font]); return true;
    } return false;
  }

  /* ---------- the picture ---------- */
  private draw(share: number): void {
    const w = this.el.clientWidth, h = this.el.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; this.w = w; this.h = h; this.dark = isDark() ? 1 : 0;
    if (this.cv.width !== Math.round(w * r) || this.cv.height !== Math.round(h * r)) for (const c of [this.cv, this.back]) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    if (!this.own) this.fit(share); const { k, g } = this, key = [w, h, r, k, this.x, this.y, this.dark].join();
    if (key !== this.backKey) { this.backKey = key; const b = this.back.getContext('2d')!; b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = `rgb(${skyAt(this.dark, false).map(v => Math.round(v * 255)).join()})`; b.fillRect(0, 0, this.back.width, this.back.height); b.setTransform(r * k, 0, 0, r * k, r * (w / 2 - this.x * k), r * (h / 2 - this.y * k)); drawGround(b, this.dark, k); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.back, 0, 0); g.setTransform(r, 0, 0, r, 0, 0); g.lineCap = g.lineJoin = 'round'; this.boxes = [[0, h - 26, 190, h], [w - 250, 0, w, 60]]; this.marks = []; this.words = [];          // the words and buttons that lie on the map
    this.paint(this, share);
    for (const s of M.stops) { const [x, y] = E.xy(s), a = this.sx(x), b = this.sy(y), q = this.fixing ? 10 : 4.5; this.marks.push({ x: a, y: b, t: s.ad + (S.stops[s.id] ? '' : ' (yeri tahmin)') }); g.fillStyle = this.col(this.fixing ? 'mark' : 'ink'); g.strokeStyle = this.col('land'); g.lineWidth = 2; g.beginPath(); g.roundRect(a - q, b - q, 2 * q, 2 * q, 2); g.fill(); g.stroke(); if (this.fixing) this.name(s.ad, x, y, [[0, -15]]); }
    for (const f of [...M.faculties].sort((a: Any, b: Any) => +BIG.includes(b.id) - +BIG.includes(a.id))) { const [x, y] = E.xy(f); this.name(f.ad, x, y, [[0, 4], [0, 22], [0, -16]]); }
    for (const [id, t] of HUBS) { const [x, y] = E.xy(M.hubs[id]); this.name(t, x, y, [[0, 4]]); }
    for (const o of M.homes) if (o.lat) { const [x, y] = E.xy(o); this.name(o.ad, x, y); }
    g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = this.col('land'); g.fillStyle = this.col('ink');          // names last, so that no bus stop lies on a letter
    for (const [t, a, b, font] of this.words) { g.font = font; g.strokeText(t, a, b); g.fillText(t, a, b); }
    if (this.fixing) this.placeGrips();
  }

  /** Until somebody moves the map, the middle of the campus is in it, and the hall this answer is about. */
  private fit(share: number): void {
    const l = [...M.faculties, ...M.venues, ...M.stops].map((o: Any): [number, number] => E.xy(o)).filter(([x, y]) => x > 1000 && y > 1000).concat(this.also), x = l.map(p => p[0]), y = l.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), side = 42, top = 72, low = 38;
    const k = Math.min((this.w - 2 * side) / (x1 - x0), (this.h - top - low) / (y1 - y0)), to = [k, (x0 + x1) / 2, (y0 + y1) / 2 - (top - low) / 2 / k]; if (share >= 1 || !this.pose) this.pose = to; const from = this.pose, at = to.map((v, i) => from[i] + (v - from[i]) * share); [this.k, this.x, this.y] = at;
  }
  private zoom(f: number, cx = this.w / 2, cy = this.h / 2): void { const k = Math.max(MIN, Math.min(MAX, this.k * f)), wx = (cx - this.w / 2) / this.k + this.x, wy = (cy - this.h / 2) / this.k + this.y; this.own = true; this.k = k; this.x = wx - (cx - this.w / 2) / k; this.y = wy - (cy - this.h / 2) / k; this.tip.hidden = true; this.refresh(); }
  private near(x: number, y: number): Mark | undefined { let best = NEAR, m: Mark | undefined; for (const q of this.marks) { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; m = q; } } return m; }
  private show(m?: Mark): void { this.tip.hidden = !m; if (!m) return; this.tip.textContent = m.t; const w = this.tip.offsetWidth; this.tip.style.transform = `translate(${Math.max(4, Math.min(m.x + 14, this.w - w - 4))}px, ${Math.min(m.y + 14, this.h - 44)}px)`; }

  private hands(): void {
    const c = this.cv, at = new Map<number, [number, number]>(); let apart = 0, travel = 0, stop: Any = null;
    const here = (e: PointerEvent | WheelEvent): [number, number] => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); const p = here(e); if (!at.size) travel = 0; at.set(e.pointerId, p); apart = 0; stop = null; if (this.fixing) { let d = 26; for (const s of M.stops) { const [x, y] = E.xy(s), n = Math.hypot(this.sx(x) - p[0], this.sy(y) - p[1]); if (n < d) { d = n; stop = s; } } } });
    c.addEventListener('pointermove', e => {
      const p = at.get(e.pointerId), q = here(e); if (!p) { const m = this.near(...q); this.show(m); return; }
      const dx = q[0] - p[0], dy = q[1] - p[1]; at.set(e.pointerId, q); travel += Math.abs(dx) + Math.abs(dy);
      if (stop) { this.moveStop(stop, (q[0] - this.w / 2) / this.k + this.x, (q[1] - this.h / 2) / this.k + this.y); return; } if (travel < 7) return; this.tip.hidden = true;
      if (at.size === 2) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) this.zoom(d / apart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); apart = d; return; }
      this.own = true; this.x -= dx / this.k; this.y -= dy / this.k; this.refresh();
    });
    const up = (e: PointerEvent) => { const had = at.delete(e.pointerId); apart = 0; if (!had) return; if (stop) { const s = stop; stop = null; this.keepStop(s); } else if (e.type === 'pointerup' && travel < 7) this.show(this.near(...here(e))); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.tip.hidden = true; });
    c.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 40 ? .01 : .0016)), ...here(e)); }, { passive: false });          // a plain wheel scrolls the page, as on the live campus
  }

  /* ---------- the stops, whose places are guesses ---------- */
  private moveStop(s: Any, x: number, y: number): void { s.lon = MAP.lon0 + x / MAP.kx; s.lat = MAP.lat1 - y / MAP.ky; this.refresh(); }
  private keepStop(s: Any): void { S.stops[s.id] = [s.lat, s.lon]; E.setPlace(s.id, s); E.resetFlow(); save(); this.moved(); }
  /** One button per stop, so that the arrow keys can move it too. */
  private drawGrips(): void {
    this.grips.replaceChildren(...(this.fixing ? M.stops.map((s: Any) => {
      const b = document.createElement('button'); b.setAttribute('aria-label', `${s.ad}: ok tuşlarıyla taşıyın`); let dirty = false; const done = () => { if (dirty) { dirty = false; this.keepStop(s); } };
      b.onkeydown = e => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); const [x, y] = E.xy(s), n = e.shiftKey ? 50 : 10; dirty = true; this.moveStop(s, x + d[0] * n, y + d[1] * n); } else if (e.key === 'Enter') done(); }; b.onblur = done; return b;
    }) : []));
  }
  private placeGrips(): void { M.stops.forEach((s: Any, i: number) => { const [x, y] = E.xy(s), b = this.grips.children[i] as HTMLElement | undefined; if (b) b.style.transform = `translate(${this.sx(x) - 14}px, ${this.sy(y) - 14}px)`; }); }
}
