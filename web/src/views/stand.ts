// Stant planla: where a stand should be at every hour of a day, on the map of everybody who walks.
import './stand.css';
import { E, M, Pool, isCurrent, newJob } from '../core/engine';
import { audiences, catOptions, clock, dayName, esc, facNames, hallName, listed, num, options, round } from '../core/format';
import { S, save } from '../core/state';
import type { Any } from '../core/types';
import { chosen, fold, more, sayMore } from '../ui/fold';
import { arrive, barsOf, moveBars } from '../ui/motion';
import { $, bind, fillFields, keepFocus } from '../ui/parts';
import { PlanMap } from '../ui/planmap';
import type { View } from '../ui/view';

const FIELDS = ['sdate', 'scat', 'starget', 'staff', 'skar'], LAST = 27;          // the playback goes round until 20:30
/** Days that have been tried, as long as nothing they depend on changes. */
const tried = new Map<string, Any>();
let stand: Any = null, map: PlanMap | null = null, timer = 0, answered = false, shownDay = '';

const PAGE = `<main class="page tool" id="p-stant">
  <h1 class="unseen">Stant planla</h1>
  <div class="form" id="sForm">
    <label>Gün<input type="date" id="sdate" min="2026-12-28" max="2027-06-30"></label>
    <label>Stant konusu<select id="scat">${options(catOptions)}</select></label>
    <label>Kime?<select id="starget">${options(audiences)}</select></label>
    ${more('sMore', `<label>En çok görevli<select id="staff">${options([[1, '1'], [2, '2'], [3, '3'], [4, '4']])}</select></label>
    <label class="check"><input type="checkbox" id="skar">Kar fırtınası olursa</label>`)}
  </div>
  <h2 class="title" id="sTitle" tabindex="-1" aria-live="polite"></h2>
  <div id="sHead"></div>
  <div class="board"><section id="sPlan"></section><div class="mapside"><div id="sMap"></div>
  <div class="clock"><button class="btn go" id="play">Oynat</button>
    <div class="slots"><div id="band" aria-hidden="true"></div><i class="bead" id="hourBead"></i><input type="range" id="hour" min="0" max="31" step="1" aria-label="Saat"></div><output id="hourOut"></output></div>
  <p class="soft" id="bandNote">Her çubuk yarım saatte yürüyen öğrenciler. Haritadaki çizgi kalınlaştıkça oradan daha çok kişi geçiyor.</p></div></div>
  <section class="days" id="sNext"></section>
  <div class="folds after"><section id="sSureBox"></section><section class="advice" id="sBad"></section></div>
</main>`;

const run = (): void => {
  const me = newJob(); save(); fillFields(S, FIELDS); sayMore('sMore', [`en çok ${chosen('staff')} görevli`, S.skar && 'kar fırtınası']);
  const o = { date: S.sdate, cat: S.scat, target: S.starget, staff: +S.staff }, sc = S.skar ? { kar: 1 } : {}, days: string[] = [...Array(7).keys()].map(i => E.addDays(S.sdate, i));          // the chosen day first, then the six after it
  const key = (d: string) => JSON.stringify([d, o.cat, o.target, o.staff, S.skar, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos]);
  const c = E.day(S.sdate, sc), F = E.flow(c, S.scat, S.starget), now = () => { const z = days.map(d => tried.get(key(d))); stand = z[0] ? { ...z[0], F } : { c, F, seq: Array.from({ length: E.SLOTS }, () => ({ m: 'kapali' })), shifts: [], wait: 1 }; show(days, z); };
  if (tried.size > 80) tried.clear(); now();
  for (const d of days) if (!tried.has(key(d))) Pool.run('safeStand', [{ ...o, date: d }, sc]).then((z: Any) => { tried.set(key(d), z); if (isCurrent(me) && map) now(); });
};

const joined = (l: [number, number][]): [number, number][] => l.reduce<[number, number][]>((a, [from, to]) => { const last = a.at(-1); if (last?.[1] === from) last[1] = to; else a.push([from, to]); return a; }, []);
/** What to do in bad weather: go on, open for some hours only, or wait for a better day of the seven. */
const weather = (z: Any, others: Any[]): string => {
  const b = z.bad; if (!b) return ''; const n = b.whole ? b.n : b.left, l = others.filter(q => q?.hours).sort((x, y) => y.total - x.total)[0], wait = l && l.total >= 1.25 * n && l.total - n >= 10;
  return `<section>${fold('sBadDay', b.tur === 'kar' ? 'Kar fırtınası olursa' : 'Yağmur yağarsa', `<p>${b.whole ? `<b>Planı değiştirmeyin.</b> Yaklaşık ${num(round(n))} temas olur.` : b.keep.length ? `<b>Yalnızca ${listed(joined(b.keep).map(([x, y]) => `${clock(x)} - ${clock(y)}`))} açın.</b> Yaklaşık ${num(round(n))} temas olur; öteki saatlerde görevli bekletmeye değmez.` : '<b>Stant açmayın.</b> Görevli bekletmeye değmez.'}${wait ? ` Erteleyebilirseniz ${dayName(l.c.date)} daha iyi: yaklaşık ${num(round(l.total))} temas.` : ''}</p><p class="soft">İhtimali yaklaşık %${Math.round(b.sans * 100)}. Hava tahminine bir gün önce bakın. Yukarıdaki sayılar bu ihtimali hesaba katar.</p>`)}</section>`;
};

const show = (days: string[], all: Any[]): void => {
  const p = stand, c = p.c, note: string[] = [], done = all.every(Boolean), most = Math.max(1, ...all.map(z => z?.total || 0)), x = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  if (c.hol) note.push(`${esc(c.hol.ad)}: kampüs neredeyse boş.`); else if (c.weekend) note.push('Hafta sonu ders yok, yollar her zamankinden çok daha boş.'); else if (!c.ders) note.push(`${esc(c.period.ad)}: ders trafiği yok.`);
  const sit = E.sitting(c, S.starget); if (sit.facs.length && !c.weekend && !c.hol) note.push(`Vize haftası: ${facNames(sit.facs)}. Orada ders yok, yalnızca sınavı olanlar geliyor.`);
  for (const e of E.fest(c)) note.push(`${esc(e.ad)}, ${esc(hallName(e.yer))}: oraya giden yollar daha kalabalık.`);
  if (c.ram && S.scat === 'yemek') note.push('Ramazan: gündüz yemek standı çalışmaz.'); if (c.snow) note.push('Kar: kimse dışarıda durmak istemez.');
  const t = p.sure, open = p.shifts.some((s: Any) => s.m !== 'kapali'), best = done && E.betterDay(all, all[0]), title = `${dayName(S.sdate)} planı`;
  if ($('sTitle').textContent !== title) { $('sTitle').textContent = title; arrive($('sTitle'), !answered); answered = true; }

  $('sHead').innerHTML = `${note.length ? `<p>${note.join(' ')}</p>` : ''}${p.wait ? '<p class="soft">Plan farklı tahminlerle deneniyor.</p>' : !open ? '<p><b>Bu gün stant açmayın.</b> Aşağıdan daha iyi bir gün seçin.</p>' : `<div class="versus"><div><p class="sum"><span class="big">${num(round(p.total))}</span> temas</p><p class="soft">${p.hours.toLocaleString('tr-TR')} görevli saatiyle, bu plan. Kötü ihtimalle ${num(round(p.low))}</p></div><div><p class="sum"><span class="big">${num(round(p.naive.total))}</span> temas</p><p class="soft">${p.naive.hours} görevli saatiyle, yemekhane önünde 09:00 - 17:00 sabit stant</p></div></div>
`}`; keepFocus($('sSureBox'), () => { $('sSureBox').innerHTML = p.wait || !open ? '' : `${t && S.starget === 'all' ? `${fold('sSure', '<h3 data-extra>Bu plan ne kadar sağlam?</h3>', `<p><b>${t.ok >= .85 * t.kez ? 'Sağlam plan.' : t.ok >= .7 * t.kez ? 'Oldukça sağlam.' : 'Belirsiz plan.'}</b> Tahminleri ve havayı değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde sabit stanttan daha verimli: görevli saati başına ${x(t.half)} kat temas, çoğunda ${x(t.low)} ile ${x(t.high)} arası.</p>`)}` : ''}`; });
  keepFocus($('sPlan'), () => { $('sPlan').innerHTML = p.wait || !open ? '<h3>Durak ve saatler</h3><p class="soft">Haritada o saatte yürüyen öğrenciler görünüyor.</p>' : `<h3>Durak ve saatler</h3><ol class="shifts">${p.shifts.map((s: Any) => `<li><button data-from="${s.from}" data-to="${s.to}" class="${s.m === 'kapali' ? 'off' : ''}"><b class="when">${clock(s.from)} - ${clock(s.to)}</b><span>${s.m === 'kapali' ? 'Kapalı, görevliye gerek yok' : s.m === 'bos' ? `${esc(s.ad)}: görevlisiz masa, afiş ve broşür` : `<b>${esc(s.ad)}</b><small>En çok ${s.p} görevli, yaklaşık ${num(s.got)} temas, önünden ${num(round(s.pass))} öğrenci geçiyor. ${M.sapma.kez} denemenin ${s.ok} tanesinde görevliye değdi.</small>`}</span></button></li>`).join('')}</ol>`; });
  $('sBad').innerHTML = p.wait || !open ? '' : weather(p, all.slice(1));

  const before = shownDay ? barsOf($('sNext').querySelector<HTMLElement>('.cols')) : null, better = best ? best.day.c.date : ''; shownDay = S.sdate;
  keepFocus($('sNext'), () => { $('sNext').innerHTML = `<h3>Sonraki 7 gün</h3>${best ? `<p><b>${dayName(better)} daha iyi.</b> Yaklaşık ${num(round(best.more))} temas fazla; ${M.sapma.kez} denemenin ${best.ok} tanesinde önde.</p>` : done && p.hours ? '<p class="soft">Bu günden belirgin biçimde daha iyisi yok.</p>' : ''}
    <div class="scroll"><div class="cols" style="--n:7">${all.map((z, i) => `<button data-key="${days[i]}" data-day="${days[i]}" aria-pressed="${!i}" class="${!i ? 'me' : days[i] === better ? 'fix' : ''}"><span>${z ? num(round(z.total)) : '…'}<i style="--v:${((z?.total || 0) / most).toFixed(4)}"></i></span><div>${dayName(days[i])}</div></button>`).join('')}</div></div>`; });
  moveBars($('sNext').querySelector<HTMLElement>('.cols')!, before); drawBand(); showHour(true);
};

/* ---------- the hours of the day ---------- */
const walking = (s: number): number => { let n = 0; for (const o of stand.F.routes) n += o.t[s]; return n; };
let bandKey = '';
const drawBand = (): void => {
  const W = [...Array(E.SLOTS).keys()].map(walking), most = Math.max(1, ...W), key = W.map(Math.round).join(), box = $('band'); if (key !== bandKey || !box.children.length) { bandKey = key; if (box.children.length !== W.length) box.innerHTML = W.map((_, s) => `<span${s % 4 ? '' : ` data-t="${clock(E.hourOf(s))}"`}><i></i></span>`).join(''); }
  W.forEach((v, s) => { const e = box.children[s] as HTMLElement; e.style.setProperty('--v', (v / most).toFixed(4)); e.classList.toggle('open', stand.seq[s].m === 'acik'); });
};
/** What lies on the map now and what lay there an hour ago, so that the crowd can swell instead of jump. */
let flow = new Map<string, number>(), was = new Map<string, number>(), spot: [number, number] | null = null, spotWas: [number, number] | null = null;
const showHour = (settle = false): void => {
  const s = +S.hour, h = E.hourOf(s), now = stand.seq[s], r = $<HTMLInputElement>('hour'); r.value = String(s); r.setAttribute('aria-valuetext', `${clock(h)}, ${num(round(walking(s)))} öğrenci yürüyor`); $('hourOut').textContent = clock(h); $('hourBead').style.left = `${(s + .5) / E.SLOTS * 100}%`;
  [...$('band').children].forEach((e, i) => e.classList.toggle('now', i === s));
  for (const b of $('sPlan').querySelectorAll<HTMLElement>('[data-from]')) { const on = h >= +b.dataset.from! && h < +b.dataset.to!; if (on) b.setAttribute('aria-current', 'time'); else b.removeAttribute('aria-current'); }
  const next = new Map<string, number>(E.segmentsAt(stand.F, s).map(([a, b, n]: number[]) => [`${a}|${b}`, n])), at: [number, number] | null = now.i == null ? null : [E.X(now.i), E.Y(now.i)];
  was = flow; flow = next; spotWas = spot && at ? spot : at; spot = at; map?.refresh(settle && !was.size ? 0 : 320);
};
const LEVELS = 12;
const draw = (m: PlanMap, share: number): void => {
  if (!stand) return; const sets: [number, number, number, number][][] = Array.from({ length: LEVELS }, () => []);
  for (const k of share < 1 ? new Set([...was.keys(), ...flow.keys()]) : flow.keys()) { const n = (was.get(k) || 0) * (1 - share) + (flow.get(k) || 0) * share; if (n < 1) continue; const [a, b] = k.split('|').map(Number); sets[Math.min(LEVELS - 1, Math.floor(Math.sqrt(n / 1500) * LEVELS))].push([E.X(a), E.Y(a), E.X(b), E.Y(b)]); }
  sets.forEach((l, i) => m.strokes(l, 1.2 + 11 * i / (LEVELS - 1), 'ders', .35 + .65 * i / (LEVELS - 1)));
  const now = stand.seq[+S.hour];
  for (const q of stand.shifts) if (q.i != null && now.i !== q.i) m.dot(E.X(q.i), E.Y(q.i), 7, 'land', 'etkinlik', `${clock(q.from)} - ${clock(q.to)}: ${q.ad}`, true);
  if (now.i != null && spot) { const [x, y] = spotWas ? [spotWas[0] + (spot[0] - spotWas[0]) * share, spotWas[1] + (spot[1] - spotWas[1]) * share] : spot; m.dot(x, y, 12, 'etkinlik', 'land', E.markName(now.i), true); m.name(now.m === 'bos' ? 'Görevlisiz stant' : 'Stant burada', x, y, [[0, -20], [0, 32]], 16, true); }
};
const stop = (): void => { clearInterval(timer); timer = 0; const b = $('play'); if (b) b.textContent = 'Oynat'; };

export const standView: View = {
  open(root) {
    root.innerHTML = PAGE; stand = null; answered = false; shownDay = bandKey = ''; flow = new Map(); was = new Map(); spot = spotWas = null;
    map = new PlanMap('O saatte yürüyen öğrenciler ve stant yerleri', draw, run); $('sMap').append(map.el); bind(S, FIELDS, run);
    $('play').onclick = () => { if (timer) return stop(); $('play').textContent = 'Durdur'; timer = window.setInterval(() => { S.hour = (+S.hour + 1) % (LAST + 1); showHour(); }, 650); };
    $('hour').oninput = () => { stop(); S.hour = +$<HTMLInputElement>('hour').value; showHour(); save(); };
    $('sPlan').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-from]'); if (b) { stop(); S.hour = Math.round((+b.dataset.from! - E.hourOf(0)) * 2); showHour(); save(); } });
    $('sNext').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-day]'); if (b) { S.sdate = b.dataset.day; run(); } });
    run();
  },
  close() { stop(); map?.close(); map = null; },
  recolor() { map?.refresh(); },
};
