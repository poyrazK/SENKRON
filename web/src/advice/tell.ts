// Who to announce to. z = the last value of E.announce.
import { E, M } from '../core/engine';
import { clock, dayName, esc, metres, num, round, share, times, upperFirst } from '../core/format';
import { RARE } from '../core/words';
import type { Any, EventWish, Part, Slot } from '../core/types';

const AWAY: Record<string, (q: Any, exams: boolean) => string> = {
  ders: q => `o saatte öğrencilerinin ${share(1 - q.v)} kadarı derste`, sinav: (_, exams) => exams ? 'vize haftasında' : 'proje teslimi yakın',
  yer: q => `salona uzak (${metres(q.v)})`, orada: () => 'o saatte çoğu kampüste değil',
  ilgi: q => `bu türe ilgisi az (ortalamanın ${share(q.x)} kadarı)`, saat: () => 'bu saat ders programına uymuyor',
};
const NEAR: Record<string, (q: Any) => string> = {
  ders: () => 'o saatte çoğunun dersi yok', yer: q => `salona yakın (${metres(q.v)})`, orada: () => 'o saatte çoğu kampüste',
  ilgi: q => q.x >= 1.45 ? `bu türe ilgisi ortalamanın ${times(q.x)} katı` : 'bu türe ilgisi ortalamanın üstünde', saat: () => 'bu saat ders programına uyuyor',
};
const against = (q: Any, r: Slot): string[] => { const exams = E.sitting(r.c, 'all').facs.includes(q.f); return q.neden.filter((w: Any) => w.log < -.13).slice(0, 2).map((w: Any) => AWAY[w.tur](w, exams)); };
const inFavour = (q: Any): string[] => q.neden.filter((w: Any) => w.log > .1 && NEAR[w.tur]).slice(0, 2).map((w: Any) => NEAR[w.tur](w));
const boards = (z: Any): string => !z.boards.length ? '' : `${z.boards.length > 1 ? 'Ortak afiş yerleri' : 'Ortak afiş yeri'}: ${z.boards.map((b: Any, i: number) => `${esc(b.ad)} (${i ? share(b.pay) : `bu fakültelerdeki öğrencilerin ${share(b.pay)} kadarı geçiyor`})`).join(', ')}.`;

export const tellPart = (o: EventWish, r: Slot, z: Any, hasStand = false): Part => {
  const title = 'Kimlere duyurmalı?', strong = o.promo === 'guclu', say = (body: string): Part => ({ title, body });
  if (!z) return say('<p class="soft">Fakülteler farklı tahminlerle deneniyor.</p>');
  if (z.none) return say('<p>Etkinlikten önceki hafta fakültelerde ders yok. Afiş ve sınıf duyurusu az kişiye ulaşır; internetten duyurun.</p>');
  const go: Any[] = z.list.filter((q: Any) => q.go), next: Any[] = z.list.filter((q: Any) => !q.go), rows = go.length ? go : next;
  if (!go.length && (z.full || z.often >= RARE)) return say(`<p>${z.full ? 'Salon zaten doluyor' : `Denemelerin ${share(z.often)} kadarında salon kendiliğinden doluyor`}, ayrıca bir fakülteye gitmeye gerek yok.</p>`);
  if (!rows.length) return say('<p>Hiçbir fakülteye ayrıca gitmek emeğe değmez. Genel duyuru yeter.</p>');

  const U = M.tur, one = `Bir tur: ${U.gorevli} görevli, ${U.saat} saat; kapılara afiş, derslerde kısa duyuru.`, many = go.length > 1;
  const lead = !go.length
    ? `<p><b>Ayrı bir tur emeğe değmez.</b> Hiçbir fakülte harcanan saatin karşılığını denemelerin çoğunda vermiyor. Yine de bir yere gidecekseniz buradan başlayın. ${one}</p>`
    : `<p><b>${`Bu ${many ? go.length + ' ' : ''}${go.some((q: Any) => q.f.myo) ? 'birime' : 'fakülteye'}`} ${strong ? 'öncelik verin' : 'gidin'}.</b> ${many ? 'Turlar' : 'Tur'} yaklaşık ${num(round(z.total))} kişi ${strong ? 'getirir; bu sayı beklenen katılımın içinde' : `daha getirir, çoğu denemede ${num(Math.round(z.low))} ile ${num(Math.round(z.high))} arası`}. ${one}${z.big && z.big.n < .87 * z.total ? ` ${many ? `En büyük ${go.length} fakülteye` : 'En büyük fakülteye'} gitseydiniz yaklaşık ${num(round(z.big.n))} kişi gelirdi.` : ''}</p>`;

  const row = (q: Any) => {
    const good = inFavour(q).join(', ') || (q.f.n >= 3000 ? `büyük ${q.f.myo ? 'okul' : 'fakülte'}, ${num(q.f.n)} öğrenci` : ''), bad = against(q, r)[0], text = [good, bad && 'ama ' + bad].filter(Boolean).join(', ');
    return `<li><b class="when">${dayName(q.date)}</b><span><b>${esc(q.f.ad)}</b>, ${clock(q.h)} - ${clock(q.h + U.saat)}<small>Yaklaşık ${num(Math.max(1, q.n))} kişi${strong ? '' : ' daha'}. ${text ? upperFirst(text) + '. ' : ''}O iki saatte derste yaklaşık ${num(round(q.inn))} öğrenci var.${q.ilk.length ? ` Önce şu bölümler: ${q.ilk.map(esc).join(', ')}.` : ''}${q.go ? ` ${z.kez} denemenin ${q.ok} tanesinde emeğe değdi.` : ''}</small></span></li>`;
  };
  const left = z.others.map((q: Any) => `<li><span><b>${esc(q.f.ad)}:</b> ${(q.yok ? ['etkinlikten önceki hafta dersi yok'] : against(q, r)).join(', ') || 'engel yok, ama aynı emekle daha az kişi gelir'}.</span></li>`).join('');
  return say(lead + `<ul class="lines">${rows.map(row).join('')}</ul>`
    + (go.length && next.length ? `<p>Vaktiniz kalırsa sırada: ${next.map(q => `${esc(q.f.ad)} (yaklaşık ${num(Math.max(1, q.n))} kişi)`).join(', ')}.</p>` : '')
    + (z.boards.length ? `<p>${boards(z)}</p>` : '')
    + (left ? `<p><b>Neden öteki büyük fakülteler değil?</b></p><ul class="lines plain">${left}</ul>` : '')
    + (hasStand && go.length ? '<p class="soft">Stant ve turlar aynı öğrencilerin bir kısmına ulaşır, iki sayıyı toplamayın.</p>' : ''));
};
