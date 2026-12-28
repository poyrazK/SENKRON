// Etkinlik planla: the best places and hours for an event, on a list, on the map and in a grid of all hours.
import './event.css';
import { answer, askPart, forgetAnswered } from '../advice/ask';
import { backupPart } from '../advice/backup';
import { lengthPart } from '../advice/length';
import { reasons } from '../advice/reasons';
import { crew, standsPart } from '../advice/stands';
import { tellPart } from '../advice/tell';
import { middle, people, slotKey, trustPart } from '../advice/trust';
import { mayTwice, twicePart } from '../advice/twice';
import { aftermath, campNote, needWeek, sceneOf } from '../core/clubs';
import { E, M, Pool, checks, isCurrent, newJob, type Check } from '../core/engine';
import { audiences, catOptions, clock, dayName, esc, facName, num, options, round, same, seats, today } from '../core/format';
import { S, save, told } from '../core/state';
import type { Any, EventWish, Slot } from '../core/types';
import { FEW, sizeHint } from '../core/words';
import { goLive, goPlan } from '../handoff';
import { chosen, fold, more, sayMore } from '../ui/fold';
import { arrive } from '../ui/motion';
import { $, DURATIONS, PROMOS, bind, column, fillFields, keepFocus, partHtml, putPart } from '../ui/parts';
import { PlanMap } from '../ui/planmap';
import type { View } from '../ui/view';

const FIELDS = ['cat', 'cat2', 'target', 'from', 'days', 'dur', 'env', 'promo', 'credit', 'paid', 'kar'];
let plan: Any = null, picked: Slot | null = null, map: PlanMap | null = null, rivers: River[] = [], answered = false;
/** The option to show once the plan is there, instead of the first one. */
let want: { date: string; h: number; v: string } | null = null;

const PAGE = `<main class="page tool" id="p-etkinlik">
  <h1 class="unseen">Etkinlik planla</h1>
  <div class="form" id="eForm">
    <label>Etkinlik türü<select id="cat">${options(catOptions)}</select></label>
    <label>Kime?<select id="target">${options(audiences)}</select></label>
    <label>Başlangıç<input type="date" id="from" min="2026-12-28" max="2027-06-20"></label>
    <label>Aranacak süre<select id="days">${options([[7, '1 hafta'], [14, '2 hafta'], [28, '4 hafta']])}</select></label>
    ${more('eMore', `<label>İkinci tema<select id="cat2">${options(catOptions, 'Yok')}</select></label>
    <label>Duyuruya başlama<input type="date" id="duyuru" max="2027-06-20"></label>
    <label>Etkinlik süresi<select id="dur">${options(DURATIONS)}</select></label>
    <label>Mekân<select id="env">${options([['any', 'Fark etmez'], ['in', 'Kapalı'], ['out', 'Açık hava']])}</select></label>
    <label>Tanıtım<select id="promo">${options(PROMOS)}</select></label>
    <label>Ders kredisi veren<select id="credit">${options(audiences.slice(1), 'Yok')}</select></label>
    <label class="check"><input type="checkbox" id="paid">Biletli</label>
    <label class="check"><input type="checkbox" id="kar">Kar fırtınası olursa</label>`)}
  </div>
  <h2 class="title" id="eTitle" tabindex="-1" aria-live="polite">Hesaplanıyor</h2>
  <div id="eHead"></div>
  <div class="board" id="eBoard">
    <section><h3 id="topTitle">En iyi yer ve saat</h3><p class="soft">Tahminleri değiştirip denedik. En sağlam seçenek en üstte.</p><ol id="picks"></ol></section>
    <div id="eMap"></div>
  </div>
  <section class="folds after" id="eHours">${fold('eGrid', 'Bütün günler ve saatler', `<p class="soft">Her gün ve saat için beklenen kişi. Rengi güçlü olan daha kalabalık; bir kutuya dokunun.</p><p id="gridSay" aria-hidden="true"></p><div id="grid" role="group" aria-label="Günler ve saatler"></div>`, 'Hangi saatin kaç kişi getireceğini tek tabloda görün')}</section>
  <div id="detail" class="answer"></div>
</main>`;

const wish = (): EventWish => ({ cat: S.cat, cat2: S.cat2 && S.cat2 !== S.cat ? S.cat2 : null, target: S.target, from: S.from, days: +S.days, dur: +S.dur, env: S.env, promo: S.promo, paid: S.paid, credit: S.credit || null, duyuru: told(E.addDays(S.from, +S.days - 1)) });
const fill = (): void => { fillFields(S, FIELDS); $<HTMLInputElement>('duyuru').value = S.duyuru || today(); sayMore('eMore', [chosen('dur'), S.cat2 && `ikinci tema ${chosen('cat2')}`, S.env !== 'any' && chosen('env').toLocaleLowerCase('tr'), S.promo !== 'normal' && `${chosen('promo').toLocaleLowerCase('tr')} tanıtım`, S.credit && 'ders kredili', S.paid && 'biletli', S.kar && 'kar fırtınası', S.duyuru && S.duyuru !== today() ? `duyuru ${dayName(S.duyuru)}` : 'duyuru bugün başlıyor']); };
const busy = (on: boolean): void => { for (const id of ['eHead', 'eBoard', 'eHours', 'detail']) $(id).ariaBusy = on ? 'true' : null; };

const run = async (): Promise<void> => {
  const me = newJob(), to = want, o = wish(); want = null; save(); fill(); busy(true);
  await needWeek(o.from, o.days); if (!isCurrent(me)) return;
  const sc = sceneOf(S.kar, o.from, o.days), { p, list, T } = await Pool.run('event', [o, sc]); if (!isCurrent(me)) return; busy(false);
  plan = p; plan.o = o; plan.sc = sc; plan.mid = new Map(list.map((r: Slot, i: number) => [slotKey(r), T[i]]));
  drawGrid(); choose(to && E.attend(o, E.day(to.date, sc), to.h, M.venues.find((q: Any) => q.id === to.v), true) || plan.top[0] || null);
};

/* ---------- every day and hour ---------- */
let cells: HTMLButtonElement[][] = [];
const cellText = (d: Any, c: Any): string => `${dayName(d.c.date)} ${clock(c.h)}: ${c.best ? num(seats(c.best, plan.mid.get(slotKey(c.best))?.n ?? c.best.people)) + ' kişi, ' + esc(c.best.v.ad) : 'uygun yer yok'}`;
const drawGrid = (): void => {
  const G = $('grid'), hours: number[] = plan.grid[0].row.map((c: Any) => c.h), most = Math.max(1, ...plan.grid.flatMap((d: Any) => d.row.map((c: Any) => c.best?.people || 0))); G.style.setProperty('--n', String(hours.length));
  G.innerHTML = '<span></span>' + hours.map(h => `<span>${h % 3 ? '' : h | 0}</span>`).join('') + plan.grid.map((d: Any, i: number) => `<span>${dayName(d.c.date)}</span>` + d.row.map((c: Any, j: number) => `<button data-d="${i}" data-h="${j}" tabindex="-1" style="--v:${c.best ? (.06 + .94 * c.best.people / most).toFixed(3) : 0}" aria-label="${cellText(d, c)}"></button>`).join('')).join('');
  const all = [...G.querySelectorAll('button')]; cells = plan.grid.map((_: Any, i: number) => all.slice(i * hours.length, (i + 1) * hours.length)); say(null);
};
const say = (b: HTMLElement | null): void => { const at = b?.closest?.<HTMLElement>('#grid button') || $('grid').querySelector<HTMLElement>('.on'); $('gridSay').textContent = at?.getAttribute('aria-label') || '\u00a0'; };
const markGrid = (): void => {
  cells.forEach((row, i) => row.forEach((b, j) => { const t = cellText(plan.grid[i], plan.grid[i].row[j]); if (b.getAttribute('aria-label') !== t) b.setAttribute('aria-label', t); }));          // an option that was looked at has a better number now
  $('grid').querySelectorAll('.on').forEach(b => { b.classList.remove('on'); b.removeAttribute('aria-current'); (b as HTMLElement).tabIndex = -1; });
  const i = plan.grid.findIndex((d: Any) => d.c.date === picked?.date), j = plan.grid[0].row.findIndex((c: Any) => c.h === picked?.h), b = cells[i]?.[j]; if (b) { b.classList.add('on'); b.setAttribute('aria-current', 'true'); } (b || cells[0][0]).tabIndex = 0; say(null);
};

/* ---------- one option ---------- */
const choose = (r: Slot | null): void => {
  const list: Slot[] = !r || plan.top.some((t: Slot) => same(t, r)) ? plan.top : [...plan.top, r], mid = middle(plan, [...list, plan.high]), most = Math.max(1, ...list.map(q => mid(q).n)); picked = r;
  keepFocus($('picks'), () => { $('picks').innerHTML = list.map((q, i) => `<li><button data-i="${i}" aria-current="${same(q, r)}" style="--w:${(mid(q).n / most * 100).toFixed(1)}%"><b>${dayName(q.date)}, ${clock(q.h)}</b><span class="big">${num(seats(q, mid(q).n))}</span><small>${esc(q.v.ad)}<br>Kötü ihtimalle ${num(seats(q, mid(q).low))} kişi</small></button></li>`).join('') || '<li class="soft">Bu koşullara uyan yer yok. Mekân türünü ya da tarihi değiştirin.</li>'; });
  $('picks').onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (b) choose(list[+b.dataset.i!]); };
  markGrid(); rivers = r ? riversOf(r) : [];
  if (r) detail(r); else { $('eTitle').textContent = 'Uygun yer yok'; $('eHead').innerHTML = $('detail').innerHTML = ''; }
  arrive($('eTitle'), !answered); answered = true; if (map) { map.also = r ? [E.xy(r.v)] : []; map.refresh(700); } check();
};

const titleOf = (r: Slot, t: Any): string => `${dayName(r.date)} ${clock(r.h)}: <span id="range">${people(r, t)}</span>`;
const detail = (r: Slot): void => {
  const o: EventWish = plan.o, key = slotKey(r), sure = plan.sure?.[key], stands = plan.stands?.[key], parts = ([['Planlayıp gelen', r.planned, 'gain'], ['Arkadaşıyla gelen', r.friends, 'food'], ['Yoldan geçerken katılan', r.walkin, 'home']] as [string, number, string][]).filter(p => p[1] >= 1);
  const facs = Object.entries<number>(r.byFac).sort((a, b) => b[1] - a[1]).slice(0, 6), why = reasons(o, r, plan.grid.flatMap((d: Any) => d.c.ext), plan.sc), up = (x: Any) => `+%${Math.round((x.to / x.from - 1) * 100)}`;
  const tips = E.grow(o, r, plan.sc).map((x: Any) => x.tur === 'tema' && x.to > x.from * 1.05 ? `<li><span><b>${M.cats[x.cat].ad} teması katın</b> (${up(x)}).</span><button class="btn" data-theme2="${x.cat}">Dene</button></li>`
    : x.tur === 'tanitim' ? `<li><span><b>Tanıtımı güçlendirin</b> (${up(x)}).</span><button class="btn" data-promo>Dene</button></li>`
    : x.tur === 'mac' && o.cat !== 'spor' ? `<li><span><b>Maçla yarışmayın, maçı gösterin:</b> ${esc(x.ext.ad)}, ${dayName(x.ext.date)}, ${esc(x.v.ad)}, yaklaşık ${num(round(x.to))} kişi.</span></li>` : '').join('');
  $('eTitle').innerHTML = titleOf(r, sure || plan.mid.get(key));
  const now = plan.mid.get(key), hint = sizeHint(o, r, seats(r, now?.n ?? r.people), plan.sc);
  $('eHead').innerHTML = `${hint ? `<div class="advise"><p>${hint.few ? `<b>${FEW}.</b> ` : ''}${hint.text}</p>${hint.target ? `<button class="btn quiet" data-wide="${hint.target}">Bunu dene</button>` : ''}</div>` : ''}<p>${plan.typical > 5 && same(r, plan.top[0]) ? `Aynı yerde sıradan bir saat seçilse yaklaşık ${num(round(plan.typical))} kişi gelirdi.` : `${esc(r.v.ad)}, yaklaşık ${num(r.v.cap)} kişilik.`}</p><div class="acts"><button class="btn go" data-toplan>Tek sayfalık planı yazdır</button><button class="btn quiet" data-tolive>Haritada izle</button></div>`;
  $('detail').innerHTML = `<div class="folds"><section>${fold('eWho', 'Kim gelir?', column(facs.map(([id, n]) => [esc(facName(id)), n, num(n)]), facs[0]?.[1] || 1, 'good'), `En çok ${facs.slice(0, 2).map(([id]) => esc(facName(id))).join(', ')}`)}</section>
    <section id="eHow">${fold('eWay', 'Nasıl gelirler?', `<div class="split">${parts.map(p => `<i style="flex:${p[1] / r.demand};background:var(--mark-${p[2]})"></i>`).join('')}</div><ul class="parts">${parts.map(p => `<li><i style="background:var(--mark-${p[2]})"></i>${p[0]} <b>${num(p[1])}</b></li>`).join('')}</ul>`, parts[0] ? `${parts[0][0]} ${num(parts[0][1])}` : '')}</section></div>
    <div class="advice folds"><section id="evTrust"></section><section id="evAsk"></section><section id="evLen"></section><section id="evTwice"></section><section id="evSpare"></section>
    <section>${partHtml({ title: 'Neden bu saat?', body: `<ul class="signs">${why.map(([ok, t]) => `<li class="${ok ? '' : 'no'}"><b aria-hidden="true">${ok ? '+' : '−'}</b><span>${t}</span></li>`).join('')}</ul>` }, 'eWhy')}</section>
    ${tips ? `<section>${partHtml({ title: 'Daha çok kişi için', body: `<ul class="lines tips">${tips}</ul>` }, 'eGrow')}</section>` : ''}<section id="evStands"></section><section id="evTell"></section></div>${campNote(o, plan.sc)}`;
  putPart('evTrust', trustPart(plan, r, sure)); putPart('evAsk', askPart(o, r, plan.ask?.[key])); putPart('evLen', lengthPart(o, r, plan.len?.[key])); putPart('evTwice', twicePart(o, r, plan.two?.[key], plan.sc)); putPart('evSpare', backupPart(r, plan.spare?.[key]));
  putPart('evStands', o.credit ? null : standsPart(stands)); putPart('evTell', o.credit ? null : tellPart(o, r, plan.tell?.[key], !!stands?.stands.length));
};

/** The slower answers. Each is kept with the plan, so that going back to an option shows them at once. */
const check = (): void => {
  Pool.fresh('check'); const p = plan, r = picked; if (!r) return; const { o, sc } = p, key = slotKey(r), R = { rivals: p.rivals };
  const part = (at: string, name: string, args: Any[], put: (z: Any) => void): Check | null => { const all = p[at] ||= {}; return key in all ? null : [name, args, z => { all[key] = z; put(z); }]; };
  void checks(([
    part('sure', 'trustEvent', [o, r, R, sc], t => { putPart('evTrust', trustPart(p, r, t)); $('range').textContent = people(r, t); }),
    part('ask', 'askFirst', [o, r, R, sc], z => { putPart('evAsk', askPart(o, r, z)); forgetAnswered(); }),
    part('len', 'lengths', [o, r, o, sc], z => putPart('evLen', lengthPart(o, r, z))),
    mayTwice(o, r) && part('two', 'second', [o, r, o, sc], z => { if (z) putPart('evTwice', twicePart(o, r, z, sc)); }),
    part('spare', 'backup', [o, r, aftermath(sc, r.date)], z => putPart('evSpare', backupPart(r, z))),
    !o.credit && part('stands', 'safeStands', [[{ o, r }], { staff: 3, max: 3 }, sc], z => { putPart('evStands', standsPart(z)); map?.refresh(); }),
    !o.credit && part('tell', 'announce', [o, r, sc], z => { putPart('evTell', tellPart(o, r, z, !!p.stands?.[key]?.stands.length)); map?.refresh(); }),
  ] as (Check | null | false)[]).filter((q): q is Check => !!q), () => plan === p && picked === r && !!map);
};

/* ---------- the map: everybody's way to the hall, joining like rivers ---------- */
interface River { a: number; b: number; /** metres to the hall */ from: number; to: number; n: number }
const riversOf = (r: Slot): River[] => {
  const all = new Map<string, River>();
  for (const f of M.faculties) {
    const n = r.byFac[f.id] || 0; if (n < 1) continue; const p: number[] = E.path(f.id, 'v:' + r.v.id); let d = 0;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], key = a < b ? `${a}|${b}` : `${b}|${a}`, step = Math.hypot(E.X(a) - E.X(b), E.Y(a) - E.Y(b)), q = all.get(key); if (q) q.n += n; else all.set(key, { a, b, from: d, to: d + step, n }); d += step; }
  }
  return [...all.values()].sort((a, b) => a.n - b.n);
};
const draw = (m: PlanMap, share: number): void => {
  const r = picked; if (!r) return; const far = Math.max(1, ...rivers.map(q => q.to)), front = (1 - share) * far, whole = Math.max(1, ...rivers.map(q => q.n)), sets = new Map<number, [number, number, number, number][]>();
  for (const q of rivers) {                            // they set out from the faculties and reach the hall together
    if (q.to <= front) continue; const k = q.from < front ? (front - q.from) / (q.to - q.from) : 0, x = E.X(q.a), y = E.Y(q.a), X = E.X(q.b), Y = E.Y(q.b), wide = Math.round((1.5 + 11 * q.n / whole) * 2) / 2;
    if (!sets.has(wide)) sets.set(wide, []); sets.get(wide)!.push([x + (X - x) * k, y + (Y - y) * k, X, Y]);
  }
  for (const [wide, l] of [...sets].sort((a, b) => a[0] - b[0])) m.strokes(l, wide, 'ders');
  for (const v of M.venues) if (v !== r.v) { const [x, y] = E.xy(v); m.dot(x, y, 4.5, 'rest', 'land', `${v.ad}, yaklaşık ${num(v.cap)} kişilik`); }
  const [vx, vy] = E.xy(r.v); m.dot(vx, vy, 11, 'etkinlik', 'land', `${r.v.ad}: ${num(round(r.people))} kişi`, true);
  const key = slotKey(r), at = new Map<number, Any[]>(); for (const s of plan.stands?.[key]?.stands || []) at.set(s.i, [...(at.get(s.i) || []), s]);
  const spots = [...at].map(([i, l]) => ({ x: E.X(i) as number, y: E.Y(i) as number, l, wall: false }));
  for (const p of spots) p.l.forEach((s, i) => m.dot(p.x, p.y, 8, 'land', 'etkinlik', `${dayName(s.date)} ${clock(s.from)}, ${s.ad}: ${crew(s)}`, !i));
  const walls: Any[] = []; for (const b of plan.tell?.[key]?.boards || []) { const x = E.X(b.i), y = E.Y(b.i), by = spots.find(p => Math.hypot(p.x - x, p.y - y) * m.k < 22); if (by) by.wall = true; else { m.diamond(x, y, `Afiş yeri: ${b.ad}`); walls.push([x, y]); } }
  m.name(r.v.ad, vx, vy, [[0, -20], [0, 32], [0, -44]], 16, true);
  for (const p of spots) { const t = `Stant${p.wall ? ' ve afiş' : ''}: ${p.l.map(s => dayName(s.date).slice(0, 3)).join(', ')}`, w = t.length * 4 + 14; m.name(t, p.x, p.y, [[0, -16], [0, 28], [w, 5], [-w, 5]], 14, true); }
  for (const [x, y] of walls) m.name('Afiş', x, y, [[0, -16], [0, 28], [32, 5], [-32, 5]], 14, true);
};

/* ---------- what a press does ---------- */
const press = (e: Event): void => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'), r = picked; if (!b || !r) return; const d = b.dataset, again = () => { $('eTitle').focus({ preventScroll: true }); $('eForm').scrollIntoView({ block: 'start' }); void run(); };
  if ('toplan' in d) return goPlan(wish(), r.date, r.h, r.v.id, undefined, S.kar);
  if ('tolive' in d) return goLive(wish(), r.date, r.h, r.v.id, S.kar);
  if (d.two) { const [date, h] = d.two.split('|'); return goPlan(wish(), r.date, r.h, r.v.id, { date, h: +h }, S.kar); }
  if (d.high) { choose([...plan.top, plan.high][+d.high]); $('eTitle').focus(); return; }
  if (d.len) { const [dur, date, h, v] = d.len.split('|'); S.dur = +dur; want = { date, h: +h, v }; return again(); }
  if (d.answer) { const to = answer(plan.o, r, plan.ask[slotKey(r)], d.answer); want = to && { date: to.date, h: to.h, v: to.v.id }; return again(); }
  if (d.wide) { S.target = d.wide; return again(); }
  if (d.theme2) { S.cat2 = d.theme2; return again(); }
  if ('promo' in d) { S.promo = 'guclu'; again(); }
};
const pressGrid = (b: HTMLElement | null): void => { if (!b) return; const d = plan.grid[+b.dataset.d!], q = d.row[+b.dataset.h!].best; if (q) choose(E.attend(plan.o, d.c, q.h, q.v, true)); };

export const eventView: View = {
  open(root) {
    root.innerHTML = PAGE; answered = false; map = new PlanMap('Seçilen salona fakültelerden gelen yollar', draw, () => void run()); $('eMap').append(map.el); picked = null;
    bind(S, FIELDS, () => void run()); $('duyuru').addEventListener('change', () => { const v = $<HTMLInputElement>('duyuru').value; S.duyuru = v === today() ? '' : v; void run(); });          // empty = today, whatever day that is
    $('eHead').addEventListener('click', press); $('detail').addEventListener('click', press); const G = $('grid');
    G.addEventListener('click', e => pressGrid((e.target as HTMLElement).closest('button'))); G.addEventListener('pointerover', e => say(e.target as HTMLElement)); G.addEventListener('pointerleave', () => say(null)); G.addEventListener('focusin', e => say(e.target as HTMLElement));
    G.addEventListener('keydown', e => { const b = (e.target as HTMLElement).closest('button'), to = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] } as Record<string, number[]>)[e.key]; if (!b || !to) return; e.preventDefault(); const next = cells[+b.dataset.d! + to[0]]?.[+b.dataset.h! + to[1]]; if (next) { b.tabIndex = -1; next.tabIndex = 0; next.focus(); } });
    void run();
  },
  close() { map?.close(); map = null; },
  recolor() { map?.refresh(); },
};
