// From an event to its printed plan, or to its day on the live campus.
import { S, save } from './core/state';
import type { Any, EventWish } from './core/types';
import { T0, watch } from './live/clock';

type Wish = Omit<EventWish, 'duyuru'>;

const go = (id: string): void => { save(); location.hash = id; scrollTo(0, 0); };

export const goPlan = (o: Wish, date: string, h: number, v: string, two?: { date: string; h: number }, kar = false): void => {
  S.sheet = { o, date, h, v, kar: !!kar, back: S.tab, ...(two ? { two } : {}) }; go('plan');
};
export const goLive = (o: Wish, date: string, h: number, v: string, kar = false): void => {
  const keep = ['cat2', 'target', 'dur', 'promo', 'paid', 'credit', 'self'].filter(k => (o as Any)[k]);
  Object.assign(S, { ldate: date, lcat: o.cat, lh: h, lv: v, lkar: !!kar, lwho: '', lopt: Object.fromEntries(keep.map(k => [k, (o as Any)[k]])) }); watch.t = Math.max(T0, h - 1.25); watch.aim = 'v:' + v; go('canli');
};
