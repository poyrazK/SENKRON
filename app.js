{
const M = globalThis.MODEL, MAP = globalThis.CAMPUS_MAP, E = createEngine(M, MAP);
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = n => Math.round(n).toLocaleString('tr-TR'), DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'], MON = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const round = n => n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10;
const clock = h => `${String(h | 0).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
const dayName = d => { const x = E.parse(d); return `${DAYS[x.getUTCDay()]} ${x.getUTCDate()} ${MON[x.getUTCMonth()]}`; };
const css = v => getComputedStyle(probe).getPropertyValue('color', probe.style.color = `var(${v})`);
const probe = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }));

/* ---------- state ---------- */
const S = { tab: 'tarih', qcat: 'tiyatro', qtarget: 'all', qdur: 2, qdate: '2027-03-19', qh: 19, qv: 'nene', qself: '', cat: 'tiyatro', cat2: '', target: 'all', from: '2027-03-15', days: 14, dur: 2, env: 'any', promo: 'normal', credit: '', paid: false, kar: false,
  sdate: '2027-03-17', scat: 'sosyal', starget: 'all', staff: 3, skar: false, dtarget: 'muh', dterm: 'bahar', hour: 17, ilgi: {}, stops: {}, off: [], added: [], projects: [], gunler: [], vize: {}, odev: {}, tarih: {}, bos: [], wfrom: '2027-05-03', wver: 2, wview: 'joint', wstaff: 2, clubs: M.clubs.map(c => ({ ...c })), slots: {}, duyuru: '', sheet: {}, pname: '', porg: '',
  ldate: '2027-03-24', lcat: 'muzik', lh: 19, lv: 'nene', lkar: false, lwho: '', lspeed: 5, lopt: {} };
const KEY = 'kampus-nabzi-1';
const load = d => { for (const k in S) if (d && d[k] !== undefined && typeof d[k] === typeof S[k] && Array.isArray(d[k]) === Array.isArray(S[k])) S[k] = d[k]; if (S.lcat && !M.cats[S.lcat]) S.lcat = ''; S.clubs = S.clubs.filter(c => c && M.cats[c.cat] && targets.some(([t]) => t === c.target) && c.dur > 0 && c.dur <= 4 && M.promo[c.promo]).slice(0, 12); S.gunler = S.gunler.filter(e => e && M.cats[e.tema?.[0]] && (!e.gel || M.cats[e.cat] && M.venues.some(v => v.id === e.yer))); for (const k in WEEKS) S[k] = Object.fromEntries(Object.entries(S[k]).filter(([f, l]) => WEEKS[k].base[f]?.length === l?.length && Array.isArray(l) && l.some(d => d !== null) && l.every(d => d === null || VWEEKS.includes(d) || d === '' && WEEKS[k].none))); S.tarih = Object.fromEntries(Object.entries(S.tarih).filter(([id, d]) => [...baseExt, ...baseIyi].some(e => e.id === id) && /^\d{4}-\d\d-\d\d$/.test(d))); { const at = q => Array.isArray(q) && q[0] >= 1 && q[0] <= 5 && q[1] >= 8 && q[1] < 23; S.bos = S.bos.filter(b => b && M.faculties.some(f => f.id === b.fac && !f.depts) && b.dur > 0 && b.dur <= 4 && at(b.now) && Array.isArray(b.than) && b.than.length && b.than.every(at)); } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const baseExt = [...M.external], baseProj = [...M.projects], baseIyi = [...M.iyi], VWEEKS = Array.from({ length: 15 }, (_, i) => E.addDays('2027-02-15', 7 * i));
// The weeks of every faculty that the organiser can set and confirm: midterms and project deadlines. none = a week may be left out.
// S.bos = what faculties said about their freest hours, as M.bos in the engine. S.vize and S.odev keep a list per faculty, null = nobody has confirmed that week. S.tarih = confirmed days of calendar entries with a made-up date
const WEEKS = { vize: { box: 'vizeler', base: { ...M.vize.hafta }, ad: 'vize haftası' }, odev: { box: 'odevler', base: { ...M.odev.hafta }, ad: 'teslim haftası', none: 'Teslim yok' } };
const applyState = () => {
  for (const [k, v] of Object.entries(S.ilgi)) { const [t, c] = k.split('.'); if (M.types[t]?.ilgi[c] !== undefined) M.types[t].ilgi[c] = v; }
  for (const s of M.stops) if (S.stops[s.id]) { [s.lat, s.lon] = S.stops[s.id]; E.setPlace(s.id, s); }
  const known = e => S.tarih[e.id] ? { ...e, date: S.tarih[e.id], kesin: 1 } : e;
  M.external = [...baseExt.map(known), ...S.added].map(e => ({ ...e, on: !S.off.includes(e.id) }));
  M.projects = [...baseProj, ...S.projects].map(e => ({ ...e, on: !S.off.includes(e.id) }));
  M.iyi = [...baseIyi.map(known), ...S.gunler].map(e => ({ ...e, on: !S.off.includes(e.id) }));
  for (const k in WEEKS) { M[k].hafta = Object.fromEntries(Object.entries(WEEKS[k].base).map(([f, l]) => [f, l.map((d, i) => S[k][f]?.[i] ?? d)])); M[k].kesin = Object.fromEntries(Object.entries(S[k]).map(([f, l]) => [f, l.map(d => d !== null)])); }
  E.tellHours(S.bos); E.resetFlow();
};

/* ---------- select boxes ---------- */
const opts = (list, first) => (first ? `<option value="">${first}</option>` : '') + list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
const catOpts = E.CATS.map(c => [c, M.cats[c].ad]), depts = M.faculties[0].depts;
const targets = [['all', 'Bütün kampüs'], ...M.faculties.map(f => [f.id, f.ad + (f.depts ? ' (bütün bölümler)' : '')])], deptT = depts.map(d => ['muh:' + d, d + ' Mühendisliği']);
$('cat').innerHTML = $('scat').innerHTML = opts(catOpts); $('cat2').innerHTML = opts(catOpts, 'Yok');
$('target').innerHTML = $('starget').innerHTML = opts([targets[0], targets[1], ...deptT, ...targets.slice(2)]);
$('dtarget').innerHTML = opts([targets[0], targets[1], ...deptT, ...targets.slice(2)]); $('credit').innerHTML = opts([targets[1], ...deptT, ...targets.slice(2)], 'Yok'); $('aDept').innerHTML = opts(depts.map(d => [d, d]));

$('qcat').innerHTML = opts(catOpts); $('qtarget').innerHTML = $('target').innerHTML; $('qh').innerHTML = opts([...Array(26).keys()].map(i => [9 + i / 2, clock(9 + i / 2)]));
$('wCat').innerHTML = opts(catOpts); $('wTarget').innerHTML = opts([targets[0], targets[1], ...deptT, ...targets.slice(2)]);

/* ---------- map ---------- */
const cv = $('map'), view = { x: 1660, y: 1540, k: .5, set: 0 };
let g = cv.getContext('2d'), fix = false, picked = null, stand = null, hot = null;
const sx = x => (x - view.x) * view.k + cv.clientWidth / 2, sy = y => (y - view.y) * view.k + cv.clientHeight / 2;
const poly = (p, close) => { g.moveTo(sx(p[0]), sy(p[1])); for (let i = 2; i < p.length; i += 2) g.lineTo(sx(p[i]), sy(p[i + 1])); if (close) g.closePath(); };
const layer = (list, fill, stroke, w) => { g.beginPath(); for (const p of list) poly(p, fill); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
const label = (t, x, y, color, size = 13, weight = 500) => { g.font = `${weight} ${size}px Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = C.campus; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
let C = {}; const colors = () => { for (const k of ['bg', 'ink', 'soft', 'teal', 'brick', 'ground', 'campus', 'build', 'road', 'green', 'tile', 'g-ders', 'g-ara', 'g-ev', 'g-etkinlik']) C[k] = css('--' + k); };
const dot = (x, y, r, fill, ring = C.campus) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = ring; g.stroke(); };
const boxes = []; const free = (x, y, w, h) => { const b = [x - w / 2, y - h, x + w / 2, y + 4]; if (boxes.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) return false; boxes.push(b); return true; };
const tag = (t, x, y, color, size, weight) => { g.font = `${weight || 500} ${size || 13}px Inter, system-ui, sans-serif`; if (free(x, y, g.measureText(t).width + 6, (size || 13) + 3)) return label(t, x, y, color, size, weight), true; };
let marks = [];
const ground = (w, h) => {                         // the map itself, without people or names
  g.fillStyle = C.ground; g.fillRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round'; layer([MAP.campus], C.campus); layer(MAP.greens, C.green); layer(MAP.fields, C.green);
  layer(MAP.minor, null, C.road, Math.max(1, 5 * view.k)); layer(MAP.major, null, C.road, Math.max(2, 14 * view.k)); layer(MAP.foot, null, C.road, Math.max(.8, 3 * view.k));
  layer(MAP.buildings, C.build);
};
const draw = () => {
  const w = cv.clientWidth, h = cv.clientHeight, r = devicePixelRatio || 1; if (!w) return;
  if (cv.width !== (w * r | 0) || cv.height !== (h * r | 0)) { cv.width = w * r; cv.height = h * r; }
  if (!view.set) { view.k = Math.max(w / 2500, Math.min(w / 1900, h / 1500)); view.set = 1; }
  if (S.tab === 'canli') { if (view.set < 2) { const slim = w < 600; view.k = slim ? w / 1800 : Math.min(w / 2620, h / 1560); view.x = slim ? 1950 : 1580; view.y = slim ? 1800 : 1960; } return live && drawLive(w, h, r); }     // the whole campus, or its busy half on a phone, until the user moves the map
  g.setTransform(r, 0, 0, r, 0, 0); boxes.length = 0; marks = []; ground(w, h);
  if (S.tab === 'stant' && stand) drawStand(); else if (picked) drawEvent();
  const names = view.k > .32 ? M.faculties : M.faculties.filter(f => ['muh', 'edb', 'tip', 'huk', 'spr'].includes(f.id));
  for (const s of M.stops) { const [x, y] = E.xy(s); marks.push({ x: sx(x), y: sy(y), t: s.ad + (S.stops[s.id] ? '' : ' (yeri tahmin)'), stop: s }); const a = sx(x), b = sy(y), q = fix ? 11 : 6; g.fillStyle = fix ? C.brick : C.ink; g.strokeStyle = C.campus; g.lineWidth = 2; g.beginPath(); g.roundRect(a - q, b - q, 2 * q, 2 * q, 3); g.fill(); g.stroke(); if (fix) tag(s.ad, a, b - 16, C.ink); }
  for (const o of M.homes) if (o.lat) { const [x, y] = E.xy(o); tag(o.ad, sx(x), sy(y), C.ink); }
  for (const f of names) { const [x, y] = E.xy(f); for (const d of [4, 22, -16]) if (tag(f.ad, sx(x), sy(y) + d, C.ink)) break; }
  if (view.k > .3) for (const [k, t] of [['kutup', 'Kütüphane'], ['yemek', 'Merkezi yemekhane']]) { const [x, y] = E.xy(M.hubs[k]); tag(t, sx(x), sy(y) + 4, C.ink); }
};
const drawEvent = () => {
  const r = picked, vx = E.xy(r.v), max = Math.max(...Object.values(r.byFac));
  for (const f of M.faculties) {                 // lines from each faculty to the venue, as wide as the group it sends
    const n = r.byFac[f.id] || 0; if (n < 1) continue; const p = E.path(f.id, 'v:' + r.v.id);
    g.beginPath(); p.forEach((i, j) => g[j ? 'lineTo' : 'moveTo'](sx(E.X(i)), sy(E.Y(i)))); g.strokeStyle = C.teal; g.globalAlpha = .55; g.lineWidth = 1.5 + 9 * n / max; g.stroke(); g.globalAlpha = 1;
  }
  for (const v of M.venues) { const [x, y] = E.xy(v); if (v === r.v) continue; dot(sx(x), sy(y), 5, C.soft); marks.push({ x: sx(x), y: sy(y), t: `${v.ad}, yaklaşık ${num(v.cap)} kişilik` }); }
  const x = sx(vx[0]), y = sy(vx[1]); dot(x, y, 12, C.brick); boxes.push([x - 13, y - 13, x + 13, y + 13]); marks.push({ x, y, t: `${r.v.ad}: ${num(round(r.people))} kişi` });
  const at = {}; for (const s of promo?.stands || []) (at[s.i] ||= []).push(s);        // stands that promote this event
  const spots = Object.entries(at).map(([i, l]) => [sx(E.X(i)), sy(E.Y(i)), l]);
  for (const [a, b, l] of spots) { dot(a, b, 9, C.campus, C.brick); boxes.push([a - 10, b - 10, a + 10, b + 10]); for (const s of l) marks.push({ x: a, y: b, t: `${dayName(s.date)} ${clock(s.from)}, ${s.ad}: ${crew(s)}` }); }
  const walls = (plan.tell?.[slotKey(r)]?.boards || []).map(b => [sx(E.X(b.i)), sy(E.Y(b.i)), b]);      // where to put posters
  for (const w of walls) { const [a, b, q] = w, by = spots.find(p => Math.hypot(p[0] - a, p[1] - b) < 22); if (by) { by.wall = w.off = true; continue; } g.beginPath(); g.moveTo(a, b - 10); g.lineTo(a + 10, b); g.lineTo(a, b + 10); g.lineTo(a - 10, b); g.closePath(); g.fillStyle = C.campus; g.fill(); g.lineWidth = 3; g.strokeStyle = C.brick; g.stroke(); boxes.push([a - 11, b - 11, a + 11, b + 11]); marks.push({ x: a, y: b, t: `Afiş yeri: ${q.ad}` }); }
  [-20, 32, -44].some(d => tag(r.v.ad, x, y + d, C.ink, 16, 600));                       // names go where no dot is in the way
  for (const p of spots) { const [a, b, l] = p, t = `Stant${p.wall ? ' ve afiş' : ''}: ` + l.map(s => dayName(s.date).slice(0, 3)).join(', '), w = t.length * 4 + 14; [[0, -16], [0, 28], [w, 5], [-w, 5]].some(([p, q]) => tag(t, a + p, b + q, C.ink, 14, 600)); }
  for (const { 0: a, 1: b, off } of walls) if (!off) [[0, -16], [0, 28], [32, 5], [-32, 5]].some(([p, q]) => tag('Afiş', a + p, b + q, C.ink, 14, 600));
};
const drawStand = () => {
  const s = +S.hour, segs = E.segmentsAt(stand.F, s), max = 1500;
  g.strokeStyle = C.teal;
  for (const lv of [0, 1, 2, 3, 4, 5]) { g.beginPath(); let any = 0; for (const [a, b, n] of segs) { const q = Math.min(5, Math.floor(Math.sqrt(n / max) * 6)); if (q !== lv) continue; any = 1; g.moveTo(sx(E.X(a)), sy(E.Y(a))); g.lineTo(sx(E.X(b)), sy(E.Y(b))); } if (any) { g.globalAlpha = .3 + lv * .14; g.lineWidth = 1.2 + lv * 2.2; g.stroke(); } } g.globalAlpha = 1;
  const now = stand.seq[s];
  for (const q of stand.shifts) if (q.i != null && !(now.i === q.i)) { const x = sx(E.X(q.i)), y = sy(E.Y(q.i)); dot(x, y, 7, C.campus, C.brick); marks.push({ x, y, t: `${clock(q.from)} - ${clock(q.to)}: ${q.ad}` }); }
  if (now.i != null) { const x = sx(E.X(now.i)), y = sy(E.Y(now.i)); dot(x, y, 13, C.brick); boxes.push([x - 14, y - 14, x + 14, y + 14]); const t = now.m === 'bos' ? 'Görevlisiz stant' : 'Stant burada'; tag(t, x, y - 20, C.ink, 16, 600); marks.push({ x, y, t: E.markName(now.i) }); }
};
const zoom = (f, cx = cv.clientWidth / 2, cy = cv.clientHeight / 2) => { const k = Math.max(.12, Math.min(3, view.k * f)), wx = (cx - cv.clientWidth / 2) / view.k + view.x, wy = (cy - cv.clientHeight / 2) / view.k + view.y; view.k = k; view.x = wx - (cx - cv.clientWidth / 2) / k; view.y = wy - (cy - cv.clientHeight / 2) / k; view.set = 2; draw(); };
const ptr = new Map(); let grab = null, pinch = 0, moved = 0, loose = false;   // loose = the user moved the map, so it no longer follows a student
const near = (x, y, f = () => 1, r = 20) => marks.filter(f).map(m => [Math.hypot(m.x - x, m.y - y), m]).filter(a => a[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (!ptr.size) moved = 0; ptr.set(e.pointerId, [e.offsetX, e.offsetY]); grab = fix ? near(e.offsetX, e.offsetY, m => m.stop, 26) : null; });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId), t = $('tip');
  if (!p) { const m = near(e.offsetX, e.offsetY); t.style.display = m ? 'block' : 'none'; if (m) { t.textContent = m.t; t.style.left = Math.min(m.x + 14, cv.clientWidth - 210) + 'px'; t.style.top = m.y + 14 + 'px'; } return; }
  const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { loose = true; view.set = 2; }
  if (grab) { const s = grab.stop, x = (e.offsetX - cv.clientWidth / 2) / view.k + view.x, y = (e.offsetY - cv.clientHeight / 2) / view.k + view.y; s.lon = MAP.lon0 + x / MAP.kx; s.lat = MAP.lat1 - y / MAP.ky; draw(); return; }
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
  view.x -= dx / view.k; view.y -= dy / view.k; draw();
});
const up = e => { ptr.delete(e.pointerId); pinch = 0; if (grab) { const s = grab.stop; grab = null; S.stops[s.id] = [s.lat, s.lon]; E.setPlace(s.id, s); E.resetFlow(); run(); } else if (e.type === 'pointerup' && S.tab === 'canli') { $('tip').style.display = 'none'; if (moved < 7 && live) pickLive(e.offsetX, e.offsetY); } else if (e.type === 'pointerup') { const m = near(e.offsetX, e.offsetY); $('tip').style.display = m ? 'block' : 'none'; if (m) { $('tip').textContent = m.t; $('tip').style.left = Math.min(m.x + 14, cv.clientWidth - 210) + 'px'; $('tip').style.top = m.y + 14 + 'px'; } } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => $('tip').style.display = 'none');
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); }, { passive: false });
$('zoomIn').onclick = () => zoom(1.4); $('zoomOut').onclick = () => zoom(1 / 1.4);
$('fixStops').onclick = e => { fix = !fix; e.currentTarget.setAttribute('aria-pressed', fix); e.currentTarget.textContent = fix ? 'Sürükleyin, bitince dokunun' : 'Durakları düzelt'; draw(); };

/* ---------- calculations ---------- */
// They run off the page, in pool.js. Every run() starts a new turn (job), and the answers of older turns are dropped: after an await, compare job
let job = 0;
const J = createJobs(M, E), Pool = createPool(J), waits = (on, ...ids) => { for (const id of ids) $(id).setAttribute('aria-busy', on); };
// Several checks at once. Each one is shown only after those before it, so that nothing moves above the lines you are reading. list = [[name, arguments, show]]
const checks = (list, still) => { let before = Promise.resolve(); for (const [name, args, put] of list) { const z = Pool.run(name, args, 'check'); before = Promise.all([z, before]).then(([z]) => { if (still()) put(z); }); } return before; };

/* ---------- confidence check ---------- */
const PART = { yer: ['Yer', k => M.venues.find(v => v.id === k).ad], saat: ['Saat', k => clock(+k)], gun: ['Gün', k => dayName(k)] };
const people = (r, t) => t ? `${num(round(t.low))} ile ${num(Math.min(r.v.cap, round(t.high)))} kişi arası` : `yaklaşık ${num(round(r.people))} kişi`;
const trustHtml = (r, t) => {
  if (!t) return '<p class="s">Plan farklı tahminlerle yeniden deneniyor.</p>';
  const s = t.ok / t.kez, safe = s < .85 && t.low >= .95 * r.v.cap && same(r, plan.top[0]), word = s >= .85 ? 'Sağlam öneri.' : !same(r, plan.top[0]) && (t.short > .15 || s < .3) ? 'Zayıf seçim.' : t.short > .15 ? 'Belirsiz öneri.' : s >= .7 ? 'Oldukça sağlam.' : 'Yakın seçenekler var.', miss = Math.round(t.short * 100), parts = Object.entries(t.parts);
  const open = parts.filter(([, p]) => p.by && p.ok < .8 * t.kez).map(([k, p]) => `${PART[k][0]} değişebilir: ${p.by[1]} denemede ${esc(PART[k][1](p.by[0]))} daha iyi çıktı.`);
  return `<p>${safe ? `<b>Güvenli seçim.</b> Salon ${t.kez} denemenin en az 90 tanesinde doluyor. İlgi yüksek çıkarsa daha büyük bir yer daha çok kişi getirir, düşük çıkarsa daha az.</p>` : `<b>${word}</b> Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde en iyi seçenek bu ya da ona çok yakın.${miss ? ` Bunu seçmek, her denemenin en iyisine göre ortalama %${miss} kişi kaybettirir.` : ''}</p>`}
  ${parts.length ? `<p class="s" style="margin-bottom:6px">Yalnızca birini değiştirince bu seçim kaç denemede önde kalıyor?</p>${parts.map(([k, p]) => `<div class="bar"><span>${PART[k][0]}</span><span><i style="width:${p.ok / t.kez * 100}%"></i></span><span>${p.ok}</span></div>`).join('')}` : ''}${open.length ? `<p style="margin-top:8px">${open.join(' ')}</p>` : ''}`;
};
const checkEvent = () => {
  Pool.fresh('check'); const p = plan, r = picked, { o, sc } = p, key = r && slotKey(r); if (!r) return; const R = { rivals: p.rivals };
  const part = (at, name, args, put) => { const all = p[at] ||= {}; return key in all ? null : [name, args, z => { all[key] = z; put(z); }]; }, html = (id, t) => { if ($(id)) $(id).innerHTML = t; };
  checks([
    part('sure', 'trustEvent', [o, r, R, sc], t => { html('trust', trustHtml(r, t)); $('range').textContent = people(r, t); }),
    part('ask', 'askFirst', [o, r, R, sc], z => { html('evAsk', askHtml(o, r, z)); answered = ''; }),
    part('len', 'lengths', [o, r, o, sc], z => html('evLen', lengthHtml(o, r, z))),
    mayTwice(o, r) && part('two', 'second', [o, r, o, sc], z => { if (z) html('evTwice', twiceHtml(o, r, z, sc)); }),
    part('spare', 'backup', [o, r, aftermath(sc, r.date)], z => html('evSpare', backupHtml(r, z))),
    !o.credit && part('stands', 'safeStands', [[{ o, r }], { staff: 3, max: 3 }, sc], z => { promo = z; html('evStands', standAdvice()); draw(); }),
    !o.credit && part('tell', 'announce', [o, r, sc], z => { html('evTell', tellHtml(o, r, z, promo?.stands.length)); draw(); })
  ].filter(Boolean), () => plan === p && picked === r && S.tab === 'etkinlik');
};

/* ---------- what to confirm first ---------- */
// z = the last value of E.askFirst: the questions whose answer would change the plan at r, the most useful first. mine = the organiser's own choice, if r is another one
let answered = '';                                   // what the organiser has just answered, shown once above the next questions
const slotOf = r => [E.day(r.date).dow, r.h], freeHour = (o, r) => S.bos.some(b => b.fac === o.target && b.dur === o.dur && String(b.now) === String(slotOf(r))), askList = (o, r, z) => z.filter(q => q.tur !== 'saat' || !freeHour(o, r)).slice(0, 2);
const ASK = {
  vize: q => `<b>${esc(facTo(q.f))} vize haftasını sorun.</b> Tahminimiz ${weekName(q.date)}, kimse doğrulamadı.`,
  odev: q => `<b>${esc(facName(q.f))} hocalarına proje teslim haftasını sorun.</b> Tahminimiz ${weekName(q.date)}, kimse doğrulamadı.`,
  tarih: q => `<b>${esc(q.e.ad)} hangi gün, sorun.</b> Takvimdeki gün (${dayName(q.date)}) yalnızca tahmin.`,
  saat: (q, o) => `<b>${o.target.startsWith('muh:') ? esc(targetName(o.target)) + ' bölümüne' : esc(facTo(o.target))} şu ${q.answers.length} saatten hangisinde en az ders olduğunu sorun.</b> Bu ders programı tahmin.` };
const askHtml = (o, r, z, mine) => {
  const head = '<h3>Önce neyi sormalı?</h3>' + (answered ? `<p class="s">${answered}</p>` : ''); if (!z) return head + '<p class="s">Hangi tahminin önemli olduğu deneniyor.</p>';
  const known = freeHour(o, r) ? ' Söylenen en boş saat zaten bu.' : '', list = askList(o, r, z); if (!list.length) return head + `<p>Soracak bir şey yok. Yakındaki tahminlerden hiçbiri tek başına bu planı değiştirecek kadar önemli değil.${known}</p>`;
  const go = (a, q) => same(a.r, mine) ? `<b>Kendi seçiminizde kalın:</b> ${dayName(a.r.date)} ${clock(a.r.h)}.` : `<b>${q.tur === 'saat' ? 'Bu saate alın' : `Şuna geçin: ${dayName(a.r.date)} ${clock(a.r.h)}`}</b>, ${esc(a.r.v.ad)}.`, when = (q, a, i) => q.tur === 'saat' ? `${dayName(a.r.date)} ${clock(a.r.h)}` : q.tur === 'tarih' ? dayName(a.to) : weekName(a.to), ifs = (q, i) => q.tur === 'saat' ? (i ? 'En boş saat buysa' : 'En boş saat planınızdaysa') : i ? `${E.dayDiff(q.answers[i].to, q.date) % 7 ? 'Bir gün' : 'Bir hafta'} ${i === 1 ? 'erkense' : 'geçse'}` : 'Tahmin doğruysa';
  const moves = mine && !same(mine, r); return head + (moves ? `<p class="s">Yukarıda önerilen değişiklik için: ${dayName(r.date)} ${clock(r.h)}, ${esc(r.v.ad)}.</p>` : '') + list.map((q, n) => `<div class="ask"><p>${ASK[q.tur](q, o)} Cevap yaklaşık %${Math.round(q.answers.reduce((x, a) => x + (a.go ? a.p : 0), 0) * 100)} ihtimalle ${q.answers.some(a => a.stays) ? 'değişikliği gereksiz kılar' : 'planı değiştirir'}.</p>${q.answers.map((a, i) => a.p ? `<div class="shift"><b>${when(q, a, i)}</b><span>${ifs(q, i)}: ${a.stays ? `${go(a, q)}<br><small>Yaklaşık ${num(seats(a.r, a.n))} kişi gelir, değişikliğe gerek kalmaz.</small>` : a.go ? `${go(a, q)}<br><small>Yaklaşık ${num(seats(r, a.stay))} yerine ${num(seats(a.r, a.n))} kişi gelir.</small>` : moves ? 'önerilen değişikliği yapın.' : 'planı değiştirmeyin.'}</span><button class="btn" data-answer="${n}|${i}">Cevap bu</button></div>` : '').join('')}${q.tur === 'tarih' ? '<p class="s">Başka bir günse ya da hiç yapılmıyorsa Takvim sekmesinde düzeltin.</p>' : ''}</div>`).join('');
};
// The organiser has the answer: keep it for every tab. Returns the hour to move to, if the answer is an hour
const answer = (o, r, z, key) => {
  const [n, i] = key.split('|').map(Number), q = askList(o, r, z)[n], a = q.answers[i];
  if (q.tur === 'saat') { const now = slotOf(a.r); S.bos = [...S.bos.filter(b => b.fac !== o.target || b.dur !== o.dur || String(b.now) !== String(now)), { fac: o.target, dur: o.dur, now, than: q.answers.filter(x => x !== a).map(x => slotOf(x.r)) }]; applyState(); save(); answered = `Kaydedildi: ${esc(facName(o.target))} için bu saatlerin en boşu ${dayName(a.r.date).slice(0, 3)} ${clock(a.r.h)}. Bütün sekmeler artık bunu biliyor. Takvim sekmesinden silebilirsiniz.`; return a.r; }
  if (q.tur === 'tarih') setDay(q.e.id, a.to); else setWeek(q.tur, q.f, q.i, a.to);
  answered = `Kaydedildi: ${q.tur === 'tarih' ? `${esc(q.e.ad)}, ${dayName(a.to)}` : `${esc(facName(q.f))}, ${WEEKS[q.tur].ad} ${weekName(a.to)}`}. Bütün sekmeler artık bunu kesin sayıyor. Takvim sekmesinden değiştirebilirsiniz.`; return null;
};
// One line for the printed plan
const askLine = (o, r, z) => { const q = askList(o, r, z)[0]; if (!q) return ''; const l = q.answers.map((a, i) => [a, i]).filter(([a, i]) => a.go && i), to = a => `${dayName(a.r.date)} ${clock(a.r.h)}, ${esc(a.r.v.ad)}`; return `<p><b>Önce sorun:</b> ${ASK[q.tur](q, o).match(/<b>(.*?)<\/b>/)[1]} ${q.tur === 'saat' ? `Planınızdaki saat değilse: ${l.map(([a]) => to(a)).join(' ya da ')}.` : `Tahmin: ${q.tur === 'tarih' ? dayName(q.date) : weekName(q.date)}. ${l.map(([a, i]) => `${E.dayDiff(a.to, q.date) % 7 ? 'Bir gün' : 'Bir hafta'} ${i === 1 ? 'erkense' : 'geçse'} şuna geçin: ${to(a)}`).join('; ')}.`}</p>`; };

/* ---------- how long ---------- */
// z = the last value of E.lengths for the event at r. undefined = still running, null = this kind of event has no fixed length
const hoursText = d => String(d).replace('.', ',') + ' saat';
const lengthHtml = (o, r, z) => {
  if (z === null || o.credit) return ''; const head = '<h3>Ne kadar sürmeli?</h3>'; if (!z) return head + '<p class="s">Başka süreler deneniyor.</p>';
  const b = z.best, n = l => seats(l.r, l.n[0]), now = seats(r, z.now[0]), was = 1 - r.free, will = b && 1 - b.r.free, rows = [...z.list, { dur: o.dur, r, me: 1 }].sort((a, c) => a.dur - c.dur);
  const why = b ? [was - will >= .05 ? `Hedef öğrencilerin ${share(was)} yerine ${share(will)} kadarı derste olur.` : '', b.dur < o.dur && b.r.h >= 12 && b.r.h + b.dur <= 13.5 ? 'Öğle arasına sığar.' : '', b.dur < M.sure.program[o.cat].tam ? 'Kısa program ilgiyi biraz azaltır; sayı bunu da hesaba katar.' : ''].filter(Boolean).join(' ') : '';
  return head + (b ? `<p><b>${hoursText(b.dur)}${b.dur < o.dur ? 'e indirin' : 'e çıkarın'}.</b> ${dayName(b.r.date)} ${clock(b.r.h)}${b.r.v === r.v ? '' : ', ' + esc(b.r.v.ad)} için yaklaşık ${num(now)} yerine ${num(n(b))} kişi gelir. ${z.kez} denemenin ${b.ok} tanesinde daha çok kişi getirdi. ${why}</p>` : `<p><b>${hoursText(o.dur)} uygun.</b> Başka bir süre belirgin biçimde daha çok kişi getirmiyor.${z.more ? ` Program uzarsa ${hoursText(z.more.dur)}e çıkabilirsiniz; neredeyse kimseyi kaybetmezsiniz.` : ''}</p>`)
    + rows.map(l => `<div class="shift len"><b>${hoursText(l.dur)}</b><span>${dayName(l.r.date)} ${clock(l.r.h)}${l.r.v === r.v ? '' : ', ' + esc(l.r.v.ad)}<br><small>Yaklaşık ${num(l.me ? now : n(l))} kişi${l === b ? ', önerimiz' : ''}</small></span>${l.me ? '<span class="tag">şimdiki</span>' : `<button class="btn" data-len="${l.dur}|${l.r.date}|${l.r.h}|${l.r.v.id}">Dene</button>`}</div>`).join('');
};

/* ---------- a second session ---------- */
// Worth a look when the hall is nearly full. z = the last value of E.second. Yes = it pays off in 70% of the trials, as for every other advice
const mayTwice = (o, r) => !o.credit && r.demand >= .8 * r.cap, pays = z => z && z.sure.ok >= .7 * z.sure.kez;
const inOrder = z => { const l = [{ r: z.T.a, n: z.sure.a }, { r: z.T.b, n: z.sure.b }].map(q => ({ ...q, n: Math.min(q.r.v.cap, round(q.n[0])) })); return l[0].r.date + String(l[0].r.h + 10) > l[1].r.date + String(l[1].r.h + 10) ? l.reverse() : l; };
const twiceHtml = (o, r, z, sc) => {
  if (!z) return ''; const t = z.sure, one = Math.min(r.v.cap, round(t.one[0])), l = inOrder(z), all = l[0].n + l[1].n;
  if (t.full < .4 * t.kez) return '';                // the hall is big enough: one session will do
  if (!pays(z)) return `<h3>İki seans yapmalı mı?</h3><p><b>Hayır.</b> Salon çoğu zaman dolsa da ikinci seans yalnızca yaklaşık ${num(Math.max(0, round(t.gain[0])))} kişi ekler; ${t.kez} denemenin ${t.ok} tanesinde emeğe değdi.</p>`;
  const cost = sc.camp?.length ? E.toll(o, z.T.b, sc).reduce((a, q) => a + q.lost, 0) : 0;
  return `<h3>İki seans yapmalı mı?</h3><p><b>Evet, yaklaşık ${num(all - one)} kişi daha gelir.</b> Salon ${t.kez} denemenin ${t.full} tanesinde küçük kalıyor. Tek seansta ${num(one)}, iki seansta toplam ${num(all)} kişi.</p>
  ${l.map((q, i) => `<div class="shift"><b>${i + 1}. seans</b><span><b>${dayName(q.r.date)} ${clock(q.r.h)} - ${clock(q.r.h + o.dur)}</b><br><small>Yaklaşık ${num(q.n)} kişi, salonun %${Math.round(q.n / r.v.cap * 100)} kadarı</small></span></div>`).join('')}
  <p class="s" style="margin-top:8px">Aynı salon: ${esc(r.v.ad)}. İkinci seans ${t.kez} denemenin ${t.ok} tanesinde emeğe değdi.${cost >= 10 ? ` Öteki kulüplerin etkinliklerinden yaklaşık ${num(round(cost))} kişi alır.` : ''}</p><p><button class="btn" data-two="${z.T.b.date}|${z.T.b.h}">İki seanslı planı yazdır</button></p>`;
};

/* ---------- backup plan ---------- */
const RISK = { kar: ['Kar fırtınası', d => `Hava tahminine ${d} günü bakın.`], yagmur: ['Yağmur', d => `Hava tahminine ${d} günü bakın.`], salon: ['Salon iptal', d => `Salonu ${d} günü yeniden teyit edin.`], mac: ['Büyük maç', d => `Maç programına ${d} günü bakın.`] };
// The days around the event, with the events of other clubs that a new date could meet
const aftermath = (sc, date) => ({ ...sc, camp: clubEvents(E.addDays(date, -1), 10) });
// z = the last value of E.backup. For every risk: what to do, how many people then, and what is left if it cannot wait for another day
const wayOut = (r, w) => w.step === 0 ? `Yeri değiştirin: ${esc(w.r.v.ad)}` : w.step === 1 ? `Saati değiştirin: ${clock(w.r.h)}${w.r.v === r.v ? '' : ', ' + esc(w.r.v.ad)}` : `Erteleyin: ${dayName(w.r.date)} ${clock(w.r.h)}`;
const riskRows = (r, z) => z.list.map(q => {
  const go = q.ways.find(w => w.go), day = q.ways.find(w => w.step < 2), n = w => seats(w.r, w.n[0]), stay = q.stay && seats(r, q.stay[0]);
  return { ad: q.tur === 'salon' && r.v.open ? 'Yer iptal' : RISK[q.tur][0], son: q.karar, bak: RISK[q.tur][1](dayName(q.karar)), sans: q.sans && Math.round(q.sans * 100), stay, n: go ? n(go) : stay, yap: go ? wayOut(r, go) : q.stay ? 'Olduğu gibi yapın' : 'Etkinliği iptal edin', go: !!go,
    yoksa: go?.step !== 2 ? null : day?.go ? { yap: wayOut(r, day), n: n(day) } : q.stay ? { yap: 'Olduğu gibi yapın', n: stay } : null };
});
const backupHtml = (r, z) => !z?.list.length ? '' : `<h3>Aksilik olursa ne yapmalı?</h3><p class="s">Normalde yaklaşık ${num(seats(r, z.base[0]))} kişi beklenir. Değişikliği yazılı günde duyurduğunuzu varsaydık.</p>${riskRows(r, z).map(q => `<div class="shift"><b>${q.ad}</b><span><b>${q.yap}</b><br>${q.go ? `Yaklaşık ${num(q.n)} kişi gelir.${q.stay === null ? '' : ` Hiçbir şeyi değiştirmezseniz ${num(q.stay)}.`}` : q.stay === null ? 'O hafta uygun başka yer yok.' : `Yaklaşık ${num(q.n)} kişi gelir. Değiştirmek emeğe değmez.`}<br><small>${q.sans ? `İhtimali yaklaşık %${q.sans}. ` : ''}${q.yoksa ? `Erteleyemezseniz: ${q.yoksa.yap.replace(/^./, c => c.toLocaleLowerCase('tr'))}, yaklaşık ${num(q.yoksa.n)} kişi. ` : ''}${q.go ? q.bak : ''}</small></span></div>`).join('')}`;

/* ---------- time to announce ---------- */
const today = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
// The day the announcement starts: the one the user set, otherwise today. Dates that are already over count as announced in time
const told = date => S.duyuru || (today() <= date ? today() : null);
const noticeText = (o, date) => { const n = E.dayDiff(o.duyuru, date), by = E.announceBy(o, date), f = E.heard(o, date); return f >= .95 ? [1, `Duyuru için yeterli zaman var (${n} gün). En geç ${dayName(by)} başlayın.`] : [0, `Duyuru için ${n ? `yalnızca ${n} gün` : 'hiç gün yok, etkinlik aynı gün'}${n ? ' var' : ''}: ilgilenenlerin %${Math.round(f * 100)} kadarı zamanında duyar.`]; };

/* ---------- events of other clubs ---------- */
// One list for every tab: the events of the shared week, each where the common plan puts it.
let week = null, weekKey = '', weekWait = null;
const clubsNow = () => { const t = today() <= E.addDays(S.wfrom, 6) ? today() : null; return S.clubs.map(c => ({ ...c, duyuru: t })); };       // every club can start announcing today
const weekId = () => JSON.stringify([clubsNow(), S.wfrom, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos]);
const adopt = (W, key) => {                         // W is now the plan every tab uses
  week = W; week.raw ||= { ...W }; week.asked = 0; weekKey = key; S.slots = { from: S.wfrom, at: Object.fromEntries(W.rows.filter(r => r.joint).map(({ o, joint: j }) => [o.id, { date: j.date, h: j.h, v: j.v.id }])) }; save(); return W;
};
const weekArgs = () => [clubsNow(), S.wfrom, 7, {}, S.slots.from === S.wfrom ? S.slots.at : null], weekNow = () => { const key = weekId(); return key === weekKey ? week : adopt(E.planWeek(...weekArgs()), key); };
const theWeek = () => {
  const key = weekId(); if (key === weekKey) return Promise.resolve(week); if (weekWait?.key === key) return weekWait.p; Pool.fresh('week');
  const me = weekWait = { key }; me.p = Pool.run('planWeek', weekArgs(), 'keep').then(W => { if (weekWait === me) weekWait = null; return weekId() === key && weekKey !== key ? adopt(W, key) : theWeek(); }); return me.p;
};
// Before scene() is used for days from .. from + days: the week must be known if they, or the days a backup plan looks at, touch it
const needWeek = (from, days) => E.dayDiff(from, S.wfrom) > days + 10 || E.dayDiff(S.wfrom, from) > 8 ? null : theWeek();
// Only when the days in question touch that week: other dates need no calculation
const clubEvents = (from, days) => E.dayDiff(from, S.wfrom) > days || E.dayDiff(S.wfrom, from) > 7 ? [] : weekNow().rows.filter(r => r.joint).map(({ o, joint: j }) => ({ id: o.id, ad: o.ad, cat: o.cat, target: o.target, dur: o.dur, promo: o.promo, duyuru: o.duyuru, date: j.date, h: j.h, v: j.v.id }));
const scene = (kar, from, days) => ({ ...(kar ? { kar: 1 } : {}), camp: clubEvents(from, days) });
// An event of the list that is checked in another tab must not compete with itself, and keeps its own promotion unless that tab has set one.
// self already set = the same event, now tried at another place or hour
const itself = (o, date, h, v, sc) => { const e = sc.camp.find(e => e.cat === o.cat && e.target === o.target && e.dur === o.dur && e.date === date && e.h === h && e.v === v) || S.clubs.find(e => e.id === o.self && e.cat === o.cat && e.target === o.target && e.dur === o.dur); return { ...o, self: e?.id, promo: o.promo || e?.promo || 'normal' }; };
const hallName = id => M.venues.find(v => v.id === id).ad, hoursOf = e => `${clock(e.h)} - ${clock(e.h + e.dur)}`;
const campNote = (o, sc) => { if (!sc.camp.length) return ''; const me = sc.camp.find(e => e.id === o.self), n = sc.camp.length - (me ? 1 : 0); return `<p class="s camp">${me ? `Bu etkinlik ortak haftada zaten var: ${esc(me.ad)}. ` : ''}${n ? `Ortak haftadaki ${me ? 'öteki ' : ''}${n} kulüp etkinliği (${dayName(S.wfrom)} - ${dayName(E.addDays(S.wfrom, 6))}) hesaba katıldı.` : ''}</p><p><button class="btn" data-week>Listeyi aç</button></p>`; };
document.addEventListener('click', e => { if (!e.target.closest?.('[data-week]')) return; show('hafta'); scrollTo(0, 0); try { history.replaceState(null, '', '#hafta'); } catch {} });
const meet = (a, b) => a === 'all' || b === 'all' || a === b || a.startsWith(b + ':') || b.startsWith(a + ':');       // do the two audiences share students?

/* ---------- the organiser's own date ---------- */
let ownKey = '', ownEvent = null, ownAsk = null;       // ownKey = the choice whose answer is on the page, with all its checks
const halls = () => { const l = M.venues.filter(v => v.fit[S.qcat]); if (!l.some(v => v.id === S.qv)) S.qv = l[0].id; $('qv').innerHTML = opts(l.map(v => [v.id, v.ad])); $('qv').value = S.qv; };
const runOwn = async () => {
  halls(); const key = JSON.stringify([S.qcat, S.qtarget, S.qdur, S.qdate, S.qh, S.qv, S.qself, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos, S.clubs, S.wfrom, told(S.qdate)]), me = job; if (key === ownKey) return; ownKey = '';
  $('qTitle').textContent = 'Hesaplanıyor'; waits(true, 'qOut'); await needWeek(E.addDays(S.qdate, -7), 15); if (me !== job) return;
  const o = { cat: S.qcat, target: S.qtarget, dur: +S.qdur, env: 'any', self: S.qself, duyuru: told(S.qdate) }, v = M.venues.find(q => q.id === S.qv), sc = scene(false, E.addDays(S.qdate, -7), 15); Object.assign(o, itself(o, S.qdate, +S.qh, S.qv, sc));
  const z = await Pool.run('own', [o, { date: S.qdate, h: +S.qh, v }, sc]); if (me !== job) return; waits(false, 'qOut'); ownEvent = o; await showOwn(o, sc, z); if (me === job) ownKey = key;
};
const badSky = c => c.cold ? 'Kar fırtınası' : 'Yağmur';
// midterm weeks: which faculties of the audience sit exams on day c, in words. A guess may be a week off, so a day next to one deserves a word too
const listed = l => l.some(q => / ve .*[^)]$/.test(q)) ? l.join(', ') : l.length > 1 ? `${l.slice(0, -1).join(', ')} ve ${l.at(-1)}` : l[0] || '';
const facNames = l => l.length > 3 ? `${l.slice(0, 2).map(f => esc(f.ad)).join(', ')} ve ${l.length - 2} ${l.some(f => f.myo) ? 'birim' : 'fakülte'} daha` : listed(l.map(f => esc(f.ad)));
const hazy = (k, f, date) => M[k].hafta[f].some((d, i) => d && !E.certain(M[k].kesin[f], i) && Math.abs(E.dayDiff(d, date)) <= 13);      // is a week of faculty f near that day only a guess?
const examNote = (date, target) => {
  const now = E.sitting(E.day(date), target), at = n => { const q = E.sitting(E.day(E.addDays(date, n)), target), facs = q.facs.filter(f => hazy('vize', f.id, date) && !now.facs.includes(f)); return { n, facs, share: facs.length ? q.share : 0 }; }, side = [at(7), at(-7)].sort((a, b) => b.share - a.share)[0];
  return { now, side: side.share >= .3 ? side : null };
};
// days that help: what each does, in words. n > 0 helps, n < 0 hurts
const apart = gap => gap ? `, ${gap} gün arayla` : '';
const HELP = {
  gun: q => `<b>${esc(q.e.ad)}</b>${apart(q.gap)}: bu tür etkinliğe ilgi artar`, senlik: q => q.n > 0 ? `<b>${esc(q.e.ad)}</b>: o gün kampüse çok öğrenci geliyor` : `<b>${esc(q.e.ad)}</b> aynı saatte: öğrenciler orada`,
  rahat: () => '<b>Vizeden sonraki hafta</b>: sınavı biten fakülteler eğlenmek istiyor', bahar: (q, open) => open ? '<b>İlk sıcak günler</b>: öğrenciler dışarıda olmak istiyor' : '<b>İlk sıcak günler</b>: gündüz kapalı salona daha az kişi girer' };
// what lies in a week or on a day: big campus days, and theme days for these kinds of events (all kinds without cats)
const goodDays = (from, days, cats) => M.iyi.filter(e => e.on && E.dayDiff(from, e.date) + (e.gun || 1) > 0 && E.dayDiff(from, e.date) < days && (e.gel || !cats || e.tema.some(t => cats.includes(t)))).sort((a, b) => a.date < b.date ? -1 : 1);
const WHY = {
  senlik: w => HELP.senlik({ ...w, n: -w.n }), bahar: () => HELP.bahar({}, 0), gun: w => HELP.gun(w), rahat: () => HELP.rahat(),
  vize: (w, c) => `<b>Vize haftası</b>: ${facNames(w.facs)} sınavda`,
  duyuru: w => `<b>Duyuru süresi kısa</b>: ${w.gun ? `yalnızca ${w.gun} gün var` : 'etkinlik aynı gün'}`, ext: w => `<b>${esc(w.e.ad)}</b>, ${clock(w.e.at)}`, donem: (w, c) => `<b>${esc(c.period.ad)}</b>: herkes ders çalışıyor`, tatil: (w, c) => `<b>${esc(c.hol.ad)}</b>: çoğu öğrenci evinde`, bos: (w, c) => `<b>${esc(c.period.ad)}</b>: çoğu öğrenci Erzurum dışında`,
  ders: () => '<b>Ders saati</b>: öğrencilerin bir bölümü derste', proje: () => '<b>Proje teslimi</b> çok yakın', odev: w => `<b>Proje teslimleri</b> yakın: ${facNames(w.facs)}`, iftar: () => '<b>İftar saatine</b> denk geliyor', cuma: () => '<b>Cuma namazı</b> saatine denk geliyor', gec: () => '<b>Geç bitiyor</b>: yurt girişi ve son otobüs', soguk: () => '<b>Soğuk</b>: mekân açık havada', yagis: (w, c) => `<b>${badSky(c)} ihtimali</b> (%${Math.round(c.chance * 100)}): mekân açık havada`,
  kulup: w => `<b>${esc(w.e.ad)}</b>, ${dayName(w.e.date)} ${clock(w.e.h)}: aynı öğrenciler`, haftasonu: () => '<b>Hafta sonu</b>: çoğu öğrenci tek bir etkinlik için kampüse gelmez', keyif: (w, c) => `<b>Saat erken</b>: ${c.ders && !c.weekend ? 'çoğu öğrencinin dersi bitmemiş, ' : ''}bu tür etkinlik akşam tutuyor`, mesai: () => '<b>Geç saat</b>: bu tür etkinlik gündüz tutuyor', ogun: () => '<b>Yemek saati</b> değil',
  erken: () => '<b>Sabah erken</b>: dersi olmayan öğrenci o saatte zor gelir', yorgun: () => '<b>Uzun ders günü</b>: öğrenciler yorgun', ogle: () => '<b>Öğle arası</b>: kimi öğrencinin tek yemek arası', sabah: () => '<b>Ertesi sabah erken ders var</b>: geç dönmek istemezler', salon: w => w.dolu ? '<b>Salon küçük</b>: ilgilenenlerin hepsi sığmaz' : w.fit < .8 ? '<b>Salon</b> bu tür etkinliğe pek uygun değil' : '<b>Salon</b>: daha yakın ya da daha büyük bir yer var' };
// Every number is the middle one of the confidence trials: the best case would promise too much, and a slot keeps its number when you switch to it
const weigh = ({ A, T: all }) => {
  const { x } = A, days = A.days.filter(d => d.r), { times, list } = J.shown(A), T = new Map(list.map((r, i) => [r, all[i]]));
  const val = r => Math.min(r.v.cap, round(T.get(r).n)), me = val(x), plus = r => val(r) - me, enough = Math.max(5, me * .05), worth = r => plus(r) >= enough && T.get(r).ok >= .7 * T.get(r).kez, cost = plus(A.best), good = !A.fix || !worth(A.best) || !worth(A.fix);   // a change must also win in 70% of the trials
  return { T, days, times, val, me, plus, enough, worth, cost, good };
};
// Too few people, or far too many seats, and what to do about it. at = the place and hour that is advised, n = the number shown for it. null = the size is fine
const sizeHint = (o, at, n, sc) => {
  const wide = E.widen(o, at, sc, n); if (wide) return { few: true, target: wide.target, text: wide.target ? `<b>Daha çok kişiye duyurun.</b> Aynı gün ve saatte ${wide.target === 'all' ? 'bütün kampüs' : `bütün ${esc(facName(wide.target))} Fakültesi`} için yapılırsa yaklaşık ${num(round(wide.n))} kişi gelir.` : 'Başka bir konu ya da başka bir hafta deneyin.' };
  const r = E.snug(o, at, sc); return r && { few: false, use: r, text: `<b>${esc(at.v.ad)} bu etkinlik için çok büyük.</b> ${num(at.v.cap)} yerin yaklaşık ${num(n)} tanesi dolar. ${esc(r.v.ad)} yeter, ${num(r.v.cap)} kişilik.` };
};
const FEW = 'Bu etkinliğe çok az kişi gelir';
const showOwn = (o, sc, Z) => {                     // Z = the answer of the job 'own'
  const { A } = Z;
  if (o.duyuru > S.qdate) { $('qTitle').textContent = 'Bu tarih duyurudan önce'; $('qOut').innerHTML = `<p>Duyuruya ${dayName(o.duyuru)} günü başlıyorsunuz. Daha sonraki bir gün seçin ya da duyuruya daha erken başlayın.</p>`; return; }
  if (!A || !A.best) { const e = E.day(S.qdate).ext.find(q => q.bina) || E.fest(E.day(S.qdate)).find(q => q.yer === S.qv); $('qTitle').textContent = 'Bu salon o gün kullanılamıyor'; $('qOut').innerHTML = `<p>${e ? esc(e.ad) + '.' : 'Bu etkinlik bu salonda yapılamaz.'} Başka bir salon ya da gün seçin.</p>`; return; }
  const { x, one, why, taken } = A, { T, days, times, val, me, plus, enough, worth, cost, good } = weigh(Z);
  const what = r => [r.date !== x.date && dayName(r.date), r.h !== x.h && clock(r.h), r.v !== x.v && esc(r.v.ad)].filter(Boolean).join(', '), keeps = r => { const l = [r.date === x.date && 'gün', r.h === x.h && 'saat', r.v === x.v && 'salon'].filter(Boolean); return l.length ? l.join(' ve ').replace(/^./, c => c.toLocaleUpperCase('tr')) + ' aynı kalır' : 'Gün, saat ve salon değişir'; };
  const use = r => `<button class="btn" data-use="${r.date}|${r.h}|${r.v.id}">Bunu dene</button>`, sure = r => { const t = T.get(r); return `Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde daha çok kişi getirdi.`; };
  const toPlan = r => `<button class="btn" data-plan="${r.date}|${r.h}|${r.v.id}">Planı yazdır</button> <button class="btn" data-live="${r.date}|${r.h}|${r.v.id}">Haritada izle</button>`;
  const advised = good ? x : A.fix, hint = taken ? null : sizeHint(o, advised, val(advised), sc);
  $('qTitle').textContent = taken ? 'Bu salon o saatte dolu' : hint?.few ? FEW : good ? hint ? 'Gün ve saat iyi, salon çok büyük' : 'Seçiminiz iyi, değiştirmeyin' : `Bu seçim yaklaşık ${num(cost)} kişiye mal oluyor`;
  const rows = [['Yalnızca saat', one.saat], ['Yalnızca gün', one.gun], ['Yalnızca salon', one.salon]].filter(([, r]) => r); if (worth(A.best) && rows.every(([, r]) => plus(r) < cost)) rows.push(['En iyi seçenek', A.best]);
  const mx = Math.max(1, ...days.map(d => val(d.r))), note = c => c.ext.filter(e => e.cat).map(e => e.tur === 'mac' ? 'Maç' : e.tur === 'konser' ? 'Konser' : 'Etkinlik')[0] || (c.hol ? 'Tatil' : c.exam ? 'Sınav' : E.sitting(c, o.target).share >= .3 ? 'Vize' : E.dues(c, o.target).share >= .15 ? 'Proje' : !c.period.ders ? 'Tatil' : c.camp.some(e => !e.gap && e.id !== o.self && meet(e.target, o.target)) ? 'Kulüp' : E.fest(c).length ? 'Şenlik' : c.iyi.some(q => !q.gap && q.e.tema.includes(o.cat) && (!q.e.fac || q.e.fac.some(f => meet(f, o.target)))) ? 'Özel gün' : ''), fixDay = !good && days.find(d => same(d.r, A.fix)) || null;
  const inClass = times.map(t => { const p = t.r ? Math.round((1 - t.r.free) / M.attendClass * 20) * 5 : 0; return p >= 5 ? p : 0; }), top2 = Math.max(1, ...times.map(t => t.r ? val(t.r) : 0));
  const column = (r, mine, isFix, head, name, k, use) => {        // one bar of a chart: a day or an hour. No bar = the hall is taken
    const me = mine ? '<b>Siz</b>' : '', early = o.duyuru > use.slice(0, 10); if (!r) return `<button disabled class="${mine ? 'me' : ''}" title="${name}: ${early ? 'duyurudan önce' : 'salon dolu'}"><span>${early ? '–' : 'Dolu'}</span><div>${head}<small>${me}</small></div></button>`;
    const n = val(r), say = `${name}: yaklaşık ${num(n)} kişi${k ? ', ' + (k[0] === '%' ? k + ' derste' : k.toLocaleLowerCase('tr')) : ''}`; return `<button class="${mine ? 'me' : isFix ? 'fix' : ''}" data-use="${use}" title="${say}" aria-label="${say}"><span>${mine || isFix ? num(n) : ''}<i style="height:${n / Math.max(mx, top2) * 116}px"></i></span><div>${head}<small>${me}${mine && k ? ', ' : ''}${k}</small></div></button>`;
  };
  $('qOut').innerHTML = `<div class="qv"><div>${taken ? `<span class="big">Dolu</span><p><b>Sizin seçiminiz</b><br>${dayName(x.date)} ${clock(x.h)}, ${esc(x.v.ad)}</p><p>${esc(taken.ad)} orada, ${hoursOf(taken)}.</p>` : `<span class="big">${num(me)}</span> kişi<p><b>Sizin seçiminiz</b><br>${dayName(x.date)} ${clock(x.h)}, ${esc(x.v.ad)}</p>${toPlan(x)}`}</div>${good ? `<div><p style="margin:0">${cost > 0 ? `Bir hafta öncesi ve sonrasına baktık. En iyi seçenek yalnızca ${num(cost)} kişi fazla getiriyor.` : 'Bir hafta öncesi ve sonrasına baktık. Daha iyi bir yer ve saat bulamadık.'}</p></div>` : `<div class="new"><span class="big">${num(val(A.fix))}</span> kişi<p><b>En küçük değişiklikle: ${what(A.fix)}</b><br>${keeps(A.fix)}. <small>${sure(A.fix)}</small></p>${use(A.fix)} ${toPlan(A.fix)}</div>`}</div>${hint ? `<div class="advise"><p>${hint.text}</p>${hint.target ? `<button class="btn" data-wide="${hint.target}">Bunu dene</button>` : hint.use ? use(hint.use) : ''}</div>` : ''}
  <div class="qc"><section><h3>${taken ? 'Salon boş olsaydı da kaybettirenler' : good ? 'Yine de kaybettirenler' : 'Neden kaybediyor?'}</h3>${why.length ? `<ul class="qf nobtn">${why.slice(0, 4).map(w => `<li><span>${WHY[w.tur](w, x.c)}</span><span class="n">−${num(round(w.n))}</span></li>`).join('')}</ul>` : `<p>Belirgin bir engel yok.${good || taken ? '' : ' Öteki seçenekler yalnızca daha elverişli.'}</p>`}${(h => h.length ? `<h3 style="margin-top:26px">Yardım eden</h3><ul class="qf nobtn">${h.map(q => `<li><span>${HELP[q.tur](q, x.v.open)}</span><span class="n">+${num(round(q.n))}</span></li>`).join('')}</ul>` : '')(E.helps(o, x).filter(q => q.n > 0))}</section>
  <section><h3>Başka ne değiştirebilirsiniz?</h3><ul class="qf">${rows.map(([t, r]) => { const n = plus(r), ok = worth(r); return `<li><span><b>${t}</b><small>${ok ? what(r) + (same(r, A.best) && !t.startsWith('En') ? ', en iyi seçenek' : '') : n > -enough ? 'Fark etmez' : 'Daha az kişi getirir'}</small></span><span class="n">${ok ? '+' + num(n) : ''}</span>${ok ? use(r).replace('Bunu dene', 'Dene') : '<span></span>'}</li>`; }).join('')}</ul></section></div>
  <section id="qAsk" class="told"></section>
  <section id="qLen" class="told"></section>
  <section id="qTwice" class="told" hidden></section>
  <section id="qSpare" class="told" hidden></section>
  <h3 style="margin-top:30px">Aynı salon ve saat, öteki günler</h3><div class="scroll"><div class="qd">${A.days.map(d => column(d.r, d.date === x.date, d === fixDay, dayName(d.date).replace(/ \S+$/, ''), dayName(d.date), note(d.c), `${d.date}|${x.h}|${x.v.id}`)).join('')}</div></div>
  <h3 style="margin-top:30px">Aynı salon ve gün, öteki saatler</h3>${inClass.some(Boolean) ? '<p class="s">Yüzde, o saatte derste olan hedef öğrencileri gösterir.</p>' : ''}<div class="scroll"><div class="qd" style="--n:${times.length}">${times.map((t, i) => column(t.r, t.h === x.h, !good && same(t.r, A.fix), clock(t.h), `${dayName(x.date)} ${clock(t.h)}`, inClass[i] ? `%${inClass[i]}` : '', `${x.date}|${t.h}|${x.v.id}`)).join('')}</div></div>`;
  if (o.duyuru && !taken) {                        // the same event, announced later and later
    const f = x.heard, rows = [21, 14, 10, 7, 5, 3, 1].map(n => { const q = E.attend({ ...o, duyuru: E.addDays(x.date, -n) }, x.c, x.h, x.v); return [`${n} gün önce`, Math.min(x.v.cap, round(q.people * me / x.people))]; }), [ok, t] = noticeText(o, x.date);
    $('qOut').insertAdjacentHTML('beforeend', `<section class="told"><h3>Duyuruya ne zaman başlamalı?</h3><p>${ok ? '' : '<b>Süre kısa.</b> '}${t}</p>${bars(rows)}</section>`);
  }
  $('qOut').insertAdjacentHTML('beforeend', '<section id="qTell" class="told" hidden></section>' + campNote(o, sc));
  let rest = null; if (!taken) {
    const run = job, put = (k, h) => { if (h) { $(k).innerHTML = h; $(k).hidden = false; } }, at = good ? x : A.fix; ownAsk = null; $('qAsk').innerHTML = askHtml(o, at, null, x); $('qLen').innerHTML = lengthHtml(o, at);
    rest = checks([
      ['askFirst', [{ ...o, from: E.addDays(x.date, -7), days: 15 }, at, { rivals: A.rivals, mine: x }, sc], z => { ownAsk = { o, at, z }; $('qAsk').innerHTML = askHtml(o, at, z, x); answered = ''; }],
      ['lengths', [o, at.byFac ? at : E.attend(o, at.c || E.day(at.date, sc), at.h, at.v, true), { from: at.date, days: 1, venue: at.v.id }, sc], z => $('qLen').innerHTML = lengthHtml(o, at, z)],
      mayTwice(o, x) && ['second', [o, x, { from: E.addDays(x.date, -7), days: 15 }, sc], z => z && put('qTwice', twiceHtml(o, x, z, sc))],
      ['backup', [o, x, aftermath(sc, x.date)], z => z && put('qSpare', backupHtml(x, z))],
      ['announce', [o, x, sc], z => z && put('qTell', tellHtml(o, x, z))]
    ].filter(Boolean), () => run === job);
  } else $('qAsk').hidden = $('qLen').hidden = true;
  for (const box of $('qOut').querySelectorAll('.scroll')) { const b = box.querySelector('.me'); box.scrollLeft = b ? b.offsetLeft - box.offsetLeft - (box.clientWidth - b.clientWidth) / 2 : 0; }      // on a phone, start at the chosen day and hour
  return rest;
};
const ownOpts = () => ({ cat: S.qcat, target: S.qtarget, dur: +S.qdur, env: 'any', promo: ownEvent.promo, self: ownEvent.self });
$('qOut').onclick = e => {
  const wide = e.target.closest('[data-wide]'); if (wide) { S.qtarget = wide.dataset.wide; fill(); return run(); }
  const l = e.target.closest('[data-len]'); if (l) { const [dur, d, h, v] = l.dataset.len.split('|'); S.qdur = +dur; S.qdate = d; S.qh = +h; S.qv = v; S.qself = ownEvent.self || ''; fill(); return run(); }
  const w = e.target.closest('[data-answer]'); if (w) { const { o, at, z } = ownAsk, to = answer(o, at, z, w.dataset.answer); if (to) { S.qdate = to.date; S.qh = to.h; S.qv = to.v.id; ownKey = ''; fill(); } return run(); }
  const t = e.target.closest('[data-two]'); if (t) { const [d, h] = t.dataset.two.split('|'); return openPlan(ownOpts(), S.qdate, +S.qh, S.qv, false, { date: d, h: +h }); }
  const b = e.target.closest('[data-use],[data-plan],[data-live]'); if (!b) return; const [d, h, v] = (b.dataset.use || b.dataset.plan || b.dataset.live).split('|');
  if (!b.dataset.use) return (b.dataset.plan ? openPlan : openLive)(ownOpts(), d, +h, v, false);
  S.qdate = d; S.qh = +h; S.qv = v; S.qself = ownEvent.self || ''; fill(); run(); };

/* ---------- event planner ---------- */
const eventOpts = () => ({ cat: S.cat, cat2: S.cat2 && S.cat2 !== S.cat ? S.cat2 : null, target: S.target, from: S.from, days: +S.days, dur: +S.dur, env: S.env, promo: S.promo, paid: S.paid, credit: S.credit || null, duyuru: told(E.addDays(S.from, +S.days - 1)) });
const shade = v => `color-mix(in oklab, var(--teal) ${Math.round(6 + 94 * v)}%, var(--bg))`;
const facTo = id => { const f = M.faculties.find(q => q.id === id); return f.ad + (f.myo ? "'ya" : ' Fakültesine'); };
const facName = id => M.faculties.find(f => f.id === id).ad;
let plan = null, promo = null;
const same = (a, b) => a && b && a.date === b.date && a.h === b.h && a.v.id === b.v.id;
let want = null;                                     // the option to show once the plan is there, instead of the first one: { date, h, v }
const runEvent = async () => {
  const me = job, to = want, o = eventOpts(); want = null; waits(true, 'picks', 'detail', 'grid'); if (!plan) $('picks').innerHTML = '<li class="s" style="padding:12px 0">Hesaplanıyor</li>';
  await needWeek(o.from, o.days); if (me !== job) return; const sc = scene(S.kar, o.from, o.days), { p, list, T } = await Pool.run('event', [o, sc]); if (me !== job) return; waits(false, 'picks', 'detail', 'grid');
  plan = p; plan.o = o; plan.sc = sc; plan.mid = new Map(list.map((r, i) => [slotKey(r), T[i]])); picked = to && E.attend(o, E.day(to.date, sc), to.h, M.venues.find(q => q.id === to.v), true) || plan.top[0] || null; showEvent();
};
// The middle, low and high number of people of some options in the confidence trials: the same numbers as in the date tab and on the printed plan
const slotKey = r => r.date + r.h + r.v.id, seats = (r, n) => Math.min(r.v.cap, round(n));
const middle = list => { const l = list.filter(r => r && !plan.mid.has(slotKey(r))); if (l.length) E.trustOwn(plan.o, l[0], l, plan.sc).forEach((t, i) => plan.mid.set(slotKey(l[i]), t)); return r => plan.mid.get(slotKey(r)); };
// Why an option with a higher number is not the advice: it does clearly worse on a bad day
const passed = r => {
  if (!same(r, plan.top[0])) return ''; const list = [...plan.top, plan.high], mid = middle(list), n = q => seats(q, mid(q).n), low = q => seats(q, mid(q).low), h = list.reduce((a, b) => n(b) > n(a) ? b : a);
  return n(h) <= 1.03 * n(r) || low(r) - low(h) < Math.max(10, .05 * low(h)) ? '' : `<p>${dayName(h.date)} ${clock(h.h)}, ${esc(h.v.ad)} için tahmin daha yüksek: yaklaşık ${num(n(h))} kişi. Ama kötü ihtimalle orada ${num(low(h))}, burada ${num(low(r))} kişi gelir. <button class="btn" data-high="${list.indexOf(h)}">Yine de göster</button></p>`;
};
const showEvent = () => {
  const list = plan.top.some(t => same(t, picked)) || !picked ? plan.top : [...plan.top, picked];
  const mid = middle([...list, plan.high]);
  $('picks').innerHTML = list.map((r, i) => `<li><button data-i="${i}" aria-current="${same(r, picked)}"><b>${dayName(r.date)}, ${clock(r.h)}</b><span class="big">${num(seats(r, mid(r).n))}</span><small>${esc(r.v.ad)}<br>Kötü ihtimalle ${num(seats(r, mid(r).low))} kişi</small></button></li>`).join('') || '<li class="s" style="padding:12px 0">Bu koşullara uyan yer yok. Mekân türünü ya da tarihi değiştirin.</li>';
  $('picks').onclick = e => { const b = e.target.closest('button'); if (b) { picked = list[b.dataset.i]; showEvent(); } };
  const mx = Math.max(1, ...plan.grid.flatMap(d => d.row.map(c => c.best?.people || 0))), hs = plan.grid[0].row.map(c => c.h), G = $('grid');
  G.style.gridTemplateColumns = `6.2em repeat(${hs.length}, minmax(0,1fr))`;
  G.innerHTML = '<span></span>' + hs.map(h => `<span style="overflow:visible">${h % 3 ? '' : h | 0}</span>`).join('') + plan.grid.map((d, i) => `<span>${dayName(d.c.date)}</span>` + d.row.map((c, j) => `<button data-d="${i}" data-h="${j}" class="${picked && picked.date === d.c.date && picked.h === c.h ? 'on' : ''}" style="background:${c.best ? shade(c.best.people / mx) : 'transparent'}" title="${dayName(d.c.date)} ${clock(c.h)}: ${c.best ? num(seats(c.best, plan.mid.get(slotKey(c.best))?.n ?? c.best.people)) + ' kişi, ' + esc(c.best.v.ad) : 'uygun yer yok'}" aria-label="${dayName(d.c.date)} ${clock(c.h)}"></button>`).join('')).join('');
  G.onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = plan.grid[b.dataset.d], q = c.row[b.dataset.h].best; if (q) { picked = E.attend(plan.o, c.c, q.h, q.v, true); showEvent(); } };
  promo = picked && plan.stands?.[slotKey(picked)] || null;
  $('detail').innerHTML = picked ? detail(picked) : ''; draw();
  checkEvent();
  $('detail').querySelectorAll('[data-toplan]').forEach(b => b.onclick = () => openPlan(eventOpts(), picked.date, picked.h, picked.v.id, S.kar));
  $('detail').onclick = e => { const l = e.target.closest('[data-len]'); if (l) { const [dur, d, h, v] = l.dataset.len.split('|'); S.dur = +dur; fill(); want = { date: d, h: +h, v }; return run(); } const w = e.target.closest('[data-answer]'); if (w) { const to = answer(plan.o, picked, plan.ask[slotKey(picked)], w.dataset.answer); want = to && { date: to.date, h: to.h, v: to.v.id }; return run(); } const b = e.target.closest('[data-two]'); if (b) { const [d, h] = b.dataset.two.split('|'); openPlan(eventOpts(), picked.date, picked.h, picked.v.id, S.kar, { date: d, h: +h }); } };
  $('detail').querySelectorAll('[data-tolive]').forEach(b => b.onclick = () => openLive(eventOpts(), picked.date, picked.h, picked.v.id, S.kar));
  $('detail').querySelectorAll('[data-high]').forEach(b => b.onclick = () => { picked = [...plan.top, plan.high][b.dataset.high]; showEvent(); });
  $('detail').querySelectorAll('[data-wide]').forEach(b => b.onclick = () => { S.target = b.dataset.wide; fill(); run(); });
  $('detail').querySelectorAll('[data-theme2]').forEach(b => b.onclick = () => { S.cat2 = b.dataset.theme2; fill(); run(); });
  $('detail').querySelectorAll('[data-promo]').forEach(b => b.onclick = () => { S.promo = 'guclu'; fill(); run(); });
};
// where to stand before the event, and what it brings
const crew = s => `${s.p} görevli, yaklaşık ${num(s.extra)} kişi daha`;
const RARE = 1 - M.stant.guven - 1e-9;                   // a hall that fills by itself in more of the trials than this is not worth a stand
// the faculties (or departments) a stand mainly brings people from, and why one more day is not worth it
const share = n => `%${Math.round(n * 100)}`;
const fromWhere = s => s.kim.length < 2 ? '' : `En çok ${listed(s.kim.slice(0, 3).map(([ad, n]) => `${esc(ad)} (${share(n)})`))} öğrencilerini getirir. `;
const noMore = z => !z.next || z.next.extra >= M.stant.enAz ? '' : `<p class="s" style="margin-top:10px"><b>${z.stands.length === 1 ? 'Neden ikinci bir gün yok?' : 'Neden daha fazla stant yok?'}</b> En iyisi ${dayName(z.next.date)} ${clock(z.next.from)}, ${esc(z.next.ad)} olurdu ama yalnızca yaklaşık ${num(Math.max(1, z.next.extra))} kişi daha getirir.${z.next.yeni < .7 ? ` Oradan geçenlerin ${share(1 - z.next.yeni)} kadarı zaten öteki stantla karşılaşıyor.` : ''}</p>`;
const standAdvice = () => `<h3>Bu etkinlik için stant</h3>` + (!promo ? '<p class="s">Stantlar farklı tahminlerle deneniyor.</p>' : promo.stands.length ? `<p class="s">${promo.stands.length === 1 ? 'Bu stantla' : `Bu ${promo.stands.length} stantla`} yaklaşık ${num(promo.total)} kişi daha gelir. Toplam ${num(promo.hours)} görevli saati.${promo.often[0] >= .1 ? ` Denemelerin %${Math.round(promo.often[0] * 100)} kadarında salon kendiliğinden doluyor; o zaman stant bir şey eklemez.` : ''}</p>${promo.stands.map(s => `<div class="shift"><b>${dayName(s.date)}</b><span><b>${clock(s.from)} - ${clock(s.to)}</b> ${esc(s.ad)}<br><small>${crew(s)}. ${fromWhere(s)}${s.yeni < .95 ? `Geçenlerin ${share(s.yeni)} kadarı etkinliği stantta ilk kez görür. ` : ''}${promo.sure.kez} denemenin ${s.ok} tanesinde emeğe değdi.</small></span></div>`).join('')}${noMore(promo)}` : `<p>${promo.full[0] ? 'Salon zaten doluyor, stant kurmaya gerek yok.' : promo.often[0] >= RARE ? `<b>Stant kurmayın.</b> Denemelerin %${Math.round(promo.often[0] * 100)} kadarında salon kendiliğinden doluyor, stant o zaman boşa gider.` : `<b>Stant kurmayın.</b> Hiçbir stant en az ${M.stant.enAz} kişi getirip harcanan saate değmiyor. Tanıtımı başka yoldan yapın.`}</p>`);
// who to announce to. z = the last value of E.announce, stand = is there a stand too?
const metres = m => m < 950 ? `${num(Math.max(50, Math.round(m / 50) * 50))} m` : `${(m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`, times = x => x.toLocaleString('tr-TR', { maximumFractionDigits: 1 }), big1 = t => t.replace(/^./, c => c.toLocaleUpperCase('tr'));
const AWAY = { ders: q => `o saatte öğrencilerinin ${share(1 - q.v)} kadarı derste`, sinav: (q, vize) => vize ? 'vize haftasında' : 'proje teslimi yakın', yer: q => `salona uzak (${metres(q.v)})`, orada: () => 'o saatte çoğu kampüste değil', ilgi: q => `bu türe ilgisi az (ortalamanın ${share(q.x)} kadarı)`, saat: () => 'bu saat ders programına uymuyor' };
const NEAR = { ders: () => 'o saatte çoğunun dersi yok', yer: q => `salona yakın (${metres(q.v)})`, orada: () => 'o saatte çoğu kampüste', ilgi: q => q.x >= 1.45 ? `bu türe ilgisi ortalamanın ${times(q.x)} katı` : 'bu türe ilgisi ortalamanın üstünde', saat: () => 'bu saat ders programına uyuyor' };
const keeps = (q, r) => { const l = q.neden.filter(w => w.log < -.13), vize = E.sitting(r.c, 'all').facs.includes(q.f); return l.slice(0, 2).map(w => AWAY[w.tur](w, vize)); }, brings = q => q.neden.filter(w => w.log > .1 && NEAR[w.tur]).slice(0, 2).map(w => NEAR[w.tur](w));
const boardText = z => !z.boards.length ? '' : `${z.boards.length > 1 ? 'Ortak afiş yerleri' : 'Ortak afiş yeri'}: ${z.boards.map((b, i) => `${esc(b.ad)} (${i ? share(b.pay) : `bu fakültelerdeki öğrencilerin ${share(b.pay)} kadarı geçiyor`})`).join(', ')}.`;
const tellHtml = (o, r, z, stand) => {
  const head = '<h3>Kimlere duyurmalı?</h3>', strong = o.promo === 'guclu'; if (!z) return head + '<p class="s">Fakülteler farklı tahminlerle deneniyor.</p>';
  if (z.none) return head + '<p>Etkinlikten önceki hafta fakültelerde ders yok. Afiş ve sınıf duyurusu az kişiye ulaşır; internetten duyurun.</p>';
  const go = z.list.filter(q => q.go), next = z.list.filter(q => !q.go), rows = go.length ? go : next; if (!go.length && (z.full || z.often >= RARE)) return head + `<p>${z.full ? 'Salon zaten doluyor' : `Denemelerin ${share(z.often)} kadarında salon kendiliğinden doluyor`}, ayrıca bir fakülteye gitmeye gerek yok.</p>`;
  if (!rows.length) return head + '<p>Hiçbir fakülteye ayrıca gitmek emeğe değmez. Genel duyuru yeter.</p>';
  const U = M.tur, one = `Bir tur: ${U.gorevli} görevli, ${U.saat} saat; kapılara afiş, derslerde kısa duyuru.`, sum = num(round(z.total)), many = go.length > 1;
  const lead = !go.length ? `<p><b>Ayrı bir tur emeğe değmez.</b> Hiçbir fakülte harcanan saatin karşılığını denemelerin çoğunda vermiyor. Yine de bir yere gidecekseniz buradan başlayın. ${one}</p>`
    : `<p><b>${`Bu ${many ? go.length + ' ' : ''}${go.some(q => q.f.myo) ? 'birime' : 'fakülteye'}`} ${strong ? 'öncelik verin' : 'gidin'}.</b> ${many ? 'Turlar' : 'Tur'} yaklaşık ${sum} kişi ${strong ? 'getirir; bu sayı beklenen katılımın içinde' : `daha getirir, çoğu denemede ${num(Math.round(z.low))} ile ${num(Math.round(z.high))} arası`}. ${one}${z.big && z.big.n < .87 * z.total ? ` ${many ? `En büyük ${go.length} fakülteye` : 'En büyük fakülteye'} gitseydiniz yaklaşık ${num(round(z.big.n))} kişi gelirdi.` : ''}</p>`;
  const row = q => { const good = brings(q), bad = keeps(q, r).slice(0, 1), say = [good.join(', ') || (q.f.n >= 3000 ? `büyük ${q.f.myo ? 'okul' : 'fakülte'}, ${num(q.f.n)} öğrenci` : ''), bad[0] && 'ama ' + bad[0]].filter(Boolean).join(', '); return `<div class="shift"><b>${dayName(q.date)}</b><span><b>${esc(q.f.ad)}</b>, ${clock(q.h)} - ${clock(q.h + U.saat)}<br><small>Yaklaşık ${num(Math.max(1, q.n))} kişi${strong ? '' : ' daha'}. ${say ? big1(say) + '. ' : ''}O iki saatte derste yaklaşık ${num(round(q.inn))} öğrenci var.${q.ilk.length ? ` Önce şu bölümler: ${q.ilk.map(esc).join(', ')}.` : ''}${q.go ? ` ${z.kez} denemenin ${q.ok} tanesinde emeğe değdi.` : ''}</small></span></div>`; };
  const left = z.others.map(q => { const l = q.yok ? ['etkinlikten önceki hafta dersi yok'] : keeps(q, r); return `<li class="no"><b>${esc(q.f.ad)}:</b> ${l.join(', ') || 'engel yok, ama aynı emekle daha az kişi gelir'}.</li>`; }).join('');
  return head + lead + rows.map(row).join('') + `${go.length && next.length ? `<p style="margin-top:10px">Vaktiniz kalırsa sırada: ${next.map(q => `${esc(q.f.ad)} (yaklaşık ${num(Math.max(1, q.n))} kişi)`).join(', ')}.</p>` : ''}${z.boards.length ? `<p style="margin-top:10px">${boardText(z)}</p>` : ''}${left ? `<p style="margin:12px 0 4px"><b>Neden öteki büyük fakülteler değil?</b></p><ul class="why">${left}</ul>` : ''}${stand && go.length ? '<p class="s">Stant ve turlar aynı öğrencilerin bir kısmına ulaşır, iki sayıyı toplamayın.</p>' : ''}`;
};
// what speaks for (1) and against (0) this place and hour. around = matches and concerts in the days that were searched
const deg = t => String(Math.round(t) || 0).replace('-', '−');
const reasons = (o, r, around, sc) => {
  const why = [], c = r.c, near = c.camp.filter(e => e.id !== o.self && meet(e.target, o.target)), same = near.filter(e => !e.gap), clash = same.filter(e => e.h - .25 < r.h + o.dur && r.h - .25 < e.h + e.dur), later = same.filter(e => !clash.includes(e)), names = l => l.map(e => `${esc(e.ad)} (${clock(e.h)}, ${hallName(e.v)})`).join(', ');
  if (r.free > .97) why.push([1, 'O saatte hedef öğrencilerin hiç dersi yok.']); else if (r.free > .8) why.push([1, `Hedef öğrencilerin %${Math.round(r.free * 100)} kadarı o saatte derste değil.`]); else why.push([0, `Hedef öğrencilerin %${Math.round((1 - r.free) * 100)} kadarı o saatte derste.`]);
  const H = E.hourCost(o, c, r), t = M.cats[o.cat].aksam;
  if (!o.credit) {                                 // what the hour itself does, from the students' timetables
    if (t > 0 && c.ders && !c.weekend && !c.hol && H.done > .6 && r.free <= .97) why.push([1, `Akşam etkinliği için uygun: hedef öğrencilerin %${Math.round(H.done * 100)} kadarının o günkü dersleri bitmiş olur.`]);
    if (t < 0 && !H.lost.some(q => q[0] === 'mesai' && q[1] > .02 * r.demand)) why.push([1, 'Bu tür etkinlik gündüz tutuyor, saat buna uygun.']);
    for (const [q, n] of H.lost.filter(q => q[1] >= 5 && q[1] >= .08 * r.demand).slice(0, 2)) why.push([0, `${WHY[q]({}, c).replace(/<\/?b>/g, '')} (yaklaşık ${num(round(n))} kişi).`]);
  }
  if (o.duyuru && !o.credit) why.push(noticeText(o, r.date));
  if (r.near > 200 && !c.weekend) why.push([1, `Dersi yeni biten ya da az sonra başlayacak yaklaşık ${num(round(r.near))} öğrenci zaten kampüste.`]);
  if (r.fill > .97) why.push([0, `Salon dolar. İlgi ${num(round(r.demand))} kişi, yer ${num(r.v.cap)} kişi.`]); else if (r.fill < .35 && r.v.cap > 100 && !r.v.meydan) why.push([0, `Mekânın yalnızca %${Math.round(r.fill * 100)} kadarı dolar, boş görünebilir.`]);
  if (c.weekend) why.push([0, 'Hafta sonu: şehirdeki öğrencilerin çoğu tek bir etkinlik için kampüse gelmez.']);
  if (r.v.open && c.chance >= .03) why.push([0, `${badSky(c)} ihtimali yaklaşık %${Math.round(c.chance * 100)}: olursa çoğu kişi açık havaya gelmez. Beklenen sayı bunu hesaba katar.`]); else if (!r.v.open && !c.cold && c.chance >= .1 && o.env !== 'in' && M.venues.some(v => v.open && v.fit[o.cat] >= .8)) why.push([1, `Kapalı yer: yağmur ihtimali (yaklaşık %${Math.round(c.chance * 100)}) sorun olmaz.`]);
  if (r.v.open) why.push([r.T > 10 ? 1 : 0, `Açık havada yaklaşık ${deg(r.T)} °C beklenir.`]); else if (r.T < 0) why.push([1, `Dışarısı yaklaşık ${deg(r.T)} °C, kapalı mekân doğru seçim.`]);
  for (const e of r.ext) if (e.cat) why.push([0, `Aynı saatte: ${esc(e.ad)}.`]);
  if (clash.length) why.push([0, `Aynı saatte başka kulüp: ${names(clash)}.`]); if (later.length) why.push([0, `Aynı gün başka kulüp: ${names(later)}.`]); if (sc.camp.length && near.length && !same.length) why.push([1, 'O gün başka kulübün etkinliği yok.']);
  const cost = sc.camp.length ? E.toll(o, r, sc).reduce((a, q) => a + q.lost, 0) : 0; if (cost >= 10) why.push([0, `Öteki kulüplerin etkinliklerinden yaklaşık ${num(round(cost))} kişi alır.`]);
  for (const p of c.proj) if (o.target === 'all' || o.target === 'muh' || o.target === 'muh:' + p.dept) why.push([0, `${esc(p.ad)} teslimi ${E.dayDiff(c.date, p.due) || 'bugün'}${E.dayDiff(c.date, p.due) ? ' gün sonra' : ''}; o sınıfın çoğu gelmez.`]);
  if (c.hol) why.push([0, `${esc(c.hol.ad)}: şehir dışından gelen öğrencilerin çoğu evinde.`]); if (c.away < .5 && !c.hol) why.push([0, `${esc(c.period.ad)}: öğrencilerin çoğu Erzurum dışında.`]);
  if (c.free < .7) why.push([0, `${esc(c.period.ad)}: herkes ders çalışıyor.`]);
  for (const q of E.helps(o, r)) why.push([q.n > 0 ? 1 : 0, `${HELP[q.tur](q, r.v.open).replace(/<\/?b>/g, '')} (yaklaşık ${q.n > 0 ? '+' : '−'}${num(round(Math.abs(q.n)))} kişi).`]);
  const { now, side } = examNote(r.date, o.target); if (now.share > .02) why.push([0, `Vize haftası: ${facNames(now.facs)}${now.share < .98 ? ` (hedef öğrencilerin %${Math.round(now.share * 100)} kadarı)` : ''} sınavda.`]);
  const due = E.dues(c, o.target); if (due.share > .03) why.push([0, `Proje teslimleri yakın: ${facNames(due.facs)}. Hedef öğrencilerin boş zamanı yaklaşık ${share(due.share)} azalır.${due.facs.slice(0, 2).some(f => hazy('odev', f.id, r.date)) ? ' Haftası tahmin; doğrusunu Takvim sekmesine yazın.' : ''}`]);
  if (side) why.push([0, `Vize haftası tahmin: ${facNames(side.facs)} için bir hafta ${side.n > 0 ? 'erken' : 'geç'} olursa bu güne denk gelir. Doğrusunu Takvim sekmesine yazın.`]);
  if (c.ram) why.push([r.iftar < 1 ? 0 : 1, r.iftar < 1 ? `İftar saatine (${clock(Math.round(c.sunset * 12) / 12)}) denk geliyor.` : `İftarla çakışmıyor (iftar yaklaşık ${clock(Math.round(c.sunset * 12) / 12)}).`]);
  if (r.cuma < 1) why.push([0, 'Cuma namazı saatine denk geliyor.']); if (r.late < 1) why.push([0, 'Geç bitiyor: yurt girişi ve son otobüs sorun olur.']);
  const missed = around.filter(e => e.cat && e.date !== r.date && !(o.cat === 'spor' && e.cat === 'spor')); if (missed.length) why.push([1, `Şunlardan kaçınıldı: ${[...new Set(missed.map(e => esc(e.ad)))].slice(0, 3).join('; ')}.`]);
  return why;
};
const detail = r => {
  const sure = plan.sure?.[r.date + r.h + r.v.id];
  const o = plan.o, tot = r.demand, parts = [['Planlayıp gelen', r.planned, 'teal'], ['Arkadaşıyla gelen', r.friends, 'brick'], ['Yoldan geçerken katılan', r.walkin, 'violet']].filter(p => p[1] >= 1);
  const facs = Object.entries(r.byFac).sort((a, b) => b[1] - a[1]).slice(0, 6), fm = facs[0]?.[1] || 1, why = reasons(o, r, plan.grid.flatMap(d => d.c.ext), plan.sc);
  const gr = E.grow(o, r, plan.sc), up = x => `+%${Math.round((x.to / x.from - 1) * 100)}`;
  const tip = gr.map(x => x.tur === 'tema' && x.to > x.from * 1.05 ? `<li><b>${M.cats[x.cat].ad} teması katın</b> (${up(x)}). <button class="btn" data-theme2="${x.cat}">Dene</button></li>` : x.tur === 'tanitim' ? `<li><b>Tanıtımı güçlendirin</b> (${up(x)}). <button class="btn" data-promo>Dene</button></li>` : x.tur === 'mac' && o.cat !== 'spor' ? `<li><b>Maçla yarışmayın, maçı gösterin:</b> ${esc(x.ext.ad)}, ${dayName(x.ext.date)}, ${esc(x.v.ad)}, yaklaşık ${num(round(x.to))} kişi.</li>` : '').join('');
  const now = plan.mid.get(slotKey(r)), hint = sizeHint(o, r, seats(r, now?.n ?? r.people), plan.sc);
  return `<h3>${dayName(r.date)} ${clock(r.h)}: <span id="range">${people(r, sure || plan.mid.get(slotKey(r)))}</span></h3>
  <p class="s">${plan.typical > 5 && same(r, plan.top[0]) ? `Aynı yerde sıradan bir saat seçilse yaklaşık ${num(round(plan.typical))} kişi gelirdi.` : esc(r.v.ad) + `, yaklaşık ${num(r.v.cap)} kişilik.`}</p>${hint ? `<div class="advise"><p>${hint.few ? `<b>${FEW}.</b> ` : ''}${hint.text}</p>${hint.target ? `<button class="btn" data-wide="${hint.target}">Bunu dene</button>` : ''}</div>` : ''}
  <p><button class="btn" data-toplan>Tek sayfalık planı yazdır</button> <button class="btn" data-tolive>Haritada izle</button></p>
  <div class="split">${parts.map(p => `<i style="flex:${p[1] / tot};background:var(--${p[2]})"></i>`).join('')}</div><div class="keys">${parts.map(p => `<span><i style="background:var(--${p[2]})"></i>${p[0]} ${num(p[1])}</span>`).join('')}</div>
  <h3>Bu öneri ne kadar sağlam?</h3><div id="trust">${trustHtml(r, sure)}</div>${passed(r)}
  <div id="evAsk">${askHtml(o, r, plan.ask?.[slotKey(r)])}</div>
  <div id="evLen">${lengthHtml(o, r, plan.len?.[slotKey(r)])}</div>
  <div id="evTwice">${twiceHtml(o, r, plan.two?.[slotKey(r)], plan.sc)}</div>
  <div id="evSpare">${backupHtml(r, plan.spare?.[slotKey(r)])}</div>
  <h3>Neden bu saat?</h3><ul class="why">${why.map(([ok, t]) => `<li class="${ok ? '' : 'no'}">${t}</li>`).join('')}</ul>
  ${tip ? `<h3>Daha çok kişi için</h3><ul class="why">${tip}</ul>` : ''}
  <div id="evStands">${o.credit ? '' : standAdvice()}</div>
  <div id="evTell">${o.credit ? '' : tellHtml(o, r, plan.tell?.[slotKey(r)], promo?.stands.length)}</div>${campNote(o, plan.sc)}
  <h3>Kim gelir?</h3>${facs.map(([id, n]) => `<div class="bar"><span>${facName(id)}</span><span><i style="width:${n / fm * 100}%"></i></span><span>${num(n)}</span></div>`).join('')}`;
};

/* ---------- one-page plan ---------- */
// Long names or many stands: first tighten the page in two steps, then drop good reasons. Bad ones always stay.
const squeeze = () => { const s = $('sheet'), over = () => s.scrollHeight > s.clientHeight, li = [...s.querySelectorAll('li.ok')].slice(1); s.className = ''; li.forEach(l => l.hidden = false); for (const how of ['tight', 'tight dense']) if (over()) s.className = how; while (over() && li.length) li.pop().hidden = true; };
const longDay = d => E.parse(d).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
const openPlan = (o, date, h, v, kar, two) => { S.sheet = { o, date, h, v, kar: !!kar, back: S.tab, ...(two ? { two } : {}) }; show('plan'); scrollTo(0, 0); try { history.replaceState(null, '', '#plan'); } catch {} };
const runPlan = async () => { const me = job; $('pname').value = S.pname; $('porg').value = S.porg; $('planGo').hidden = true; $('sheet').innerHTML = '<p>Hazırlanıyor</p>'; await needWeek(E.addDays(S.sheet.date, -7), 15); if (me === job) await showPlan(() => me === job); };
const planNames = () => { const n = S.pname.trim(), h = $('shName'); if (!h) return; h.textContent = n || M.cats[S.sheet.o.cat].ad + ' etkinliği'; h.className = h.textContent.length > 34 ? 'long' : ''; $('shOrg').textContent = S.porg.trim(); $('shOrg').hidden = !S.porg.trim(); squeeze(); };
const showPlan = async still => {
  const { date, h, kar } = S.sheet, sc = scene(kar, E.addDays(date, -7), 15), o = itself({ ...S.sheet.o, duyuru: told(date) }, date, h, S.sheet.v, sc), v = M.venues.find(q => q.id === S.sheet.v), z0 = await Pool.run('own', [o, { date, h, v }, sc]); if (!still()) return; const { A } = z0, no = !A || A.taken;
  if (no) { $('sheet').innerHTML = `<p>${A ? `Bu salon o saatte dolu: ${esc(A.taken.ad)}, ${hoursOf(A.taken)}.` : o.duyuru > date ? 'Bu tarih duyurudan önce.' : 'Bu salon o gün kullanılamıyor.'} Geri dönüp başka bir salon ya da gün seçin.</p>`; return; }
  const { x } = A, { T, days, val, me, cost, good } = weigh(z0), t = T.get(x), mx = Math.max(1, ...days.map(d => val(d.r)));
  // two sessions: the numbers of both together, in the order of the calendar
  // the backup plan: with two sessions the other session is the way out, everybody who can come to it comes to that one
  const T2 = S.sheet.two && E.pair(o, { date, h }, S.sheet.two, v, sc), run = (go, ...a) => go ? Pool.run(...a) : null;
  const [sure2, P, L, Z, Q, alone] = await Promise.all([run(T2, 'trustSecond', [o, T2, sc]), run(!o.credit, 'safeStands', [T2 ? [T2.a, T2.b].map((q, i) => ({ o, r: { ...q, demand: T2.want[i] } })) : [{ o, r: x }], { staff: 3, max: 3 }, sc]), run(!o.credit, 'announce', [o, T2 ? { ...T2.a, demand: T2.want[0] } : x, sc]), run(!T2, 'backup', [o, x, aftermath(sc, date)]), run(!T2, 'askFirst', [{ ...o, from: E.addDays(date, -7), days: 15 }, x, { rivals: A.rivals }, sc]), run(T2, 'trustOwn', [o, T2?.a, [T2?.a, T2?.b], sc])]); if (!still()) return;
  const z2 = T2 && { T: T2, sure: sure2 }, two = z2 && inOrder(z2), sum = two ? two[0].n + two[1].n : me, fill = Math.round(sum / v.cap / (two ? 2 : 1) * 100);
  const mix = {}; if (two) [T2.a, T2.b].forEach((q, i) => { for (const f in q.byFac) mix[f] = (mix[f] || 0) + q.byFac[f] * T2.n[i] / q.demand; }); const facs = Object.entries(two ? mix : x.byFac).sort((a, b) => b[1] - a[1]).filter(f => f[1] >= 1).slice(0, 5), whole = two ? T2.people : x.people, list = two ? [T2.a, T2.b].map((q, i) => ({ o, r: { ...q, demand: T2.want[i] } })) : [{ o, r: x }], nth = i => two[0].r === list[i].r || two[0].r.date === list[i].r.date && two[0].r.h === list[i].r.h ? 1 : 2, start = two ? two[0].r.date : date, told2 = two ? two[0].r.heard : x.heard;
  const first3 = L?.list.filter(q => q.go) || [], tours = !first3.length ? '' : `<p>Önce ${`bu ${first3.some(q => q.f.myo) ? 'birim' : 'fakülte'}${first3.length > 1 ? 'lere' : first3[0].f.myo ? 'e' : 'ye'}`} gidin: ${first3.map(q => `<b>${esc(q.f.ad)}</b> (${dayName(q.date)} ${clock(q.h)})`).join(', ')}.${L.boards.length && !P?.stands.some(s => s.ad === L.boards[0].ad) ? ` Ortak afiş yeri: ${esc(L.boards[0].ad)}.` : ''}</p>`;
  const all = reasons(o, x, days.flatMap(d => d.c.ext), sc).filter(([, w]) => !w.startsWith('Mekânın yalnızca') && !w.startsWith('Duyuru için yeterli') && !((two || fill < 97) && w.startsWith('Salon dolar'))), b = A.best, hint = two ? null : sizeHint(o, x, me, sc), first = hint?.few ? [0, 'Bu etkinliğe çok az kişi gelir. Daha geniş bir kitleye duyurmayı düşünün.'] : good ? [1, 'Bir hafta öncesi ve sonrasındaki en iyi seçeneklerden biri.'] : [0, `En iyi seçenek yaklaşık ${num(cost)} kişi fazla getirir: ${dayName(b.date)} ${clock(b.h)}, ${esc(b.v.ad)}.`], bad = [...(hint?.use ? [[0, `Salon çok büyük: ${esc(hint.use.v.ad)} yeter, ${num(hint.use.v.cap)} kişilik.`]] : []), ...all.filter(w => !w[0])].slice(0, 4), why = [two && pays(z2) ? [1, `İkinci seans yaklaşık ${num(sum - Math.min(v.cap, round(z2.sure.one[0])))} kişi ekler. Tek seansta ${num(Math.min(v.cap, round(z2.sure.one[0])))} kişi gelirdi.`] : first, ...all.filter(w => w[0]).slice(0, 5 - bad.length), ...bad];
  const lone = q => seats(q.r, alone[q.r === T2.a ? 0 : 1].n), spare = Z ? riskRows(x, Z) : [];
  const spareText = two ? `<p>Bir seans yapılamazsa herkesi ötekine çağırın: 1. seansa yaklaşık <b>${num(lone(two[0]))}</b>, 2. seansa <b>${num(lone(two[1]))}</b> kişi gelir.</p>` : `<table class="shr">${spare.map(q => `<tr><td><b>${q.ad}</b>${q.sans ? ` %${q.sans}` : ''}</td><td>${q.yap}${q.yoksa ? `<small>Erteleyemezseniz: ${q.yoksa.yap.replace(/^./, c => c.toLocaleLowerCase('tr'))}, ${num(q.yoksa.n)}&nbsp;kişi</small>` : ''}</td><td>${num(q.n)} kişi</td><td>${q.go ? 'Karar: ' + dayName(q.son) : ''}</td></tr>`).join('')}</table>`;
  $('sheet').innerHTML = `<div class="sh0"><span>Etkinlik planı</span><span>Kampüs nabzı ile hazırlandı</span></div>
  <h1 id="shName"></h1><p class="shx"><b id="shOrg"></b><span>${M.cats[o.cat].ad}${o.cat2 ? ' ve ' + M.cats[o.cat2].ad.toLocaleLowerCase('tr') : ''}${o.paid ? ', biletli' : ''}</span><span>Kime: ${esc(targetName(o.target))}</span></p>
  <div class="shb">${(two || [{ r: x }]).map((q, i) => `<div><small>${two ? `${i + 1}. seans` : 'Gün'}</small><b>${longDay(q.r.date)}</b></div><div><small>Saat</small><b>${clock(q.r.h)} - ${clock(q.r.h + o.dur)}</b></div>${two ? `<div><small>Beklenen</small><b>${num(q.n)} kişi</b></div>` : ''}`).join('')}<div${two ? ' class="all"' : ''}><small>Yer</small><b>${esc(v.ad)}</b></div></div>
  <div class="sh2"><section><h2>Beklenen katılım</h2><p class="shn"><b>${num(sum)}</b> kişi</p><p>${two ? `İki seansta toplam. Çoğu denemede ${num(round(z2.sure.all[1]))} ile ${num(Math.min(2 * v.cap, round(z2.sure.all[2])))} kişi arası. Her seansta ${num(v.cap)} yer var.` : `Çoğu denemede ${num(round(t.low))} ile ${num(Math.min(v.cap, round(t.high)))} kişi arası. ${num(v.cap)} kişilik yerin %${fill} kadarı dolar.`}</p></section>
  <section><h2>Aynı yer ve saat, öteki günler</h2><div class="shd">${A.days.map(d => `<div class="${d.date === date || two?.some(q => q.r.date === d.date && q.r.h === h) ? 'me' : ''}">${d.r ? `<i style="height:${val(d.r) / mx * 84}px"></i>` : ''}<small>${E.parse(d.date).getUTCDate()}</small></div>`).join('')}</div><p class="sht">${dayName(A.days[0].date)} ile ${dayName(A.days.at(-1).date)} arası. ${two ? 'Tek seanslık katılım. Koyu olanlar bu saatteki seanslar.' : 'Koyu olan bu planın günü.'}${days.length < A.days.length ? ' Boş günlerde salon dolu.' : ''}</p></section></div>
  <div class="sh2"><section><h2>Neden bu gün ve saat?</h2><ul>${why.map(([ok, w]) => `<li class="${ok ? 'ok' : ''}"><b>${ok ? '+' : '−'}</b><span>${w}</span></li>`).join('')}</ul></section>
  <section><h2>En çok kimler gelir?</h2>${facs.map(([id, n]) => `<div class="shf"><span>${facName(id)}</span><span><i style="width:${n / facs[0][1] * 100}%"></i></span><span>${num(round(n * sum / whole))}</span></div>`).join('')}</section></div>
  <section><h2>Duyuru ve stantlar</h2>${o.duyuru && !o.credit ? `<p>${told2 >= .95 ? `Duyuruya en geç <b>${longDay(E.announceBy(o, start))}</b> günü başlayın.` : `<b>Duyuruya hemen başlayın.</b> Süre kısa olduğu için ilgilenenlerin %${Math.round(told2 * 100)} kadarı zamanında duyar.`}</p>` : ''}${tours}${P?.stands.length ? `<table>${P.stands.map(s => `<tr><td><b>${dayName(s.date)}</b></td><td>${clock(s.from)} - ${clock(s.to)}</td><td>${esc(s.ad)}</td>${two ? `<td>${nth(s.e)}. seans için</td>` : ''}<td>${s.p} görevli</td></tr>`).join('')}</table><p>${P.stands.length > 1 ? 'Stantlar birlikte' : 'Stant'} yaklaşık ${num(round(P.total))} kişi daha getirir. Bu sayı yukarıdaki katılıma eklenmedi.</p>` : `<p>${o.credit ? 'Ders kredisi veren etkinlik için stant gerekmez.' : P.full.every(Boolean) ? 'Salon zaten doluyor, stant gerekmez.' : P.often.every((q, i) => P.full[i] || q >= RARE) ? 'Salon sık sık kendiliğinden doluyor, stant kurmaya değmez.' : 'Stant kurmaya değmez. Tanıtımı başka yoldan yapın.'}</p>`}</section>
  <section><h2>Aksilik olursa</h2>${spareText}${Q ? askLine(o, x, Q) : ''}</section>
  <div class="shs"><div>Düzenleyen, imza</div><div>Fakülte onayı</div></div>
  <p class="she">Katılım sayıları tahmindir: tahminler ${t.kez} kez rastgele değiştirildi, ortadaki sonuç yazıldı. Hackathon prototipi, üniversitenin resmi belgesi değildir.</p>`;
  $('planGo').hidden = false; planNames(); fitPlan();
};
const fitPlan = () => { const w = $('paper').parentNode.clientWidth; $('paper').style.setProperty('--k', Math.min(1, w / 794)); };
for (const k of ['pname', 'porg']) $(k).oninput = e => { S[k] = e.target.value; planNames(); save(); };
$('planBack').onclick = () => { show(S.sheet.back || 'tarih'); try { history.replaceState(null, '', '#' + S.tab); } catch {} };
// Inside claude.ai a page may neither print nor download by itself: there the viewer offers the file. Opened as a file, the page does both.
const hosted = !!globalThis.claude?.use, saver = hosted ? globalThis.claude.use('downloads').catch(() => null) : null; $('planPrint').hidden = hosted; $('planPrint').onclick = () => print();
if (hosted) { $('planPdf').disabled = true; saver.then(d => { $('planPdf').disabled = false; if (!d) { $('planPdf').hidden = true; $('planSay').textContent = 'Bu görünümde PDF kaydedilemiyor.'; } }); }
$('planPdf').onclick = async () => {
  const b = $('planPdf'), say = t => $('planSay').textContent = t, filename = `etkinlik-plani-${S.sheet.date}.pdf`; b.disabled = true; say('');
  try { const data = await pageToPdf($('sheet'), $('shName').textContent); if (hosted) await (await saver).save({ filename, data }); else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); } say('PDF kaydedildi.'); }
  catch (e) { say(e?.code === 'declined' ? '' : e?.code === 'rate_limited' ? 'Biraz bekleyip yeniden deneyin.' : 'PDF kaydedilemedi. Sayfayı bir tarayıcıda açıp yeniden deneyin.'); }
  b.disabled = false;
};

/* ---------- stand planner ---------- */
// The chosen day first, then the six after it, each tried with many estimates a little at a time. tried = the days that are done, as long as nothing they depend on changes
const tried = new Map();
const runStand = () => {
  const o = { date: S.sdate, cat: S.scat, target: S.starget, staff: +S.staff }, sc = S.skar ? { kar: 1 } : {}, days = [...Array(7).keys()].map(i => E.addDays(S.sdate, i)), key = d => JSON.stringify([d, o.cat, o.target, o.staff, S.skar, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos]);
  const c = E.day(S.sdate, sc), F = E.flow(c, S.scat, S.starget), now = () => { const z = days.map(d => tried.get(key(d))); stand = z[0] ? { ...z[0], F } : { c, F, seq: Array.from({ length: E.SLOTS }, () => ({ m: 'kapali' })), shifts: [], wait: 1 }; showStand(days, z); };
  if (tried.size > 80) tried.clear(); now(); for (const d of days) if (!tried.has(key(d))) Pool.run('safeStand', [{ ...o, date: d }, sc]).then(z => { tried.set(key(d), z); if (S.tab === 'stant') now(); });
};
const joined = l => l.reduce((a, [from, to]) => { if (a.at(-1)?.[1] === from) a.at(-1)[1] = to; else a.push([from, to]); return a; }, []);
// What to do in bad weather: go on, open for some hours only, or wait for a better day of the seven
const standWeather = (z, others) => {
  const b = z.bad; if (!b) return ''; const n = b.whole ? b.n : b.left, l = others.filter(q => q?.hours).sort((x, y) => y.total - x.total)[0], wait = l && l.total >= 1.25 * n && l.total - n >= 10;
  return `<h3>${b.tur === 'kar' ? 'Kar fırtınası olursa' : 'Yağmur yağarsa'}</h3><p>${b.whole ? `<b>Planı değiştirmeyin.</b> Yaklaşık ${num(round(n))} temas olur.` : b.keep.length ? `<b>Yalnızca ${listed(joined(b.keep).map(([x, y]) => `${clock(x)} - ${clock(y)}`))} açın.</b> Yaklaşık ${num(round(n))} temas olur; öteki saatlerde görevli bekletmeye değmez.` : '<b>Stant açmayın.</b> Görevli bekletmeye değmez.'}${wait ? ` Erteleyebilirseniz ${dayName(l.c.date)} daha iyi: yaklaşık ${num(round(l.total))} temas.` : ''}</p><p class="s">İhtimali yaklaşık %${Math.round(b.sans * 100)}. Hava tahminine bir gün önce bakın. Yukarıdaki sayılar bu ihtimali hesaba katar.</p>`;
};
const showStand = (days, all) => {
  const p = stand, c = p.c, note = [], done = all.every(Boolean), wm = Math.max(1, ...all.map(z => z?.total || 0)), x = v => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  if (c.hol) note.push(`${esc(c.hol.ad)}: kampüs neredeyse boş.`); else if (c.weekend) note.push('Hafta sonu ders yok, yollar her zamankinden çok daha boş.'); else if (!c.ders) note.push(`${esc(c.period.ad)}: ders trafiği yok.`);
  const sit = E.sitting(c, S.starget); if (sit.facs.length && !c.weekend && !c.hol) note.push(`Vize haftası: ${facNames(sit.facs)}. Orada ders yok, yalnızca sınavı olanlar geliyor.`);
  for (const e of E.fest(c)) note.push(`${esc(e.ad)}, ${esc(hallName(e.yer))}: oraya giden yollar daha kalabalık.`);
  if (c.ram && S.scat === 'yemek') note.push('Ramazan: gündüz yemek standı çalışmaz.'); if (c.snow) note.push('Kar: kimse dışarıda durmak istemez.');
  const t = p.sure, open = p.shifts.some(s => s.m !== 'kapali'), best = done && E.betterDay(all, all[0]);
  $('standOut').innerHTML = `<h3>${dayName(S.sdate)} planı</h3>${note.length ? `<p>${note.join(' ')}</p>` : ''}
  ${p.wait ? '<p class="s">Plan farklı tahminlerle deneniyor.</p>' : !open ? '<p><b>Bu gün stant açmayın.</b> Aşağıdan daha iyi bir gün seçin.</p>' : `<div class="vs"><div><span class="big">${num(round(p.total))}</span> temas<br><small>${p.hours.toLocaleString('tr-TR')} görevli saatiyle, bu plan. Kötü ihtimalle ${num(round(p.low))}</small></div><div><span class="big">${num(round(p.naive.total))}</span> temas<br><small>${p.naive.hours} görevli saatiyle, yemekhane önünde 09:00 - 17:00 sabit stant</small></div></div>
  ${t && S.starget === 'all' ? `<p><b>${t.ok >= .85 * t.kez ? 'Sağlam plan.' : t.ok >= .7 * t.kez ? 'Oldukça sağlam.' : 'Belirsiz plan.'}</b> Tahminleri ve havayı değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde sabit stanttan daha verimli: görevli saati başına ${x(t.half)} kat temas, çoğunda ${x(t.low)} ile ${x(t.high)} arası.</p>` : ''}
  ${p.shifts.map(s => `<div class="shift ${s.m === 'kapali' ? 'off' : ''}"><b>${clock(s.from)} - ${clock(s.to)}</b><span>${s.m === 'kapali' ? 'Kapalı, görevliye gerek yok' : s.m === 'bos' ? `${esc(s.ad)}: görevlisiz masa, afiş ve broşür` : `<b>${esc(s.ad)}</b><br><small>En çok ${s.p} görevli, yaklaşık ${num(s.got)} temas, önünden ${num(round(s.pass))} öğrenci geçiyor. ${M.sapma.kez} denemenin ${s.ok} tanesinde görevliye değdi.</small>`}</span></div>`).join('')}${standWeather(p, all.slice(1))}`}
  <h3>Sonraki 7 gün</h3>${best ? `<p><b>${dayName(best.day.c.date)} daha iyi.</b> Yaklaşık ${num(round(best.more))} temas fazla; ${M.sapma.kez} denemenin ${best.ok} tanesinde önde.</p>` : done && p.hours ? '<p class="s">Bu günden belirgin biçimde daha iyisi yok.</p>' : ''}${all.map((z, i) => `<div class="bar"><span><button class="btn" data-day="${days[i]}" style="width:100%" aria-pressed="${!i}">${dayName(days[i])}</button></span><span><i style="width:${(z?.total || 0) / wm * 100}%"></i></span><span>${z ? num(round(z.total)) : '…'}</span></div>`).join('')}`;
  $('standOut').querySelectorAll('[data-day]').forEach(b => b.onclick = () => { S.sdate = b.dataset.day; fill(); run(); });
  showHour();
};
const showHour = () => { $('hour').value = S.hour; $('hourOut').textContent = clock(E.hourOf(+S.hour)); draw(); band(); };
const setup = (id, h) => { const c = $(id), r = devicePixelRatio || 1, w = c.clientWidth; c.width = w * r; c.height = h * r; const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); return [x, w]; };
const walkers = s => { let n = 0; for (const o of stand.F.routes) n += o.t[s]; return n; };
const band = () => {
  if (!stand || S.tab !== 'stant') return; const [x, w] = setup('band', 64), n = E.SLOTS, W = [...Array(n).keys()].map(walkers), mx = Math.max(1, ...W), left = w > 500 ? 92 : 0, bw = (w - left) / n;
  x.font = '13px Inter, system-ui, sans-serif'; x.fillStyle = C.soft; if (left) x.fillText('Yürüyen', 0, 24), x.fillText('öğrenci', 0, 40);
  W.forEach((v, s) => { const h = 44 * v / mx; x.fillStyle = s === +S.hour ? C.brick : C.teal; x.globalAlpha = s === +S.hour || stand.seq[s].m === 'acik' ? 1 : .4; x.beginPath(); x.roundRect(left + s * bw + 1, 46 - h, bw - 2, h, [3, 3, 0, 0]); x.fill(); x.globalAlpha = 1; if (s % (w > 500 ? 4 : 8) === 0) { x.fillStyle = C.soft; x.fillText(clock(E.hourOf(s)).slice(0, 5), left + s * bw, 62); } });
};
let timer = 0; const stop = () => { clearInterval(timer); timer = 0; $('play').textContent = 'Oynat'; };
$('play').onclick = () => { if (timer) return stop(); $('play').textContent = 'Durdur'; timer = setInterval(() => { S.hour = (+S.hour + 1) % 28; showHour(); }, 650); };
$('hour').oninput = e => { stop(); S.hour = +e.target.value; showHour(); save(); };
$('band').onclick = e => { const w = $('band').clientWidth, l = w > 500 ? 92 : 0; stop(); S.hour = Math.max(0, Math.min(31, Math.floor((e.offsetX - l) / (w - l) * 32))); showHour(); };

/* ---------- live campus ---------- */
const Q = createCrowd(M, E), GOAL = { ders: 'Derse', ara: 'Yemekhane, kütüphane, kafe', ev: 'Eve ya da şehre', etkinlik: 'Etkinliğe' }, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCENES = [['Normal gün', '2027-03-24', false], ['Şehirde konser', '2027-03-19', false], ['Kar fırtınası', '2027-03-24', true], ['Vize haftası', '2027-03-30', false], ['Bayram', '2027-03-09', false], ['Üniversite şenliği', '2027-05-26', false], ['Kulüp etkinlikleri', '', false]];
const busyDay = () => { const n = {}; for (const r of weekNow().rows) if (r.joint) n[r.joint.date] = (n[r.joint.date] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1))[0] || S.wfrom; };   // the day of the shared week with the most events
let live = null, liveKey = '', lt = 8.5, going = 0, lastFrame = 0, said = 0, spot = null, who = null, seen = [], back = null, backKey = '', outlines = null, band2 = '';
$('lcat').innerHTML = opts(catOpts, 'Etkinlik yok'); $('lh').innerHTML = opts([...Array(27).keys()].map(i => [9 + i / 2, clock(9 + i / 2)]));
$('lwho').innerHTML = `<option value="">Herkes</option><optgroup label="Öğrenci tipi">${opts(E.TYPES.map(t => ['t:' + t, M.types[t].ad]))}</optgroup><optgroup label="Fakülte">${opts(M.faculties.map(f => ['f:' + f.id, f.ad]))}</optgroup>`;
$('lDays').innerHTML = SCENES.map(([t], i) => `<button class="btn" data-i="${i}">${t}</button>`).join('');
$('lKeys').innerHTML = Object.entries(GOAL).map(([k, t]) => `<span><i style="background:var(--g-${k})"></i>${t} <b id="n-${k}"></b></span>`).join('');
const put = (id, html) => { const e = $(id); if (e.shown !== html) { e.innerHTML = html; e.shown = html; } };        // touch the page only when something changed
const HUB = { yemek: 'Merkezi yemekhane ve kafeler', kafe: 'Merkezi yemekhane ve kafeler', kutup: 'Kütüphane', cami: 'Üniversite Camii', sehir: 'Şehir' };
const placeName = p => HUB[p] || (p.startsWith('v:') ? M.venues.find(v => v.id === p.slice(2)) : M.hubs[p] || [...M.faculties, ...M.homes, ...M.stops].find(x => x.id === p)).ad;
const yearOf = s => s.dept ? `${s.dept} ${s.year}. sınıf${{ evening: ', ikinci öğretim', english: ', İngilizce' }[s.prog] || ''}` : `${s.fac.ad} ${s.year}. sınıf`;
const liveHalls = () => { const l = M.venues.filter(v => !S.lcat || v.fit[S.lcat]); if (!l.some(v => v.id === S.lv)) S.lv = l[0].id; $('lv').innerHTML = opts(l.map(v => [v.id, v.ad])); $('lv').value = S.lv; $('lv').disabled = $('lh').disabled = !S.lcat; };
const mine = g => !S.lwho || (S.lwho[0] === 't' ? g.type : g.s.fac.id) === S.lwho.slice(2);

let aim = null;                                      // the event another tab wants to watch
const runLive = async () => {
  const me = job, to = aim, first = !live; aim = null;
  liveHalls(); const key = JSON.stringify([S.ldate, S.lcat, S.lh, S.lv, S.lkar, S.lopt, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos, S.clubs, S.wfrom, told(S.ldate)]);
  if (key !== liveKey) {
    if (!live) put('lTitle', 'Hesaplanıyor'); await needWeek(S.ldate, 1); if (me !== job) return;
    const sc = scene(S.lkar, S.ldate, 1), c = E.day(S.ldate, sc), o = itself({ cat: S.lcat, target: 'all', dur: 2, env: 'any', ...S.lopt, duyuru: told(S.ldate) > S.ldate ? null : told(S.ldate) }, S.ldate, S.lh, S.lv, sc), v = M.venues.find(q => q.id === S.lv), r = S.lcat ? E.attend(o, c, S.lh, v, true) : null;
    // the other clubs that day, with the audience that is left when everybody's events are known
    const rest = sc.camp.filter(e => e.id !== o.self), all = { ...sc, camp: r ? [...rest, { ...o, id: 'me', date: S.ldate, h: S.lh, v: S.lv }] : rest }, cd = E.day(S.ldate, all);
    const clubs = rest.filter(e => e.date === S.ldate).map(e => { const q = { ...e, env: 'any', self: e.id }, w = M.venues.find(x => x.id === e.v), k = E.attend(q, cd, e.h, w, true); return k && { o: q, r: k, ad: e.ad }; }).filter(Boolean);
    // the same middle numbers as in the date tab
    const mid = (o, r, sc) => Pool.run('trustOwn', [o, r, [r], sc]).then(([t]) => Math.min(r.v.cap, round(t.n))), [n, ...ns] = await Promise.all([r ? mid(o, r, sc) : 0, ...clubs.map(k => mid(k.o, k.r, all))]); if (me !== job) return; clubs.forEach((k, i) => k.n = ns[i]);
    live = Q.crowd(c, [r && { o, r, n, ad: sc.camp.find(e => e.id === o.self)?.ad }, ...clubs]); live.ev = r ? live.evs[0] : null; live.fests = E.fest(c).map(e => ({ fest: e, ad: e.ad, o: { dur: e.len, cat: e.cat }, r: { h: e.at, v: M.venues.find(v => v.id === e.yer) } })); live.closed = S.lcat && !r; live.taken = live.closed && rest.find(e => e.date === S.ldate && e.v === S.lv && e.h - .5 < S.lh + o.dur && S.lh - .5 < e.h + e.dur); live.moments = Q.moments(live); liveKey = key; if (who) who = null; if (spot?.startsWith('v:')) spot = null;
  }
  if (to) spot = live.ev ? to : null;
  live.see = Q.view(live, S.lwho ? mine : null); band2 = '';
  const c = live.c, ev = live.ev, say = [];
  if (c.hol) say.push(`${esc(c.hol.ad)}: öğrencilerin çoğu Erzurum dışında, kampüs neredeyse boş.`); else if (c.weekend) say.push('Hafta sonu ders yok: fakülteler boş, kütüphane ve yemekhane daha sakin, yurtta kalanların bir bölümü şehre iniyor.'); else if (c.exam) say.push(`${esc(c.period.ad)}: ders yok, yalnızca sınavı olanlar geliyor.`); else if (!c.ders) say.push(`${esc(c.period.ad)}: ders yok, kampüste çok az öğrenci var.`);
  const sit = E.sitting(c, 'all'); if (sit.facs.length && !c.weekend && !c.hol) say.push(`Vize haftası: ${facNames(sit.facs)}. Orada ders yok, yalnızca sınavı olanlar geliyor.`);
  for (const e of live.fests) say.push(`<b>${esc(e.ad)}</b>, ${clock(e.r.h)} - ${clock(e.r.h + e.o.dur)}, ${esc(e.r.v.ad)}.`);
  if (c.ram && !c.hol) say.push('Ramazan: öğlen yemekhaneye çok az kişi gidiyor.'); if (c.snow && c.ders) say.push('Kar: yurttan yürüyenler azalıyor, duraklar kalabalıklaşıyor.');
  if (live.taken) say.push(`Bu salon o saatte dolu: ${esc(live.taken.ad)}, ${hoursOf(live.taken)}.`); else if (live.closed) say.push('Bu salon o gün bu etkinlik için kullanılamıyor.'); else if (ev) say.push(`<b>${esc(evName(ev))}, ${clock(ev.r.h)} - ${clock(ev.r.h + ev.o.dur)}, ${esc(ev.r.v.ad)}: yaklaşık ${num(ev.n)} kişi.</b>${ev.o.target !== 'all' ? ` Kime: ${esc(targetName(ev.o.target))}.` : ''}`);
  const other = live.evs.filter(e => e !== ev); if (other.length) say.push(`${ev ? 'Aynı gün öteki kulüpler' : 'Kulüp etkinlikleri'}: ${other.map(e => `${esc(e.ad)} (${clock(e.r.h)}, ${esc(e.r.v.ad)}, yaklaşık ${num(e.n)} kişi)`).join(', ')}.`);
  put('lNote', say.join(' ')); $('lDays').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', (SCENES[i][1] || weekKey === weekId() && !S.lcat && busyDay()) === S.ldate && SCENES[i][2] === S.lkar));
  const T = { ders: () => c.exam ? 'Sınava gidiş' : 'Derse gidiş', ara: m => m.t > 11.4 && m.t < 13.6 ? 'Öğle arası' : !c.ders && !c.exam || m.t > 17 ? 'Yemekhane ve kütüphaneye gidiş' : 'Ders arası', ev: m => ({ ders: c.exam ? 'Sınav çıkışı' : 'Ders çıkışı', etkinlik: 'Etkinlik çıkışı', yurt: 'Şehre gidiş', sehir: 'Şehirden dönüş' }[m.was] || 'Eve dönüş'), etkinlik: () => 'Etkinliğe gidiş', basla: m => `Etkinliğe gidiş: ${esc(evName(m.ev))}`, sehir: m => esc(m.e.ad), senlik: m => esc(m.e.ad) };
  put('lMoments', live.moments.map(m => `<li><button data-t="${m.t}"><b>${clock(m.t)} ${T[m.tur](m)}</b><small>${m.tur === 'basla' ? `Yaklaşık ${num(m.ev.n)} kişi, ${esc(m.ev.r.v.ad)}, başlangıç ${clock(m.ev.r.h)}` : m.tur === 'senlik' ? `Gün boyunca yaklaşık ${num(round(m.n))} öğrenci gidiyor, ${esc(hallName(m.e.yer))}` : m.tur === 'sehir' ? `Yurtlardan yaklaşık ${num(round(m.n))} öğrenci şehre gidiyor` : `${num(round(m.n))} öğrenci yolda, en kalabalık yer ${esc(E.markName(m.yer))}`}</small></button></li>`).join('') || '<li class="s" style="padding:10px 0">Bu gün kampüste kalabalık bir an yok.</li>');
  $('lSpeed').value = S.lspeed; sayLive(); draw(); if (first && !still) go();
};

const evName = ev => ev.ad || M.cats[ev.o.cat].ad;
// the event at a place: the one now or next, or the last one of the day
const evAt = p => { const l = [...live.evs, ...live.fests].filter(e => 'v:' + e.r.v.id === p).sort((a, b) => a.r.h - b.r.h); return l.find(e => lt < e.r.h + e.o.dur + .3) || l.at(-1); };
const evPlaces = () => [...new Set([...live.evs, ...live.fests].map(e => 'v:' + e.r.v.id))];
const seenAt = p => { const a = live.see.at[p]; if (!a) return 0; const i = Q.shown(lt), f = (lt - Q.T0) / Q.STEP - i, b = a[Math.min(i + 1, Q.STEPS - 1)]; return a[i] + (b - a[i]) * Math.max(0, Math.min(1, f)); };
const seenIn = p => Math.round((p === 'yemek' ? seenAt('yemek') + seenAt('kafe') : seenAt(p)) / live.K) * live.K;
// The buildings that light up for each place: the nearest outline; for the dorms every large building around
const shapes = () => outlines ||= (() => {
  const gap = (p, x, y) => { let m = 1e9, odd = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) { const dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], t = Math.max(0, Math.min(1, ((x - p[b]) * dx + (y - p[b + 1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - p[b] - t * dx, y - p[b + 1] - t * dy)); if ((p[a + 1] > y) !== (p[b + 1] > y) && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) odd = !odd; } return odd ? 0 : m; };
  const size = p => { let s = 0; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) s += p[b] * p[a + 1] - p[a] * p[b + 1]; return Math.abs(s / 2); }, big = MAP.buildings.filter(p => size(p) > 900), taken = new Set(), r = {};
  const at = [...M.faculties.map(f => [f.id, f]), ...E.HALLS.map(k => [k, M.hubs[k]]), ['kutup', M.hubs.kutup], ['cami', M.hubs.cami]].map(([id, o]) => { const [x, y] = E.xy(o); return { id, l: big.map(p => [gap(p, x, y), p]).sort((a, b) => a[0] - b[0]).slice(0, 6) }; }).sort((a, b) => a.l[0][0] - b.l[0][0]);
  for (const { id, l } of at) { const q = l.find(([d, p]) => d < 130 && !taken.has(p)); if (q) { taken.add(q[1]); r[id] = [q[1]]; } }
  for (const h of M.homes) if (h.lat) { const [x, y] = E.xy(h); r[h.id] = big.filter(p => !taken.has(p) && gap(p, x, y) < 110); }
  return r;
})();
const outline = p => shapes()[p] || [];

const drawLive = (w, h, r) => {
  const key = [w, h, r, view.x, view.y, view.k, C.campus].join();
  if (key !== backKey) { back ||= document.createElement('canvas'); if (back.width !== cv.width || back.height !== cv.height) { back.width = cv.width; back.height = cv.height; } const keep = g; g = back.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); ground(w, h); g = keep; backKey = key; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(r, 0, 0, r, 0, 0); g.lineJoin = g.lineCap = 'round'; boxes.length = 0; marks = [];
  const S2 = shapes(), top = S.lwho ? Math.max(200, ...Object.values(live.see.top)) : 4000;
  for (const p in S2) { const n = seenIn(p); if (n < 1) continue; g.globalAlpha = .1 + .62 * Math.sqrt(Math.min(1, n / top)); layer(S2[p], C.ink); } g.globalAlpha = 1;
  if (spot) layer(outline(spot), null, C.brick, 3);
  // everybody who is walking right now
  const legs = live.active(lt), dots = { ders: [], ara: [], ev: [], etkinlik: [] }, rest = [], size = Math.max(1.7, Math.min(5, 1.1 + 2.3 * view.k)); seen = [];
  for (const l of legs) { const [x, y] = Q.spot(l, lt), a = sx(x + l.g.dx), b = sy(y + l.g.dy); if (a < -9 || b < -9 || a > w + 9 || b > h + 9) continue; if (S.lwho && !mine(l.g)) rest.push([a, b]); else { dots[l.why].push([a, b]); seen.push([a, b, l.g]); } }
  const blobs = (list, q, fill) => { g.beginPath(); for (const [a, b] of list) { g.moveTo(a + q, b); g.arc(a, b, q, 0, 7); } g.fillStyle = fill; g.fill(); };
  if (rest.length) { g.globalAlpha = .28; blobs(rest, size * .8, C.soft); g.globalAlpha = 1; }
  for (const k of ['ders', 'ara', 'ev']) if (dots[k].length) blobs(dots[k], size, C['g-' + k]);
  if (dots.etkinlik.length) { blobs(dots.etkinlik, size * 1.5 + 1.2, C.campus); blobs(dots.etkinlik, size * 1.5, C['g-etkinlik']); }
  if (who) {                                      // the one student being followed
    const l = legs.find(q => q.g === who); if (l) { g.beginPath(); l.w.x.forEach((x, i) => g[i ? 'lineTo' : 'moveTo'](sx(x), sy(l.w.y[i]))); g.strokeStyle = C.brick; g.globalAlpha = .55; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
    const at = whereIs(who); if (at) { const x = sx(at[0]), y = sy(at[1]); dot(x, y, 7, l ? C['g-' + l.why] : C.ink); g.beginPath(); g.arc(x, y, 14, 0, 7); g.lineWidth = 3; g.strokeStyle = C.brick; g.stroke(); boxes.push([x - 16, y - 16, x + 16, y + 16]); }
  }
  for (const s of M.stops) { const [x, y] = E.xy(s), a = sx(x), b = sy(y); g.fillStyle = C.ink; g.strokeStyle = C.campus; g.lineWidth = 2; g.beginPath(); g.roundRect(a - 5, b - 5, 10, 10, 3); g.fill(); g.stroke(); marks.push({ x: a, y: b, t: s.ad, stop: s }); }
  for (const id of evPlaces()) { const ev = evAt(id), [vx, vy] = E.xy(ev.r.v), x = sx(vx), y = sy(vy), n = seenIn(id), q = 8 + Math.sqrt(n) * .55; dot(x, y, q, C['g-etkinlik']); boxes.push([x - q, y - q, x + q, y + q]); marks.push({ x, y, t: `${ev.r.v.ad}: ${num(n)} kişi`, place: id }); const t = `${evName(ev)} ${clock(ev.r.h)}${n >= 1 ? ': ' + num(n) : ''}`; g.font = '600 15px Inter, system-ui, sans-serif'; const half = g.measureText(t).width / 2 + 6, tx = x < 0 || x > w ? x : Math.max(half, Math.min(w - half, x)); [-q - 8, q + 20].some(d => tag(t, tx, y + d, C.ink, 15, 600)); }
  const few = view.k <= .32, big = ['muh', 'edb', 'tip', 'huk', 'spr', 'yemek', 'kutup', 'kiz', 'bati'];
  const list = [...M.homes.filter(o => o.lat).map(o => [o.id, o.ad.replace(/ \(.*/, ''), o]), ...M.faculties.map(f => [f.id, f.ad, f]), ...E.HALLS.map(k => [k, M.hubs[k].ad, M.hubs[k]]), ['kutup', 'Kütüphane', M.hubs.kutup]];
  for (const [id, t, o] of list) {                // name and how many are inside; the number moves with the clock
    const n = seenIn(id), [x, y] = E.xy(o), a = sx(x), b = sy(y); marks.push({ x: a, y: b, t: `${placeName(id)}: ${num(n)} kişi içeride`, place: id }); if (few && !big.includes(id) && id !== spot) continue;
    for (const d of [2, 26, -22]) { g.font = '500 13px Inter, system-ui, sans-serif'; if (!free(a, b + d + 15, Math.max(g.measureText(t).width, 34) + 4, 31)) continue; label(t, a, b + d, C.ink); if (n) label(num(n), a, b + d + 15, C.ink, 13, 600); break; }
  }
};
const whereIs = g => { const l = live.active(lt).find(q => q.g === g); if (l) { const p = Q.spot(l, lt); return [p[0] + g.dx, p[1] + g.dy]; } const s = g.stays.find(q => q.in <= lt && q.out > lt), p = s && (s.p.startsWith('v:') ? M.venues.find(v => v.id === s.p.slice(2)) : M.hubs[s.p] || [...M.faculties, ...M.homes].find(x => x.id === s.p)); return p?.lat ? E.xy(p) : null; };

/* what is happening now, in words */
const sayLive = () => {
  if (!live) return;
  const W = live.see.W, i = Q.shown(lt), n = k => W[k]?.[i] || 0, all = Object.keys(GOAL).reduce((a, k) => a + n(k), 0), sum = l => l.reduce((a, p) => a + seenAt(p), 0), name = S.lwho ? $('lwho').selectedOptions[0].text + ': ' : '';
  put('lTitle', `${clock(lt)}, ${name}${num(round(all))} öğrenci yolda`); const extra = evPlaces().reduce((a, p) => a + seenIn(p), 0), tempr = deg(live.c.temp(lt));
  put('lSub', `Fakültelerde ${num(round(sum(M.faculties.map(f => f.id))))}, yemekhane, kütüphane ve kafelerde ${num(round(sum([...E.HALLS, 'kutup', 'kafe'])))}, yurtlarda ${num(round(sum(['kiz', 'bati'])))} öğrenci var.${extra >= 1 ? ` ${live.evs.length + live.fests.length > 1 ? 'Etkinliklerde' : 'Etkinlikte'} ${num(extra)} kişi.` : ''} Hava ${tempr} °C.`);
  for (const k in GOAL) $('n-' + k).textContent = num(round(n(k)));
  $('lTime').value = Math.round(lt * 60); $('lTime').setAttribute('aria-valuetext', clock(lt)); $('lOut').textContent = clock(lt); liveCard(); lineUp();
};
const lineUp = () => {                             // walkers through the day, in the colours of the dots
  const c = $('lBand'), w = c.clientWidth; if (!w) return; const pad = 8, X = t => pad + (t - Q.T0) / (Q.T1 - Q.T0) * (w - 2 * pad), key = [liveKey, S.lwho, w, C.campus].join(); $('lCur').style.left = X(lt) + 'px'; if (key === band2) return; band2 = key;
  const [x] = setup('lBand', 74), W = live.see.W, ks = Object.keys(GOAL), tot = i => ks.reduce((a, k) => a + (W[k]?.[i] || 0), 0), mx = Math.max(200, ...Array.from({ length: Q.STEPS }, (_, i) => tot(i))), H = 56, low = new Float64Array(Q.STEPS), at = i => X(Q.T0 + i * Q.STEP);
  for (const k of ks) { const d = W[k]; if (!d) continue; x.beginPath(); for (let i = 0; i < Q.STEPS; i++) x.lineTo(at(i), H - (low[i] + d[i]) / mx * (H - 4)); for (let i = Q.STEPS - 1; i >= 0; i--) x.lineTo(at(i), H - low[i] / mx * (H - 4)); x.fillStyle = C['g-' + k]; x.fill(); for (let i = 0; i < Q.STEPS; i++) low[i] += d[i]; }
  x.font = '13px Inter, system-ui, sans-serif'; x.fillStyle = C.soft; x.textAlign = 'center'; for (let t = 8; t < 24; t += w > 420 ? 2 : 4) x.fillText(clock(t), X(t), 72);
};
const bars = (list, tot) => { const m = Math.max(1, ...list.map(q => q[1])); return list.map(([t, n]) => `<div class="bar"><span>${esc(t)}</span><span><i style="width:${n / m * 100}%"></i></span><span>${num(tot ? round(n) : n)}</span></div>`).join(''); };
const group = (l, f) => { const m = new Map(); for (const g of l) { const k = f(g); if (k != null) m.set(k, (m.get(k) || 0) + live.K); } return [...m].sort((a, b) => b[1] - a[1]); };
const liveCard = () => {
  $('lCard').hidden = !spot && !who; if ($('lCard').hidden) return;
  if (who) {
    const g = who, T = M.types[g.type]; put('lName', yearOf(g.s));
    const row = (s, i) => { const l = live.legs.find(q => q.g === g && Math.abs(q.t0 - s.out) < 1e-9), stop = l && M.stops.find(q => q.id === l.a || q.id === l.b), now = s.in <= lt && s.out > lt;
      const t = s.e ? esc(s.e.ad) : s.why === 'ders' ? `${E.examOf(g.s, live.c) ? 'Sınav' : 'Ders'}, ${esc(placeName(s.p))}` : s.p === 'sehir' ? g.home === 'sehir' ? 'Şehirde, evde' : 'Şehirde' : s.why === 'etkinlik' ? `<b>${esc(evName(g.ev))}</b>, ${esc(placeName(s.p))}` : esc(placeName(s.p));
      return `<li ${now ? 'aria-current="true"' : ''}><span>${i ? clock(s.in) : ''}</span><span>${t}${l ? `<small>${clock(l.t0)} ${stop?.id === l.a ? stop.ad : 'çıkış'}, ${Math.max(1, Math.round((l.t1 - l.t0) * 60))} dakika yürüyüş${stop?.id === l.b ? `, ${stop.ad}` : ''}</small>` : ''}</span></li>`; };
    put('lBody', `<p class="s">${T.ad} tipi: ${T.not.toLocaleLowerCase('tr')}. Bu nokta onun gibi ${live.K} öğrenci.</p><ol class="day">${g.stays.map(row).join('')}</ol>`); return;
  }
  const p = spot, l = [...live.inside(p, lt), ...(p === 'yemek' ? live.inside('kafe', lt) : [])].filter(mine), n = seenIn(p); put('lName', p.startsWith('v:') ? `${esc(evName(evAt(p)))}, ${esc(placeName(p))}` : esc(placeName(p)));
  let html = `<p><span class="big">${num(n)}</span> kişi içeride</p>`;
  if (p.startsWith('v:')) { const ev = evAt(p), come = live.legs.filter(q => q.b === p && (ev.fest || q.g.ev === ev) && mine(q.g)).map(q => q.a), c = f => come.filter(f).length * live.K; html += `<p>Gelenlerin ${num(c(a => a === 'kiz' || a === 'bati'))} kadarı yurttan yürüyor, ${num(c(a => M.stops.some(s => s.id === a)))} kadarı duraktan, ${num(c(a => M.faculties.some(f => f.id === a) || M.hubs[a]))} kadarı dersten ya da kampüsten geliyor.</p>`; const e = live.agents.filter(g => (ev.fest ? g.items.some(x => x.e === ev.fest) : g.ev === ev) && mine(g)); html += `<h3>Hangi öğrenci tipleri?</h3>${bars(group(e, g => M.types[g.type].ad).slice(0, 5))}<h3>Hangi fakülteler?</h3>${bars(group(e, g => g.s.fac.ad).slice(0, 5))}`; }
  else if (M.faculties.some(f => f.id === p)) {
    const cls = new Map(); let idle = 0; for (const g of l) { const s = g.stays.find(q => q.p === p && q.in <= lt && q.out > lt); if (s.why === 'ders' && s.a - .3 <= lt && s.b >= lt) { const k = `${yearOf(g.s)}|${clock(s.a)} - ${clock(s.b)}`; cls.set(k, (cls.get(k) || 0) + live.K); } else idle += live.K; }
    const top = [...cls].sort((a, b) => b[1] - a[1]); html += top.length ? `<h3>Şimdi hangi ${live.c.exam || live.c.vize?.[p] ? 'sınavlar' : 'dersler'} var?</h3>${top.slice(0, 5).map(([k, m]) => { const [a, b] = k.split('|'); return `<div class="cls"><span>${esc(a.replace(placeName(p) + ' ', ''))}</span><span>${b}</span><b>${num(m)}</b></div>`; }).join('')}${top.length > 5 ? `<p class="s" style="margin-top:6px">Ve ${top.length - 5} sınıf daha.</p>` : ''}` : ''; if (idle) html += `<p style="margin-top:8px">${num(idle)} öğrenci ${live.c.exam ? 'bekliyor' : 'ders arasında'} ya da çıkmak üzere.</p>`;
    if (n) html += `<h3>Hangi öğrenci tipleri?</h3>${bars(group(l, g => M.types[g.type].ad).slice(0, 4))}`;
  } else if (n) html += `<h3>Hangi fakülteler?</h3>${bars(group(l, g => g.s.fac.ad).slice(0, 5))}`;
  put('lBody', html);
};

/* clock and controls */
const pause = () => { cancelAnimationFrame(going); going = 0; $('lPlay').textContent = 'Oynat'; };
const frame = now => {
  const dt = Math.min(.1, (now - lastFrame) / 1000), i = Q.shown(lt), few = Object.values(live.see.all).length && live.see.all[i] < 100; lastFrame = now;
  lt += dt * S.lspeed / 60 * (few ? 5 : 1); if (lt >= Q.T1 - .02) { lt = Q.T1 - .02; pause(); } else going = requestAnimationFrame(frame);      // quiet hours pass faster
  if (who && !loose) { const p = whereIs(who); if (p) { view.x += (p[0] - view.x) * Math.min(1, dt * 3); view.y += (p[1] - view.y) * Math.min(1, dt * 3); } }
  draw(); if (now - said > 200 || !going) { said = now; sayLive(); }
};
const go = () => { if (going || !live) return; if (lt >= Q.T1 - .05) lt = Q.T0; lastFrame = performance.now(); $('lPlay').textContent = 'Durdur'; going = requestAnimationFrame(frame); };
const jump = t => { lt = Math.max(Q.T0, Math.min(Q.T1 - .02, t)); draw(); sayLive(); };
const follow = g => { who = g; loose = false; view.set = 2; spot = null; if (view.k < .75) view.k = .75; const p = whereIs(g); if (p) [view.x, view.y] = p; sayLive(); draw(); };
const pickLive = (x, y) => {
  const d = seen.map(q => [Math.hypot(q[0] - x, q[1] - y), q[2]]).sort((a, b) => a[0] - b[0])[0], m = near(x, y, q => q.place, 26); if (d && d[0] < 9 && (!m || d[0] < Math.hypot(m.x - x, m.y - y))) return follow(d[1]);
  const wx = (x - cv.clientWidth / 2) / view.k + view.x, wy = (y - cv.clientHeight / 2) / view.k + view.y, inside = p => { let r = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if ((p[a + 1] > wy) !== (p[b + 1] > wy) && wx < (p[b] - p[a]) * (wy - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) r = !r; return r; };
  const hit = m?.place || Object.keys(shapes()).find(p => outline(p).some(inside)); if (!hit) return; spot = hit; who = null; sayLive(); draw();
};
$('lPlay').onclick = () => going ? pause() : go();
$('lTime').oninput = e => { pause(); jump(+e.target.value / 60); };
$('lSpeed').onchange = e => { S.lspeed = +e.target.value; save(); };
const scrub = e => { const w = $('lBand').clientWidth; pause(); jump(Q.T0 + (e.offsetX - 8) / (w - 16) * (Q.T1 - Q.T0)); };
$('lBand').onpointerdown = e => { $('lBand').setPointerCapture(e.pointerId); scrub(e); }; $('lBand').onpointermove = e => { if (e.buttons) scrub(e); };
$('lDays').onclick = async e => { const b = e.target.closest('button'), me = job; if (!b) return; const s = SCENES[b.dataset.i]; if (!s[1]) await theWeek(); if (me !== job) return; S.ldate = s[1] || busyDay(); S.lkar = s[2]; if (!s[1]) S.lcat = ''; fill(); run(); };
$('lMoments').onclick = e => { const b = e.target.closest('button'); if (!b) return; jump(+b.dataset.t - .12); if (!still) go(); if (innerWidth <= 900) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
$('lShut').onclick = () => { spot = who = null; sayLive(); draw(); };
// a random student with a full day; every other time somebody who goes to the event
$('lAny').onclick = () => { const l = live.agents.filter(g => mine(g) && g.stays.length > 2), long = l.filter(g => g.stays.length > 4), from = long.length ? long : l; if (!from.length) return; const e = from.filter(g => g.ev), pick = e.length && Math.random() < .5 ? e : from, g = pick[Math.random() * pick.length | 0]; lt = Math.max(Q.T0, g.stays[0].out - .03); follow(g); if (!still) go(); if (innerWidth <= 900) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
// Watch an event from another tab, starting before people set off
const openLive = (o, date, h, v, kar) => { S.ldate = date; S.lcat = o.cat; S.lh = h; S.lv = v; S.lkar = !!kar; S.lopt = Object.fromEntries(['cat2', 'target', 'dur', 'promo', 'paid', 'credit', 'self'].filter(k => o[k]).map(k => [k, o[k]])); lt = Math.max(Q.T0, h - 1.25); aim = 'v:' + v; who = null; fill(); show('canli'); scrollTo(0, 0); try { history.replaceState(null, '', '#canli'); } catch {} };

/* ---------- student types ---------- */
const cell = v => `background:${shade(v)};color:${v > .92 ? 'light-dark(#fff,#06201f)' : v > .77 ? 'light-dark(#122221,#06201f)' : 'inherit'}`;
const showTypes = () => {
  const head = `<thead><tr><th></th>${E.CATS.map(c => `<th>${M.cats[c].ad}</th>`).join('')}</tr></thead>`;
  if (!$('types').rows.length) $('types').innerHTML = head + '<tbody>' + E.TYPES.map(t => `<tr><th class="name">${M.types[t].ad}<br><small>${M.types[t].not}</small></th>${E.CATS.map(c => `<td><input type="number" min="0" max="100" id="i-${t}-${c}" data-k="${t}.${c}" aria-label="${M.types[t].ad}, ${M.cats[c].ad}"></td>`).join('')}</tr>`).join('') + '</tbody>';
  for (const i of $('types').querySelectorAll('input')) { const [t, c] = i.dataset.k.split('.'), v = M.types[t].ilgi[c]; if (document.activeElement !== i) i.value = v; i.style.cssText = cell(v / 100); }
  $('facs').innerHTML = head + '<tbody>' + M.faculties.map(f => `<tr><th class="name">${f.ad}</th>${E.CATS.map(c => { const v = E.interest(f, c); return `<td><div style="${cell(Math.max(0, (v - 10) / 70))}">${Math.round(v)}</div></td>`; }).join('')}</tr>`).join('') + '</tbody>';
};
$('types').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S.ilgi[k] = Math.max(0, Math.min(100, +e.target.value || 0)); applyState(); showTypes(); save(); });

/* ---------- shared week ---------- */
const runWeek = async () => {
  const me = job; let first = false; if (!week?.checked || weekId() !== weekKey) {
    first = true; $('wTitle').textContent = 'Hesaplanıyor'; const W = await theWeek(); if (me !== job) return;
    if (!W.checked) { const mid = await Pool.run('trustWeek', [W.raw]); if (me !== job) return; W.mid = mid; if (W.rows.length > 1 && W.joint - W.solo >= 5) W.sure = mid; W.checked = true; }
  }
  showWeek(); checkWeek(); if (first) { const box = $('wk').parentNode; box.scrollLeft = box.scrollWidth * .46; }      // on a phone, open on the afternoon
};
// The lengths first: the worker that has just made the plan knows the places
const checkWeek = () => {
  const W = week, k = S.wview, key = k + S.wstaff, l = W.rows.filter(r => r[k]), again = f => { if (week === W && S.tab === 'hafta') f(); };
  if (!W.len && !W.asked && W.rows.some(r => r.joint)) { W.asked = 1; Pool.run('weekLengths', [W.raw], 'week').then(z => { W.len = z || { list: [] }; again(showLengths); }); }
  Pool.fresh('check'); if (l.length && !W.promo?.[key]) Pool.run('safeStands', [l.map(r => ({ o: r.o, r: r[k] })), { staff: +S.wstaff }], 'check').then(z => { W.promo[key] = z; again(showWeek); });
};
const targetName = t => [...targets, ...deptT].find(x => x[0] === t)?.[1] || '', slotName = r => `${dayName(r.date)} ${clock(r.h)}`;
const howName = k => k === M.rival.saat ? 'aynı saatte' : k === M.rival.gun ? 'aynı gün' : 'bir gün arayla', tight = (r, m) => r.how >= M.rival.gun && m.lost >= 10;
const showWeek = () => {
  // every number is the middle one of the trials, as in the other tabs
  const W = week, k = S.wview, rows = W.rows, at = (i, q) => rows[i][q] ? Math.min(rows[i][q].cap, round(W.mid[q].rows[i].n)) : 0, total = q => round(rows.reduce((s, _, i) => s + at(i, q), 0)), a = total('joint'), b = total('solo'), lost = q => round(W.mid[q].cost), worst = Math.max(0, ...rows.map((r, i) => at(i, 'solo') ? 1 - at(i, 'joint') / at(i, 'solo') : 0)), t = W.sure, gain = t ? a - b : 0;   // the headline is the typical gain of the confidence check, not the best case
  $('wTitle').textContent = !rows.length ? 'Listeye etkinlik ekleyin' : gain > 0 ? `Birlikte planlayınca yaklaşık ${num(gain)} kişi daha geliyor` : 'Bu hafta ayrı planlar da iyi, birlikte planlamak fark yaratmıyor';
  $('wText').textContent = rows.length > 1 ? `Aynı haftadaki etkinlikler aynı öğrencileri paylaşır. Kulüpler ayrı ayrı planlayınca çakışmalar ${num(lost('solo'))} kişiye mal oluyor, birlikte planlayınca ${num(lost('joint'))} kişiye. ${worst > .01 ? `Ortak planda bir kulübün kendi planına göre en büyük kaybı %${Math.round(worst * 100)}.` : 'Ortak planda hiçbir kulüp kendi planına göre kişi kaybetmiyor.'} Öteki sekmeler de bu planı bilir ve buradaki salonları dolu sayar.` : 'En az iki etkinlik olunca birlikte planlamanın farkı görünür.';
  $('wTrust').innerHTML = t ? `<b>${t.ok >= .85 * t.kez ? 'Sağlam sonuç.' : t.ok >= .7 * t.kez ? 'Oldukça sağlam.' : 'Belirsiz sonuç.'}</b> Tahminleri değiştirdiğimiz ${t.kez} denemeden ${t.ok} tanesinde ortak plan daha çok kişi getirdi. Kazanç ortalarda ${num(gain)} kişi, çoğunda ${num(round(t.low))} ile ${num(round(t.high))} arası.` : '';
  $('wTiles').innerHTML = [['joint', a, 'Birlikte planlanırsa'], ['solo', b, 'Her kulüp kendi en iyi saatini seçerse']].map(([v, n, t]) => `<button data-view="${v}" aria-pressed="${k === v}"><span class="big">${num(n)}</span> kişi<br>${t}</button>`).join('');
  { const all = [0, 1, 2, 3, 4].map(d => E.sitting(E.day(E.addDays(S.wfrom, d)), 'all')).sort((x, y) => y.share - x.share)[0]; $('wVize').textContent = all.facs.length ? `Vize haftasında: ${facNames(all.facs).replace(/&amp;/g, '&')} (öğrencilerin %${Math.round(all.share * 100)} kadarı).` : ''; const due = [0, 1, 2, 3, 4].map(d => E.dues(E.day(E.addDays(S.wfrom, d)), 'all')).sort((x, y) => y.share - x.share)[0]; if (due.share > .02) $('wVize').textContent += ` Proje teslimi yakın: ${facNames(due.facs).replace(/&amp;/g, '&')}.`; }
  $('wIyi').textContent = (l => l.length ? `Bu haftaya denk gelen günler: ${l.map(e => `${e.ad} (${dayName(e.date)})`).join(', ')}.` : '')(goodDays(S.wfrom, 7, rows.map(r => r.o.cat)));
  const span = 14, pos = (h, d) => `left:${(h - 9) / span * 100}%;width:${d / span * 100}%`;
  $('wk').innerHTML = `<div class="wkd"><span></span><div class="hrs">${[9, 12, 15, 18, 21].map(h => `<i style="left:${(h - 9) / span * 100}%">${clock(h)}</i>`).join('')}</div></div>` + W.cs.map(c => {
    const list = [...rows.map((r, i) => ({ r, i })).filter(({ r }) => r[k]?.date === c.date).map(({ r, i }) => ({ h: r[k].h, d: r[k].dur, r: r[k], o: r.o, i })), ...c.ext.filter(e => e.cat).map(e => ({ h: e.at, d: e.len, e })), ...E.fest(c).map(e => ({ h: e.at, d: e.len, e }))].sort((x, y) => x.h - y.h), ends = [];
    for (const x of list) { let l = ends.findIndex(t => t <= x.h); if (l < 0) l = ends.length; ends[l] = x.h + x.d; x.l = l; }
    return `<div class="wkd"><span>${dayName(c.date)}</span><div style="height:${Math.max(1, ends.length) * 48 + 6}px">${list.map(x => { const t = x.e ? [x.e.ad, x.e.yer ? hallName(x.e.yer) : 'Kampüs dışı'] : [x.o.ad, `${num(at(x.i, k))} kişi, ${x.r.v.ad}`]; return `<div class="wkb ${x.e ? 'out' : tight(x.r, W.mid[k].rows[x.i]) ? 'hot' : ''}" style="${pos(x.h, Math.min(x.d, 23 - x.h))};top:${x.l * 48 + 4}px" title="${esc(t[0])}, ${clock(x.h)}: ${esc(t[1])}"><b>${esc(t[0])}</b><small>${esc(t[1])}</small></div>`; }).join('')}</div></div>`;
  }).join('');
  const idx = rows.map((r, i) => r[k] ? i : -1).filter(i => i >= 0), key = k + S.wstaff, P = (W.promo ||= {})[key], plus = i => P?.extra[idx.indexOf(i)] || 0, names = f => idx.filter((_, j) => f(j)).map(i => rows[i].o.ad), full = P ? names(j => P.full[j] || P.often[j] >= RARE && !P.extra[j]) : [];
  const Z = P?.sure;
  showLengths();
  $('wsTitle').textContent = !P ? 'Haftanın stantları' : P.stands.length ? `Stantlarla yaklaşık ${num(round(Z.half))} kişi daha gelir` : 'Bu hafta stant kurmaya değmez';
  $('wsSure').textContent = !P ? idx.length ? 'Stantlar farklı tahminlerle deneniyor.' : '' : P.stands.length ? `Tahminleri değiştirdiğimiz ${Z.kez} denemede kazanç çoğunda ${num(round(Z.low))} ile ${num(round(Z.high))} kişi arası; ${Z.ok} tanesinde stantlar harcanan saate değdi.` : '';
  $('wsText').textContent = !P ? '' : P.stands.length ? `Tek stant var ve günde en çok 3 saat açık. Yalnızca en az ${M.stant.enAz} kişi getiren ve denemelerin en az %${Math.round(M.stant.guven * 100)} kadarında emeğe değen stantlar burada. Aynı öğrenciler iki kez sayılmaz. Toplam ${num(P.hours)} görevli saati.${full.length ? ` Salonu sık sık kendiliğinden dolduğu için stant ayrılmayan: ${full.join(', ')}.` : ''}` : full.length && full.length === idx.length ? 'Bütün salonlar sık sık kendiliğinden doluyor.' : `Hiçbir stant en az ${M.stant.enAz} kişi getirip harcanan saate değmiyor.`;
  $('wStands').innerHTML = (P?.stands || []).map(s => `<li><div><b>${dayName(s.date)}</b> ${clock(s.from)} - ${clock(s.to)}</div><div>${esc(s.ad)}<small>${s.p} görevli${s.kim.length > 1 ? `, en çok ${listed(s.kim.slice(0, 2).map(q => esc(q[0])))} öğrencileri` : ''}</small></div><div><b>${esc(rows[idx[s.e]].o.ad)}</b></div><div class="n"><b>+${num(s.extra)}</b></div></li>`).join('');
  $('wList').innerHTML = rows.map((r, i) => {
    const x = r[k], y = r.solo, j = r.joint, moved = y && j && (y.date !== j.date || y.h !== j.h || y.v !== j.v), diff = y && j ? at(i, 'joint') - at(i, 'solo') : 0, L = W.mid[k].rows[i].lost, Ly = W.mid.solo.rows[i].lost, pin = r.o.fixed && x && r.o.fixed.date === x.date && r.o.fixed.h === x.h && r.o.fixed.v === x.v.id;
    const fight = z => `${esc(rows[z.rival].o.ad)} ile ${howName(z.how)}`, why = !x ? '' : k === 'solo' ? L >= 5 ? `${fight(x)}: yaklaşık ${num(round(L))} kişi ona gidiyor.` : 'Başka etkinlikle yarışmıyor.' : pin ? 'Yeri siz sabitlediniz.' : !moved ? 'Kulübün kendi seçtiği yer ve saat aynı kaldı.' : `Kendi seçimi ${slotName(y)}, ${esc(y.v.ad)} idi${Ly >= 5 ? `; ${fight(y)}, yaklaşık ${num(round(Ly))} kişi kaybediyordu` : ''}.`, st = x && plus(i) >= 1 ? ` Stantlarla yaklaşık ${num(plus(i))} kişi daha gelir.` : '', few = x && at(i, k) < M.kitle.az ? ` ${FEW}, daha geniş duyurun.` : '';
    return `<li><div><b>${esc(r.o.ad)}</b><small>${M.cats[r.o.cat].ad}, ${esc(targetName(r.o.target))}, ${String(r.o.dur).replace('.', ',')} saat</small></div><div>${x ? `<b>${slotName(x)}</b> ${esc(x.v.ad)}<small>${why}${st}${few}</small>` : '<b>Uygun yer yok</b><small>Süreyi kısaltın ya da başka bir hafta seçin.</small>'}</div><div class="n"><span class="big">${num(at(i, k))}</span><small>${k === 'joint' && diff ? (diff > 0 ? '+' : '−') + num(Math.abs(diff)) : ''}</small></div><div class="act"><button class="btn" data-pin="${i}" aria-pressed="${!!pin}" ${x ? '' : 'disabled'}>${pin ? 'Sabit' : 'Sabitle'}</button><button class="btn" data-del="${i}" aria-label="${esc(r.o.ad)}: sil">Sil</button></div></li>`;
  }).join('');
};
// Would another length of one event help the whole week?
const showLengths = () => {
  const W = week, z = W.len, full = (x, n) => Math.min(x.cap, round(n)), sum = (w, n) => round(w.rows.reduce((t, r, i) => t + (r.joint ? full(r.joint, n[i]) : 0), 0)), cut = S.clubs.map((c, i) => ({ c, i })).filter(({ c }) => c.eski), go = z?.list.filter(l => l.go) || [], moves = l => l.week.rows.filter((r, i) => { const a = r.joint, b = W.rows[i].joint; return i !== l.i && a && b && (a.date !== b.date || a.h !== b.h || a.v !== b.v); }).length;
  $('wlBox').hidden = !W.rows.some(r => r.joint); if ($('wlBox').hidden) return;
  $('wlTitle').textContent = !z ? 'Etkinlikler ne kadar sürmeli?' : go.length ? `${W.rows[go[0].i].o.ad}: ${hoursText(go[0].dur)} daha iyi` : 'Etkinliklerin süresi uygun';
  $('wlText').textContent = !z ? 'Her etkinlik için başka süreler deneniyor.' : go.length ? `Süre değişince etkinlik daha iyi bir saate sığabilir. ${go.length > 1 ? 'Her satır tek başına hesaplandı, kazançlar toplanmaz. ' : ''}Kısa programın ilgiyi azalttığını da saydık. Kararı kulübe sorun.` : z.tried ? 'Başka bir süre bu haftaya belirgin biçimde daha çok kişi getirmiyor.' : 'Bu etkinliklerin süresi değişince fark olmaz.';
  $('wLens').innerHTML = cut.map(({ c, i }) => `<li><div><b>${esc(c.ad)}</b><small>${hoursText(c.eski.dur)} yerine ${hoursText(c.dur)}</small></div><div>Süreyi siz değiştirdiniz.</div><div class="n"></div><div class="act"><button class="btn" data-undo="${i}">Geri al</button></div></li>`).join('') + go.map(l => {
    const o = W.rows[l.i].o, x = l.week.rows[l.i].joint, m = moves(l);
    return `<li><div><b>${esc(o.ad)}</b><small>${hoursText(l.was)} yerine ${hoursText(l.dur)}</small></div><div><b>${slotName(x)}</b> ${esc(x.v.ad)}<small>Bu etkinliğe yaklaşık ${num(full(W.rows[l.i].joint, z.now[l.i]))} yerine ${num(full(x, l.rows[l.i]))} kişi, bütün haftaya ${num(sum(W, z.now))} yerine ${num(sum(l.week, l.rows))} kişi gelir. ${z.kez} denemenin ${l.ok} tanesinde hafta kazandı.${m ? ` ${m} etkinliğin daha yeri ya da saati değişir.` : ' Öteki etkinlikler yerinde kalır.'}</small></div><div class="n"><span class="big">+${num(round(l.gain[0]))}</span></div><div class="act"><button class="btn" data-len="${z.list.indexOf(l)}">Dene</button></div></li>`;
  }).join('');
};
$('wLens').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const at = w => Object.fromEntries(w.rows.filter(r => r.joint).map(({ o, joint: j }) => [o.id, { date: j.date, h: j.h, v: j.v.id }]));
  if (b.dataset.undo) { const c = S.clubs[+b.dataset.undo]; c.dur = c.eski.dur; if (S.slots.at && c.eski.at) S.slots.at[c.id] = c.eski.at; delete c.eski; }
  else { const l = week.len.list[+b.dataset.len], c = S.clubs[l.i]; c.eski ||= { dur: c.dur, at: S.slots.at?.[c.id] }; c.dur = l.dur; if (c.dur === c.eski.dur) delete c.eski; S.slots = { from: S.wfrom, at: at(l.week) }; }
  run(); $('wTitle').scrollIntoView({ block: 'nearest' });
};
$('wTiles').onclick = e => { const b = e.target.closest('button'); if (b) { S.wview = b.dataset.view; showWeek(); checkWeek(); save(); } };
$('wList').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.del) S.clubs.splice(+b.dataset.del, 1); else { const i = +b.dataset.pin, x = week.rows[i][S.wview], c = S.clubs[i]; if (b.getAttribute('aria-pressed') === 'true') delete c.fixed; else c.fixed = { date: x.date, h: x.h, v: x.v.id }; }
  run();
};
$('wAdd').addEventListener('submit', e => {
  e.preventDefault(); if (S.clubs.length >= 12) { $('wNote').textContent = 'En çok 12 etkinlik eklenebilir. Önce birini silin.'; return; }
  $('wNote').textContent = ''; S.clubs.push({ id: 'u' + Date.now(), ad: $('wAd').value.trim() || M.cats[$('wCat').value].ad, cat: $('wCat').value, target: $('wTarget').value, dur: +$('wDur').value, promo: $('wPromo').value }); $('wAd').value = ''; run();
});
$('wReset').onclick = () => { S.clubs = M.clubs.map(c => ({ ...c })); S.slots = {}; weekKey = ''; weekWait = null; $('wNote').textContent = ''; run(); };

/* ---------- timetables ---------- */
const FROM_MUH = 'Mühendislik Fakültesi\'nin yayımladığı haftalık programlar. Bu yılın programları henüz eklenmedi; her bölüm için ulaşılabilen en yeni yıl kullanılıyor. Bağlantılar dosyanın web arşivindeki kopyasını açar. Bölümlere düşen öğrenci sayısı tahmindir.';
const LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'], pct = v => '%' + Math.round(v * 100);
const showClasses = () => {
  const L = E.classLoad(S.dtarget, S.dterm), src = globalThis.TIMETABLE_SOURCES || [], muh = S.dtarget.startsWith('muh'), dept = muh ? S.dtarget.slice(4) : '', all = S.dtarget === 'all', away = muh ? 'çevrim içi' : all ? 'çevrim içi ya da kampüs dışında' : 'kampüs dışında';
  const work = L.flatMap((r, d) => r.filter(c => c.h >= 9 && c.h < 18).map(c => ({ ...c, d, all: c.here + c.online }))), low = work.reduce((a, b) => b.all < a.all ? b : a), high = work.reduce((a, b) => b.all > a.all ? b : a);
  $('dTitle').textContent = `En az ders ${LONG[low.d]} ${clock(low.h)}, en çok ders ${LONG[high.d]} ${clock(high.h)}`;
  $('dText').textContent = `${LONG[low.d]} ${clock(low.h)}: öğrencilerin ${pct(low.all)} kadarı derste. ${LONG[high.d]} ${clock(high.h)}: ${pct(high.all)} kadarı. 09:00 ile 18:00 arasına bakıldı. Kutudaki sayı derste olanların yüzdesi, ${muh ? 'çevrim içi dersler' : all ? 'çevrim içi dersler ve kampüs dışındaki uygulamalar' : 'kampüs dışındaki uygulamalar'} dahil.`;
  $('dNote').hidden = muh; $('dNote').innerHTML = all ? `Mühendislik programları fakültenin yayımladıkları, öteki ${M.faculties.length - 1} birimin haftası <b>tahmin</b>.` : '<b>Tahmin.</b> Programın aslı elimizde yok; hafta, bölümün türüne göre olası biçimde kuruldu.';
  $('dGrid').innerHTML = `<thead><tr><th></th>${L[0].map(c => `<th style="text-align:center">${clock(c.h)}</th>`).join('')}</tr></thead><tbody>` + L.map((r, d) => `<tr><th class="name" style="min-width:6em">${LONG[d]}</th>${r.map(c => { const v = c.here + c.online; return `<td title="${LONG[d]} ${clock(c.h)}: binada ${pct(c.here)}, ${away} ${pct(c.online)}"><div style="${cell(Math.min(1, v / .8))}">${Math.round(v * 100)}</div></td>`; }).join('')}</tr>`).join('') + '</tbody>';
  const only = (d, t) => { const y = new Set(TIMETABLE.filter(r => !r.fac && r.dept === d && r.term === t).map(r => r.year)); return y.size === 1 ? ' (yalnızca 1. sınıf)' : ''; };
  const link = (d, t) => src.filter(x => !x.fac && x.dept === d && x.term === t).map(x => `<a href="${esc(x.url)}">${esc(x.donem)}</a>${only(d, t)}`).join(', ') || 'yok, tahmin';
  $('dFrom').innerHTML = muh ? FROM_MUH : `${all ? '' : 'Bu hafta tahmin. '}Ders, laboratuvar, stüdyo, klinik ve uygulama günlerinin sayısı bölümün türüne göre seçildi. Günler ve saatler gerçek programdan farklı olabilir; sağlamlık denemesinde her seferinde yeniden kurulur.${M.ders.sayfa[S.dtarget] ? ` <a href="${M.ders.sayfa[S.dtarget]}">Resmi program sayfası</a>` : ''}`;
  if (!muh) { $('dSrc').innerHTML = `<thead><tr><th>Sınıf</th><th>Haftada binada</th><th>${away[0].toLocaleUpperCase('tr') + away.slice(1)}</th></tr></thead><tbody>${E.classYears(S.dtarget, S.dterm).map(q => `<tr><th class="name">${q.year}. sınıf</th><td style="text-align:left">${num(Math.round(q.here))} saat</td><td style="text-align:left">${q.away < .5 ? 'yok' : num(Math.round(q.away)) + ' saat'}</td></tr>`).join('')}</tbody>`; return; }
  $('dSrc').innerHTML = `<thead><tr><th>Bölüm</th><th>Güz programı</th><th>Bahar programı</th></tr></thead><tbody>${depts.filter(d => !dept || d === dept).map(d => `<tr><th class="name">${esc(d)}</th><td style="text-align:left">${link(d, 'guz')}</td><td style="text-align:left">${link(d, 'bahar')}</td></tr>`).join('')}</tbody>`;
};

/* ---------- calendar ---------- */
const FROM = '2026-12-28', LEN = 185;
const showYear = () => {
  const [x, w] = setup('year', 260), v = [...Array(LEN).keys()].map(i => E.campusCount(E.addDays(FROM, i))), mx = Math.ceil(Math.max(...v) / 5000) * 5000, lines = [1, 2, 3, 4, 5].map(n => n * 10000).filter(n => n <= mx), L = 52, X = i => L + i / LEN * (w - L), Y = n => 222 - n / mx * 180;
  x.font = '13px Inter, system-ui, sans-serif';
  for (const n of lines) { x.strokeStyle = css('--line'); x.beginPath(); x.moveTo(L, Y(n)); x.lineTo(w, Y(n)); x.stroke(); }
  x.fillStyle = C.teal; x.beginPath(); x.moveTo(L, Y(0)); v.forEach((n, i) => { x.lineTo(X(i), Y(n)); x.lineTo(X(i + 1), Y(n)); }); x.lineTo(w, Y(0)); x.fill();
  x.fillStyle = C.soft; for (const n of lines) x.fillText(num(n), 0, Y(n) + 5);
  v.forEach((_, i) => { const d = E.parse(E.addDays(FROM, i)); if (d.getUTCDate() === 1) { x.fillText(MON[d.getUTCMonth()], X(i), 240); } });
  const at = (d, t, y) => { const i = E.dayDiff(FROM, d), px = X(i), tw = x.measureText(t).width; x.fillStyle = C.ink; x.fillText(t, Math.max(0, Math.min(w - tw, px - tw / 2)), y); };
  if (w > 640) { at('2027-01-11', 'Final', 34); at('2027-01-31', 'Yarıyıl tatili', 150); at('2027-03-10', 'Ramazan Bayramı', 34); at('2027-05-17', 'Kurban Bayramı', 34); at('2027-06-06', 'Final', 34); }
  $('yearTitle').textContent = `Yarıyıl tatilinde Erzurum'da ${num(round(E.campusCount('2027-02-02') / 100) * 100)}, ders döneminde ${num(round(E.campusCount('2027-03-24') / 100) * 100)} öğrenci var`;
};
const weekName = d => `${dayName(d).slice(4)} - ${dayName(E.addDays(d, 6)).slice(4)}`;
const showWeeks = k => {
  const { box, ad, none } = WEEKS[k];
  $(box).innerHTML = M.faculties.map(f => { const l = M[k].hafta[f.id], kurul = k === 'vize' && M.vize.kurul.includes(f.id); return `<div class="ev viz"><span style="color:var(--ink)">${esc(f.ad)}${kurul ? '<small>Kurul sınavları</small>' : ''}</span><span>${l.map((d, i) => { const mine = S[k][f.id]?.[i] != null, name = `${esc(f.ad)}: ${kurul ? `${i + 1}. kurul sınavı` : l.length > 1 ? `${i + 1}. ${ad}` : ad}`; return `<select data-fac="${f.id}" data-i="${i}" aria-label="${name}">${none ? `<option value="">${none}</option>` : ''}${VWEEKS.map(w => `<option value="${w}" ${w === d ? 'selected' : ''}>${weekName(w)}</option>`).join('')}</select><button class="btn" data-sure="${f.id}" data-i="${i}" aria-pressed="${mine}" aria-label="${name}: ${mine ? 'kesin, tahmine dön' : 'tahmin, kesinleştir'}">${mine ? 'Kesin' : 'Tahmin'}</button>`; }).join('')}</span></div>`; }).join('');
};
// Week i of faculty f is d, for sure. null = back to the guess
const setWeek = (k, f, i, d) => { const l = WEEKS[k].base[f].map((_, j) => j === i ? d : S[k][f]?.[j] ?? null); if (l.some(x => x !== null)) S[k][f] = l; else delete S[k][f]; applyState(); save(); };
for (const k in WEEKS) {
  const box = $(WEEKS[k].box), put = (what, f, i, d) => { setWeek(k, f, i, d); showWeeks(k); box.querySelector(`[data-${what}=${f}][data-i="${i}"]`).focus(); };
  box.addEventListener('change', e => { const { fac, i } = e.target.dataset; if (fac) put('fac', fac, +i, e.target.value); });
  box.addEventListener('click', e => { const b = e.target.closest('[data-sure]')?.dataset; if (b) put('sure', b.sure, +b.i, S[k][b.sure]?.[b.i] != null ? null : M[k].hafta[b.sure][b.i]); });
}
// An entry whose day nobody has announced: the organiser can set the day and confirm it
const unsure = e => e.src === 'tahmin' || e.src === 'örnek', dayBox = e => unsure(e) && e.date ? `<span class="when"><input type="date" data-day="${esc(e.id)}" value="${e.date}" aria-label="${esc(e.ad)}: günü"><button type="button" class="btn" data-ok="${esc(e.id)}" aria-pressed="${!!e.kesin}" aria-label="${esc(e.ad)}, günü: ${e.kesin ? 'kesin, tahmine dön' : 'tahmin, kesinleştir'}">${e.kesin ? 'Kesin' : 'Tahmin'}</button></span>` : '', dayTag = e => e.date ? '' : '<span class="tag">örnek</span>';
const showHours = () => {
  const LONGS = d => DAYS[d], when = ([d, h], dur) => `${LONGS(d)} ${clock(h)} - ${clock(h + dur)}`; $('bosH').hidden = !S.bos.length;
  $('boslar').innerHTML = S.bos.map((b, i) => `<div class="ev club"><span style="color:var(--soft)">${when(b.now, b.dur)}</span><span style="color:var(--ink)">${esc(facName(b.fac))}<small>Şunlardan daha boş: ${b.than.map(t => when(t, b.dur)).join(', ')}</small></span><button class="btn" data-del="${i}">Sil</button></div>`).join('');
};
$('boslar').onclick = e => { const i = e.target.closest('[data-del]')?.dataset.del; if (i) { S.bos = S.bos.filter((_, j) => j !== +i); applyState(); save(); showHours(); } };
const showEvents = () => {
  showHours();
  for (const k in WEEKS) showWeeks(k);
  const all = [...M.external.map(e => ({ ...e, d: e.date })), ...M.projects.map(p => ({ ...p, d: p.due }))].sort((a, b) => a.d < b.d ? -1 : 1);
  const clubs = W => $('kulupler').innerHTML = W.rows.filter(r => r.joint).sort((a, b) => a.joint.date + clock(a.joint.h) < b.joint.date + clock(b.joint.h) ? -1 : 1).map(({ o, joint: j }) => `<div class="ev club"><span style="color:var(--soft)">${dayName(j.date)}</span><span style="color:var(--ink)">${esc(o.ad)}<small>${clock(j.h)} - ${clock(j.h + o.dur)}, ${esc(j.v.ad)}</small></span><span class="tag">${o.fixed ? 'yeri sabit' : 'ortak plan'}</span></div>`).join('') || '<p class="s">Ortak haftada etkinlik yok.</p>'; if (weekId() === weekKey) clubs(week); else { $('kulupler').innerHTML = '<p class="s">Hesaplanıyor</p>'; theWeek().then(clubs); }
  $('iyiler').innerHTML = [...M.iyi].sort((a, b) => a.date < b.date ? -1 : 1).map(e => `<label class="ev"><input type="checkbox" data-id="${esc(e.id)}" ${e.on ? 'checked' : ''}><span style="color:var(--soft)">${dayName(e.date)}${e.gun > 1 ? `<small>${e.gun} gün</small>` : ''}</span><span style="color:var(--ink)">${esc(e.ad)}<small>${e.gel ? `${esc(hallName(e.yer))}, ${clock(e.at)} - ${clock(e.at + e.len)}. ` : ''}Yararı: ${e.tema.map(t => M.cats[t].ad.toLocaleLowerCase('tr')).join(', ')}${e.fac ? ` (${facNames(e.fac.map(f => M.faculties.find(q => q.id === f)))})` : ''}</small>${dayBox(e)}</span>${unsure(e) ? dayTag(e) : `<span class="tag">${e.src === 'takvim' ? 'günü kesin' : 'siz eklediniz'}</span>`}</label>`).join('');
  $('events').innerHTML = all.map(e => `<label class="ev"><input type="checkbox" data-id="${esc(e.id)}" ${e.on ? 'checked' : ''}><span style="color:var(--soft)">${dayName(e.d)}</span><span style="color:var(--ink)">${esc(e.ad)}${dayBox(e)}</span>${unsure(e) ? dayTag(e) : `<span class="tag">${e.src === 'haber' ? 'haberden' : 'siz eklediniz'}</span>`}</label>`).join('');
};
const setDay = (id, d) => { if (d) S.tarih[id] = d; else delete S.tarih[id]; applyState(); save(); };
for (const box of ['events', 'iyiler']) $(box).addEventListener('click', e => { const id = e.target.closest('[data-ok]')?.dataset.ok; if (!id) return; e.preventDefault(); setDay(id, S.tarih[id] ? null : [...M.external, ...M.iyi].find(q => q.id === id).date); showEvents(); $(box).querySelector(`[data-ok="${id}"]`).focus(); });
for (const box of ['events', 'iyiler']) $(box).addEventListener('change', e => { const day = e.target.dataset.day; if (day) { if (e.target.value) { setDay(day, e.target.value); showEvents(); $(box).querySelector(`[data-day="${day}"]`).focus(); } return; } const id = e.target.dataset.id; S.off = e.target.checked ? S.off.filter(x => x !== id) : [...S.off, id]; applyState(); save(); });
$('aCat').innerHTML = opts(catOpts); $('aYer').innerHTML = opts(M.venues.map(v => [v.id, v.ad])); $('aYer').value = 'kutm';
$('aTur').onchange = () => { const p = $('aTur').value === 'proje', big = $('aTur').value === 'senlik', day = $('aTur').value === 'ozel'; $('aCatW').hidden = !big && !day; $('aYerW').hidden = !big; $('aDeptW').hidden = $('aYearW').hidden = !p; $('aSaatW').hidden = p || day; $('aDateL').textContent = p ? 'Teslim tarihi' : 'Tarih'; };
$('add').addEventListener('submit', e => {
  e.preventDefault(); const t = $('aTur').value, date = $('aDate').value; if (!date) return; const id = 'u' + Date.now(), [h, m] = ($('aSaat').value || '20:00').split(':').map(Number), names = { mac: 'Maç', konser: 'Konser', etkinlik: 'Kampüs etkinliği' };
  if (t === 'proje') { const d = $('aDept').value, y = +$('aYear').value; S.projects.push({ id, fac: 'muh', dept: d, year: y, due: date, days: 6, load: .65, ad: `${d} ${y}: ${$('aAd').value.trim() || 'proje'}` }); }
  else if (t === 'ozel') S.gunler.push({ id, date, tema: [$('aCat').value], artis: .2, ad: $('aAd').value.trim() || 'Özel gün' });
  else if (t === 'senlik') { const cat = $('aCat').value, at = h + m / 60, work = ['kariyer', 'seminer', 'tekno']; S.gunler.push({ id, date, gun: 1, at, len: Math.min(8, 23 - at), yer: $('aYer').value, cat, gel: .25, pull: .4, tema: work.includes(cat) ? work : ['yemek', 'sosyal', 'espor'], artis: .2, ad: $('aAd').value.trim() || 'Şenlik' }); }
  else S.added.push({ id, tur: t, date, at: h + m / 60, len: t === 'mac' ? 2 : 3, cat: { mac: 'spor', konser: 'muzik', etkinlik: 'sosyal' }[t], pull: { mac: .8, konser: .6, etkinlik: .5 }[t], ad: $('aAd').value.trim() || names[t] });
  $('aAd').value = ''; applyState(); showEvents(); save();
});

/* ---------- wiring ---------- */
const FIELDS = ['cat', 'cat2', 'target', 'from', 'days', 'dur', 'env', 'promo', 'credit', 'paid', 'kar', 'sdate', 'scat', 'starget', 'staff', 'skar', 'dtarget', 'dterm', 'wfrom', 'wstaff', 'qcat', 'qtarget', 'qdur', 'qdate', 'qh', 'qv', 'ldate', 'lcat', 'lh', 'lv', 'lkar', 'lwho'];
const fill = () => { halls(); liveHalls(); for (const k of FIELDS) { const e = $(k); if (e.type === 'checkbox') e.checked = S[k]; else e.value = S[k]; } $('qduyuru').value = $('duyuru').value = S.duyuru || today(); };
for (const k of ['qduyuru', 'duyuru']) $(k).addEventListener('change', e => { const v = e.target.value; S.duyuru = v === today() ? '' : v; fill(); run(); });      // empty = today, whatever day that is
const run = () => { colors(); job++; Pool.fresh('', 'check'); if (S.tab === 'plan') runPlan(); else if (S.tab === 'tarih') runOwn(); else if (S.tab === 'etkinlik') runEvent(); else if (S.tab === 'stant') runStand(); else if (S.tab === 'canli') runLive(); else if (S.tab === 'hafta') runWeek(); else if (S.tab === 'dersler') showClasses(); else if (S.tab === 'ogrenci') showTypes(); else { showYear(); showEvents(); } save(); };
for (const k of FIELDS) $(k).addEventListener('change', e => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (v === '' && e.target.type === 'date') return; S[k] = typeof S[k] === 'number' ? +v : v; if (k === 'lcat') S.lopt = {}; run(); });
const TABS = ['tarih', 'etkinlik', 'hafta', 'stant', 'canli', 'dersler', 'ogrenci', 'takvim', 'plan'];   // plan has no tab of its own: it opens from an event
const show = t => {
  S.tab = TABS.includes(t) && (t !== 'plan' || M.cats[S.sheet.o?.cat] && M.venues.some(v => v.id === S.sheet.v)) ? t : 'tarih'; stop(); pause(); $('tip').style.display = 'none'; const m = ['etkinlik', 'stant', 'canli'].includes(S.tab);
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === (S.tab === 'plan' ? S.sheet.back : S.tab));
  const on = $('tabs').querySelector('[aria-selected=true]'); $('tabs').scrollLeft = on.offsetLeft - 60;
  $('work').hidden = !m; $('work').classList.toggle('live', S.tab === 'canli'); $('work').style.setProperty('--head', $('work').previousElementSibling.offsetHeight + 'px'); for (const p of TABS) $('p-' + p).hidden = p !== S.tab;
  $('u-etkinlik').hidden = S.tab !== 'etkinlik'; $('u-stant').hidden = S.tab !== 'stant'; $('u-canli').hidden = S.tab !== 'canli'; $('fixStops').hidden = S.tab === 'canli'; if (S.tab === 'canli' && fix) $('fixStops').click(); run(); if (S.tab === 'canli' && !still) go();
};
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { show(b.dataset.tab); try { history.replaceState(null, '', '#' + S.tab); } catch {} } };
addEventListener('hashchange', () => show(location.hash.slice(1)));
const start = d => {
  let old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const s = d || old; if (s && !s.wver && s.wfrom === '2027-04-12') delete s.wfrom;       // saved with the first example week, not chosen
  load(s); applyState(); fill(); show(location.hash.slice(1) || S.tab);
  if (Pool.on) setTimeout(theWeek, 1500); else { const ahead = E.prepareWeek(clubsNow(), S.wfrom, 7), step = () => { if (!ahead.next().done) setTimeout(step, 80); }; setTimeout(step, 1500); }      // so that the first tab that needs the other clubs does not wait
  const ro = new ResizeObserver(() => { draw(); band(); if (S.tab === 'canli' && live) sayLive(); if (S.tab === 'takvim') showYear(); }); ro.observe($('mapbox')); ro.observe($('p-takvim')); const po = new ResizeObserver(fitPlan); po.observe($('p-plan'));
  const re = () => { colors(); draw(); band(); if (S.tab === 'canli' && live) sayLive(); if (S.tab === 'takvim') showYear(); };
  const mo = new MutationObserver(re); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', re);
};
const H = globalThis.claude?.hot; H?.snapshot?.(() => S);
if (H?.ready) H.ready(start); else start(H?.data);
}
