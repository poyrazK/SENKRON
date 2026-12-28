// "Tarihim uygun mu?": what the organiser's own date costs, and the smallest change that helps.
import './date.css';
import { answer, askPart, forgetAnswered } from '../advice/ask';
import { backupPart } from '../advice/backup';
import { lengthPart } from '../advice/length';
import { tellPart } from '../advice/tell';
import { mayTwice, twicePart } from '../advice/twice';
import { dayNote, inClass, weigh } from '../advice/weigh';
import { aftermath, campNote, hoursOf, itself, needWeek, sceneOf } from '../core/clubs';
import { E, M, Pool, checks, currentJob, isCurrent, newJob, type Check } from '../core/engine';
import { audiences, catOptions, clock, dayName, esc, num, options, round, same, today, upperFirst } from '../core/format';
import { S, save, told } from '../core/state';
import type { Any, EventWish, Part, Scene, Slot, Venue } from '../core/types';
import { FEW, HELP, WHY, noticeText, sizeHint } from '../core/words';
import { goLive, goPlan } from '../handoff';
import { Hall, calm, figureSize } from '../ui/hall';
import { Ink } from '../ui/ink';
import { fold, hintOf, chosen, more, sayMore } from '../ui/fold';
import { drawLooks, look } from '../ui/looks';
import { arrive, barsOf, carry, drawRules, moveBars } from '../ui/motion';
import { putPart } from '../ui/parts';
import type { Place } from '../ui/place';
import type { View } from '../ui/view';

declare const __LOOKS__: boolean;
const FIELDS = ['qcat', 'qtarget', 'qdur', 'qdate', 'qh', 'qv'];
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

/** The choice whose answer is on the page, with all its checks. */
let shownKey = '', event: EventWish | null = null, asked: { o: EventWish; at: Slot; z: Any[] } | null = null;
let halls: [Hall, Hall] | null = null, inks: [Ink, Ink] | null = null, place: Place | null = null;
/** The page is drawn anew after a press, so the keyboard needs a place to go on from: the same bar, or the new answer. */
let focusNext = '';
/** "Bunu dene" was pressed: the second hall becomes the first. */
let moveIn = false;
/** What a hall shows while the pointer or the keyboard is on another choice, and the numbers now under the halls. */
let peeks = new Map<string, [number, string]>(), underHall = [0, 0], answered = false;

const PAGE = `<main class="page" id="p-tarih">
  <h1 class="unseen">Tarihim uygun mu?</h1>
  <div class="form" id="qForm">
    <label>Etkinlik türü<select id="qcat">${options(catOptions)}</select></label>
    <label>Tarih<input type="date" id="qdate" min="2026-12-28" max="2027-06-20"></label>
    <label>Saat<select id="qh">HOURS</select></label>
    <label>Salon<select id="qv"></select></label>
    ${more('qMore', `<label>Kime?<select id="qtarget">${options(audiences)}</select></label>
    <label>Süre<select id="qdur">${options([[1, '1 saat'], [1.5, '1,5 saat'], [2, '2 saat'], [3, '3 saat']])}</select></label>
    <label>Duyuruya başlama<input type="date" id="qduyuru" max="2027-06-20"></label>`)}
  </div>
  <h2 id="qTitle" aria-live="polite" tabindex="-1"></h2>
  <div id="qOut"></div>
</main>`;

const fill = (): void => {
  const fits: Venue[] = M.venues.filter((v: Venue) => v.fit[S.qcat]); if (!fits.some(v => v.id === S.qv)) S.qv = fits[0].id;
  $('qv').innerHTML = options(fits.map(v => [v.id, v.ad]));
  for (const k of FIELDS) $<HTMLInputElement>(k).value = S[k];
  $<HTMLInputElement>('qduyuru').value = S.duyuru || today(); sayMore('qMore', [chosen('qtarget'), chosen('qdur'), S.duyuru && S.duyuru !== today() ? `duyuru ${dayName(S.duyuru)}` : 'duyuru bugün başlıyor']);
};

const wish = (): Omit<EventWish, 'duyuru'> => ({ cat: S.qcat, target: S.qtarget, dur: +S.qdur, env: 'any', promo: event!.promo, self: event!.self });
const choose = (date: string, h: number, v: string): void => { S.qdate = date; S.qh = h; S.qv = v; };

const run = async (): Promise<void> => {
  const me = newJob(); save(); fill();
  const key = JSON.stringify([S.qcat, S.qtarget, S.qdur, S.qdate, S.qh, S.qv, S.qself, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos, S.clubs, S.wfrom, told(S.qdate)]);
  if (key === shownKey) return;
  shownKey = ''; $('qTitle').style.minHeight = `${$('qTitle').offsetHeight}px`; $('qTitle').textContent = 'Hesaplanıyor'; $('qOut').ariaBusy = 'true';
  const from = E.addDays(S.qdate, -7);
  await needWeek(from, 15); if (!isCurrent(me)) return;
  const sc = sceneOf(false, from, 15), v = M.venues.find((q: Venue) => q.id === S.qv);
  const o = itself({ cat: S.qcat, target: S.qtarget, dur: +S.qdur, env: 'any', self: S.qself, duyuru: told(S.qdate) }, S.qdate, +S.qh, S.qv, sc);
  const z = await Pool.run('own', [o, { date: S.qdate, h: +S.qh, v }, sc]); if (!isCurrent(me)) return;
  $('qOut').ariaBusy = null; event = o; peeking = '';
  $('qTitle').style.minHeight = '';
  await show(o, sc, z); if (isCurrent(me)) shownKey = key;
};

/* ---------- pieces of the page ---------- */
const slotData = (r: Any): string => `${r.date}|${r.h}|${r.v.id}`;
const act = (what: 'use' | 'plan' | 'live', r: Any, text: string, main = false): string => `<button class="btn ${main ? 'go' : 'quiet'}" data-${what}="${slotData(r)}">${text}</button>`;
/** The rule under a row is as long as its number is large, compared with the largest of the list. */
const weights = (rows: { say: string; n: string; size: number; act?: string }[], kind: string): string => {
  const most = Math.max(1, ...rows.map(q => q.size));
  return `<ul class="weights ${kind}">${rows.map(q => `<li${q.size > 0 ? ` style="--w:${(q.size / most * 100).toFixed(1)}%"` : ''}><span>${q.say}</span><span class="n">${q.n}</span>${q.act ?? ''}</li>`).join('')}</ul>`;
};

interface Column { r: Slot | null; use: string; key: string; head: string; name: string; note: string; mine: boolean; fix: boolean }
/** One bar of a chart: a day or an hour. No bar = the hall is taken. */
const columnHtml = (q: Column, most: number, val: (r: Slot) => number, notice: string | null): string => {
  const me = q.mine ? '<b>Siz</b>' : '';
  if (!q.r) { const early = (notice || '') > q.use.slice(0, 10); return `<button disabled data-key="${q.key}" class="${q.mine ? 'me' : ''}" title="${q.name}: ${early ? 'duyurudan önce' : 'salon dolu'}"><span>${early ? '–' : 'Dolu'}</span><div>${q.head}<small>${me}</small></div></button>`; }
  const n = val(q.r), marked = q.mine || q.fix, say = `${q.name}: yaklaşık ${num(n)} kişi${q.note ? ', ' + (q.note[0] === '%' ? q.note + ' derste' : q.note.toLocaleLowerCase('tr')) : ''}`;
  return `<button class="${q.mine ? 'me' : q.fix ? 'fix' : ''}" data-key="${q.key}" data-use="${q.use}" title="${say}" aria-label="${say}"><span${marked ? '' : ` data-n="${num(n)}"`}>${marked ? num(n) : ''}<i style="--v:${(n / most).toFixed(4)}"></i></span><div>${q.head}<small>${me}${q.mine && q.note ? ', ' : ''}${q.note}</small></div></button>`;
};

const stopWith = (title: string, text: string): void => { $('qTitle').textContent = title; $('qOut').innerHTML = `<p>${text}</p>`; };

/* ---------- the answer ---------- */
const show = async (o: EventWish, sc: Scene, z: Any): Promise<void> => {
  const { A } = z;
  if ((o.duyuru || '') > S.qdate) return stopWith('Bu tarih duyurudan önce', `Duyuruya ${dayName(o.duyuru!)} günü başlıyorsunuz. Daha sonraki bir gün seçin ya da duyuruya daha erken başlayın.`);
  if (!A?.best) { const c = E.day(S.qdate), e = c.ext.find((q: Any) => q.bina) || E.fest(c).find((q: Any) => q.yer === S.qv); return stopWith('Bu salon o gün kullanılamıyor', `${e ? esc(e.ad) + '.' : 'Bu etkinlik bu salonda yapılamaz.'} Başka bir salon ya da gün seçin.`); }

  const { x, one, why, taken, fix, best } = A, w = weigh(z), { val, me, plus, worth, cost, good } = w;
  const differs = (r: Slot) => [r.date !== x.date && dayName(r.date), r.h !== x.h && clock(r.h), r.v !== x.v && esc(r.v.ad)].filter(Boolean).join(', ');
  const keeps = (r: Slot) => { const l = [r.date === x.date && 'gün', r.h === x.h && 'saat', r.v === x.v && 'salon'].filter(q => q !== false); return l.length ? `${upperFirst(l.join(' ve '))} aynı kalır` : 'Gün, saat ve salon değişir'; };

  const swap = moveIn && look === 'a' && !!halls && !taken; moveIn = false; if (swap) { halls!.reverse(); underHall.reverse(); }
  const from = swap ? halls![0].box.getBoundingClientRect() : null, before = look === 'a' ? [...$('qOut').querySelectorAll<HTMLElement>('.cols')].sort((a, b) => +!!a.closest('[data-hours]') - +!!b.closest('[data-hours]')).map(barsOf) : [];
  const advised: Slot = good ? x : fix, hint = taken ? null : sizeHint(o, advised, val(advised), sc);
  $('qTitle').textContent = taken ? 'Bu salon o saatte dolu' : hint?.few ? FEW : good ? hint ? 'Gün ve saat iyi, salon çok büyük' : 'Seçiminiz iyi, değiştirmeyin' : `Bu seçim yaklaşık ${num(cost)} kişiye mal oluyor`;

  /* your choice and the smallest change, each in its hall */
  const hallAt = (i: number) => look === 'a' ? `<div data-hall="${i}"></div>` : '', mineHtml = `<div class="choice">${taken
    ? `<div class="says"><p class="sum"><span class="big">Dolu</span></p><p><b>Sizin seçiminiz</b><br>${dayName(x.date)} ${clock(x.h)}, ${esc(x.v.ad)}</p></div>${hallAt(0)}<p>${esc(taken.ad)} orada, ${hoursOf(taken)}.</p>`
    : `<div class="says"><p class="sum"><span class="big">${num(me)}</span> kişi</p><p><b>Sizin seçiminiz</b><br>${dayName(x.date)} ${clock(x.h)}, ${esc(x.v.ad)}</p></div>${hallAt(0)}<div class="acts">${act('plan', x, 'Planı yazdır', good)} ${act('live', x, 'Haritada izle')}</div>`}</div>`;
  const looked = 'Bir hafta öncesi ve sonrasına baktık.', t = good ? null : w.trust.get(fix);
  const otherHtml = good ? `<div class="choice"><p>${cost > 0 ? `${looked} En iyi seçenek yalnızca ${num(cost)} kişi fazla getiriyor.` : `${looked} Daha iyi bir yer ve saat bulamadık.`}</p></div>`
    : `<div class="choice"><div class="says"><p class="sum"><span class="big">${num(val(fix))}</span> kişi</p><p><b>En küçük değişiklikle: ${differs(fix)}</b><br>${keeps(fix)}. </p></div>${hallAt(1)}<p class="note"><small>Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde daha çok kişi getirdi.</small></p><div class="acts">${act('use', fix, 'Bunu dene', true)} ${act('plan', fix, 'Planı yazdır')} ${act('live', fix, 'Haritada izle')}</div></div>`;
  const around = [...w.days.map(d => d.r), ...w.times.map(q => q.r)].filter((q): q is Slot => !!q), roomOf = (r: Slot, n: number) => look === 'a' && r.v === x.v ? Math.max(n, ...around.map(val)) : n, hallOf = (r: Slot, people: number) => ({ cap: r.v.cap, people: roomOf(r, people), open: !!r.v.open || look === 'c' }), shownHalls = [hallOf(x, taken ? 0 : me), ...(good ? [] : [hallOf(fix, val(fix))])], per = figureSize(shownHalls, look === 'c' ? 130 : 240), figure = per > 1 ? `Her figür ${per} öğrenci` : 'Her figür bir öğrenci';
  const inkKey = 'Koyu çizgi beklenen sayı, soluk mürekkep denemelerin çoğunun düştüğü aralık. Kırmızı sizin gününüz' + (good ? '.' : ', yeşil önerilen.');
  const key = look === 'b' ? `<p class="soft key" aria-hidden="true">${inkKey}</p>` : `<p class="soft key" aria-hidden="true">${figure}${shownHalls.some(q => !q.open) ? ', soluk yerler boş kalır' : ''}.${good || taken ? '' : ' Yeşiller değişiklikle gelenler.'}</p>`;

  /* why it loses, what helps, what else could change */
  const helps = E.helps(o, x).filter((q: Any) => q.n > 0);
  const whyHtml = fold('qWhy', taken ? 'Salon boş olsaydı da kaybettirenler' : good ? 'Yine de kaybettirenler' : 'Neden kaybediyor?', `${why.length
    ? weights(why.slice(0, 4).map((q: Any) => ({ say: WHY[q.tur](q, x.c), n: `−${num(round(q.n))}`, size: q.n })), 'bad')
    : `<p>Belirgin bir engel yok.${good || taken ? '' : ' Öteki seçenekler yalnızca daha elverişli.'}</p>`}${helps.length
    ? `<h3>Yardım eden</h3>${weights(helps.map((q: Any) => ({ say: HELP[q.tur](q, x.v.open), n: `+${num(round(q.n))}`, size: q.n })), 'good')}` : ''}`, why.length ? hintOf(`<p>${WHY[why[0].tur](why[0], x.c)}</p>`) : undefined);
  const rows: [string, Slot][] = ([['Yalnızca saat', one.saat], ['Yalnızca gün', one.gun], ['Yalnızca salon', one.salon]] as [string, Slot | null][]).filter((q): q is [string, Slot] => !!q[1]);
  if (worth(best) && rows.every(([, r]) => plus(r) < cost)) rows.push(['En iyi seçenek', best]);
  const bestRow = rows.filter(([, r]) => worth(r)).sort((a, b) => plus(b[1]) - plus(a[1]))[0], elseHtml = fold('qElse', 'Başka ne değiştirebilirsiniz?', weights(rows.map(([name, r]) => {
    const n = plus(r), ok = worth(r), say = ok ? differs(r) + (same(r, best) && !name.startsWith('En') ? ', en iyi seçenek' : '') : n > -w.enough ? 'Fark etmez' : 'Daha az kişi getirir';
    return { say: `<b>${name}</b><small>${say}</small>`, n: ok ? `+${num(n)}` : '', size: ok ? n : 0, act: ok ? act('use', r, 'Dene') : '<span></span>' };
  }), 'act'), bestRow ? `${bestRow[0]}: ${differs(bestRow[1])}, +${num(plus(bestRow[1]))} kişi` : '');

  /* the same event on other days and at other hours, on one scale */
  const fixDay = good ? null : w.days.find(d => same(d.r, fix)), busy = w.times.map(q => inClass(q.r)), most = Math.max(1, ...w.days.map(d => val(d.r)), ...w.times.map(q => q.r ? val(q.r) : 0));
  const daysHtml = A.days.map((d: Any) => columnHtml({ r: d.r, use: `${d.date}|${x.h}|${x.v.id}`, key: d.date, head: dayName(d.date).replace(/ \S+$/, ''), name: dayName(d.date), note: dayNote(d.c, o), mine: d.date === x.date, fix: d === fixDay }, most, val, o.duyuru)).join('');
  const hoursHtml = w.times.map((q, i) => columnHtml({ r: q.r, use: `${x.date}|${q.h}|${x.v.id}`, key: String(q.h), head: clock(q.h), name: `${dayName(x.date)} ${clock(q.h)}`, note: busy[i] ? `%${busy[i]}` : '', mine: q.h === x.h, fix: !good && same(q.r, fix) }, most, val, o.duyuru)).join('');

  // in the first look the days come right under the halls, because they fill and empty them
  const pair = `<div class="folds">${whyHtml}${elseHtml}</div>`, both = look === 'a', off = (which: 'gun' | 'saat') => both && which !== axis ? ' off' : '', pickSpan = both ? `<div class="tray span" role="radiogroup" aria-label="Neyi karşılaştıralım?" data-extra>${([['gun', 'Günler'], ['saat', 'Saatler']] as const).map(([k, t]) => `<button type="button" role="radio" data-span="${k}" aria-checked="${k === axis}" tabindex="${k === axis ? 0 : -1}">${t}</button>`).join('')}</div>` : '';
  const days = `<section class="days${off('gun')}" data-span-of="gun"><h3>Aynı salon ve saat, öteki günler</h3><div class="scroll"><div class="cols">${daysHtml}</div></div></section>`;
  $('qOut').innerHTML = `${look === 'c' ? '<div class="hall place" data-place><div class="stage"></div></div>' : ''}<div class="choices${good ? ' one' : ''}">${mineHtml}${otherHtml}</div>${hint ? `<div class="advise"><p>${hint.text}</p>${hint.target ? `<button class="btn quiet" data-wide="${hint.target}">Bunu dene</button>` : hint.use ? act('use', hint.use, 'Bunu dene') : ''}</div>` : ''}${key}
  ${both ? pickSpan + days : pair + days}
  <section class="days${off('saat')}" data-span-of="saat" data-hours><h3>Aynı salon ve gün, öteki saatler</h3>${busy.some(Boolean) ? '<p class="soft">Yüzde, o saatte derste olan hedef öğrencileri gösterir.</p>' : ''}<div class="scroll"><div class="cols" style="--n:${w.times.length}">${hoursHtml}</div></div></section>
  ${both ? pair : ''}<div class="advice folds"><section id="qAsk"></section><section id="qLen"></section><section id="qTwice" hidden></section><section id="qSpare" hidden></section>${taken ? '' : noticeHtml(o, x, me)}<section id="qTell" hidden></section></div>${campNote(o, sc)}`;

  if (focusNext) { ($('qOut').querySelector<HTMLElement>(`.cols [data-use="${focusNext}"]`) || $('qTitle')).focus({ preventScroll: true }); focusNext = ''; }

  const labelOf = (r: Slot, n: number, full = false) => full ? `${r.v.ad}: dolu` : `${r.v.ad}: ${num(r.v.cap)} yerin yaklaşık ${num(n)} tanesi dolar`, all = good ? 0 : val(fix), stay = taken ? 0 : Math.min(me, all), mineLabel = labelOf(x, me, !!taken);
  if (look === 'a') {
    halls ||= [new Hall(), new Hall()];
    for (const spot of $('qOut').querySelectorAll<HTMLElement>('[data-hall]')) spot.replaceWith(halls[+spot.dataset.hall!].box);
    // the number under a hall counts along while people sit down
    const bigs = $('qOut').querySelectorAll<HTMLElement>('.sum .big'), counting = (i: number, to: number) => {
      const big = bigs[i], since = underHall[i]; underHall[i] = to; if (!big || big.textContent === 'Dolu' || since === to || calm() || document.hidden) return undefined;
      return (share: number) => { big.textContent = num(share >= 1 ? to : round(since + (to - since) * share)); };
    };
    halls[0].show({ cap: x.v.cap, people: taken ? 0 : me, gain: 0, per, open: !!x.v.open, room: roomOf(x, me) }, mineLabel, { count: counting(0, taken ? 0 : me), cheer: good && !taken ? (from ? .5 : .12) : 0 });
    if (!good) halls[1].show({ cap: fix.v.cap, people: stay, gain: all - stay, per, open: !!fix.v.open, room: roomOf(fix, all) }, labelOf(fix, all), { count: counting(1, all) }); else underHall[1] = 0;
    if (from) { carry(halls[0].box, from); if (good && !calm()) $('qOut').querySelector('.choices > :last-child')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 330, fill: 'backwards', easing: 'ease' }); }          // the text waits until the hall has passed
    // what the first hall shows while the pointer or the keyboard is on another choice
    const about = (n: number) => `yaklaşık ${num(n)} kişi`; peeks = new Map();
    for (const d of A.days) if (d.r) peeks.set(`${d.date}|${x.h}|${x.v.id}`, [val(d.r), `${dayName(d.date)}: ${about(val(d.r))}`]);
    for (const q of w.times) if (q.r) peeks.set(`${x.date}|${q.h}|${x.v.id}`, [val(q.r), `${clock(q.h)}: ${about(val(q.r))}`]);
    for (const [, r] of rows) if (r.v === x.v && worth(r)) peeks.set(slotData(r), [val(r), `${differs(r)}: ${about(val(r))}`]);
    if (!taken) why.slice(0, 4).forEach((q: Any, i: number) => peeks.set(`why${i}`, [Math.min(x.v.cap, me + round(q.n)), `Bu engel olmasa: ${about(Math.min(x.v.cap, me + round(q.n)))}`]));
    $('qOut').querySelectorAll<HTMLElement>('.weights.bad li').forEach((li, i) => { li.dataset.why = `why${i}`; });
    const cols = $('qOut').querySelectorAll<HTMLElement>('.cols'); cols.forEach((c, i) => moveBars(c, before[i] || null)); drawRules($('qOut'));
  }
  if (look === 'a') arrive($('qTitle'), !answered); answered = true;
  if (look === 'b') {
    inks ||= [new Ink(), new Ink()]; const range = (r: Slot | null) => { if (!r) return null; const q = w.trust.get(r), cut = (n: number) => Math.min(r.v.cap, n) / most; return { mid: val(r) / most, low: Math.min(val(r), q.low) / most, high: Math.max(val(r) / most, cut(q.high)) }; };
    const cols = $('qOut').querySelectorAll<HTMLElement>('.cols'); inks[0].show(cols[0], A.days.map((d: Any) => range(d.r))); inks[1].show(cols[1], w.times.map(q => range(q.r)));
  } else if (__LOOKS__) {
    const mine = currentJob(), at = (r: Slot, people: number, gain: number) => { const c = r.c || E.day(r.date, sc); return { id: r.v.id, lat: r.v.lat as number, lon: r.v.lon as number, open: !!r.v.open, cold: !!c.cold, h: r.h, sunset: c.sunset as number, people, gain, per }; };
    void import('../ui/place').then(({ Place }) => {
      const spot = $('qOut').querySelector<HTMLElement>('[data-place]'); if (!spot || !isCurrent(mine)) return; place ||= new Place(); spot.replaceWith(place.box);
      place.show([at(x, taken ? 0 : me, 0), ...(good ? [] : [at(fix, stay, all - stay)])], ['Sizin seçiminiz', ...(good ? [] : [`Değişiklikle: ${differs(fix)}`])], [mineLabel, ...(good ? [] : [labelOf(fix, all)])]);
    });
  }
  centre();

  if (taken) { $('qAsk').hidden = $('qLen').hidden = true; return; }
  const me2 = currentJob(), at: Slot = good ? x : fix, span = { from: E.addDays(x.date, -7), days: 15 }, put = (id: string, p: Part) => { putPart(id, p); };
  asked = null; put('qAsk', askPart(o, at, null, x)); put('qLen', lengthPart(o, at));
  await checks(([
    ['askFirst', [{ ...o, ...span }, at, { rivals: A.rivals, mine: x }, sc], a => { asked = { o, at, z: a }; put('qAsk', askPart(o, at, a, x)); forgetAnswered(); }],
    ['lengths', [o, (at as Any).byFac ? at : E.attend(o, at.c || E.day(at.date, sc), at.h, at.v, true), { from: at.date, days: 1, venue: at.v.id }, sc], a => put('qLen', lengthPart(o, at, a))],
    mayTwice(o, x) && ['second', [o, x, span, sc], a => put('qTwice', twicePart(o, x, a, sc))],
    ['backup', [o, x, aftermath(sc, x.date)], a => put('qSpare', backupPart(x, a))],
    ['announce', [o, x, sc], a => { if (a) put('qTell', tellPart(o, x, a)); }],
  ] as (Check | false)[]).filter((q): q is Check => !!q), () => isCurrent(me2));
};

/** The same event, announced later and later. */
const noticeHtml = (o: EventWish, x: Slot, me: number): string => {
  if (!o.duyuru) return '';
  const rows = [21, 14, 10, 7, 5, 3, 1].map((n): [string, number] => [`${n} gün önce`, Math.min(x.v.cap, round(E.attend({ ...o, duyuru: E.addDays(x.date, -n) }, x.c, x.h, x.v).people * me / x.people))]);
  const [ok, text] = noticeText(o, x.date), most = Math.max(1, ...rows.map(q => q[1]));
  return `<section>${fold('qNotice', 'Duyuruya ne zaman başlamalı?', `<p>${ok ? '' : '<b>Süre kısa.</b> '}${text}</p><div class="counts">${rows.map(([name, n]) => `<div class="count"><span>${name}</span><span><i style="width:${(n / most * 100).toFixed(1)}%"></i></span><span>${num(n)}</span></div>`).join('')}</div>`)}</section>`;
};

/** On a phone, start at the chosen day and hour. */
const centre = (): void => { for (const box of $('qOut').querySelectorAll('.scroll')) { const b = box.querySelector<HTMLElement>('.me'); if (b) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.clientWidth) / 2; } };
/** Days or hours: one chart at a time. */
let axis: 'gun' | 'saat' = 'gun';
const turnSpan = (to: 'gun' | 'saat'): void => { axis = to; for (const b of $('qOut').querySelectorAll<HTMLElement>('[data-span]')) { const on = b.dataset.span === to; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } for (const s of $('qOut').querySelectorAll<HTMLElement>('[data-span-of]')) s.classList.toggle('off', s.dataset.spanOf !== to); centre(); };

/* ---------- what a press does ---------- */
const press = (e: Event): void => {
  const other = (e.target as HTMLElement).closest<HTMLElement>('[data-span]')?.dataset.span; if (other) return turnSpan(other as 'gun' | 'saat');
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-wide],[data-len],[data-answer],[data-two],[data-use],[data-plan],[data-live]'); if (!b) return; const d = b.dataset;
  if (d.wide) { S.qtarget = d.wide; focusNext = 'title'; void run(); $('qForm').scrollIntoView({ block: 'start' }); return; }
  if (d.answer) { if (!asked) return; const to = answer(asked.o, asked.at, asked.z, d.answer); if (to) choose(to.date, to.h, to.v.id); shownKey = ''; focusNext = 'title'; void run(); return; }
  if (d.two) { const [date, h] = d.two.split('|'); return goPlan(wish(), S.qdate, +S.qh, S.qv, { date, h: +h }); }
  if (d.plan) { const [date, h, v] = d.plan.split('|'); return goPlan(wish(), date, +h, v); }
  if (d.live) { const [date, h, v] = d.live.split('|'); return goLive(wish(), date, +h, v); }
  const parts = (d.use || d.len!).split('|'); if (d.len) S.qdur = +parts.shift()!;
  choose(parts[0], +parts[1], parts[2]); S.qself = event?.self || ''; focusNext = b.closest('.cols') ? d.use! : 'title'; moveIn = !!b.closest('.choice'); void run();
  if (d.use && !b.closest('.cols')) $('qForm').scrollIntoView({ block: 'start' });          // the new answer is up there
};

/** The first hall follows the pointer and the keyboard over the days, the hours and the reasons. */
let peeking = '';
const peek = (e: Event | null): void => {
  if (look !== 'a' || !halls || (e as PointerEvent | null)?.pointerType === 'touch') return; const el = (e?.target as HTMLElement | undefined)?.closest<HTMLElement>('.cols [data-use], .weights li'), key = el ? el.dataset.use || el.dataset.why || el.querySelector<HTMLElement>('[data-use]')?.dataset.use || '' : '', to = peeks.get(key);
  if ((to ? key : '') === peeking) return; peeking = to ? key : ''; const now = underHall[0]; halls[0].peek(to ? { people: Math.min(now, to[0]), gain: Math.max(0, to[0] - now) } : null, to?.[1]);
};

export const dateView: View = {
  open(root) {
    const hours = Array.from({ length: 26 }, (_, i) => 9 + i / 2);
    root.innerHTML = PAGE.replace('HOURS', options(hours.map(h => [h, clock(h)])));
    shownKey = ''; drawLooks(() => { shownKey = ''; if (document.getElementById('qForm')) void run(); });
    for (const k of FIELDS) $(k).addEventListener('change', () => { const v = $<HTMLInputElement>(k).value; if (v === '') return; S[k] = typeof S[k] === 'number' ? +v : v; void run(); });
    $('qduyuru').addEventListener('change', () => { const v = $<HTMLInputElement>('qduyuru').value; S.duyuru = v === today() ? '' : v; void run(); });          // empty = today, whatever day that is
    $('qOut').addEventListener('click', press); $('qOut').addEventListener('keydown', e => { if ((e.target as HTMLElement).dataset.span && /^Arrow/.test(e.key)) { e.preventDefault(); turnSpan(axis === 'gun' ? 'saat' : 'gun'); $('qOut').querySelector<HTMLElement>(`[data-span=${axis}]`)!.focus(); } });
    $('qOut').addEventListener('pointerover', peek); $('qOut').addEventListener('pointerleave', () => peek(null)); $('qOut').addEventListener('focusin', e => { if ((e.target as HTMLElement).matches(':focus-visible')) peek(e); }); $('qOut').addEventListener('focusout', () => peek(null));
    void run();
  },
  recolor() { halls?.forEach(h => h.recolor()); inks?.forEach(q => q.rebuild()); place?.recolor(); },
};
