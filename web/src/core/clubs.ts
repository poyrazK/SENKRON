// One list of club events for every section: the events of the shared week, each where the joint plan puts it.
import { E, Pool } from './engine';
import { clock, dayName, esc, today } from './format';
import { S, save } from './state';
import type { Any, Camp, EventWish, Scene } from './types';

let week: Any = null, weekKey = '', waiting: { key: string; p: Promise<Any> } | null = null;

/** Every club can start announcing today. */
const clubsNow = () => { const t = today() <= E.addDays(S.wfrom, 6) ? today() : null; return S.clubs.map((c: Any) => ({ ...c, duyuru: t })); };
const weekId = (): string => JSON.stringify([clubsNow(), S.wfrom, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos]);
const weekArgs = () => [clubsNow(), S.wfrom, 7, {}, S.slots.from === S.wfrom ? S.slots.at : null];

const adopt = (W: Any, key: string): Any => {
  week = W; week.raw ||= { ...W }; week.asked = 0; weekKey = key;
  S.slots = { from: S.wfrom, at: Object.fromEntries(W.rows.filter((r: Any) => r.joint).map(({ o, joint: j }: Any) => [o.id, { date: j.date, h: j.h, v: j.v.id }])) };
  save(); return W;
};
const weekNow = (): Any => { const key = weekId(); return key === weekKey ? week : adopt(E.planWeek(...weekArgs()), key); };

export const theWeek = (): Promise<Any> => {
  const key = weekId();
  if (key === weekKey) return Promise.resolve(week);
  if (waiting?.key === key) return waiting.p;
  Pool.fresh('week');
  const me = waiting = { key, p: Promise.resolve() as Promise<Any> };
  me.p = Pool.run('planWeek', weekArgs(), 'keep').then((W: Any) => { if (waiting === me) waiting = null; return weekId() === key && weekKey !== key ? adopt(W, key) : theWeek(); });
  return me.p;
};

/** The shared week, if it has been worked out for the present choices. */
export const knownWeek = (): Any | null => weekKey === weekId() ? week : null;

/** Forgets the week: the next one starts from the example list, not from the places before it. */
export const resetWeek = (): void => { weekKey = ''; waiting = null; };

/** Works the week out ahead of time, so that the first section that needs it does not wait. */
export const warmUp = (): void => {
  if (Pool.on) { setTimeout(theWeek, 1500); return; }
  const ahead = E.prepareWeek(clubsNow(), S.wfrom, 7), step = () => { if (!ahead.next().done) setTimeout(step, 80); };
  setTimeout(step, 1500);
};

/** Before sceneOf() is used for these days the week must be known, if they or the days a backup plan looks at touch it. */
export const needWeek = (from: string, days: number): Promise<Any> | null => E.dayDiff(from, S.wfrom) > days + 10 || E.dayDiff(S.wfrom, from) > 8 ? null : theWeek();

const clubEvents = (from: string, days: number): Camp[] => E.dayDiff(from, S.wfrom) > days || E.dayDiff(S.wfrom, from) > 7 ? [] :
  weekNow().rows.filter((r: Any) => r.joint).map(({ o, joint: j }: Any) => ({ id: o.id, ad: o.ad, cat: o.cat, target: o.target, dur: o.dur, promo: o.promo, duyuru: o.duyuru, date: j.date, h: j.h, v: j.v.id }));

export const sceneOf = (kar: boolean, from: string, days: number): Scene => ({ ...(kar ? { kar: 1 as const } : {}), camp: clubEvents(from, days) });
/** The days around an event, with the events of other clubs that a new date could meet. */
export const aftermath = (sc: Scene, date: string): Scene => ({ ...sc, camp: clubEvents(E.addDays(date, -1), 10) });

/** An event of the list that is checked elsewhere must not compete with itself, and keeps its own promotion unless one was set. */
export const itself = (o: Any, date: string, h: number, v: string, sc: Scene): EventWish => {
  const alike = (e: Any) => e.cat === o.cat && e.target === o.target && e.dur === o.dur;
  const e = sc.camp.find(e => alike(e) && e.date === date && e.h === h && e.v === v) || S.clubs.find((e: Any) => e.id === o.self && alike(e));
  return { ...o, self: e?.id, promo: o.promo || e?.promo || 'normal' };
};

export const hoursOf = (e: Camp): string => `${clock(e.h)} - ${clock(e.h + e.dur)}`;

export const campNote = (o: EventWish, sc: Scene): string => {
  if (!sc.camp.length) return '';
  const me = sc.camp.find(e => e.id === o.self), n = sc.camp.length - (me ? 1 : 0);
  return `<p class="soft">${me ? `Bu etkinlik ortak haftada zaten var: ${esc(me.ad)}. ` : ''}${n ? `Ortak haftadaki ${me ? 'öteki ' : ''}${n} kulüp etkinliği (${dayName(S.wfrom)} - ${dayName(E.addDays(S.wfrom, 6))}) hesaba katıldı.` : ''}</p><p><a class="btn" href="#hafta">Listeyi aç</a></p>`;
};
