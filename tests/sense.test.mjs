// Does every number make sense? Every kind of event is tried with every audience, so that nobody meets a silly one on the page first.
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../campus-map.js'); await import('../model.js'); await import('../timetable.js'); await import('../engine.js'); await import('../crowd.js');
const M = globalThis.MODEL, E = createEngine(M, CAMPUS_MAP), Q = createCrowd(M, E), last = steps => { let x; for (const v of steps) x = v; return x; };
const DEPTS = M.faculties[0].depts.map(d => 'muh:' + d), AUDIENCES = ['all', ...M.faculties.map(f => f.id), ...DEPTS], PROMO = Object.keys(M.promo);
const size = t => E.segs.filter(s => E.inTarget(s, t)).reduce((a, s) => a + s.n, 0), n = Math.round, event = (cat, target, promo = 'normal') => ({ cat, target, promo, dur: 2, env: 'any' });
const none = (bad, what) => assert.equal(bad.length, 0, `${bad.length} ${what}: ${bad.slice(0, 8).join(' | ')}`);
// How far an hour is from the usual ones of that kind of event
const away = (cat, date, h) => { const [a, b] = M.saat.olagan[cat], c = E.day(date), from = c.weekend || c.hol ? Math.min(a, M.saat.tatil) : a; return Math.max(0, from - h, h - b); };

test('sizes: no event draws a silly share of its audience, and more promotion always brings more people', () => {
  const bad = [], c = E.day('2027-03-24');
  for (const cat of E.CATS) for (const target of AUDIENCES) {
    const N = size(target), h = M.saat.olagan[cat].reduce((a, b) => a + b) / 2, got = PROMO.map(p => Math.max(...M.venues.map(v => E.attend(event(cat, target, p), c, h, v)?.demand || 0)));
    const name = `${cat}/${target} ${got.map(n)} of ${N}`; if (got.some(x => x > .35 * N)) bad.push(name + ' too many'); if (got.some((x, i) => i && x <= got[i - 1])) bad.push(name + ' promotion');
    if (target === 'all' && (got[0] < 50 || got.at(-1) > 1500)) bad.push(name + ' whole campus');
  }
  none(bad, 'odd sizes');
});
test('sizes: the smaller the group, the larger the share that comes', () => {
  const share = target => E.drawOf({ target, promo: 'normal' }), l = [...AUDIENCES].sort((a, b) => size(a) - size(b)).map(t => [t, share(t)]);
  none(l.filter(([, s], i) => i && s > l[i - 1][1] + 1e-9).map(q => q[0]), 'groups out of order'); assert.ok(l[0][1] > 2 * share('all'));
});
test('plans: every audience gets a hall that suits the crowd, at a usual hour, or is told that too few people would come', () => {
  const bad = []; let half = 0, all = 0;
  for (const cat of E.CATS) for (const target of AUDIENCES) {
    const o = { ...event(cat, target), from: '2027-04-05', days: 14 }, r = E.planEvent(o).top[0], name = `${cat}/${target} ${n(r.demand)}/${r.cap} ${r.v.id} ${r.date} ${r.h}`; all++; if (r.fill >= .5) half++;
    if (r.demand < M.kitle.az ? !E.widen(o, r) : r.fill < .1 && !r.v.meydan) bad.push(name + ' nearly empty'); if (away(cat, r.date, r.h) > 1.5) bad.push(name + ' odd hour'); if (r.people > r.cap || r.people < 1) bad.push(name + ' people');
  }
  none(bad, 'odd plans'); assert.ok(half >= .4 * all, `only ${half} of ${all} halls are at least half full`);
});
test('own date: whoever picks a hall that stays nearly empty is told so, and gets a better one', () => {
  const bad = [], c = E.day('2027-04-21'); let seen = 0;
  for (const cat of E.CATS) for (const target of AUDIENCES) for (const v of M.venues) {
    const o = event(cat, target), r = E.attend(o, c, n(M.saat.olagan[cat].reduce((a, b) => a + b) / 2), v); if (!r || r.demand < M.kitle.az || r.fill >= .15 || v.meydan || v.cap <= 150) continue;          // nothing smaller than the small rooms
    seen++; const x = E.snug(o, r); if (!x || x.fill < 2 * r.fill) bad.push(`${cat}/${target} ${v.id} ${n(r.people)}/${r.cap}`);
  }
  assert.ok(seen > 300); none(bad, 'empty halls without advice');
});
test('plans: the shared week keeps to the usual hours and to halls that suit the crowd', () => {
  for (const from of ['2027-04-05', '2027-05-03']) none(E.planWeek(M.clubs, from).rows.filter(({ o, joint: r }) => r.fill < .2 && !r.v.meydan || away(o.cat, r.date, r.h) > 1.5).map(({ o, joint: r }) => `${o.ad} ${n(r.people)}/${r.cap} ${r.h}`), 'odd rows');
});

test('shared week: the gain is the difference between the two totals, and lies inside its range', () => {
  for (const from of ['2027-04-05', '2027-05-03']) { const t = last(E.trustWeek(E.planWeek(M.clubs, from))), sum = q => t[q].rows.reduce((a, r) => a + r.n, 0), gain = sum('joint') - sum('solo'); assert.ok(Math.abs(gain - t.half) < .1 * t.half, `${n(gain)} and ${n(t.half)}`); assert.ok(gain > t.low && gain < t.high); }
});

const DAYS = { school: '2027-03-24', saturday: '2027-04-10', sunday: '2027-04-11', exams: '2027-04-07', break: '2027-02-03' }, living = date => { const D = Q.crowd(E.day(date)), W = Q.view(D); return { D, at: (p, h) => W.at[p]?.[Q.shown(h)] || 0, max: p => Math.max(...(W.at[p] || [0])) }; };
test('campus life: the library, the dining halls and the cafés are never empty in term time and never hold more than they can', () => {
  for (const k of ['school', 'saturday', 'sunday', 'exams']) {
    const L = living(DAYS[k]), lib = L.max('kutup'); assert.ok(lib > 300 && lib <= 2600, `library, ${k}: ${lib} of 2600 seats`); assert.ok(L.at('kutup', 20) > 100, `library in the evening, ${k}: ${L.at('kutup', 20)}`);
    assert.ok(L.max('yemek') > 200 && L.max('yemek') < 3500, `main dining hall, ${k}: ${L.max('yemek')}`); assert.ok(L.max('kafe') > 50, `cafés, ${k}: ${L.max('kafe')}`);
  }
  const meals = living(DAYS.school).D.agents.reduce((a, g) => a + g.stays.filter(s => E.HALLS.includes(s.p)).length, 0) * M.canli.nokta; assert.ok(meals > 7000 && meals < 14000, `${meals} meals`);
  const still = living(DAYS.break); assert.ok(still.max('kutup') < 300 && still.max('yemek') < 300);
});
test('campus life: on a weekend evening people come out of the event, not out of class', () => {
  const o = event('muzik', 'all'), c = E.day(DAYS.saturday), r = E.attend(o, c, 19, M.venues.find(v => v.id === 'nene'), true), D = Q.crowd(c, { o, r, n: r.people }), l = Q.moments(D); assert.ok(l.length); assert.ok(!l.some(m => m.was === 'ders'), JSON.stringify(l.map(m => [m.t, m.tur, m.was])));
  assert.ok(D.legs.some(q => q.was === 'etkinlik')); assert.ok(!D.agents.some(g => g.items.some(x => x.why === 'ders')));
});
test('stands: a spot is never passed by more students than there are on campus, and each of them counts once', () => {
  for (const [date, cat] of [['2027-03-17', 'sosyal'], ['2027-04-14', 'tekno'], ['2027-05-05', 'yemek'], [DAYS.saturday, 'sosyal']]) {
    const c = E.day(date), here = E.campusCount(date), R = last(E.safeStand({ date, cat, target: 'all', staff: 3 })), F = E.flow(c, cat), open = R.shifts.filter(b => b.i != null); assert.ok(open.length, date);
    for (const b of open) { let walks = 0; for (let s = E.slotOf(b.from); s < E.slotOf(b.to); s++) walks += F.total[s * E.N + b.i]; assert.ok(b.pass > 0 && b.pass <= .35 * here && b.pass <= walks + 1, `${date} ${b.from}-${b.to}: ${n(b.pass)} students, ${n(walks)} walks, ${n(here)} on campus`); assert.ok(b.got < .2 * b.pass, `${n(b.got)} contacts of ${n(b.pass)}`); }
  }
});
