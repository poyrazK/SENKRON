import { M } from '../core/engine';
import { clock, dayName, esc, hoursText, num, seats, share } from '../core/format';
import type { Any, EventWish, Part, Slot } from '../core/types';

/** z = the last value of E.lengths. undefined = still running, null = this kind of event has no fixed length. */
export const lengthPart = (o: EventWish, r: Slot, z?: Any): Part => {
  if (z === null || o.credit) return null;
  const title = 'Ne kadar sürmeli?';
  if (!z) return { title, body: '<p class="soft">Başka süreler deneniyor.</p>' };

  const best = z.best, people = (l: Any) => seats(l.r, l.n[0]), now = seats(r, z.now[0]), place = (l: Any) => `${dayName(l.r.date)} ${clock(l.r.h)}${l.r.v === r.v ? '' : ', ' + esc(l.r.v.ad)}`;
  let lead: string;
  if (best) {
    const was = 1 - r.free, will = 1 - best.r.free, why = [
      was - will >= .05 ? `Hedef öğrencilerin ${share(was)} yerine ${share(will)} kadarı derste olur.` : '',
      best.dur < o.dur && best.r.h >= 12 && best.r.h + best.dur <= 13.5 ? 'Öğle arasına sığar.' : '',
      best.dur < M.sure.program[o.cat].tam ? 'Kısa program ilgiyi biraz azaltır; sayı bunu da hesaba katar.' : ''].filter(Boolean).join(' ');
    lead = `<p><b>${hoursText(best.dur)}${best.dur < o.dur ? 'e indirin' : 'e çıkarın'}.</b> ${place(best)} için yaklaşık ${num(now)} yerine ${num(people(best))} kişi gelir. ${z.kez} denemenin ${best.ok} tanesinde daha çok kişi getirdi. ${why}</p>`;
  } else lead = `<p><b>${hoursText(o.dur)} uygun.</b> Başka bir süre belirgin biçimde daha çok kişi getirmiyor.${z.more ? ` Program uzarsa ${hoursText(z.more.dur)}e çıkabilirsiniz; neredeyse kimseyi kaybetmezsiniz.` : ''}</p>`;

  const rows = [...z.list, { dur: o.dur, r, me: 1 }].sort((a, b) => a.dur - b.dur);
  return { title, body: lead + `<ul class="lines act">${rows.map(l => `<li><b class="when">${hoursText(l.dur)}</b><span>${place(l)}<small>Yaklaşık ${num(l.me ? now : people(l))} kişi${l === best ? ', önerimiz' : ''}</small></span>${l.me ? '<span class="tag">şimdiki</span>' : `<button class="btn" data-len="${l.dur}|${l.r.date}|${l.r.h}|${l.r.v.id}">Dene</button>`}</li>`).join('')}</ul>` };
};
