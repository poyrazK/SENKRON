// Ortak hafta: the clubs' events of one week, planned together or each for itself.
import './week.css';
import { knownWeek, resetWeek, theWeek } from '../core/clubs';
import { E, M, Pool, isCurrent, newJob } from '../core/engine';
import { audiences, catOptions, clock, dayName, esc, facNames, hallName, hoursText, listed, num, options, round, targetName } from '../core/format';
import { S, save } from '../core/state';
import { RARE } from '../core/words';
import type { Any } from '../core/types';
import { calm } from '../ui/hall';
import { fold } from '../ui/fold';
import { arrive } from '../ui/motion';
import { $, DURATIONS, PROMOS, keepFocus } from '../ui/parts';
import type { View } from '../ui/view';

const FROM = 9, SPAN = 14, ROW = 70, HELPERS: [number, string][] = [[1, '1'], [2, '2'], [3, '3'], [4, '4']];
let week: Any = null, open = false, answered = false;

const PAGE = `<main class="page tool" id="p-hafta">
  <h1 class="unseen">Ortak hafta</h1>
  <h2 class="title" id="wTitle" tabindex="-1" aria-live="polite">Hesaplanıyor</h2>
  <div id="wBody"><div class="weekhead"><div id="wTiles" class="tray tall" role="group" aria-label="Plan"></div><label class="first">Haftanın ilk günü<input type="date" id="wfrom" min="2026-12-28" max="2027-06-20"></label></div>
  <div class="week"><div class="scroll" id="wScroll"><div id="wk"></div></div>
    <ul class="legend"><li><i class="calm"></i>Aynı gün rakibi yok ya da etkisi az</li><li><i class="hot"></i>Aynı gün başka etkinlikle öğrenci paylaşıyor</li><li><i class="out"></i>Kampüs dışı maç ya da konser</li></ul></div>
  <div class="folds after">
  ${fold('wHow', 'Bu sonuç nereden geliyor?', '<p id="wText"></p><p id="wTrust"></p><p id="wVize" class="soft"></p><p id="wIyi" class="soft"></p>', 'Çakışmalar, sınavlar ve denemeler')}
  ${fold('wEvents', '<h2>Etkinlikler</h2>', '<p>Tarihi değişmeyecek bir etkinlik varsa sabitleyin, diğerleri onun etrafına yerleşir.</p><ul id="wList" class="rows"></ul>', 'Listeyi görün, bir tarihi sabitleyin ya da silin')}
  ${fold('wAddNew', '<h2>Etkinlik ekle</h2>', `<form class="form slim" id="wAdd">
    <label class="wide">Ad<input type="text" id="wAd" maxlength="40" placeholder="Örneğin: Satranç turnuvası"></label>
    <label>Tür<select id="wCat">${options(catOptions)}</select></label><label>Kime?<select id="wTarget">${options(audiences)}</select></label>
    <label>Süre<select id="wDur">${options(DURATIONS)}</select></label><label>Tanıtım<select id="wPromo">${options(PROMOS)}</select></label>
    <div class="wide acts"><button class="btn go">Haftaya ekle</button><button class="btn quiet" type="button" id="wReset">Örnek listeye dön</button><small id="wNote" role="status"></small></div></form>`, 'Kulübünüzün etkinliğini bu haftaya koyun')}
  ${fold('wStandsOf', '<h2 id="wsTitle"></h2>', `<p id="wsText"></p><p id="wsSure"></p><label class="first">Stantta en çok görevli<select id="wstaff">${options(HELPERS)}</select></label><ul id="wStands" class="rows"></ul>`, 'Nerede, hangi saatte, kaç görevliyle')}
  <section id="wlBox" hidden>${fold('wLength', '<h2 id="wlTitle"></h2>', '<p id="wlText"></p><ul id="wLens" class="rows"></ul>', '')}</section></div></div>
</main>`;

const run = async (): Promise<void> => {
  const me = newJob(), first = !week; save(); $<HTMLInputElement>('wfrom').value = S.wfrom; $<HTMLSelectElement>('wstaff').value = S.wstaff;
  if (!knownWeek()?.checked) {
    if (first) $('wBody').style.visibility = 'hidden'; $('wBody').ariaBusy = 'true'; const W = await theWeek(); if (!isCurrent(me)) return;
    if (!W.checked) { const mid = await Pool.run('trustWeek', [W.raw]); if (!isCurrent(me)) return; W.mid = mid; if (W.rows.length > 1 && W.joint - W.solo >= 5) W.sure = mid; W.checked = true; }          // the names in W are those of the old page
  }
  week = knownWeek(); $('wBody').ariaBusy = null; $('wBody').style.visibility = ''; show(); check();
  if (first) { const box = $('wScroll'); box.scrollLeft = box.scrollWidth * .46; }          // on a phone, open on the afternoon
};
/** The lengths first: the worker that has just made the plan knows the places. */
const check = (): void => {
  const W = week, k = S.wview, key = k + S.wstaff, l = W.rows.filter((r: Any) => r[k]), again = (f: () => void) => { if (open && week === W) f(); };
  if (!W.len && !W.asked && W.rows.some((r: Any) => r.joint)) { W.asked = 1; Pool.run('weekLengths', [W.raw], 'week').then((z: Any) => { W.len = z || { list: [] }; again(showLengths); }); }
  Pool.fresh('check'); if (l.length && !W.promo?.[key]) Pool.run('safeStands', [l.map((r: Any) => ({ o: r.o, r: r[k] })), { staff: +S.wstaff }], 'check').then((z: Any) => { (W.promo ||= {})[key] = z; again(show); });
};

const slotName = (r: Any): string => `${dayName(r.date)} ${clock(r.h)}`;
const howName = (k: number): string => k === M.rival.saat ? 'aynı saatte' : k === M.rival.gun ? 'aynı gün' : 'bir gün arayla';
const tight = (r: Any, m: Any): boolean => r.how >= M.rival.gun && m.lost >= 10;
/** What lies in a week: big campus days, and theme days for these kinds of events. */
const goodDays = (from: string, days: number, cats: string[]): Any[] => M.iyi.filter((e: Any) => e.on && E.dayDiff(from, e.date) + (e.gun || 1) > 0 && E.dayDiff(from, e.date) < days && (e.gel || e.tema.some((t: string) => cats.includes(t)))).sort((a: Any, b: Any) => a.date < b.date ? -1 : 1);

const show = (): void => {
  // every number is the middle one of the trials, as in the other sections
  const W = week, k: 'joint' | 'solo' = S.wview, rows: Any[] = W.rows, at = (i: number, q: string): number => rows[i][q] ? Math.min(rows[i][q].cap, round(W.mid[q].rows[i].n)) : 0, total = (q: string) => round(rows.reduce((s, _, i) => s + at(i, q), 0)), a = total('joint'), b = total('solo'), lost = (q: string) => round(W.mid[q].cost), worst = Math.max(0, ...rows.map((_, i) => at(i, 'solo') ? 1 - at(i, 'joint') / at(i, 'solo') : 0));
  const t = W.sure, gain = t ? round(t.half) : 0, title = !rows.length ? 'Listeye etkinlik ekleyin' : gain > 0 ? `Birlikte planlayınca yaklaşık ${num(gain)} kişi daha geliyor` : 'Bu hafta ayrı planlar da iyi, birlikte planlamak fark yaratmıyor';          // the typical gain of the trials, not the best case
  if ($('wTitle').textContent !== title) { $('wTitle').textContent = title; arrive($('wTitle'), !answered); answered = true; }
  $('wText').textContent = rows.length > 1 ? `Aynı haftadaki etkinlikler aynı öğrencileri paylaşır. Kulüpler ayrı ayrı planlayınca çakışmalar ${num(lost('solo'))} kişiye mal oluyor, birlikte planlayınca ${num(lost('joint'))} kişiye. ${worst > .01 ? `Ortak planda bir kulübün kendi planına göre en büyük kaybı %${Math.round(worst * 100)}.` : 'Ortak planda hiçbir kulüp kendi planına göre kişi kaybetmiyor.'} Öteki sekmeler de bu planı bilir ve buradaki salonları dolu sayar.` : 'En az iki etkinlik olunca birlikte planlamanın farkı görünür.';
  $('wTrust').innerHTML = t ? `<b>${t.ok >= .85 * t.kez ? 'Sağlam sonuç.' : t.ok >= .7 * t.kez ? 'Oldukça sağlam.' : 'Belirsiz sonuç.'}</b> Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde ortak plan daha çok kişi getirdi. Kazanç ortalarda ${num(gain)} kişi, çoğunda ${num(round(t.low))} ile ${num(round(t.high))} arası.${Math.abs(a - b - gain) >= Math.max(10, .1 * gain) ? ` Yukarıdaki iki toplamın farkı ${num(a - b)} kişi. Kazancı ise her denemede iki planı yan yana koyarak bulduk; o yüzden daha ${a - b > gain ? 'az' : 'çok'}.` : ''}` : '';
  keepFocus($('wTiles'), () => { $('wTiles').innerHTML = ([['joint', a, 'Birlikte planlanırsa'], ['solo', b, 'Her kulüp kendi en iyi saatini seçerse']] as const).map(([v, n, text]) => `<button data-view="${v}" aria-pressed="${k === v}"><span class="sum"><span class="big">${num(n)}</span> kişi</span><span>${text}</span></button>`).join(''); });
  const days = [0, 1, 2, 3, 4].map(d => E.day(E.addDays(S.wfrom, d))), exams = days.map(d => E.sitting(d, 'all')).sort((x: Any, y: Any) => y.share - x.share)[0], due = days.map(d => E.dues(d, 'all')).sort((x: Any, y: Any) => y.share - x.share)[0];
  $('wVize').innerHTML = (exams.facs.length ? `Vize haftasında: ${facNames(exams.facs)} (öğrencilerin %${Math.round(exams.share * 100)} kadarı).` : '') + (due.share > .02 ? ` Proje teslimi yakın: ${facNames(due.facs)}.` : '');
  const good = goodDays(S.wfrom, 7, rows.map(r => r.o.cat)); $('wIyi').textContent = good.length ? `Bu haftaya denk gelen günler: ${good.map(e => `${e.ad} (${dayName(e.date)})`).join(', ')}.` : '';
  board(rows, k, at); standsOf(rows, k); showLengths();

  const idx = rows.map((r, i) => r[k] ? i : -1).filter(i => i >= 0), P = W.promo?.[k + S.wstaff], plus = (i: number): number => P?.extra[idx.indexOf(i)] || 0;
  keepFocus($('wList'), () => { $('wList').innerHTML = rows.map((r, i) => {
    const x = r[k], y = r.solo, j = r.joint, moved = y && j && (y.date !== j.date || y.h !== j.h || y.v !== j.v), diff = y && j ? at(i, 'joint') - at(i, 'solo') : 0, L = W.mid[k].rows[i].lost, Ly = W.mid.solo.rows[i].lost, pin = r.o.fixed && x && r.o.fixed.date === x.date && r.o.fixed.h === x.h && r.o.fixed.v === x.v.id, fight = (z: Any) => `${esc(rows[z.rival].o.ad)} ile ${howName(z.how)}`;
    const why = !x ? '' : k === 'solo' ? L >= 5 ? `${fight(x)}: yaklaşık ${num(round(L))} kişi ona gidiyor.` : 'Başka etkinlikle yarışmıyor.' : pin ? 'Yeri siz sabitlediniz.' : !moved ? 'Kulübün kendi seçtiği yer ve saat aynı kaldı.' : `Kendi seçimi ${slotName(y)}, ${esc(y.v.ad)} idi${Ly >= 5 ? `; ${fight(y)}, yaklaşık ${num(round(Ly))} kişi kaybediyordu` : ''}.`, extra = x && plus(i) >= 1 ? ` Stantlarla yaklaşık ${num(plus(i))} kişi daha gelir.` : '';
    return `<li><div><b>${esc(r.o.ad)}</b><small>${M.cats[r.o.cat].ad}, ${esc(targetName(r.o.target))}, ${hoursText(r.o.dur)}</small></div><div>${x ? `<b>${slotName(x)}</b> ${esc(x.v.ad)}<small>${why}${extra}</small>` : '<b>Uygun yer yok</b><small>Süreyi kısaltın ya da başka bir hafta seçin.</small>'}</div><div class="n"><span class="big">${num(at(i, k))}</span><small>${k === 'joint' && diff ? (diff > 0 ? '+' : '−') + num(Math.abs(diff)) : ''}</small></div><div class="act"><button class="btn" data-pin="${i}" aria-pressed="${!!pin}" aria-label="${esc(r.o.ad)}: ${pin ? 'sabit' : 'sabitle'}"${x ? '' : ' disabled'}>${pin ? 'Sabit' : 'Sabitle'}</button><button class="btn quiet" data-del="${i}" aria-label="${esc(r.o.ad)}: sil">Sil</button></div></li>`;
  }).join(''); }, $('wTitle'));
};

/** The week from nine to eleven. Between the two plans every event slides to its other place. */
const board = (rows: Any[], k: string, at: (i: number, q: string) => number): void => {
  const box = $('wk'), was = new Map([...box.querySelectorAll<HTMLElement>('[data-id]')].map(e => [e.dataset.id!, e.getBoundingClientRect()])), left = (h: number) => `${((h - FROM) / SPAN * 100).toFixed(3)}%`;
  box.innerHTML = `<div class="day hours"><span></span><div>${[9, 12, 15, 18, 21].map(h => `<i style="left:${left(h)}">${clock(h)}</i>`).join('')}</div></div>` + week.cs.map((c: Any) => {
    const list: Any[] = [...rows.map((r, i) => ({ r, i })).filter(({ r }) => r[k]?.date === c.date).map(({ r, i }) => ({ h: r[k].h, d: r[k].dur, r: r[k], o: r.o, i })), ...c.ext.filter((e: Any) => e.cat).map((e: Any) => ({ h: e.at, d: e.len, e })), ...E.fest(c).map((e: Any) => ({ h: e.at, d: e.len, e }))].sort((x, y) => x.h - y.h), ends: number[] = [];
    for (const x of list) { let l = ends.findIndex(t => t <= x.h); if (l < 0) l = ends.length; ends[l] = x.h + x.d; x.l = l; }
    return `<div class="day"><span>${dayName(c.date)}</span><div style="height:${Math.max(1, ends.length) * ROW + 6}px">${list.map(x => { const [name, text] = x.e ? [x.e.ad, x.e.yer ? hallName(x.e.yer) : 'Kampüs dışı'] : [x.o.ad, `${num(at(x.i, k))} kişi, ${x.r.v.ad}`]; return `<div class="item ${x.e ? 'out' : tight(x.r, week.mid[k].rows[x.i]) ? 'hot' : ''}"${x.e ? '' : ` data-id="${esc(x.o.id)}"`} style="left:${left(x.h)};width:${(Math.min(x.d, FROM + SPAN - x.h) / SPAN * 100).toFixed(3)}%;top:${x.l * ROW + 4}px" title="${esc(name)}, ${clock(x.h)}: ${esc(text)}"><b>${esc(name)}</b><small>${esc(text)}</small></div>`; }).join('')}</div></div>`;
  }).join('');
  if (calm() || document.hidden) return;
  for (const e of box.querySelectorAll<HTMLElement>('[data-id]')) { const a = was.get(e.dataset.id!), z = e.getBoundingClientRect(); if (!a) { if (was.size) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 }); continue; } const x = a.left - z.left, y = a.top - z.top; if (Math.hypot(x, y) > 2) { e.style.zIndex = '3'; e.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.77, 0, .175, 1)' }).finished.finally(() => { e.style.zIndex = ''; }).catch(() => {}); } }
};

const standsOf = (rows: Any[], k: string): void => {
  const idx = rows.map((r, i) => r[k] ? i : -1).filter(i => i >= 0), P = week.promo?.[k + S.wstaff], Z = P?.sure, full: string[] = P ? idx.filter((_, j) => P.full[j] || P.often[j] >= RARE && !P.extra[j]).map(i => rows[i].o.ad) : [], some = !!P?.stands.length;
  $('wsTitle').textContent = !P ? 'Haftanın stantları' : some ? `Stantlarla yaklaşık ${num(round(Z.half))} kişi daha gelir` : 'Bu hafta stant kurmaya değmez';
  $('wsSure').textContent = !P ? idx.length ? 'Stantlar farklı tahminlerle deneniyor.' : '' : some ? `Tahminleri değiştirdiğimiz ${Z.kez} denemede kazanç çoğunda ${num(round(Z.low))} ile ${num(round(Z.high))} kişi arası; ${Z.ok} tanesinde stantlar harcanan saate değdi.` : '';
  $('wsText').textContent = !P ? '' : some ? `Tek stant var ve günde en çok 3 saat açık. Yalnızca en az ${M.stant.enAz} kişi getiren ve denemelerin en az %${Math.round(M.stant.guven * 100)} kadarında emeğe değen stantlar burada. Aynı öğrenciler iki kez sayılmaz. Toplam ${num(P.hours)} görevli saati.${full.length ? ` Salonu sık sık kendiliğinden dolduğu için stant ayrılmayan: ${full.join(', ')}.` : ''}` : full.length && full.length === idx.length ? 'Bütün salonlar sık sık kendiliğinden doluyor.' : `Hiçbir stant en az ${M.stant.enAz} kişi getirip harcanan saate değmiyor.`;
  $('wStands').innerHTML = (P?.stands || []).map((s: Any) => `<li><div><b>${dayName(s.date)}</b> ${clock(s.from)} - ${clock(s.to)}</div><div>${esc(s.ad)}<small>${s.p} görevli${s.kim.length > 1 ? `, en çok ${listed(s.kim.slice(0, 2).map((q: Any) => esc(q[0])))} öğrencileri` : ''}</small></div><div><b>${esc(rows[idx[s.e]].o.ad)}</b></div><div class="n"><b>+${num(s.extra)}</b></div></li>`).join('');
};

/** Would another length of one event help the whole week? */
const showLengths = (): void => {
  const W = week, z = W.len; $('wlBox').hidden = !W.rows.some((r: Any) => r.joint); if ($('wlBox').hidden) return;
  const full = (x: Any, n: number) => Math.min(x.cap, round(n)), sum = (w: Any, n: number[]) => round(w.rows.reduce((t: number, r: Any, i: number) => t + (r.joint ? full(r.joint, n[i]) : 0), 0)), cut = S.clubs.map((c: Any, i: number) => ({ c, i })).filter(({ c }: Any) => c.eski), go: Any[] = z?.list.filter((l: Any) => l.go) || [];
  const moves = (l: Any): number => l.week.rows.filter((r: Any, i: number) => { const a = r.joint, b = W.rows[i].joint; return i !== l.i && a && b && (a.date !== b.date || a.h !== b.h || a.v !== b.v); }).length;
  $('wlTitle').textContent = !z ? 'Etkinlikler ne kadar sürmeli?' : go.length ? `${W.rows[go[0].i].o.ad}: ${hoursText(go[0].dur)} daha iyi` : 'Etkinliklerin süresi uygun';
  $('wlText').textContent = !z ? 'Her etkinlik için başka süreler deneniyor.' : go.length ? `Süre değişince etkinlik daha iyi bir saate sığabilir. ${go.length > 1 ? 'Her satır tek başına hesaplandı, kazançlar toplanmaz. ' : ''}Kısa programın ilgiyi azalttığını da saydık. Kararı kulübe sorun.` : z.tried ? 'Başka bir süre bu haftaya belirgin biçimde daha çok kişi getirmiyor.' : 'Bu etkinliklerin süresi değişince fark olmaz.';
  $('wLens').innerHTML = cut.map(({ c, i }: Any) => `<li><div><b>${esc(c.ad)}</b><small>${hoursText(c.eski.dur)} yerine ${hoursText(c.dur)}</small></div><div>Süreyi siz değiştirdiniz.</div><div class="n"></div><div class="act"><button class="btn" data-undo="${i}">Geri al</button></div></li>`).join('') + go.map(l => {
    const o = W.rows[l.i].o, x = l.week.rows[l.i].joint, m = moves(l);
    return `<li><div><b>${esc(o.ad)}</b><small>${hoursText(l.was)} yerine ${hoursText(l.dur)}</small></div><div><b>${slotName(x)}</b> ${esc(x.v.ad)}<small>Bu etkinliğe yaklaşık ${num(full(W.rows[l.i].joint, z.now[l.i]))} yerine ${num(full(x, l.rows[l.i]))} kişi, bütün haftaya ${num(sum(W, z.now))} yerine ${num(sum(l.week, l.rows))} kişi gelir. ${z.kez} denemenin ${l.ok} tanesinde hafta kazandı.${m ? ` ${m} etkinliğin daha yeri ya da saati değişir.` : ' Öteki etkinlikler yerinde kalır.'}</small></div><div class="n"><span class="big">+${num(round(l.gain[0]))}</span></div><div class="act"><button class="btn" data-len="${z.list.indexOf(l)}">Dene</button></div></li>`;
  }).join('');
};

const pressLength = (b: HTMLElement): void => {
  const at = (w: Any) => Object.fromEntries(w.rows.filter((r: Any) => r.joint).map(({ o, joint: j }: Any) => [o.id, { date: j.date, h: j.h, v: j.v.id }]));
  if (b.dataset.undo) { const c = S.clubs[+b.dataset.undo]; c.dur = c.eski.dur; if (S.slots.at && c.eski.at) S.slots.at[c.id] = c.eski.at; delete c.eski; }
  else { const l = week.len.list[+b.dataset.len!], c = S.clubs[l.i]; c.eski ||= { dur: c.dur, at: S.slots.at?.[c.id] }; c.dur = l.dur; if (c.dur === c.eski.dur) delete c.eski; S.slots = { from: S.wfrom, at: at(l.week) }; }
  void run(); $('wTitle').focus({ preventScroll: true }); $('wTitle').scrollIntoView({ block: 'nearest' });
};
const add = (e: Event): void => {
  e.preventDefault(); if (S.clubs.length >= 12) { $('wNote').textContent = 'En çok 12 etkinlik eklenebilir. Önce birini silin.'; return; } const v = (id: string) => $<HTMLInputElement>(id).value;
  $('wNote').textContent = ''; S.clubs.push({ id: 'u' + Date.now(), ad: v('wAd').trim() || M.cats[v('wCat')].ad, cat: v('wCat'), target: v('wTarget'), dur: +v('wDur'), promo: v('wPromo') }); $<HTMLInputElement>('wAd').value = ''; void run();
};

export const weekView: View = {
  open(root) {
    root.innerHTML = PAGE; week = null; open = true; answered = false; $<HTMLSelectElement>('wDur').value = '2'; $<HTMLSelectElement>('wPromo').value = 'normal'; const button = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('button');
    $('wfrom').addEventListener('change', () => { const v = $<HTMLInputElement>('wfrom').value; if (v) { S.wfrom = v; void run(); } }); $('wstaff').addEventListener('change', () => { S.wstaff = +$<HTMLSelectElement>('wstaff').value; void run(); });
    $('wTiles').addEventListener('click', e => { const b = button(e); if (b && week) { S.wview = b.dataset.view; show(); check(); save(); } }); $('wLens').addEventListener('click', e => { const b = button(e); if (b) pressLength(b); });
    $('wList').addEventListener('click', e => { const b = button(e); if (!b) return; if (b.dataset.del) S.clubs.splice(+b.dataset.del, 1); else { const i = +b.dataset.pin!, x = week.rows[i][S.wview], c = S.clubs[i]; if (b.getAttribute('aria-pressed') === 'true') delete c.fixed; else c.fixed = { date: x.date, h: x.h, v: x.v.id }; } void run(); });
    $('wAdd').addEventListener('submit', add); $('wReset').onclick = () => { S.clubs = M.clubs.map((c: Any) => ({ ...c })); S.slots = {}; resetWeek(); $('wNote').textContent = ''; void run(); };
    void run();
  },
  close() { open = false; },
};
