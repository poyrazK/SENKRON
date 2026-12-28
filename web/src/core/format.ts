import { E, M } from './engine';
import type { Any, Slot } from './types';

export const DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = (n: number): string => Math.round(n).toLocaleString('tr-TR');
/** Estimates are never shown more precisely than they deserve. */
export const round = (n: number): number => n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10;
export const share = (n: number): string => `%${Math.round(n * 100)}`;
export const clock = (h: number): string => `${String(h | 0).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
export const dayName = (d: string): string => { const x: Date = E.parse(d); return `${DAYS[x.getUTCDay()]} ${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`; };
export const weekName = (d: string): string => `${dayName(d).slice(4)} - ${dayName(E.addDays(d, 6)).slice(4)}`;
export const hoursText = (d: number): string => String(d).replace('.', ',') + ' saat';
export const lowerFirst = (t: string): string => t.replace(/^./, c => c.toLocaleLowerCase('tr'));
export const upperFirst = (t: string): string => t.replace(/^./, c => c.toLocaleUpperCase('tr'));
export const metres = (m: number): string => m < 950 ? `${num(Math.max(50, Math.round(m / 50) * 50))} m` : `${(m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`;
export const times = (x: number): string => x.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
/** "a, b ve c". A name that has "ve" in it keeps commas only. */
export const listed = (l: string[]): string => l.some(q => / ve .*[^)]$/.test(q)) ? l.join(', ') : l.length > 1 ? `${l.slice(0, -1).join(', ')} ve ${l.at(-1)}` : l[0] || '';

export const today = (): string => { const d = new Date(), z = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };

export const same = (a: Any, b: Any): boolean => !!a && !!b && a.date === b.date && a.h === b.h && a.v.id === b.v.id;
export const seats = (r: Slot, n: number): number => Math.min(r.v.cap, round(n));

/* ---------- names ---------- */
const depts: string[] = M.faculties[0].depts;
export const targets: [string, string][] = [['all', 'Bütün kampüs'], ...M.faculties.map((f: Any) => [f.id, f.ad + (f.depts ? ' (bütün bölümler)' : '')])];
export const deptTargets: [string, string][] = depts.map(d => ['muh:' + d, d + ' Mühendisliği']);
export const audiences: [string, string][] = [targets[0], targets[1], ...deptTargets, ...targets.slice(2)];
export const catOptions: [string, string][] = E.CATS.map((c: string) => [c, M.cats[c].ad]);
export const targetName = (t: string): string => audiences.find(x => x[0] === t)?.[1] || '';
export const facName = (id: string): string => M.faculties.find((f: Any) => f.id === id).ad;
/** The school as the one to be asked: "Hukuk Fakültesine", "Teknik Bilimler MYO'ya". */
export const facTo = (id: string): string => { const f = M.faculties.find((q: Any) => q.id === id); return f.ad + (f.myo ? "'ya" : ' Fakültesine'); };
export const hallName = (id: string): string => M.venues.find((v: Any) => v.id === id).ad;
export const facNames = (l: Any[]): string => l.length > 3 ? `${l.slice(0, 2).map(f => esc(f.ad)).join(', ')} ve ${l.length - 2} ${l.some(f => f.myo) ? 'birim' : 'fakülte'} daha` : listed(l.map(f => esc(f.ad)));
/** Do two audiences share students? */
export const meet = (a: string, b: string): boolean => a === 'all' || b === 'all' || a === b || a.startsWith(b + ':') || b.startsWith(a + ':');

export const options = (list: [string | number, string][], first?: string): string =>
  (first ? `<option value="">${first}</option>` : '') + list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
