// The whole campus as a paper model of soft splats. It is built once; the sun, the night, the windows, the snow and the opening are all worked out on the graphics card.
import * as T from 'three';
import { ExtSplats, SparkRenderer, SplatMesh, dyno } from '@sparkjsdev/spark';
import type { Any } from '../core/types';
import { MAP, areaOf, inside, ownOf, placeAt, shapes, skyAt, type Hit, type Look, type Scene, type Stage } from './stage';

type Rgb = [number, number, number];
const S = .01, CX = 1900, CY = 1500, X = (x: number) => (x - CX) * S, Z = (y: number) => (y - CY) * S;          // 1 unit = 100 m
const FOV = 24, WIDE = 2900, NEAR_IN = 14, FAR_OUT = 21.5, FIGURES = 9000;
const DAY = { wall: [.90, .885, .85] as Rgb, roof: [.955, .945, .92] as Rgb, win: [.60, .67, .665] as Rgb, tree: [.49, .63, .53] as Rgb, snow: [.99, .992, .99] as Rgb };
/** How fine the model is, and how sharp. The first that keeps up is used. */
const LEVELS = [{ step: 1.75, focus: true }, { step: 2.35, focus: true }, { step: 3.3, focus: false }];
const KIND = { wall: 0, window: 1, roof: 2, tree: 3 };

const LIGHT = `
uniform highp sampler2D uKinds; uniform sampler2D uLamps; uniform vec4 uHour; uniform vec3 uSun; uniform vec3 uSky; uniform vec4 uAir; uniform vec2 uRise;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void light(inout Gsplat g) {
  vec4 k = texelFetch(uKinds, ivec2(g.index & 2047, g.index >> 11), 0) * 255.; int kind = int(k.r + .5); float seed = k.g / 255.; int b = int(k.b + k.a * 256. + .5);
  vec4 lamp = texelFetch(uLamps, ivec2(b, 0), 0); float dark = uHour.x, snow = uHour.y, warm = uHour.z; vec3 c = g.rgba.rgb;
  if (kind == ${KIND.roof}) c = mix(c, vec3(${DAY.snow.join()}), snow); else if (kind == ${KIND.tree}) c = mix(c, vec3(${DAY.snow.join()}), snow * step(seed, .30) * .85);
  float full = lamp.g; if (kind < ${KIND.tree}) c = mix(c, vec3(.43, .67, .57), full * (1. - dark) * (kind == ${KIND.roof} ? .52 : .72)); c = mix(c, vec3(.86, .36, .24), kind < ${KIND.tree} ? lamp.b * .62 : 0.);
  float sun = max(0., dot(spin(g.quaternion, vec3(0., 0., 1.)), uSun)); c *= (.80 + .24 * sun) * (.975 + .05 * seed) * min(1., .84 + g.center.y * 1.1); c *= mix(vec3(1.), vec3(1.05, .965, .86), warm * sun);
  c *= mix(vec3(1.), vec3(.32, .365, .455), dark) + vec3(.075, .03, .035) * 4. * dark * (1. - dark); if (kind < ${KIND.tree}) c = mix(c, vec3(.98, .70, .37), (full + lamp.b * .6) * dark * (kind == ${KIND.roof} ? .34 : .46));
  float on = kind == ${KIND.window} ? smoothstep(seed - .03, seed + .03, lamp.r) : 0.; c = mix(c, mix(vec3(.98, .83, .50), vec3(1., .79, .43), dark), on * (.42 + .58 * dark)); g.scales *= 1. + on * dark * .35;
  float far = length(g.center.xz - uAir.yz); c = mix(c, uSky, uAir.x * smoothstep(3., 13., far));
  float r = length(g.center.xz - vec2(2., 0.)), late = r * .055 + seed * .35, t = clamp((uRise.x - late) / .75, 0., 1.), e = 1. - pow(1. - t, 3.);
  g.center += (1. - e) * vec3(sin(seed * 40. + r) * .9, .5 + seed * 2.6, cos(seed * 57. + r) * .9); g.scales *= .35 + .65 * e; g.rgba = vec4(clamp(c, 0., 1.), g.rgba.a * smoothstep(0., .35, t));
}`;

export class Campus implements Stage {
  readonly el = document.createElement('div'); readonly flat = false;
  stats: Record<string, number> = { splats: 0, build: 0, figures: 0, crowd: 0, level: 1, fps: 0, dpr: 1 };
  private renderer: T.WebGLRenderer; private scene = new T.Scene(); private camera = new T.PerspectiveCamera(FOV, 2, .1, 120); private spark: SparkRenderer; private town: SplatMesh | null = null; private people: SplatMesh; private used = 0;
  private ground: T.Mesh; private flakes: T.Points; private way: T.Mesh;
  private lamps = new Float32Array(MAP.buildings.length * 4); private lampMap: T.DataTexture;
  private u: Record<string, { value: Any }>; private lastLight = ''; private wayKey: Any = null;
  private is: Required<Look> = { x: 1960, y: 1560, wide: WIDE, turn: .5 }; private to: Required<Look> = { ...this.is }; private born = -1e9; private until = 0; private last = 0;
  private level = 1; private dpr = Math.min(devicePixelRatio || 1, 1.25); private times: number[] = []; private tried = 0; private seen: { a: number; b: number; g: Any }[] = []; private from = 1; private size: [number, number] = [0, 0];

  constructor() {
    this.renderer = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' }); this.el.append(this.renderer.domElement); this.el.className = 'picture';
    try { const l = +(sessionStorage.getItem('kampus-nabzi-3b') ?? 1); if (l in LEVELS) this.level = l; } catch { /* no memory: start in the middle */ }
    if (innerWidth < 700 || (navigator.hardwareConcurrency || 8) < 4) this.level = 2;
    this.lampMap = new T.DataTexture(this.lamps, MAP.buildings.length, 1, T.RGBAFormat, T.FloatType); this.lampMap.needsUpdate = true;
    this.u = { uKinds: { value: null }, uLamps: { value: this.lampMap }, uHour: { value: new T.Vector4(0, 1, 0, 0) }, uSun: { value: new T.Vector3(0, 1, 0) }, uSky: { value: new T.Vector3(...skyAt(0, false)) }, uAir: { value: new T.Vector4(0, 0, 0, 0) }, uRise: { value: new T.Vector2(9, 0) } };
    this.spark = new SparkRenderer({ renderer: this.renderer, apertureAngle: LEVELS[this.level].focus ? .009 : 0, focalDistance: 30 }); this.scene.add(this.spark);
    this.ground = this.makeGround(); this.scene.add(this.ground); this.build();
    const c = new T.Vector3(0, -9, 0), s = new T.Vector3(.0001, .0001, .0001), q = new T.Quaternion(), col = new T.Color();
    this.people = new SplatMesh({ constructSplats: (sp: Any) => { for (let i = 0; i < FIGURES * 2; i++) sp.pushSplat(c, s, q, 0, col); } }); this.people.frustumCulled = false; this.scene.add(this.people);
    const flake = new Float32Array(2600 * 3); for (let i = 0; i < flake.length; i++) flake[i] = Math.random(); const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(flake, 3));
    this.flakes = new T.Points(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, mid: { value: new T.Vector3() }, span: { value: 1 }, dark: this.u.uHour, px: { value: 1 } },
      vertexShader: 'uniform float t, span, px; uniform vec3 mid; varying float a; void main() { vec3 p = position; float s = fract(p.x * 91.7); p.y = fract(p.y - t * (.10 + .08 * s)); p.x = fract(p.x + t * .045 + sin(t * .7 + s * 40.) * .012); vec3 w = mid + (p - vec3(.5, 0., .5)) * vec3(span, span * .5, span); vec4 v = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * v; a = smoothstep(0., .08, p.y) * smoothstep(1., .85, p.y) * (.55 + .45 * s); gl_PointSize = px * (2. + 4. * s); }',
      fragmentShader: 'uniform vec4 dark; varying float a; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1.), vec3(.86, .90, 1.), dark.x), a * smoothstep(1., .3, r)); }' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 9; this.flakes.visible = false; this.scene.add(this.flakes);
    this.way = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ side: T.DoubleSide, fragmentShader: 'void main() { gl_FragColor = vec4(.80, .33, .20, 1.); }' })); this.way.visible = false; this.way.frustumCulled = false; this.scene.add(this.way);
  }

  /* ---------- the model ---------- */
  private build(): void {
    const began = performance.now(), step = LEVELS[this.level].step, B: number[][] = MAP.buildings, most = Math.ceil(1.62e6 / step ** 2 + 170000), raw = new ExtSplats({ maxSplats: most }); raw.ensureSplats(most); const rows = Math.ceil(most / 2048) + 1, kinds = new Uint8Array(2048 * rows * 4);
    let seed = 7, count = 0; const R = () => { seed = seed * 1664525 + 1013904223 | 0; return (seed >>> 0) / 4294967296; };
    const c = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), col = new T.Color(), up = new T.Vector3(0, 0, 1), n = new T.Vector3();
    const put = (x: number, h: number, y: number, nx: number, ny: number, nz: number, a: number, b: number, thick: number, rgb: Rgb, kind: number, lamp: number, id: number, o = 1) => {
      if (count >= most) return; const px = X(x), pz = Z(y), far = Math.hypot(px - 2, pz * 1.15), f = 1 - T.MathUtils.smoothstep(far, NEAR_IN - 1, FAR_OUT - 2); if (f < .03) return;
      n.set(nx, ny, nz).normalize(); q.setFromUnitVectors(up, n); s.set(a * S, b * S, thick * S); c.set(px, h * S, pz); col.setRGB(...rgb); raw.pushSplat(c, s, q, o * f, col); kinds.set([kind, Math.min(255, lamp * 255), id & 255, id >> 8], count * 4); count++;
    };
    B.forEach((p, id) => {
      const signed = areaOf(p), A = Math.abs(signed), H = A < 250 ? 5 : A < 900 ? 10 : 13 + R() * 5, sg = signed > 0 ? 1 : -1; let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
      for (let i = 0; i < p.length - 2; i += 2) {
        const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], L = Math.hypot(dx, dy); if (L < .5) continue; const nx = dy / L * sg, nz = -dx / L * sg, N = Math.max(1, Math.round(L / step)), up2 = Math.max(2, Math.round(H / step));
        for (let j = 0; j < N; j++) for (let l = 0; l < up2; l++) {
          const u = (j + .5) / N, y = (l + .5) / up2 * H, m = u * L, floor = y % 3.6 / 3.6, bay = m % 4.6, glass = A > 250 && y < H - 1 && floor > .24 && floor < .82 && bay > 1.1 && bay < 4.0, room = Math.abs(Math.sin(Math.floor(m / 4.6) * 12.98 + Math.floor(y / 3.6) * 78.2 + i * 3.7 + id) * 43758.5) % 1;
          put(p[i] + dx * u, y, p[i + 1] + dy * u, nx, 0, nz, step * .62, step * .62, .08, glass ? DAY.win : DAY.wall, glass ? KIND.window : KIND.wall, glass ? .02 + room * .96 : R(), id);
        }
      }
      for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (inside(p, x, y)) put(x, H + .25, y, (R() - .5) * .08, 1, (R() - .5) * .08, step * .72, step * .72, .3, DAY.roof, KIND.roof, R(), id);
    });
    const parts = this.level === 0 ? 30 : this.level === 1 ? 22 : 13, tree = (x: number, y: number) => { const h = 7 + R() * 7, tone = .9 + R() * .2; for (let i = 0; i < parts; i++) { const e = (i + .5) / parts, a = i * 2.39996, r = Math.sin(Math.PI * (.14 + e * .84)) * h * .21; put(x + Math.cos(a) * r, 1.2 + e * h, y + Math.sin(a) * r, Math.cos(a), .55, Math.sin(a), h * .105, h * .14, h * .05, DAY.tree.map(z => z * tone * (.92 + e * .16)) as Rgb, KIND.tree, R(), 0); } };
    const boxes = B.map(p => { let [a, b, d, e] = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); d = Math.min(d, p[i + 1]); e = Math.max(e, p[i + 1]); } return [a - 6, b + 6, d - 6, e + 6]; }), roads = this.roadMask();
    const free = (x: number, y: number) => !roads(x, y) && !boxes.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3]) && !MAP.fields.some((p: number[]) => inside(p, x, y));
    for (const p of MAP.greens) { let [a, b, d, e] = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); d = Math.min(d, p[i + 1]); e = Math.max(e, p[i + 1]); } for (let i = 0; i < (b - a) * (e - d) / 520; i++) { const x = a + R() * (b - a), y = d + R() * (e - d); if (inside(p, x, y) && free(x, y)) tree(x, y); } }
    for (let i = 0; i < 4600; i++) { const x = 200 + R() * 3300, y = R() * 2850; if (Math.sin(x * .006) + Math.cos(y * .007 + x * .003) > .5 && free(x, y)) tree(x, y); }

    if (this.town) { this.scene.remove(this.town); this.town.dispose(); (this.u.uKinds.value as T.DataTexture)?.dispose(); }
    const map = new T.DataTexture(kinds, 2048, rows, T.RGBAFormat, T.UnsignedByteType); map.needsUpdate = true; this.u.uKinds.value = map;
    const block = new dyno.Dyno({ inTypes: { gsplat: dyno.Gsplat }, outTypes: { gsplat: dyno.Gsplat }, generate: ({ inputs, outputs }: Any) => ({ globals: [LIGHT], statements: [`${outputs.gsplat} = ${inputs.gsplat};`, `light(${outputs.gsplat});`], uniforms: this.u }) } as Any);
    this.town = new SplatMesh({ extSplats: new ExtSplats({ extArrays: raw.extArrays, numSplats: raw.numSplats }), objectModifier: block as Any }); this.town.frustumCulled = false; this.scene.add(this.town); this.lastLight = '';
    Object.assign(this.stats, { splats: count, build: Math.round(performance.now() - began), level: this.level }); this.wake(900);
  }
  /** Where a tree must not stand. */
  private roadMask(): (x: number, y: number) => boolean {
    const k = .25, w = Math.ceil(MAP.w * k) + 60, h = Math.ceil(MAP.h * k) + 60, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true })!; g.lineCap = g.lineJoin = 'round'; g.scale(k, k);
    for (const [list, wide] of [[MAP.major, 26], [MAP.minor, 18], [MAP.foot, 13]]) { g.lineWidth = wide; g.beginPath(); for (const p of list) for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); }
    const d = g.getImageData(0, 0, w, h).data; return (x, y) => { const i = (Math.round(y * k) * w + Math.round(x * k)) * 4; return d[i + 3] > 20; };
  }

  /** Snow or grass, roads and a mask for the shadows, each drawn once. The sun moves the shadows in the shader. */
  private makeGround(): T.Mesh {
    const x0 = -250, y0 = -350, W = 4300, H = 3700, P = Math.min(4096, this.renderer.capabilities.maxTextureSize, innerWidth < 700 ? 2048 : 4096), k = P / W, draw = (pen: (g: OffscreenCanvasRenderingContext2D, path: (p: number[], close?: boolean) => void) => void, scale = 1) => { const cv = new OffscreenCanvas(Math.round(P * scale), Math.round(H * k * scale)), g = cv.getContext('2d')!; g.lineCap = g.lineJoin = 'round'; pen(g, (p, close) => { for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] - x0) * k * scale, (p[i + 1] - y0) * k * scale); if (close) g.closePath(); }); const t = new T.CanvasTexture(cv as Any); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; return t; };
    // red = roads, green = lawns and fields: the two grounds share one picture
    const land = draw((g, path) => { g.fillStyle = '#000'; g.fillRect(0, 0, 9999, 9999); g.beginPath(); for (const p of [...MAP.greens, ...MAP.fields]) path(p, true); g.fillStyle = '#0f0'; g.fill(); g.globalCompositeOperation = 'lighten'; for (const [list, wide, tone] of [[MAP.foot, 4, 190], [MAP.minor, 7.5, 235], [MAP.major, 14, 255]] as [number[][], number, number][]) { g.beginPath(); for (const p of list) path(p); g.strokeStyle = `rgb(${tone},0,0)`; g.lineWidth = wide * k; g.stroke(); } });
    const shade = draw((g, path) => { g.fillStyle = '#000'; g.fillRect(0, 0, 9999, 9999); g.filter = `blur(${2.2 * k * .5}px)`; g.beginPath(); for (const p of MAP.buildings) path(p, true); g.fillStyle = '#fff'; g.fill(); }, .5);
    const mesh = new T.Mesh(new T.PlaneGeometry(W * S, H * S), new T.ShaderMaterial({ uniforms: { land: { value: land }, shade: { value: shade }, hour: this.u.uHour, sun: this.u.uSun, sky: this.u.uSky, air: this.u.uAir, rise: this.u.uRise, size: { value: new T.Vector2(W * S, H * S) } },
      vertexShader: 'varying vec2 u; varying vec3 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D land, shade; uniform vec4 hour, air; uniform vec3 sun, sky; uniform vec2 size, rise; varying vec2 u; varying vec3 w;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
void main() {
  vec4 l = texture2D(land, u); float snow = hour.y, dark = hour.x;
  vec3 c = mix(mix(vec3(.885, .91, .855), vec3(.80, .872, .785), l.g), mix(vec3(.978, .982, .98), vec3(.945, .958, .952), l.g), snow); c = mix(c, mix(vec3(.955, .95, .925), vec3(.885, .892, .892), snow), l.r);
  // the shadow is the outline of the buildings, drawn out away from the sun
  vec2 away = -sun.xz / max(.22, sun.y) * .115; float s = 0., near = texture2D(shade, u).r; for (int i = 1; i <= 6; i++) { float f = float(i) / 6.; s = max(s, texture2D(shade, u - away * vec2(f, -f) / size).r * (1. - f * .35)); }
  float up = clamp((rise.x - length(w.xz - vec2(2., 0.)) * .055 - .3) / .8, 0., 1.); c *= 1. - up * (s * (.17 * (1. - dark) + .10) * smoothstep(-.02, .2, sun.y + dark) + near * .10) * vec3(1.05, .98, .84);
  c *= mix(vec3(1.), vec3(1.03, .985, .93), hour.z); c *= mix(vec3(1.), vec3(.185, .222, .295), dark) + vec3(.095, .04, .045) * 4. * dark * (1. - dark); c *= 1. - .10 * step(.01, air.x) * (1. - dark);
  c = mix(c, sky, air.x * smoothstep(3., 13., length(w.xz - air.yz)));
  float edge = smoothstep(${NEAR_IN.toFixed(1)}, ${FAR_OUT.toFixed(1)}, length((w.xz - vec2(2., 0.)) * vec2(1., 1.15))); edge = max(edge, smoothstep(.10, .0, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y)))); c = mix(c, sky, edge);
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) * .006, 1.);
}` })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(X(x0 + W / 2), 0, Z(y0 + H / 2)); return mesh;
  }

  /** The campus settles out of loose snow, from the middle outwards. */
  assemble(): void { this.born = performance.now(); }
  private wake(ms: number): void { this.until = Math.max(this.until, performance.now() + ms); }

  /* ---------- the camera ---------- */
  get at(): Look { return { ...this.to }; }
  look(to: Look, at = false): void { this.to = { ...this.to, ...to, x: Math.max(150, Math.min(3450, to.x)), y: Math.max(100, Math.min(2850, to.y)), wide: Math.max(170, Math.min(4200, to.wide)) }; if (at) this.is = { ...this.to }; this.wake(500); }
  pan(dx: number, dy: number, glide = false): void { const m = this.is.wide / Math.max(1, ...this.size), c = Math.cos(this.is.turn), s = Math.sin(this.is.turn), a = -dx * m, b = -dy * m / Math.sin(this.tilt()); this.look({ ...this.to, x: this.to.x + a * c + b * s, y: this.to.y - a * s + b * c }); if (!glide) Object.assign(this.is, { x: this.to.x, y: this.to.y }); }
  zoom(f: number, px?: number, py?: number): void { const before = px === undefined ? null : this.ground3(px, py!), wide = Math.max(170, Math.min(4200, this.to.wide / f)), k = wide / this.to.wide; this.look(before ? { ...this.to, wide, x: before.x + (this.to.x - before.x) * k, y: before.y + (this.to.y - before.y) * k } : { ...this.to, wide }); }
  turn(r: number): void { this.look({ ...this.to, turn: this.to.turn + r }); }
  /** Closer to the ground the eye sinks, so that a street feels like a street. */
  private tilt(): number { const k = Math.max(0, Math.min(1, Math.log(this.is.wide / 260) / Math.log(WIDE / 260))); return .44 + .23 * k; }
  private aim(): void {
    const { camera: c, is } = this, [w, h] = this.size, far = is.wide * S / (2 * Math.tan(FOV * Math.PI / 360) * Math.max(1, w / h)), el = this.tilt(), y = .06; c.aspect = w / h; const x = X(is.x), z = Z(is.y);
    c.position.set(x + Math.sin(is.turn) * Math.cos(el) * far, y + Math.sin(el) * far, z + Math.cos(is.turn) * Math.cos(el) * far); c.lookAt(x, y, z); c.near = far * .1; c.far = far + 45; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.from = far; (this.spark as Any).focalDistance = far;
  }
  project(x: number, y: number, up = 0): [number, number, number] { const v = new T.Vector3(X(x), up * S, Z(y)), far = v.distanceTo(this.camera.position); v.project(this.camera); const [w, h] = this.size; return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h, v.z > 1 ? 0 : h / (2 * far * Math.tan(FOV * Math.PI / 360)) * S]; }
  private ground3(px: number, py: number, up = 0): { x: number; y: number } | null { const [w, h] = this.size, r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / w * 2 - 1, 1 - py / h * 2), this.camera); const d = r.ray.direction, o = r.ray.origin; if (d.y > -.02) return null; const k = (up * S - o.y) / d.y; return { x: (o.x + d.x * k) / S + CX, y: (o.z + d.z * k) / S + CY }; }
  pick(px: number, py: number): Hit | null {
    let best = 1e9, g: Any = null; for (const q of this.seen) { const d = Math.hypot(q.a - px, q.b - py); if (d < best) { best = d; g = q.g; } }
    if (best < 10) return { g }; for (const up of [14, 9, 4, 0]) { const p = this.ground3(px, py, up), hit = p && placeAt(p.x, p.y); if (hit) return { place: hit }; } return best < 18 ? { g } : null;
  }

  /* ---------- one picture ---------- */
  draw(s: Scene, now: number): boolean {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return false; const dt = this.last ? Math.min(.1, (now - this.last) / 1000) : .016; this.last = now;
    if (this.size[0] !== w || this.size[1] !== h || this.stats.dpr !== this.dpr) { this.size = [w, h]; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); this.stats.dpr = this.dpr; this.wake(300); }
    // the camera glides to where it should be
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, k = still ? 1 : 1 - Math.exp(-dt * 5.5); let moving = false; for (const key of ['x', 'y', 'turn'] as const) { const d = this.to[key] - this.is[key]; this.is[key] += d * k; if (Math.abs(d) > (key === 'turn' ? .0008 : this.is.wide * .0006)) moving = true; } const z = Math.log(this.to.wide / this.is.wide); this.is.wide *= Math.exp(z * k); if (Math.abs(z) > .0008) moving = true; this.aim();
    this.light(s, now, still); this.figures(s, now); this.path(s);
    const rising = now - this.born < 3200 && !still; this.renderer.render(this.scene, this.camera); this.judge(now, dt);
    if (moving || rising) this.wake(450); return s.storm || now < this.until;
  }
  private light(s: Scene, now: number, still: boolean): void {
    const a = (s.t - 12.2) / 6 * 1.32, high = Math.cos(a), sun = this.u.uSun.value as T.Vector3; if (s.dark < .96) sun.set(-Math.sin(a), Math.max(.13, high) * .95, .32 + .3 * high).normalize(); else sun.set(-.45, .7, .5).normalize();
    const sky = skyAt(s.dark, s.storm), warm = Math.max(0, 1 - Math.abs(high - .16) / .42) * (1 - s.dark), rise = still ? 9 : (now - this.born) / 1000, storm = s.storm ? .72 : 0; this.u.uHour.value.set(s.dark, s.cold ? 1 : 0, warm, 0); this.u.uSky.value.set(...sky); this.u.uAir.value.set(storm, X(this.is.x), Z(this.is.y), 0); this.u.uRise.value.set(rise, 0);
    this.scene.background = new T.Color().setRGB(...sky, T.SRGBColorSpace);
    const l = this.lamps; for (let i = 0; i < l.length; i += 4) { l[i] = .3 * s.dark; l[i + 1] = 0; l[i + 2] = 0; } for (const p in shapes()) for (const i of ownOf(p)) l[i * 4] = 0;          // nobody inside: no light
    for (const [p, n] of s.full) for (const i of ownOf(p)) { l[i * 4] = Math.max(l[i * 4], Math.min(1, n * 1.15)); if (p[1] === ':') l[i * 4 + 2] = .2 + .5 * n; else l[i * 4 + 1] = n; }
    if (s.picked) for (const i of ownOf(s.picked)) l[i * 4 + 2] = 1; this.lampMap.needsUpdate = true;
    // the splats are worked out again only when their light has changed
    const key = [s.dark.toFixed(3), (s.t * 12 | 0), s.cold, storm && [this.is.x | 0, this.is.y | 0], s.picked, [...s.full.values()].map(n => (n * 40 | 0)).join()].join(); if (key !== this.lastLight || rise < 3.4) { this.lastLight = key; (this.town as Any)?.updateVersion(); this.wake(350); }
    this.flakes.visible = s.storm; if (s.storm) { const u = (this.flakes.material as T.ShaderMaterial).uniforms; u.t.value = now / 1000 % 1000; u.mid.value.set(X(this.is.x), 0, Z(this.is.y)); u.span.value = this.from * .8; u.px.value = this.dpr; }
  }
  /** Every walker of the simulation stands for five students, so five figures walk together. Each is a body and a head. */
  private figures(s: Scene, now: number): void {
    const began = performance.now(), sp = (this.people as Any).packedSplats, mid = this.people.position, c = new T.Vector3(), z = new T.Vector3(), q = new T.Quaternion(), col = new T.Color(), body: Record<string, Rgb> = s.dark > .5 ? { ders: [.25, .74, .60], ara: [.86, .68, .20], ev: [.66, .58, .96], etkinlik: [.93, .37, .25] } : { ders: [.09, .52, .42], ara: [.81, .60, .12], ev: [.42, .31, .70], etkinlik: [.75, .23, .14] }, pale: Rgb = mix([.70, .72, .70], [.30, .35, .42], s.dark);
    const px = 2 * this.from * Math.tan(FOV * Math.PI / 360) / this.size[1], r = Math.max(.0042, (devicePixelRatio >= 2 ? .74 : .92) * px), spread = Math.max(4.4, r / S * 3.1), night = 1 - .14 * s.dark; mid.set(X(this.is.x), 0, Z(this.is.y)); let i = 0; this.seen = [];          // near the eye the packed numbers are exact, so they are counted from there
    const one = (x: number, y: number, up: number, rgb: Rgb, size: number, a: number) => { if (i >= FIGURES) return; const wx = X(x) - mid.x, wz = Z(y) - mid.z; z.set(size, size * 1.55, size); c.set(wx, up + size * 2.4, wz); col.setRGB(rgb[0] * night, rgb[1] * night, rgb[2] * night); sp.setSplat(i * 2, c, z, q, a, col); z.setScalar(size * .74); c.y = up + size * 6.0; const t = .34; col.setRGB(rgb[0] + (1 - rgb[0]) * t, rgb[1] + (1 - rgb[1]) * t, rgb[2] + (1 - rgb[2]) * t); sp.setSplat(i * 2 + 1, c, z, q, a, col); i++; };
    for (const v of s.walkers) {
      const [a, b, m] = this.project(v.x, v.y, 1); if (!m || a < -40 || b < -40 || a > this.size[0] + 40 || b > this.size[1] + 40) continue; if (v.on) this.seen.push({ a, b, g: v.g }); const rgb = v.on ? body[v.why] : pale, size = v.on ? v.why === 'etkinlik' ? r * 1.15 : r : r * .8;
      for (let j = 0; j < 5; j++) { const n = Math.abs(Math.sin(v.g.i * 7.13 + j * 41.7) * 43758.5) % 1, n2 = n * 97.3 % 1, an = j * 2.39996 + n * 2, d = spread * Math.sqrt(j / 5 + .06); one(v.x + Math.cos(an) * d, v.y + Math.sin(an) * d, Math.abs(Math.sin(now * .0075 + n * 6 + n2)) * size * .9, rgb, size, v.on ? 1 : .55); }
    }
    for (const g of s.crowds) for (let j = 0; j < g.n; j++) { const an = j * 2.39996, d = Math.min(62, spread * .62 * Math.sqrt(g.n)) * Math.sqrt((j + .6) / g.n); one(g.x + Math.cos(an) * d, g.y + Math.sin(an) * d, 0, body.etkinlik, r, 1); }
    if (s.student) one(s.student.x, s.student.y, 0, [.80, .33, .20], r * 1.7, 1); this.stats.figures = i;
    c.set(0, -9, 0); z.setScalar(.0001); for (let j = i; j < this.used; j++) { sp.setSplat(j * 2, c, z, q, 0, col); sp.setSplat(j * 2 + 1, c, z, q, 0, col); } this.used = i; sp.needsUpdate = true; (this.people as Any).updateVersion(); this.stats.crowd = performance.now() - began;
  }
  private path(s: Scene): void {
    const way = s.student?.way; this.way.visible = !!way; if (!way) return; const wide = Math.max(1.3, this.is.wide / 900); if (this.wayKey === way[0] && Math.abs((this.way.userData.wide || 0) / wide - 1) < .15) return; this.wayKey = way[0]; this.way.userData.wide = wide; const p: number[] = [], [x, y] = way;
    for (let i = 0; i + 1 < x.length; i++) { const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], l = Math.hypot(dx, dy) || 1, a = -dy / l * wide, b = dx / l * wide, v = (X0: number, Y0: number) => p.push(X(X0), .012, Z(Y0)); v(x[i] + a, y[i] + b); v(x[i] - a, y[i] - b); v(x[i + 1] + a, y[i + 1] + b); v(x[i + 1] + a, y[i + 1] + b); v(x[i] - a, y[i] - b); v(x[i + 1] - a, y[i + 1] - b); }
    this.way.geometry.dispose(); this.way.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3));
  }
  /** Too slow: first less sharp, then coarser. Plenty of time left: sharper. */
  private judge(now: number, dt: number): void {
    if (dt > .3 || now - this.born < 3500 || document.hidden) { this.times = []; return; } this.times.push(dt); if (this.times.length < 70) return; const t = [...this.times].sort((a, b) => a - b)[35]; this.times = []; this.stats.fps = Math.round(1 / t); const top = Math.min(1.5, devicePixelRatio || 1);
    if (t > .024) { this.tried = 1; if (this.dpr > .85) this.dpr = Math.max(.8, this.dpr * .82); else if (this.level < 2) { this.level++; this.remember(); (this.spark as Any).apertureAngle = LEVELS[this.level].focus ? .009 : 0; this.build(); } }
    else if (t < .0175 && !this.tried && this.dpr < top) this.dpr = Math.min(top, this.dpr * 1.2);
  }
  private remember(): void { try { sessionStorage.setItem('kampus-nabzi-3b', String(this.level)); } catch { /* nothing to keep */ } }
  close(): void { this.renderer.setAnimationLoop(null); this.el.remove(); setTimeout(() => { this.town?.dispose(); this.people.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }, 1500); }          // the last sorting may still be waiting for the card
}
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k) as Rgb;
