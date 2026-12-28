// The turnout over days or hours as one brush line. The dark line is the expected number; the pale wash around it is the range that most of the confidence trials fell into, so an uncertain day looks wetter.
export interface InkPoint { mid: number; low: number; high: number }          // parts of the highest number of the page

const VERTEX = `#version 300 es
layout(location=0) in vec2 at; layout(location=1) in vec4 uv; layout(location=2) in float show;
uniform vec2 size; out vec2 p; out float seen; flat out int kind; out float half_;
void main() { seen = show; p = uv.xy; half_ = uv.z; kind = int(uv.w + .5); gl_Position = vec4(at / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 p; in float half_, seen; flat in int kind; uniform vec3 ink, mine, better; uniform float reach; out vec4 o;
float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 q) { return n(q) * .5 + n(q * 2.1 + 7.) * .3 + n(q * 4.3 + 3.) * .2; }
void main() {
  float s = p.x, a; vec3 c = ink;
  if (kind == 0) {                       // wash: pigment gathers at the edge, as in watercolour
    float y = p.y * half_, rough = (fbm(vec2(s * .035, sign(y) * 9.)) - .5) * min(half_ * .5, 12.), d = half_ + rough - abs(y);
    a = smoothstep(0., 5., d) * (.085 + .10 * exp(-d / 4.) + .06 * (fbm(vec2(s * .06, y * .06)) - .4));
    a *= smoothstep(0., 60., reach - s);
  } else if (kind == 1) {                // line: pressure, a torn edge and dry streaks
    float w = half_ * (.42 + .30 * fbm(vec2(s * .013, 2.)) + .10 * n(vec2(s * .12, 5.))), y = abs(p.y * half_), edge = (n(vec2(s * .45, p.y * 3.)) - .5) * 1.1;
    float dry = smoothstep(.60, .80, fbm(vec2(s * .035, p.y * 7. + 20.)) + .10 * n(vec2(s * .9, p.y * 30.)));
    a = smoothstep(.9, -.6, y - w + edge) * (1. - .55 * dry) * smoothstep(0., 24., reach - s);
  } else {                               // a dab for your day and for the better one
    float r = length(p) + (fbm(p * 2.2 + float(kind) * 4.) - .5) * .34; c = kind == 2 ? mine : better;
    a = smoothstep(.80, .66, r) * (.90 + .10 * fbm(p * 5.)); a *= step(half_, reach);
  }
  a = clamp(a, 0., 1.) * smoothstep(0., 1., seen); o = vec4(c * a, a);
}`;

/** A smooth line through all points that never swings above or below its neighbours: it must not promise a turnout nobody has worked out. */
const curve = (xs: number[], ys: number[]): ((x: number) => number) => {
  const n = xs.length; if (n === 1) return () => ys[0];
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i])), m = xs.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const w = xs[i + 1] - xs[i], t = Math.min(1, Math.max(0, (x - xs[i]) / w)), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * w * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * w * m[i + 1];
  };
};

const TIME = .9;                                       // seconds for the stroke
export class Ink {
  private canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext | null; private program: WebGLProgram | null = null;
  private box: HTMLElement | null = null; private points: (InkPoint | null)[] = [];
  private count = 0; private length = 0; private started = 0; private frame = 0;
  private resize = new ResizeObserver(() => this.rebuild());

  constructor() {
    this.canvas.className = 'ink'; this.canvas.setAttribute('aria-hidden', 'true');
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true }); if (!gl) return;
    const program = this.program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(program, s); }
    gl.linkProgram(program); gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Behind the columns of a chart, one point per column. Without WebGL the bars stay visible. */
  show(box: HTMLElement, points: (InkPoint | null)[]): void {
    if (!this.gl) return;
    this.box = box; this.points = points; box.classList.add('inked'); const room = parseFloat(getComputedStyle(box).getPropertyValue('--room')); box.style.setProperty('--tall', `${((room - 34) / Math.max(1, ...points.map(p => p?.high || 0))).toFixed(1)}px`);          // the wettest day still fits
    box.prepend(this.canvas); this.resize.disconnect(); this.resize.observe(box);
    this.started = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? -1e6 : performance.now(); this.rebuild();
  }

  rebuild(): void {
    const { gl, box } = this; if (!gl || !box?.isConnected) return; const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    const buttons = [...box.querySelectorAll<HTMLElement>('button')], tall = parseFloat(getComputedStyle(box).getPropertyValue('--tall')), first = buttons[0].firstElementChild as HTMLElement, floor = buttons[0].offsetTop + first.offsetHeight - 1;
    const xs = buttons.map(b => b.offsetLeft + b.offsetWidth / 2), y = (v: number) => floor - v * tall, data: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => data.push(...a, ...b, ...c, ...b, ...d, ...c);
    const runs: number[][] = []; this.points.forEach((p, i) => { if (!p) return; const last = runs.at(-1); if (last && last.at(-1) === i - 1) last.push(i); else runs.push([i]); });          // the hall is taken: the brush leaves the paper
    let s0 = 0;
    for (const kind of [0, 1]) {
      s0 = 0;
      for (const run of runs) {
        const px = run.map(i => xs[i]), at = (k: keyof InkPoint) => curve(px, run.map(i => y(this.points[i]![k]))), mid = at('mid'), low = at('low'), high = at('high'), over = kind ? 9 : 26, from = px[0] - over, to = px.at(-1)! + over, seen = (x: number) => kind ? 1 : Math.min(1, (x - from) / over, (to - x) / over);
        let s = s0, before: number[][] | null = null, lx = from, ly = mid(from);
        for (let x = from; ; x = Math.min(to, x + 3)) {
          const my = mid(x); s += Math.hypot(x - lx, my - ly); lx = x; ly = my; let pair: number[][];
          if (kind === 0) { const a = high(x), b = low(x), c = (a + b) / 2, half = Math.max(3, (b - a) / 2), out = half + 8; pair = [[x, c - out, s, -out / half, half, 0, seen(x)], [x, c + out, s, out / half, half, 0, seen(x)]]; }
          else { const slope = (mid(x + 1) - mid(x - 1)) / 2, l = Math.hypot(1, slope), half = 5.5; pair = [-1, 1].map(k => [x - k * slope / l * half * 1.5, my + k / l * half * 1.5, s, k * 1.5, half, 1, 1]); }
          if (before) quad(before[0], before[1], pair[0], pair[1]); before = pair; if (x >= to) break;
        }
        s0 = s;
      }
    }
    this.length = s0;
    buttons.forEach((b, i) => { const p = this.points[i], kind = b.classList.contains('me') ? 2 : b.classList.contains('fix') ? 3 : 0; if (!p || !kind) return; const r = 13, X = xs[i], Y = y(p.mid), when = (X - xs[0]) * s0 / Math.max(1, xs.at(-1)! - xs[0]); const v = (a: number, c: number) => [X + a * r, Y + c * r, a, c, when, kind, 1]; quad(v(-1, -1), v(1, -1), v(-1, 1), v(1, 1)); });
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); this.count = data.length / 7;
    gl.uniform2f(gl.getUniformLocation(this.program!, 'size'), w, h);
    const probe = document.createElement('i'); probe.style.setProperty('transition', 'none', 'important'); box.parentElement!.append(probe);
    for (const [name, token] of [['ink', 'ink'], ['mine', 'mark-event'], ['better', 'mark-gain']]) { probe.style.color = `var(--${token})`; const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number); gl.uniform3f(gl.getUniformLocation(this.program!, name), r / 255, g / 255, b / 255); }
    probe.remove(); cancelAnimationFrame(this.frame); this.draw();
  }
  private draw = (): void => {
    const { gl } = this; if (!gl) return; const t = Math.min(1, (performance.now() - this.started) / 1000 / TIME), k = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    gl.uniform1f(gl.getUniformLocation(this.program!, 'reach'), k * (this.length + 70)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, this.count);
    if (t < 1) this.frame = requestAnimationFrame(this.draw);
  };
}
