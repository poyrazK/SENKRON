// How sure an option is: the same plan tried with many other estimates.
import { E, M } from '../core/engine';
import { clock, dayName, esc, num, round, same, seats } from '../core/format';
import type { Any, Part, Slot } from '../core/types';

const PART: Record<string, [name: string, say: (k: string) => string]> = { yer: ['Yer', k => M.venues.find((v: Any) => v.id === k).ad], saat: ['Saat', k => clock(+k)], gun: ['Gün', k => dayName(k)] };

export const people = (r: Slot, t: Any): string => t ? `${num(round(t.low))} ile ${num(Math.min(r.v.cap, round(t.high)))} kişi arası` : `yaklaşık ${num(round(r.people))} kişi`;

export const slotKey = (r: Any): string => r.date + r.h + r.v.id;
/** The middle, low and high number of people of some options in the trials: the same numbers as in the date check and on the printed plan. */
export const middle = (plan: Any, list: (Slot | null)[]): ((r: Slot) => Any) => {
  const l = list.filter((r): r is Slot => !!r && !plan.mid.has(slotKey(r)));
  if (l.length) E.trustOwn(plan.o, l[0], l, plan.sc).forEach((t: Any, i: number) => plan.mid.set(slotKey(l[i]), t));
  return r => plan.mid.get(slotKey(r));
};

/** Why an option with a higher number is not the advice: it does clearly worse on a bad day. */
const passed = (plan: Any, r: Slot): string => {
  if (!same(r, plan.top[0])) return '';
  const list = [...plan.top, plan.high], mid = middle(plan, list), n = (q: Slot) => seats(q, mid(q).n), low = (q: Slot) => seats(q, mid(q).low), h = list.reduce((a, b) => n(b) > n(a) ? b : a);
  return n(h) <= 1.03 * n(r) || low(r) - low(h) < Math.max(10, .05 * low(h)) ? '' : `<p>${dayName(h.date)} ${clock(h.h)}, ${esc(h.v.ad)} için tahmin daha yüksek: yaklaşık ${num(n(h))} kişi. Ama kötü ihtimalle orada ${num(low(h))}, burada ${num(low(r))} kişi gelir. <button class="btn" data-high="${list.indexOf(h)}">Yine de göster</button></p>`;
};

/** t = the last value of E.trustEvent, undefined while it runs. */
export const trustPart = (plan: Any, r: Slot, t: Any): Part => {
  const title = 'Bu öneri ne kadar sağlam?'; if (!t) return { title, body: '<p class="soft">Plan farklı tahminlerle yeniden deneniyor.</p>' + passed(plan, r) };
  const s = t.ok / t.kez, best = same(r, plan.top[0]), safe = s < .85 && t.low >= .95 * r.v.cap && best, parts = Object.entries<Any>(t.parts), miss = Math.round(t.short * 100);
  const word = s >= .85 ? 'Sağlam öneri.' : !best && (t.short > .15 || s < .3) ? 'Zayıf seçim.' : t.short > .15 ? 'Belirsiz öneri.' : s >= .7 ? 'Oldukça sağlam.' : 'Yakın seçenekler var.';
  const open = parts.filter(([, p]) => p.by && p.ok < .8 * t.kez).map(([k, p]) => `${PART[k][0]} değişebilir: ${p.by[1]} denemede ${esc(PART[k][1](p.by[0]))} daha iyi çıktı.`);
  return { title, body: (safe ? `<p><b>Güvenli seçim.</b> Salon ${t.kez} denemenin en az 90 tanesinde doluyor. İlgi yüksek çıkarsa daha büyük bir yer daha çok kişi getirir, düşük çıkarsa daha az.</p>`
    : `<p><b>${word}</b> Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde en iyi seçenek bu ya da ona çok yakın.${miss ? ` Bunu seçmek, her denemenin en iyisine göre ortalama %${miss} kişi kaybettirir.` : ''}</p>`)
    + (parts.length ? `<p class="soft">Yalnızca birini değiştirince bu seçim kaç denemede önde kalıyor?</p><div class="counts good">${parts.map(([k, p]) => `<div class="count"><span>${PART[k][0]}</span><span><i style="width:${p.ok / t.kez * 100}%"></i></span><span>${p.ok}</span></div>`).join('')}</div>` : '')
    + (open.length ? `<p>${open.join(' ')}</p>` : '') + passed(plan, r) };
};
