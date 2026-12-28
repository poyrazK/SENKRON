// The real place of the event as a paper model of soft splats: the hall and its neighbours from the map, the light of the hour, the ground of the season, and the people who come, gathered at the door.
import * as T from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import type { Any } from '../core/types';

export interface PlaceView { id: string; lat: number; lon: number; open: boolean; cold: boolean; h: number; sunset: number; people: number; gain: number; per: number }
type Rgb = [number, number, number];
const MAP = (globalThis as Any).CAMPUS_MAP;
const U = .1;                                          // 1 unit = 10 m, measured from the hall, so that the packed splats are exact enough
const BODY = 26, HEAD = 16, EACH = BODY + HEAD, MOST = 130;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k) as Rgb;
const inside = (p: number[], x: number, y: number): boolean => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; };
const toSegment = (x: number, y: number, a: number, b: number, c: number, d: number): [number, number, number] => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0, X = a + t * (c - a), Y = b + t * (d - b); return [Math.hypot(x - X, y - Y), X, Y]; };
const eachEdge = (p: number[], f: (a: number, b: number, c: number, d: number) => void) => { for (let i = 0; i < p.length - 2; i += 2) f(p[i], p[i + 1], p[i + 2], p[i + 3]); };
const area = (p: number[]): number => { let a = 0; eachEdge(p, (x, y, X, Y) => { a += x * Y - X * y; }); return a / 2; };

interface Model { group: T.Group; key: string; door: [number, number]; look: T.Vector3; from: number; far: number; spots: [number, number][] }

export class Place {
  readonly box = document.createElement('div');
  private renderer: T.WebGLRenderer | null = null; private scene = new T.Scene(); private camera = new T.PerspectiveCamera(22, 2, .5, 200); private spark: SparkRenderer | null = null;
  private people: SplatMesh | null = null; private model: Model | null = null; private views: PlaceView[] = []; private labels: string[] = []; private which = 0;
  private until = 0; private frame = 0; private walk = 0; private was = 0; private turn = 0; private paper: Rgb = [1, 1, 1]; private night = false;
  private marks: { event: Rgb; gain: Rgb } = { event: [1, 0, 0], gain: [0, 1, 0] };
  private tabs = document.createElement('div'); private stage = document.createElement('div');
  /** For measuring: frames and milliseconds of the last animation. */
  stats = { splats: 0, build: 0, frames: 0, ms: 0 };

  constructor() {
    this.box.className = 'hall place'; this.stage.className = 'stage'; this.stage.setAttribute('role', 'img'); this.tabs.className = 'tabs'; this.tabs.setAttribute('role', 'group'); this.tabs.setAttribute('aria-label', 'Haritada gösterilen seçenek'); this.box.append(this.stage, this.tabs);
    this.tabs.addEventListener('click', e => { const i = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.i; if (i !== undefined && +i !== this.which) this.pick(+i); });
    try { this.renderer = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch { this.box.hidden = true; return; }
    this.stage.append(this.renderer.domElement);
    this.spark = new SparkRenderer({ renderer: this.renderer, apertureAngle: .012, focalDistance: 20 }); this.scene.add(this.spark);
    const c = new T.Vector3(0, -50, 0), s = new T.Vector3(.001, .001, .001), q = new T.Quaternion(), col = new T.Color();
    this.people = new SplatMesh({ constructSplats: (sp: Any) => { for (let i = 0; i < MOST * EACH; i++) sp.pushSplat(c, s, q, 0, col); } }); this.scene.add(this.people);
    new ResizeObserver(() => this.wake(300)).observe(this.stage);
    // drag sideways to walk around the hall
    let from: [number, number] | null = null; const el = this.stage;
    el.addEventListener('pointerdown', e => { from = [e.clientX, this.turn]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!from) return; this.turn = Math.max(-1.1, Math.min(1.1, from[1] - (e.clientX - from[0]) * .004)); this.wake(400); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { from = null; });
  }

  show(views: PlaceView[], names: string[], labels: string[]): void {
    this.views = views; this.labels = labels; this.model && (this.was = 0); this.turn = 0;
    this.tabs.innerHTML = names.map((n, i) => `<button type="button" data-i="${i}">${n}</button>`).join(''); this.tabs.hidden = names.length < 2;
    this.colors(); this.pick(0);
  }
  recolor(): void { this.colors(); if (this.model) { this.drop(); this.pick(this.which, true); } }

  private colors(): void {
    const probe = document.createElement('i'); probe.style.setProperty('transition', 'none', 'important'); document.body.append(probe); const read = (name: string): Rgb => { probe.style.color = `var(--${name})`; const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number); return [r / 255, g / 255, b / 255]; };
    this.paper = read('paper'); this.marks = { event: read('mark-event'), gain: read('mark-gain') }; probe.remove(); this.night = this.paper[0] < .5; this.scene.background = new T.Color().setRGB(...this.paper, T.SRGBColorSpace);
  }
  private drop(): void { this.model?.group.traverse((q: Any) => { q.dispose?.(); q.geometry?.dispose?.(); q.material?.uniforms?.m?.value?.dispose?.(); q.material?.dispose?.(); }); if (this.model) this.scene.remove(this.model.group); this.model = null; }

  private pick(i: number, still = false): void {
    this.which = i; for (const b of this.tabs.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.i === String(i))); this.stage.setAttribute('aria-label', this.labels[i]);
    const v = this.views[i], lit = v.h >= v.sunset - .25, key = [v.id, v.cold, lit, Math.round(v.h), this.night].join(); if (!this.renderer) return;
    const before = this.views[1 - i], samePlace = this.model?.key === key;
    if (!samePlace) { this.drop(); const t = performance.now(); this.model = this.build(v, key, lit); this.scene.add(this.model.group); this.stats.build = performance.now() - t; }
    // people who are there in both pictures stay where they are; only the others walk in
    this.was = samePlace && before && i === 1 ? before.people / v.per : samePlace && i === 0 ? 1e9 : 0;
    this.walk = still || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? -1e6 : performance.now(); this.stats.frames = this.stats.ms = 0; this.wake(2400);
  }

  /* ---------- the model ---------- */
  private build(v: PlaceView, key: string, lit: boolean): Model {
    let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const vx = (v.lon - MAP.lon0) * MAP.kx, vy = (MAP.lat1 - v.lat) * MAP.ky, night = this.night;
    const all: number[][] = MAP.buildings, dist = (p: number[]) => { if (inside(p, vx, vy)) return 0; let d = 1e9; eachEdge(p, (...e) => { d = Math.min(d, toSegment(vx, vy, ...e)[0]); }); return d; };
    const home = v.open ? null : all.map(p => ({ p, d: dist(p) })).filter(q => q.d < 60).sort((a, b) => a.d - b.d)[0]?.p || null;
    // the middle of the picture, and the way to the door: the nearest path to the hall
    let cx = vx, cy = vy, size = 40; if (home) { let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9]; eachEdge(home, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; size = Math.hypot(x1 - x0, y1 - y0) / 2; }
    const reach = 190 + size, near = all.filter(p => Math.hypot(p[0] - cx, p[1] - cy) < reach + 60), solid = (x: number, y: number) => near.some(p => inside(p, x, y));
    const roads: [number[], number][] = [[MAP.major, 15], [MAP.minor, 8], [MAP.foot, 4]].flatMap(([l, w]: Any) => l.map((p: number[]) => [p, w])), lanes: number[][] = [];
    for (const [p, w] of roads) eachEdge(p, (a, b, c, d) => { if (toSegment(cx, cy, a, b, c, d)[0] < reach) lanes.push([a, b, c, d, w]); });
    let door: [number, number] = [cx, cy];
    if (home) {
      let best = 1e9; for (const [a, b, c, d] of lanes) { const n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 6)); for (let i = 0; i <= n; i++) { const x = a + (c - a) * i / n, y = b + (d - b) * i / n; if (solid(x, y)) continue; eachEdge(home, (...e) => { const [m, X, Y] = toSegment(x, y, ...e); if (m < best) { best = m; door = [X, Y]; } }); } }
    }
    const X = (x: number) => (x - cx) * U, Z = (y: number) => (y - cy) * U;
    // the crowd in front of the door, never inside a wall
    let ox = door[0] - cx, oy = door[1] - cy; const ol = Math.hypot(ox, oy) || 1; ox /= ol; oy /= ol; if (!home) { ox = .2; oy = 1; }
    const spots: [number, number][] = []; for (let i = 0; spots.length < MOST && i < 6000; i++) { const r = 5.4 * Math.sqrt(i + .6), a = i * 2.39996, x = door[0] + (home ? ox * 13 : 0) + Math.cos(a) * r + (R() - .5) * 1.6, y = door[1] + (home ? oy * 13 : 0) + Math.sin(a) * r + (R() - .5) * 1.6; if (!solid(x, y) && !(home && near.some(p => { let c = 0; eachEdge(p, (...e) => { if (toSegment(x, y, ...e)[0] < 3) c = 1; }); return c; }))) spots.push([X(x), Z(y)]); }
    const crowdR = Math.min(70, Math.hypot(...[0, 1].map(k => spots[Math.min(100, spots.length - 1)][k] - (k ? Z(door[1]) : X(door[0]))) as [number, number]) / U + 6);
    // look at the door from outside, from the side where fewest neighbours stand in the way
    const straight = Math.atan2(ox, oy); let from = straight, least = 1e9; for (const off of [.35, -.35, .7, -.7, 0, 1.05, -1.05]) { const a = straight + off; let hits = Math.abs(off) * 1.2; for (const [sx, sy] of [[door[0] + ox * 10, door[1] + oy * 10], [door[0] - oy * 18, door[1] + ox * 18], [door[0] + oy * 18, door[1] - ox * 18]]) for (let d = 6; d < 46; d += 4) if (near.some(p => p !== home && inside(p, sx + Math.sin(a) * d, sy + Math.cos(a) * d))) hits++; if (hits < least) { least = hits; from = a; } }

    const winter = v.cold, warm: Rgb = [1, .79, .43];
    const pal: Record<string, Rgb> = night
      ? { ground: winter ? [.22, .27, .37] : [.15, .23, .25], road: [.17, .21, .30], field: [.16, .27, .27], wall: [.27, .31, .41], roof: winter ? [.38, .44, .56] : [.31, .36, .46], win: [.15, .18, .26], tree: [.17, .28, .28], home: [.36, .47, .50] }
      : { ground: winter ? [.985, .988, .985] : [.875, .905, .845], road: winter ? [.885, .89, .885] : [.945, .94, .915], field: winter ? [.93, .95, .94] : [.79, .865, .775], wall: [.885, .87, .835], roof: winter ? [.995, .997, .995] : [.955, .945, .92], win: [.60, .66, .65], tree: winter ? [.60, .70, .65] : [.52, .66, .54], home: [.72, .83, .77] };
    const group = new T.Group(), angle = (Math.max(7, Math.min(18, v.h)) - 12.5) / 6 * 1.35, sun = new T.Vector3(-Math.sin(angle) * .9, .78, .42).normalize(), low = Math.abs(angle) > .9;

    // ground, paths and shadows are one picture that melts into the paper of the page
    const P = 1536, W = (reach + 60) * 2, k = P / W, cv = document.createElement('canvas'); cv.width = cv.height = P; const g = cv.getContext('2d')!, css = (c: Rgb) => `rgb(${c.map(q => q * 255 | 0)})`;
    const path = (p: number[], close = false, dx = 0, dy = 0) => { for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] - cx + dx + W / 2) * k, (p[i + 1] - cy + dy + W / 2) * k); if (close) g.closePath(); };
    g.fillStyle = css(pal.ground); g.fillRect(0, 0, P, P); g.lineCap = g.lineJoin = 'round';
    g.beginPath(); for (const p of [...MAP.greens, ...MAP.fields]) path(p, true); g.fillStyle = css(pal.field); g.fill();
    for (const [, w] of [[0, 15], [0, 8], [0, 4]]) { g.beginPath(); for (const [p, q] of roads) if (q === w) path(p); g.strokeStyle = css(pal.road); g.lineWidth = w * k * 1.1; g.stroke(); }
    const long = low ? 20 : 11; for (const [blur, o, n] of [[1.6, night ? .5 : .20, .45], [5, night ? .4 : .13, 1]]) { g.filter = `blur(${blur * k}px)`; g.fillStyle = night ? `rgba(4,7,16,${o})` : `rgba(74,88,104,${o})`; g.beginPath(); for (const p of near) path(p, true, Math.sin(angle) * long * n, -5 * n); g.fill(); } g.filter = 'none';
    const texture = new T.CanvasTexture(cv); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8; const inner = (70 + size * .7) * U, outer = (reach - 20) * U;
    const ground = new T.Mesh(new T.PlaneGeometry(W * U, W * U), new T.ShaderMaterial({ uniforms: { m: { value: texture }, paper: { value: new T.Color().setRGB(...this.paper, T.SRGBColorSpace) }, edge: { value: new T.Vector2(inner, outer) } },
      vertexShader: 'varying vec2 u; varying vec3 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: 'uniform sampler2D m; uniform vec3 paper; uniform vec2 edge; varying vec2 u; varying vec3 w; void main() { gl_FragColor = vec4(mix(texture2D(m, u).rgb, paper, smoothstep(edge.x, edge.y, length(w.xz))), 1.);\n#include <colorspace_fragment>\n}' }));
    ground.rotation.x = -Math.PI / 2; group.add(ground);

    const c = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 0, 1), n = new T.Vector3(), col = new T.Color(); let count = 0;
    const town = new SplatMesh({ constructSplats: (sp: Any) => {
      const put = (x: number, h: number, y: number, nx: number, ny: number, nz: number, a: number, b: number, t: number, rgb: Rgb, glow = false) => {
        const px = X(x), pz = Z(y), d = Math.hypot(px, pz), f = 1 - T.MathUtils.smoothstep(d, inner, outer * .96); if (f < .03) return;
        n.set(nx, ny, nz).normalize(); q.setFromUnitVectors(up, n); const l = glow ? 1 : .80 + .24 * Math.max(0, n.dot(sun)) + (R() - .5) * .03; s.set(a * U, b * U, t * U); c.set(px, h * U, pz); const w = mix(this.paper, rgb.map(e => Math.min(1, e * l)) as Rgb, Math.min(1, f * 1.4)); col.setRGB(...w); sp.pushSplat(c, s, q, f, col); count++;
      };
      for (const p of near) {
        const A = Math.abs(area(p)), sg = area(p) > 0 ? 1 : -1, mine = p === home, H = A < 250 ? 5 : A < 900 ? 9 : mine ? 14 : 11 + R() * 5, d = Math.hypot(p[0] - cx, p[1] - cy), st = mine ? .85 : d < 90 ? 1.0 : 1.5, wall = mine ? pal.home : pal.wall, share = mine ? .85 : .35;
        eachEdge(p, (a, b, X1, Y1) => { const L = Math.hypot(X1 - a, Y1 - b); if (L < .5) return; const nx = (Y1 - b) / L * sg, nz = -(X1 - a) / L * sg, N = Math.max(1, Math.round(L / st)); let bay = -1, on = false;
          for (let j = 0; j < N; j++) for (let y = st / 2; y < H; y += st) { const e = (j + .5) / N, m = e * L, floor = (y % 3.6) / 3.6, b2 = Math.floor(m / 4.4) * 97 + Math.floor(y / 3.6), glass = A > 250 && y < H - .8 && floor > .26 && floor < .80 && m % 4.4 > 1.2 && m % 4.4 < 3.9; if (b2 !== bay) { bay = b2; on = Math.abs(Math.sin(b2 * 12.98 + a) * 43758.5) % 1 < share; } put(a + (X1 - a) * e, y, b + (Y1 - b) * e, nx, 0, nz, st * .62, st * .62, .05, glass ? (lit && on ? warm : pal.win) : wall, glass && lit && on); } });
        let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9]; eachEdge(p, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
        for (let x = x0 + st / 2; x < x1; x += st) for (let y = y0 + st / 2; y < y1; y += st) if (inside(p, x, y)) put(x, H + .2, y, (R() - .5) * .08, 1, (R() - .5) * .08, st * .7, st * .7, .08, mine && !winter ? mix(pal.roof, pal.home, .35) : pal.roof);
      }
      const tree = (x: number, y: number) => { const h = 7 + R() * 6, tone = .92 + R() * .16; for (let i = 0; i < 70; i++) { const e = i / 70, an = i * 2.39996, r = Math.sin(Math.PI * (.12 + e * .86)) * h * .2, snow = winter && !night && R() < .3; put(x + Math.cos(an) * r, 1.4 + e * h, y + Math.sin(an) * r, Math.cos(an), .5, Math.sin(an), .62, .85, .2, snow ? pal.roof : mix(pal.tree.map(z => z * tone) as Rgb, [1, 1, 1], e * .12)); } };
      const free = (x: number, y: number) => !solid(x, y) && !lanes.some(l => toSegment(x, y, l[0], l[1], l[2], l[3])[0] < l[4] / 2 + 3) && Math.hypot(x - door[0] - ox * 9, y - door[1] - oy * 9) > crowdR && !MAP.fields.some((p: number[]) => inside(p, x, y));
      for (let i = 0; i < 420; i++) { const x = cx + (R() - .5) * 2 * reach, y = cy + (R() - .5) * 2 * reach; if (Math.sin(x * .03) + Math.cos(y * .035 + x * .01) > .15 && free(x, y)) tree(x, y); }
    } }); group.add(town); this.stats.splats = count;
    const look = new T.Vector3(X(door[0]) * .75 + ox * .8, home ? .5 : .2, Z(door[1]) * .75 + oy * .8);
    return { group, key, door: [X(door[0]), Z(door[1])], look, from, far: 24 + Math.min(14, size * .12), spots };
  }

  /* ---------- people ---------- */
  private crowd(t: number): void {
    const v = this.views[this.which], { spots, door } = this.model!, sp = (this.people as Any).packedSplats, base = Math.round(v.people / v.per), n = Math.min(MOST, spots.length, Math.round((v.people + v.gain) / v.per));
    const c = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 0, 1), d = new T.Vector3(), sun = new T.Vector3(-.45, .75, .5).normalize(), col = new T.Color();
    for (let i = 0; i < MOST; i++) {
      const on = i < n, k = !on ? 0 : i < this.was ? 1 : Math.min(1, Math.max(0, (t - (i - Math.max(0, this.was === 1e9 ? 0 : this.was)) * .009) / .9)), e = 1 - (1 - k) ** 3, seed = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
      const [x, z] = spots[Math.min(i, spots.length - 1)], ax = x - door[0], az = z - door[1], al = Math.hypot(ax, az) || 1, away = (1 - e) * 2.2, px = x + ax / al * away, pz = z + az / al * away, hop = k < 1 ? Math.abs(Math.sin(k * 14 + seed * 6)) * .05 * (1 - k) : 0, tall = .92 + seed * .2;
      const body = mix(i < base ? this.marks.event : this.marks.gain, seed < .5 ? [0, 0, 0] : [1, 1, 1], Math.abs(seed - .5) * .24), head = mix(body, [1, 1, 1], this.night ? .22 : .36);
      for (let j = 0; j < EACH; j++) {
        const isHead = j >= BODY, m = isHead ? HEAD : BODY, u = (j - (isHead ? BODY : 0) + .5) / m, y = 1 - 2 * u, r = Math.sqrt(1 - y * y), a = j * 2.39996; d.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const w = isHead ? .125 : .165, h = isHead ? .125 : .235; c.set(px + d.x * w, hop + (isHead ? .60 : .25) * tall + d.y * h * tall, pz + d.z * w); const l = .86 + .30 * Math.max(0, d.dot(sun)); q.setFromUnitVectors(up, d); const z1 = isHead ? .062 : .078; s.set(z1, isHead ? z1 : z1 * 1.3, .016); const rgb = isHead ? head : body; col.setRGB(Math.min(1, rgb[0] * l), Math.min(1, rgb[1] * l), Math.min(1, rgb[2] * l));
        sp.setSplat(i * EACH + j, c, s, q, e, col);
      }
    }
    sp.needsUpdate = true; (this.people as Any).updateVersion?.();
  }

  private wake(ms: number): void { this.until = Math.max(this.until, performance.now() + ms); if (!this.frame) { this.last = 0; this.frame = requestAnimationFrame(this.draw); } }
  private last = 0; private crowdKey = '';
  private draw = (now: number): void => {
    this.frame = 0; const { renderer, model } = this; if (!renderer || !model || !this.box.isConnected) return; const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1), size = renderer.getSize(new T.Vector2()); if (size.x !== w || size.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); }
    const t = (performance.now() - this.walk) / 1000, moving = t < 3.4, key = [this.which, model.key, this.walk].join(); if (moving || key !== this.crowdKey) { this.crowd(t); if (!moving) this.crowdKey = key; }
    const a = model.from + this.turn, el = .47, far = model.far * (w / h < 1.6 ? 1.2 : 1), cam = this.camera; cam.aspect = w / h; cam.position.set(model.look.x + Math.sin(a) * Math.cos(el) * far, model.look.y + Math.sin(el) * far, model.look.z + Math.cos(a) * Math.cos(el) * far); cam.lookAt(model.look); cam.updateProjectionMatrix();
    (this.spark as Any).focalDistance = cam.position.distanceTo(new T.Vector3(...[model.door[0], .3, model.door[1]] as Rgb)); renderer.render(this.scene, cam);
    if (this.last) { this.stats.frames++; this.stats.ms += now - this.last; } this.last = now;
    if (performance.now() < this.until || moving) this.frame = requestAnimationFrame(this.draw);          // a still picture costs nothing
  };
}
