// Attendance and foot-traffic engine. No DOM here, so it also runs in Node tests.
globalThis.createEngine = (M, MAP, TT = globalThis.TIMETABLE || []) => {
  const T0 = 7, SLOTS = 32;                       // half-hour slots, 07:00 to 23:00
  const hourOf = s => T0 + s / 2, slotOf = h => Math.round((h - T0) * 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const CATS = Object.keys(M.cats), TYPES = Object.keys(M.types);

  /* ---------- dates ---------- */
  const parse = d => { const [y, m, g] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, g)); };
  const fmt = d => d.toISOString().slice(0, 10);  // UTC in, UTC out: safe
  const nums = new Map(), names = new Map();      // the same few hundred dates come back all the time: day number of a date and date of a day number
  const dayNo = d => { let n = nums.get(d); if (n === undefined) nums.set(d, n = parse(d) / 864e5); return n; };
  const addDays = (d, n) => { const q = dayNo(d) + n; let t = names.get(q); if (t === undefined) names.set(q, t = fmt(new Date(q * 864e5))); return t; };
  const dayDiff = (a, b) => Math.round(dayNo(b) - dayNo(a));
  const within = (d, r) => d >= r.from && d <= r.to;
  const sunset = date => {                        // Erzurum, UTC+3, good to a few minutes
    const n = dayDiff(date.slice(0, 4) + '-01-01', date) + 1, B = 2 * Math.PI * (n - 81) / 364;
    const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const dec = 23.45 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + n) / 365), lat = 39.9 * Math.PI / 180;
    const ha = Math.acos((Math.sin(-.0145) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec)));
    return 12 + (45 - 41.24) / 15 - eot / 60 + ha * 12 / Math.PI;
  };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  /* ---------- walking network ---------- */
  const N = MAP.nodes.length / 2, X = i => MAP.nodes[2 * i], Y = i => MAP.nodes[2 * i + 1];
  const xy = p => [(p.lon - MAP.lon0) * MAP.kx, (MAP.lat1 - p.lat) * MAP.ky];
  const adj = Array.from({ length: N }, () => []);
  const road = new Uint16Array(N).fill(999);      // friendliest road class touching the node
  for (let i = 0; i < MAP.edges.length; i += 3) {
    const [a, b, w] = [MAP.edges[i], MAP.edges[i + 1], MAP.edges[i + 2]], c = Math.hypot(X(a) - X(b), Y(a) - Y(b)) * w / 100;
    adj[a].push([b, c]); adj[b].push([a, c]);
    road[a] = Math.min(road[a], w); road[b] = Math.min(road[b], w);
  }
  const nearest = p => { const [x, y] = xy(p); let best = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (X(i) - x) ** 2 + (Y(i) - y) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  const inCampus = i => { const p = MAP.campus, x = X(i), y = Y(i); let r = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if ((p[a + 1] > y) !== (p[b + 1] > y) && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) r = !r; return r; };
  const dijkstra = src => {
    const D = new Float64Array(N).fill(1e9), P = new Int32Array(N).fill(-1), H = [[0, src]]; D[src] = 0;
    while (H.length) {
      const top = H[0], last = H.pop();
      if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= last[0]) break; H[i] = H[c]; i = c; } H[i] = last; }
      const [d, u] = top; if (d > D[u]) continue;
      for (const [v, w] of adj[u]) if (d + w < D[v]) { D[v] = d + w; P[v] = u; let i = H.push([d + w, v]) - 1; while (i) { const q = i - 1 >> 1; if (H[q][0] <= H[i][0]) break; [H[q], H[i]] = [H[i], H[q]]; i = q; } }
    }
    return { D, P };
  };
  const place = {}, tree = {};
  let pathCache = {}, stopNear = {}, foodNear = {}, moves = 0;       // moves = how often a place was moved: tells old foot traffic from new
  const setPlace = (id, p) => { moves++; place[id] = nearest(p); tree[id] = null; pathCache = {}; stopNear = {}; foodNear = {}; };
  const from = id => tree[id] ||= dijkstra(place[id]);
  const dist = (a, b) => from(a).D[place[b]];
  const path = (a, b) => pathCache[a + '>' + b] ||= (() => { const { P } = from(a), r = []; for (let v = place[b]; v >= 0; v = P[v]) r.push(v); return r; })();
  for (const f of M.faculties) setPlace(f.id, f);
  for (const h of M.homes) if (h.lat) setPlace(h.id, h);
  for (const s of M.stops) setPlace(s.id, s);
  for (const [k, h] of Object.entries(M.hubs)) setPlace(k, h);
  for (const v of M.venues) setPlace('v:' + v.id, v);

  /* ---------- students ---------- */
  // A made-up week for a class: the kinds of day its faculty has in that year (M.ders), shuffled, the lightest more often on Friday, each with hours drawn for it. Days in town count as busy, like online lectures
  const KINDS = { muh: ['tttso', 'ttsso', 'ttsob', 'tsoob'] }, five = f => [1, 2, 3, 4, 5].map(d => f?.[d] || []);
  const makeWeek = (fac, y, r) => {
    const days = [...(M.ders.hafta[fac] || KINDS.muh)[y - 1]]; for (let i = 4; i > 0; i--) { const j = r() * (i + 1) | 0; [days[i], days[j]] = [days[j], days[i]]; }
    if (r() < M.ders.cuma) { const j = days.indexOf([...'bosutlak'].find(k => days.includes(k))); [days[j], days[4]] = [days[4], days[j]]; }
    const hours = days.map(k => { const l = M.ders.gun[k]; let x = r() * l.reduce((a, q) => a + q[0], 0); return (l.find(q => (x -= q[0]) < 0) || l[0])[1]; });
    return { week: hours.map((h, i) => days[i] === 'u' ? [] : h), online: hours.map((h, i) => days[i] === 'u' ? h : []) };
  };
  const hoursIn = r => r.week.flat().reduce((a, [b, e]) => a + e - b, 0);
  // One entry per class of students. plan = weekly timetable per term: week = in the building, online = busy but not on campus.
  // real = published by the faculty; otherwise the plan is generated and only the shape is plausible.
  const segs = [], TERMS = ['guz', 'bahar'], SHARE = { 2: [.53, .47], 4: [.29, .26, .24, .21], 5: [.23, .21, .2, .19, .17], 6: [.18, .17, .17, .17, .16, .15] }, yearsOf = f => f.yil || M.years, shareOf = (f, y) => SHARE[yearsOf(f)][y - 1];
  const addSeg = (f, name, y, n, prog, rows) => {
    const key = `${f.id}/${name}/${y}`, r = rng(key), own = prog === 'day' && M.timetable?.[key], made = makeWeek(f.id, y, r), plan = {};
    for (const t of TERMS) { const x = rows.find(q => q.term === t) || rows[0]; plan[t] = own ? { week: five(own), online: five(), real: 1 } : x ? { week: x.week, online: x.online, real: 1, donem: x.donem, other: x.term !== t } : made; }
    segs.push({ i: segs.length, key: prog === 'day' ? key : key + '/' + prog, fac: f, dept: f.depts && name, year: y, prog, n, plan });
  };
  for (const f of M.faculties) {
    if (!f.depts) {                                // three classes a year. Published timetables of the faculty, if there are any, are dealt out to them
      for (let y = 1; y <= yearsOf(f); y++) { const own = TT.filter(r => r.fac === f.id && r.year === y && r.prog !== 'evening'), names = [...new Set(own.map(r => r.dept))]; for (const sube of [1, 2, 3]) addSeg(f, sube, y, f.n / 3 * shareOf(f, y), 'day', own.filter(r => r.dept === names[(sube - 1) % names.length])); }
      continue;
    }
    const list = [];
    for (const d of f.depts) for (let y = 1; y <= (f.lastYear?.[d] || M.years); y++) {
      const rows = TT.filter(r => !r.fac && r.dept === d && r.year === y), of = p => rows.filter(r => r.prog === p), day = ['day', 'english'].filter(p => of(p).length);
      for (const p of day.length ? day : ['day']) list.push([d, y, p, shareOf(f, y) / (day.length || 1), of(p)]);
      if (of('evening').some(r => hoursIn(r) > 5)) list.push([d, y, 'evening', shareOf(f, y), of('evening')]);   // skip programmes with only a few leftover lectures
    }
    const sum = ev => list.reduce((a, l) => a + ((l[2] === 'evening') === ev ? l[3] : 0), 0), late = sum(true) ? f.evening || 0 : 0;
    for (const [d, y, p, w, rows] of list) addSeg(f, d, y, p === 'evening' ? late * w / sum(true) : (f.n - late) * w / sum(false), p, rows);
  }

  /* ---------- one day ---------- */
  // sc = what if: kar = snow storm (1 = every day, or one date), yagmur = date with heavy rain, ext = more matches and concerts, camp = events of other clubs.
  // Otherwise nobody knows the weather: chance = how likely a storm (cold = 1) or heavy rain is during an event that day. In the trials it comes in that share of the worlds, to every day at once,
  // so that no date wins by luck; outside them risk = chance, and a place is worth less the more it would lose
  const midterms = monday => { let r = null; for (const [f, l] of Object.entries(M.vize.hafta)) if (l.includes(monday)) (r ||= {})[f] = 1; return r; };      // the faculties that have their midterm week then, or null
  // Days that help near a date: [{ e, gap }], gap = days away. A big campus day counts on its own days only
  let helpCache = {};
  const helpers = date => helpCache[date] ||= M.iyi.filter(e => e.on).map(e => { const d = dayDiff(e.date, date), n = (e.gun || 1) - 1; return { e, gap: d < 0 ? -d : Math.max(0, d - n) }; }).filter(q => q.gap <= (q.e.gel ? 0 : M.iyilik.yakin));
  let sky = 1;                                    // the weather of a world: bad on every day whose chance is higher
  // Share of its free time every faculty has left with its project deadlines ahead: { fac: left }, null = none near. Which class hands in on which day of that week is not known, so it is the average over the five days
  const tasks = date => { const P = M.odev; let r = null; for (const f in P.hafta) { let part = 0; for (const m of P.hafta[f]) if (m) { const d = dayDiff(date, m); if (d >= -4 && d < P.gun) for (let i = 0; i < 5; i++) if (d + i >= 0 && d + i < P.gun) part += .2; } if (part) (r ||= {})[f] = 1 - Math.min(1, part) * P.yuk[f]; } return r; };
  const scenes = new WeakMap(), sceneOf = c => scenes.get(c);       // the scene a day was made for
  const day = (date, sc = {}) => { const c = makeDay(date, sc); scenes.set(c, sc); return c; };
  const makeDay = (date, sc) => {
    const dow = parse(date).getUTCDay(), p = M.periods.find(q => within(date, q)) || { ad: 'Takvim dışı', away: .1, free: 1, ders: 0 };
    const hol = M.holidays.find(h => within(date, h)), weekend = dow === 0 || dow === 6;
    const m = parse(date).getUTCMonth(), g = parse(date).getUTCDate(), k = (g - 15) / 30, m2 = (m + (k < 0 ? 11 : 1)) % 12;
    const month = l => l[m] * (1 - Math.abs(k)) + l[m2] * Math.abs(k), storm = !!sc.kar && (sc.kar === date || typeof sc.kar !== 'string'), wet = !storm && sc.yagmur === date, mild = month(M.temp), cold = mild < M.yagis.soguk;
    const chance = storm || wet ? 0 : Math.min(.9, month(M.yagis.gun) / 30.4 * (cold ? M.yagis.firtina : M.yagis.isabet)), bad = trial && sky < chance, snow = storm || bad && cold, rain = wet || bad && !cold, base = mild - (snow ? 9 : 0);
    const ram = within(date, M.ramadan), monday = p.ders && !p.sinav ? addDays(date, -(dow + 6) % 7) : null, vize = monday && midterms(monday), sun = sunset(date);
    return {
      date, dow, weekend, term: date < M.spring ? 'guz' : 'bahar', period: p, hol, snow, rain, chance, cold, risk: trial ? 0 : chance, ram, sunset: sun,
      away: Math.min(p.away, hol ? hol.away : 1), free: p.free, exam: p.sinav || 0, vize,
      iyi: helpers(date), rahat: monday && midterms(addDays(monday, -7)), bahar: within(date, M.iyilik.bahar) ? 1 : 0,        // rahat = faculties that had their midterms last week
      ders: weekend || (hol && !hol.yol) || snow && sc.karTatil ? 0 : p.ders,
      temp: h => base + 5 * Math.cos((h - 14) / 12 * Math.PI),
      ext: [...M.external, ...(sc.ext || [])].filter(e => e.on && e.date === date),
      odev: p.ders ? tasks(date) : null,
      proj: [...M.projects].filter(q => q.on && dayDiff(date, q.due) >= 0 && dayDiff(date, q.due) < q.days),
      camp: (sc.camp || []).map(e => ({ ...e, gap: dayDiff(date, e.date) })).filter(e => Math.abs(e.gap) <= 1),   // events of other clubs, from the day before to the day after
      key: date + JSON.stringify([storm, storm && !!sc.karTatil, (sc.ext || []).filter(e => e.date === date)]),
    };
  };
  const presence = c => M.local + (1 - M.local) * c.away;
  // A class in its midterm week: no lessons, exams instead, and little free time. In finals that is so for everybody
  const sits = (s, c) => c.vize && c.vize[s.fac.id], examOf = (s, c) => sits(s, c) ? M.vize.sinav : c.exam, lessons = (s, c) => sits(s, c) ? 0 : c.ders, ease = (s, c) => Math.min(1, sits(s, c) ? M.vize.free : c.free);
  // Which part of an audience has its midterm week on that day: { share, facs }, the biggest faculty first
  const sitting = (c, target) => { const by = new Map(); let all = 0, n = 0; if (c.vize) for (const s of segs) if (inTarget(s, target)) { all += s.n; if (sits(s, c)) { n += s.n; by.set(s.fac, (by.get(s.fac) || 0) + s.n); } } return { share: n / (all || 1), facs: [...by].sort((a, b) => b[1] - a[1]).map(q => q[0]) }; };
  // How much of its free time an audience loses to project deadlines on that day: { share, facs }, the faculty that loses most students first
  const dues = (c, target) => { const by = new Map(); let all = 0, n = 0; if (c.odev) for (const s of segs) if (inTarget(s, target)) { all += s.n; const x = sits(s, c) ? 0 : s.n * (1 - (c.odev[s.fac.id] ?? 1)); if (x) { n += x; by.set(s.fac, (by.get(s.fac) || 0) + x); } } return { share: n / (all || 1), facs: [...by].sort((a, b) => b[1] - a[1]).map(q => q[0]) }; };
  const blocks = (s, c) => {
    const exam = examOf(s, c); if (lessons(s, c)) return s.plan[c.term].week[c.dow - 1] || [];
    if (exam && !c.weekend && !c.hol) { const r = rng(s.key + c.date); if (r() < .5 * exam) { const h = [9, 11, 13, 15][r() * 4 | 0]; return [[h, h + 1.5]]; } }
    return [];
  };
  const online = (s, c) => lessons(s, c) ? s.plan[c.term].online[c.dow - 1] || [] : [];
  const homeMix = c => { const [k, b, s] = M.homes.map(h => h.share); const r = { kiz: k * c.away, bati: b * c.away, sehir: M.local + (s - M.local) * c.away }, t = r.kiz + r.bati + r.sehir; for (const i in r) r[i] /= t; return r; };
  const stopSplit = id => { const w = M.stops.map(s => s.pull * Math.exp(-dist(id, s.id) / 330)), t = w.reduce((a, b) => a + b, 0) || 1; return w.map(v => v / t); };

  // Which dining hall people at a place go to: [[hall, share]], mostly the nearest
  const HALLS = Object.keys(M.hubs).filter(k => M.hubs[k].pay);
  const foodSplit = id => foodNear[id] ||= (() => { const w = HALLS.map(k => M.hubs[k].pay * Math.exp(-dist(id, k) / 250)), t = w.reduce((a, b) => a + b, 0); return HALLS.map((k, i) => [k, w[i] / t]).filter(q => q[1] > .04); })();
  // Where a class goes after a lesson that ends at e: [[place, share of the class, hours there]]
  const stopovers = (s, c, e, exam) => {
    const U = M.ugrak, food = U.yemek[e >= 11.5 && e <= 13.5 ? 1 : 0] * (c.ram ? .15 : 1), l = [...foodSplit(s.fac.id).map(([k, w]) => [k, food * w, U.kal.yemek]), ['kutup', U.kutup[exam ? 1 : 0], U.kal.kutup], ['kafe', U.kafe * (c.ram ? .25 : 1), U.kal.kafe]], sum = l.reduce((a, q) => a + q[1], 0);
    if (sum > .95) for (const q of l) q[1] *= .95 / sum; return l;
  };
  // Where a class goes on its own that day: [{ yer, pay, a, b, kal, yurt }], pay = share of those who live in a dorm. On a day off only the main dining hall is open
  const outings = (s, c) => {
    const G = M.gezi, b = blocks(s, c), end = b.length ? b.at(-1)[1] : 0, exam = examOf(s, c) ? 1 : 0, dead = !c.period.ders && !c.exam ? G.tatil : 1;
    return (b.length ? G.aksam : G.bos).map(q => {
      const late = q.saat[0] > 16, dinner = q.yer === 'yemek' && late && c.ram, [x, y] = dinner ? [c.sunset - .4, c.sunset + .3] : q.saat, fast = !c.ram || late ? 1 : q.yer === 'yemek' ? .15 : q.yer === 'kafe' ? .25 : 1;
      return { ...q, a: Math.max(x, end), b: y, main: c.weekend || !!c.hol || !c.ders && !c.exam, pay: q.pay[exam] * fast * dead * (c.snow ? G.kar : 1) * clamp((y - Math.max(x, end)) / (y - x), 0, 1) };
    }).filter(q => q.pay > .001);
  };

  /* ---------- trips: who walks where, when ---------- */
  // Share of a class that goes to a big campus day: more where the topic is liked, few in bad weather
  const joins = (s, e, c) => Math.min(.9, e.gel * interest(s.fac, e.cat) / 50) * (c.snow || c.rain ? M.yedek.yagmur : 1), fest = c => c.iyi.filter(q => q.e.gel).map(q => q.e), after = (e, end) => end >= e.at - 1 && end <= e.at + e.len - 1;       // after = is it on when the last class ends
  const trips = c => {
    const out = [], goes = {}, hm = homeMix(c), walk = clamp(.75 + c.temp(9) * .02, .4, 1), pres = presence(c);
    const home = (id, n, h, dir, seg) => {        // between a building and every home
      const ways = goes[id] ||= (() => { const sp = stopSplit(id), l = []; let ride = hm.sehir; for (const y of ['kiz', 'bati']) { const w = Math.exp(-dist(id, y) / M.yol.mesafe) * walk; l.push([y, hm[y] * w]); ride += hm[y] * (1 - w); } M.stops.forEach((s, i) => sp[i] > .02 && l.push([s.id, ride * sp[i]])); return l; })();
      for (const [to, share] of ways) out.push([h, id, to, n * share, dir, seg]);
    };
    const days = fest(c), G = M.gezi, outs = {};
    // From home to a place and back: those who live in a dorm walk or take the bus, a smaller share of those in town takes the bus
    const visit = (q, n, seg) => {
      const ways = outs[q.yer + q.main + q.yurt] ||= (() => {
        const l = []; for (const y of ['kiz', 'bati']) {
          if (q.yer === 'sehir') { stopSplit(y).forEach((w, i) => w > .02 && l.push([y, M.stops[i].id, hm[y] * w])); continue; }
          for (const [to, part] of q.yer === 'yemek' && !q.main ? foodSplit(y) : [[q.yer, 1]]) { const w = Math.exp(-dist(to, y) / M.yol.mesafe) * walk; l.push([y, to, hm[y] * part * w]); stopSplit(to).forEach((p, i) => p > .05 && l.push([M.stops[i].id, to, hm[y] * part * (1 - w) * p])); }
        }
        if (!q.yurt) stopSplit(q.yer).forEach((p, i) => p > .05 && l.push([M.stops[i].id, q.yer, hm.sehir * G.sehir * p]));
        const by = {}; for (const [a, b, w] of l) by[a + '|' + b] = (by[a + '|' + b] || 0) + w; return Object.entries(by).filter(e => e[1] > .004).map(([k, w]) => [...k.split('|'), w]);
      })();
      for (const [a, b, w] of ways) for (const t of [q.a + (q.b - q.a) / 4, q.a + (q.b - q.a) * .75]) { out.push([t, a, b, n * w / 2, q.yer === 'sehir' ? 'yol' : 'ara', seg]); out.push([t + q.kal, b, a, n * w / 2, 'cik', seg]); }
    };
    for (const s of segs) {
      for (const q of outings(s, c)) visit(q, s.n * pres * q.pay, s);
      const b = blocks(s, c); if (!b.length) for (const e of days) for (const t of [1, 3]) { const m = s.n * pres * joins(s, e, c) / 2, id = 'v:' + e.yer; home(id, m, e.at + t, 'ara', s); home(id, m, Math.min(e.at + e.len, e.at + t + 2.5), 'cik', s); }
      if (!b.length) continue;
      const exam = examOf(s, c), n = s.n * pres * (exam ? 1 : M.attendClass * c.ders);
      home(s.fac.id, n, b[0][0] - .5, 'gel', s);
      b.forEach(([, e], i) => {
        const nx = b[i + 1], go = stopovers(s, c, e, exam);
        if (nx) for (const [hub, share] of go) { out.push([e, s.fac.id, hub, n * share, 'ara', s]); out.push([nx[0] - .5, hub, s.fac.id, n * share, 'gel', s]); }
        else { let rest = 1; for (const [hub, share, stay] of go) { rest -= share; out.push([e, s.fac.id, hub, n * share, 'cik', s]); home(hub, n * share, e + stay, 'cik', s); } for (const d of days) if (after(d, e)) { const m = n * rest * joins(s, d, c), id = 'v:' + d.yer; rest -= rest * joins(s, d, c); out.push([e, s.fac.id, id, m, 'cik', s]); home(id, m, e + 2, 'cik', s); } home(s.fac.id, n * rest, e, 'cik', s); }
      });
      if (c.dow === 5 && b.some(([a, e]) => a <= 12 && e >= 10)) { out.push([12, s.fac.id, 'cami', n * .14, 'ara', s]); out.push([13, 'cami', s.fac.id, n * .14, 'gel', s]); }
    }
    return out;
  };
  const HURRY = { gel: .35, ara: .8, cik: 1, yol: .35 };    // people on the way to class, or to a bus into town (yol), do not stop
  let flowCache = {};
  // total = walkers per node and slot; hit = the same, weighted by interest and by how willing they are to stop
  // gain (optional) = worth of one contact per class of students; then won = hit times that worth
  const routesOf = (c, cat, target, gain, list = trips(c)) => {
    const I = Object.fromEntries(M.faculties.map(f => [f.id, TYPES.reduce((a, t) => a + (f.mix[t] || 0) / 100 * M.types[t].ilgi[cat] / 100, 0)]));
    const od = {};                                // add up trips per route first: far fewer paths to walk
    const pairs = {}, aim = new Map(segs.map(s => [s, inTarget(s, target)]));
    for (let j = 0; j < list.length; j++) {
      const t = list[j], h = t[0], a = t[1], b = t[2], n = t[3], dir = t[4], s = t[5], sl = slotOf(h); if (sl < 0 || sl >= SLOTS || n < .01) continue;
      const p = a < b ? a : b, q = a < b ? b : a, o = (pairs[p] ||= {})[q] ||= od[p + '|' + q] = { p, q, t: new Float32Array(SLOTS), h: new Float32Array(SLOTS), g: gain && new Float32Array(SLOTS) };
      const s2 = clamp(sl + (dir === 'gel' ? -1 : 1), 0, SLOTS - 1), hit1 = aim.get(s) ? n * HURRY[dir] * I[s.fac.id] : 0;
      o.t[sl] += n * .68; o.t[s2] += n * .32; o.h[sl] += hit1 * .68; o.h[s2] += hit1 * .32; if (gain) { const w = hit1 * (gain.get(s) || 0); o.g[sl] += w * .68; o.g[s2] += w * .32; }   // a crowd needs more than one half hour
    }
    return Object.values(od);
  };
  const flow = (c, cat, target, gain) => {
    const key = c.key + cat + (target || '') + '#' + moves; if (!gain && flowCache[key]) return flowCache[key];
    const total = new Float32Array(SLOTS * N), hit = new Float32Array(SLOTS * N), won = gain && new Float32Array(SLOTS * N), od = routesOf(c, cat, target, gain);
    for (const o of od) { const r = path(o.p, o.q); for (let sl = 0; sl < SLOTS; sl++) if (o.t[sl]) for (const v of r) { total[sl * N + v] += o.t[sl]; hit[sl * N + v] += o.h[sl]; if (gain) won[sl * N + v] += o.g[sl]; } }
    if (gain) return { total, hit, won };
    if (Object.keys(flowCache).length > 60) flowCache = {};
    return flowCache[key] = { total, hit, routes: od };
  };

  // How many different students walk past node i between two hours. flow counts everybody again on the way back, here someone who goes to lunch and returns the same way is one person
  const differentPeople = (c, i, from, to, list = trips(c)) => {
    const on = new Map(), by = new Map(), s0 = slotOf(from), s1 = slotOf(to), part = s => s >= s0 && s < s1; let all = 0;
    for (const [h, a, b, n, dir, s] of list) {
      const there = a < b, k = there ? a + '|' + b : b + '|' + a, sl = slotOf(h); if (sl < s0 - 1 || sl > s1) continue; let hit = on.get(k); if (hit === undefined) on.set(k, hit = (there ? path(a, b) : path(b, a)).includes(i)); if (!hit) continue;
      const m = by.get(s) || by.set(s, {}).get(s); (m[k] ||= [0, 0])[there ? 0 : 1] += n * ((part(sl) ? .68 : 0) + (part(clamp(sl + (dir === 'gel' ? -1 : 1), 0, SLOTS - 1)) ? .32 : 0));
    }
    for (const [s, m] of by) { const n = s.n * presence(c); let none = 1; for (const k in m) none *= 1 - Math.min(1, Math.max(...m[k]) / n); all += n * (1 - none); }
    return all;
  };

  // Walkers per path segment in one half hour, for drawing
  const segmentsAt = (F, sl) => {
    const m = new Map();
    for (const o of F.routes) { const n = o.t[sl]; if (n < 1) continue; const r = path(o.p, o.q); for (let i = 1; i < r.length; i++) { const k = Math.min(r[i], r[i - 1]) * N + Math.max(r[i], r[i - 1]); m.set(k, (m.get(k) || 0) + n); } }
    return [...m].map(([k, n]) => [k / N | 0, k % N, n]);
  };

  /* ---------- events ---------- */
  /* time to announce */
  // [class days, other days] from the start of the announcement until the event, each counted by how many students are in Erzurum. The day itself counts only in part
  // Always counted by today's estimates: world() and given() make the list before they change anything, so an answer never depends on what was asked before
  let noticeCache = {}, noticeList = null, trial = false;       // trial = inside world()
  const noticeOf = d => { const c = day(d), all = M.faculties.reduce((a, f) => a + f.n, 0); return [presence(c), c.ders, c.vize ? M.faculties.reduce((a, f) => a + (c.vize[f.id] ? f.n : 0), 0) / all : 0]; };
  const noticeBase = () => { if (noticeList) return noticeList; const m = new Map(), end = M.periods.at(-1).to; for (let d = M.periods[0].from; d <= end; d = addDays(d, 1)) m.set(d, noticeOf(d)); return noticeList = m; };
  const noticeDays = (from, date) => noticeCache[from + date] ||= (() => { const l = noticeBase(); let a = 0, b = 0; for (let i = 0; i <= 60; i++) { const d = addDays(date, -i); if (d < from) break; const [here, ders, busy] = l.get(d) || noticeOf(d), n = here * (i ? 1 : M.haber.bugun); if (!ders) { b += n; continue; } a += n * ders * (1 - busy); b += n * busy; } return [a, b]; })();
  // Share of the usual audience that hears about it in time. o.duyuru = date the announcement starts; without it there was time enough. A match needs no announcement
  const heard = (o, date, h) => o.host ? 1 : (o.duyuru ? heardFrom(o, o.duyuru, date) : 1) * moved(o, date, h);
  const heardFrom = (o, from, date) => { const [a, b] = noticeDays(from, date), H = M.haber; return Math.min(1, (1 - Math.exp(-(a + b * H.evde) * (M.promo[o.promo] || 1) / H.gun)) / (1 - Math.exp(-H.tam / H.gun))); };
  // o.eski = { date, h, karar }: the event was announced for that day and hour and the change became known on day karar. Some of its audience hears it from the club at once, the others must be told again.
  // A new hall alone needs no new announcement: a sign on the old door is enough
  const moved = (o, date, h) => { const e = o.eski; if (!e || e.date === date && (h === undefined || e.h === h) || e.karar <= o.duyuru) return 1; const b = M.yedek.bilen; return b + (1 - b) * heardFrom(o, e.karar, date); };
  // The latest day to start announcing without losing more than 5%
  const announceBy = (o, date) => { for (let i = 0; i <= 60; i++) { const d = addDays(date, -i); if (heard({ ...o, duyuru: d }, date) >= .95) return d; } return addDays(date, -60); };

  /* the hour of an event, seen from the students' day */
  const dayFacts = new WeakMap(), facts = c => { let f = dayFacts.get(c); if (!f) dayFacts.set(c, f = { mood: {} }); return f; }, ramp = (h, [a, b]) => clamp((h - a) / (b - a), 0, 1);
  // Share of the audience in the mood for a night out at hour h: their classes are over and the evening is coming. Friends count, so everybody feels it.
  // Evening students (night = true) have friends among themselves
  const evening = (c, target, h, night) => {
    const m = facts(c).mood, l = m[(night ? 'n:' : '') + (target || 'all')] ||= (() => { const r = new Float64Array(30); let n = 0; for (const s of segs) { if ((s.prog === 'evening') !== night || !inTarget(s, target)) continue; const b = blocks(s, c), end = b.length ? b.at(-1)[1] : 0; n += s.n; for (let i = 0; i < 30; i++) if (end <= 9 + i / 2) r[i] += s.n; } return r.map(x => x / (n || 1)); })();
    return l[clamp(Math.round((h - 9) * 2), 0, 29)] * ramp(h, M.saat.keyif);
  };
  // Classes that start the next morning at nine or earlier
  const earlyNext = c => facts(c).next ||= (() => { const d = day(addDays(c.date, 1)); return new Set(segs.filter(s => blocks(s, d)[0]?.[0] <= 9)); })();
  // The same for all day students and for all evening students: evening type, working-hours type, food at meal times. o.yok = what if this effect did not exist
  const moodOf = (o, c, h, end, night) => {
    const t = M.cats[o.cat].aksam; let f = 1; if (o.duz) return 1;
    if (t > 0 && o.yok !== 'keyif') f *= 1 - t * (1 - evening(c, o.target, h, night)); if (t < 0 && o.yok !== 'mesai') f *= 1 + t * ramp((h + end) / 2, M.saat.mesai);
    if (o.cat === 'yemek' && o.yok !== 'ogun') f *= 1 - M.saat.ogun * (1 - Math.min(1, c.ram ? overlap(h, end, c.sunset, c.sunset + 2) : Math.max(overlap(h, end, 12, 14), overlap(h, end, 18, 20.5))));
    return f;
  };
  // What each effect of the hour costs at r: people who would also come without it. done = share of the audience whose classes are over by then
  const HOUR = ['keyif', 'mesai', 'ogun', 'erken', 'yorgun', 'ogle', 'sabah'];
  const hourCost = (o, c, r) => ({ lost: HOUR.map(q => [q, attend({ ...o, yok: q }, c, r.h, r.v).demand - r.demand]).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]), done: (() => { let n = 0, t = 0; for (const s of segs) if (inTarget(s, o.target)) { t += s.n; if ((blocks(s, c).at(-1)?.[1] || 0) <= r.h) n += s.n; } return n / (t || 1); })() });
  // One class of students: up early for it, tired after a long day, their only lunch break, up early tomorrow. b = their classes that day, had = class hours before the event
  const ownHour = (o, c, s, h, end, b, had, last, next) => {
    const G = M.saat; let f = 1; if (o.duz) return 1;
    if (!last && o.yok !== 'erken') f *= clamp(1 - G.erken * (G.kalk[b.length ? 0 : 1] - h), .2, 1);
    if (had > 4 && o.yok !== 'yorgun') f *= 1 - G.yorgun * (had - 4);
    if (last >= 11 && next <= 14.5 && o.cat !== 'yemek' && !c.ram && o.yok !== 'ogle' && overlap(h, end, 12, 13.5) > .5) f *= 1 - G.ogle;
    if (end + G.eve > 22 && o.yok !== 'sabah' && earlyNext(c).has(s)) f *= Math.max(.2, 1 - G.sabah * (end + G.eve - 22));
    return f;
  };
  const want = (t, o) => { const a = M.types[t].ilgi[o.cat] / 100; if (!o.cat2) return a; const b = M.types[t].ilgi[o.cat2] / 100; return a * .95 + .5 * Math.max(0, b - a); };
  const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
  const inTarget = (s, t) => !t || t === 'all' || (t.startsWith('muh:') ? s.dept === t.slice(4) : s.fac.id === t);
  const reachLen = (t) => M.yol.mesafe * clamp(.62 + t * .025, .35, 1);

  // How much two events compete for the same students: most in the same hour, less on the same day, a little on the next day
  const compete = (gap, h, end, h2, end2) => gap === 0 ? h - .25 < end2 && h2 - .25 < end ? M.rival.saat : M.rival.gun : Math.abs(gap) === 1 ? M.rival.ertesi : 0;
  const clash = (h, end, h2, end2) => h - .5 < end2 && h2 - .5 < end;      // same hall: half an hour to change over
  const holder = (o, c, h, v) => c.camp.find(e => e.id !== o.self && !e.gap && e.v === v.id && clash(h, h + o.dur, e.h, e.h + e.dur));   // who has the hall then

  // An event for a small group draws a bigger share of it than one for the whole campus. drawOf = share of the interested, free and near students who come, with the promotion
  const sizes = new Map(), sizeOf = t => { t ||= 'all'; let n = sizes.get(t); if (n === undefined) sizes.set(t, n = segs.reduce((a, s) => a + (inTarget(s, t) ? s.n : 0), 0)); return n; };
  const draw = o => Math.min(M.kitle.en, (M.kitle.kisi / (sizeOf(o.target) || 1)) ** M.kitle.us) * (M.promo[o.promo] || 1), drawOf = o => Math.min(.95, M.conv * draw(o));
  // A hall that is mostly empty is worth less than its number of people; a day off and an unusual hour must beat the usual ones clearly
  const roomy = (fill, v) => { const low = v.meydan ? M.dolu.meydan : M.dolu.bos; return 1 - (1 - low) * Math.max(0, 1 - fill / M.dolu.yari) ** 2; };
  const usual = (o, c, h) => { const G = M.saat, q = G.olagan[o.cat]; if (!q || o.host) return 1; const a = c.weekend || c.hol || !c.ders ? Math.min(q[0], G.tatil) : q[0], b = q[1] + (c.ram ? 1 : 0); return 1 - Math.min(G.enCok, G.disi * Math.max(0, a - h, h - b)); };
  const habit = (o, c, h) => (c.weekend || c.hol ? 1 - M.haftaici : 1) * usual(o, c, h);
  const inBad = (v, cold) => v.open ? cold ? .3 : M.yedek.yagmur : cold ? .8 : .95;       // share that still comes in a storm or in heavy rain
  let calm = null;                                // foot traffic to use instead of working it out again (confidence check)
  // Expected attendance of one event at one place and time. detail = also return who comes and why.
  // Share of the interest that is left when an event is shorter than a full programme of its kind. An event without a programme (a festival: students come and go) loses nothing
  // The audience of an event class by class, in two parts: what is the same all day (crew) and what is the same in every hall at one hour (audience). attend asks for the same hour in about twenty halls, so the last ones are kept.
  // Whatever changes M or a timetable must empty them: world, given, tellHours and resetFlow do
  let audiences = new Map(), crews = new Map(), mixes = new WeakMap(), days_ = 0; const dayId = new WeakMap();
  const forget = () => { sizes.clear(); audiences = new Map(); crews = new Map(); mixes = new WeakMap(); }, mixOf = c => { let m = mixes.get(c); if (!m) mixes.set(c, m = homeMix(c)); return m; };
  const themeOf = o => e => e.tema.includes(o.cat) ? 1 : e.tema.includes(o.cat2) ? .5 : 0;
  const crew = (o, c, key) => {
    const old = crews.get(key); if (old) return old; if (crews.size > 60) crews.clear();
    const pres = presence(c), themed = themeOf(o), list = segs.filter(s => inTarget(s, o.target) || o.credit && inTarget(s, o.credit)), n = list.length, some = c.camp.some(e => e.id !== o.self && e.target && e.target !== 'all'), rivals = c.camp.filter(e => e.id !== o.self);
    // own = what helps one class only: a day of its faculty, the week after its midterms
    const fun = !o.host && M.iyilik.eglence.includes(o.cat), own = s => { let f = fun && c.rahat?.[s.fac.id] && !sits(s, c) ? 1 + M.iyilik.rahat : 1; for (const { e, gap } of c.iyi) if (e.fac?.includes(s.fac.id)) f *= 1 + e.artis * themed(e) * (1 - gap / (M.iyilik.yakin + 1)); return f; };
    const who = s => some ? s.fac.id + rivals.map(e => +inTarget(s, e.target)).join('') : s.fac.id, D = { n, seg: list, who, rivals, kinds: [], names: [], mix: [], pool: 0, blocks: [], online: [] };      // kinds = classes with the same interests and the same rival events
    for (const q of ['here', 'load', 'ease', 'own', 'friend']) D[q] = new Float64Array(n); for (const q of ['fac', 'credit', 'night', 'kind']) D[q] = new Uint8Array(n); const kindNo = new Map();
    list.forEach((s, i) => {
      const q = who(s); if (!kindNo.has(q)) { kindNo.set(q, D.kinds.length); D.kinds.push(s); D.names.push(q); D.mix.push(TYPES.map(t => (s.fac.mix[t] || 0) / 100)); }
      let load = 1; for (const q of c.proj) if (s.fac.id === q.fac && s.dept === q.dept && s.year === q.year) load *= 1 - q.load;
      if (c.odev && !sits(s, c)) load *= c.odev[s.fac.id] ?? 1;                // a midterm week has its own share
      D.kind[i] = kindNo.get(q); D.here[i] = s.n * pres; D.load[i] = load; D.ease[i] = ease(s, c); D.own[i] = own(s); D.friend[i] = .06 + .4 * (s.fac.mix.sosyal || 0) / 100; D.fac[i] = facNo.get(s.fac.id); D.credit[i] = o.credit && inTarget(s, o.credit) ? 1 : 0; D.night[i] = s.prog === 'evening' ? 1 : 0;
      D.blocks.push(blocks(s, c)); D.online.push(online(s, c)); D.pool += D.here[i];
    });
    crews.set(key, D); return D;
  };
  const audience = (o, c, h, end, ext, days) => {
    let id = dayId.get(c); if (!id) dayId.set(c, id = ++days_); const mine = `${id}|${o.cat}|${o.cat2 || ''}|${o.target || ''}|${o.credit || ''}|${o.host || ''}|${o.self || ''}`, key = `${mine}|${h}|${o.dur}|${o.promo || ''}|${o.yok || ''}|${o.duz ? 1 : 0}${o.derssiz ? 1 : 0}`, old = audiences.get(key); if (old) return old;
    if (audiences.size > 200) audiences.clear();
    const D = crew(o, c, mine), n = D.n, daily = moodOf(o, c, h, end, false), night = moodOf(o, c, h, end, true), on = e => overlap(h - .5, end, e.at, e.at + e.len) > 0, themed = themeOf(o);
    const W = {}, byType = {}, like = new Float64Array(D.kinds.length);      // willingness per faculty: persona by persona, minus who prefers the rival event
    const eager = TYPES.map(t => { let w = want(t, o) ** 1.6; for (const e of ext) if (e.cat) w *= 1 - e.pull * M.types[t].ilgi[e.cat] / 100; for (const e of days) if (on(e) && !themed(e)) w *= 1 - e.pull * M.types[t].ilgi[e.cat] / 100; return w; });
    // other clubs' events that day and the days around it: a student who likes several picks one, in proportion to interest (as in the shared week)
    const foes = D.rivals.map(e => ({ target: e.target, w: TYPES.map(t => want(t, e) * draw(e) * compete(e.gap, h, end, e.h, e.h + e.dur)) })), wish = foes.length && TYPES.map(t => want(t, o) * draw(o));
    D.kinds.forEach((s, q) => { const mix = D.mix[q], on = foes.filter(e => inTarget(s, e.target)); let sum = 0; const l = []; for (let i = 0; i < TYPES.length; i++) { let w = mix[i] * eager[i]; if (on.length && w) w *= wish[i] / on.reduce((a, e) => a + e.w[i], wish[i]); sum += w; l.push(w); } W[D.names[q]] = like[q] = sum; byType[D.names[q]] = l; });
    const base = new Float64Array(n), campus = new Float64Array(n), own = new Float64Array(n), free = new Float64Array(n), busyAt = new Uint8Array(n), { here } = D; let freeN = 0, near = 0;
    for (let i = 0; i < n; i++) {
      const s = D.seg[i], b = D.blocks[i], net = D.online[i]; let busy = 0, last = 0, next = 99, had = 0;
      for (let q = 0; q < b.length; q++) { const a = b[q][0], e = b[q][1]; busy = Math.max(busy, Math.min(1, overlap(h - .25, end, a, e))); if (e <= h) { last = Math.max(last, e); had += e - a; } if (a >= end) next = Math.min(next, a); }
      for (let q = 0; q < net.length; q++) busy = Math.max(busy, Math.min(1, overlap(h - .25, end, net[q][0], net[q][1])));
      const f = o.derssiz ? 1 : 1 - M.attendClass * busy;                       // derssiz = what if nobody had a class at that hour
      const onCampus = busy ? (o.derssiz ? .9 * M.attendClass : 0) : M.attendClass * (next < 99 ? (last ? .9 : .9 * clamp(1 - (next - end) / 2, 0, 1)) : last ? clamp(1 - (h - last) / M.yol.kal, 0, 1) : 0);   // nobody arrives hours before the first class
      free[i] = f; campus[i] = onCampus; busyAt[i] = busy ? 1 : 0; base[i] = D.credit[i] ? here[i] * f * .7 * D.load[i] : here[i] * f * D.load[i] * D.ease[i] * D.own[i]; own[i] = ownHour(o, c, s, h, end, b, had, last, next);
      freeN += here[i] * f; near += here[i] * onCampus;
    }
    const A = { D, base, campus, own, free, busy: busyAt, like, mood: [daily, night], freeN, near, W, byType, foes: foes.length }; audiences.set(key, A); return A;
  };
  const facNo = new Map(M.faculties.map((f, i) => [f.id, i]));
  const fullness = o => { const p = M.sure.program[o.cat]; return p ? Math.max(.4, 1 - M.sure.kisa * Math.max(0, p.tam - o.dur)) : 1; };
  const attend = (o, c, h, v, detail) => {
    const end = h + o.dur, fit = v.fit[o.cat] ? (o.cat2 ? v.fit[o.cat] * .85 + (v.fit[o.cat2] || .3) * .15 : v.fit[o.cat]) : 0;
    if (!fit || (o.env === 'in' && v.open) || (o.env === 'out' && !v.open)) return null;
    if (o.duyuru && c.date < o.duyuru) return null;             // over before anybody could hear about it
    const ext = c.ext.filter(e => e.id !== o.host && overlap(h - .5, end, e.at - (M.yolda[e.tur] || 0), e.at + e.len) > 0);
    if (ext.some(e => e.bina) && v.sinav || !o.dolu && c.camp.length && holder(o, c, h, v)) return null;   // dolu = what if the hall were free
    const days = fest(c), on = e => overlap(h - .5, end, e.at, e.at + e.len) > 0; if (!o.dolu && days.some(e => e.yer === v.id && on(e))) return null;       // the festival has the place
    const themed = e => e.tema.includes(o.cat) ? 1 : e.tema.includes(o.cat2) ? .5 : 0, light = h < Math.min(19, c.sunset);
    let gain = c.bahar && light && !o.host ? v.open ? 1 + M.iyilik.acik : 1 - M.iyilik.kapali : 1; for (const { e, gap } of c.iyi) if (!e.fac) gain *= 1 + e.artis * themed(e) * (1 - gap / (M.iyilik.yakin + 1));
    const T = c.temp(h + o.dur / 2), L = reachLen(T), hm = mixOf(c), vid = 'v:' + v.id;
    const told = heard(o, c.date, h); let k = drawOf(o) * told * fit * (c.weekend || c.hol ? M.cats[o.cat].weekend : 1);
    const open = v.open ? clamp((T + 8) / 22, .04, 1) * (c.snow || c.rain ? inBad(v, c.snow) : 1) : c.snow || c.rain ? inBad(v, c.snow) : 1;
    const iftar = c.ram && overlap(h, end, c.sunset - .75, c.sunset + 1) > 0 ? .25 : 1;
    const fast = c.ram && o.cat === 'yemek' && h < c.sunset - .75 ? .15 : 1;
    const cuma = c.dow === 5 && overlap(h, end, 12, 13.5) > .25 ? .75 : 1;
    const late = end > 22.5 ? .55 : 1;
    const paid = o.paid ? (+c.date.slice(8) >= 6 && +c.date.slice(8) <= 14 ? .75 : .55) : 1;
    k *= gain * open * iftar * fast * cuma * late * paid * (o.host ? 2 : fullness(o));   // a match everybody already knows about needs no promotion
    const A = audience(o, c, h, end, ext, days), rf = [];
    const ride = hm.sehir * Math.exp(-(stopNear[vid] ??= Math.min(...M.stops.map(s => dist(vid, s.id)))) / L), dorm = hm.kiz * Math.exp(-dist(vid, 'kiz') / L) + hm.bati * Math.exp(-dist(vid, 'bati') / L);
    const rHome = dorm + ride * M.yol.sehir, rFree = o.yakin ? rHome : dorm + ride * M.yol.bosgun;   // on a day without class the bus ride is only for the event; yakin = what if it were not
    // whoever is at a festival is close by, for something like it or a while after it: nobody leaves it for something else
    const by = days.map(e => [e, Math.exp(-dist(vid, 'v:' + e.yer) / L), h < e.at ? 0 : clamp(1 - (h - e.at - e.len) / M.yol.kal, 0, 1)]).filter(q => q[2] && (themed(q[0]) || !on(q[0])));
    M.faculties.forEach((f, i) => { rf[i] = Math.exp(-dist(vid, f.id) / L); });
    let planned = 0, friends = 0; const byFac = {}, segOut = [], prof = {}, { D, freeN, near } = A, { pool } = D;
    for (let q = 0; q < D.n; q++) {
      const onCampus = A.campus[q], away = D.blocks[q].length ? rHome : rFree; let there = away; if (by.length && !A.busy[q]) for (const [e, near, part] of by) there += joins(D.seg[q], e, c) * part * Math.max(0, near - there);
      const reach = onCampus * rf[D.fac[q]] + (1 - onCampus) * there, credit = D.credit[q];
      const n = credit ? A.base[q] : A.base[q] * reach * A.like[D.kind[q]] * k * A.mood[D.night[q]] * A.own[q], fr = credit ? 0 : n * D.friend[q];
      planned += n; friends += fr;
      if (detail) {
        const s = D.seg[q], here = D.here[q], p = prof[s.fac.id] ||= { n: 0, ders: 0, sinav: 0, yer: 0, saat: 0, orada: 0 }; byFac[s.fac.id] = (byFac[s.fac.id] || 0) + n + fr; segOut.push([s, n + fr]);
        p.n += here; p.ders += here * A.free[q]; p.sinav += here * (D.load[q] * D.ease[q]); p.yer += here * reach; p.saat += here * (A.mood[D.night[q]] * A.own[q]); p.orada += here * onCampus;      // what the faculty has of everything an audience needs
      }
    }
    let walkin = 0;
    if (h < 20 && (!o.target || o.target === 'all')) {
      const F = (calm?.[c.key + o.cat] || flow(c, o.cat)).hit, sl = slotOf(h); let m = 0;
      for (const i of around(vid)) m = Math.max(m, (F[(sl - 1) * N + i] || 0) + (F[sl * N + i] || 0));
      walkin = m * M.yol.gecen * (v.open ? 1 : .5) * fit * open * iftar * fast;
    }
    const demand = planned + friends + walkin, people = Math.min(demand, v.cap), fill = people / v.cap;
    // wet = people in bad weather, air = what its chance leaves of the worth of this place: the same mean over good and bad days as over the worlds
    const dry = people * roomy(fill, v), wet = c.risk ? Math.min(v.cap, demand * inBad(v, c.cold)) : people, air = c.risk && dry ? (wet * roomy(wet / v.cap, v) / dry) ** c.risk : 1;
    const r = { date: c.date, h, v, people, demand, fill, cap: v.cap, wet, air, score: dry * air * habit(o, c, h) };
    if (detail) Object.assign(r, { planned, friends, walkin, pool, free: freeN / (pool || 1), near, byFac, segOut, prof, byType: A.byType, W: A.W, who: D.who, foes: A.foes, ext, T, open, iftar, cuma, late, heard: told, credit: !!o.credit, c, L });
    return r;
  };
  // What every helpful day does to an event at r: [{ tur, e, gap, n }], n = people more (or fewer) than without it. tur: gun = theme day, senlik = big campus day, rahat = the week after midterms, bahar = first warm days
  const helps = (o, r, c = r.c) => {
    const n = q => Math.min(r.v.cap, attend({ ...o, dolu: 1 }, { ...c, ...q }, r.h, r.v)?.demand || 0), now = n({}), out = [], add = (tur, q, more) => { const d = now - n(q); if (Math.abs(d) >= 3 && Math.abs(d) >= .02 * now) out.push({ tur, n: d, ...more }); };
    for (const q of c.iyi) if (q.e.gel || q.e.tema.includes(o.cat) || q.e.tema.includes(o.cat2)) add(q.e.gel ? 'senlik' : 'gun', { iyi: c.iyi.filter(x => x !== q), key: c.key + (q.e.gel ? '-' + q.e.id : '') }, q);
    if (c.rahat) add('rahat', { rahat: null }); if (c.bahar) add('bahar', { bahar: 0 }); return out.sort((a, b) => b.n - a.n);
  };
  const aroundCache = {};
  const around = id => aroundCache[id + place[id]] ||= (() => { const c = place[id], r = []; for (let i = 0; i < N; i++) if (Math.hypot(X(i) - X(c), Y(i) - Y(c)) < 90) r.push(i); return r; })();

  // What an event at r takes away from the events of other clubs around it: [{ e, n, lost }], n = who still comes to e
  const toll = (o, r, sc = {}) => {
    const me = { ...o, id: o.self || 'me', date: r.date, h: r.h, v: r.v.id }, rest = (sc.camp || []).filter(e => e.id !== me.id), at = (e, camp) => attend({ ...e, env: 'any', self: e.id }, day(e.date, { ...sc, camp }), e.h, M.venues.find(v => v.id === e.v))?.people || 0;
    return rest.filter(e => Math.abs(dayDiff(e.date, r.date)) <= 1).map(e => { const n = at(e, [...rest, me]); return { e, n, lost: at(e, rest) - n }; });
  };

  const planEvent = (o, sc = {}) => {
    const all = [], grid = [], rivals = [];     // rivals = the three best places of every hour, enough to find the winner again when the estimates move
    for (let d = 0; d < o.days; d++) {
      const c = day(addDays(o.from, d), sc), row = [];
      for (let h = 9; h + o.dur <= 23; h += .5) {
        let best = null; const at = [];
        for (const v of M.venues) { if (o.venue && v.id !== o.venue || v.cap < (o.minCap || 0)) continue; const r = attend(o, c, h, v); if (r) { all.push(r); at.push(r); if (!best || r.score > best.score) best = r; } }
        row.push({ h, best }); rivals.push(...at.sort((a, b) => b.score - a.score).slice(0, 3));
      }
      grid.push({ c, row });
    }
    all.sort((a, b) => b.score - a.score);
    // The highest estimate often wins by a hair. Among the options close to it, the one that holds up best when the estimates move comes first
    const high = all[0], close = all.filter(r => r.score >= NEAR * high.score).slice(0, 120), S = steady(o, close, sc), order = trial ? all : [...close.sort((a, b) => S.get(b) - S.get(a)), ...all.slice(close.length)];
    const top = [];                               // different day or different place, not the same hour shifted by 30 minutes
    for (const r of order) { if (top.length >= 5) break; if (!top.some(t => t.date === r.date && (t.v === r.v || Math.abs(t.h - r.h) < 2) || t.v === r.v && top.filter(q => q.v === r.v).length >= 2)) top.push(r); }
    const work = all.filter(r => r.v === top[0]?.v && r.h >= 10 && r.h <= 20).map(r => r.people).sort((a, b) => a - b);
    return { top: top.map(r => attend(o, day(r.date, sc), r.h, r.v, true)), grid, high: high && attend(o, day(high.date, sc), high.h, high.v, true), rivals: rivals.filter(r => r.score > .5 * high.score), typical: work[work.length >> 1] || 0 };
  };

  // What would bring more people: a second theme, stronger promotion, or turning a rival match into the event
  const grow = (o, best, sc = {}) => {
    const c = day(best.date, sc), out = [];
    const base = attend(o, c, best.h, best.v).demand;
    if (!o.cat2) { const g = CATS.filter(k => k !== o.cat).map(k => [k, attend({ ...o, cat2: k }, c, best.h, best.v).demand]).sort((a, b) => b[1] - a[1])[0]; out.push({ tur: 'tema', cat: g[0], from: base, to: g[1] }); }
    if (o.promo !== 'guclu') out.push({ tur: 'tanitim', from: base, to: attend({ ...o, promo: 'guclu' }, c, best.h, best.v).demand });
    let m = null;
    for (let d = 0; d < o.days; d++) { const cd = day(addDays(o.from, d), sc); for (const e of cd.ext) if (e.tur === 'mac') for (const v of M.venues) { if (v.open || !v.fit.sinema) continue; const s = attend({ ...o, cat: 'spor', cat2: null, host: e.id, dur: e.len, env: 'any', paid: 0, credit: null }, cd, e.at - .5 | 0, { ...v, fit: { spor: v.fit.sinema } }); if (s && (!m || s.people > m.to)) m = { tur: 'mac', ext: e, v, to: s.people }; } }
    if (m) out.push(m);
    return out;
  };

  // Fewer than M.kitle.az people at r: the next wider audience with enough of them on the same day and at the same hour, { target, n = people, v }. Without target nobody else would come either. null = there are enough. n = people expected at r
  const widen = (o, r, sc = {}, n = r.demand) => {
    if (n >= M.kitle.az || o.credit) return null; const c = day(r.date, sc); let last = {};
    for (const target of [...(o.target?.startsWith('muh:') ? ['muh'] : []), ...(o.target && o.target !== 'all' ? ['all'] : [])]) { let b = null; for (const v of M.venues) { const x = attend({ ...o, target }, c, r.h, v); if (x && (!b || x.score > b.score)) b = x; } if (b && b.people > n) last = { target, n: b.people, v: b.v }; if (b?.people >= 2 * M.kitle.az) break; }
    return last;
  };
  // r leaves most of its hall empty: the best hall on that day and at that hour that is much fuller and costs few people, or null
  const snug = (o, r, sc = {}) => {
    if (r.fill >= M.dolu.az || r.v.meydan) return null; const c = day(r.date, sc); let b = null;
    for (const v of M.venues) { if (v === r.v || v.cap < (o.minCap || 0)) continue; const x = attend(o, c, r.h, v); if (x && x.fill >= 2 * r.fill && x.people >= .85 * r.people && (!b || x.score > b.score)) b = x; } return b;
  };

  /* ---------- one week, many events ---------- */
  const groupOf = s => s.fac.id + (s.dept ? ':' + s.dept : ''), GROUPS = [...new Set(segs.map(groupOf))], groupSeg = GROUPS.map(g => segs.find(s => groupOf(s) === g)), groupNo = segs.map(s => GROUPS.indexOf(groupOf(s))), TN = TYPES.length;
  let slotCache = {};
  // One event at one place and hour, with the audience split by group of students and student type
  const cut = (o, c, h, v) => {
    const x = attend(o, c, h, v, true), D = new Float64Array(GROUPS.length * TN); if (!x) return null;
    for (const [s, n] of x.segOut) { const g = groupNo[s.i], q = x.who(s), w = x.byType[q], sum = x.W[q] || 1; for (let t = 0; t < TN; t++) D[g * TN + t] += n * w[t] / sum; }
    const cells = []; D.forEach((n, i) => n > .001 && cells.push([i / TN | 0, i % TN, n]));
    return { date: c.date, h, v, dur: o.dur, cap: x.cap, score: x.score, air: x.air, alone: x.people, walkin: x.walkin, cells, off: habit(o, c, h) };
  };
  // Every sensible place and hour for one event, with the audience split by group of students and student type
  const slotsFor = (o, from, days, sc) => {
    const key = JSON.stringify([o.cat, o.target, o.dur, o.promo, o.env, o.fixed, o.duyuru, from, days, sc, place]); if (slotCache[key]) return slotCache[key];
    { const l = Object.keys(slotCache); if (l.length > 40) for (const k of l.slice(0, 20)) delete slotCache[k]; }      // about 5 MB each
    const all = [];
    for (let d = 0; d < days; d++) { const c = day(addDays(from, d), sc); for (let h = 9; h + o.dur <= 23; h += .5) for (const v of M.venues) { const r = attend(o, c, h, v); if (r && r.people >= 1) all.push([r, c]); } }
    all.sort((a, b) => b[0].score - a[0].score);
    const pin = o.fixed && all.filter(([r]) => r.date === o.fixed.date && r.h === o.fixed.h && r.v.id === o.fixed.v), seen = {};
    const keep = pin?.length ? pin : all.filter(([r], i) => { const k = r.date + r.h; seen[k] = (seen[k] || 0) + 1; return i < 30 || seen[k] <= 2 && r.score > .35 * all[0][0].score; });
    return slotCache[key] = keep.map(([r, c]) => cut(o, c, r.h, r.v));
  };
  const aims = o => groupSeg.map(s => inTarget(s, o.target) ? 1 : 0);
  // Several events share the same students. sel = where each event stands; people(sel, i) = who is left for event i
  const crowd = (ev, from) => {
    const n = ev.length;
    // Groups of students targeted by exactly the same events behave alike: merge them, which leaves about 16 numbers per place and hour
    const sign = GROUPS.map((_, g) => ev.map(e => e.aims[g]).join('')), kinds = [...new Set(sign)], kindOf = sign.map(x => kinds.indexOf(x)), C = kinds.length * TN;
    for (const e of ev) {
      const like = TYPES.map(t => want(t, e.o) * draw(e.o));
      e.like = Float64Array.from({ length: C }, (_, i) => like[i % TN]); e.pull = e.like.map((w, i) => w * +kinds[i / TN | 0][ev.indexOf(e)]);
      e.slots = e.slots.map(s => { if (!s) return null; const D = new Float64Array(C); for (const [g, t, d] of s.cells) D[kindOf[g] * TN + t] += d; return { ...s, D, day: dayDiff(from, s.date), end: s.h + s.dur, hall: M.venues.indexOf(s.v) }; });
    }
    const rate = (a, b) => compete(a.day - b.day, a.h, a.end, b.h, b.end), sameHall = (a, b) => a.hall === b.hall && a.day === b.day && clash(a.h, a.end, b.h, b.end);
    // people at event i when the others stand where sel says; a student who likes several picks one, in proportion to interest
    const ks = new Float64Array(n), pulls = Array(n);
    const raw = (sel, i) => {
      const me = sel[i]; if (!me) return 0; let sum = me.walkin, m = 0; const { D } = me, { like } = ev[i];
      for (let j = 0; j < n; j++) if (j !== i && sel[j]) { const k = rate(me, sel[j]); if (k) { ks[m] = k; pulls[m++] = ev[j].pull; } }
      for (let c = 0; c < C; c++) { const d = D[c]; if (!d) continue; const l = like[c]; let all = l; for (let q = 0; q < m; q++) all += ks[q] * pulls[q][c]; sum += d * l / all; }
      return sum;
    };
    const people = (sel, i) => sel[i] ? Math.min(raw(sel, i), sel[i].cap) : 0;
    const tops = new Map(), alone = s => { let t = tops.get(s); if (t === undefined) { t = s.walkin; for (let c = 0; c < C; c++) t += s.D[c]; tops.set(s, t = Math.min(t, s.cap)); } return t; };      // without any other event
    return { ev, rate, sameHall, raw, people, alone };
  };
  // list = [{ id, ad, cat, target, dur, promo, fixed? }]. Returns every event twice: planned by its club alone, and planned together.
  // In the shared plan no club may lose more than M.fair of the people it would get on its own.
  const eventOf = e => ({ target: 'all', env: 'any', promo: 'normal', ...e });
  // Does the slow part of planWeek ahead of time, one event per step
  const prepareWeek = function* (list, from, days = 7, sc = {}) { for (const e of list) { slotsFor(eventOf(e), from, days, sc); yield; } };
  // old = { id: { date, h, v } }: the plan so far. It stays unless a new one is clearly better, so that adding or pinning one event does not move all the others
  const planWeek = (...a) => { const g = weekSteps(...a); let x; do x = g.next(); while (!x.done); return x.value; };
  // The same in steps, so that a page can keep working: yields nothing, returns the week
  const weekSteps = function* (list, from, days = 7, sc = {}, old = null) {
    const ev = list.map(e => { const o = eventOf(e); return { o, aims: aims(o), slots: slotsFor(o, from, days, sc) }; }), n = ev.length;
    const { rate, sameHall, raw, people, alone } = crowd(ev, from);
    const report = (sel, i) => {
      const me = sel[i]; if (!me) return null; const got = people(sel, i); let rival = null, lost = 0;
      for (let j = 0; j < n; j++) if (j !== i && sel[j]) { const l = people(sel.map((x, q) => q === j ? null : x), i) - got; if (l > lost) { lost = l; rival = j; } }
      return { ...me, people: got, demand: raw(sel, i), rival, lost, how: rival === null ? 0 : rate(me, sel[rival]) };
    };
    const free = (sel, i, s) => { for (let j = 0; j < n; j++) if (j !== i && sel[j] && sameHall(sel[j], s)) return false; return true; };
    // each club takes its own best free hall, in the order they signed up (fixed events first), without knowing about the other audiences
    const solo = ev.map(() => null), pinned = i => ev[i].slots.length === 1 ? 0 : 1, first = ev.map((_, i) => i).sort((a, b) => pinned(a) - pinned(b)); first.forEach(i => { const e = ev[i]; solo[i] = e.slots.find(s => free(solo, i, s)) || null; });
    const safe = (sel, i) => sel[i] ? people(sel, i) * sel[i].air : 0, floor = solo.map((_, i) => safe(solo, i) * (1 - M.fair)), fair = sel => sel.every((_, i) => safe(sel, i) >= floor[i] - 1e-6);      // counted with the weather each place has to fear
    const part = (s, m, i) => m * roomy(m / s.cap, s.v) * s.off * s.air - 5 * Math.max(0, floor[i] - m * s.air - 1e-6);
    const value = sel => { let v = 0; for (let i = 0; i < n; i++) if (sel[i]) v += part(sel[i], people(sel, i), i); return v; };
    // best place for event i while the others stay; returns whether it moved
    const settle = (sel, i, slots = ev[i].slots) => {
      const old = sel[i]; let bs = old, bv = old ? value(sel) + 1e-6 : -1e9;
      sel[i] = null; const rest = sel.map((s, j) => s && part(s, people(sel, j), j));      // the others without this event: right for all that do not compete with it
      let most = 1e-6; for (const m of rest) if (m) most += m;      // other events only take people away, so a place cannot be worth more than this and its own best case
      for (const s of slots) if (s !== old && most + part(s, alone(s), i) > bv && free(sel, i, s)) { sel[i] = s; let v = 0; for (let j = 0; j < n; j++) if (sel[j]) v += j !== i && !rate(sel[j], s) ? rest[j] : part(sel[j], people(sel, j), j); if (v > bv) { bv = v; bs = s; } }
      sel[i] = bs; return bs !== old;
    };
    const improve = sel => { for (let round = 0, moved = true; moved && round < 8; round++) { moved = false; for (let i = 0; i < n; i++) moved = settle(sel, i) || moved; } return sel; };
    // a wanted hall may be taken: take it anyway and find the other event a new place, if both together gain
    const push = sel => {
      for (let i = 0; i < n; i++) for (const s of ev[i].slots.slice(0, 25)) {
        const block = []; for (let j = 0; j < n; j++) if (j !== i && sel[j] && sameHall(sel[j], s)) block.push(j); if (block.length !== 1) continue;
        const j = block[0], oi = sel[i], oj = sel[j], v = value(sel); sel[i] = s; sel[j] = null; settle(sel, j, ev[j].slots.slice(0, 80));
        if (sel[j] && value(sel) > v + 1e-6) return true; sel[i] = oi; sel[j] = oj;
      }
      return false;
    };
    const r = rng(from + n), tries = [improve([...solo])];
    for (let k = 0; k < 60; k++) { const sel = ev.map(() => null); for (const [, i] of ev.map((_, i) => [r() + pinned(i), i]).sort((a, b) => a[0] - b[0])) settle(sel, i); tries.push(improve(sel)); yield; }   // other starting points, so that one early choice does not decide the week
    let best = [...solo]; tries.sort((a, b) => value(b) - value(a));
    for (const sel of tries.slice(0, 6)) { for (let k = 0; k < 5 && push(sel); k++) improve(sel); yield; }
    for (const sel of tries) if (fair(sel) && value(sel) > value(best) + 1e-6) best = sel;
    if (old) {
      const sel = ev.map(() => null), at = (e, q) => q && e.slots.find(s => s.date === q.date && s.h === q.h && s.v.id === q.v) || null;
      for (const i of first) { const s = pinned(i) ? at(ev[i], old[ev[i].o.id]) : ev[i].slots[0]; if (s && free(sel, i, s)) sel[i] = s; }
      for (const i of first) if (!sel[i]) settle(sel, i);
      const all = q => q.reduce((a, _, i) => a + safe(q, i), 0), still = sel.every((s, i) => s && s === at(ev[i], old[ev[i].o.id])) && Object.keys(old).length === n;   // still = only pinned in place: judged by people alone
      if (still ? all(sel) >= all(best) * (1 - M.yerinde) : fair(sel) && value(sel) >= value(best) * (1 - M.yerinde)) best = sel;
    }
    const rows = ev.map((e, i) => ({ o: e.o, solo: report(solo, i), joint: report(best, i) })), sum = (k, f) => rows.reduce((a, x) => a + (x[k]?.[f] || 0), 0);
    return { from, days, rows, solo: sum('solo', 'people'), joint: sum('joint', 'people'), soloAlone: sum('solo', 'alone'), jointAlone: sum('joint', 'alone'), cs: Array.from({ length: days }, (_, d) => day(addDays(from, d), sc)) };
  };

  /* ---------- stands ---------- */
  const markName = i => { let a = null, b = null; for (const [ad, lat, lon] of M.marks) { const [x, y] = xy({ lat, lon }), d = Math.hypot(X(i) - x, Y(i) - y); if (!a || d < a[1]) { b = a; a = [ad, d]; } else if (!b || d < b[1]) b = [ad, d]; } return a[1] < 70 ? a[0] + ' önü' : b[1] < 260 ? `${a[0]} - ${b[0]} arası` : a[0] + ' yolu'; };
  const reach = (k, p) => { const talk = Math.min(k, p * M.stant.konus); return talk + (k - talk) * M.stant.brosur; };
  let campusNodes;
  const standNodes = () => campusNodes ||= [...Array(N).keys()].filter(i => road[i] <= 130 && inCampus(i));
  const linger = (c, h) => clamp(.62 + c.temp(h) * .02, .25, 1) * (c.snow ? .55 : c.rain ? .7 : 1);     // cold, snow or rain: nobody stops
  // Share of interested passers-by who stop in one half hour of that day
  const stopping = (o, c) => s => M.stant.dur * linger(c, hourOf(s)) * (c.ram && o.cat === 'yemek' && hourOf(s) < c.sunset ? .15 : 1);
  const contacts = (o, c, F) => { const f = stopping(o, c); return (i, s) => F.hit[s * N + i] * f(s); };
  // Best day plan: closed, unattended (poster and flyers) or staffed, at every site, with a price for moving. Viterbi over half hours. got(i, s, p) = contacts at sites[i] in one half hour with p helpers, no = staffed half hours that are ruled out
  const priceOf = o => o.helper ?? 5;
  const dayPlan = (o, sites, got, F, no = new Set()) => {
    const cost = priceOf(o), S = [{ m: 'kapali' }]; sites.forEach((i, q) => S.push({ m: 'bos', i, q }, { m: 'acik', i, q }));
    const val = (st, s) => { const h = hourOf(s); if (st.m === 'kapali') return [0, 0, 0]; if (h < 8 || h >= 21) return [-99, 0, 0]; if (st.m === 'bos') { const k = got(st.q, s, 0); return [k - .2, k, 0]; } let b = [-99, 0, 0]; if (!no.has(s + '|' + st.i)) for (let p = 1; p <= o.staff; p++) { const k = got(st.q, s, p); if (k - p * cost > b[0]) b = [k - p * cost, k, p]; } return b; };
    const move = (a, b) => a.m === 'kapali' ? (b.m === 'kapali' ? 0 : b.m === 'acik' ? 9 : 4) : b.m === 'kapali' ? 0 : (a.i === b.i ? 0 : 14) + (b.m === 'acik' && a.m !== 'acik' ? 4 : 0);
    let V = S.map((st, i) => i ? -1e9 : 0); const back = [];
    for (let s = 0; s < SLOTS; s++) { const W = [], B = [], worth = S.map(b => val(b, s)[0]); S.forEach((b, j) => { let m = -1e9, k = 0; S.forEach((a, i) => { const v = V[i] - move(a, b); if (v > m) { m = v; k = i; } }); W[j] = m + worth[j]; B[j] = k; }); V = W; back.push(B); }
    let j = V.indexOf(Math.max(...V)); const seq = []; for (let s = SLOTS - 1; s >= 0; s--) { seq[s] = S[j]; j = back[s][j]; }
    for (let s = 0, e; s < SLOTS; s = e) {          // an empty table for one or two people is not worth carrying
      let sum = 0; for (e = s; e < SLOTS && seq[e] === seq[s]; e++) sum += val(seq[e], e)[1];
      if (seq[s].m === 'bos' && sum < 3) seq.fill(S[0], s, e);
    }
    const shifts = [], posts = []; let total = 0, hours = 0;
    seq.forEach((st, s) => { const [, got, p] = val(st, s), l = shifts.at(-1); total += got; hours += p / 2; if (st.i != null) posts.push([s, st.i, p]); if (l && l.m === st.m && l.i === st.i) { l.to = hourOf(s + 1); l.got += got; l.p = Math.max(l.p, p); } else shifts.push({ m: st.m, i: st.i, ad: st.i == null ? '' : markName(st.i), from: hourOf(s), to: hourOf(s + 1), got, p }); });
    return { seq, shifts, posts, total, hours };
  };
  // pass = how many different students walk past every shift
  const counted = (c, R) => { const list = trips(c); for (const b of R.shifts) b.pass = b.i == null ? 0 : differentPeople(c, b.i, b.from, b.to, list); return R; };
  // The stand plan of one day by today's estimates alone. safeStand is the advice
  const planStand = (o, sc = {}) => {
    const c = day(o.date, sc), F = flow(c, o.cat, o.target);
    const cont = contacts(o, c, F);
    standNodes();
    const sum = new Map(campusNodes.map(i => { let t = 0; for (let s = 0; s < SLOTS; s++) t += cont(i, s); return [i, t]; }));
    const sites = [], add = i => sites.every(j => Math.hypot(X(i) - X(j), Y(i) - Y(j)) > 85) && sites.push(i);
    const rank = [...campusNodes].sort((a, b) => sum.get(b) - sum.get(a)); for (const i of rank) { if (sites.length >= 14) break; add(i); }
    for (let s = 2; s < 26; s += 2) add(campusNodes.reduce((a, b) => cont(b, s) > cont(a, s) ? b : a));
    // What most clubs do today: two people in front of the dining hall from 9 to 17
    const y = around('yemek').reduce((a, b) => sum.get(b) > (sum.get(a) || 0) ? b : a, place.yemek), n = Math.min(2, o.staff); let old = 0; for (let s = slotOf(9); s < slotOf(17); s++) old += reach(cont(y, s), n);
    return { c, F, sites, ...counted(c, dayPlan(o, sites, (q, s, p) => reach(cont(sites[q], s), p), F)), naive: { total: old, hours: n * 8, i: y, n }, cont, best: s => sites.map(i => ({ i, ad: markName(i), k: cont(i, s), w: F.total[s * N + i] })).sort((a, b) => b.k - a.k) };
  };
  // The walkers of list who may stop, per site and slot, into K. on(a, b) = sites on that way
  const addUp = (list, on, target, like, K) => {
    const all = !target || target === 'all', aim = new Map(); if (!all) for (const s of segs) aim.set(s, inTarget(s, target));
    for (let j = 0; j < list.length; j++) {
      const t = list[j], q = on(t[1], t[2]); if (!q.length || t[3] < .01) continue; const sl = Math.round((t[0] - T0) * 2); if (sl < 0 || sl >= SLOTS || !all && !aim.get(t[5])) continue;
      const dir = t[4], s2 = dir === 'gel' ? sl ? sl - 1 : 0 : sl < SLOTS - 1 ? sl + 1 : sl, m = t[3] * HURRY[dir] * like[t[5].fac.id]; for (let i = 0; i < q.length; i++) { const at = q[i] * SLOTS; K[at + sl] += m * .68; K[at + s2] += m * .32; }
    }
  };
  // Contacts at the sites on that day in n worlds from first on: K = without helpers in the way of it, [site * SLOTS + slot]; bad = what bad weather leaves of them, per slot. Yields after every world
  const standWorlds = function* (o, sites, first, n, sc) {
    const via = {}, on = (a, b) => (via[a] ||= {})[b] ||= (() => { const s = new Set(path(a, b)); return sites.map((i, q) => s.has(i) ? q : -1).filter(q => q >= 0); })(), out = [];
    for (let k = 0; k < n; k++) {
      world(first + k, () => {
        const c = day(o.date, sc), K = new Float64Array(sites.length * SLOTS), like = Object.fromEntries(M.faculties.map(f => [f.id, interest(f, o.cat) / 100])), wet = day(o.date, { ...sc, [c.cold ? 'kar' : 'yagmur']: o.date });
        addUp(trips(c), on, o.target, like, K);
        const stops = stopping(o, c); for (let i = 0; i < K.length; i++) K[i] *= stops(i % SLOTS);
        out.push({ K, bad: Array.from({ length: SLOTS }, (_, s) => linger(wet, hourOf(s)) / linger(c, hourOf(s))), konus: M.stant.konus, brosur: M.stant.brosur });
      }); yield null;
    }
    return out;
  };
  // The stand plan of one day that holds up when the estimates move and it may rain. Chosen in the worlds that choose, by the geometric mean of the contacts minus the price of the helpers, and judged in the M.sapma.kez trials.
  // A staffed shift whose helpers do not bring more than their price on top of an empty table in M.stant.guven of them is ruled out and the day planned again. Yields after every world; the last value is the plan as in planStand, with the middle number of the trials everywhere:
  // shifts with ok = trials in which the shift is worth its helpers, low and high = 8 of 10 trials, all and net = contacts of every trial, without and with the price of the helpers, naive.total = the same for the usual stand,
  // sure = { kez, ok, low, half, high }: contacts per helper hour against the usual stand, bad = bad weather: { tur, sans, n = contacts if nothing is changed, keep = shifts still worth it, left = contacts of those }, whole = nothing to change
  const safeStand = function* (o, sc = {}, p = planStand(o, sc)) {
    const { kez, sec } = M.sapma, { guven } = M.stant, cost = priceOf(o), sites = [...p.sites, p.naive.i], L = p.sites.length, at = new Map(p.sites.map((i, q) => [i, q])), top = Math.max(o.staff, p.naive.n);
    const met = (w, q, s, n, wet) => { const k = w.K[q * SLOTS + s] * (wet ? w.bad[s] : 1), talk = Math.min(k, n * w.konus); return talk + (k - talk) * w.brosur; }, pick = yield* standWorlds(o, sites, kez + 1, sec, sc), T = yield* standWorlds(o, sites, 1, kez, sc);
    const G = new Float64Array(L * SLOTS * (top + 1)); for (let q = 0; q < L; q++) for (let s = 0; s < SLOTS; s++) for (let n = 0; n <= o.staff; n++) { let l = 0; for (const w of pick) l += Math.log1p(met(w, q, s, n)); G[(q * SLOTS + s) * (top + 1) + n] = Math.expm1(l / sec); } yield null;
    const no = new Set(), part = (l, wet) => T.map(w => l.reduce((a, [s, i, n]) => a + met(w, at.get(i), s, n, wet), 0)), price = l => l.reduce((a, q) => a + q[2] * cost, 0), pays = (l, wet) => { const x = part(l, wet), empty = part(l.map(([s, i]) => [s, i, 0]), wet), c = price(l); return x.filter((v, k) => v - empty[k] >= c).length; };
    let R, mine; for (let round = 0; ; round++) {
      R = dayPlan(o, p.sites, (q, s, n) => G[(q * SLOTS + s) * (top + 1) + n], p.F, no); mine = R.shifts.map(b => R.posts.filter(([s]) => hourOf(s) >= b.from && hourOf(s) < b.to)); yield null; let worst = null;
      R.shifts.forEach((b, i) => { b.all = part(mine[i]); if (b.m !== 'acik') return; b.ok = pays(mine[i]); if (b.ok < guven * kez && !(b.ok >= worst?.b.ok)) worst = { b, l: mine[i] }; });
      if (!worst || round > 30) break; for (const [s, i] of worst.l) for (const j of p.sites) if (Math.hypot(X(i) - X(j), Y(i) - Y(j)) < 200) no.add(s + '|' + j);
    }
    const all = part(R.posts), half = mid(all, .5), usual = T.map(w => { let a = 0; for (let s = slotOf(9); s < slotOf(17); s++) a += met(w, L, s, p.naive.n); return a; }), ratio = R.hours ? all.map((a, k) => a / R.hours / (usual[k] / p.naive.hours || 1e-9)) : [];
    for (const b of R.shifts) b.got = mid(b.all, .5); const sum = R.shifts.reduce((a, b) => a + b.got, 0) || 1; for (const b of R.shifts) b.got *= half / sum;
    let bad = null; if (p.c.chance >= .03 && R.hours) {
      const keep = R.shifts.map((b, i) => b.m === 'acik' && pays(mine[i], true) >= guven * kez), l = mine.filter((_, i) => keep[i]).flat();
      bad = { tur: p.c.cold ? 'kar' : 'yagmur', sans: p.c.chance, n: mid(part(R.posts, true), .5), keep: R.shifts.filter((_, i) => keep[i]).map(b => [b.from, b.to]), whole: R.shifts.every((b, i) => b.m !== 'acik' || keep[i]), left: mid(part(l, true), .5) };
    }
    for (const b of R.shifts) delete b.all; counted(p.c, R);
    yield { ...p, ...R, total: half, low: mid(all, .1), high: mid(all, .9), all, net: all.map(v => v - price(R.posts)), naive: { ...p.naive, total: mid(usual, .5) }, bad, sure: R.hours ? { kez, ok: ratio.filter(v => v > 1).length, low: mid(ratio, .1), half: mid(ratio, .5), high: mid(ratio, .9) } : null };
  };
  // Is another day clearly better for the stand? days = results of safeStand, me = the chosen one. ok = trials in which that day brings more after the helpers are paid
  const betterDay = (days, me) => { const score = d => mid(d.net, .5), x = days.filter(d => d !== me && d.hours).sort((a, b) => score(b) - score(a))[0]; if (!x) return null; const ok = x.net.filter((v, k) => v > me.net[k]).length, more = x.total - me.total; return ok >= M.stant.guven * M.sapma.kez && more >= 10 && score(x) >= 1.1 * score(me) ? { day: x, ok, more } : null; };

  // Worth of one contact at a stand per class of students: how much likelier they come. keep = part of the audience left after rival events
  const worthOf = (o, r, sc, keep) => {
    const c = day(r.date, sc), x = attend(o, c, r.h, r.v, true), base = drawOf(o) * heard(o, r.date), pres = presence(c), gain = new Map();
    keep ??= x ? Math.min(1, r.demand / x.demand) : 0;
    if (x && !o.credit) for (const [s, n] of x.segOut) { const I = s.n * pres * interest(s.fac, o.cat) / 100; gain.set(s, n / (I * base) * keep); }
    return { gain, lift: M.stant.davet * (1 - base), demand: x ? x.demand * keep : 0, keep };
  };
  // What stands could bring to the events of list = [{ o, r }]: the event, and its place and hour as attend, planEvent or planWeek return them. By today's estimates, each stand as if it were the only one.
  // all = for every class day before an event: good places, with every start, 1 or 2 hours and every number of helpers, for the trials to choose from. A little too weak is still welcome: they may do better there
  const offers = (list, staff, sc) => {
    const { unutma, gun, saat, enAz } = M.stant, all = [], low = .6;
    const ev = list.map(({ o, r }, e) => {
      const { gain, lift } = worthOf(o, r, sc), room = Math.max(0, r.v.cap - r.demand);
      for (let back = 0, used = 0; back <= 7 && used <= gun && lift && gain.size && room >= enAz; back++) {
        const cd = day(addDays(r.date, -back), sc); if (o.duyuru && cd.date < o.duyuru) break; if (!cd.ders) { if (!back) used++; continue; } used++;
        const F = flow(cd, o.cat, o.target, gain), worth = lift * unutma ** back, s0 = slotOf(8), last = Math.min(slotOf(20), back ? 99 : slotOf(r.h - .5)), T = last - s0; if (T < 2) continue;
        const slow = Array.from({ length: T }, (_, t) => M.stant.dur * linger(cd, hourOf(s0 + t))), near = standNodes().map(i => { let w = 0; for (let t = 0; t < T; t++) w += F.won[(s0 + t) * N + i]; return [w, i]; }).sort((a, b) => b[0] - a[0]).slice(0, 400);
        const A = new Float64Array(T), K = new Float64Array(T), net = b => b.extra - saat * b.p * (b.to - b.from);
        const each = (i, p, f) => {
          for (let t = 0; t < T; t++) { const at = (s0 + t) * N + i, k = F.hit[at] * slow[t]; K[t] = reach(k, p); A[t] = k > 0 ? K[t] / k * F.won[at] * slow[t] * worth : 0; }
          for (let t = 0; t + 2 <= T; t++) for (let l = 1; l <= 2 && t + 2 * l <= T; l++) { let extra = 0, contacts = 0; for (let q = t; q < t + 2 * l; q++) { extra += A[q]; contacts += K[q]; } if (extra >= low * enAz && extra > low * saat * p * l) f({ e, date: cd.date, from: hourOf(s0 + t), to: hourOf(s0 + t) + l, i, p, extra, contacts }); }
        };
        for (let p = 1; p <= staff; p++) {           // every number of helpers has its own list, so more helpers never take a good place away
          const top = new Map(), here = [], sites = [], add = i => sites.length < 8 && sites.every(j => Math.hypot(X(i) - X(j), Y(i) - Y(j)) > 60) && sites.push(i);
          for (const [, i] of near) each(i, p, b => { const q = b.from * 100 + (b.to - b.from) * 10; if (!(b.extra <= top.get(q)?.extra)) top.set(q, b); });
          for (const b of [...top.values()].sort((a, b) => net(b) - net(a))) add(b.i); if (sites.length) for (const [, i] of near) add(i);
          for (const i of sites) each(i, p, b => here.push(b)); all.push(...here.sort((a, b) => net(b) - net(a)).slice(0, 30));
        }
      }
      return { room: [room] };
    });
    return { ev, all };
  };
  // The stands of one event so far: sum = people they bring in every world, seen = share of every class that has walked past one of them, one row per world
  // Two sessions are one event: who has seen a stand for one knows about the other
  const begin = ev => ev.reduce((l, v, e) => { l.push({ v, mine: l[v.as]?.mine || [], sum: new Float64Array(v.room.length), seen: l[v.as]?.seen || new Float32Array(v.room.length * segs.length) }); return l; }, []);
  // Share of the passers-by of stand b who by habit walk past the stands so far too: the same way at the same hour. The others are any students of their class
  const again = (b, { v, mine }, k) => { let r = 1; for (const a of mine) r *= 1 - v.habit[k] * v.link(a.i, b.i) * overlap(a.from, a.to, b.from, b.to) / (b.to - b.from); return 1 - r; };
  // People stand b brings in every world on top of them: who has walked past one before is worth less, and there may be no seats left
  const adds = (b, st, x) => {
    const { v, mine, sum, seen } = st, S = segs.length;
    for (let k = 0; k < x.length; k++) {
      let part = 1; if (mine.length) { const l = again(b, st, k); let g = 0, old = 0; for (let j = k * S; j < (k + 1) * S; j++) if (b.G[j]) { g += b.G[j]; old += b.G[j] * (l + (1 - l) * seen[j]); } if (g) part = 1 - (1 - v.rest[k]) * old / g; }
      x[k] = Math.max(0, Math.min(b.X[k] * part, v.room[k] - sum[k]));
    }
    return x;
  };
  const take = (b, st, x) => { const S = segs.length; for (let k = 0; k < x.length; k++) { const l = again(b, st, k); st.sum[k] += x[k]; for (let j = k * S; j < (k + 1) * S; j++) st.seen[j] += b.R[j] * (1 - l) * (1 - st.seen[j]); } st.mine.push(b); };
  // Who a stand reaches: yeni = share of its passers-by who have not seen the event at a stand yet, kim = where the people it brings study, [name, share], most first
  const faces = (b, st, target) => {
    const S = segs.length, n = st.sum.length, by = {}; let all = 0, fresh = 0, sum = 0;
    for (let k = 0; k < n; k++) { const l = again(b, st, k); for (let c = 0; c < S; c++) { const j = k * S + c, s = segs[c], w = b.R[j] * s.n, old = l + (1 - l) * st.seen[j], g = b.G[j] * (1 - (1 - st.v.rest[k]) * old); all += w; fresh += w * (1 - old); if (g) { const q = target?.startsWith('muh') ? s.dept : s.fac.ad; by[q] = (by[q] || 0) + g; sum += g; } } }
    return { yeni: all ? fresh / all : 1, kim: Object.entries(by).map(([q, g]) => [q, g / sum]).sort((x, y) => y[1] - x[1]) };
  };
  // Always take the stand that brings the most for its helpers, in the geometric mean of the worlds, in which a bad world weighs more than a good one. It must pay off in M.stant.guven of them and bring enAz people in half of them.
  // There is one stand; it needs an hour to move. A smaller crew per stand can win in the end, so every size is tried
  const choose = ({ ev, all }, { staff = 2, hours = 3, max = 99 }) => {
    const { saat, enAz, guven } = M.stant, n = ev[0]?.room.length || 0, x = new Float64Array(n);
    const withCrew = crew => {
      const out = [], used = {}, now = begin(ev), list = all.filter(b => b.p <= crew).map(b => ({ b, most: 1e9, x: 0 })); let total = 0;
      const fits = b => (used[b.date] || 0) + b.to - b.from <= hours && out.every(a => a.date !== b.date || (a.i === b.i ? a.to <= b.from || b.to <= a.from : a.to + 1 <= b.from || b.to + 1 <= a.from));
      while (out.length < max) {
        let top = null, tv = 0;
        for (const q of list) {                     // most = what it was worth last time: it never gets better, so most of them need no second look
          const { b } = q; if (q.most <= tv || !fits(b)) continue; const cost = saat * b.p * (b.to - b.from); let log = 0, pays = 0, some = 0;
          adds(b, now[b.e], x); for (const v of x) { log += Math.log1p(v); if (v >= cost) pays++; if (v >= enAz) some++; }
          q.x = Math.expm1(log / n); q.most = pays >= guven * n && some >= n / 2 ? q.x - cost : 0; if (q.most > tv) { tv = q.most; top = q; }
        }
        if (!top) break; const { b } = top; take(b, now[b.e], adds(b, now[b.e], x));
        total += top.x; used[b.date] = (used[b.date] || 0) + b.to - b.from; out.push({ ...b, extra: top.x, ad: markName(b.i) });
      }
      return { stands: out, total };
    };
    return Array.from({ length: staff }, (_, i) => withCrew(i + 1)).reduce((a, b) => b.total > a.total + 1e-6 ? b : a);
  };
  const byTime = l => [...l].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.from - b.from), workOf = l => l.reduce((a, b) => a + b.p * (b.to - b.from), 0);

  /* ---------- how sure is the advice? ---------- */
  // World k: every estimate moves at random within M.sapma, all at once. f runs in that world, then everything is put back.
  // traffic = foot traffic of today's estimates: passers-by are a small part of an event, so only the share that joins moves, which saves most of the time
  const trafficOf = (list, sc) => { const r = {}; for (const [date, cat] of list) { const c = day(date, sc); r[c.key + cat] ||= flow(c, cat); } return r; };
  const drawn = new Map();                        // a made-up timetable depends only on its key, so it is made once
  const redraw = (s, tag) => { const key = s.key + tag; let p = drawn.get(key); if (!p) { const w = makeWeek(s.fac.id, s.year, rng(key)); drawn.set(key, p = { guz: w, bahar: w }); } return p; };
  // What faculties have said about their timetables: M.bos = [{ fac, dur, now, than }], now and the entries of than = [weekday, hour] of an event of dur hours, and now is the one with the fewest students in class.
  // The made-up timetables of that faculty, the estimate and the one of every trial, are drawn again until they fit
  const made = new Map(segs.filter(s => !s.plan.guz.real).map(s => [s, s.plan])), fitted = new Map();
  const fitPlans = (fac, tag) => {
    if (fitted.has(fac + tag)) return fitted.get(fac + tag); const S = segs.filter(s => s.fac.id === fac && made.has(s)), told = M.bos.filter(b => b.fac === fac).slice(-3); let best = null, least = 1e9;
    const busy = (l, [d, h], dur) => S.reduce((a, s, i) => { let b = 0; for (const [x, y] of l[i].bahar.week[d - 1]) b = Math.max(b, Math.min(1, overlap(h, h + dur, x, y))); return a + s.n * b; }, 0) / (S.reduce((a, s) => a + s.n, 0) || 1);
    for (let j = 0; j < 80 && least; j++) { const l = S.map(s => j || tag ? redraw(s, tag + (j ? '.' + j : '')) : made.get(s)), wrong = told.reduce((a, b) => { const n = busy(l, b.now, b.dur); return a + b.than.reduce((x, t) => x + Math.max(0, n - busy(l, t, b.dur) - .01), 0); }, 0); if (wrong < least) { least = wrong; best = S.map((s, i) => [s, l[i]]); } }
    fitted.set(fac + tag, best); return best;
  };
  const tellHours = list => { forget(); M.bos = list; fitted.clear(); for (const [s, p] of made) s.plan = p; for (const f of new Set(list.map(b => b.fac))) for (const [s, p] of fitPlans(f, '')) s.plan = p; };
  // Weeks somebody confirmed stay where they are: sure = 1 for all weeks of a faculty, or a list with one flag per week.
  // Calendar entries with a made-up date (nobody has announced the day): a match can still move by a day, a concert or a big campus day by a week
  const certain = (sure, i) => sure === 1 || !!sure?.[i], madeUp = e => (e.src === 'tahmin' || e.src === 'örnek') && !e.kesin, stepOf = e => e.tur === 'mac' ? 1 : 7;
  const world = (k, f, traffic = null) => {
    noticeBase();
    const r = rng('dunya' + k), U = M.sapma, undo = [], keepFlow = flowCache, keepHelp = helpCache, before = sky;
    const w = (s, q = r) => (1 + s) ** (2 * q() - 1), set = (o, key, v) => { undo.push([o, key, o[key]]); o[key] = v; }, move = (o, s, keys = Object.keys(o)) => { for (const q of keys) set(o, q, Array.isArray(o[q]) ? o[q].map(v => v * w(s)) : o[q] * w(s)); };
    move(M, U.conv, ['conv']); move(M, U.devam, ['attendClass']); move(M.yol, U.yol); move(M.rival, U.rakip); move(M.haber, U.haber, ['gun', 'evde']); move(M.ugrak, U.ugrak, ['yemek', 'kutup', 'kafe']); move(M.stant, U.stant, ['dur', 'konus', 'brosur', 'davet']); set(M.stant, 'unutma', 1 - (1 - M.stant.unutma) * w(U.stant));
    for (const c of Object.values(M.cats)) { move(c, U.haftasonu, ['weekend']); set(c, 'aksam', clamp(c.aksam * w(U.saat), -1, 1)); }
    { const G = M.saat, by = () => (2 * r() - 1) * U.kayma; move(G, U.saat, ['erken', 'yorgun', 'ogle', 'sabah', 'ogun', 'eve']); for (const q of ['kalk', 'keyif', 'mesai']) { const x = by(); set(G, q, G[q].map(v => v + x)); } }
    for (const t of Object.values(M.types)) { set(t, 'ilgi', { ...t.ilgi }); for (const q in t.ilgi) t.ilgi[q] = Math.min(100, t.ilgi[q] * w(U.ilgi)); }
    const size = {};
    for (const f of M.faculties) { const m = {}; let sum = 0; for (const t in f.mix) sum += m[t] = f.mix[t] * w(U.tip); for (const t in m) m[t] *= 100 / sum; set(f, 'mix', m); size[f.id] = f.depts ? 1 : w(U.nufus); }
    for (const v of M.venues) { set(v, 'fit', { ...v.fit }); move(v.fit, U.uyum); if (v.src !== 'resmi') move(v, U.yer, ['cap']); }
    for (const p of M.periods) { set(p, 'away', Math.min(1, p.away * w(U.donem))); move(p, U.donem, ['free']); }
    // what stands in the calendar has its own luck: one entry more or less must not change the trials for everything else
    for (const e of M.external) set(e, 'pull', Math.min(1, e.pull * w(U.cekim, rng('dunya' + k + e.id)))); for (const p of M.projects) set(p, 'load', Math.min(1, p.load * w(U.cekim, rng('dunya' + k + p.id))));
    for (const e of M.iyi) { const q = rng('dunya' + k + e.id), by = w(U.iyi, q); set(e, 'artis', e.artis * by); if (e.gel) { set(e, 'gel', Math.min(1, e.gel * w(U.iyi, q))); set(e, 'pull', Math.min(1, e.pull * w(U.cekim, q))); } }
    { const q = rng('bahar' + k), I = M.iyilik, b = I.bahar; if (q() < I.kayma) { const n = q() < .5 ? -7 : 7; set(I, 'bahar', { from: addDays(b.from, n), to: addDays(b.to, n) }); } for (const x of ['rahat', 'acik', 'kapali']) set(I, x, I[x] * w(U.iyi, q)); }
    for (const f in M.vize.hafta) { const q = rng('vize' + k + f), sure = M.vize.kesin[f]; if (q() < U.vize) { const by = q() < .5 ? -7 : 7; set(M.vize.hafta, f, M.vize.hafta[f].map((d, i) => certain(sure, i) ? d : addDays(d, by))); } }
    { const q = rng('tur' + k); set(M, 'tur', { ...M.tur, kisi: M.tur.kisi * w(U.tur, q), kazanc: M.tur.kazanc * w(U.tur, q) }); }
    for (const f in M.odev.hafta) { const q = rng('odev' + k + f); set(M.odev.yuk, f, Math.min(1, M.odev.yuk[f] * w(U.yuk, q))); set(M.odev.hafta, f, M.odev.hafta[f].map((d, i) => { const x = q(), by = q() < .5 ? -7 : 7; return d && x < U.odev && !certain(M.odev.kesin[f], i) ? addDays(d, by) : d; })); }
    for (const e of [...M.external, ...M.iyi]) { const q = rng('tarih' + k + e.id); if (madeUp(e) && q() < U.tarih) set(e, 'date', addDays(e.date, (q() < .5 ? -1 : 1) * stepOf(e))); }
    const warm = (2 * r() - 1) * U.hava; set(M, 'temp', M.temp.map(t => t + warm)); move(M, U.yurt, ['local']); for (const s of M.stops) move(s, U.durak, ['pull']);
    { const h = M.homes.map(q => q.share * w(U.yurt)), t = h.reduce((a, b) => a + b, 0); M.homes.forEach((q, i) => set(q, 'share', h[i] / t)); }
    for (const s of segs) { set(s, 'n', s.n * size[s.fac.id]); if (U.program && !s.plan.guz.real) set(s, 'plan', redraw(s, '#' + k)); }
    if (U.program) for (const f of new Set(M.bos.map(b => b.fac))) for (const [s, p] of fitPlans(f, '#' + k)) s.plan = p;      // undone with the line above
    move(M.seans, U.seans, ['ayni', 'gun']); set(M.seans, 'gec', Math.min(1, M.seans.gec * w(U.seans)));
    move(M.yagis, U.yagis, ['isabet', 'firtina']); move(M.yedek, U.yedek, ['bilen', 'yagmur']); move(M.stant, U.stant, ['alisk', 'yine']); move(M.vize, U.donem, ['free']); { const q = rng('sure' + k); set(M, 'sure', { ...M.sure, kisa: M.sure.kisa * w(U.sure, q) }); }   // new estimates are drawn last, so that the trials so far stay the same
    forget(); flowCache = {}; helpCache = {}; calm = traffic; { const q = rng('kitle' + k); set(M, 'kitle', { ...M.kitle, us: M.kitle.us * w(U.kitle, q) }); }
    { const q = rng('gezi' + k); set(M, 'gezi', { ...M.gezi, bos: M.gezi.bos.map(g => { const x = w(U.gezi, q); return { ...g, pay: g.pay.map(p => p * x) }; }), aksam: M.gezi.aksam.map(g => { const x = w(U.gezi, q); return { ...g, pay: g.pay.map(p => p * x) }; }) }); }
    trial = true; sky = k * .6180339887 % 1;     // spreads evenly: a chance of 20% comes true in 20 of 100 worlds
    try { return f(); } finally { forget(); calm = null; trial = false; sky = before; while (undo.length) { const [o, q, v] = undo.pop(); o[q] = v; } flowCache = keepFlow; helpCache = keepHelp; }
  };
  // How well every slot of list holds up in the M.sapma.sec worlds that choose: the geometric mean of its score, in which a bad world weighs more than a good one
  const NEAR = .85;                               // an option whose estimate is lower than this share of the best one never wins
  const steady = (o, list, sc = {}) => {
    const { kez, sec } = M.sapma, sum = list.map(() => 0); if (trial) return new Map(list.map(r => [r, r.score]));
    const traffic = o.target && o.target !== 'all' ? {} : trafficOf(list.map(s => [s.date, o.cat]), sc);
    for (let k = 1; k <= sec; k++) world(kez + k, () => { const cs = {}; list.forEach((s, i) => { sum[i] += Math.log1p(attend(o, cs[s.date] ||= day(s.date, sc), s.h, s.v)?.score || 0) / sec; }); }, traffic);
    return new Map(list.map((r, i) => [r, Math.expm1(sum[i])]));
  };
  /* ---------- the same event twice ---------- */
  // a and b = results of attend with detail for two sessions. Class by class: whoever can come to only one session comes to that one, whoever can come to both picks one,
  // and some of those who find it full go to the other. Returns the people at each session, and how many wanted to come to it
  const twice = (a, b) => {
    const { ayni, gun, gec } = M.seans, other = new Map(b.segOut); let one = a.walkin, two = b.walkin, any = 0;
    for (const [s, n] of a.segOut) { const m = other.get(s) || 0, f = Math.min(n, m); any += f; one += n - f; two += m - f; }
    const half = any * (1 + (a.date === b.date ? ayni : gun)) / 2, p = one + half, q = two + half, move = (x, cap) => gec * Math.min(half, Math.max(0, x - cap));
    const want = [p + move(q, b.cap), q + move(p, a.cap)], n = [Math.min(a.cap, want[0]), Math.min(b.cap, want[1])];
    return { want, n, people: n[0] + n[1] };
  };
  // Two given sessions in one hall, r and s = { date, h }. null = one of them cannot be there
  const pair = (o, r, s, v, sc = {}) => { const [a, b] = [r, s].map(q => attend(o, day(q.date, sc), q.h, v, true)); return a && b ? { a, b, ...twice(a, b) } : null; };
  // The best second session for the event at r, in the same hall, from `from` for `days` days: found on the estimates, chosen in the worlds that choose.
  // Yields after every world, so that a page can keep working; the last value is { T, sure } with T like pair and sure from trustSecond, or null if there is no other time
  const second = function* (o, r, { from, days }, sc = {}) {
    const c0 = day(r.date, sc), a = attend(o, c0, r.h, r.v, true), all = []; if (!a) return yield null;
    for (let d = 0; d < days; d++) { const c = day(addDays(from, d), sc); for (let h = 9; h + o.dur <= 23; h += .5) { if (c.date === r.date && clash(h, h + o.dur, r.h, r.h + o.dur)) continue; const w = habit(o, c, h); const b = attend(o, c, h, r.v, true); if (!b) continue; const t = twice(a, b); all.push({ date: c.date, h, v: r.v, w, b, ...t, score: t.n[0] + t.n[1] * w }); } }
    if (!all.length) return yield null; all.sort((x, y) => y.score - x.score); yield null;
    const list = all.filter(x => x.score >= NEAR * all[0].score).slice(0, 30), { kez, sec } = M.sapma, sum = list.map(() => 0), traffic = o.target && o.target !== 'all' ? {} : trafficOf([r, ...list].map(s => [s.date, o.cat]), sc);
    for (let k = 1; k <= sec; k++) { world(kez + k, () => { const cs = {}, C = d => cs[d] ||= day(d, sc), x = attend(o, C(r.date), r.h, r.v, true); list.forEach((s, i) => { const t = twice(x, attend(o, C(s.date), s.h, s.v, true)); sum[i] += Math.log1p(t.n[0] + t.n[1] * s.w) / sec; }); }, traffic); yield null; }
    const { b, n, want, people } = list[sum.indexOf(Math.max(...sum))]; const T = { a, b, n, want, people }; yield { T, sure: trustSecond(o, T, sc) };
  };
  // Both sessions T (a result of pair) in the worlds that judge. one = people if the event is held once, n = people at each session, all = together, gain = what the second session adds, [middle, low, high];
  // full = worlds in which one session is too small, ok = worlds in which the second one adds enough to be worth the work
  const trustSecond = (o, T, sc = {}) => {
    const { kez } = M.sapma, { enAz, pay } = M.seans, S = { one: [], a: [], b: [], all: [], gain: [] }, traffic = o.target && o.target !== 'all' ? {} : trafficOf([T.a, T.b].map(s => [s.date, o.cat]), sc); let ok = 0, full = 0;
    for (let k = 1; k <= kez; k++) world(k, () => {
      const [x, y] = [T.a, T.b].map(s => attend(o, day(s.date, sc), s.h, s.v, true)), t = twice(x, y), g = t.people - x.people;
      S.one.push(x.people); S.a.push(t.n[0]); S.b.push(t.n[1]); S.all.push(t.people); S.gain.push(g); if (x.demand > x.cap) full++; if (g >= Math.max(enAz, pay * x.people)) ok++;
    }, traffic);
    const two = q => [mid(S[q], .5), mid(S[q], .1), mid(S[q], .9)]; return { kez, ok, full, one: two('one'), a: two('a'), b: two('b'), all: two('all'), gain: two('gain') };
  };
  /* ---------- how long ---------- */
  // Other lengths for the event at r. For every length that makes sense for its kind the best slot of `days` days from `from` (in hall `venue`, if given) is found on the estimates, chosen in the worlds that choose and compared with r in the worlds that judge.
  // Yields all the time, so that a page can keep working; the last value is null (this kind has no fixed length) or { kez, now, list, best, more }: now = people at r, list = [{ dur, r, n, ok, go }], n = [middle, low, high], ok = worlds in which it beats r,
  // go = worth the change. best = the length we advise (the one closest to the present length among those that are nearly as good), or null. more = the longest length that costs hardly anybody, if it is longer than now
  const lengths = function* (o, r, { from, days, venue }, sc = {}) {
    const P = M.sure, prog = P.program[o.cat], { kez, sec } = M.sapma, list = []; if (!prog || o.host || o.credit) return yield null; yield null;
    for (const dur of P.boy) if (dur !== o.dur && dur >= prog.en) {
      const q = { ...o, dur }, all = []; for (let d = 0; d < days; d++) { const c = day(addDays(from, d), sc); for (let h = 9; h + dur <= 23; h += .5) for (const v of M.venues) { if (venue && v.id !== venue || v.cap < (o.minCap || 0)) continue; const x = attend(q, c, h, v); if (x) all.push(x); } yield null; }
      if (all.length) { all.sort((a, b) => b.score - a.score); list.push({ dur, q, pool: all.filter(x => x.score >= NEAR * all[0].score).slice(0, 40), all: [], ok: 0 }); }
    }
    if (!list.length) return; const traffic = o.target && o.target !== 'all' ? {} : trafficOf([r, ...list.flatMap(l => l.pool)].map(s => [s.date, o.cat]), sc), base = []; yield null;
    for (const l of list) { l.sum = l.pool.map(() => 0); }
    for (let k = 1; k <= sec; k++) { world(kez + k, () => { const cs = {}; for (const l of list) l.pool.forEach((s, i) => { l.sum[i] += Math.log1p(attend(l.q, cs[s.date] ||= day(s.date, sc), s.h, s.v)?.score || 0); }); }, traffic); yield null; }
    for (const l of list) l.r = l.pool[l.sum.indexOf(Math.max(...l.sum))];
    for (let k = 1; k <= kez; k++) { world(k, () => { const cs = {}, n = (q, s) => attend(q, cs[s.date] ||= day(s.date, sc), s.h, s.v)?.people || 0, me = n(o, r); base.push(me); for (const l of list) { const x = n(l.q, l.r); l.all.push(x); if (x > me) l.ok++; } }, traffic); yield null; }
    const three = a => [mid(a, .5), mid(a, .1), mid(a, .9)], now = three(base), out = list.map(l => ({ dur: l.dur, r: attend(l.q, day(l.r.date, sc), l.r.h, l.r.v, true), n: three(l.all), ok: l.ok })).map(l => ({ ...l, go: l.ok >= .7 * kez && l.n[0] - now[0] >= Math.max(P.enAz, P.fark * now[0]) }));
    const top = Math.max(...out.filter(l => l.go).map(l => l.n[0])), far = l => Math.abs(l.dur - o.dur), best = out.filter(l => l.go && l.n[0] >= TIE * top).sort((a, b) => far(a) - far(b))[0] || null, more = out.filter(l => l.dur > o.dur && l.n[0] >= .97 * now[0]).at(-1) || null;
    yield { kez, now, list: out, best, more };
  };
  /* ---------- backup plan ---------- */
  // What can go wrong with the event at r: bad weather of that season, the hall is taken away, a big match is set for that evening. sc = the day as it would be then
  const risks = (o, r, sc) => {
    const Y = M.yedek, G = Y.mac, c = day(r.date, sc), list = [{ tur: 'salon', sc }], meets = e => overlap(r.h - .5, r.h + o.dur, e.at - (M.yolda[e.tur] || 0), e.at + e.len) > 0;
    if (!c.snow && !c.rain) { if (c.cold) list.unshift({ tur: 'kar', sans: c.chance, sc: { ...sc, kar: r.date } }); else if (r.v.open) list.unshift({ tur: 'yagmur', sans: c.chance, sc: { ...sc, yagmur: r.date } }); }
    if (!o.host && meets(G) && !c.ext.some(e => e.cat && meets(e))) list.push({ tur: 'mac', sc: { ...sc, ext: [...(sc.ext || []), { ...G, id: 'aksilik', on: 1, date: r.date }] } });
    return list;
  };
  // For every risk the best way out: another hall or hour that day, or the same hall in the days after it. Found on the estimates, chosen in the worlds that choose, judged in the others.
  // Yields after every world, so that a page can keep working; the last value is { kez, base, list }. base = people if nothing goes wrong. For each risk: sans = its chance (weather only), karar = last day to decide,
  // stay = people if you change nothing (null = impossible), ways = the best way out, and if that is another day also the best one on the day itself: { r, step, n = people then, ok = worlds in which it beats staying, go = worth the work }.
  // step: 0 = only another hall, 1 = another hour that day, 2 = another day. People = [middle, low, high]
  const backup = function* (o, r, sc = {}) {
    const Y = M.yedek, { kez, sec } = M.sapma, same = s => s.date === r.date && s.h === r.h && s.v === r.v, traffic = {};
    const list = risks(o, r, sc).map(q => {
      const last = addDays(r.date, -Y.gun[q.tur]), karar = o.duyuru > last ? o.duyuru : last, p = { ...o, venue: null, env: 'any', eski: { date: r.date, h: r.h, karar } }, all = [];
      const look = (date, halls, step) => { const c = day(date, q.sc); for (let h = 9; h + o.dur <= 23; h += .5) for (const v of halls) { if (v.cap < (o.minCap || 0)) continue; const x = attend(p, c, h, v); if (x && !same(x)) all.push({ date, h, v, score: x.score, step: step ?? (h === r.h ? 0 : 1), sum: 0 }); } };
      look(r.date, M.venues.filter(v => q.tur !== 'salon' || v !== r.v)); for (let d = q.tur === 'kar' ? 2 : 1; d <= Y.gunler; d++) look(addDays(r.date, d), [r.v], 2);      // the roads need a day after a snow storm
      all.sort((a, b) => b.score - a.score); const pool = [0, 1, 2].flatMap(i => all.filter(s => s.step === i).filter((s, _, l) => s.score >= NEAR * l[0].score).slice(0, 8));
      if (!o.target || o.target === 'all') Object.assign(traffic, trafficOf([r, ...pool].map(s => [s.date, o.cat]), q.sc)); return { ...q, karar, p, pool, ways: [], stay: [] };
    }); yield null;
    const days = q => { const cs = {}; return s => attend(q.p, cs[s.date] ||= day(s.date, q.sc), s.h, s.v); };
    for (let k = 1; k <= sec; k++) { world(kez + k, () => { for (const q of list) { const at = days(q); for (const s of q.pool) s.sum += Math.log1p(at(s)?.score || 0) / sec; } }, traffic); yield null; }
    // The smallest change that is nearly as good as the best one: another hall, then another hour, then another day. If that is another day, also the best way out on the day itself: guests and tickets cannot always wait
    for (const q of list) {
      const top = l => l.reduce((a, b) => !a || b.sum > a.sum ? b : a, null), l = [0, 1, 2].map(i => top(q.pool.filter(s => s.step === i))).filter(Boolean), m = Math.max(...l.map(s => Math.expm1(s.sum))), to = l.find(s => Math.expm1(s.sum) >= Y.yakin * m);
      q.ways = [to, to?.step === 2 && (l.find(s => s.step < 2 && Math.expm1(s.sum) >= Y.yakin * Math.expm1(top(l.filter(s => s.step < 2)).sum)))].filter(Boolean).map(s => ({ s, ok: 0, all: [] }));
    }
    const base = [];
    for (let k = 1; k <= kez; k++) {
      world(k, () => { base.push(attend(o, day(r.date, sc), r.h, r.v)?.people || 0); for (const q of list) { const at = days(q), a = q.tur === 'salon' ? 0 : at(r)?.people || 0; q.stay.push(a); for (const w of q.ways) { const n = at(w.s)?.people || 0; w.all.push(n); if (n > a) w.ok++; } } }, traffic); yield null;
    }
    const three = a => [mid(a, .5), mid(a, .1), mid(a, .9)], B = three(base);
    yield { kez, base: B, list: list.map(({ tur, sans, karar, p, sc, ways, stay }) => {
      const st = tur === 'salon' ? null : three(stay);
      return { tur, sans, karar, stay: st, ways: ways.map(({ s, ok, all }) => ({ r: attend(p, day(s.date, sc), s.h, s.v, true), step: s.step, n: three(all), ok })).map(w => ({ ...w, go: !st || w.ok >= .7 * kez && w.n[0] - st[0] >= Math.max(Y.enAz, Y.pay[w.step] * st[0]) })) };
    }).filter(q => !q.stay || q.stay[0] < .95 * B[0]) };                 // what hardly matters is no risk
  };
  /* ---------- what to confirm first ---------- */
  // Guesses that one question to the right person would settle, as far as they touch the days of the plan: the midterm and deadline weeks of the faculties that make up most of the audience, and calendar entries with a made-up date.
  // Each has three answers with the chances the trials give them: as guessed, earlier, later
  const questions = (o, r, sc = {}) => {
    const list = [], a = addDays(o.from, -20), b = addDays(o.from, o.days + 14), all = Object.values(r.byFac).reduce((x, y) => x + y, 0) || 1;
    const add = (q, date, step, u) => { if (date && date >= a && date <= b) list.push({ ...q, date, answers: [[date, 1 - u], [addDays(date, -step), u / 2], [addDays(date, step), u / 2]].map(([to, p]) => ({ to, p })) }); };
    for (const tur of ['vize', 'odev']) for (const f in M[tur].hafta) if ((r.byFac[f] || 0) >= M.sor.pay * all) M[tur].hafta[f].forEach((d, i) => { if (!certain(M[tur].kesin[f], i)) add({ tur, f, i }, d, 7, M.sapma[tur]); });
    for (const e of [...M.external, ...M.iyi]) if (e.on && madeUp(e)) add({ tur: 'tarih', e }, e.date, stepOf(e), M.sapma.tarih);
    return list;
  };
  // Runs f as if the answer to question q were `to`, for sure
  const given = (q, to, f) => {
    noticeBase();
    const undo = [], set = (o, key, v) => { undo.push([o, key, o[key]]); o[key] = v; }, keep = [flowCache, helpCache];
    if (q.tur === 'tarih') { set(q.e, 'date', to); set(q.e, 'kesin', 1); } else { const P = M[q.tur], l = P.hafta[q.f]; set(P.kesin, q.f, l.map((_, i) => i === q.i || certain(P.kesin[q.f], i))); set(P.hafta, q.f, l.map((d, i) => i === q.i ? to : d)); }
    if (q.tur !== 'odev') flowCache = {}; helpCache = {};
    forget(); try { return f(); } finally { forget(); [flowCache, helpCache] = keep; while (undo.length) { const [o, key, v] = undo.pop(); o[key] = v; } }
  };
  // Which guess behind the event at r is worth confirming? For every answer the best plan is found on the estimates, chosen in the worlds that choose and compared with r in the worlds that judge, always as if that answer were known.
  // plan.mine = the organiser's own choice, if r is a change we advise: an answer that makes it about as good as anything else is worth knowing before moving, and then the answer has stays = 1.
  // If the plan is not the best one even when the guess is right, the question does not decide anything and is left out.
  // Yields after every world, so that a page can keep working; the last value is a list of the questions worth asking, the most useful first:
  // { tur, f, i, e, date, value = people gained on average by asking, answers: [{ to, p, r = the best plan then, n, stay = people with it and with the plan as it is, ok = worlds in which it is better, go = worth the change }] }
  // The timetables of most faculties are made up. Of a few good hours the faculty can say which one has the fewest classes: { tur: 'saat', value, stay, answers: [{ r = that hour, p = how often it is the answer, n, stay, go }] }, or null.
  // A week looks like the next one, so the hours differ in weekday or time of day. In every world the answer is the hour with the fewest students in class, not the one that would bring the most people
  const askHours = function* (o, r, slots, base, sc) {
    const { kez, sec } = M.sapma, L = M.sor, term = r.date < M.spring ? 'guz' : 'bahar', S = segs.filter(s => inTarget(s, o.target)), all = S.reduce((a, s) => a + s.n, 0), open = S.filter(s => !s.plan[term].real); if (!o.target || o.target === 'all' || open.reduce((a, s) => a + s.n, 0) < .5 * all || !day(r.date, sc).ders) return;
    const spot = s => day(s.date).dow + '|' + s.h, seen = new Set(), pool = slots.map((s, i) => [s, base[i]]).filter(([s, x], i) => !i || x >= L.yakin * base[0] && day(s.date, sc).ders).sort((a, b) => (b[0] === slots[0]) - (a[0] === slots[0]) || b[1] - a[1]).filter(([s]) => !seen.has(spot(s)) && seen.add(spot(s))).slice(0, 30).map(([s]) => s);
    const look = l => { const cs = {}; return l.map(s => { const c = cs[s.date] ||= day(s.date, sc); let n = 0; for (const g of S) { let b = 0; for (const [x, y] of blocks(g, c)) b = Math.max(b, Math.min(1, overlap(s.h, s.h + o.dur, x, y))); n += g.n * b; } return { busy: n / all, n: attend(o, c, s.h, s.v)?.people || 0 }; }); }, freest = l => l.reduce((a, q, i) => q.busy < l[a].busy - .01 ? i : a, 0), W = [];      // one faculty: nobody else walks in, so no traffic is needed
    for (let k = 1; k <= sec; k++) { world(kez + k, () => W.push(look(pool)), {}); yield 0; }
    const pick = [0], gain = l => W.reduce((a, w) => { const x = l.map(i => w[i]); return a + x[freest(x)].n; }, 0) / sec; let now = gain(pick);
    while (pick.length < L.saat) { let b = -1, m = now * 1.02; pool.forEach((_, i) => { if (pick.includes(i)) return; const g = gain([...pick, i]); if (g > m) { m = g; b = i; } }); if (b < 0) break; pick.push(b); now = m; }
    if (pick.length < 2) return; const l = pick.map(i => pool[i]), A = l.map(() => ({ n: [], stay: [] })); let sum = 0, ok = 0; const before = [];
    for (let k = 1; k <= kez; k++) { world(k, () => { const x = look(l), i = freest(x); A[i].n.push(x[i].n); A[i].stay.push(x[0].n); before.push(x[0].n); sum += x[i].n - x[0].n; if (x[i].n > x[0].n) ok++; }, {}); yield 0; }
    const answers = l.map((s, i) => { const { n, stay } = A[i], a = n.length ? mid(n, .5) : 0, b = n.length ? mid(stay, .5) : 0; return { r: s, p: n.length / kez, n: a, stay: b, go: i > 0 && a - b >= Math.max(L.enAz, L.fark * b) }; });
    if (answers.some(a => a.go)) yield { tur: 'saat', value: sum / kez, stay: mid(before, .5), ok, answers };
  };
  const askFirst = function* (o, r, plan, sc = {}) {
    if (!r.byFac) r = attend(o, day(r.date, sc), r.h, r.v, true);
    const { kez, sec } = M.sapma, L = M.sor, is = (a, b) => a.date === b.date && a.h === b.h && a.v === b.v, mine = plan.mine && !is(plan.mine, r) ? plan.mine : null, slots = [r, ...(mine ? [mine] : []), ...plan.rivals.filter(s => !is(s, r) && !(mine && is(s, mine)))].map(s => ({ date: s.date, h: s.h, v: s.v })), cost = l => { const cs = {}; return l.map(s => attend(o, cs[s.date] ||= day(s.date, sc), s.h, s.v)?.score || 0); };
    const base = cost(slots), room = l => Math.max(...l) - l[0], fine = l => mine && l[1] >= TIE * Math.max(...l), Q = questions(o, r, sc); yield [];
    for (const q of Q) {                           // a quick look on the estimates: how much further ahead is another plan once the answer is known
      const near = d => d >= addDays(q.answers[1].to, -8) && d <= addDays(q.answers[2].to, 14), idx = slots.map((s, i) => i).filter(i => near(slots[i].date)); q.rough = 0;
      for (const a of q.answers) { a.est = [...base]; if (a.to !== q.date) given(q, a.to, () => cost(idx.map(i => slots[i]))).forEach((x, j) => { a.est[idx[j]] = x; }); q.rough += a.p * room(a.est); if (a.to !== q.date && fine(a.est) && !fine(base)) q.back = 1; yield []; } q.rough -= room(base);
    }
    const free = askHours(o, r, slots, base, sc);
    const best = Q.filter(q => q.back || q.rough >= L.az * r.score).sort((a, b) => (b.back || 0) - (a.back || 0) || b.rough - a.rough).slice(0, L.en), out = []; let last; for (last of free) yield []; if (last) out.push(last);
    for (const q of best) {
      const answers = [];
      for (const a of q.answers) {
        const top = Math.max(...a.est), pool = slots.map((s, i) => [s, a.est[i]]).filter(([s, x], i) => !i || x >= NEAR * top).sort((x, y) => y[1] - x[1]).slice(0, 24).map(([s]) => s); for (const s of slots.slice(0, mine ? 2 : 1)) if (!pool.includes(s)) pool.push(s);
        const traffic = o.target && o.target !== 'all' ? {} : given(q, a.to, () => trafficOf(pool.map(s => [s.date, o.cat]), sc)), sum = pool.map(() => 0), at = (k, f) => given(q, a.to, () => world(k, f, traffic)); yield [];
        for (let k = 1; k <= sec; k++) { at(kez + k, () => cost(pool).forEach((x, i) => { sum[i] += Math.log1p(x); })); yield []; }
        const s = pool[sum.indexOf(Math.max(...sum))], n = [], stay = [], own = []; let ok = 0;
        for (let k = 1; k <= kez; k++) { at(k, () => { const cs = {}, m = x => attend(o, cs[x.date] ||= day(x.date, sc), x.h, x.v)?.people || 0; const y = m(slots[0]), x = s === slots[0] ? y : m(s); n.push(x); stay.push(y); if (x > y) ok++; if (mine) own.push(m(slots[1])); }); yield []; }
        const more = n.reduce((x, y, i) => x + y - stay[i], 0) / kez, go = s !== slots[0] && ok >= .7 * kez && mid(n, .5) - mid(stay, .5) >= Math.max(L.enAz, L.fark * mid(stay, .5));
        if (mine && q.back && a.to !== q.date && mid(own, .5) >= TIE * Math.max(mid(n, .5), mid(stay, .5))) { answers.push({ to: a.to, p: a.p, r: slots[1], n: mid(own, .5), stay: mid(stay, .5), ok: own.filter((x, i) => x > stay[i]).length, go: true, stays: 1, more: 0 }); continue; }
        answers.push({ to: a.to, p: a.p, r: s, n: mid(n, .5), stay: mid(stay, .5), ok, go, more: go ? more : 0 }); if (go && a.to === q.date) break;
      }
      if (answers.length < q.answers.length) continue;
      const { rough, back, ...rest } = q; out.push({ ...rest, answers, value: answers.reduce((x, a) => x + a.p * a.more, 0) });
    }
    const back = q => +q.answers.some(a => a.stays); yield out.filter(q => back(q) || q.value >= Math.max(1, L.deger * r.people)).sort((a, b) => back(b) - back(a) || b.value - a.value);
  };
  const TIE = .95;                                // within 5% of the best counts as just as good
  const mid = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.round((s.length - 1) * q)]; };

  // Event advice r (a result of planEvent) in M.sapma.kez worlds. Yields after every world, so that a page can keep working in between; the last value is the answer:
  // ok = worlds in which r is the best choice or within 5% of it, short = average share of people missed by following r, low..high = people in 8 of 10 worlds,
  // parts = change one thing only (place, hour, day): in how many worlds the advice stays ahead, and the strongest alternative
  const trustEvent = function* (o, r, plan, sc = {}) {
    const kez = M.sapma.kez, id = s => s.date + '|' + s.h + '|' + s.v.id, me = id(r), spots = new Map(), add = (date, h, v, part) => { const s = { date, h, v }, q = id(s); if (q === me) return; if (!spots.has(q)) spots.set(q, s); if (part) spots.get(q).part = part; };
    for (const s of plan.rivals) add(s.date, s.h, s.v);
    if (!o.venue) for (const v of M.venues) if (v.cap >= (o.minCap || 0)) add(r.date, r.h, v, 'yer');
    for (let h = 9; h + o.dur <= 23; h += .5) if (Math.abs(h - r.h) >= 1) add(r.date, h, r.v, 'saat');
    for (let d = 0; d < o.days; d++) add(addDays(o.from, d), r.h, r.v, 'gun');
    const list = [...spots.values()], traffic = o.target && o.target !== 'all' ? {} : trafficOf([r, ...list].map(s => [s.date, o.cat]), sc), people = [], part = Object.fromEntries(['yer', 'saat', 'gun'].filter(p => list.some(s => s.part === p)).map(p => [p, { ok: 0, by: {} }])); let ok = 0, miss = 0;
    for (let k = 1; k <= kez; k++) {
      world(k, () => {
        const cs = {}, C = d => cs[d] ||= day(d, sc), x = attend(o, C(r.date), r.h, r.v), top = {}; let best = x;
        for (const s of list) { const y = attend(o, C(s.date), s.h, s.v); if (!y) continue; if (y.score > best.score) best = y; if (s.part && !(y.score <= top[s.part]?.score)) top[s.part] = y; }
        people.push(x.people); if (x.score >= TIE * best.score) ok++; miss += Math.max(0, 1 - x.people / (best.people || 1));
        for (const p in part) { const y = top[p]; if (!y || x.score >= y.score) part[p].ok++; else { const q = p === 'yer' ? y.v.id : p === 'saat' ? y.h : y.date; part[p].by[q] = (part[p].by[q] || 0) + 1; } }
      }, traffic);
      yield { done: k, kez, ok, short: miss / k, low: mid(people, .1), high: mid(people, .9), parts: Object.fromEntries(Object.entries(part).map(([p, v]) => [p, { ok: v.ok, by: Object.entries(v.by).sort((a, b) => b[1] - a[1])[0] || null }])) };
    }
  };
  // The shared week and the separate plans, both as they were advised, in every world: does planning together still bring more people?
  // The last answer also has solo and joint: { rows: [{ n, lost }], cost } = the middle number of people of every event, how many its strongest rival takes from it, and what all clashes of the week cost together
  const trustWeek = function* (W, sc = {}) {
    const seen = { solo: null, joint: null }; for (const q in seen) seen[q] = { n: W.rows.map(() => []), lost: W.rows.map(() => []), cost: [] };
    const kez = M.sapma.kez, ev = W.rows.map(r => ({ o: r.o, aims: aims(r.o) })), traffic = trafficOf(W.rows.flatMap(r => [r.solo, r.joint].filter(Boolean).map(s => [s.date, r.o.cat])), sc), gain = []; let ok = 0;
    for (let k = 1; k <= kez; k++) {
      world(k, () => {
        const cs = {}, C = d => cs[d] ||= day(d, sc), n = ev.length;
        const T = crowd(ev.map((e, i) => ({ ...e, slots: ['solo', 'joint'].map(q => { const s = W.rows[i][q]; return s && cut(e.o, C(s.date), s.h, s.v); }) })), W.from), total = (q, k) => {
          const sel = T.ev.map(e => e.slots[k]), z = seen[q]; let t = 0, one = 0;
          for (let i = 0; i < n; i++) { const p = T.people(sel, i), j = W.rows[i][q]?.rival ?? null; t += p; one += T.people(sel.map((s, x) => x === i ? s : null), i); z.n[i].push(p); z.lost[i].push(j === null ? 0 : T.people(sel.map((s, x) => x === j ? null : s), i) - p); }
          z.cost.push(one - t); return t;
        };
        const s = total('solo', 0), g = total('joint', 1) - s; gain.push(g); if (g > 0) ok++;
      }, traffic);
      const middle = q => ({ rows: seen[q].n.map((a, i) => ({ n: mid(a, .5), lost: mid(seen[q].lost[i], .5) })), cost: mid(seen[q].cost, .5) });
      let end = {}; if (k === kez) {               // the separate plan of an event = its joint number minus the middle difference between the two in the same world, so that events, totals and gain add up on the page
        const joint = middle('joint'), solo = middle('solo'); solo.rows.forEach((r, i) => { const s = W.rows[i].solo; r.n = s ? Math.min(s.cap, Math.max(0, joint.rows[i].n - mid(seen.joint.n[i].map((x, w) => x - seen.solo.n[i][w]), .5))) : 0; }); end = { solo, joint };
      }
      yield { done: k, kez, ok, low: mid(gain, .1), half: mid(gain, .5), high: mid(gain, .9), ...end };
    }
  };

  // Would another length of one event bring the whole shared week more people? W = a result of planWeek. Every sensible length of every event is tried while the others stay, and chosen in the worlds that choose.
  // For the P.hafta most promising events the week is planned again exactly as it would be after the change, and compared with W in the worlds that judge.
  // Yields all the time; the last value is { kez, tried, now, list }, tried = events with more than one sensible length, now = middle number of people of every event. list = [{ i, id, was, dur, week, rows, gain, ok, go }], best first: week = the new plan, rows = middle number of every event in it,
  // gain = what the whole week gains, [middle, low, high], ok = worlds in which it gains, go = worth asking the club
  const weekLengths = function* (W, sc = {}) {
    const P = M.sure, { kez, sec } = M.sapma, { from, days } = W, n = W.rows.length, cand = [], base = W.rows.map(r => r.joint), put = (i, s) => base.map((q, j) => j === i ? null : q).concat(s), add = (T, sel) => { let t = 0; for (let i = 0; i < sel.length; i++) t += T.people(sel, i); return t; };
    for (const [i, { o, joint }] of W.rows.entries()) {
      const prog = P.program[o.cat]; if (!prog || !joint) continue;
      for (const dur of P.boy) if (dur !== o.dur && dur >= prog.en) { const q = { ...o, dur }, slots = slotsFor(q, from, days, sc); yield; if (slots.length && (!o.fixed || slots.length === 1 && slots[0].date === joint.date && slots[0].h === joint.h && slots[0].v === joint.v)) cand.push({ i, dur, o: q, slots }); }
    }
    const out = { kez, tried: new Set(cand.map(c => c.i)).size, now: null, list: [] }; if (!cand.length) return yield out;
    // the best few places of every length, by today's estimates
    const old = W.rows.map((r, i) => ({ o: r.o, aims: aims(r.o), slots: [base[i]] }));
    for (const c of cand) {
      const T = crowd([...old, { o: c.o, aims: aims(c.o), slots: c.slots }], from), [stay, mine] = [T.ev.slice(0, n).map(e => e.slots[0]), T.ev[n].slots], worth = sel => sel.reduce((t, s, i) => t + (s ? T.people(sel, i) * s.off * s.air : 0), 0);
      c.pool = mine.map((s, q) => { const sel = stay.map((x, j) => j === c.i ? null : x); if (sel.some(x => x && T.sameHall(x, s))) return null; return [worth([...sel, s]), c.slots[q]]; }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]); c.sum = c.pool.map(() => 0); yield;
    }
    const all = cand.filter(c => c.pool.length), traffic = trafficOf([...W.rows.flatMap(r => r.joint ? [[r.joint.date, r.o.cat]] : []), ...all.flatMap(c => c.pool.map(s => [s.date, c.o.cat]))], sc); yield;
    for (let k = 1; k <= sec; k++) {
      world(kez + k, () => {
        const cs = {}, at = (o, s) => s && cut(o, cs[s.date] ||= day(s.date, sc), s.h, s.v), T = crowd([...old.map((e, i) => ({ ...e, slots: [at(e.o, base[i])] })), ...all.map(c => ({ o: c.o, aims: aims(c.o), slots: c.pool.map(s => at(c.o, s)) }))], from), stay = T.ev.map((e, i) => i < n ? e.slots[0] : null), now = add(T, stay);
        all.forEach((c, x) => { const sel = [...stay]; sel[c.i] = null; c.pool.forEach((_, q) => { sel[n + x] = T.ev[n + x].slots[q]; c.sum[q] += (add(T, sel) - now) / sec; }); });
      }, traffic); yield;
    }
    for (const c of all) { c.gain = Math.max(...c.sum); c.s = c.pool[c.sum.indexOf(c.gain)]; }
    const far = c => Math.abs(c.dur - W.rows[c.i].o.dur), picks = [...new Set(all.map(c => c.i))].map(i => { const l = all.filter(c => c.i === i), top = Math.max(...l.map(c => c.gain)); return l.filter(c => c.gain >= TIE * top).sort((a, b) => far(a) - far(b))[0]; }).filter(c => c && c.gain >= P.enAz).sort((a, b) => b.gain - a.gain).slice(0, P.hafta);
    const spot = s => ({ date: s.date, h: s.h, v: s.v.id });
    for (const c of picks) { const keep = {}; W.rows.forEach((r, i) => { const s = i === c.i ? c.s : r.joint; if (s) keep[r.o.id] = spot(s); }); c.week = yield* weekSteps(W.rows.map((r, i) => i === c.i ? c.o : r.o), from, days, sc, keep); yield; }
    const plans = [W, ...picks.map(c => c.week)], seen = plans.map(() => W.rows.map(() => [])), gain = picks.map(() => []), flowAt = trafficOf(plans.flatMap(p => p.rows.flatMap(r => r.joint ? [[r.joint.date, r.o.cat]] : [])), sc);
    for (let k = 1; k <= kez; k++) {
      world(k, () => {
        const cs = {}, done = {}, at = (o, s) => s && (done[[o.id, o.dur, s.date, s.h, s.v.id]] ||= cut(o, cs[s.date] ||= day(s.date, sc), s.h, s.v)); let now = 0;
        plans.forEach((p, x) => { const T = crowd(p.rows.map(r => ({ o: r.o, aims: aims(r.o), slots: [at(r.o, r.joint)] })), from), sel = T.ev.map(e => e.slots[0]); let t = 0; for (let i = 0; i < n; i++) { const m = T.people(sel, i); seen[x][i].push(m); t += m; } if (x) gain[x - 1].push(t - now); else now = t; });
      }, flowAt); yield;
    }
    out.now = seen[0].map(a => mid(a, .5));
    out.list = picks.map((c, x) => { const rows = seen[x + 1].map(a => mid(a, .5)), g = gain[x], was = out.now[c.i], half = mid(g, .5), ok = g.filter(v => v > 0).length; return { i: c.i, id: c.o.id, was: W.rows[c.i].o.dur, dur: c.dur, week: c.week, rows, gain: [half, mid(g, .1), mid(g, .9)], ok, go: ok >= .7 * kez && half >= Math.max(P.enAz, P.fark * was) && rows[c.i] >= was }; }).sort((a, b) => b.go - a.go || b.gain[0] - a.gain[0]);
    yield out;
  };

  // Remembers f(a, b)
  const byPair = f => { const m = new Map(); return (a, b) => { let q = m.get(a); if (!q) m.set(a, q = new Map()); let r = q.get(b); if (r === undefined) q.set(b, r = f(a, b)); return r; }; };
  // Who walks past the sites of one day, by half hour and class: t = everybody, w = less those on the way to class, who do not stop. on = the sites on a route, used = walkers of every route
  // old = an earlier answer that nobody needs any more: its memory is used again
  const passers = (list, sites, on, used, old) => {
    const S = segs.length, r = old || {}; if (old) for (const i of sites) { old[i].t.fill(0); old[i].w.fill(0); } else for (const i of sites) r[i] = { t: new Float32Array(SLOTS * S), w: new Float32Array(SLOTS * S) };
    for (const [h, a, b, n, dir, s] of list) {
      const sl = slotOf(h); if (sl < 0 || sl >= SLOTS || n < .01) continue; const q = on(a, b); if (!q.length) continue;
      const s2 = clamp(sl + (dir === 'gel' ? -1 : 1), 0, SLOTS - 1) * S + s.i, s1 = sl * S + s.i, m = n * HURRY[dir], n1 = n * .68, n2 = n * .32, m1 = m * .68, m2 = m * .32; used.set(q, (used.get(q) || 0) + n);
      for (let k = 0; k < q.length; k++) { const o = r[q[k]]; if (!o) continue; const { t, w } = o; t[s1] += n1; t[s2] += n2; w[s1] += m1; w[s2] += m2; }
    }
    return r;
  };
  // Every stand of all in the worlds from first on, n of them, each as if it were the only one. X = people it brings; per class of students, one row per world: G = its part in X, R = share of the class that walks past.
  // Returns for every event the free seats, habit and rest in every world (M.stant.alisk and yine), as = the first event it is a session of, and link(i, j) = share of the walkers at j whose way leads past i too. Yields after every world
  const tryStands = function* (list, all, first, n, sc) {
    const S = segs.length, keep = list.map(({ o, r }) => worthOf(o, r, sc).keep), sites = [...new Set(all.map(b => b.i))], used = new Map(), kept = {}, links = {}, traffic = trafficOf(list.filter(({ o }) => !o.target || o.target === 'all').map(({ o, r }) => [r.date, o.cat]), sc);
    const on = byPair((a, b) => { const s = new Set(path(a, b)); return sites.filter(i => s.has(i)); });
    const link = (i, j) => links[i + '|' + j] ??= (() => { let a = 0, t = 0; for (const [q, m] of used) if (q.includes(j)) { t += m; if (q.includes(i)) a += m; } return t ? a / t : 0; })();
    const habit = [], rest = [], ev = list.map(({ o }) => ({ room: [], habit, rest, link, as: list.findIndex(q => q.o === o) })), groups = {}, spans = {}, places = {}, lead = new Set();
    for (const b of all) {                        // stands that differ only in their helpers meet the same classes
      const g = groups[b.date + b.e] ||= [], as = g.find(a => a.i === b.i && a.from === b.from && a.to === b.to); if (!as) lead.add(b); g.push(b); (places[b.date] ||= new Set()).add(b.i);
      b.X = new Float64Array(n); b.G = as ? as.G : new Float32Array(n * S); b.R = (spans[[b.date, b.i, b.from, b.to]] ||= { ...b, R: new Float32Array(n * S) }).R;
    }
    for (let k = 0; k < n; k++) {
      world(first + k, () => {
        const went = {}, W = list.map(({ o, r }, e) => { const w = worthOf(o, r, sc, keep[e]); ev[e].room.push(Math.max(0, r.v.cap - w.demand)); return w; }); habit.push(Math.min(1, M.stant.alisk)); rest.push(Math.min(1, M.stant.yine));
        for (const date in places) went[date] = kept[date] = passers(trips(day(date, sc)), places[date], on, used, kept[date]);
        for (const { date, i, from, to, R } of Object.values(spans)) { const { t } = went[date][i], pres = presence(day(date, sc)); for (let c = 0; c < S; c++) { let m = 0; for (let s = slotOf(from); s < slotOf(to); s++) m += t[s * S + c]; R[k * S + c] = Math.min(1, m / (segs[c].n * pres)); } }
        for (const g of Object.values(groups)) {
          const { e, date } = g[0], { o, r } = list[e], cd = day(date, sc), worth = W[e].lift * M.stant.unutma ** dayDiff(date, r.date), like = Float64Array.from(segs, s => inTarget(s, o.target) ? interest(s.fac, o.cat) / 100 : 0), gain = Float64Array.from(segs, (s, c) => like[c] * (W[e].gain.get(s) || 0)), at = {};
          for (const b of g) {
            const { w } = went[date][b.i]; let x = 0;
            for (let s = slotOf(b.from); s < slotOf(b.to); s++) {
              const o0 = s * S, [h, v] = at[b.i * SLOTS + s] ||= (() => { let h = 0, v = 0; for (let c = 0; c < S; c++) { const m = w[o0 + c]; if (m) { h += m * like[c]; v += m * gain[c]; } } return [h, v]; })(); if (!h) continue;
              const met = reach(h * M.stant.dur * linger(cd, hourOf(s)), b.p) / h; x += met * v; if (lead.has(b)) { const { G } = b, g0 = k * S; for (let c = 0; c < S; c++) { const m = w[o0 + c]; if (m) G[g0 + c] += met * m * gain[c]; } }
            }
            b.X[k] = x * worth;
          }
        }
      }, traffic); yield null;
    }
    return ev;
  };
  // Stands that promote events, chosen in the worlds that choose and judged in the others. A stand that does not pay off in M.stant.guven of those either, or brings fewer than enAz people in the middle one, is dropped.
  // Yields after every world; the last value is { stands, extra, total, hours, full, often, sure }: people of every stand, of every event and of all together in the middle world, full and often = events whose hall is full by today's estimates
  // and share of the worlds in which it is, next = for one event the best stand on another day that is not worth it any more, with yeni as in faces, sure = { kez, ok, low, half, high }: ok = worlds in which all stands together pay off
  const safeStands = function* (list, opts = {}, sc = {}) {
    const { kez, sec } = M.sapma, { saat, enAz, guven } = M.stant, O = { ev: [], all: [] };
    for (const [e, q] of list.entries()) { const { ev, all } = offers([q], opts.staff ?? 2, sc); O.ev.push(...ev); O.all.push(...all.map(b => ({ ...b, e }))); yield null; }
    const seat = yield* tryStands(list, O.all, kez + 1, sec, sc); let { stands } = choose({ ev: seat, all: O.all }, opts); yield null; stands = stands.map(b => ({ ...b }));
    let next = null; if (stands.length && stands.length < (opts.max ?? 99) && list.every(q => q.o === list[0].o)) {
      const now = begin(seat), x = new Float64Array(sec); let top = 0; for (const b of stands) take(b, now[b.e], adds(b, now[b.e], x));
      for (const b of O.all) { if (stands.some(a => a.date === b.date)) continue; const v = mid(adds(b, now[b.e], x), .5) - saat * b.p * (b.to - b.from); if (v > top) { top = v; next = { ...b, ad: markName(b.i) }; } }
    }
    const ev = stands.length ? yield* tryStands(list, next ? [...stands, next] : stands, 1, kez, sc) : [], first = stands.length; let sums;
    for (;;) {
      const now = begin(ev); sums = list.map((_, e) => now[e]?.sum || new Float64Array(kez)); let worst = null;
      for (const b of stands) { const x = adds(b, now[b.e], new Float64Array(kez)); take(b, now[b.e], x); b.ok = x.filter(v => v >= saat * b.p * (b.to - b.from)).length; b.extra = mid(x, .5); if ((b.ok < guven * kez || b.extra < enAz) && !(b.ok >= worst?.ok)) worst = b; }
      if (!worst) { if (next) next = first === stands.length ? { ...next, extra: mid(adds(next, now[next.e], new Float64Array(kez)), .5), ...faces(next, now[next.e], list[next.e].o.target) } : null; break; }
      stands = stands.filter(b => b !== worst);
    }
    stands = byTime(stands); { const now = begin(ev), x = new Float64Array(kez); for (const b of stands) { Object.assign(b, faces(b, now[b.e], list[b.e].o.target)); take(b, now[b.e], x); } }   // in the order in which students see them
    const all = Array.from({ length: kez }, (_, k) => sums.reduce((a, x) => a + x[k], 0)), hours = workOf(stands), half = mid(all, .5), sum = stands.reduce((a, b) => a + b.extra, 0);
    const bare = ({ X, G, R, ...b }) => b; for (const b of stands) b.extra *= half / sum;
    yield { stands: stands.map(bare), next: next && bare(next), extra: list.map((_, e) => stands.reduce((a, b) => a + (b.e === e ? b.extra : 0), 0)), total: half, hours, full: O.ev.map(v => v.room[0] < enAz), often: seat.map(v => v.room.filter(q => q < enAz).length / sec),
      sure: { kez, ok: all.filter(v => v >= saat * hours).length, low: mid(all, .1), half, high: mid(all, .9) } };
  };

  /* ---------- who to announce to ---------- */
  // A round = M.tur.gorevli helpers for M.tur.saat hours in one faculty: posters at its doors, a few words in its classes. It lifts that faculty from the promotion of the event to strong promotion, for the share of its students it reaches.
  // An event that has strong promotion anyway: what is lost without the round there
  const pushed = (o, c, r) => { const [a, b] = [o.promo === 'guclu' ? 'normal' : o.promo, 'guclu'].map(promo => attend({ ...o, promo }, c, r.h, r.v, true)); return a && b && { a, b }; };
  const inReach = f => 1 - Math.exp(-M.tur.kisi / f.n);
  // What is left of the effect when the round is on that day: people need time to hear about it
  const inTime = (o, d, date) => Math.min(1, heardFrom({ ...o, promo: 'guclu' }, d, date) / (o.duyuru ? heardFrom({ ...o, promo: 'guclu' }, o.duyuru, date) : 1) || 0);
  // The two hours in the week before with the most students of f in class, early enough to be heard. taken = other rounds: the same helpers do them all
  const roundTime = (o, date, f, taken, sc) => {
    let best = null; const L = M.tur.saat;
    for (let i = 1; i <= M.tur.gun; i++) {
      const d = addDays(date, -i); if (o.duyuru && d < o.duyuru) break; const c = day(d, sc), pres = presence(c), soon = inTime(o, d, date), g = segs.filter(s => s.fac === f && lessons(s, c)).map(s => [s.n * pres * M.attendClass * c.ders, blocks(s, c)]); if (!g.length) continue;
      for (let h = 9; h + L <= 17; h += .5) { if (taken.some(t => t.date === d && h < t.h + L + .5 && t.h < h + L + .5)) continue; const n = g.reduce((a, [m, b]) => a + (b.some(([x, y]) => overlap(h, h + L, x, y) >= .5) ? m : 0), 0); if (n && n * soon > (best?.w || 0)) best = { date: d, h, n, w: n * soon }; }
    }
    return best;
  };
  // Why a faculty comes more or less than the others: each thing an audience needs, against the average of the campus, as a logarithm. The strongest first
  const profile = (r, o) => {
    const ids = Object.keys(r.prof), all = ids.reduce((a, f) => a + r.prof[f].n, 0) || 1, W = Object.fromEntries(ids.map(f => { let n = 0, t = 0; for (const s of segs) if (s.fac.id === f && inTarget(s, o.target)) { n += s.n * r.W[r.who(s)]; t += s.n; } return [f, n / (t || 1)]; }));
    const at = (f, q) => q === 'ilgi' ? W[f] : r.prof[f][q] / r.prof[f].n, mean = q => ids.reduce((a, f) => a + r.prof[f].n * at(f, q), 0) / all, avg = Object.fromEntries(['ders', 'sinav', 'yer', 'saat', 'ilgi', 'orada'].map(q => [q, mean(q)]));
    return Object.fromEntries(ids.map(f => [f, ['ders', 'sinav', 'yer', 'saat', 'ilgi'].map(q => {
      const v = at(f, q), log = Math.log(Math.max(1e-3, v) / Math.max(1e-3, avg[q])); if (q !== 'yer') return { tur: q, v, log, x: v / (avg[q] || 1) };
      const gone = at(f, 'orada'); return { tur: (log < 0 ? gone < .8 * avg.orada : gone > 1.2 * avg.orada) ? 'orada' : 'yer', v: dist('v:' + r.v.id, f), log, x: v / (avg[q] || 1) };
    }).sort((a, b) => Math.abs(b.log) - Math.abs(a.log))]));
  };
  // Places outside the faculties where most of those who can still be won walk past on that day: [{ i, ad, pay }], pay = share of the students of facs who do
  const boards = (o, date, facs, gain, sc) => {
    const c = day(date, sc), F = flow(c, o.cat, o.target, gain), sum = i => { let w = 0; for (let t = 0; t < SLOTS; t++) w += F.won[t * N + i]; return w; }, far = (i, j, m) => Math.hypot(X(i) - X(j), Y(i) - Y(j)) > m, out = [];
    for (const [w, i] of standNodes().map(i => [sum(i), i]).sort((a, b) => b[0] - a[0])) { if (out.length > 1 || out.length && w < .4 * out[0].w || !w) break; if (facs.every(f => far(i, place[f.id], 120)) && out.every(b => far(i, b.i, 250))) out.push({ i, w, ad: markName(i) }); }
    const mine = segs.filter(s => facs.includes(s.fac) && inTarget(s, o.target)), list = trips(c).filter(t => facs.includes(t[5].fac)), sites = out.map(b => b.i), via = {}, on = (a, b) => (via[a] ||= {})[b] ||= (() => { const p = new Set(path(a, b)); return sites.filter(i => p.has(i)); })();
    const went = ['gel', 'ara', 'cik'].map(dir => passers(list.filter(t => t[4] === dir), sites, on, new Map())), all = mine.reduce((a, s) => a + s.n, 0), pres = presence(c);
    for (const b of out) b.pay = mine.reduce((a, s) => a + s.n * Math.min(1, Math.max(...went.map(q => { let m = 0; for (let t = 0; t < SLOTS; t++) m += q[b.i].t[t * segs.length + s.i]; return m / (s.n * pres); }))), 0) / all;
    return out.map(({ w, ...b }) => b);
  };
  // Which faculties to go to for an event at r, at most M.tur.en of them. Chosen in the worlds that choose and judged in the others, by the rules for stands: worth the helper hours in M.stant.guven of the trials.
  // Yields after every world; the last value is { list, others, boards, total, big, full, often, kez, hours }: list = [{ f, n, low, high, ok, date, h, inn, neden, ilk }], inn = students in class there then, neden = as in profile, ilk = departments to begin with,
  // go = it is worth a round. The list is filled up to M.tur.en with the next best ones, go = 0: whoever announces anyway can begin there. total and hours count the others only.
  // others = the biggest faculties that are not in it, with n and why, big = what the biggest faculties would bring instead: { facs, n, ok }, ok = trials in which list brings more
  const announce = function* (o, r, sc = {}) {
    const { kez, sec } = M.sapma, { saat, enAz, guven } = M.stant, U = M.tur, cost = saat * U.gorevli * U.saat, facs = M.faculties.filter(f => segs.some(s => s.fac === f && inTarget(s, o.target))), now = pushed(o, day(r.date, sc), r); if (!now || !facs.length) return;
    const taken = [], when = new Map(facs.map(f => [f, roundTime(o, r.date, f, taken, sc)])), can = facs.filter(f => when.get(f)), traffic = o.target && o.target !== 'all' ? {} : trafficOf([[r.date, o.cat]], sc);
    const run = function* (first, n) {              // people a round in every faculty brings in every world, each as if it were the only one, and the free seats
      const X = new Map(can.map(f => [f, []])), room = [];
      for (let k = 0; k < n; k++) { world(first + k, () => { const p = pushed(o, day(r.date, sc), r), soon = {}; room.push(p ? Math.max(0, r.v.cap - p.a.demand) : 0); for (const f of can) { const d = when.get(f).date, t = soon[d] ??= inTime(o, d, r.date); X.get(f).push(p ? Math.max(0, (p.b.byFac[f.id] || 0) - (p.a.byFac[f.id] || 0)) * M.tur.kazanc * inReach(f) * t : 0); } }, traffic); yield null; }
      return { X, room };
    };
    const fill = ({ X, room }, l) => { const left = [...room]; return l.map(f => X.get(f).map((x, k) => { const n = Math.min(x, left[k]); left[k] -= n; return n; })); }, geo = a => Math.expm1(a.reduce((s, v) => s + Math.log1p(v), 0) / a.length), sum = l => Array.from({ length: kez }, (_, k) => l.reduce((a, x) => a + x[k], 0));
    const pick = yield* run(kez + 1, sec), rank = can.map(f => [geo(pick.X.get(f)), f]).sort((a, b) => b[0] - a[0]).map(q => q[1]); let list = [];
    for (const f of rank) { if (list.length >= U.en) break; const x = fill(pick, [...list, f]).at(-1); if (geo(x) >= .6 * cost) list.push(f); }          // a little too weak is still welcome: the trials decide
    const T = yield* run(1, kez); let got;
    for (;;) { got = fill(T, list); let worst = -1, low = guven * kez; got.forEach((x, i) => { const ok = x.filter(v => v >= cost).length; if (ok < low || mid(x, .5) < enAz && low === guven * kez) { low = Math.min(low, ok); worst = i; } }); if (worst < 0) break; list = list.filter((_, i) => i !== worst); }
    const why = profile(now.a, o), rate = new Map(); now.b.segOut.forEach(([s, n], i) => rate.set(s, Math.max(0, n - now.a.segOut[i][1]) / s.n));
    const first = f => { if (!f.depts) return []; const by = {}; let n = 0, t = 0; for (const s of segs) if (s.fac === f && inTarget(s, o.target)) { const q = by[s.dept] ||= [0, 0]; q[0] += rate.get(s) * s.n; q[1] += s.n; n += rate.get(s) * s.n; t += s.n; } const l = Object.entries(by).map(([d, q]) => [d, q[0] / q[1] / (n / t || 1)]).sort((a, b) => b[1] - a[1]); return l.length < 4 ? [] : l.slice(0, 3).filter(q => q[1] >= 1.15).map(q => q[0]); };
    const all = sum(got), goes = list.length, more = rank.filter(f => !list.includes(f)).slice(0, U.en - goes).filter(f => mid(T.X.get(f), .5) >= 1); got = [...got, ...more.map(f => T.X.get(f).map((x, k) => Math.min(x, T.room[k])))]; list = [...list, ...more];
    const rows = list.map((f, i) => { const t = roundTime(o, r.date, f, taken, sc) || when.get(f); taken.push(t); return { f, go: i < goes ? 1 : 0, n: mid(got[i], .5), low: mid(got[i], .1), high: mid(got[i], .9), ok: got[i].filter(v => v >= cost).length, date: t.date, h: t.h, inn: t.n, neden: why[f.id], ilk: first(f) }; }), half = mid(all, .5), parts = rows.reduce((a, q) => a + q.go * q.n, 0); for (const q of rows) if (q.go) q.n *= half / (parts || 1);
    const size = [...facs].sort((a, b) => b.n - a.n), top = size.filter(f => can.includes(f)).slice(0, goes), other = sum(fill(T, top)), worth = new Map(segs.map(s => [s, interest(s.fac, o.cat) ? (rate.get(s) || 0) / interest(s.fac, o.cat) * (list.includes(s.fac) ? 1 : 0) : 0]));
    yield { list: rows, others: size.filter(f => !list.includes(f)).slice(0, 3).map(f => ({ f, n: can.includes(f) ? mid(T.X.get(f), .5) : 0, yok: !can.includes(f), neden: why[f.id] })), boards: rows.length ? boards(o, rows[0].date, list, worth, sc) : [], total: half, low: mid(all, .1), high: mid(all, .9),
      big: top.some(f => !list.slice(0, goes).includes(f)) ? { facs: top, n: mid(other, .5), ok: all.filter((v, k) => v > other[k]).length } : null, full: r.v.cap - now.a.demand < enAz, often: pick.room.filter(v => v < enAz).length / sec, none: !can.length, kez, hours: goes * U.gorevli * U.saat };
  };

  /* ---------- the organiser's own date ---------- */
  // mine = { date, h, v }. What it costs against the best choice within a week, why, and the smallest change that wins most of it back. null = the event cannot be there at that hour.
  // taken = the event of another club that has the hall then; x and why say what would happen if the hall were free
  const ownDate = (o, mine, sc = {}) => {
    const c = day(mine.date, sc), { h, v } = mine, open = attend(o, c, h, v, true), taken = open ? null : holder(o, c, h, v) || null, as = taken ? { ...o, dolu: 1 } : o, x = open || taken && attend(as, c, h, v, true); if (!x) return null;
    const plan = planEvent({ ...o, venue: null, from: addDays(mine.date, -7), days: 15 }, sc), top0 = plan.top[0], H0 = top0 && steady(as, [x, top0], sc), best = taken || top0 && H0.get(top0) > H0.get(x) ? top0 : x; if (!best) return { x, taken, best: null, fix: null, good: false, one: {}, why: [], hours: [], days: [], rivals: [] };
    // why: take one obstacle away at a time and count who would come then. They overlap, so they do not add up.
    const why = [], sit = n => Math.min(n, x.cap), miss = (tur, demand, info) => { const n = sit(demand) - x.people; if (n >= 5 && n >= .03 * x.people) why.push({ tur, n, ...info }); };
    const asIf = q => attend(as, { ...c, ...q }, h, v).demand, part = f => (x.planned + x.friends) / f + x.walkin, hours = Array.from({ length: 28 }, (_, i) => 9 + i / 2).filter(q => q + o.dur <= 23);
    for (const e of x.ext) if (e.cat) miss('ext', asIf({ ext: c.ext.filter(q => q !== e) }), { e });
    for (const e of c.camp) if (e.id !== o.self && e !== taken) miss('kulup', asIf({ camp: c.camp.filter(q => q !== e) }), { e });
    for (const q of helps(as, x, c)) if (q.n < 0) why.push({ ...q, n: -q.n }); if (c.vize) miss('vize', asIf({ vize: null }), { facs: sitting(c, o.target).facs }); if (c.free < 1) miss('donem', asIf({ free: 1, exam: 0 })); if (c.hol) miss('tatil', asIf({ hol: null, away: c.period.away })); else if (c.away < .95) miss('bos', asIf({ away: 1 }));
    if (o.duyuru) miss('duyuru', attend({ ...as, duyuru: null }, c, h, v).demand, { gun: dayDiff(o.duyuru, c.date) });
    miss('ders', attend({ ...as, derssiz: 1 }, c, h, v).demand); if (c.proj.length) miss('proje', asIf({ proj: [] })); if (c.odev) miss('odev', asIf({ odev: null }), { facs: dues(c, o.target).facs });
    if (c.ram && x.iftar < 1) miss('iftar', x.demand / x.iftar); if (x.cuma < 1) miss('cuma', part(x.cuma)); if (x.late < 1) miss('gec', part(x.late)); if (x.open < .9) miss('soguk', x.demand / x.open);
    { const n = c.risk * (x.people - x.wet); if (n >= 5 && n >= .03 * x.people) why.push({ tur: 'yagis', n }); }
    if (c.weekend) { const y = attend({ ...as, yakin: 1 }, c, h, v, true); miss('haftasonu', (y.planned + y.friends) / Math.min(1, M.cats[o.cat].weekend) + y.walkin); }
    for (const q of HOUR) miss(q, attend({ ...as, yok: q }, c, h, v).demand);
    // change one thing only
    const top = l => { l = l.filter(Boolean); const m = Math.max(...l.map(r => r.score)), near = l.filter(r => r.score >= NEAR * m), Q = steady(o, near, sc); return near.reduce((a, b) => !a || Q.get(b) > Q.get(a) ? b : a, null); }, one = {
      saat: top(hours.filter(q => q !== h).map(q => attend(o, c, q, v))), salon: top(M.venues.filter(q => q !== v).map(q => attend(o, c, h, q))),
      gun: top(plan.grid.filter(d => d.c.date !== mine.date).map(d => attend(o, d.c, h, v))) };
    const hall = one.salon && !taken ? one.salon.people - x.people : 0; if (hall >= 5 && hall >= .03 * x.people) why.push({ tur: 'salon', n: hall, dolu: x.demand > x.cap * 1.03, fit: v.fit[o.cat] });   // against the best other hall at that hour
    why.sort((a, b) => b.n - a.n);
    // the smallest change that wins back at least three quarters of what is missing: an hour is easier to move than a day, a day easier than two things at once
    const effort = r => (r.h !== h ? 1 + Math.abs(r.h - h) / 2 : 0) + (r.date !== mine.date ? 1.5 + Math.abs(dayDiff(mine.date, r.date)) / 2 : 0) + (r.v !== v ? 2 : 0), had = taken ? 0 : H0.get(x), aim = H0.get(best), goal = had + .75 * (aim - had);
    const pool = [...plan.rivals, best, ...hours.map(q => attend(o, c, q, v)), ...M.venues.map(q => attend(o, c, h, q)), ...plan.grid.flatMap(d => [attend(o, d.c, h, v), ...hours.map(q => attend(o, d.c, q, v))])].filter(r => r && r.score >= NEAR * goal && (taken || r.people * r.air > x.people * x.air)), good = !taken && best.people * best.air - x.people * x.air < Math.max(5, .05 * x.people);
    // Easiest first, a few at a time, until something holds up well enough. Up to an hour or a day more is fine when that choice is better
    const ease = new Map(pool.map(r => [r, effort(r)])), seen = new Map(), enough = () => [...seen.keys()].filter(r => seen.get(r) >= goal), least = l => Math.min(...l.map(r => ease.get(r))) + .5;
    pool.sort((a, b) => ease.get(a) - ease.get(b) || b.score - a.score);
    for (let i = 0; !good && i < pool.length && ease.get(pool[i]) <= least(enough()); i += 24) for (const [r, q] of steady(o, pool.slice(i, i + 24), sc)) seen.set(r, q);
    let fix = null; { const l = enough(), m = least(l); for (const r of l) if (ease.get(r) <= m && (!fix || seen.get(r) > seen.get(fix))) fix = r; }
    if (!good && !fix) fix = best;
    return { x, taken, best, fix, good, one, why, rivals: plan.rivals, hours: hours.map(q => ({ h: q, r: attend(o, c, q, v, true) })), days: plan.grid.map(d => ({ date: d.c.date, c: d.c, r: attend(o, d.c, h, v) })) };
  };
  // Own date x against other choices in every world. For each result in list: n = people in the middle world, ok = worlds in which it brings more than x
  const trustOwn = (o, x, list, sc = {}) => {
    const kez = M.sapma.kez, seen = list.map(() => ({ all: [], ok: 0 })), traffic = o.target && o.target !== 'all' ? {} : trafficOf([x, ...list].map(s => [s.date, o.cat]), sc);
    for (let k = 1; k <= kez; k++) world(k, () => { const cs = {}, n = s => attend(o, cs[s.date] ||= day(s.date, sc), s.h, s.v)?.people || 0, me = n(x); list.forEach((s, i) => { const y = s === x ? me : n(s); seen[i].all.push(y); if (y > me) seen[i].ok++; }); }, traffic);
    return seen.map(q => ({ kez, ok: q.ok, n: mid(q.all, .5), low: mid(q.all, .1), high: mid(q.all, .9) }));
  };

  // Share of a group in class, per weekday and hour (8 to 21) of a normal week in that term. Made-up timetables count only where no class of the group has a published one, or for the whole campus
  const classLoad = (t, term) => {
    const some = segs.filter(s => inTarget(s, t)), g = t === 'all' || !some.some(s => s.plan[term].real) ? some : some.filter(s => s.plan[term].real), n = g.reduce((a, s) => a + s.n, 0), at = (s, k, d, h) => s.plan[term][k][d].some(([a, e]) => a <= h && e > h) ? s.n : 0;
    return [0, 1, 2, 3, 4].map(d => Array.from({ length: 14 }, (_, i) => { let here = 0, net = 0; for (const s of g) { const a = at(s, 'week', d, 8 + i); here += a; if (!a) net += at(s, 'online', d, 8 + i); } return { h: 8 + i, here: here / n, online: net / n }; }));
  };
  // The week of a group year by year: hours in the building and hours elsewhere (online, or practice in town)
  const classYears = (t, term) => {
    const by = {}; for (const s of segs) if (inTarget(s, t)) { const q = by[s.year] ||= { year: s.year, n: 0, here: 0, away: 0 }, h = l => l.flat().reduce((a, [b, e]) => a + e - b, 0); q.n += s.n; q.here += s.n * h(s.plan[term].week); q.away += s.n * h(s.plan[term].online); }
    return Object.values(by).map(q => ({ ...q, here: q.here / q.n, away: q.away / q.n }));
  };
  const interest = (f, cat) => TYPES.reduce((a, t) => a + (f.mix[t] || 0) * M.types[t].ilgi[cat], 0) / 100;
  const campusCount = date => { const c = day(date); return segs.reduce((a, s) => a + s.n, 0) * presence(c); };
  return { SLOTS, N, X, Y, rng, homeMix, stopSplit, hourOf, slotOf, segs, day, sceneOf, presence, addDays, dayDiff, parse, sunset, flow, trips, differentPeople, attend, drawOf, heard, announceBy, hourCost, toll, planEvent, widen, snug, planWeek, prepareWeek, planStand, safeStand, betterDay, trustEvent, trustWeek, weekLengths, safeStands, announce, lengths, askFirst, questions, given, certain, madeUp, tellHours, ownDate, trustOwn, pair, second, trustSecond, backup, world, grow, interest, campusCount, place, setPlace, dist, path, markName, xy, CATS, TYPES, blocks, online, stopovers, outings, foodSplit, HALLS, inTarget, classLoad, classYears, segmentsAt, nearest, examOf, ease, sitting, dues, helps, joins, fest, after, resetFlow: () => { forget(); flowCache = {}; slotCache = {}; noticeCache = {}; noticeList = null; helpCache = {}; } };
};
