// What the live page asks of its picture. The splat campus and the flat map both answer to it.
import { E, M } from '../core/engine';
import type { Any } from '../core/types';
import type { Goal } from './day';

export const MAP: Any = (globalThis as Any).CAMPUS_MAP;
export interface Walker { x: number; y: number; why: Goal; g: Any; /** false = not one of the students picked out */ on: boolean }
export interface Scene {
  t: number; /** 0 = day, 1 = night */ dark: number; sunset: number; cold: boolean; storm: boolean;
  walkers: Walker[]; /** how full each place is, 0 to 1 */ full: Map<string, number>; /** people standing at the open places with an event */ crowds: { x: number; y: number; n: number }[];
  picked: string | null; /** the student being followed: where, and the way ahead */ student: { x: number; y: number; way: [number[], number[]] | null } | null;
}
export interface Look { x: number; y: number; /** metres across the picture */ wide: number; turn?: number }
export interface Stage {
  readonly el: HTMLElement; readonly flat: boolean;
  draw(s: Scene, now: number): boolean;                                  // true = something still moves
  project(x: number, y: number, up?: number): [number, number, number];  // place on the screen, and pixels per metre there
  pick(px: number, py: number): Hit | null;
  look(to: Look, at?: boolean): void; readonly at: Look; pan(dx: number, dy: number, glide?: boolean): void; zoom(f: number, px?: number, py?: number): void; turn(r: number): void;
  assemble?(): void; close(): void; stats?: Record<string, number>;
}
export type Hit = { place: string } | { g: Any };

export const inside = (p: number[], x: number, y: number): boolean => { let r = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if ((p[a + 1] > y) !== (p[b + 1] > y) && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) r = !r; return r; };
export const areaOf = (p: number[]): number => { let s = 0; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) s += p[b] * p[a + 1] - p[a] * p[b + 1]; return s / 2; };

/** The buildings that stand for each place: the nearest outline; for the dorms every large building around. */
let outlines: Record<string, number[]> | null = null;
export const shapes = (): Record<string, number[]> => outlines ||= (() => {
  const B: number[][] = MAP.buildings, gap = (p: number[], x: number, y: number) => { let m = 1e9; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) { const dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], t = Math.max(0, Math.min(1, ((x - p[b]) * dx + (y - p[b + 1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - p[b] - t * dx, y - p[b + 1] - t * dy)); } return inside(p, x, y) ? 0 : m; };
  const big = B.map((_, i) => i).filter(i => Math.abs(areaOf(B[i])) > 900), taken = new Set<number>(), r: Record<string, number[]> = {};
  const at = [...M.faculties.map((f: Any) => [f.id, f]), ...E.HALLS.map((k: string) => [k, M.hubs[k]]), ['kutup', M.hubs.kutup], ['cami', M.hubs.cami]].map(([id, o]: Any) => { const [x, y] = E.xy(o); return { id, l: big.map((i): [number, number] => [gap(B[i], x, y), i]).sort((a, b) => a[0] - b[0]).slice(0, 6) }; }).sort((a, b) => a.l[0][0] - b.l[0][0]);
  for (const { id, l } of at) { const q = l.find(([d, i]) => d < 130 && !taken.has(i)); if (q) { taken.add(q[1]); r[id] = [q[1]]; } }
  for (const h of M.homes) if (h.lat) { const [x, y] = E.xy(h); r[h.id] = big.filter(i => !taken.has(i) && gap(B[i], x, y) < 110); }
  return r;
})();
/** The buildings of any place, a hall with an event included. A place in the open has none. */
const halls = new Map<string, number[]>();
export const ownOf = (p: string): number[] => {
  if (!p.startsWith('v:')) return shapes()[p] || []; let l = halls.get(p); if (l) return l;
  const v = M.venues.find((q: Any) => 'v:' + q.id === p), [x, y] = E.xy(v), near = v.open ? [] : (MAP.buildings as number[][]).map((b, i): [number, number] => [inside(b, x, y) ? 0 : Math.min(...b.filter((_, j) => !(j % 2)).map((bx, j) => Math.hypot(bx - x, b[j * 2 + 1] - y))), i]).sort((a, b) => a[0] - b[0]);
  l = near.length && near[0][0] < 70 ? [near[0][1]] : []; halls.set(p, l); return l;
};
export const placeAt = (x: number, y: number): string | null => Object.entries(shapes()).find(([, l]) => l.some(i => inside(MAP.buildings[i], x, y)))?.[0] || null;

type Rgb = [number, number, number];
/** The colour of the sky, 0 to 1: the paper of the page by day, its evening paper by night, a rose dusk between them, grey in a storm. */
export const skyAt = (dark: number, storm: boolean): Rgb => { const w = 4 * dark * (1 - dark), g = storm ? 1 - dark : 0; return ([[.957, .106, .085, .80], [.953, .133, .04, .825], [.933, .188, .045, .845]] as const).map(([a, b, c, s]) => { const v = a + (b - a) * dark + c * w; return v + (s - v) * g; }) as Rgb; };

/** Night comes about an hour after sunset. */
export const darkAt = (t: number, sunset: number): number => { const s = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, rise = 24.4 - sunset; return Math.max(s(sunset - .35, sunset + .85, t), 1 - s(rise - .7, rise + .4, t)); };
