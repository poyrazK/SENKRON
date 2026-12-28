// What speaks for (1) and against (0) a place and an hour. Shared by the event planner and the printed plan.
import { E, M } from '../core/engine';
import { clock, esc, facNames, hallName, meet, num, round, share } from '../core/format';
import { HELP, WHY, badSky, noticeText } from '../core/words';
import type { Any, EventWish, Scene, Slot } from '../core/types';

const plain = (t: string): string => t.replace(/<\/?b>/g, '');
const deg = (t: number): string => String(Math.round(t) || 0).replace('-', '−');
/** Is a week of this faculty near that day only a guess? */
const hazy = (k: 'vize' | 'odev', f: string, date: string): boolean => M[k].hafta[f].some((d: string, i: number) => d && !E.certain(M[k].kesin[f], i) && Math.abs(E.dayDiff(d, date)) <= 13);
/** Which faculties of the audience sit exams that day. A guess may be a week off, so a day next to one deserves a word too. */
const examNote = (date: string, target: string) => {
  const now = E.sitting(E.day(date), target), at = (n: number) => { const q = E.sitting(E.day(E.addDays(date, n)), target), facs = q.facs.filter((f: Any) => hazy('vize', f.id, date) && !now.facs.includes(f)); return { n, facs, share: facs.length ? q.share : 0 }; };
  const side = [at(7), at(-7)].sort((a, b) => b.share - a.share)[0]; return { now, side: side.share >= .3 ? side : null };
};

/** around = matches and concerts in the days that were searched. */
export const reasons = (o: EventWish, r: Slot, around: Any[], sc: Scene): [ok: 0 | 1, text: string][] => {
  const why: [0 | 1, string][] = [], c = r.c, pct = (n: number) => `%${Math.round(n * 100)}`, about = (n: number) => `yaklaşık ${num(round(n))} kişi`;
  const near = c.camp.filter((e: Any) => e.id !== o.self && meet(e.target, o.target)), sameDay = near.filter((e: Any) => !e.gap), clash = sameDay.filter((e: Any) => e.h - .25 < r.h + o.dur && r.h - .25 < e.h + e.dur), later = sameDay.filter((e: Any) => !clash.includes(e)), names = (l: Any[]) => l.map(e => `${esc(e.ad)} (${clock(e.h)}, ${hallName(e.v)})`).join(', ');
  if (r.free > .97) why.push([1, 'O saatte hedef öğrencilerin hiç dersi yok.']); else if (r.free > .8) why.push([1, `Hedef öğrencilerin ${pct(r.free)} kadarı o saatte derste değil.`]); else why.push([0, `Hedef öğrencilerin ${pct(1 - r.free)} kadarı o saatte derste.`]);
  const H = E.hourCost(o, c, r), t = M.cats[o.cat].aksam;
  if (!o.credit) {                                     // what the hour itself does, from the students' timetables
    if (t > 0 && c.ders && !c.weekend && !c.hol && H.done > .6 && r.free <= .97) why.push([1, `Akşam etkinliği için uygun: hedef öğrencilerin ${pct(H.done)} kadarının o günkü dersleri bitmiş olur.`]);
    if (t < 0 && !H.lost.some((q: Any) => q[0] === 'mesai' && q[1] > .02 * r.demand)) why.push([1, 'Bu tür etkinlik gündüz tutuyor, saat buna uygun.']);
    for (const [q, n] of H.lost.filter((q: Any) => q[1] >= 5 && q[1] >= .08 * r.demand).slice(0, 2)) why.push([0, `${plain(WHY[q]({}, c))} (${about(n)}).`]);
  }
  if (o.duyuru && !o.credit) why.push(noticeText(o, r.date));
  if (r.near > 200 && !c.weekend) why.push([1, `Dersi yeni biten ya da az sonra başlayacak yaklaşık ${num(round(r.near))} öğrenci zaten kampüste.`]);
  if (r.fill > .97) why.push([0, `Salon dolar. İlgi ${num(round(r.demand))} kişi, yer ${num(r.v.cap)} kişi.`]); else if (r.fill < .35 && r.v.cap > 100 && !r.v.meydan) why.push([0, `Mekânın yalnızca ${pct(r.fill)} kadarı dolar, boş görünebilir.`]);
  if (c.weekend) why.push([0, 'Hafta sonu: şehirdeki öğrencilerin çoğu tek bir etkinlik için kampüse gelmez.']);
  if (r.v.open && c.chance >= .03) why.push([0, `${badSky(c)} ihtimali yaklaşık ${pct(c.chance)}: olursa çoğu kişi açık havaya gelmez. Beklenen sayı bunu hesaba katar.`]);
  else if (!r.v.open && !c.cold && c.chance >= .1 && o.env !== 'in' && M.venues.some((v: Any) => v.open && v.fit[o.cat] >= .8)) why.push([1, `Kapalı yer: yağmur ihtimali (yaklaşık ${pct(c.chance)}) sorun olmaz.`]);
  if (r.v.open) why.push([r.T > 10 ? 1 : 0, `Açık havada yaklaşık ${deg(r.T)} °C beklenir.`]); else if (r.T < 0) why.push([1, `Dışarısı yaklaşık ${deg(r.T)} °C, kapalı mekân doğru seçim.`]);
  for (const e of r.ext) if (e.cat) why.push([0, `Aynı saatte: ${esc(e.ad)}.`]);
  if (clash.length) why.push([0, `Aynı saatte başka kulüp: ${names(clash)}.`]);
  if (later.length) why.push([0, `Aynı gün başka kulüp: ${names(later)}.`]);
  if (sc.camp.length && near.length && !sameDay.length) why.push([1, 'O gün başka kulübün etkinliği yok.']);
  const cost: number = sc.camp.length ? E.toll(o, r, sc).reduce((a: number, q: Any) => a + q.lost, 0) : 0; if (cost >= 10) why.push([0, `Öteki kulüplerin etkinliklerinden ${about(cost)} alır.`]);
  for (const p of c.proj) if (o.target === 'all' || o.target === 'muh' || o.target === 'muh:' + p.dept) { const n = E.dayDiff(c.date, p.due); why.push([0, `${esc(p.ad)} teslimi ${n || 'bugün'}${n ? ' gün sonra' : ''}; o sınıfın çoğu gelmez.`]); }
  if (c.hol) why.push([0, `${esc(c.hol.ad)}: şehir dışından gelen öğrencilerin çoğu evinde.`]);
  if (c.away < .5 && !c.hol) why.push([0, `${esc(c.period.ad)}: öğrencilerin çoğu Erzurum dışında.`]);
  if (c.free < .7) why.push([0, `${esc(c.period.ad)}: herkes ders çalışıyor.`]);
  for (const q of E.helps(o, r)) why.push([q.n > 0 ? 1 : 0, `${plain(HELP[q.tur](q, r.v.open))} (yaklaşık ${q.n > 0 ? '+' : '−'}${num(round(Math.abs(q.n)))} kişi).`]);
  const { now, side } = examNote(r.date, o.target); if (now.share > .02) why.push([0, `Vize haftası: ${facNames(now.facs)}${now.share < .98 ? ` (hedef öğrencilerin ${pct(now.share)} kadarı)` : ''} sınavda.`]);
  const due = E.dues(c, o.target); if (due.share > .03) why.push([0, `Proje teslimleri yakın: ${facNames(due.facs)}. Hedef öğrencilerin boş zamanı yaklaşık ${share(due.share)} azalır.${due.facs.slice(0, 2).some((f: Any) => hazy('odev', f.id, r.date)) ? ' Haftası tahmin; doğrusunu Takvim sekmesine yazın.' : ''}`]);
  if (side) why.push([0, `Vize haftası tahmin: ${facNames(side.facs)} için bir hafta ${side.n > 0 ? 'erken' : 'geç'} olursa bu güne denk gelir. Doğrusunu Takvim sekmesine yazın.`]);
  if (c.ram) { const dusk = clock(Math.round(c.sunset * 12) / 12); why.push(r.iftar < 1 ? [0, `İftar saatine (${dusk}) denk geliyor.`] : [1, `İftarla çakışmıyor (iftar yaklaşık ${dusk}).`]); }
  if (r.cuma < 1) why.push([0, 'Cuma namazı saatine denk geliyor.']);
  if (r.late < 1) why.push([0, 'Geç bitiyor: yurt girişi ve son otobüs sorun olur.']);
  const missed = around.filter(e => e.cat && e.date !== r.date && !(o.cat === 'spor' && e.cat === 'spor')); if (missed.length) why.push([1, `Şunlardan kaçınıldı: ${[...new Set(missed.map(e => esc(e.ad)))].slice(0, 3).join('; ')}.`]);
  return why;
};
