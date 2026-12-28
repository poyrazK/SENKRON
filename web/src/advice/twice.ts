import { E } from '../core/engine';
import { clock, dayName, esc, num, round } from '../core/format';
import type { Any, EventWish, Part, Scene, Slot } from '../core/types';

/** A second session is worth a look when the hall is nearly full. */
export const mayTwice = (o: EventWish, r: Slot): boolean => !o.credit && r.demand >= .8 * r.cap;
/** It pays off in 70% of the trials, as for every other advice. */
export const pays = (z: Any): boolean => !!z && z.sure.ok >= .7 * z.sure.kez;

export const inOrder = (z: Any): { r: Any; n: number }[] => {
  const l = [{ r: z.T.a, n: z.sure.a }, { r: z.T.b, n: z.sure.b }].map(q => ({ r: q.r, n: Math.min(q.r.v.cap, round(q.n[0])) }));
  const at = (q: Any) => q.r.date + String(q.r.h + 10);
  return at(l[0]) > at(l[1]) ? l.reverse() : l;
};

/** z = the last value of E.second. */
export const twicePart = (o: EventWish, r: Slot, z: Any, sc: Scene): Part => {
  if (!z) return null;
  const t = z.sure, title = 'İki seans yapmalı mı?';
  if (t.full < .4 * t.kez) return null;                // the hall is big enough: one session will do
  if (!pays(z)) return { title, body: `<p><b>Hayır.</b> Salon çoğu zaman dolsa da ikinci seans yalnızca yaklaşık ${num(Math.max(0, round(t.gain[0])))} kişi ekler; ${t.kez} denemenin ${t.ok} tanesinde emeğe değdi.</p>` };
  const one = Math.min(r.v.cap, round(t.one[0])), l = inOrder(z), all = l[0].n + l[1].n;
  const cost: number = sc.camp.length ? E.toll(o, z.T.b, sc).reduce((a: number, q: Any) => a + q.lost, 0) : 0;
  return { title, body: `<p><b>Evet, yaklaşık ${num(all - one)} kişi daha gelir.</b> Salon ${t.kez} denemenin ${t.full} tanesinde küçük kalıyor. Tek seansta ${num(one)}, iki seansta toplam ${num(all)} kişi.</p>
    <ul class="lines">${l.map((q, i) => `<li><b class="when">${i + 1}. seans</b><span><b>${dayName(q.r.date)} ${clock(q.r.h)} - ${clock(q.r.h + o.dur)}</b><small>Yaklaşık ${num(q.n)} kişi, salonun %${Math.round(q.n / r.v.cap * 100)} kadarı</small></span></li>`).join('')}</ul>
    <p class="soft">Aynı salon: ${esc(r.v.ad)}. İkinci seans ${t.kez} denemenin ${t.ok} tanesinde emeğe değdi.${cost >= 10 ? ` Öteki kulüplerin etkinliklerinden yaklaşık ${num(round(cost))} kişi alır.` : ''}</p>
    <p><button class="btn" data-two="${z.T.b.date}|${z.T.b.h}">İki seanslı planı yazdır</button></p>` };
};
