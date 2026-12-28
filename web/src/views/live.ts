// Canlı kampüs: one day of the whole campus. The opening is the same picture with other words on it.
import './live.css';
import { relight } from '../clay/controls';
import { theWeek } from '../core/clubs';
import { E, M, isCurrent, newJob } from '../core/engine';
import { catOptions, clock, esc, num, options, round } from '../core/format';
import { S, save } from '../core/state';
import type { Any } from '../core/types';
import { T0, T1, watch } from '../live/clock';
import { Day, GOALS, KINDS, Q, SCENES, busyDay, dayKey, eventName, mine, placeName, spotOf, type Goal } from '../live/day';
import { Flat } from '../live/flat';
import { darkAt, shapes, skyAt, type Look, type Scene, type Stage, type Walker } from '../live/stage';
import { calm } from '../ui/hall';
import { arrive } from '../ui/motion';
import { fold } from '../ui/fold';
import type { View } from '../ui/view';

const FLAT = 'kampus-nabzi-harita', prefersFlat = (): boolean => { try { return localStorage.getItem(FLAT) === '1'; } catch { return false; } };
const has3d = (): boolean => { try { const c = document.createElement('canvas').getContext('webgl2'); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !!c; } catch { return false; } };
const BIG = ['muh', 'edb', 'tip', 'huk', 'spr', 'yemek', 'kutup', 'kiz', 'bati'], VAR: Record<Goal, string> = { ders: 'gain', ara: 'food', ev: 'home', etkinlik: 'event' };
const PLACES: [id: string, name: string][] = [...M.homes.filter((o: Any) => o.lat).map((o: Any) => [o.id, o.ad.replace(/ \(.*/, '')]), ...M.faculties.map((f: Any) => [f.id, f.ad]), ...E.HALLS.map((k: string): [string, string] => [k, M.hubs[k].ad]), ['kutup', 'Kütüphane']];
const STOPS: [id: string, name: string][] = M.stops.map((s: Any) => [s.id, s.ad]);

let root: HTMLElement, box: HTMLElement, stage: Stage | null = null, day: Day | null = null, intro = false, open = 0;
let playing = false, frame = 0, last = 0, said = 0, spot: string | null = null, who: Any = null, loose = false, band = '', labels = new Map<string, HTMLElement>(), placed = 0, night: boolean | null = null, sky = '', size: ResizeObserver;
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => box.querySelector<T>('#' + id)!;
const shown = new WeakMap<Element, string>(), put = (id: string, html: string): void => { const e = $(id); if (shown.get(e) !== html) { e.innerHTML = html; shown.set(e, html); } };       // touch the page only when something changed

const page = (): string => `<main class="live">
  <section class="scene" id="lScene" aria-label="Kampüs">
    <div class="campus" id="lStage"></div>
    <div class="names" id="lNames"></div><div class="names over"><i id="lRing" hidden></i></div>
    <div class="head"><div class="say"><h1 id="lTitle" tabindex="-1">Hesaplanıyor</h1><p id="lSub"></p></div>
      <div class="intro" id="lIntro"><h1>Kampüste bir gün</h1><p>${num(Math.round(M.faculties.reduce((a: number, f: Any) => a + f.n, 0) / 1000) * 1000)} öğrencinin dersi, yolu ve akşamı. Etkinliğinizi koymadan önce kimin nerede olduğuna bakın.</p><p class="acts"><a class="btn go" href="#tarih">Tarihimi kontrol et</a><a class="btn" href="#canli">Kampüsü izle</a></p></div></div>
    <aside id="lCard" hidden><button class="btn" id="lShut">Kapat</button><h2 id="lName"></h2><div id="lBody"></div></aside>
    <div class="tools"><button class="btn quiet" id="lFlat" hidden></button><button class="btn quiet" id="lWhole">Bütün kampüs</button><button class="knob text" id="turnL" aria-label="Sola döndür">↺</button><button class="knob text" id="turnR" aria-label="Sağa döndür">↻</button><button class="knob text" data-glyph="minus" id="zoomOut" aria-label="Uzaklaş"></button><button class="knob text" data-glyph="plus" id="zoomIn" aria-label="Yakınlaş"></button></div>
    <p class="osm">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları</p>
    <div class="pulse">
      <button class="btn go" id="lPlay">Oynat</button>
      <div class="line" id="lBox"><canvas id="lBand" aria-hidden="true"></canvas><i id="lCur"><output id="lOut"></output><span class="bead"></span></i><input type="range" id="lTime" min="${T0 * 60}" max="${T1 * 60 - 1}" step="1" aria-label="Saat"></div>
      <label class="speed"><span class="unseen">Hız</span><select id="lSpeed" data-as="list"><option value="2">Yavaş</option><option value="5">Normal</option><option value="15">Hızlı</option></select></label>
      <div class="keys" id="lKeys">${KINDS.map(k => `<span><i style="background:var(--mark-${VAR[k]})"></i>${GOALS[k]} <b id="n-${k}"></b></span>`).join('')}</div>
    </div>
  </section>
  <div class="page under">
    <p id="lNote"></p>
    <div class="examples" id="lDays" role="group" aria-label="Örnek günler">${SCENES.map(([t], i) => `<button class="btn" data-i="${i}">${t}</button>`).join('')}</div>
    <div class="two"><section><h2>Günün önemli anları</h2><ol id="lMoments"></ol><p><button class="btn" id="lAny">Rastgele bir öğrenciyi izle</button></p></section>
    <section><h2>Günü değiştirin</h2><div class="form">
      <label>Gün<input type="date" id="ldate" min="2026-12-28" max="2027-06-20"></label>
      <label>Öne çıkar<select id="lwho"><option value="">Herkes</option><optgroup label="Öğrenci tipi">${options(E.TYPES.map((t: string) => ['t:' + t, M.types[t].ad]))}</optgroup><optgroup label="Fakülte">${options(M.faculties.map((f: Any) => ['f:' + f.id, f.ad]))}</optgroup></select></label>
      <label class="wide">Etkinlik<select id="lcat">${options(catOptions, 'Etkinlik yok')}</select></label>
      <label>Saat<select id="lh">${options([...Array(27).keys()].map(i => [9 + i / 2, clock(9 + i / 2)]))}</select></label>
      <label>Salon<select id="lv"></select></label></div>
      <label class="check"><input type="checkbox" id="lkar">Kar fırtınası olursa</label>
      ${fold('lHelp', 'Harita nasıl okunur?', `<p class="soft">Birlikte yürüyen her beş kişi simülasyondaki bir grup, rengi nereye gittiğini gösteriyor. Binanın rengi güçlendikçe içi doluyor. Bir binaya ya da öğrenciye dokunun. Sürükleyerek gezin, Shift ile sürükleyerek döndürün, Ctrl ile kaydırarak yakınlaşın.</p>`, 'Sürükleyin, yakınlaşın, birine dokunun')}</section></div>
  </div></main>`;

/* ---------- the chosen day ---------- */
const FIELDS = ['ldate', 'lwho', 'lcat', 'lh', 'lv', 'lkar'];
const fill = (): void => {
  const l = M.venues.filter((v: Any) => !S.lcat || v.fit[S.lcat]); if (!l.some((v: Any) => v.id === S.lv)) S.lv = l[0].id; $('lv').innerHTML = options(l.map((v: Any) => [v.id, v.ad]));
  for (const k of FIELDS) { const e = $<HTMLInputElement>(k); if (e.type === 'checkbox') e.checked = S[k]; else e.value = S[k]; } $<HTMLSelectElement>('lv').disabled = $<HTMLSelectElement>('lh').disabled = !S.lcat;
};
const run = async (): Promise<void> => {
  const me = newJob(), mineOpen = open, first = !day, ok = () => isCurrent(me) && open === mineOpen; save(); fill();
  if (day?.key !== dayKey()) { box.querySelector('.live')!.setAttribute('aria-busy', 'true'); const d = await Day.of(ok); if (!d) return; day = d; who = null; if (spot?.startsWith('v:')) spot = null; }
  box.querySelector('.live')!.removeAttribute('aria-busy');
  if (watch.aim) { spot = day!.ev ? watch.aim : null; watch.aim = null; const at = spot && spotOf(spot); if (at && stage) { stage.look({ x: at[0], y: at[1], wide: 1500 }); loose = true; } }
  day!.filter(); band = ''; put('lNote', day!.note()); put('lMoments', day!.momentsHtml());
  $('lDays').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String((SCENES[i][1] || !S.lcat && busyDay()) === S.ldate && SCENES[i][2] === S.lkar)));
  $<HTMLSelectElement>('lSpeed').value = S.lspeed; drawNames(); say(); if (first && !calm()) play(); wake();
};

/* ---------- names on the picture ---------- */
const drawNames = (): void => {
  labels = new Map(); const events = day!.eventPlaces, html = [...events.map(p => `<button data-place="${p}" class="event"><span></span><i></i></button>`), ...PLACES.map(([id, t]) => `<button data-place="${id}"><span>${esc(t)}</span><b></b></button>`), ...STOPS.map(([id, t]) => `<span data-place="${id}" class="stop" title="${esc(t)}"></span>`)].join('');
  put('lNames', html); for (const e of $('lNames').children) labels.set((e as HTMLElement).dataset.place!, e as HTMLElement);
};
/** Names stand above their buildings and make way for each other: the chosen place first, then events, then the large places. */
const placeNames = (now: number): boolean => {
  if (!stage || !day) return true; const W = box.querySelector<HTMLElement>('#lStage')!.clientWidth, H = $('lStage').clientHeight, sort = now - placed > 140; if (sort) placed = now;
  const all = [...labels].map(([id, e]) => ({ id, e, at: spotOf(id)! })), few = stage.project(stage.at.x, stage.at.y)[2] <= (W < 700 ? .3 : .32);
  if (sort) for (const { id, e } of all) { const n = day.inside(id, watch.t); if (e.classList.contains('event')) { const ev = day.eventAt(id, watch.t), text = e.firstElementChild!, t = `${eventName(ev)} ${clock(ev.r.h)}${n >= 1 ? ': ' + num(n) : ''}`; if (text.textContent !== t) text.textContent = t; e.style.setProperty('--r', (ev.r.v.open && !stage.flat ? 10 : 14 + Math.sqrt(n) * 1.1).toFixed(0) + 'px'); } else if (!e.classList.contains('stop')) { const t = n ? num(n) : ''; if (e.lastElementChild!.textContent !== t) { e.lastElementChild!.textContent = t; e.setAttribute('aria-label', `${placeName(id)}: ${num(n)} kişi içeride`); } } }
  const taken: number[][] = sort ? avoid() : [], rank = (id: string) => id === spot ? 0 : id.startsWith('v:') ? 1 : BIG.includes(id) ? 2 : /^d\d/.test(id) ? 4 : 3;
  for (const { id, e, at } of sort ? all.sort((a, b) => rank(a.id) - rank(b.id)) : all) {
    const stop = e.classList.contains('stop'), event = e.classList.contains('event'); let [x, y, m] = stage.project(at[0], at[1], stop ? 3 : 24); if (event && m && x > 0 && x < W) x = Math.max(e.offsetWidth / 2 + 8, Math.min(W - e.offsetWidth / 2 - 8, x));
    if (sort) {
      const w = stop ? 12 : e.offsetWidth, h = stop ? 12 : e.offsetHeight, b = [x - w / 2 - 3, y - h, x + w / 2 + 3, y + 2]; let on = m > 0 && x - w / 2 > 0 && x + w / 2 < W && y - h > 0 && y < H && !(few && rank(id) === 3) && !(stop && m < .22);
      if (on && taken.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) on = false; if (on) taken.push(b); if (e.classList.contains('on') !== on) { e.classList.toggle('on', on); if (!stop) (e as HTMLButtonElement).tabIndex = on ? 0 : -1; } e.classList.toggle('me', id === spot);
    }
    e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${stop ? '' : ' translate(-50%, -100%)'}`;
  }
  const ring = $('lRing'), p = who && day.whereIs(who, watch.t), [x, y] = p ? stage.project(p[0], p[1], 3) : [0, 0]; ring.hidden = !p; if (p) ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  return sort;
};
/** The words and buttons that lie on the picture. */
const avoid = (): number[][] => { const at = $('lScene').getBoundingClientRect(); return [...box.querySelectorAll<HTMLElement>('.say > *, .intro > *, #lCard, .tools, .osm')].filter(e => e.offsetWidth && !e.closest('[hidden]')).map(e => { const b = e.getBoundingClientRect(); return [b.left - at.left - 8, b.top - at.top - 4, b.right - at.left + 8, b.bottom - at.top + 4]; }); };

/** The name under the pointer. Names let drags through, so the picture asks for them itself. */
const nameAt = (x: number, y: number): string | null => { const s = $('lStage').getBoundingClientRect(); for (const [id, e] of labels) if (e.classList.contains('on') && e.tagName === 'BUTTON') { const b = e.getBoundingClientRect(); if (x > b.left - s.left - 4 && x < b.right - s.left + 4 && y > b.top - s.top - 3 && y < b.bottom - s.top + 3) return id; } return null; };

/* ---------- one picture ---------- */
const sceneNow = (): Scene => {
  const d = day!, t = watch.t, walkers: Walker[] = [], full = new Map<string, number>(), top = S.lwho ? Math.max(200, ...Object.values<number>(d.see.top)) : 4000, events = d.eventPlaces;
  for (const l of d.crowd.active(t)) { const [x, y] = Q.spot(l, t); walkers.push({ x: x + l.g.dx, y: y + l.g.dy, why: l.why, g: l.g, on: mine(l.g) }); }
  for (const p of [...Object.keys(shapes()), ...events]) { const n = d.inside(p, t); if (n >= 1) full.set(p, Math.sqrt(Math.min(1, n / (p[1] === ':' ? M.venues.find((v: Any) => 'v:' + v.id === p).cap : top)))); }
  const leg = who && d.crowd.active(t).find((q: Any) => q.g === who), at = who && d.whereIs(who, t);
  return { t, dark: darkAt(t, d.c.sunset), sunset: d.c.sunset, cold: !!d.c.cold, storm: !!S.lkar || !!d.c.snow, walkers, full, picked: spot, student: at ? { x: at[0], y: at[1], way: leg ? [leg.w.x, leg.w.y] : null } : null,
    crowds: events.filter(p => M.venues.find((v: Any) => 'v:' + v.id === p).open).map(p => { const [x, y] = spotOf(p)!; return { x, y, n: d.inside(p, t) }; }) };
};
const wake = (): void => { if (!frame && stage && day) frame = requestAnimationFrame(loop); };
const loop = (now: number): void => {
  frame = 0; if (!stage || !day) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (playing) { const i = Q.shown(watch.t), few = Object.values(day.see.all).length && day.see.all[i] < 100; watch.t += dt * S.lspeed / 60 * (few ? 5 : 1); if (watch.t >= T1 - .02) { watch.t = T1 - .02; pause(); } }      // quiet hours pass faster
  const s = sceneNow(); if (s.student && !loose) stage.look({ ...stage.at, x: s.student.x, y: s.student.y });
  paint(s.dark, s.storm);
  const more = stage.draw(s, now); const fresh = placeNames(now); if (now - said > 200 || !playing) { said = now; say(); } if (playing || more || !fresh) wake();          // the numbers on the picture must have caught up before it rests
};

/** The scene and the header stand under the sky of that hour, and their words change with it. */
const paint = (dark: number, storm: boolean): void => {
  const k = Math.round(dark * 100) / 100, c = skyAt(k, storm).map(v => Math.round(v * 255)).join(); if (c === sky) return; sky = c; const top = document.getElementById('top')!;
  for (const e of [$('lScene'), top]) e.style.setProperty('--sky', `rgb(${c})`); if (night !== k > .56) { night = k > .56; for (const e of [$('lScene'), top]) { e.style.colorScheme = night ? 'dark' : 'light'; relight(e); } band = ''; }
};

const say = (): void => {
  if (!day) return; const t = watch.t, name = S.lwho ? $<HTMLSelectElement>('lwho').selectedOptions[0].text + ': ' : '';
  put('lTitle', `${clock(t)}, ${esc(name)}${num(round(day.walkers(t)))} öğrenci yolda`); put('lSub', day.now(t)); for (const k of KINDS) put('n-' + k, num(round(day.walking(k, t))));
  const r = $<HTMLInputElement>('lTime'); r.value = String(Math.round(t * 60)); r.setAttribute('aria-valuetext', clock(t)); $('lOut').textContent = clock(t); card(); pulse();
};
const card = (): void => { const on = !!spot || !!who, e = $('lCard'); if (e.hidden === on) { e.hidden = !on; placed = 0; } if (!on) return; const [t, b] = who ? day!.studentCard(who, watch.t) : day!.placeCard(spot!, watch.t); put('lName', t); put('lBody', b); };

/** The pulse of the day: everybody who is walking, in the colours of the figures, under one ink line. */
const pulse = (): void => {
  const c = $<HTMLCanvasElement>('lBand'), w = c.clientWidth, h = c.clientHeight, d = day!; if (!w) return; const X = (t: number) => (t - T0) / (T1 - T0) * w, key = [d.key, S.lwho, w, h, night].join(); $('lCur').style.transform = `translateX(${X(watch.t).toFixed(1)}px)`; $('lCur').classList.toggle('end', X(watch.t) > w - 60); if (key === band) return; band = key;
  const r = Math.min(2, devicePixelRatio || 1); c.width = w * r; c.height = h * r; c.style.setProperty('transition', 'none', 'important'); const g = c.getContext('2d')!, css = getComputedStyle(c), col = (n: string) => { c.style.color = `var(--${n})`; return css.color; }; g.scale(r, r); const n: number = Q.STEPS, tot = (i: number) => KINDS.reduce((a, k) => a + (d.see.W[k]?.[i] || 0), 0), mx = Math.max(200, ...Array.from({ length: n }, (_, i) => tot(i))), H = h - 22, low = new Float64Array(n), at = (i: number) => X(T0 + i * Q.STEP), y = (v: number) => H - v / mx * (H - 6);
  for (const k of KINDS) { const a = d.see.W[k]; if (!a) continue; g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(at(i), y(low[i] + a[i])); for (let i = n - 1; i >= 0; i--) g.lineTo(at(i), y(low[i])); g.fillStyle = col('mark-' + VAR[k]); g.globalAlpha = .82; g.fill(); for (let i = 0; i < n; i++) low[i] += a[i]; } g.globalAlpha = 1;
  g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(at(i), y(low[i]) - 1); g.strokeStyle = col('ink'); g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(); g.fillStyle = col('soft'); g.font = `13px ${css.fontFamily}`; g.textAlign = 'center'; for (let t = 8; t < T1; t += w > 460 ? 2 : 4) g.fillText(clock(t), X(t), h - 4); c.style.color = '';
};

/* ---------- clock, picking and the camera ---------- */
const play = (): void => { if (playing || !day) return; if (watch.t >= T1 - .05) watch.t = T0; playing = true; last = performance.now(); $('lPlay').textContent = 'Durdur'; wake(); };
const pause = (): void => { playing = false; $('lPlay').textContent = 'Oynat'; };
const jump = (t: number): void => { watch.t = Math.max(T0, Math.min(T1 - .02, t)); say(); wake(); };
const whole = (): Look => stage!.flat ? { x: innerWidth < 700 ? 1950 : 1580, y: innerWidth < 700 ? 1800 : 1800, wide: innerWidth < 700 ? 2500 : 3300 } : innerWidth < 700 ? { x: 2030, y: 1560, wide: 1950, turn: .5 } : { x: 1900, y: 1480, wide: 2750, turn: .5 };
const follow = (g: Any): void => { who = g; spot = null; loose = false; const p = day!.whereIs(g, watch.t), a = stage!.at; stage!.look({ x: p?.[0] ?? a.x, y: p?.[1] ?? a.y, wide: Math.min(a.wide, 620) }); say(); wake(); };
const pickPlace = (p: string): void => {
  spot = p; who = null; placed = 0; say(); const at = spotOf(p), c = $('lCard').getBoundingClientRect(), b = $('lStage').getBoundingClientRect();
  if (at && stage && c.top < b.bottom) { const over = stage.project(at[0], at[1])[0] - (c.left - b.left - 130); if (over > 0) { loose = true; stage.pan(-over, 0, true); } }          // the card must not cover the place
  wake();
};
const toPicture = (): void => { if ($('lScene').getBoundingClientRect().top < -80) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); };

const hands = (): void => {
  const e = $('lStage'), at = new Map<number, [number, number]>(); let moved = 0, apart = 0, angle = 0;
  const here = (v: { clientX: number; clientY: number }): [number, number] => { const b = e.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  e.addEventListener('pointerdown', v => { e.setPointerCapture(v.pointerId); if (!at.size) moved = 0; at.set(v.pointerId, here(v)); apart = 0; });
  e.addEventListener('pointermove', v => {
    const p = at.get(v.pointerId), q = here(v); if (!stage || !day) return; if (!p) { e.style.cursor = v.pointerType === 'mouse' && (nameAt(...q) || stage.pick(...q)) ? 'pointer' : ''; return; } const dx = q[0] - p[0], dy = q[1] - p[1]; at.set(v.pointerId, q); moved += Math.abs(dx) + Math.abs(dy); if (moved < 7) return; loose = true;
    if (at.size === 2) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.atan2(b[1] - a[1], b[0] - a[0]); if (apart) { stage.zoom(d / apart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); let z = n - angle; if (z > Math.PI) z -= 2 * Math.PI; if (z < -Math.PI) z += 2 * Math.PI; stage.turn(z); stage.pan(dx / 2, dy / 2); } apart = d; angle = n; }
    else if (v.shiftKey || v.buttons & 2) stage.turn(-dx * .006); else stage.pan(dx, dy); wake();
  });
  const up = (v: PointerEvent) => { const had = at.delete(v.pointerId); apart = 0; if (!had || v.type !== 'pointerup' || moved > 6 || !stage || !day) return; const name = nameAt(...here(v)); if (name) { pickPlace(name); return; } const hit = stage.pick(...here(v)); if (hit) 'g' in hit ? follow(hit.g) : pickPlace(hit.place); };
  e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('contextmenu', v => v.preventDefault());
  $('lScene').addEventListener('wheel', v => { if (!v.ctrlKey && !v.metaKey || !stage) return; v.preventDefault(); loose = true; stage.zoom(Math.exp(-v.deltaY * (Math.abs(v.deltaY) < 40 ? .01 : .0016)), ...here(v)); wake(); }, { passive: false });          // a plain wheel scrolls the page
  const press = (id: string, f: () => void) => { $(id).onclick = () => { if (!stage) return; f(); wake(); }; };
  press('zoomIn', () => { loose = !who; stage!.zoom(1.5); }); press('zoomOut', () => { loose = !who; stage!.zoom(1 / 1.5); }); press('turnL', () => stage!.turn(-Math.PI / 6)); press('turnR', () => stage!.turn(Math.PI / 6)); press('lWhole', () => { loose = true; stage!.look(whole()); });
  $('lPlay').onclick = () => playing ? pause() : play(); $('lTime').oninput = v => { pause(); jump(+(v.target as HTMLInputElement).value / 60); }; $('lSpeed').onchange = v => { S.lspeed = +(v.target as HTMLSelectElement).value; save(); };
  $('lShut').onclick = () => { spot = who = null; placed = 0; say(); wake(); $('lTitle').focus({ preventScroll: true }); };
  $('lNames').onclick = v => { const b = (v.target as HTMLElement).closest<HTMLElement>('button'); if (b) pickPlace(b.dataset.place!); };
  $('lMoments').onclick = v => { const b = (v.target as HTMLElement).closest('button'); if (!b || !day) return; jump(+b.dataset.t! - .12); if (!calm()) play(); toPicture(); };
  $('lDays').onclick = async v => { const b = (v.target as HTMLElement).closest('button'), mineOpen = open; if (!b) return; const s = SCENES[+b.dataset.i!]; if (!s[1]) await theWeek(); if (open !== mineOpen) return; S.ldate = s[1] || busyDay() || S.wfrom; S.lkar = s[2]; if (!s[1]) S.lcat = ''; run(); };
  // a random student with a full day; every other time somebody who goes to the event
  $('lAny').onclick = () => { if (!day || !stage) return; const l = day.crowd.agents.filter((g: Any) => mine(g) && g.stays.length > 2), long = l.filter((g: Any) => g.stays.length > 4), from = long.length ? long : l; if (!from.length) return; const ev = from.filter((g: Any) => g.ev), pick = ev.length && Math.random() < .5 ? ev : from, g = pick[Math.random() * pick.length | 0]; watch.t = Math.max(T0, g.stays[0].out - .03); follow(g); if (!calm()) play(); toPicture(); };
  for (const k of FIELDS) $(k).addEventListener('change', v => { const f = v.target as HTMLInputElement, x = f.type === 'checkbox' ? f.checked : f.value; if (x === '' && f.type === 'date') return; S[k] = typeof S[k] === 'number' ? +x : x; if (k === 'lcat') S.lopt = {}; run(); });
};

/* ---------- the picture itself: 3D where it can be drawn, a map everywhere else ---------- */
const mount = async (first: boolean): Promise<void> => {
  const mineOpen = open, can = has3d(), flat = !can || prefersFlat(), old = stage; let next: Stage | null = null;
  if (!flat) try { const { Campus } = await import('../live/campus'); if (open !== mineOpen) return; next = new Campus(); } catch (e) { console.warn('3D could not start, the map is shown instead', e); }
  next ||= new Flat(); if (open !== mineOpen) { next.close(); return; } old?.close(); stage = next; $('lStage').append(stage.el); box.querySelector('.live')!.classList.toggle('map', stage.flat); (globalThis as Any).__stage = stage;
  const b = $('lFlat'); b.hidden = !can; b.textContent = stage.flat ? '3B göster' : 'Harita göster'; $('turnL').hidden = $('turnR').hidden = stage.flat;
  stage.look(whole(), true); const aim = spot?.startsWith('v:') && spotOf(spot); if (aim) stage.look({ x: aim[0], y: aim[1], wide: 1500 }, true); if (first && !calm() && !aim) stage.assemble?.(); stage.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' }); placed = 0; wake();
};
const mode = (on: boolean): void => { const was = intro; intro = on; const m = box.querySelector('.live')!; m.classList.toggle('opening', on); $('lIntro').inert = !on; placed = 0; if (was && !on) arrive($('lTitle'), false); };

export const liveView: View = {
  open(r) {
    root = r; box = root; open++; day = null; who = spot = null; loose = false; night = null; sky = ''; document.body.dataset.hour = ''; placed = said = 0; band = ''; root.innerHTML = page(); mode(document.documentElement.dataset.opening === '1'); hands(); run(); mount(true);
    $('lFlat').onclick = () => { try { localStorage.setItem(FLAT, stage?.flat ? '0' : '1'); } catch { /* only for this visit */ } mount(false); };
    size = new ResizeObserver(() => { band = ''; placed = 0; if (day) pulse(); wake(); }); size.observe($('lStage')); if (intro) arrive($('lIntro'), true);
  },
  close() { open++; pause(); cancelAnimationFrame(frame); frame = 0; size.disconnect(); stage?.close(); stage = null; day = null; delete document.body.dataset.hour; document.getElementById('top')!.removeAttribute('style'); },
  recolor() { band = ''; if (day) pulse(); wake(); },
  /** From the opening to the live page: the same picture, other words. */
  turn(opening) { mode(opening); wake(); },
};
