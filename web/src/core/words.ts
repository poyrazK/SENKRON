// What helps and what hurts an event, in words. Shared by the date check, the planner and the printed plan.
import { E, M } from './engine';
import { clock, dayName, esc, facNames } from './format';
import type { Any, EventWish } from './types';

export const badSky = (c: Any): string => c.cold ? 'Kar fırtınası' : 'Yağmur';
const apart = (gap: number): string => gap ? `, ${gap} gün arayla` : '';

/** Days that help. n > 0 helps, n < 0 hurts. */
export const HELP: Record<string, (q: Any, open: Any) => string> = {
  gun: q => `<b>${esc(q.e.ad)}</b>${apart(q.gap)}: bu tür etkinliğe ilgi artar`,
  senlik: q => q.n > 0 ? `<b>${esc(q.e.ad)}</b>: o gün kampüse çok öğrenci geliyor` : `<b>${esc(q.e.ad)}</b> aynı saatte: öğrenciler orada`,
  rahat: () => '<b>Vizeden sonraki hafta</b>: sınavı biten fakülteler eğlenmek istiyor',
  bahar: (_, open) => open ? '<b>İlk sıcak günler</b>: öğrenciler dışarıda olmak istiyor' : '<b>İlk sıcak günler</b>: gündüz kapalı salona daha az kişi girer',
};

export const WHY: Record<string, (w: Any, c: Any) => string> = {
  senlik: w => HELP.senlik({ ...w, n: -w.n }, 0), bahar: () => HELP.bahar({}, 0), gun: w => HELP.gun(w, 0), rahat: () => HELP.rahat({}, 0),
  vize: w => `<b>Vize haftası</b>: ${facNames(w.facs)} sınavda`,
  duyuru: w => `<b>Duyuru süresi kısa</b>: ${w.gun ? `yalnızca ${w.gun} gün var` : 'etkinlik aynı gün'}`,
  ext: w => `<b>${esc(w.e.ad)}</b>, ${clock(w.e.at)}`,
  donem: (_, c) => `<b>${esc(c.period.ad)}</b>: herkes ders çalışıyor`,
  tatil: (_, c) => `<b>${esc(c.hol.ad)}</b>: çoğu öğrenci evinde`,
  bos: (_, c) => `<b>${esc(c.period.ad)}</b>: çoğu öğrenci Erzurum dışında`,
  ders: () => '<b>Ders saati</b>: öğrencilerin bir bölümü derste',
  proje: () => '<b>Proje teslimi</b> çok yakın',
  odev: w => `<b>Proje teslimleri</b> yakın: ${facNames(w.facs)}`,
  iftar: () => '<b>İftar saatine</b> denk geliyor',
  cuma: () => '<b>Cuma namazı</b> saatine denk geliyor',
  gec: () => '<b>Geç bitiyor</b>: yurt girişi ve son otobüs',
  soguk: () => '<b>Soğuk</b>: mekân açık havada',
  yagis: (_, c) => `<b>${badSky(c)} ihtimali</b> (%${Math.round(c.chance * 100)}): mekân açık havada`,
  kulup: w => `<b>${esc(w.e.ad)}</b>, ${dayName(w.e.date)} ${clock(w.e.h)}: aynı öğrenciler`,
  haftasonu: () => '<b>Hafta sonu</b>: çoğu öğrenci tek bir etkinlik için kampüse gelmez',
  keyif: (_, c) => `<b>Saat erken</b>: ${c.ders && !c.weekend ? 'çoğu öğrencinin dersi bitmemiş, ' : ''}bu tür etkinlik akşam tutuyor`,
  mesai: () => '<b>Geç saat</b>: bu tür etkinlik gündüz tutuyor',
  ogun: () => '<b>Yemek saati</b> değil',
  erken: () => '<b>Sabah erken</b>: dersi olmayan öğrenci o saatte zor gelir',
  yorgun: () => '<b>Uzun ders günü</b>: öğrenciler yorgun',
  ogle: () => '<b>Öğle arası</b>: kimi öğrencinin tek yemek arası',
  sabah: () => '<b>Ertesi sabah erken ders var</b>: geç dönmek istemezler',
  salon: w => w.dolu ? '<b>Salon küçük</b>: ilgilenenlerin hepsi sığmaz' : w.fit < .8 ? '<b>Salon</b> bu tür etkinliğe pek uygun değil' : '<b>Salon</b>: daha yakın ya da daha büyük bir yer var',
};

/** Is there enough time to announce? */
export const noticeText = (o: EventWish, date: string): [ok: 0 | 1, text: string] => {
  const n: number = E.dayDiff(o.duyuru, date), heard: number = E.heard(o, date);
  if (heard >= .95) return [1, `Duyuru için yeterli zaman var (${n} gün). En geç ${dayName(E.announceBy(o, date))} başlayın.`];
  return [0, `Duyuru için ${n ? `yalnızca ${n} gün var` : 'hiç gün yok, etkinlik aynı gün'}: ilgilenenlerin %${Math.round(heard * 100)} kadarı zamanında duyar.`];
};

/** In a full hall a stand or a round adds nothing: more often than this and it is not worth it. */
export const RARE: number = 1 - M.stant.guven - 1e-9;
