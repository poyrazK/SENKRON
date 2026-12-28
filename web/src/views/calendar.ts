// Takvim: the term, what draws students away, what helps, and the weeks that only the faculties know.
import './data.css';
import { knownWeek, theWeek } from '../core/clubs';
import { E, M } from '../core/engine';
import { DAYS, MONTHS, catOptions, clock, dayName, esc, facName, facNames, hallName, num, options, round, weekName } from '../core/format';
import { S, TERM_WEEKS, WEEKS, applyState, save, setDay, setWeek, type WeekKind } from '../core/state';
import type { Any } from '../core/types';
import { fold } from '../ui/fold';
import { $, keepFocus } from '../ui/parts';
import type { View } from '../ui/view';

const FROM = '2026-12-28', LEN = 185, KINDS: Record<WeekKind, string> = { vize: 'vizeler', odev: 'odevler' };
const NOTES: [string, string, number][] = [['2027-01-11', 'Final', 1], ['2027-02-01', 'Yarıyıl tatili', .42], ['2027-03-10', 'Ramazan Bayramı', 1], ['2027-05-17', 'Kurban Bayramı', 1], ['2027-06-06', 'Final', 1]];
let open = 0, count: number[] = [];

const PAGE = `<main class="page tool" id="p-takvim">
  <h1 class="unseen">Takvim</h1><h2 class="title" id="yearTitle"></h2>
  <figure class="year" id="year"></figure>
  <div class="folds after cal">
    ${fold('t0', 'Öğrenciyi etkinlikten çeken şeyler', `<p class="soft">Günü tahmin olanlar, denemelerin yaklaşık %30 kadarında başka bir güne kayar: maç bir gün, konser ve şenlik bir hafta. Doğru günü biliyorsanız yazın.</p><div id="events"></div>`, 'Maçlar, konserler, projeler')}
    ${fold('t1', 'Etkinliğe yardım eden günler', `<p class="soft">Özel günlerin tarihi kesin, etkisi tahmin. Kariyer fuarının ve şenliğin günü örnek; doğrusunu yazın. Vizeden sonraki hafta ve ilk sıcak günler de hesaba katılır.</p><div id="iyiler"></div>`, 'Özel günler, şenlik, kariyer fuarı')}
    ${fold('t2', 'Kulüp etkinlikleri', `<div class="acts"><p class="soft">Ortak haftadan gelir.</p><a class="btn" href="#hafta">Listeyi aç</a></div><div id="kulupler"></div>`, 'Ortak haftadaki plan')}
    ${fold('t3', 'Yeni ekle', `<form class="form slim" id="add">
      <label class="wide">Tür<select id="aTur">${options([['mac', 'Büyük maç'], ['konser', 'Şehirde konser'], ['etkinlik', 'Başka kampüs etkinliği'], ['proje', 'Hocanın verdiği proje'], ['senlik', 'Kampüste büyük gün (şenlik, fuar)'], ['ozel', 'Özel gün (temalı)']])}</select></label>
      <label class="wide">Ad<input type="text" id="aAd" maxlength="60" placeholder="Örneğin: Şampiyonlar Ligi maçı"></label>
      <label><span id="aDateL">Tarih</span><input type="date" id="aDate" value="2027-03-24"></label><label id="aSaatW">Saat<input type="time" id="aSaat" value="20:00"></label>
      <label class="wide" id="aCatW" hidden>Konusu<select id="aCat">${options(catOptions)}</select></label><label class="wide" id="aYerW" hidden>Yeri<select id="aYer">${options(M.venues.map((v: Any) => [v.id, v.ad]))}</select></label>
      <label id="aDeptW" hidden>Bölüm<select id="aDept">${options(M.faculties[0].depts.map((d: string) => [d, d]))}</select></label><label id="aYearW" hidden>Sınıf<select id="aYear">${options([[1, '1'], [2, '2'], [3, '3'], [4, '4']])}</select></label>
      <div class="wide"><button class="btn go">Takvime ekle</button></div></form>`, 'Maç, konser, proje ya da özel gün yazın')}
    <section id="bosH" hidden>${fold('t4', 'Fakültelerin söylediği boş saatler', `<div id="boslar"></div>`, '')}</section>
    ${fold('t5', 'Vize haftaları', `<p class="soft">Tarihler tahmin. Fakültenin sitesinden bakıp doğru haftayı seçin; tahmin doğruysa "Tahmin" düğmesine dokunup kesinleştirin. Kesin olmayan hafta, denemelerin yaklaşık %30 kadarında bir hafta erken ya da geç sayılır.</p><div id="vizeler"></div>`, 'Fakülte fakülte, doğru haftayı seçin')}
    ${fold('t6', 'Proje teslim haftaları', `<p class="soft">Tarihler tahmin; kimse yayımlamıyor. Hocalara sorup doğru haftayı seçin ya da "Tahmin" düğmesine dokunup kesinleştirin. En çok tek fakülteye yapılan etkinlikte işe yarar. Kesin olmayan hafta, denemelerin yaklaşık %50 kadarında bir hafta erken ya da geç sayılır.</p><div id="odevler"></div>`, 'Fakülte fakülte, doğru haftayı seçin')}
  </div>
</main>`;

/* ---------- the term: students on campus, day by day ---------- */
const drawYear = (): void => {
  count = Array.from({ length: LEN }, (_, i) => E.campusCount(E.addDays(FROM, i))); const at = (i: number) => `${(i / LEN * 100).toFixed(3)}%`, top = Math.ceil(Math.max(...count) / 5000) * 5000, y = (n: number) => (100 - n / top * 100).toFixed(2);
  const line = count.map((n, i) => `${i ? 'L' : 'M'}${i} ${y(n)}L${i + 1} ${y(n)}`).join(''), months = count.map((_, i) => E.parse(E.addDays(FROM, i)) as Date).map((d, i) => d.getUTCDate() === 1 ? `<span style="left:${at(i)}">${MONTHS[d.getUTCMonth()]}</span>` : '').join('');
  $('year').innerHTML = `<div class="plot" tabindex="0" role="slider" aria-label="Dönem boyunca kampüsteki öğrenci sayısı" aria-valuemin="0" aria-valuemax="${LEN - 1}">
    ${[1, 2, 3, 4, 5].map(n => n * 10000).filter(n => n <= top).map(n => `<div class="rule" style="top:${y(n)}%"><span>${num(n)}</span></div>`).join('')}<svg viewBox="0 0 ${LEN} 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${line}L${LEN} 100L0 100Z"/><path class="line" d="${line}" vector-effect="non-scaling-stroke"/></svg>
    ${NOTES.map(([d, t, h]) => `<span class="note" style="left:${at(E.dayDiff(FROM, d))};bottom:${h === 1 ? 'calc(100% + 2px)' : h * 100 + '%'}">${t}</span>`).join('')}<i class="hair" hidden><output></output></i></div><div class="months">${months}</div>`;
  const plot = $('year').querySelector<HTMLElement>('.plot')!, hair = plot.querySelector<HTMLElement>('.hair')!; let day = E.dayDiff(FROM, '2027-03-24');
  const point = (i: number) => { day = Math.max(0, Math.min(LEN - 1, i)); const t = `${dayName(E.addDays(FROM, day))}: ${num(round(count[day] / 100) * 100)} öğrenci`; hair.hidden = false; hair.style.left = at(day + .5); hair.style.setProperty('--y', y(count[day]) + '%'); hair.classList.toggle('end', day > LEN * .7); hair.firstElementChild!.textContent = t; plot.setAttribute('aria-valuenow', String(day)); plot.setAttribute('aria-valuetext', t); };
  plot.addEventListener('pointermove', e => { const b = plot.getBoundingClientRect(); point(Math.floor((e.clientX - b.left) / b.width * LEN)); }); plot.addEventListener('pointerleave', () => { if (document.activeElement !== plot) hair.hidden = true; }); plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) point(day); }); plot.addEventListener('blur', () => { hair.hidden = true; });
  plot.addEventListener('keydown', e => { const d = ({ ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); point(day + d); } });
  $('yearTitle').textContent = `Yarıyıl tatilinde Erzurum'da ${num(round(E.campusCount('2027-02-02') / 100) * 100)}, ders döneminde ${num(round(E.campusCount('2027-03-24') / 100) * 100)} öğrenci var`;
};

/* ---------- the weeks of the faculties ---------- */
const showWeeks = (k: WeekKind): void => {
  const { ad, none } = WEEKS[k], box = $(KINDS[k]);
  keepFocus(box, () => { box.innerHTML = M.faculties.map((f: Any) => {
    const l: string[] = M[k].hafta[f.id], board = k === 'vize' && M.vize.kurul.includes(f.id);
    return `<div class="entry term"><span>${esc(f.ad)}${board ? '<small>Kurul sınavları</small>' : ''}</span><div>${l.map((d, i) => {
      const mine = S[k][f.id]?.[i] != null, name = `${esc(f.ad)}: ${board ? `${i + 1}. kurul sınavı` : l.length > 1 ? `${i + 1}. ${ad}` : ad}`;
      return `<select data-fac="${f.id}" data-i="${i}" aria-label="${name}">${none ? `<option value="">${none}</option>` : ''}${TERM_WEEKS.map(w => `<option value="${w}"${w === d ? ' selected' : ''}>${weekName(w)}</option>`).join('')}</select><button class="btn" data-sure="${f.id}" data-i="${i}" aria-pressed="${mine}" aria-label="${name}: ${mine ? 'kesin, tahmine dön' : 'tahmin, kesinleştir'}">${mine ? 'Kesin' : 'Tahmin'}</button>`;
    }).join('')}</div></div>`;
  }).join(''); });
};

/* ---------- the entries ---------- */
/** An entry whose day nobody has announced: the organiser can set the day and confirm it. */
const unsure = (e: Any): boolean => e.src === 'tahmin' || e.src === 'örnek';
const dayBox = (e: Any): string => unsure(e) && e.date ? `<div class="when"><input type="date" data-day="${esc(e.id)}" value="${e.date}" aria-label="${esc(e.ad)}: günü"><button type="button" class="btn" data-ok="${esc(e.id)}" aria-pressed="${!!e.kesin}" aria-label="${esc(e.ad)}, günü: ${e.kesin ? 'kesin, tahmine dön' : 'tahmin, kesinleştir'}">${e.kesin ? 'Kesin' : 'Tahmin'}</button></div>` : '';
const entry = (e: Any, when: string, more: string, tag: string): string => `<div class="entry"><input type="checkbox" id="on-${esc(e.id)}" data-id="${esc(e.id)}"${e.on ? ' checked' : ''}><span class="soft">${when}</span><div><label for="on-${esc(e.id)}">${esc(e.ad)}${more}</label>${dayBox(e)}</div><span class="tag">${unsure(e) ? e.date ? '' : 'örnek' : tag}</span></div>`;
const showHours = (): void => {
  const when = ([d, h]: [number, number], dur: number) => `${DAYS[d]} ${clock(h)} - ${clock(h + dur)}`; $('bosH').hidden = !S.bos.length;
  $('boslar').innerHTML = S.bos.map((b: Any, i: number) => `<div class="entry club"><span class="soft">${when(b.now, b.dur)}</span><span>${esc(facName(b.fac))}<small>Şunlardan daha boş: ${b.than.map((t: [number, number]) => when(t, b.dur)).join(', ')}</small></span><button class="btn quiet" data-del="${i}" aria-label="${esc(facName(b.fac))}, ${when(b.now, b.dur)}: sil">Sil</button></div>`).join('');
};
const showClubs = (W: Any): void => { $('kulupler').innerHTML = W.rows.filter((r: Any) => r.joint).sort((a: Any, b: Any) => a.joint.date + clock(a.joint.h) < b.joint.date + clock(b.joint.h) ? -1 : 1).map(({ o, joint: j }: Any) => `<div class="entry club"><span class="soft">${dayName(j.date)}</span><span>${esc(o.ad)}<small>${clock(j.h)} - ${clock(j.h + o.dur)}, ${esc(j.v.ad)}</small></span><span class="tag">${o.fixed ? 'yeri sabit' : 'ortak plan'}</span></div>`).join('') || '<p class="soft">Ortak haftada etkinlik yok.</p>'; };
const show = (): void => {
  const mine = open; showHours(); showWeeks('vize'); showWeeks('odev');
  const W = knownWeek(); if (W) showClubs(W); else { $('kulupler').innerHTML = '<p class="soft">Hesaplanıyor</p>'; void theWeek().then(z => { if (open === mine && $('kulupler')) showClubs(z); }); }
  const all = [...M.external.map((e: Any) => ({ ...e, d: e.date })), ...M.projects.map((p: Any) => ({ ...p, d: p.due }))].sort((a, b) => a.d < b.d ? -1 : 1), good = [...M.iyi].sort((a: Any, b: Any) => a.date < b.date ? -1 : 1);
  keepFocus($('iyiler'), () => { $('iyiler').innerHTML = good.map((e: Any) => entry(e, `${dayName(e.date)}${e.gun > 1 ? `<small>${e.gun} gün</small>` : ''}`, `<small>${e.gel ? `${esc(hallName(e.yer))}, ${clock(e.at)} - ${clock(e.at + e.len)}. ` : ''}Yararı: ${e.tema.map((t: string) => M.cats[t].ad.toLocaleLowerCase('tr')).join(', ')}${e.fac ? ` (${facNames(e.fac.map((f: string) => M.faculties.find((q: Any) => q.id === f)))})` : ''}</small>`, e.src === 'takvim' ? 'günü kesin' : 'siz eklediniz')).join(''); });
  keepFocus($('events'), () => { $('events').innerHTML = all.map(e => entry(e, dayName(e.d), '', e.src === 'haber' ? 'haberden' : 'siz eklediniz')).join(''); });
};

const kindChanged = (): void => { const t = $<HTMLSelectElement>('aTur').value, p = t === 'proje', big = t === 'senlik', day = t === 'ozel'; $('aCatW').hidden = !big && !day; $('aYerW').hidden = !big; $('aDeptW').hidden = $('aYearW').hidden = !p; $('aSaatW').hidden = p || day; $('aDateL').textContent = p ? 'Teslim tarihi' : 'Tarih'; const d = $<HTMLInputElement>('aDate'); d.value = d.value; };
const add = (e: Event): void => {
  e.preventDefault(); const v = (id: string) => $<HTMLInputElement>(id).value, t = v('aTur'), date = v('aDate'); if (!date) return; const id = 'u' + Date.now(), name = v('aAd').trim(), [h, m] = (v('aSaat') || '20:00').split(':').map(Number), at = h + m / 60;
  if (t === 'proje') S.projects.push({ id, fac: 'muh', dept: v('aDept'), year: +v('aYear'), due: date, days: 6, load: .65, ad: `${v('aDept')} ${+v('aYear')}: ${name || 'proje'}` });
  else if (t === 'ozel') S.gunler.push({ id, date, tema: [v('aCat')], artis: .2, ad: name || 'Özel gün' });
  else if (t === 'senlik') { const cat = v('aCat'), work = ['kariyer', 'seminer', 'tekno']; S.gunler.push({ id, date, gun: 1, at, len: Math.min(8, 23 - at), yer: v('aYer'), cat, gel: .25, pull: .4, tema: work.includes(cat) ? work : ['yemek', 'sosyal', 'espor'], artis: .2, ad: name || 'Şenlik' }); }
  else S.added.push({ id, tur: t, date, at, len: t === 'mac' ? 2 : 3, cat: ({ mac: 'spor', konser: 'muzik', etkinlik: 'sosyal' } as Any)[t], pull: ({ mac: .8, konser: .6, etkinlik: .5 } as Any)[t], ad: name || ({ mac: 'Maç', konser: 'Konser', etkinlik: 'Kampüs etkinliği' } as Any)[t] });
  $<HTMLInputElement>('aAd').value = ''; applyState(); show(); save();
};

export const calendarView: View = {
  open(root) {
    open++; root.innerHTML = PAGE; $<HTMLSelectElement>('aYer').value = 'kutm'; $<HTMLSelectElement>('aYear').value = '3'; drawYear(); show();
    for (const k of Object.keys(KINDS) as WeekKind[]) { const box = $(KINDS[k]);
      box.addEventListener('change', e => { const s = e.target as HTMLSelectElement, { fac, i } = s.dataset; if (fac) { setWeek(k, fac, +i!, s.value); showWeeks(k); } });
      box.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-sure]')?.dataset; if (b) { setWeek(k, b.sure!, +b.i!, S[k][b.sure!]?.[+b.i!] != null ? null : M[k].hafta[b.sure!][+b.i!]); showWeeks(k); } }); }
    for (const id of ['events', 'iyiler']) {
      $(id).addEventListener('click', e => { const ok = (e.target as HTMLElement).closest<HTMLElement>('[data-ok]')?.dataset.ok; if (ok) { setDay(ok, S.tarih[ok] ? null : [...M.external, ...M.iyi].find((q: Any) => q.id === ok).date); show(); } });
      $(id).addEventListener('change', e => { const f = e.target as HTMLInputElement, day = f.dataset.day, own = f.dataset.id; if (day) { if (f.value) { setDay(day, f.value); show(); } } else if (own) { S.off = f.checked ? S.off.filter((x: string) => x !== own) : [...S.off, own]; applyState(); save(); } });
    }
    $('boslar').addEventListener('click', e => { const i = (e.target as HTMLElement).closest<HTMLElement>('[data-del]')?.dataset.del; if (i) { S.bos = S.bos.filter((_: Any, j: number) => j !== +i); applyState(); save(); showHours(); } });
    $('aTur').addEventListener('change', kindChanged); $('add').addEventListener('submit', add);
  },
  close() { open++; },
};
