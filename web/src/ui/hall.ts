// The hall as a small paper model: every figure stands for a few students, every pale seat for places that stay empty.
// Everything that moves says something: the seating plan folds up into the hall, people walk in and sit down, the ones a change adds come last, and a peek at another day fills or empties the seats.

export interface HallView {
  cap: number;
  /** students who come anyway, and those the change adds */
  people: number; gain: number;
  /** students per figure */
  per: number;
  open: boolean;
  /** in the open: the most people any picture of this place will show, so that the ground keeps its size */
  room?: number;
}
export interface HowToShow { /** a passing look at another choice: at once, nobody walks */ peek?: boolean; /** a wave, so many seconds after everybody sits */ cheer?: number; /** 0 to 1, as the seats fill */ count?: (share: number) => void }
interface Seat { x: number; y: number; z: number; r: number; a: number; row: number; order: number; seed: number }
type Mode = 'walk' | 'pop' | 'leave';
interface Person { here: boolean; mode: Mode; start: number; time: number; side: number; long: number; from: Pose | null; color: Rgb; old: Rgb; turned: number; lift: number; wave: number }
interface Pose { x: number; y: number; z: number; alpha: number; tall: number; size: number }
type Rgb = [number, number, number];
interface Eye { yaw: number; el: number }
interface Fit { scale: number; ox: number; oy: number }

const HALF = .78, GAP = 1.5, RISE = .62, FOOT = -.35;          // the fan of the hall: half its angle, one row back, one step up, the floor in front
const SIDE = .05, TOP = .16, BOTTOM = .08;                     // the canvas is a little larger than its box, so that a turned hall is not cut off
const PLAN = 1.28, TURN = .13;                                 // the plan is seen from above; the pointer turns the hall this far at most
const FLAT = 0, SOLID = 1;

const VIEW = `uniform vec3 eye; uniform vec4 turn; uniform vec3 fit; uniform vec2 size;
vec4 see(vec3 w, vec2 corner, float nearer) {
  vec3 d = w - eye; float x = d.x * turn.x - d.z * turn.y, z = d.x * turn.y + d.z * turn.x;
  float far = z * turn.z - d.y * turn.w, up = d.y * turn.z + z * turn.w;
  vec2 at = vec2((x + corner.x) / far * fit.x + fit.y, -(up + corner.y) / far * fit.x + fit.z) / size * vec2(2., -2.) + vec2(-1., 1.);
  float deep = (far - nearer) / 160. * 2. - 1.;
  return vec4(at * far, deep * far, far);
}`;
const STEPS = [`#version 300 es
layout(location=0) in vec4 spot; layout(location=1) in vec3 tint; ${VIEW}
uniform float lift[40]; uniform float rise; out vec3 color;
void main() {
  float row = spot.z, up = row < 0. ? 1. : lift[int(row)], y = row < -1.5 ? -.5 : row < 0. ? ${FOOT} * lift[0] : row * rise * up;
  color = tint * (1. - spot.w * .13 * clamp(up, 0., 1.)); gl_Position = see(vec3(spot.x, y, spot.y), vec2(0.), 0.);
}`, `#version 300 es
precision highp float; in vec3 color; out vec4 o; void main() { o = vec4(color, 1.); }`];
const SPLATS = [`#version 300 es
layout(location=0) in vec3 middle; layout(location=1) in vec2 radius; layout(location=2) in vec4 tint; layout(location=3) in float sort; ${VIEW}
out vec2 p; out vec4 color; flat out int kind;
void main() {
  p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.; color = tint; kind = int(sort + .5);
  gl_Position = kind == ${FLAT} ? see(middle + vec3(p.x * radius.x, 0., p.y * radius.y), vec2(0.), .25) : see(middle, p * radius, .7);
}`, `#version 300 es
precision highp float;
in vec2 p; in vec4 color; flat in int kind; uniform float night; out vec4 o;
void main() {
  float r = length(p); if (r > 1.) discard;
  float edge = kind == ${FLAT} ? exp(-3.4 * r * r) - .033 : 1. - smoothstep(.80, 1., r);
  float l = dot(vec3(p, sqrt(1. - r * r)), normalize(vec3(-.45, .75, .55))) * .5 + .5;
  vec3 c = kind == ${FLAT} ? color.rgb : mix(color.rgb * mix(.66, .56, night), mix(color.rgb, vec3(1., .985, .95), .36), l);
  float a = edge * color.a; o = vec4(c * a, a);
}`];

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (n: number): number => Math.max(0, Math.min(1, n));
const out = (k: number): number => 1 - (1 - k) ** 4, smooth = (k: number): number => k * k * (3 - 2 * k);
/** People who asked for less motion only get soft fades. */
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

const firstRow = (count: number): number => 3 + Math.sqrt(count) * .18;
/** Rows in arcs around a stage, or people standing loosely in the open. */
const seatsFor = (count: number, open: boolean): Seat[] => {
  let s = 7; const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const first = firstRow(count), rows: number[] = [];
  for (let left = count, i = 0; left > 0; i++) { const n = Math.min(left, Math.floor(2 * HALF * (first + i * GAP) / 1.12)); rows.push(n); left -= n; }
  // a last row with only a few seats would look like a mistake: they go to the rows before it
  if (rows.length > 2 && rows.at(-1)! < rows.at(-2)! * .6) { let extra = rows.pop()!; for (let i = rows.length - 1; extra > 0; i = i ? i - 1 : rows.length - 1) { rows[i]++; extra--; } }
  const list: Seat[] = rows.flatMap((n, row) => Array.from({ length: n }, (_, i) => {
    const a = n > 1 ? (i / (n - 1) - .5) * 2 * (HALF - .45 / (first + row * GAP)) : 0, r = first + row * GAP, j = open ? .5 : .04, seed = random();
    return { x: Math.sin(a) * r + (random() - .5) * j, y: row * (open ? .04 : RISE), z: Math.cos(a) * r + (random() - .5) * j, r, a, row, order: row + Math.abs(a) * 2.6 + random() * 2.2, seed };
  }));
  [...list].sort((a, b) => a.order - b.order).forEach((q, i) => { q.order = i; });          // the front and the middle fill first
  return list;
};

/** Students per figure: the same in every picture of a page, so that they can be compared. In the open there are no seats to fit in, only people. */
export const figureSize = (views: { cap: number; people: number; open: boolean }[], most = 240): number =>
  [1, 2, 5, 10, 20, 50, 100].find(n => views.every(v => (v.open ? v.people * 1.2 : v.cap) / n <= most)) || 100;

export class Hall {
  readonly box = document.createElement('div');
  private static all: Hall[] = [];
  private canvas = document.createElement('canvas'); private note = document.createElement('span');
  private gl: WebGL2RenderingContext | null = null; private programs: WebGLProgram[] = []; private buffers: WebGLBuffer[] = []; private arrays: WebGLVertexArrayObject[] = [];
  private view: HallView | null = null; private seats: Seat[] = []; private folk: Person[] = []; private key = '';
  private rows = 1; private first = 3; private lawn = { z: 0, r: 0 }; private corners = 0; private frame = 0; private last = 0;
  private colors: Record<string, Rgb> = {}; private rest: Eye = { yaw: 0, el: .6 }; private fits: { plan: Fit; rest: Fit } | null = null;
  /** when the plan starts to fold up, and how long it takes; before that it lies flat */
  private fold = { start: Infinity, time: .8, eye: false }; private seen = false; private waiting: (() => void) | null = null;
  private yaw = { is: 0, to: 0, speed: 0 }; private pointer: [number, number] | null = null; private until = 0;
  private count: ((share: number) => void) | null = null; private cheer = 0; private cheerAfter = 0; private real: { view: HallView; label: string } | null = null;

  constructor() {
    Hall.all.push(this); this.note.className = 'peek'; this.note.setAttribute('aria-hidden', 'true');
    this.box.className = 'hall model'; this.box.setAttribute('role', 'img'); this.box.append(this.canvas, this.note);
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.setUp(); this.rebuild(); });
    this.setUp(); new ResizeObserver(() => this.rebuild()).observe(this.box);
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen && this.waiting) { const go = this.waiting; this.waiting = null; go(); } }, { threshold: .3 }).observe(this.box);
    // the pointer turns both halls together, and the people near it look up; a press sends a wave through the rows
    this.box.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || calm()) return; const b = this.box.getBoundingClientRect(); this.pointer = [e.clientX - b.left, e.clientY - b.top]; for (const h of Hall.all) { h.yaw.to = ((e.clientX - b.left) / b.width - .5) * -2 * TURN; h.wake(); } });
    this.box.addEventListener('pointerleave', () => { this.pointer = null; for (const h of Hall.all) { h.yaw.to = 0; h.wake(); } });
    this.box.addEventListener('click', e => { if (calm()) return; const b = this.box.getBoundingClientRect(), at = this.under(e.clientX - b.left, e.clientY - b.top); if (at) this.ripple(at.x, at.z); });
  }

  /** The number that belongs to this hall right now, for whoever counts along. */
  show(view: HallView, label: string, how: HowToShow = {}): void {
    if (!how.peek) { this.real = { view, label }; this.note.classList.remove('on'); }
    this.box.setAttribute('aria-label', label); this.count = how.count || null; this.cheer = 0;
    const places = Math.max(1, view.open ? Math.max(12, Math.ceil(Math.max(view.room || 0, view.people + view.gain) / view.per * 1.2)) : Math.round(view.cap / view.per)), key = [places, view.open].join(), now = performance.now() / 1000, quiet = calm(), still = document.hidden, first = !this.key;
    const fresh = key !== this.key;
    if (fresh) {
      this.seats = seatsFor(places, view.open); this.key = key; this.rows = Math.max(...this.seats.map(q => q.row)) + 1; this.first = firstRow(this.seats.length);
      this.lawn = { z: this.seats.reduce((a, q) => a + q.z, 0) / this.seats.length + .6, r: Math.max((this.first + (this.rows - 1) * GAP) * .9, 6.4) };
      this.folk = this.seats.map(() => ({ here: false, mode: 'pop', start: -9, time: .1, side: 1, long: 1, from: null, color: [0, 0, 0], old: [0, 0, 0], turned: -9, lift: 0, wave: -9 }));
      this.fold = quiet || still ? { start: -9, time: .01, eye: false } : { start: Infinity, time: first ? .8 : .45, eye: first };
    }
    this.view = view; this.read();
    const begin = (): void => {
      const at = performance.now() / 1000; if (this.fold.start === Infinity) this.fold.start = at;
      this.move(at, fresh ? (first ? .38 : .15) : 0, !!how.peek || quiet, still, fresh && first);
      if (how.cheer && !quiet && !still) { this.cheer = at; this.cheerAfter = how.cheer; } this.wake();
    };
    this.waiting = null; if (still || quiet || this.seen || how.peek || !first) begin(); else this.waiting = begin;          // nobody walks in while nobody looks
    if (fresh) this.rebuild(); else this.wake(); void now;
  }

  /** A passing look at another choice. Without one, back to the hall's own. */
  peek(view: Omit<HallView, 'per' | 'cap' | 'open' | 'room'> | null, text = ''): void {
    const { real } = this; if (!real || !this.seen || this.waiting) return;
    if (view) { this.note.textContent = text; this.show({ ...real.view, ...view }, real.label, { peek: true }); this.note.classList.add('on'); }
    else { this.show(real.view, real.label, { peek: true }); this.note.classList.remove('on'); }
  }

  /** The theme has changed. */
  recolor(): void { this.read(); for (const q of this.folk) q.turned = -9; this.paint(-9); this.rebuild(); }

  private read(): void {
    const probe = document.createElement('i'); probe.style.setProperty('transition', 'none', 'important'); (this.box.isConnected ? this.box : document.body).append(probe);
    for (const name of ['mark-event', 'mark-gain', 'seat', 'step-top', 'step-face', 'step-side', 'lawn', 'lawn-edge', 'tree', 'shade', 'paper']) {
      probe.style.color = `var(--${name})`;
      const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number); this.colors[name] = [r / 255, g / 255, b / 255];
    }
    probe.remove();
  }

  /* ---------- who comes, who goes ---------- */
  private paint(now: number): void {
    const v = this.view!, base = Math.round(v.people / v.per);
    this.seats.forEach((q, i) => {
      const p = this.folk[i], to = mix(q.order < base ? this.colors['mark-event'] : this.colors['mark-gain'], q.seed < .5 ? [0, 0, 0] : [1, 1, 1], Math.abs(q.seed - .5) * .24);
      if (to.every((n, j) => Math.abs(n - p.color[j]) < .004)) return;
      p.old = p.here ? this.tone(p, now) : to; p.color = to; p.turned = now + (p.here ? q.order / this.seats.length * .25 : 0);
    });
  }
  private tone(p: Person, now: number): Rgb { return mix(p.old, p.color, smooth(clamp((now - p.turned) / .4))); }

  private move(now: number, after: number, quick: boolean, still: boolean, opening: boolean): void {
    const v = this.view!, filled = Math.round((v.people + v.gain) / v.per), base = Math.round(v.people / v.per), come: number[] = [];
    this.paint(now);
    this.seats.forEach((q, i) => {
      const p = this.folk[i], here = q.order < filled; if (here === p.here) return;
      p.from = this.pose(i, now); p.here = here; if (here) come.push(i); else { p.mode = 'leave'; p.start = now; p.time = still ? .001 : .2; }
    });
    if (still || quick) { for (const i of come) { const p = this.folk[i]; p.mode = 'pop'; p.time = still ? .001 : .26; p.start = now + (still || calm() ? 0 : (this.seats[i].order - filled + come.length) / Math.max(1, come.length) * .12); } return; }
    // the longest way starts first, so nobody has to squeeze past somebody who sits; the ones the change adds follow the others
    const way = (i: number) => { const q = this.seats[i], p = this.folk[i]; p.side = q.a + (q.seed - .5) * .1 < 0 ? -1 : 1; p.long = v.open ? Math.hypot(q.x - p.side * this.first * 1.2, q.z) : 2 + q.row * GAP + (HALF - Math.abs(q.a)) * q.r; return p.long; };
    const line = come.map(i => ({ i, long: way(i) + this.seats[i].seed * 3, added: this.seats[i].order >= base })).sort((a, b) => +a.added - +b.added || b.long - a.long), spread = Math.min(opening ? .75 : .35, line.length * .03), reds = line.filter(q => !q.added).length;
    line.forEach(({ i, added }, n) => { const p = this.folk[i], share = added ? (n - reds) / Math.max(1, line.length - reds) : n / Math.max(1, reds); p.mode = 'walk'; p.start = now + after + share * spread + (added && opening ? .55 : 0); p.time = (opening ? .5 : .34) + p.long / (opening ? 46 : 64); });
  }

  /** A wave from one place outwards: everybody gets up for a moment. */
  private ripple(x: number, z: number, now = performance.now() / 1000): void { const wait = now - performance.now() / 1000; this.seats.forEach((q, i) => { if (this.folk[i].here) this.folk[i].wave = now + Math.hypot(q.x - x, q.z - z) * .035; }); this.wake(1.6 + wait); }

  private lift(row: number, now: number): number { const t = clamp((now - this.fold.start - row * Math.min(.05, .4 / this.rows) * this.fold.time / .8) / (this.fold.time * .72)) - 1; return 1 + 1.9 * t ** 3 + .9 * t ** 2; }          // paper springs back a little

  private pose(i: number, now: number): Pose {
    const q = this.seats[i], p = this.folk[i], v = this.view!, step = v.open ? .04 : RISE, up = this.lift(q.row, now), k = clamp((now - p.start) / p.time), seat = { x: q.x, y: q.row * step * up, z: q.z, alpha: 1, tall: 1, size: 1 };
    if (p.mode === 'leave') { const f = p.from || seat, e = out(k); return { ...f, y: f.y - (calm() ? 0 : .3 * e), alpha: f.alpha * (1 - e), size: calm() ? f.size : f.size * (1 - .12 * e) }; }
    if (now < p.start) return { ...seat, alpha: 0 };
    if (p.mode === 'pop') { const e = out(k), a0 = p.from?.alpha || 0; return calm() ? { ...seat, alpha: a0 + (1 - a0) * k } : { ...seat, y: seat.y + Math.sin(k * Math.PI) * .34, alpha: Math.max(a0, clamp(k * 3)), size: .86 + .14 * e, tall: 1 + Math.sin(k * Math.PI) * .1 }; }
    if (k >= 1) { const s = clamp((now - p.start - p.time) / .24); return { ...seat, tall: 1 - Math.sin(s * Math.PI) * .16 }; }          // sits down softly
    const s = (1 - (1 - k) ** 1.7) * p.long, hop = Math.abs(Math.sin(s * 1.25 + q.seed * 3)) * .24 * (1 - k * .5), alpha = clamp(k * 7);
    if (v.open) { const e = s / p.long, x0 = p.side * this.first * 1.2; return { x: x0 + (q.x - x0) * e, y: q.y * e + hop, z: q.z * e, alpha, tall: 1 + hop * .3, size: 1 }; }
    const edge = p.side * (HALF - .045), r0 = this.first - GAP / 2, climb = 2 + q.row * GAP + .1; let r: number, a: number;
    if (s < climb) { r = r0 - 1.9 + s; a = edge * (r < r0 ? .9 + .1 * clamp((r - r0 + 1.9) / 1.9) : 1); } else { const e = (s - climb) / Math.max(.01, p.long - climb); r = r0 + .1 + q.row * GAP + (q.r - r0 - .1 - q.row * GAP) * smooth(clamp(e * 3 - 2)); a = edge + (q.a - edge) * e; }
    const f = (r - r0) / GAP, row = Math.min(q.row, Math.floor(f)), next = row >= q.row ? 0 : smooth(clamp((f - row - .62) / .38)), high = (n: number) => n < 0 ? FOOT * this.lift(0, now) : n * RISE * this.lift(n, now), y = high(row) + (high(row + 1) - high(row)) * next;
    return { x: Math.sin(a) * r, y: y + hop, z: Math.cos(a) * r, alpha, tall: 1 + hop * .3, size: 1 };
  }

  /* ---------- the picture ---------- */
  private setUp(): void {
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true }); if (!gl) { this.box.hidden = true; return; }          // the numbers under it say the same
    this.programs = [STEPS, SPLATS].map(pair => { const program = gl.createProgram()!; pair.forEach((text, i) => { const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(shader, text); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader)); gl.attachShader(program, shader); }); gl.linkProgram(program); return program; });
    this.buffers = [gl.createBuffer()!, gl.createBuffer()!]; this.arrays = [gl.createVertexArray()!, gl.createVertexArray()!];
    [[4, 3], [3, 2, 4, 1]].forEach((parts, n) => { gl.bindVertexArray(this.arrays[n]); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[n]); let at = 0; const all = parts.reduce((a, b) => a + b, 0); parts.forEach((size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, all * 4, at * 4); if (n) gl.vertexAttribDivisor(i, 1); at += size; }); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }

  /** Where the eye stands. The hall turns around its own middle. */
  private eye({ yaw, el }: Eye): { at: [number, number, number]; turn: [number, number, number, number] } {
    const depth = this.first + this.rows * GAP, step = this.view!.open ? .04 : RISE, y = this.rows * step * .4, z = depth * .6, far = Math.hypot(depth * .95 + 5 + z, depth * .78 + 3 - y);
    return { at: [-Math.sin(yaw) * Math.cos(el) * far, y + Math.sin(el) * far, z - Math.cos(yaw) * Math.cos(el) * far], turn: [Math.cos(yaw), Math.sin(yaw), Math.cos(el), Math.sin(el)] };
  }
  private project(e: ReturnType<Hall['eye']>, x: number, y: number, z: number): { x: number; y: number; k: number } {
    const [cy, sy, ct, st] = e.turn, dx = x - e.at[0], dy = y - e.at[1], dz = z - e.at[2], far = (dx * sy + dz * cy) * ct - dy * st; return { x: (dx * cy - dz * sy) / far, y: -(dy * ct + (dx * sy + dz * cy) * st) / far, k: 1 / far };
  }
  private fitTo(el: number, lift: number): Fit {
    const v = this.view!, e = this.eye({ yaw: 0, el }), { rows, first, lawn } = this, end = first + (rows - 1) * GAP, w = this.box.clientWidth, h = this.box.clientHeight, dpr = this.canvas.width / (w * (1 + 2 * SIDE));
    const on = (r: number, a: number, y: number) => this.project(e, Math.sin(a) * r, y, Math.cos(a) * r), rim = (a: number, y: number) => this.project(e, Math.sin(a) * lawn.r, y, lawn.z + Math.cos(a) * lawn.r * .86), top = (rows - 1) * RISE * lift;
    const heads = this.seats.map(q => this.project(e, q.x, (v.open ? q.y : q.y * lift) + 1.3 * lift, q.z));
    const frame = v.open ? [...Array.from({ length: 16 }, (_, i) => rim(i / 8 * Math.PI, 0)), rim(Math.PI, -.5), ...heads, this.project(e, 0, lawn.r * .4 * lift, lawn.z + lawn.r * .86)] : [on(end + GAP / 2, HALF, top), on(end + GAP / 2, -HALF, top), on(end + GAP / 2, 0, top), on(first - GAP / 2, HALF, FOOT * lift), on(first - GAP / 2, 0, FOOT * lift), this.project(e, 0, FOOT, first * .42 - .6), ...heads];
    const x0 = Math.min(...frame.map(q => q.x)), x1 = Math.max(...frame.map(q => q.x)), y0 = Math.min(...frame.map(q => q.y)), y1 = Math.max(...frame.map(q => q.y)), scale = Math.min(w / (x1 - x0), h / (y1 - y0)) * dpr * .985;
    return { scale, ox: w * (.5 + SIDE) * dpr - (x0 + x1) / 2 * scale, oy: h * (1 + TOP) * dpr - y1 * scale };
  }

  private rebuild(): void {
    const { gl, view } = this, w = this.box.clientWidth, h = this.box.clientHeight; if (!gl || !view || !w || !h || !this.colors.seat) return;
    const dpr = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.round(w * (1 + 2 * SIDE) * dpr); this.canvas.height = Math.round(h * (1 + TOP + BOTTOM) * dpr);
    const { rows, first, lawn, colors: c } = this, depth = first + rows * GAP; this.rest.el = Math.atan2(depth * .78 + 3 - rows * (view.open ? .04 : RISE) * .4, depth * .95 + 5 + depth * .6);
    this.fits = { plan: this.fitTo(PLAN, 0), rest: this.fitTo(this.rest.el, 1) };
    const data: number[] = [], face = (points: [number, number, number, number][], color: Rgb) => { for (const i of [0, 1, 2, 0, 2, 3]) data.push(...points[i], ...color); };
    const on = (r: number, a: number, row: number, dark = 0): [number, number, number, number] => [Math.sin(a) * r, Math.cos(a) * r, row, dark];
    if (view.open) {
      const parts = 64, turn = Math.PI * 2 / parts, rim = (a: number, row: number): [number, number, number, number] => [Math.sin(a) * lawn.r, lawn.z + Math.cos(a) * lawn.r * .86, row, 0], middle: [number, number, number, number] = [0, lawn.z, 0, 0];
      for (let i = 0; i < parts; i++) { const a = i * turn, b = a + turn; if (Math.cos(a + turn / 2) < .3) face([rim(a, 0), rim(b, 0), rim(b, -2), rim(a, -2)], c['lawn-edge']); face([rim(a, 0), rim(b, 0), middle, middle], c.lawn); }
    } else for (let row = 0; row < rows; row++) {
      const inner = first + row * GAP - GAP / 2, outer = inner + GAP, parts = 36;
      for (const side of [-1, 1]) face([on(inner, HALF * side, row), on(outer, HALF * side, row), on(outer, HALF * side, -1), on(inner, HALF * side, -1)], c['step-side']);
      for (let i = 0; i < parts; i++) {
        const a = (i / parts * 2 - 1) * HALF, b = ((i + 1) / parts * 2 - 1) * HALF, light = .5 - .5 * Math.sin((a + b) / 2 * 1.6), dark = row < rows - 1 ? 1 : 0;          // the lamp stands on the left; a step is darker where the next one rises
        face([on(outer, a, row, dark), on(outer, b, row, dark), on(inner, b, row), on(inner, a, row)], c['step-top']);
        face([on(inner, a, row), on(inner, b, row), on(inner, b, row - 1, .5), on(inner, a, row - 1, .5)], mix(c['step-face'], c['step-top'], light * .45));
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); this.corners = data.length / 7;
    cancelAnimationFrame(this.frame); this.frame = 0; this.draw();
  }

  private pointAt(e: ReturnType<Hall['eye']>, fit: Fit, x: number, y: number, z: number): [number, number, number] { const p = this.project(e, x, y, z), dpr = this.canvas.width / (this.box.clientWidth * (1 + 2 * SIDE)); return [(p.x * fit.scale + fit.ox) / dpr - this.box.clientWidth * SIDE, (p.y * fit.scale + fit.oy) / dpr - this.box.clientHeight * TOP, p.k * fit.scale / dpr]; }
  private under(x: number, y: number): Seat | null { if (!this.fits) return null; const e = this.eye({ yaw: this.yaw.is, el: this.rest.el }); let best: Seat | null = null, near = 1e9; for (const q of this.seats) { const [a, b] = this.pointAt(e, this.fits.rest, q.x, q.y + .6, q.z), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = q; } } return best; }

  private wake(seconds = 0): void { this.until = Math.max(this.until, performance.now() / 1000 + seconds); if (!this.frame) { this.last = 0; this.frame = requestAnimationFrame(this.draw); } }

  private draw = (): void => {
    this.frame = 0; const { gl, view, fits, colors: c } = this; if (!gl || !view || !fits || !this.box.clientWidth) return;
    const now = performance.now() / 1000, dt = this.last ? Math.min(.05, now - this.last) : .016; this.last = now; let busy = now < this.until;
    const folded = clamp((now - this.fold.start) / (this.fold.time * 1.15)), k = this.fold.eye ? out(folded) : 1; if (this.fold.start !== Infinity && now < this.fold.start + this.fold.time * 1.5) busy = true;
    const yaw = this.yaw, pull = (yaw.to - yaw.is) * 120 - yaw.speed * 20; yaw.speed += pull * dt; yaw.is += yaw.speed * dt; if (Math.abs(yaw.to - yaw.is) > .0004 || Math.abs(yaw.speed) > .002) busy = true; else { yaw.is = yaw.to; yaw.speed = 0; }
    const e = this.eye({ yaw: yaw.is, el: PLAN + (this.rest.el - PLAN) * k }), fit: Fit = { scale: fits.plan.scale + (fits.rest.scale - fits.plan.scale) * k, ox: fits.plan.ox + (fits.rest.ox - fits.plan.ox) * k, oy: fits.plan.oy + (fits.rest.oy - fits.plan.oy) * k };

    const flats: number[] = [], solids: { far: number; d: number[] }[] = [], light = c.paper[0] > .5 ? .34 : .22, step = view.open ? .04 : RISE;
    const flat = (x: number, y: number, z: number, rx: number, rz: number, color: Rgb, a: number) => flats.push(x, y, z, rx, rz, ...color, a, FLAT);
    const lifts = Array.from({ length: 40 }, (_, row) => this.lift(Math.min(row, this.rows - 1), now)), whole = clamp(lifts[0]);
    if (view.open) for (const [a, r, big] of [[-.62, .84, 1.1], [.5, .86, 1.25], [-.95, .88, .8], [.12, .9, .85], [.86, .88, .95]]) {
      const x = Math.sin(a) * this.lawn.r * r, z = this.lawn.z + Math.cos(a) * this.lawn.r * .86 * r, s = big * this.lawn.r * .1 * (.8 + .2 * lifts[0]);
      flat(x, .02, z, s * 1.4, s * 1.1, c.shade, .25 * whole); solids.push({ far: 1 / this.project(e, x, 0, z).k, d: [x, s * 1.9, z, s * .72, s * 1.9, ...c.tree, whole, SOLID] });
    } else flat(0, FOOT - .02, this.first * .42, this.first * .62, .9, c.seat, whole);
    const seats: number[] = []; let coming = 0, sat = 0, way = 0;
    this.seats.forEach((q, i) => {
      const y = q.row * step * lifts[q.row]; if (!view.open) seats.push(q.x, y + .08, q.z, .3, .15, ...c.seat, 1, SOLID);
      const p = this.folk[i], end = p.start + p.time + (p.mode === 'walk' ? .26 : 0); if (now < end || now < p.turned + .42) busy = true;
      if (p.here && p.mode !== 'leave') { coming++; way += clamp((now - p.start) / p.time); if (now >= p.start + p.time) sat++; }
      if (!p.here && now >= end) return; const at = this.pose(i, now); if (at.alpha < .01) return;
      // near the pointer people look up; a wave lifts them for a moment
      let look = 0; if (this.pointer && p.here && k > .98) { const [a, b, size] = this.pointAt(e, fit, at.x, at.y + .6, at.z), d = Math.hypot(a - this.pointer[0], b - this.pointer[1]) / size; look = Math.exp(-d * d / 3.4) * .5; }
      if (Math.abs(look - p.lift) > .004) { p.lift += (look - p.lift) * (1 - Math.exp(-dt * 13)); busy = true; } else p.lift = look;
      const w = clamp((now - p.wave) / .46), wave = w > 0 && w < 1 ? Math.sin(w * Math.PI) : 0; if (now < p.wave + .46) busy = true;
      const up = p.lift + wave * .8, y1 = at.y + up, tall = (.92 + q.seed * .2) * at.tall * (1 + up * .1), s = at.size, body = this.tone(p, now), far = 1 / this.project(e, at.x, at.y, at.z).k, close = 1 - clamp(up) * .45;
      flat(at.x, Math.max(at.y - (p.mode === 'walk' && now < p.start + p.time ? .1 : 0), FOOT) + .03, at.z, .62, .5, c.shade, .3 * at.alpha * close);
      solids.push({ far, d: [at.x, y1 + .42 * tall * s, at.z, .4 * s, .47 * tall * s, ...body, at.alpha, SOLID] }, { far: far - .01, d: [at.x, y1 + 1.02 * tall * s, at.z, .29 * s, .3 * s, ...mix(body, [1, 1, 1], light), at.alpha, SOLID] });
    });
    solids.sort((a, b) => b.far - a.far); const data = new Float32Array([...flats, ...seats, ...solids.flatMap(q => q.d)]);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.programs.forEach((program, n) => {
      const u = (name: string) => gl.getUniformLocation(program, name); gl.useProgram(program); gl.bindVertexArray(this.arrays[n]);
      gl.uniform3f(u('eye'), ...e.at); gl.uniform4f(u('turn'), ...e.turn); gl.uniform3f(u('fit'), fit.scale, fit.ox, fit.oy); gl.uniform2f(u('size'), this.canvas.width, this.canvas.height);
      if (!n) { gl.uniform1fv(u('lift'), lifts); gl.uniform1f(u('rise'), step); gl.drawArrays(gl.TRIANGLES, 0, this.corners); return; }
      gl.uniform1f(u('night'), c.paper[0] < .5 ? 1 : 0); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[1]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 10);
    });

    if (this.count && this.fold.start !== Infinity) { const done = sat >= coming; this.count(done ? 1 : way / coming); if (done) this.count = null; }
    if (this.cheer && sat >= coming && !this.count) { this.cheer = 0; this.ripple(0, 0, now + this.cheerAfter); busy = true; }
    if (busy || this.count || this.cheer) this.frame = requestAnimationFrame(this.draw);          // nothing is drawn once everybody sits
  };
}
