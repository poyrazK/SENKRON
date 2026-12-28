// The organiser's own choice against its best alternatives.
import { E, J, M } from '../core/engine';
import { meet, round } from '../core/format';
import type { Any, EventWish, Slot } from '../core/types';

export interface Weighed { trust: Map<Slot, Any>; days: Any[]; times: Any[]; val: (r: Slot) => number; me: number; plus: (r: Slot) => number; enough: number; worth: (r: Slot) => boolean; cost: number; good: boolean }

/** Every number is the middle one of the confidence trials: the best case would promise too much, and a slot keeps its number when you switch to it. */
export const weigh = ({ A, T: all }: Any): Weighed => {
  const { x } = A, days = A.days.filter((d: Any) => d.r), { times, list } = J.shown(A), trust = new Map<Slot, Any>(list.map((r: Slot, i: number) => [r, all[i]]));
  const val = (r: Slot) => Math.min(r.v.cap, round(trust.get(r).n)), me = val(x), plus = (r: Slot) => val(r) - me, enough = Math.max(5, me * .05);
  const worth = (r: Slot) => plus(r) >= enough && trust.get(r).ok >= .7 * trust.get(r).kez;          // a change must also win in 70% of the trials
  return { trust, days, times, val, me, plus, enough, worth, cost: plus(A.best), good: !A.fix || !worth(A.best) || !worth(A.fix) };
};

/** One word for what is special about a day, for the space under its bar. */
export const dayNote = (c: Any, o: EventWish): string => {
  const event = c.ext.filter((e: Any) => e.cat).map((e: Any) => e.tur === 'mac' ? 'Maç' : e.tur === 'konser' ? 'Konser' : 'Etkinlik')[0];
  if (event) return event;
  if (c.hol) return 'Tatil';
  if (c.exam) return 'Sınav';
  if (E.sitting(c, o.target).share >= .3) return 'Vize';
  if (E.dues(c, o.target).share >= .15) return 'Proje';
  if (!c.period.ders) return 'Tatil';
  if (c.camp.some((e: Any) => !e.gap && e.id !== o.self && meet(e.target, o.target))) return 'Kulüp';
  if (E.fest(c).length) return 'Şenlik';
  return c.iyi.some((q: Any) => !q.gap && q.e.tema.includes(o.cat) && (!q.e.fac || q.e.fac.some((f: string) => meet(f, o.target)))) ? 'Özel gün' : '';
};

/** How many of the audience sit in class at that hour, in steps of 5%. Less than 5% is not worth a word. */
export const inClass = (r: Slot | null): number => { const p = r ? Math.round((1 - r.free) / M.attendClass * 20) * 5 : 0; return p >= 5 ? p : 0; };
