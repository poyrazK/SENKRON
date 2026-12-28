// One campus day, student by student, so it can be watched on the map. Same assumptions as trips() and attend() in engine.js.
// No DOM here, so it also runs in Node tests. Hours are decimals: 8.5 = 08:30.
globalThis.createCrowd = (M, E) => {
  const L = M.canli, T0 = 7, T1 = 24, STEP = 1 / 12, STEPS = Math.round((T1 - T0) / STEP) + 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slot = t => clamp(Math.ceil((t - T0) / STEP - 1e-9), 0, STEPS), shown = t => clamp(Math.floor((t - T0) / STEP + 1e-9), 0, STEPS - 1);
  const pickOf = (list, u) => { u *= list.reduce((a, [, w]) => a + w, 0); for (const [k, w] of list) if ((u -= w) < 0) return k; return list.at(-1)[0]; };
  // The walk between two places as a line: d = metres from the start at each corner
  const ways = {};
  const way = (a, b) => ways[E.place[a] + '>' + E.place[b]] ||= (() => {
    const back = a < b ? E.path(a, b) : E.path(b, a), nodes = a < b ? [...back].reverse() : [...back], x = nodes.map(E.X), y = nodes.map(E.Y), d = [0];
    for (let i = 1; i < nodes.length; i++) d.push(d[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]));
    return { nodes, x, y, d, len: d.at(-1) };
  })();
  // Where someone is on a walk at hour t
  const spot = (l, t) => {
    const w = l.w, m = clamp((t - l.t0) / (l.t1 - l.t0 || 1), 0, 1) * w.len; let a = 0, b = w.d.length - 1; if (!b) return [w.x[0], w.y[0]];
    while (b - a > 1) { const q = a + b >> 1; if (w.d[q] <= m) a = q; else b = q; }
    const f = (m - w.d[a]) / (w.d[b] - w.d[a] || 1); return [w.x[a] + (w.x[b] - w.x[a]) * f, w.y[a] + (w.y[b] - w.y[a]) * f];
  };

  const HOME = 'home', TOWN = 'sehir';
  const free = (items, h, end) => items.every(x => !x.fix || Math.min(x.b, end) - Math.max(x.a, h - .25) <= .25 + 1e-9);
  const lastBefore = (items, h) => items.findLastIndex(x => x.fix && x.b <= h + .25);
  // The day with one more appointment in it. stay = waits on campus instead of going home first
  const withEvent = (items, p, h, end, stay) => {
    const i = lastBefore(items, h), j = items.findIndex(x => x.fix && x.a >= end - .25), before = items.slice(0, i + 1), hub = items[i + 1];
    if (i >= 0 && hub && !hub.fix && h - items[i].b > .75) before.push({ ...hub, b: Math.min(hub.b, h) });
    if (i >= 0 && !stay && h - items[i].b > .75) before.push({ p: HOME, why: 'ev' });
    return [...before, { p, why: 'etkinlik', a: h, b: end, fix: 1 }, ...(j < 0 ? [] : items.slice(j))];
  };

  // c = E.day(...); events = one or several { o, r, n }: an event, its attend(..., true) result and how many people to show
  const crowd = (c, events = []) => {
    const evs = [events].flat().filter(Boolean);
    const K = L.nokta, hm = E.homeMix(c), warm = clamp(.75 + c.temp(9) * .02, .4, 1), pres = E.presence(c), speed = L.hiz * (c.snow ? L.kar : 1) * 3600;
    const splits = {}, stops = id => splits[id] ||= E.stopSplit(id).map((w, i) => [M.stops[i].id, w]).filter(q => q[1] > .02), agents = [], bySeg = new Map();
    const days = E.fest(c); let rest = .5;
    for (const s of E.segs) {
      const b = E.blocks(s, c), first = E.rng(s.key + '*')(), exam = E.examOf(s, c), goes = exam ? 1 : M.attendClass * c.ders, list = [], outs = E.outings(s, c), end = b.length ? b.at(-1)[1] : 0; rest += s.n * pres / K; const k = Math.floor(rest); rest -= k; bySeg.set(s, list);
      for (let i = 0; i < k; i++) {
        const r = E.rng(s.key + '#' + i), u = Array.from({ length: 22 }, r), items = [];          // the same students on every day, whatever else changes
        const g = { i: agents.length, s, u, type: pickOf(E.TYPES.map(t => [t, s.fac.mix[t] || 0]), (i + first) / k), home: pickOf(Object.entries(hm), u[0]), dx: (u[3] - .5) * 9, dy: (u[4] - .5) * 9 };
        if (u[1] < goes) b.forEach(([a, e], j) => {
          items.push({ p: s.fac.id, why: 'ders', a, b: e, fix: 1 });
          let q = u[11 + j % 3]; const hub = E.stopovers(s, c, e, exam).find(([, w]) => (q -= w) < 0), nx = b[j + 1], day = !hub && !nx && days.find(d => E.after(d, e) && u[20] < E.joins(s, d, c)); if (day) items.push({ p: 'v:' + day.yer, why: 'etkinlik', e: day, b: e + 2 }); if (!hub || nx && nx[0] - e < 2 * way(s.fac.id, hub[0]).len / speed + .4) return;
          items.push({ p: hub[0], why: 'ara', b: nx ? 0 : e + hub[2] * (.7 + .6 * u[14]) });
        });
        if (!b.length) { const day = days.find(d => u[20] < E.joins(s, d, c)); if (day) { const a = day.at + (u[21] < .5 ? .5 : 2.5) + u[12] * .5; items.push({ p: 'v:' + day.yer, why: 'etkinlik', e: day, a, b: Math.min(day.at + day.len, a + 2.5) }); } }
        if (c.dow === 5 && u[15] < .14 && items.some(x => x.fix && x.a <= 12 && x.b >= 10)) {        // Friday prayer, then back for what is left of the class
          const cut = items.flatMap(x => !x.fix ? x.b && x.b < 13 ? [] : [x] : x.a < 12.1 && x.b > 12.1 ? [{ ...x, b: 12.1 }, ...(x.b > 13.4 ? [{ ...x, a: 13 }] : [])] : [x]), j = cut.findIndex(x => x.fix ? x.a >= 12.1 : 1), at = j < 0 ? cut.length : j;
          cut.splice(at, 0, { p: 'cami', why: 'ara', a: 12.3, b: 12.8, fix: 1 }); g.items = cut;
        } else g.items = items;
        // what they do on their own, see M.gezi. Who skipped the classes that day stays in
        g.outs = outs.flatMap(o => { const x = r(), y = r(), z = r(); return x >= o.pay * (g.home === TOWN ? o.yurt ? 0 : M.gezi.sehir : 1) || end && u[1] >= goes ? [] : [{ p: o.yer === 'sehir' ? TOWN : o.yer === 'yemek' && !o.main ? pickOf(E.foodSplit(g.home), z) : o.yer, why: o.yer === 'sehir' ? 'ev' : 'ara', a: o.a + (o.b - o.a) * y, stay: o.kal * (.75 + .5 * z) }]; }).map(o => ({ ...o, b: o.a + o.stay }));
        list.push(g); agents.push(g);
      }
    }

    for (const ev of evs) {                        // who goes: as many per class as the engine expects, the keenest and nearest first
      const { r, n } = ev, id = 'v:' + r.v.id, h = r.h, end = h + ev.o.dur, per = n / K / (r.segOut.reduce((a, [, m]) => a + m, 0) || 1), near = p => Math.exp(-E.dist(id, p) / r.L), stop = Math.max(...M.stops.map(s => near(s.id)));
      const pull = { kiz: near('kiz'), bati: near('bati') }; let left = .5;
      for (const [s, m] of r.segOut) {
        left += m * per; const k = Math.floor(left); if (!k) continue; const type = r.byType[r.who(s)]; pull.sehir = stop * (E.blocks(s, c).length ? M.yol.sehir : M.yol.bosgun);
        const w = g => { const i = lastBefore(g.items, h), here = i >= 0 && g.u[17] < 1 - (h - g.items[i].b) / M.yol.kal, share = (s.fac.mix[g.type] || 0) / 100; return Math.max(1e-6, (share ? type[E.TYPES.indexOf(g.type)] / share : 0) * (here ? r.near && near(s.fac.id) : pull[g.home])); };
        const take = bySeg.get(s).filter(g => !g.ev && free(g.items, h, end)).map(g => [Math.log(g.u[16] || 1e-9) / w(g), g]).sort((a, b) => b[0] - a[0]).slice(0, k); left -= take.length;
        for (const [, g] of take) { const i = lastBefore(g.items, h); g.items = withEvent(g.items, id, h, end, i >= 0 && g.u[17] < 1 - (h - g.items[i].b) / M.yol.kal); g.ev = ev; }
      }
    }
    for (const e of c.ext) if (e.cat && M.yolda[e.tur]) for (const g of agents) {     // a match or concert in town: the same share of the keen ones as for a well promoted campus event
      const go = e.at - M.yolda[e.tur], lastFix = g.items.findLast(x => x.fix); if (g.ev || g.town || g.home === TOWN || lastFix && lastFix.b > go - 1) continue;
      if (g.u[18] < E.drawOf({ promo: 'guclu' }) * e.pull * (M.types[g.type].ilgi[e.cat] / 100) ** 1.6 * E.ease(g.s, c)) { g.town = 1; g.items = [...g.items.filter(x => x.fix || x.b < go - 1), { p: HOME, why: 'ev' }, { p: TOWN, why: 'ev', e, a: go + .4 * g.u[19], b: e.at + e.len + .3 + .4 * g.u[19] }]; }
    }

    // Then what they do on their own, wherever it still fits into the day: straight from the last place if that is close in time, otherwise from home
    for (const g of agents) if (g.outs.length) {
      const l = g.items, from = l.length ? l[0].a ?? 0 : 99, to = l.length ? l.at(-1).b || l.at(-1).a || 99 : -1, chain = []; let had = -1;
      const add = o => { if (chain.length && o.a - chain.at(-1).b > .75) chain.push({ p: HOME, why: 'ev' }); chain.push(o); had = o.b; }, outs = [...g.outs].sort((a, b) => a.a - b.a);
      for (const o of outs) if (o.a >= had && o.b <= from - .75) add(o);
      if (l.length) { if (chain.length) chain.push({ p: HOME, why: 'ev' }); chain.push(...l); had = to - .1; }
      for (const o of outs) if (o.a >= had && o.a >= to - .1) add(o);
      g.items = chain;
    }

    const legs = [];
    for (const g of agents) {
      const early = z => { const [a, b] = z.why === 'etkinlik' ? L.kapi : L.erken; return (a + (b - a) * g.u[9]) / 60; }, late = L.gec * g.u[10] / 60;
      // the dorm itself when they walk, otherwise the bus stop they use; k: 0 = on the way out, 1 = on the way back
      const gate = (q, k) => q === TOWN ? g.home : g.home !== TOWN && g.u[5 + 2 * k] < Math.exp(-E.dist(q, g.home) / M.yol.mesafe) * warm ? g.home : pickOf(stops(q), g.u[6 + 2 * k]), town = () => pickOf(stops(g.home), g.u[18] * 97 % 1);
      const x = [{ p: HOME, in: -1 }, ...g.items.map(q => ({ ...q })), { p: HOME, why: 'ev' }], out = [x[0]];
      for (const z of x.slice(1)) {
        const y = out.at(-1); if (y.p === z.p && y.p === HOME) continue;
        const a = y.p === HOME ? gate(z.p, 0) : y.p === TOWN ? town() : y.p, b = z.p === HOME ? gate(y.p, 1) : z.p === TOWN ? town() : z.p;
        if (a === b) { y.out = z.in = z.fix ? Math.max(z.a, y.in) : y.b; out.push(z); continue; }
        const w = way(a, b), dt = Math.max(.01, w.len / speed), ready = y.p === HOME ? y.in + .15 : y.fix ? y.b + late : z.fix ? y.in + .1 : Math.max(y.in + .15, y.b);
        const t0 = z.fix ? Math.max(ready, z.a - dt - early(z)) : y.p === HOME ? Math.max(ready, z.a) : ready; y.out = t0; z.in = t0 + dt; legs.push({ g, a, b, w, t0, t1: z.in, why: z.why, was: y.p === HOME ? 'yurt' : y.p === TOWN ? 'sehir' : y.why }); out.push(z);
      }
      out.at(-1).out = 99; g.stays = out; for (const s of out) if (s.p === HOME) s.p = g.home, s.why = 'ev';
    }
    legs.sort((a, b) => a.t0 - b.t0); let longest = 0; for (const l of legs) longest = Math.max(longest, l.t1 - l.t0);
    const active = t => { let a = 0, b = legs.length; while (a < b) { const q = a + b >> 1; if (legs[q].t0 < t - longest) a = q + 1; else b = q; } const r = []; for (let i = a; i < legs.length && legs[i].t0 <= t; i++) if (legs[i].t1 > t) r.push(legs[i]); return r; };
    return { c, ev: evs[0] || null, evs, K, agents, legs, active, inside: (p, t) => agents.filter(g => g.stays.some(s => s.p === p && s.in <= t && s.out > t)) };
  };

  // Numbers per time step, for everybody or for the students that keep() lets through:
  // at = people inside each place, W = walkers by where they are going, all = all walkers, top = the most people each place holds
  const view = (D, keep) => {
    const at = {}, W = {}, all = new Int32Array(STEPS), top = {}, add = (r, k, a, b) => { const d = r[k] ||= new Int32Array(STEPS + 1), i = slot(a), j = slot(b); if (j > i) { d[i] += D.K; d[j] -= D.K; } };
    for (const g of D.agents) if (!keep || keep(g)) for (const s of g.stays) add(at, s.p, s.in, s.out);
    for (const l of D.legs) if (!keep || keep(l.g)) add(W, l.why, l.t0, l.t1);
    for (const r of [at, W]) for (const k in r) for (let i = 1; i < STEPS; i++) r[k][i] += r[k][i - 1];
    for (const k in W) for (let i = 0; i < STEPS; i++) all[i] += W[k][i]; for (const p in at) if (p !== TOWN) top[p] = Math.max(...at[p].subarray(0, STEPS));
    return { at, W, all, top };
  };

  // The hours worth watching: rush hours, the way to the event, the way into town. yer = the busiest spot
  const moments = D => {
    const { W, all } = view(D), out = [], node = new Float64Array(E.N);
    const place = l => { node.fill(0); const m = new Map(); for (const q of l) m.set(q.w, (m.get(q.w) || 0) + 1); for (const [w, n] of m) for (const v of new Set(w.nodes)) node[v] += n; let b = 0; for (let i = 1; i < E.N; i++) if (node[i] > node[b]) b = i; return b; };
    const top = Math.max(...all), wide = 5, peaks = [...all.keys()].filter(i => all[i] >= Math.max(150, .3 * top) && all[i] === Math.max(...all.slice(Math.max(0, i - wide), i + wide + 1))).sort((a, b) => all[b] - all[a]);
    for (const i of peaks) { const t = T0 + i * STEP; if (out.length < 5 && out.every(o => Math.abs(o.t - t) > .5)) { const n = k => W[k]?.[i] || 0, tur = ['ders', 'ara', 'ev', 'etkinlik'].sort((a, b) => n(b) - n(a))[0], l = D.active(t), by = {}; for (const q of l) if (q.why === 'ev') by[q.was] = (by[q.was] || 0) + 1;
      out.push({ t, tur, n: all[i], yer: place(l), was: Object.keys(by).sort((a, b) => by[b] - by[a])[0] }); } }      // was = where most of those on their way home come from: ders, etkinlik, ara (library, dining hall, café), sehir, or yurt = they are on their way to town
    for (const ev of D.evs) { const g = D.agents.filter(a => a.ev === ev).length * D.K; if (g) out.push({ t: Math.max(T0, ev.r.h - .4), tur: 'basla', n: g, ev }); }
    for (const e of D.c.ext) if (M.yolda[e.tur]) { const n = D.agents.filter(a => a.town && a.items.some(x => x.e === e)).length * D.K; if (n) out.push({ t: e.at - M.yolda[e.tur], tur: 'sehir', n, e }); }
    for (const e of E.fest(D.c)) { const n = D.agents.filter(a => a.items.some(x => x.e === e)).length * D.K; if (n) out.push({ t: e.at + 1, tur: 'senlik', n, e }); }
    return out.sort((a, b) => a.t - b.t);
  };
  return { crowd, view, moments, spot, way, T0, T1, STEP, STEPS, slot, shown };
};
