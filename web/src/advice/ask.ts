// What to confirm first: the guesses whose answer would change the plan. z = the last value of E.askFirst.
import { E } from '../core/engine';
import { clock, dayName, esc, facName, num, same, seats, targetName, weekName } from '../core/format';
import { S, WEEKS, applyState, save, setDay, setWeek, type WeekKind } from '../core/state';
import type { Any, EventWish, Part, Slot } from '../core/types';

/** What the organiser has just answered, shown once above the next questions. */
let answered = '';
export const forgetAnswered = (): void => { answered = ''; };

const slotOf = (r: Any): [number, number] => [E.day(r.date).dow, r.h];
const isFreeHour = (o: EventWish, r: Slot): boolean => S.bos.some((b: Any) => b.fac === o.target && b.dur === o.dur && String(b.now) === String(slotOf(r)));
const questions = (o: EventWish, r: Slot, z: Any[]): Any[] => z.filter(q => q.tur !== 'saat' || !isFreeHour(o, r)).slice(0, 2);

const ASK: Record<string, (q: Any, o: EventWish) => string> = {
  vize: q => `<b>${esc(facName(q.f))} Fakültesine vize haftasını sorun.</b> Tahminimiz ${weekName(q.date)}, kimse doğrulamadı.`,
  odev: q => `<b>${esc(facName(q.f))} hocalarına proje teslim haftasını sorun.</b> Tahminimiz ${weekName(q.date)}, kimse doğrulamadı.`,
  tarih: q => `<b>${esc(q.e.ad)} hangi gün, sorun.</b> Takvimdeki gün (${dayName(q.date)}) yalnızca tahmin.`,
  saat: (q, o) => `<b>${o.target.startsWith('muh:') ? esc(targetName(o.target)) + ' bölümüne' : esc(facName(o.target)) + ' Fakültesine'} şu ${q.answers.length} saatten hangisinde en az ders olduğunu sorun.</b> Bu fakültenin ders programı tahmin.`,
};
const shifted = (q: Any, i: number): string => `${E.dayDiff(q.answers[i].to, q.date) % 7 ? 'Bir gün' : 'Bir hafta'} ${i === 1 ? 'erkense' : 'geçse'}`;

/** mine = the organiser's own choice, if the questions are about another one. */
export const askPart = (o: EventWish, r: Slot, z: Any[] | null, mine?: Slot): Part => {
  const title = 'Önce neyi sormalı?', head = answered ? `<p class="soft">${answered}</p>` : '';
  if (!z) return { title, body: head + '<p class="soft">Hangi tahminin önemli olduğu deneniyor.</p>' };
  const list = questions(o, r, z);
  if (!list.length) return { title, body: head + `<p>Soracak bir şey yok. Yakındaki tahminlerden hiçbiri tek başına bu planı değiştirecek kadar önemli değil.${isFreeHour(o, r) ? ' Fakültenin söylediği en boş saat zaten bu.' : ''}</p>` };

  const moves = !!mine && !same(mine, r);
  const go = (a: Any, q: Any) => mine && same(a.r, mine) ? `<b>Kendi seçiminizde kalın:</b> ${dayName(a.r.date)} ${clock(a.r.h)}.`
    : `<b>${q.tur === 'saat' ? 'Bu saate alın' : `Şuna geçin: ${dayName(a.r.date)} ${clock(a.r.h)}`}</b>, ${esc(a.r.v.ad)}.`;
  const when = (q: Any, a: Any) => q.tur === 'saat' ? `${dayName(a.r.date)} ${clock(a.r.h)}` : q.tur === 'tarih' ? dayName(a.to) : weekName(a.to);
  const ifs = (q: Any, i: number) => q.tur === 'saat' ? (i ? 'En boş saat buysa' : 'En boş saat planınızdaysa') : i ? shifted(q, i) : 'Tahmin doğruysa';
  const then = (q: Any, a: Any) => a.stays ? `${go(a, q)}<small>Yaklaşık ${num(seats(a.r, a.n))} kişi gelir, değişikliğe gerek kalmaz.</small>`
    : a.go ? `${go(a, q)}<small>Yaklaşık ${num(seats(r, a.stay))} yerine ${num(seats(a.r, a.n))} kişi gelir.</small>` : moves ? 'önerilen değişikliği yapın.' : 'planı değiştirmeyin.';

  const body = head + (moves ? `<p class="soft">Yukarıda önerilen değişiklik için: ${dayName(r.date)} ${clock(r.h)}, ${esc(r.v.ad)}.</p>` : '') + list.map((q, n) => `<div class="ask">
    <p>${ASK[q.tur](q, o)} Cevap yaklaşık %${Math.round(q.answers.reduce((x: number, a: Any) => x + (a.go ? a.p : 0), 0) * 100)} ihtimalle ${q.answers.some((a: Any) => a.stays) ? 'değişikliği gereksiz kılar' : 'planı değiştirir'}.</p>
    <ul class="lines act">${q.answers.map((a: Any, i: number) => a.p ? `<li><b class="when">${when(q, a)}</b><span>${ifs(q, i)}: ${then(q, a)}</span><button class="btn" data-answer="${n}|${i}">Cevap bu</button></li>` : '').join('')}</ul>
    ${q.tur === 'tarih' ? '<p class="soft">Başka bir günse ya da hiç yapılmıyorsa Takvim sekmesinde düzeltin.</p>' : ''}</div>`).join('');
  return { title, body };
};

/** Keeps the organiser's answer for every section. Returns the slot to move to, if the answer is an hour. */
export const answer = (o: EventWish, r: Slot, z: Any[], key: string): Slot | null => {
  const [n, i] = key.split('|').map(Number), q = questions(o, r, z)[n], a = q.answers[i];
  if (q.tur === 'saat') {
    const now = slotOf(a.r), others = q.answers.filter((x: Any) => x !== a).map((x: Any) => slotOf(x.r));
    S.bos = [...S.bos.filter((b: Any) => b.fac !== o.target || b.dur !== o.dur || String(b.now) !== String(now)), { fac: o.target, dur: o.dur, now, than: others }];
    applyState(); save();
    answered = `Kaydedildi: ${esc(facName(o.target))} için bu saatlerin en boşu ${dayName(a.r.date).slice(0, 3)} ${clock(a.r.h)}. Bütün sekmeler artık bunu biliyor. Takvim sekmesinden silebilirsiniz.`;
    return a.r;
  }
  if (q.tur === 'tarih') setDay(q.e.id, a.to); else setWeek(q.tur as WeekKind, q.f, q.i, a.to);
  answered = `Kaydedildi: ${q.tur === 'tarih' ? `${esc(q.e.ad)}, ${dayName(a.to)}` : `${esc(facName(q.f))}, ${WEEKS[q.tur as WeekKind].ad} ${weekName(a.to)}`}. Bütün sekmeler artık bunu kesin sayıyor. Takvim sekmesinden değiştirebilirsiniz.`;
  return null;
};

/** One line for the printed plan. */
export const askLine = (o: EventWish, r: Slot, z: Any[]): string => {
  const q = questions(o, r, z)[0]; if (!q) return '';
  const l = q.answers.map((a: Any, i: number): [Any, number] => [a, i]).filter(([a, i]: [Any, number]) => a.go && i), to = (a: Any) => `${dayName(a.r.date)} ${clock(a.r.h)}, ${esc(a.r.v.ad)}`;
  return `<p><b>Önce sorun:</b> ${/<b>(.*?)<\/b>/.exec(ASK[q.tur](q, o))![1]} ${q.tur === 'saat' ? `Planınızdaki saat değilse: ${l.map(([a]: [Any]) => to(a)).join(' ya da ')}.`
    : `Tahmin: ${q.tur === 'tarih' ? dayName(q.date) : weekName(q.date)}. ${l.map(([a, i]: [Any, number]) => `${shifted(q, i)} şuna geçin: ${to(a)}`).join('; ')}.`}</p>`;
};
