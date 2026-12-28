// Everything the organiser has chosen or corrected. The key and the shape are those of the old page, so nobody loses anything.
import { E, M } from './engine';
import { targets, today } from './format';
import type { Any } from './types';

const KEY = 'kampus-nabzi-1';

export const S: Any = {
  tab: 'tarih', qcat: 'tiyatro', qtarget: 'all', qdur: 2, qdate: '2027-03-19', qh: 19, qv: 'nene', qself: '',
  cat: 'tiyatro', cat2: '', target: 'all', from: '2027-03-15', days: 14, dur: 2, env: 'any', promo: 'normal', credit: '', paid: false, kar: false,
  sdate: '2027-03-17', scat: 'sosyal', starget: 'all', staff: 3, skar: false, dtarget: 'muh', dterm: 'bahar', hour: 17,
  ilgi: {}, stops: {}, off: [], added: [], projects: [], gunler: [], vize: {}, odev: {}, tarih: {}, bos: [],
  wfrom: '2027-05-03', wver: 2, wview: 'joint', wstaff: 2, clubs: M.clubs.map((c: Any) => ({ ...c })), slots: {}, duyuru: '', sheet: {}, pname: '', porg: '',
  ldate: '2027-03-24', lcat: 'muzik', lh: 19, lv: 'nene', lkar: false, lwho: '', lspeed: 5, lopt: {},
};

const baseExt: Any[] = [...M.external], baseProj: Any[] = [...M.projects], baseIyi: Any[] = [...M.iyi];
/** Mondays that a midterm or deadline week can start on. */
export const TERM_WEEKS: string[] = Array.from({ length: 15 }, (_, i) => E.addDays('2027-02-15', 7 * i));

export type WeekKind = 'vize' | 'odev';
/** The weeks of every faculty that the organiser can set and confirm. none = a week may be left out. */
export const WEEKS: Record<WeekKind, { base: Record<string, string[]>; ad: string; none?: string }> = {
  vize: { base: { ...M.vize.hafta }, ad: 'vize haftası' },
  odev: { base: { ...M.odev.hafta }, ad: 'teslim haftası', none: 'Teslim yok' },
};
const KINDS: WeekKind[] = ['vize', 'odev'];

/** Takes over saved choices, but only what still fits today's model. */
export const load = (d: Any): void => {
  for (const k in S) if (d && d[k] !== undefined && typeof d[k] === typeof S[k] && Array.isArray(d[k]) === Array.isArray(S[k])) S[k] = d[k];
  if (S.lcat && !M.cats[S.lcat]) S.lcat = '';
  S.clubs = S.clubs.filter((c: Any) => c && M.cats[c.cat] && targets.some(([t]) => t === c.target) && c.dur > 0 && c.dur <= 4 && M.promo[c.promo]).slice(0, 12);
  S.gunler = S.gunler.filter((e: Any) => e && M.cats[e.tema?.[0]] && (!e.gel || M.cats[e.cat] && M.venues.some((v: Any) => v.id === e.yer)));
  for (const k of KINDS) {
    const { base, none } = WEEKS[k], fits = (x: Any) => x === null || TERM_WEEKS.includes(x) || x === '' && none;
    S[k] = Object.fromEntries(Object.entries<Any>(S[k]).filter(([f, l]) => base[f]?.length === l?.length && Array.isArray(l) && l.some(x => x !== null) && l.every(fits)));
  }
  S.tarih = Object.fromEntries(Object.entries<Any>(S.tarih).filter(([id, x]) => [...baseExt, ...baseIyi].some(e => e.id === id) && /^\d{4}-\d\d-\d\d$/.test(x)));
  const at = (q: Any) => Array.isArray(q) && q[0] >= 1 && q[0] <= 5 && q[1] >= 8 && q[1] < 23;
  S.bos = S.bos.filter((b: Any) => b && M.faculties.some((f: Any) => f.id === b.fac && !f.depts) && b.dur > 0 && b.dur <= 4 && at(b.now) && Array.isArray(b.than) && b.than.length && b.than.every(at));
};

export const save = (): void => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window: choices last until the page closes */ } };

export const restore = (given?: Any): void => {
  let old: Any = null;
  try { old = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* unreadable: start fresh */ }
  const s = given || old;
  if (s && !s.wver && s.wfrom === '2027-04-12') delete s.wfrom;          // saved with the first example week, not chosen
  load(s); applyState();
};

/** Writes the organiser's corrections into the model that the engine reads. */
export const applyState = (): void => {
  for (const [k, v] of Object.entries(S.ilgi)) { const [t, c] = k.split('.'); if (M.types[t]?.ilgi[c] !== undefined) M.types[t].ilgi[c] = v; }
  for (const s of M.stops) if (S.stops[s.id]) { [s.lat, s.lon] = S.stops[s.id]; E.setPlace(s.id, s); }
  const known = (e: Any) => S.tarih[e.id] ? { ...e, date: S.tarih[e.id], kesin: 1 } : e, on = (e: Any) => ({ ...e, on: !S.off.includes(e.id) });
  M.external = [...baseExt.map(known), ...S.added].map(on);
  M.projects = [...baseProj, ...S.projects].map(on);
  M.iyi = [...baseIyi.map(known), ...S.gunler].map(on);
  for (const k of KINDS) {
    M[k].hafta = Object.fromEntries(Object.entries(WEEKS[k].base).map(([f, l]) => [f, l.map((d, i) => S[k][f]?.[i] ?? d)]));
    M[k].kesin = Object.fromEntries(Object.entries<Any>(S[k]).map(([f, l]) => [f, l.map((d: Any) => d !== null)]));
  }
  E.tellHours(S.bos); E.resetFlow();
};

/** Week i of faculty f is d, for sure. null = back to the guess. */
export const setWeek = (k: WeekKind, f: string, i: number, d: string | null): void => {
  const l = WEEKS[k].base[f].map((_, j) => j === i ? d : S[k][f]?.[j] ?? null);
  if (l.some(x => x !== null)) S[k][f] = l; else delete S[k][f];
  applyState(); save();
};
/** The day of a calendar entry that nobody has announced. null = back to the guess. */
export const setDay = (id: string, d: string | null): void => { if (d) S.tarih[id] = d; else delete S.tarih[id]; applyState(); save(); };

/** The day announcing starts: the one that was set, otherwise today. Dates that are already over count as announced in time. */
export const told = (date: string): string | null => S.duyuru || (today() <= date ? today() : null);
