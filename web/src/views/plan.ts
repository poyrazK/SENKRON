// Etkinlik planı: everything about one event on a single A4 page, to print or to save as a PDF.
import './plan.css';
import { askLine } from '../advice/ask';
import { riskRows } from '../advice/backup';
import { reasons } from '../advice/reasons';
import { inOrder, pays } from '../advice/twice';
import { weigh } from '../advice/weigh';
import { aftermath, hoursOf, itself, needWeek, sceneOf } from '../core/clubs';
import { E, M, Pool, isCurrent, newJob } from '../core/engine';
import { clock, dayName, esc, facName, lowerFirst, num, round, seats, targetName } from '../core/format';
import { S, save, told } from '../core/state';
import { RARE, sizeHint } from '../core/words';
import type { Any } from '../core/types';
import { sectionOf } from '../nav';
import { $ } from '../ui/parts';
import type { View } from '../ui/view';

const g = globalThis as Any, WIDE = 794;
let size: ResizeObserver;
// Inside claude.ai a page may neither print nor download by itself: there the viewer offers the file. Everywhere else the page does both
const hosted = !!g.claude?.use; let saver: Promise<Any> | null = null;

const PAGE = `<main class="page" id="p-plan"><h1 class="unseen">Etkinlik planı</h1>
  <div class="planbar"><div class="form"><label>Etkinlik adı<input id="pname" maxlength="80" placeholder="Örneğin: Bahar oyunu"></label><label>Düzenleyen<input id="porg" maxlength="60" placeholder="Örneğin: Tiyatro kulübü"></label></div>
  <div class="acts"><button class="btn quiet" id="planBack">Geri</button><span id="planGo" class="acts" hidden><button class="btn go" id="planPdf">PDF indir</button><button class="btn" id="planPrint">Yazdır</button></span><span id="planSay" class="soft" role="status"></span></div></div>
  <div class="desk"><div id="paper"><article id="sheet" lang="tr"><p>Hazırlanıyor</p></article></div></div></main>`;

/** Long names or many stands: first tighten the page in two steps, then drop good reasons. Bad ones always stay. */
const squeeze = (): void => { const s = $('sheet'), over = () => { const e = s.lastElementChild as HTMLElement; return e.offsetTop + e.offsetHeight > s.clientHeight - parseFloat(getComputedStyle(s).paddingBottom) + .5; }, li = [...s.querySelectorAll<HTMLElement>('li.ok')].slice(1); s.className = ''; li.forEach(l => { l.hidden = false; }); for (const how of ['tight', 'tight dense']) if (over()) s.className = how; while (over() && li.length) li.pop()!.hidden = true; };
const names = (): void => { const h = $('shName'); if (!h) return; h.textContent = S.pname.trim() || `${M.cats[S.sheet.o.cat].ad} etkinliği`; h.className = h.textContent!.length > 34 ? 'long' : ''; $('shOrg').textContent = S.porg.trim(); $('shOrg').hidden = !S.porg.trim(); squeeze(); };
const fit = (): void => { const p = $('paper'); if (p) p.style.setProperty('--k', String(Math.min(1, p.parentElement!.clientWidth / WIDE))); };
const longDay = (d: string): string => E.parse(d).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });

const run = async (): Promise<void> => {
  const me = newJob(), still = () => isCurrent(me), { date, h, kar, two: second } = S.sheet; await needWeek(E.addDays(date, -7), 15); if (!still()) return;
  const sc = sceneOf(kar, E.addDays(date, -7), 15), v = M.venues.find((q: Any) => q.id === S.sheet.v), o = itself({ ...S.sheet.o, duyuru: told(date) }, date, h, S.sheet.v, sc), z0 = await Pool.run('own', [o, { date, h, v }, sc]); if (!still()) return; const { A } = z0;
  if (!A || A.taken) { $('sheet').innerHTML = `<p>${A ? `Bu salon o saatte dolu: ${esc(A.taken.ad)}, ${hoursOf(A.taken)}.` : (o.duyuru || '') > date ? 'Bu tarih duyurudan önce.' : 'Bu salon o gün kullanılamıyor.'} Geri dönüp başka bir salon ya da gün seçin.</p>`; return; }
  const { x } = A, { trust, days, val, me: mine, cost, good } = weigh(z0), t = trust.get(x), most = Math.max(1, ...days.map(d => val(d.r)));
  // two sessions: the numbers of both together, in the order of the calendar. The other session is the way out if one cannot take place
  const T2 = second && E.pair(o, { date, h }, second, v, sc), when = (go: Any, ...a: Any[]) => go ? Pool.run(...a) : null, list: Any[] = T2 ? [T2.a, T2.b].map((q: Any, i: number) => ({ o, r: { ...q, demand: T2.want[i] } })) : [{ o, r: x }];
  const [sure2, P, L, Z, Q, alone] = await Promise.all([when(T2, 'trustSecond', [o, T2, sc]), when(!o.credit, 'safeStands', [list, { staff: 3, max: 3 }, sc]), when(!o.credit, 'announce', [o, list[0].r, sc]), when(!T2, 'backup', [o, x, aftermath(sc, date)]), when(!T2, 'askFirst', [{ ...o, from: E.addDays(date, -7), days: 15 }, x, { rivals: A.rivals }, sc]), when(T2, 'trustOwn', [o, T2?.a, [T2?.a, T2?.b], sc])]); if (!still()) return;
  const z2 = T2 && { T: T2, sure: sure2 }, two = z2 ? inOrder(z2) : null, sum = two ? two[0].n + two[1].n : mine, full = Math.round(sum / v.cap / (two ? 2 : 1) * 100), start: string = two ? two[0].r.date : date, heard: number = two ? two[0].r.heard : x.heard;
  const mix: Record<string, number> = {}; if (T2) [T2.a, T2.b].forEach((q: Any, i: number) => { for (const f in q.byFac) mix[f] = (mix[f] || 0) + q.byFac[f] * T2.n[i] / q.demand; });
  const facs = Object.entries<number>(two ? mix : x.byFac).sort((a, b) => b[1] - a[1]).filter(f => f[1] >= 1).slice(0, 5), whole: number = T2 ? T2.people : x.people, nth = (i: number) => two![0].r === list[i].r || two![0].r.date === list[i].r.date && two![0].r.h === list[i].r.h ? 1 : 2;

  /* who to tell, and the stands */
  const first3: Any[] = L?.list.filter((q: Any) => q.go) || [], tours = !first3.length ? '' : `<p>Önce ${`bu ${first3.some(q => q.f.myo) ? 'birim' : 'fakülte'}${first3.length > 1 ? 'lere' : first3[0].f.myo ? 'e' : 'ye'}`} gidin: ${first3.map(q => `<b>${esc(q.f.ad)}</b> (${dayName(q.date)} ${clock(q.h)})`).join(', ')}.${L.boards.length && !P?.stands.some((s: Any) => s.ad === L.boards[0].ad) ? ` Ortak afiş yeri: ${esc(L.boards[0].ad)}.` : ''}</p>`;
  const notice = !o.duyuru || o.credit ? '' : `<p>${heard >= .95 ? `Duyuruya en geç <b>${longDay(E.announceBy(o, start))}</b> günü başlayın.` : `<b>Duyuruya hemen başlayın.</b> Süre kısa olduğu için ilgilenenlerin %${Math.round(heard * 100)} kadarı zamanında duyar.`}</p>`;
  const stands = P?.stands.length ? `<table>${P.stands.map((s: Any) => `<tr><td><b>${dayName(s.date)}</b></td><td>${clock(s.from)} - ${clock(s.to)}</td><td>${esc(s.ad)}</td>${two ? `<td>${nth(s.e)}. seans için</td>` : ''}<td>${s.p} görevli</td></tr>`).join('')}</table><p>${P.stands.length > 1 ? 'Stantlar birlikte' : 'Stant'} yaklaşık ${num(round(P.total))} kişi daha getirir. Bu sayı yukarıdaki katılıma eklenmedi.</p>`
    : `<p>${o.credit ? 'Ders kredisi veren etkinlik için stant gerekmez.' : P.full.every(Boolean) ? 'Salon zaten doluyor, stant gerekmez.' : P.often.every((q: number, i: number) => P.full[i] || q >= RARE) ? 'Salon sık sık kendiliğinden doluyor, stant kurmaya değmez.' : 'Stant kurmaya değmez. Tanıtımı başka yoldan yapın.'}</p>`;

  /* why this day and hour */
  const all = reasons(o, x, days.flatMap(d => d.c.ext), sc).filter(([, w]) => !w.startsWith('Mekânın yalnızca') && !w.startsWith('Duyuru için yeterli') && !((two || full < 97) && w.startsWith('Salon dolar'))), b = A.best, hint = z2 ? null : sizeHint(o, x, mine, sc), one = z2 ? Math.min(v.cap, round(z2.sure.one[0])) : 0, bad: [0 | 1, string][] = [...(hint?.use ? [[0, `Salon çok büyük: ${esc(hint.use.v.ad)} yeter, ${num(hint.use.v.cap)} kişilik.`] as [0, string]] : []), ...all.filter(w => !w[0])].slice(0, 4);
  const lead: [0 | 1, string] = z2 && pays(z2) ? [1, `İkinci seans yaklaşık ${num(sum - one)} kişi ekler. Tek seansta ${num(one)} kişi gelirdi.`] : hint?.few ? [0, 'Bu etkinliğe çok az kişi gelir. Daha geniş bir kitleye duyurmayı düşünün.'] : good ? [1, 'Bir hafta öncesi ve sonrasındaki en iyi seçeneklerden biri.'] : [0, `En iyi seçenek yaklaşık ${num(cost)} kişi fazla getirir: ${dayName(b.date)} ${clock(b.h)}, ${esc(b.v.ad)}.`], why = [lead, ...all.filter(w => w[0]).slice(0, 5 - bad.length), ...bad];

  /* if something goes wrong */
  const lone = (q: Any) => seats(q.r, alone[q.r === T2.a ? 0 : 1].n), spare = two ? `<p>Bir seans yapılamazsa herkesi ötekine çağırın: 1. seansa yaklaşık <b>${num(lone(two[0]))}</b>, 2. seansa <b>${num(lone(two[1]))}</b> kişi gelir.</p>`
    : `<table class="shr">${(Z ? riskRows(x, Z) : []).map(q => `<tr><td><b>${q.ad}</b>${q.sans ? ` %${q.sans}` : ''}</td><td>${q.yap}${q.yoksa ? `<small>Erteleyemezseniz: ${lowerFirst(q.yoksa.yap)}, ${num(q.yoksa.n)}&nbsp;kişi</small>` : ''}</td><td>${num(q.n)} kişi</td><td>${q.go ? 'Karar: ' + dayName(q.son) : ''}</td></tr>`).join('')}</table>`;

  $('sheet').innerHTML = `<div class="sh0"><span>Etkinlik planı</span><span>Kampüs nabzı ile hazırlandı</span></div>
  <h1 id="shName"></h1><p class="shx"><b id="shOrg"></b><span>${M.cats[o.cat].ad}${o.cat2 ? ' ve ' + M.cats[o.cat2].ad.toLocaleLowerCase('tr') : ''}${o.paid ? ', biletli' : ''}</span><span>Kime: ${esc(targetName(o.target))}</span></p>
  <div class="shb">${(two || [{ r: x, n: mine }]).map((q, i) => `<div><small>${two ? `${i + 1}. seans` : 'Gün'}</small><b>${longDay(q.r.date)}</b></div><div><small>Saat</small><b>${clock(q.r.h)} - ${clock(q.r.h + o.dur)}</b></div>${two ? `<div><small>Beklenen</small><b>${num(q.n)} kişi</b></div>` : ''}`).join('')}<div${two ? ' class="all"' : ''}><small>Yer</small><b>${esc(v.ad)}</b></div></div>
  <div class="sh2"><section><h2>Beklenen katılım</h2><p class="shn"><b>${num(sum)}</b> kişi</p><p>${two ? `İki seansta toplam. Çoğu denemede ${num(round(z2!.sure.all[1]))} ile ${num(Math.min(2 * v.cap, round(z2!.sure.all[2])))} kişi arası. Her seansta ${num(v.cap)} yer var.` : `Çoğu denemede ${num(round(t.low))} ile ${num(Math.min(v.cap, round(t.high)))} kişi arası. ${num(v.cap)} kişilik yerin %${full} kadarı dolar.`}</p></section>
  <section><h2>Aynı yer ve saat, öteki günler</h2><div class="shd">${A.days.map((d: Any) => `<div class="${d.date === date || two?.some(q => q.r.date === d.date && q.r.h === h) ? 'me' : ''}">${d.r ? `<i style="height:${val(d.r) / most * 84}px"></i>` : ''}<small>${E.parse(d.date).getUTCDate()}</small></div>`).join('')}</div><p class="sht">${dayName(A.days[0].date)} ile ${dayName(A.days.at(-1).date)} arası. ${two ? 'Tek seanslık katılım. Koyu olanlar bu saatteki seanslar.' : 'Koyu olan bu planın günü.'}${days.length < A.days.length ? ' Boş günlerde salon dolu.' : ''}</p></section></div>
  <div class="sh2"><section><h2>Neden bu gün ve saat?</h2><ul>${why.map(([ok, w]) => `<li class="${ok ? 'ok' : ''}"><b>${ok ? '+' : '−'}</b><span>${w}</span></li>`).join('')}</ul></section>
  <section><h2>En çok kimler gelir?</h2>${facs.map(([id, n]) => `<div class="shf"><span>${esc(facName(id))}</span><span><i style="width:${n / facs[0][1] * 100}%"></i></span><span>${num(round(n * sum / whole))}</span></div>`).join('')}</section></div>
  <section><h2>Duyuru ve stantlar</h2>${notice}${tours}${stands}</section>
  <section><h2>Aksilik olursa</h2>${spare}${Q ? askLine(o, x, Q) : ''}</section>
  <div class="shs"><div>Düzenleyen, imza</div><div>Fakülte onayı</div></div>
  <p class="she">Katılım sayıları tahmindir: tahminler ${t.kez} kez rastgele değiştirildi, ortadaki sonuç yazıldı. Hackathon prototipi, üniversitenin resmi belgesi değildir.</p>`;
  $('planGo').hidden = false; await document.fonts.ready; if (!still()) return; names(); fit();
};

const savePdf = async (): Promise<void> => {
  const b = $<HTMLButtonElement>('planPdf'), say = (t: string) => { $('planSay').textContent = t; }, filename = `etkinlik-plani-${S.sheet.date}.pdf`; b.disabled = true; say('');
  try {
    const data: Blob = await g.pageToPdf($('sheet'), $('shName').textContent);
    if (hosted) await (await saver).save({ filename, data }); else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
    say('PDF kaydedildi.');
  } catch (e) { const code = (e as Any)?.code; say(code === 'declined' ? '' : code === 'rate_limited' ? 'Biraz bekleyip yeniden deneyin.' : 'PDF kaydedilemedi. Sayfayı bir tarayıcıda açıp yeniden deneyin.'); }
  b.disabled = false;
};

export const planView: View = {
  open(root) {
    root.innerHTML = PAGE; for (const k of ['pname', 'porg']) { const e = $<HTMLInputElement>(k); e.value = S[k]; e.oninput = () => { S[k] = e.value; names(); save(); }; }
    $('planBack').onclick = () => { const to = S.sheet.back; location.hash = to && to !== 'plan' && sectionOf(to) ? to : 'tarih'; };
    $('planPdf').onclick = () => void savePdf(); $('planPrint').onclick = () => print(); $('planPrint').hidden = hosted;
    if (hosted) { const b = $<HTMLButtonElement>('planPdf'); b.disabled = true; saver ||= g.claude.use('downloads').catch(() => null); void saver!.then(d => { if (!b.isConnected) return; b.disabled = false; if (!d) { b.hidden = true; $('planSay').textContent = 'Bu görünümde PDF kaydedilemiyor.'; } }); }
    size = new ResizeObserver(fit); size.observe($('p-plan')); void run();
  },
  close() { size.disconnect(); },
};
