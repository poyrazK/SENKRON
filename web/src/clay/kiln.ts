// The kiln: every button, switch, dish and bead of the site is a small 3D form in porcelain or celadon, drawn by three.js.
// One renderer serves them all. It draws a form only when its state changes and copies it into the control's own canvas, so that it scrolls with the page and costs nothing at rest.
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';

export const KEY = 0, DISH = 1, SWITCH = 2, BEAD = 3;
export type Tone = 'porcelain' | 'celadon' | 'persimmon';
/** What a form looks like when nothing moves. */
export interface Form { kind: number; tone: Tone; round: number; held: number; on: number; slot: [number, number] | null; glyph: number; turn: number }
const PAD = 16, HEIGHT = 6, TILT = .5;
/** How far the top of a key goes down on the screen when it is pressed all the way. */
export const TRAVEL = HEIGHT * .62 * TILT;

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
const TONES: Record<Tone, [Rgb, Rgb]> = { porcelain: [hex('#FDFCF8'), hex('#33405A')], celadon: [hex('#417060'), hex('#93C4B1')], persimmon: [hex('#C2452B'), hex('#E2694C')] };
const FLOOR: [Rgb, Rgb] = [hex('#F4F1EA'), hex('#151C29')], PAPER: [Rgb, Rgb] = [hex('#F4F3EE'), hex('#1B2230')], INK: [Rgb, Rgb] = [hex('#20241F'), hex('#E9ECE8')];

const VERT = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
precision highp float;
uniform vec2 uCanvas, uBox, uPtr, uSlot; uniform float uScale, uRound, uPress, uHover, uOn, uGlyph, uTurn, uDark, uHasSlot; uniform vec3 uTone, uFloor, uPaper, uInk;
#if KIND == 2
#define KIND_SLOPE 4.4
#else
#define KIND_SLOPE 3.4
#endif
const float PAD = ${PAD.toFixed(1)}, TOP = ${HEIGHT.toFixed(1)}, TILT = ${TILT.toFixed(2)};
float flat2(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float slab(float d2, float z, float lo, float hi, float e) { float m = .5 * (lo + hi), h = .5 * (hi - lo); vec2 w = vec2(d2 + e, abs(z - m) - h + e); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - e; }
float line2(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
/* 1 plus that closes to a minus, 2 arrow left, 3 arrow right */
float glyph(vec2 p) {
  if (uGlyph < .5) return 99.;
  if (uGlyph < 1.5) { p = turn(uTurn * 3.14159) * p; float s = 5.2; return min(line2(p, vec2(-s, 0.), vec2(s, 0.)), line2(p, vec2(0., -s * (1. - uTurn)), vec2(0., s * (1. - uTurn) + .001))) - .95; }
  float f = uGlyph < 2.5 ? 1. : -1.; p.x *= f; return min(line2(p, vec2(2.2, 4.4), vec2(-2.2, 0.)), line2(p, vec2(-2.2, 0.), vec2(2.2, -4.4))) - .95;
}
float high() { return TOP * (1. - .62 * uPress) + uHover * .9; }
/* x: distance, y: what it is (0 body, 1 floor and rim of a dish, 2 bead) */
vec2 key(vec3 p, vec2 at, vec2 b, float r, float lo, float hi) {
  float d2 = flat2(p.xy - at, b, r), inner = smoothstep(-1., -16., d2);
  p.z += .4 * inner + uPress * 1.5 * exp(-dot(p.xy - uPtr, p.xy - uPtr) / 500.) * smoothstep(0., -6., d2);
  float d = slab(d2, p.z, lo, hi, KIND == 0 ? 2.8 : 1.9), g = glyph(p.xy - at); if (g < 40.) d = max(d, -max(g, hi - 1.7 - p.z)); return vec2(d, 0.);
}
vec2 field(vec3 p) {
  vec2 b = .5 * uBox;
#if KIND == 0
  return key(p, vec2(0.), b, uRound, -3., high());
#elif KIND == 3
  return vec2(length((p - vec3(0., 0., b.y - 1.)) * vec3(1., 1.118, 1.)) - b.y + 1., 2.);
#else
  float d2 = flat2(p.xy, b - 1., uRound), deep = KIND == 2 ? 3.4 : 1.7, rim = .35 * exp(-d2 * d2 / 6.), earth = p.z - rim + (deep + rim) * smoothstep(.6, -KIND_SLOPE, d2); earth *= .72; vec2 r = vec2(earth, 1.);
#if KIND == 2
  { float R = b.y - 3.4, x = mix(-1., 1., uOn) * (b.x - b.y), s = length((p - vec3(x, 0., R - deep + .2)) * vec3(1., 1.118, 1.)) - R; if (s < r.x) r = vec2(s, 2.); }
#else
  if (uHasSlot > .5) { vec2 k = key(p, vec2(uSlot.x, 0.), vec2(uSlot.y, b.y - 4.), uRound - 3., -deep, 2.6 - 1.6 * uPress); if (k.x < r.x) r = k; }
#endif
  return r;
#endif
}
vec3 normalAt(vec3 p) { vec3 n = vec3(0.); for (int i = 0; i < 4; i++) { vec3 e = i == 0 ? vec3(1., -1., -1.) : i == 1 ? vec3(-1., -1., 1.) : i == 2 ? vec3(-1., 1., -1.) : vec3(1.); n += e * field(p + e * .35).x; } return normalize(n); }
float shade(vec3 p, vec3 l) { float r = 1., t = 1.2; for (int i = 0; i < 14; i++) { float h = field(p + l * t).x; r = min(r, .5 + 4.5 * h / t); if (r < .02 || t > 34.) break; t += clamp(h, .8, 5.); } return smoothstep(0., 1., r); }
float corner(vec3 p, vec3 n) { float o = 0., k = 1.; for (int i = 1; i <= 4; i++) { float h = float(i) * 1.7; o += (h - field(p + n * h).x) * k; k *= .62; } return clamp(1. - .15 * o, 0., 1.); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec2 px = gl_FragCoord.xy / uScale - .5 * uCanvas; float ref = KIND == 0 ? TOP : 0., low = KIND == 0 || KIND == 3 ? 0. : -9., t = 0.; vec3 d = normalize(vec3(0., TILT, -1.)), o = vec3(px, ref) - d * ((24. - ref) / -d.z), p = o; vec2 h = vec2(1., 0.); bool hit = false;
  for (int i = 0; i < 48; i++) { p = o + d * t; h = field(p); if (h.x < .04) { hit = true; break; } if (p.z < low) break; t += h.x * .92; }
  vec3 l = normalize(vec3(-.42, .62, .95)); l = normalize(l + uHover * .012 * vec3(clamp(uPtr - px, -60., 60.), 0.));
  float night = uDark; vec4 res = vec4(0.);
#if KIND == 1 || KIND == 2
  if (!hit) { gl_FragColor = res; return; }
#endif
  vec3 n = vec3(0., 0., 1.); if (hit) n = normalAt(p); else p = o + d * (o.z / -d.z);          /* the paper: only the shadow is drawn on it */
  float s = shade(p + n * .3, l), c = corner(p, n);
#if KIND == 0 || KIND == 3
  if (!hit) {
    float a = clamp((1. - s) * .13 + (1. - c) * .2, 0., 1.) * (1. + 1.1 * night), edge = KIND == 0 ? flat2(p.xy, .5 * uBox, uRound) : length(p.xy) - .5 * uBox.y; a *= smoothstep(PAD - 1., 3., edge);
    gl_FragColor = vec4(mix(vec3(.21, .19, .13), vec3(.01, .015, .03), night) * a, a); return;
  }
#endif
  vec3 v = -d, base = uTone; float alpha = 1., gloss = 1.;
#if KIND == 1 || KIND == 2
  if (h.y > .5 && h.y < 1.5) {
    float e = flat2(p.xy, .5 * uBox - 1., uRound), in2 = smoothstep(.4, -1.6, e); base = mix(uPaper, uFloor, in2); if (KIND == 2) base = mix(base, uTone, in2 * smoothstep(.25, .75, uOn)); alpha = 1. - smoothstep(-.2, 3.2, e); gloss = .35 * in2;
  } else if (KIND == 2) base = mix(vec3(.985, .975, .95), vec3(.88, .91, .93), night);
#endif
  base = lin(base);
#if KIND == 0
  float g = glyph(p.xy); base = mix(base, base * 1.35 + .02, smoothstep(.96, .55, n.z) * .5); if (g < 1.) base = mix(lin(uInk), base, smoothstep(-.5, .5, g) * .9 + .1);          /* glaze runs thin over an edge */
#endif
  float lit = max(dot(n, l), 0.), sky = .5 + .5 * dot(n, normalize(vec3(-.1, .5, .8)));
  vec3 warm = mix(vec3(1., .965, .90), vec3(.8, .9, 1.), night), dim = mix(warm * mix(.60, .42, night), vec3(1.), s), nook = mix(warm * mix(.66, .5, night), vec3(1.), c);
  vec3 col = base * (lit * .55 * dim + (.38 + .18 * sky) * nook), q = reflect(d, n), hv = normalize(l + v); float f = .03 + .5 * pow(1. - max(dot(n, v), 0.), 4.), wnd = smoothstep(.72, .98, dot(q, normalize(vec3(-.35, .5, .8)))) * smoothstep(1., .55, n.z), nh = max(dot(n, hv), 0.);
  col += gloss * (s * (.34 * pow(nh, 90.) * smoothstep(1., .985, n.z) + .035 * pow(nh, 12.)) + .16 * wnd + f * .12) * mix(vec3(1.), vec3(.42, .56, .8), night);
  if (h.y < .5) col += uHover * .035 * exp(-dot(p.xy - uPtr, p.xy - uPtr) / 900.);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; gl_FragColor = vec4((pow(clamp(col, 0., 1.), vec3(1. / 2.2)) + grain * .008) * alpha, alpha);
}`;

interface Spring { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c });
const step = (s: Spring, dt: number): boolean => { for (let t = dt; t > 0; t -= .004) { const h = Math.min(.004, t); s.v += ((s.to - s.x) * s.k - s.v * s.c) * h; s.x += s.v * h; } if (Math.abs(s.to - s.x) < .002 * Math.max(1, Math.abs(s.to)) && Math.abs(s.v) < .02 * Math.max(1, Math.abs(s.to))) { s.x = s.to; s.v = 0; return false; } return true; };

/** One control and its form. */
export class Piece {
  readonly canvas = document.createElement('canvas'); private pen = this.canvas.getContext('2d')!;
  private press = spring(0, 900, 44); private hover = spring(0, 420, 40); private on = spring(0, 520, 32); private x = spring(0, 420, 34); private w = spring(0, 420, 38); private turn = spring(0, 420, 34);
  private down = false; private over = false; private fresh = true; private px = 0; private py = 0; private wide = 0; private tall = 0; seen = false; dirty = true;
  constructor(readonly host: HTMLElement, private read: () => Form, private kiln: Kiln) { this.canvas.className = 'form3'; this.canvas.setAttribute('aria-hidden', 'true'); this.canvas.dataset.extra = ''; host.append(this.canvas); }
  /** The control says what it is now: the form goes there. */
  update(jump = false): void { const f = this.read(); this.press.to = this.down ? 1 : f.held; this.on.to = f.on; this.turn.to = f.turn; this.hover.to = this.over && !this.down ? 1 : 0; if (f.slot) { [this.x.to, this.w.to] = f.slot; if (this.w.x === 0) jump = true; } if (jump || this.fresh || this.kiln.calm()) for (const s of this.springs()) { if (this.fresh && s === this.hover) continue; s.x = s.to; s.v = 0; } this.fresh = false; this.dirty = true; this.kiln.wake(this); }
  hold(down: boolean): void { if (down !== this.down) { this.down = down; this.press.c = down ? 56 : 30; this.update(); } }
  point(over: boolean, x = 0, y = 0): void { if (over) { const b = this.host.getBoundingClientRect(); this.px = x - b.left - b.width / 2; this.py = b.top + b.height / 2 - y; this.dirty = true; } if (over !== this.over || over) { this.over = over; this.hover.to = over && !this.down ? 1 : 0; this.kiln.wake(this); } }
  private springs(): Spring[] { return [this.press, this.hover, this.on, this.x, this.w, this.turn]; }
  /** Moves on by so many seconds. False = it rests. */
  tick(dt: number): boolean { let moving = false; for (const s of this.springs()) moving = step(s, dt) || moving; if (moving) this.dirty = true; return moving; }
  draw(): void {
    this.dirty = false; const w = this.host.offsetWidth, h = this.host.offsetHeight; if (!w || !h) return; const f = this.read(), r = this.kiln.ratio, W = w + 2 * PAD, H = h + 2 * PAD, cw = Math.ceil(W * r), ch = Math.ceil(H * r);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; } if (this.wide !== w || this.tall !== h) { this.wide = w; this.tall = h; this.canvas.style.cssText = `left:${-PAD - this.host.clientLeft}px;top:${-PAD - this.host.clientTop}px;width:${W}px;height:${H}px`; }
    const at = this.springs().map(s => +s.x.toFixed(3)), rest = this.springs().every(s => s.x === s.to) && !this.over && !this.down;
    this.kiln.bake(this.pen, cw, ch, W, H, w, h, f, at, this.px, this.py, rest, this.kiln.darkAt(this.host)); this.host.classList.add('made');
    if (f.kind === KEY) { const y = this.press.x * TRAVEL - this.hover.x * .45; this.host.style.setProperty('--sink', y.toFixed(2) + 'px'); }
  }
  remove(): void { this.canvas.remove(); this.host.classList.remove('made'); this.host.style.removeProperty('--sink'); }
}

export class Kiln {
  private forms: ShaderMaterial[] = []; private mesh = new Mesh(new PlaneGeometry(2, 2)); private gl = new WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }); private scene = new Scene(); private eye = new OrthographicCamera(); private size = [0, 0];
  private u = { uCanvas: { value: new Vector2() }, uBox: { value: new Vector2() }, uPtr: { value: new Vector2() }, uSlot: { value: new Vector2() }, uScale: { value: 1 }, uRound: { value: 0 }, uPress: { value: 0 }, uHover: { value: 0 }, uOn: { value: 0 }, uGlyph: { value: 0 }, uTurn: { value: 0 }, uDark: { value: 0 }, uHasSlot: { value: 0 }, uTone: { value: new Vector3() }, uFloor: { value: new Vector3() }, uPaper: { value: new Vector3() }, uInk: { value: new Vector3() } };
  private shelf = new Map<string, HTMLCanvasElement>(); private awake = new Set<Piece>(); private frame = 0; private last = 0; ratio = 1; dark = 0; drawn = 0; lost = false;
  constructor(readonly calm: () => boolean, private gone: () => void) {
    this.gl.setPixelRatio(1); this.gl.autoClear = false; this.gl.setClearColor(0, 0);
    this.forms = [KEY, DISH, SWITCH, BEAD].map(KIND => new ShaderMaterial({ defines: { KIND }, vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.gl.debug.onShaderError = () => { this.lost = true; };
    this.gl.domElement.addEventListener('webglcontextlost', () => { this.lost = true; this.gone(); });
  }
  /** Translates the shaders without holding up the page. False = this computer cannot draw them. */
  async ready(): Promise<boolean> { for (const m of this.forms) { this.mesh.material = m; await this.gl.compileAsync(this.scene, this.eye); } this.gl.setSize(4, 4, false); for (const m of this.forms) { this.mesh.material = m; this.gl.render(this.scene, this.eye); } return !this.lost && !this.gl.getContext().isContextLost(); }
  light(dark: boolean): void { this.dark = dark ? 1 : 0; this.ratio = Math.min(2, Math.max(1, devicePixelRatio || 1)); }
  /** Day or night where this control stands: the live campus keeps its own hour, whatever the theme of the page is. */
  darkAt(host: HTMLElement): number { const s = getComputedStyle(host).colorScheme; return s === 'dark' ? 1 : s === 'light' ? 0 : this.dark; }
  wake(p: Piece): void { this.awake.add(p); if (!this.frame && !this.lost) { this.last = performance.now(); this.frame = requestAnimationFrame(this.turn); } }
  /** Pieces that have just been put on the page are drawn before the page is painted, so that nothing flickers. */
  now(list: Piece[]): void { for (const p of list) if (p.seen && p.dirty && !this.lost) p.draw(); }
  private turn = (t: number): void => {
    this.frame = 0; const dt = Math.min(.05, (t - this.last) / 1000), end = performance.now() + 9; this.last = t; let more = false;
    for (const p of this.awake) { if (!p.host.isConnected) { this.awake.delete(p); continue; } const moving = p.tick(dt); if (!p.seen) { if (!moving) this.awake.delete(p); continue; } if (p.dirty) { if (performance.now() > end) { more = true; continue; } p.draw(); } if (moving) more = true; else this.awake.delete(p); }
    if (more) this.frame = requestAnimationFrame(this.turn);
  };
  bake(pen: CanvasRenderingContext2D, cw: number, ch: number, W: number, H: number, w: number, h: number, f: Form, [press, hover, on, x, half, turn]: number[], px: number, py: number, rest: boolean, dark: number): void {
    const key = rest ? [f.kind, f.tone, f.round, w, h, press, on, x, half, turn, f.glyph, dark, this.ratio].join() : '', kept = rest && this.shelf.get(key); pen.clearRect(0, 0, cw, ch); if (kept) { pen.drawImage(kept, 0, 0); return; }
    const fine = this.ratio > 1.4 ? 1.5 : 2, gw = Math.ceil(cw * fine), gh = Math.ceil(ch * fine);          // drawn larger than it is shown, for smooth edges
    if (gw > this.size[0] || gh > this.size[1]) { this.size = [Math.max(gw, this.size[0]), Math.max(gh, this.size[1])]; this.gl.setSize(this.size[0], this.size[1], false); }
    const u = this.u; u.uCanvas.value.set(W, H); u.uBox.value.set(w, h); u.uPtr.value.set(px, py); u.uSlot.value.set(x, half); u.uScale.value = this.ratio * fine; this.mesh.material = this.forms[f.kind]; u.uRound.value = Math.min(f.round, h / 2, w / 2); u.uPress.value = press; u.uHover.value = hover; u.uOn.value = on; u.uGlyph.value = f.glyph; u.uTurn.value = turn; u.uHasSlot.value = f.slot ? 1 : 0; u.uTone.value.set(...TONES[f.tone][dark]); u.uDark.value = dark; for (const [k, c] of [['uFloor', FLOOR], ['uPaper', PAPER], ['uInk', INK]] as const) u[k].value.set(...c[dark]);
    this.gl.setViewport(0, 0, gw, gh); this.gl.setScissor(0, 0, gw, gh); this.gl.setScissorTest(true); this.gl.clear(); this.gl.render(this.scene, this.eye); pen.imageSmoothingQuality = 'high'; pen.drawImage(this.gl.domElement, 0, this.size[1] - gh, gw, gh, 0, 0, cw, ch); this.drawn++;
    if (rest) { if (this.shelf.size > 160) this.shelf.clear(); const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d')!.drawImage(pen.canvas, 0, 0); this.shelf.set(key, c); }
  }
}
