// Ders saatleri: how many students sit in class at every hour of a week.
import './data.css';
import { E, M } from '../core/engine';
import { audiences, clock, esc, num, options, share } from '../core/format';
import { S, save } from '../core/state';
import type { Any } from '../core/types';
import { arrive } from '../ui/motion';
import { fold } from '../ui/fold';
import { $, bind, fillFields } from '../ui/parts';
import type { View } from '../ui/view';

const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'], FIELDS = ['dtarget', 'dterm'], g = globalThis as Any;
/** The table's lines are classic top-level constants, so they are not on globalThis. */
declare const TIMETABLE: Any[];
let answered = false;

const PAGE = `<main class="page tool" id="p-dersler">
  <h1 class="unseen">Ders saatleri</h1>
  <div class="form slim"><label>Kim?<select id="dtarget">${options(audiences)}</select></label><label>Dönem<select id="dterm">${options([['guz', 'Güz'], ['bahar', 'Bahar']])}</select></label></div>
  <h2 class="title" id="dTitle" aria-live="polite"></h2>
  <p class="soft" id="dNote" hidden></p>
  <div class="scroll block"><table id="dGrid" class="heat"></table></div>
  <div class="folds after">${fold('dRead', 'Bu tablo nasıl okunur?', '<p id="dText"></p>', 'Kutudaki sayı, derste olan öğrencilerin yüzdesi')}
  ${fold('dFrom', '<h2>Programlar nereden geldi?</h2>', `<p id="dWhence"></p>
  <div class="scroll"><table id="dSrc" class="plain"></table></div>`, 'Hangisi yayımlanmış, hangisi tahmin')}</div>
</main>`;

const PUBLISHED = `Mühendislik Fakültesi'nin yayımladığı haftalık programlar. Bu yılın programları henüz eklenmedi; her bölüm için ulaşılabilen en yeni yıl kullanılıyor. Bağlantılar dosyanın web arşivindeki kopyasını açar. Bölümlere düşen öğrenci sayısı tahmindir.`;

const show = (): void => {
  save(); fillFields(S, FIELDS); const L: Any[][] = E.classLoad(S.dtarget, S.dterm), src: Any[] = g.TIMETABLE_SOURCES || [], muh = S.dtarget.startsWith('muh'), dept: string = muh ? S.dtarget.slice(4) : '', all = S.dtarget === 'all', away = muh ? 'çevrim içi' : all ? 'çevrim içi ya da kampüs dışında' : 'kampüs dışında';
  const work = L.flatMap((r, d) => r.filter(c => c.h >= 9 && c.h < 18).map(c => ({ ...c, d, all: c.here + c.online }))), low = work.reduce((a, b) => b.all < a.all ? b : a), high = work.reduce((a, b) => b.all > a.all ? b : a), title = `En az ders ${DAYS[low.d]} ${clock(low.h)}, en çok ders ${DAYS[high.d]} ${clock(high.h)}`;
  if ($('dTitle').textContent !== title) { $('dTitle').textContent = title; arrive($('dTitle'), !answered); answered = true; }
  $('dText').textContent = `${DAYS[low.d]} ${clock(low.h)}: öğrencilerin ${share(low.all)} kadarı derste. ${DAYS[high.d]} ${clock(high.h)}: ${share(high.all)} kadarı. 09:00 ile 18:00 arasına bakıldı. Kutudaki sayı derste olanların yüzdesi, ${muh ? 'çevrim içi dersler' : all ? 'çevrim içi dersler ve kampüs dışındaki uygulamalar' : 'kampüs dışındaki uygulamalar'} dahil.`;
  $('dNote').hidden = muh; $('dNote').innerHTML = all ? `Mühendislik programları fakültenin yayımladıkları, öteki ${M.faculties.length - 1} birimin haftası <b>tahmin</b>.` : '<b>Tahmin.</b> Programın aslı elimizde yok; hafta, bölümün türüne göre olası biçimde kuruldu.';
  $('dGrid').innerHTML = `<thead><tr><th><span class="unseen">Gün</span></th>${L[0].map(c => `<th scope="col">${clock(c.h)}</th>`).join('')}</tr></thead><tbody>${L.map((r, d) => `<tr><th scope="row">${DAYS[d]}</th>${r.map(c => { const v = c.here + c.online, mark = d === low.d && c.h === low.h ? ' low' : d === high.d && c.h === high.h ? ' high' : ''; return `<td title="${DAYS[d]} ${clock(c.h)}: binada ${share(c.here)}, ${away} ${share(c.online)}"><div class="${mark.trim()}" style="--v:${Math.min(1, v / .8).toFixed(3)}">${Math.round(v * 100)}</div></td>`; }).join('')}</tr>`).join('')}</tbody>`;
  const only = (d: string, t: string) => new Set(TIMETABLE.filter(r => !r.fac && r.dept === d && r.term === t).map(r => r.year)).size === 1 ? ' (yalnızca 1. sınıf)' : '', link = (d: string, t: string) => src.filter(x => !x.fac && x.dept === d && x.term === t).map(x => `<a href="${esc(x.url)}">${esc(x.donem)}</a>${only(d, t)}`).join(', ') || 'yok, tahmin';
  $('dWhence').innerHTML = muh ? PUBLISHED : `${all ? '' : 'Bu hafta tahmin. '}Ders, laboratuvar, stüdyo, klinik ve uygulama günlerinin sayısı bölümün türüne göre seçildi. Günler ve saatler gerçek programdan farklı olabilir; sağlamlık denemesinde her seferinde yeniden kurulur.${M.ders.sayfa[S.dtarget] ? ` <a href="${M.ders.sayfa[S.dtarget]}">Resmi program sayfası</a>` : ''}`;
  if (!muh) { $('dSrc').innerHTML = `<thead><tr><th scope="col">Sınıf</th><th scope="col">Haftada binada</th><th scope="col">${away[0].toLocaleUpperCase('tr') + away.slice(1)}</th></tr></thead><tbody>${E.classYears(S.dtarget, S.dterm).map((q: Any) => `<tr><th scope="row">${q.year}. sınıf</th><td>${num(Math.round(q.here))} saat</td><td>${q.away < .5 ? 'yok' : num(Math.round(q.away)) + ' saat'}</td></tr>`).join('')}</tbody>`; return; }
  $('dSrc').innerHTML = `<thead><tr><th scope="col">Bölüm</th><th scope="col">Güz programı</th><th scope="col">Bahar programı</th></tr></thead><tbody>${M.faculties[0].depts.filter((d: string) => !dept || d === dept).map((d: string) => `<tr><th scope="row">${esc(d)}</th><td>${link(d, 'guz')}</td><td>${link(d, 'bahar')}</td></tr>`).join('')}</tbody>`;
};

export const classesView: View = { open(root) { root.innerHTML = PAGE; answered = false; bind(S, FIELDS, show); show(); } };
