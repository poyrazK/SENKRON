import test from 'node:test';
import assert from 'node:assert/strict';
await import('../campus-map.js'); await import('../model.js'); await import('../timetable.js'); await import('../engine.js'); await import('../pdf.js'); await import('../crowd.js');
const M = globalThis.MODEL, E = createEngine(M, CAMPUS_MAP);
const V = id => M.venues.find(v => v.id === id);
const ev = (o = {}) => ({ cat: 'tiyatro', target: 'all', dur: 2, from: '2027-03-15', days: 14, promo: 'normal', env: 'any', ...o });
const at = (date, h, v, o, sc) => E.attend(ev(o), E.day(date, sc), h, V(v), true);

test('every faculty, home, stop and venue is reachable on foot', () => {
  for (const id in E.place) assert.ok(E.dist('muh', id) < 6000, `${id}: ${E.dist('muh', id)}`);
});
test('student types of each faculty add up to 100 percent', () => {
  for (const f of M.faculties) assert.equal(Object.values(f.mix).reduce((a, b) => a + b), 100, f.ad);
});
test('engineering students come to art far less than fine arts students, and more to technology', () => {
  const f = id => M.faculties.find(x => x.id === id);
  assert.ok(E.interest(f('muh'), 'tiyatro') < .5 * E.interest(f('gsf'), 'tiyatro'));
  assert.ok(E.interest(f('muh'), 'tekno') > 1.5 * E.interest(f('gsf'), 'tekno'));
});
test('a technology theme raises engineering turnout for a play', () => {
  const a = at('2027-03-24', 19, 'nene', { target: 'muh' }), b = at('2027-03-24', 19, 'nene', { target: 'muh', cat2: 'tekno' });
  assert.ok(b.demand > 1.5 * a.demand);
});
test('semester break empties the campus because most students go home', () => {
  assert.ok(at('2027-02-02', 19, 'nene').people < .5 * at('2027-03-24', 19, 'nene').people);
  assert.ok(E.campusCount('2027-02-02') < .4 * E.campusCount('2027-03-24'));
});
test('religious holidays and exam weeks reduce turnout', () => {
  const n = at('2027-03-24', 19, 'nene').people;
  assert.ok(at('2027-03-10', 19, 'nene').people < .5 * n);
  assert.ok(at('2027-01-06', 19, 'nene').people < .5 * n);
});
test('a national match hurts a play and hurts fans most', () => {
  const m = M.external.find(e => e.id === 'm1'), g = () => at('2027-03-26', 19.5, 'nene');
  const withMatch = g(); m.on = 0; const without = g(); m.on = 1;
  assert.ok(withMatch.demand < .95 * without.demand);
  assert.ok(withMatch.byFac.spr / without.byFac.spr < withMatch.byFac.gsf / without.byFac.gsf);
});
test('the best plan never puts a play on top of the national match', () => {
  for (const r of E.planEvent(ev()).top) assert.ok(!r.ext.some(e => e.tur === 'mac'));
});
test('a project deadline keeps that class away until it is handed in', () => {
  const n = d => at(d, 19, 'nene', { cat: 'tekno', target: 'muh:Bilgisayar' }).demand / 1;
  const p = M.projects[0]; const before = n('2027-03-18'); p.on = 0; const none = n('2027-03-18'); p.on = 1;
  assert.ok(before < none); assert.equal(n('2027-03-20'), (() => { p.on = 0; const x = n('2027-03-20'); p.on = 1; return x; })());
});
test('snow moves events indoors', () => {
  for (const r of E.planEvent(ev({ cat: 'muzik' }), { kar: 1 }).top) assert.ok(!r.v.open, r.v.ad);
});
test('iftar time is avoided in Ramadan', () => {
  assert.ok(at('2027-03-02', 17.5, 'nene').people < .5 * at('2027-03-02', 19.5, 'nene').people);
});
test('open-education exams block faculty halls', () => assert.equal(at('2027-01-09', 14, 'muhk', { cat: 'seminer' }), null));
test('nobody is counted above the capacity', () => {
  for (const r of E.planEvent(ev({ cat: 'muzik', promo: 'guclu' })).top) assert.ok(r.people <= r.v.cap);
});
test('sunset in Erzurum on 20 March is about 18:27', () => assert.ok(Math.abs(E.sunset('2027-03-20') - 18.45) < .15));

test('no one stands at the stand at 7 in the morning', () => {
  for (let d = 0; d < 14; d++) assert.equal(E.planStand({ date: E.addDays('2027-03-15', d), cat: 'sosyal', staff: 3 }).seq[0].m, 'kapali');
});
test('the stand plan gets more contacts per helper hour than a fixed stand', () => {
  for (const cat of ['sosyal', 'tekno', 'yemek']) for (const date of ['2027-03-16', '2027-03-17', '2027-03-18', '2027-05-05']) {
    const s = E.planStand({ date, cat, staff: 3 });
    assert.ok(s.total / s.hours > 1.2 * s.naive.total / s.naive.hours, `${cat} ${date}`);
  }
});
test('stands meet far fewer people at a weekend, and stay closed in the semester break', () => {
  const n = d => E.planStand({ date: d, cat: 'sosyal', staff: 3 }).total; assert.ok(n('2027-03-20') < .5 * n('2027-03-17'), `${n('2027-03-20')} and ${n('2027-03-17')}`);
  assert.equal(E.planStand({ date: '2027-02-03', cat: 'sosyal', staff: 3 }).hours, 0);
});
test('everybody who enters a faculty also leaves it', () => {
  const c = E.day('2027-03-17'); let into = 0, out = 0;
  const fac = new Set(M.faculties.map(f => f.id));
  for (const [, a, , n, dir] of E.trips(c)) if (fac.has(a) || dir === 'gel') { if (dir === 'gel') into += n; else if (fac.has(a)) out += n; } 
  const cami = E.trips(c).filter(t => t[1] === 'cami').length; assert.equal(cami, 0);
  assert.ok(Math.abs(into / out - 1) < .02, `${into} in, ${out} out`);
});
test('moving a stop changes the routes', () => {
  const s = M.stops[1], a = E.dist('muh', s.id); E.setPlace(s.id, { lat: 39.9052, lon: 41.2539 }); assert.ok(E.dist('muh', s.id) > a); E.setPlace(s.id, s);
});
test('real timetables replace the generated ones', () => {
  M.timetable = { 'muh/Makine/2': { 3: [[8, 10]] } };
  const e2 = createEngine(M, CAMPUS_MAP); delete M.timetable;
  const s = e2.segs.find(x => x.key === 'muh/Makine/2');
  assert.deepEqual(s.plan.bahar.week, [[], [], [[8, 10]], [], []]);
});
const muh = E.segs.filter(s => s.fac.id === 'muh');
test('engineering has 3,402 students, 564 of them in evening education', () => {
  const n = l => Math.round(l.reduce((a, s) => a + s.n, 0));
  assert.equal(n(muh), 3402); assert.equal(n(muh.filter(s => s.prog === 'evening')), 564);
});
test('every timetable is well formed and evening classes start at 17:00 or later', () => {
  for (const r of TIMETABLE) for (const k of ['week', 'online']) { assert.equal(r[k].length, 5); for (const [a, e] of r[k].flat()) { assert.ok(a >= 8 && e <= 22 && a < e, JSON.stringify(r)); assert.equal(a >= 17, r.prog === 'evening', JSON.stringify(r)); } }
});
test('every department has an official timetable for both terms', () => {
  for (const d of M.faculties[0].depts) for (const t of ['guz', 'bahar']) assert.ok(TIMETABLE.some(r => r.dept === d && r.term === t), `${d} ${t}`);
});
test('autumn and spring dates use their own timetable', () => {
  const s = muh.find(x => x.key === 'muh/Makine/2');
  assert.deepEqual(E.blocks(s, E.day('2026-12-29')), s.plan.guz.week[1]); assert.deepEqual(E.blocks(s, E.day('2027-03-16')), s.plan.bahar.week[1]);
});
test('evening students are free in the afternoon and in class at night', () => {
  const s = muh.find(x => x.prog === 'evening'), c = E.day('2027-03-16'), h = E.blocks(s, c);
  assert.ok(h.length && h.every(([a]) => a >= 17));
});
// midterm weeks per faculty
test('midterms: a faculty has no classes and little time in its own week, and nothing changes for the others', () => {
  const s = f => E.segs.find(x => x.fac.id === f), a = E.day('2027-03-30'), b = E.day('2027-04-20'), c = { ...a, vize: null }; assert.ok(a.vize.muh && !a.vize.iib && !b.vize);
  assert.deepEqual(E.blocks(s('iib'), a), s('iib').plan.bahar.week[1]); assert.equal(E.examOf(s('muh'), a), M.vize.sinav); assert.equal(E.examOf(s('iib'), a), 0); assert.ok(E.segs.filter(x => x.fac.id === 'muh').every(x => E.blocks(x, a).length <= 1));
  const n = (d, target) => E.attend(ev({ cat: 'kariyer', target }), d, 18, V('muhk'), true).demand; assert.ok(n(a, 'muh') < .6 * n(c, 'muh')); assert.equal(n(a, 'iib'), n(c, 'iib')); assert.ok(n(a, 'all') < n(c, 'all'));
  assert.deepEqual(E.sitting(a, 'iib'), { share: 0, facs: [] }); assert.equal(E.sitting(a, 'muh').share, 1); const all = E.sitting(a, 'all'); assert.deepEqual(new Set(all.facs.map(f => f.id)), new Set(['muh', 'egt', 'fen', 'spr', 'shm', 'tbm', 'sbm'])); assert.ok(all.share > .3 && all.share < .5);
});
test('midterms: the planner keeps an event for one faculty out of its week, and moves when the week does', () => {
  const o = ev({ cat: 'tekno', target: 'muh', from: '2027-03-22', days: 14 }), pick = () => { E.resetFlow(); return E.planEvent(o).top[0].date; }, keep = M.vize.hafta.muh, d = pick(); assert.ok(d < '2027-03-29' || d > '2027-04-04', d);
  M.vize.hafta.muh = ['2027-03-22']; const e = pick(); M.vize.hafta.muh = keep; E.resetFlow(); assert.ok(e > '2027-03-28', e);
});
test('midterms: a guessed week moves in some trials, a confirmed one never, and all is put back', () => {
  const before = JSON.stringify(M.vize), seen = k => { const r = []; for (let i = 1; i <= M.sapma.kez; i++) E.world(i, () => r.push(M.vize.hafta[k][0])); return r.filter(d => d !== M.vize.hafta[k][0]).length; }; const n = seen('muh'); assert.ok(n > 15 && n < 45, String(n));
  M.vize.kesin.muh = 1; assert.equal(seen('muh'), 0); assert.ok(seen('egt') > 15); delete M.vize.kesin.muh; assert.equal(JSON.stringify(M.vize), before);
});
// project deadlines per faculty
test('deadlines: free time falls in the days up to the deadlines, only for that faculty, and only in class weeks', () => {
  const left = (d, f = 'muh') => E.day(d).odev?.[f] ?? 1, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} against ${b}`), full = 1 - M.odev.yuk.muh;
  assert.equal(left('2027-04-13'), 1); assert.ok(left('2027-04-14') < 1 && left('2027-04-14') > left('2027-04-16')); near(left('2027-04-19'), full); assert.ok(left('2027-04-22') > full); assert.equal(left('2027-04-24'), 1); assert.equal(left('2027-04-19', 'iib'), 1); assert.equal(E.day('2027-05-31').odev, null);
  const n = (d, target) => E.attend(ev({ cat: 'tekno', target }), d, 18, V('muhk'), true).demand, c = E.day('2027-04-20'), none = { ...c, odev: null }; assert.ok(n(c, 'muh') < .8 * n(none, 'muh')); assert.equal(n(c, 'iib'), n(none, 'iib')); assert.ok(n(c, 'all') < n(none, 'all'));
  const q = E.dues(c, 'muh'); near(q.share, 1 - left('2027-04-20')); assert.deepEqual(q.facs.map(f => f.id), ['muh']); assert.deepEqual(E.dues(c, 'iib'), { share: 0, facs: [] }); assert.deepEqual(E.dues(none, 'all'), { share: 0, facs: [] });
});
test('deadlines: a week with midterms is not counted twice, and "none" means no deadline', () => {
  const keep = M.odev.hafta.muh, n = c => E.attend(ev({ cat: 'tekno', target: 'muh' }), c, 18, V('muhk'), true).demand;
  try {
    M.odev.hafta.muh = ['2027-03-29', '']; E.resetFlow(); const c = E.day('2027-03-30'); assert.ok(c.odev.muh < 1 && c.vize.muh); assert.equal(n(c), n({ ...c, odev: null })); assert.deepEqual(E.dues(c, 'muh'), { share: 0, facs: [] });
    M.odev.hafta.muh = ['', '']; E.resetFlow(); for (const d of ['2027-04-19', '2027-05-24']) assert.equal(E.day(d).odev.muh ?? 1, 1);
  } finally { M.odev.hafta.muh = keep; E.resetFlow(); }
});
test('deadlines: a guessed week moves in about half of the trials, a confirmed one never, and all is put back', () => {
  const before = JSON.stringify(M.odev), seen = (f, i) => { let r = 0; for (let k = 1; k <= M.sapma.kez; k++) E.world(k, () => { r += M.odev.hafta[f][i] !== JSON.parse(before).hafta[f][i]; }); return r; }, n = seen('muh', 0); assert.ok(n > 35 && n < 65, String(n)); assert.equal(seen('huk', 1), 0);
  M.odev.kesin.muh = 1; assert.equal(seen('muh', 0), 0); assert.ok(seen('mim', 0) > 35); delete M.odev.kesin.muh; assert.equal(JSON.stringify(M.odev), before);
});
test('deadlines: the planner moves an event for one faculty away from its deadlines, and the own date names them', () => {
  const o = ev({ cat: 'tekno', target: 'muh', from: '2027-04-05', days: 14 }), left = r => E.day(r.date).odev?.muh ?? 1, pick = w => { M.odev.hafta.muh = w; E.resetFlow(); const r = E.planEvent(o).top[0]; return [r.date, left(r)]; }, keep = M.odev.hafta.muh;
  try { const [d] = pick(['', '']), monday = E.addDays(d, -((new Date(d + 'T12:00').getDay() + 6) % 7)), [e, x] = pick([monday, '']); assert.notEqual(e, d); assert.ok(x > 1 - M.odev.yuk.muh, `${e} has ${x}`); } finally { M.odev.hafta.muh = keep; E.resetFlow(); }
  const w = E.ownDate({ ...o, promo: 'normal' }, { date: '2027-04-20', h: 18, v: V('muhk') }).why.find(x => x.tur === 'odev'); assert.ok(w); assert.deepEqual(w.facs.map(f => f.id), ['muh']);
});
test('trials: a calendar entry that has nothing to do with the event never changes the advice', () => {
  const at = () => { E.resetFlow(); const p = E.planEvent(ev({ cat: 'sinema', from: '2027-04-12' })).top.map(r => [r.date, r.h, r.v.id]); let w; E.world(7, () => { w = [M.conv, M.local, M.stant.davet, M.yagis.isabet]; }); return JSON.stringify([p, w]); }, a = at(), { external, projects } = M;
  M.external = [{ id: 'x1', on: 1, tur: 'mac', date: '2027-02-20', at: 20, len: 2, cat: 'spor', pull: .8, ad: 'x' }, ...external]; M.projects = [...projects, { id: 'x2', on: 1, fac: 'muh', dept: 'Makine', year: 1, due: '2027-02-20', days: 3, load: .5, ad: 'x' }]; const b = at(); Object.assign(M, { external, projects }); E.resetFlow(); assert.equal(b, a);
});
// days that help
const came2 = (cat, date, h, v, target = 'all', c = E.day(date)) => E.attend(ev({ cat, target }), c, h, V(v), true), gone = (date, q) => ({ ...E.day(date), ...q });
test('good days: a theme day helps its own kind of event, less with every day, and only its faculties', () => {
  const lift = (cat, date, target) => came2(cat, date, 18.5, 'nene', target).planned / came2(cat, date, 18.5, 'nene', target, gone(date, { iyi: [] })).planned;
  const [far, near, day] = ['2027-03-24', '2027-03-26', '2027-03-27'].map(d => lift('tiyatro', d)); assert.ok(1 < far && far < near && near < day && Math.abs(day - 1.25) < 1e-9); assert.equal(lift('tiyatro', '2027-03-23'), 1); assert.equal(lift('sinema', '2027-03-26'), 1);
  assert.ok(lift('tekno', '2027-03-04', 'muh') > 1.19); assert.equal(lift('tekno', '2027-03-04', 'iib'), 1); assert.equal(E.helps(ev(), came2('tiyatro', '2027-03-26', 18.5, 'nene'))[0].e.id, 'i3');
});
test('good days: a festival takes its place, helps what fits it, and hurts what is on at the same hour', () => {
  const d = '2027-05-26', none = gone(d, { iyi: [], key: d + 'x' }), f = M.iyi.find(e => e.id === 's2'); assert.equal(came2('muzik', d, 18.5, 'stad'), null); assert.ok(came2('muzik', d, 9, 'stad')); assert.ok(came2('muzik', '2027-05-28', 18.5, 'stad'));
  assert.ok(came2('espor', d, 17.5, 'bess').demand > 1.2 * came2('espor', d, 17.5, 'bess', 'all', none).demand); assert.ok(came2('tiyatro', d, 18.5, 'nene').demand < .9 * came2('tiyatro', d, 18.5, 'nene', 'all', none).demand);
  const go = E.trips(E.day(d)).filter(x => x[2] === 'v:stad' && x[4] !== 'cik' || x[2] === 'v:stad' && M.faculties.some(q => q.id === x[1])).length, off = E.trips(none).filter(x => x[1] === 'v:stad' || x[2] === 'v:stad').length; assert.ok(go > 100); assert.equal(off, 0);
  M.iyi = M.iyi.map(e => e === f ? { ...e, on: 0 } : e); E.resetFlow(); const without = came2('tiyatro', d, 18.5, 'nene').demand; M.iyi = M.iyi.map(e => e.id === 's2' ? f : e); E.resetFlow(); assert.ok(Math.abs(without - came2('tiyatro', d, 18.5, 'nene', 'all', none).demand) < 1e-6);
});
test('good days: after its midterms a faculty goes out more, but not to a seminar', () => {
  const part = (cat, target, date) => came2(cat, date, 18.5, 'nene', target).planned / came2(cat, date, 18.5, 'nene', target, gone(date, { rahat: null })).planned;
  assert.ok(Math.abs(part('sinema', 'muh', '2027-04-07') - 1 - M.iyilik.rahat) < 1e-9); assert.equal(part('sinema', 'iib', '2027-04-07'), 1); assert.equal(part('seminer', 'muh', '2027-04-07'), 1); assert.equal(part('sinema', 'muh', '2027-04-14'), 1);
});
test('good days: the first warm days help open-air places in daylight and take a few people from halls', () => {
  const part = (v, h) => came2('sosyal', '2027-05-03', h, v).demand / came2('sosyal', '2027-05-03', h, v, 'all', gone('2027-05-03', { bahar: 0 })).demand; assert.ok(part('medi', 14) > 1.15); assert.ok(part('nene', 14) < 1 && part('nene', 14) > .9); assert.equal(part('nene', 19.5), 1);
});
test('good days: the trials move them and put them back, and the live map shows as many visitors as the traffic', () => {
  const before = JSON.stringify([M.iyi, M.iyilik]), seen = new Set(), late = new Set(); for (let k = 1; k <= 40; k++) E.world(k, () => { seen.add(M.iyi[2].artis); late.add(M.iyilik.bahar.from); }); assert.ok(seen.size === 40 && late.size === 3); assert.equal(JSON.stringify([M.iyi, M.iyilik]), before);
  const c = E.day('2027-05-26'), D = createCrowd(M, E).crowd(c), here = D.agents.filter(g => g.stays.some(s => s.p === 'v:stad')).length * D.K, want = E.trips(c).filter(x => x[2] === 'v:stad' && M.faculties.some(f => f.id === x[1]) || x[1] === 'v:stad' && x[4] === 'ara').reduce((a, x) => a + x[3], 0); assert.ok(Math.abs(here / want - 1) < .1, `${here} against ${want}`);
});
test('an online class keeps students busy but brings nobody to campus', () => {
  const row = { dept: 'Makine', prog: 'day', year: 2, term: 'bahar', donem: 'x', week: [[], [], [], [], []], online: [[], [], [[13, 15]], [], []] };
  const e2 = createEngine(M, CAMPUS_MAP, [row]), c = e2.day('2027-03-17'), s = e2.segs.find(x => x.key === 'muh/Makine/2');
  assert.equal(e2.trips(c).filter(t => t[5] === s && (t[1] === 'muh' || t[2] === 'muh')).length, 0);
  const o = h => e2.attend(ev({ cat: 'tekno', target: 'muh:Makine' }), c, h, V('muhk'), true).segOut.find(x => x[0] === s)[1];
  assert.ok(o(13) < .4 * o(15));
});

const club = (id, o = {}) => ({ id, ad: id, cat: 'tiyatro', target: 'all', dur: 2, promo: 'normal', ...o }), WEEK = '2027-04-12';
const shared = E.planWeek(M.clubs, WEEK), W0 = d => E.addDays(WEEK, d);
const clash = l => l.some((a, i) => l.some((b, j) => j > i && a.v === b.v && a.date === b.date && a.h < b.h + b.dur && b.h < a.h + a.dur));
test('the shared week brings more people and no club loses more than the limit', () => {
  assert.ok(shared.joint > 1.03 * shared.solo, `${shared.solo} -> ${shared.joint}`);
  for (const r of shared.rows) assert.ok(r.joint.people >= r.solo.people * (1 - M.fair) - 1e-3, r.o.ad);
});
test('no hall is booked twice at the same time, in either plan', () => { for (const k of ['solo', 'joint']) assert.ok(!clash(shared.rows.map(r => r[k])), k); });
test('one event alone gets the same result as the single event planner', () => {
  const o = club('a', { cat: 'tekno', target: 'muh' }), w = E.planWeek([o], WEEK).rows[0], p = E.planEvent({ ...o, from: WEEK, days: 7, env: 'any' }).top[0];
  const alone = E.attend({ ...o, env: 'any' }, E.day(w.joint.date), w.joint.h, w.joint.v, true); assert.ok(Math.abs(w.joint.people - alone.people) < .01); assert.ok(p.people > .9 * w.joint.people && w.joint.score >= p.score - 1e-6, 'the best by the estimates, or a safer one close to it'); assert.equal(w.joint.rival, null);
});
test('two events in the same hour share students, but still bring more than one of them', () => {
  const at = v => ({ date: '2027-04-14', h: 18, v }), two = E.planWeek([club('a', { fixed: at('nene') }), club('b', { fixed: at('edbk') })], WEEK).rows, one = E.planWeek([club('a', { fixed: at('nene') })], WEEK).rows[0];
  assert.ok(two[0].joint.people < .75 * one.joint.people); assert.ok(two[0].joint.people + two[1].joint.people > .9 * one.joint.people); assert.equal(two[0].joint.how, M.rival.saat);
});
test('events for different faculties do not compete', () => {
  const at = v => ({ date: '2027-04-14', h: 18, v }), r = E.planWeek([club('a', { target: 'gsf', fixed: at('nene') }), club('b', { target: 'muh', fixed: at('edbk') })], WEEK).rows;
  assert.equal(r[0].joint.rival, null);
});
test('a fixed event stays where it is, even when it is last in the list', () => {
  const s = shared.rows[1].solo, fixed = { date: s.date, h: s.h, v: s.v.id }, r = E.planWeek([...M.clubs.slice(0, 5), club('z', { cat: 'muzik', fixed })], WEEK).rows.at(-1);
  for (const k of ['solo', 'joint']) assert.deepEqual([r[k].date, r[k].h, r[k].v.id], [fixed.date, fixed.h, fixed.v]);
});
test('an empty week and an event nobody can host do not break the plan', () => {
  assert.equal(E.planWeek([], WEEK).joint, 0); assert.equal(E.planWeek([club('a', { dur: 15 })], WEEK).rows[0].joint, null);
});
test('a stand without a helper is only for quiet hours, never busier than the staffed hours of that day', () => {
  let seen = 0;
  for (const cat of ['sosyal', 'tekno', 'yemek']) for (const staff of [1, 3]) for (let d = 0; d < 14; d++) {
    const p = E.planStand({ date: E.addDays('2027-04-05', d), cat, staff }), k = m => p.seq.flatMap((s, i) => s.m === m ? [p.cont(s.i, i)] : []), empty = k('bos'), busy = k('acik'); seen += empty.length;
    if (empty.length && busy.length) assert.ok(Math.max(...empty) < Math.max(...busy), `${cat} ${staff} ${d}`); for (const x of empty) assert.ok(x < 12, `${cat} ${staff} ${d}: ${x}`);
  }
  assert.ok(seen > 0, 'no unattended half hour in any plan');
});

const last = steps => { let x; for (const v of steps) x = v; return x; };
// stands when nothing is in doubt: today's estimates are the only world
const certain = f => { const old = { ...M.sapma }; for (const k in M.sapma) M.sapma[k] = 0; M.sapma.kez = M.sapma.sec = 1; try { return f(); } finally { Object.assign(M.sapma, old); } };
const plain = (list, opts, sc) => certain(() => last(E.safeStands(list, opts, sc)));
const play = { cat: 'spor', target: 'all', dur: 2, env: 'any', promo: 'normal', from: WEEK, days: 7 }, best = E.planEvent(play).top[0];
test('stands for an event open before it starts, on class days, and bring people', () => {
  const p = plain([{ o: play, r: best }], { max: 3 });
  assert.ok(p.stands.length >= 1 && p.stands.length <= 3 && p.total >= M.stant.enAz);
  for (const s of p.stands) { assert.ok(E.day(s.date).ders > 0); assert.ok(s.date < best.date || s.date === best.date && s.to <= best.h); assert.ok(s.from >= 8 && s.to <= 20); }
});
test('stands never bring more people than there are empty seats, and a full hall gets none', () => {
  const v = best.v, cap = v.cap, sized = n => { v.cap = n; try { return plain([{ o: play, r: E.attend(play, E.day(best.date), best.h, v) }]); } finally { v.cap = cap; } };
  const tight = sized(Math.ceil(best.demand) + 6); assert.ok(tight.stands.length && tight.total <= 7); const f = sized(Math.floor(best.demand) - 50); assert.equal(f.stands.length, 0); assert.equal(f.full[0], true); assert.equal(f.often[0], 1);
});
test('more helpers never bring fewer people', () => {
  const list = shared.rows.map(r => ({ o: r.o, r: r.joint })); let last = 0; for (const staff of [1, 2, 3, 4]) { const t = plain(list, { staff }).total; assert.ok(t >= last - 1e-6, `${staff}: ${t} < ${last}`); last = t; }
});
test('the one stand of the week is never in two places, and keeps to its hours', () => {
  const p = plain(shared.rows.map(r => ({ o: r.o, r: r.joint })), { staff: 2, hours: 3 }), day = {};
  for (const s of p.stands) (day[s.date] ||= []).push(s);
  for (const l of Object.values(day)) { assert.ok(l.reduce((a, s) => a + s.to - s.from, 0) <= 3); l.forEach((s, i) => i && assert.ok(s.from >= l[i - 1].to + (s.i === l[i - 1].i ? 0 : 1))); }
});
test('a stand helps less when it is further from the event day', () => {
  const p = plain([{ o: play, r: best }], { staff: 1, max: 1 }), u = M.stant.unutma; M.stant.unutma = .5; const q = plain([{ o: play, r: best }], { staff: 1, max: 1 }); M.stant.unutma = u;
  assert.ok(E.dayDiff(q.stands[0].date, best.date) <= E.dayDiff(p.stands[0].date, best.date)); assert.ok(q.total <= p.total + 1e-6);
});

const tekno = { cat: 'tekno', target: 'muh', dur: 2, env: 'any', promo: 'normal', from: '2027-03-15', days: 7 }, tp = E.planEvent(tekno), sureT = last(E.trustEvent(tekno, tp.top[0], tp));
test('the confidence check leaves the model and the results exactly as they were', () => {
  const m = JSON.stringify(M), s = JSON.stringify(E.segs.map(x => [x.n, x.plan])), a = at('2027-03-24', 19, 'nene').demand;
  E.world(3, () => { assert.notEqual(JSON.stringify(M), m); assert.notEqual(at('2027-03-24', 19, 'nene').demand, a); });
  assert.throws(() => E.world(4, () => { throw new Error('x'); }));
  assert.equal(JSON.stringify(M), m); assert.equal(JSON.stringify(E.segs.map(x => [x.n, x.plan])), s); assert.equal(at('2027-03-24', 19, 'nene').demand, a);
});
test('official numbers never move in the confidence check', () => {
  const real = E.segs.find(s => s.plan.bahar.real), week = JSON.stringify(real.plan), cap = V('muhk').cap, n = real.n;
  for (let k = 1; k <= 5; k++) E.world(k, () => { assert.equal(JSON.stringify(real.plan), week); assert.equal(real.n, n); assert.equal(V('muhk').cap, cap); });
});
test('the same question always gets the same confidence answer', () => assert.deepEqual(last(E.trustEvent(tekno, tp.top[0], tp)), sureT));
test('the best slot is trusted more than a bad one', () => {
  const c = E.day('2027-03-17'), bad = E.attend(tekno, c, 9, V('muhk'), true), t = last(E.trustEvent(tekno, bad, tp));
  assert.ok(sureT.ok > 60, `best: ${sureT.ok}`); assert.ok(t.ok < 10, `bad: ${t.ok}`); assert.ok(t.short > sureT.short);
  assert.ok(sureT.low < tp.top[0].people && tp.top[0].people < sureT.high);
});
test('without any doubt about the estimates the advice wins every time', () => {
  const old = { ...M.sapma }, real = E.segs.filter(s => s.fac.id === 'muh'); assert.ok(real.length);
  for (const k in M.sapma) if (k !== 'kez') M.sapma[k] = 0; M.sapma.kez = 5;
  try { const t = last(E.trustEvent(tekno, tp.top[0], tp)); assert.equal(t.ok, 5); } finally { Object.assign(M.sapma, old); }
});
test('a fixed place is not compared with other places', () => {
  const o = { ...tekno, venue: 'muhk' }, p = E.planEvent(o), t = last(E.trustEvent(o, p.top[0], p)); assert.ok(!t.parts.yer && t.parts.saat && t.parts.gun);
});
test('planning the week together still helps when the estimates are off', () => {
  const t = last(E.trustWeek(shared)); assert.equal(t.kez, M.sapma.kez); assert.ok(t.ok >= 80, `${t.ok}`); assert.ok(t.low <= t.half && t.half <= t.high);
});
test('the stand plan beats a fixed stand at the dining hall when the estimates are off', () => {
  const o = { date: '2027-03-17', cat: 'sosyal', target: 'all', staff: 3 }, t = last(E.safeStand(o)).sure; assert.ok(t.ok >= 85 && t.low > 1 && t.low <= t.half && t.half <= t.high, `${t.ok}`);
});

const drama = { cat: 'tiyatro', target: 'all', dur: 2, env: 'any', promo: 'normal' }, own = (date, h, v, o = drama) => E.ownDate(o, { date, h, v: V(v) });
// the day of the example concert is made up: here somebody has confirmed it
const sureDay = (id, f) => { const e = [...M.external, ...M.iyi].find(q => q.id === id); e.kesin = 1; try { return f(); } finally { delete e.kesin; } };
test('own date: a play on the night of a concert loses people to it, and one day earlier is enough', () => sureDay('k1', () => {
  const r = own('2027-03-19', 19, 'nene'); assert.equal(r.good, false); assert.equal(r.why[0].e?.id, 'k1'); assert.equal(r.fix.date, '2027-03-18'); assert.equal(r.fix.h, 19); assert.equal(r.fix.v.id, 'nene');
  assert.ok(r.fix.people > 1.5 * r.x.people && r.best.score >= r.fix.score);
}));
test('own date: exam week, class hours and a small hall are named as the reason', () => {
  assert.equal(own('2027-06-08', 19, 'nene').why[0].tur, 'donem'); { const w = own('2027-04-01', 19, 'nene', { ...drama, target: 'egt' }).why[0]; assert.equal(w.tur, 'vize'); assert.deepEqual(w.facs.map(f => f.id), ['egt']); } assert.equal(own('2027-03-24', 19, 'edbk', { ...drama, cat: 'muzik' }).why[0].tur, 'salon');
  const s = own('2027-03-24', 19, 'edbk', { ...drama, cat: 'muzik' }); assert.ok(Math.abs(s.why[0].n - (s.one.salon.people - s.x.people)) < 1e-9); assert.ok(!own('2027-03-19', 19, 'nene').why.some(w => w.tur === 'salon'));
  const t = own('2027-03-19', 12, 'muhk', { ...drama, cat: 'tekno', target: 'muh' }); assert.equal(t.why[0].tur, 'ders'); assert.ok(t.why.some(w => w.tur === 'cuma'));
});
test('own date: the best choice of the planner is called good, and an impossible one gives nothing', () => {
  assert.equal(own(tp.top[0].date, tp.top[0].h, tp.top[0].v.id, tekno).good, true); assert.equal(own('2027-02-13', 10, 'muhk', tekno), null); assert.equal(own('2027-03-24', 19, 'bess'), null);
});
test('own date: changing one thing really changes one thing', () => {
  const { x, one } = own('2027-03-19', 19, 'nene');
  assert.ok(one.saat.date === x.date && one.saat.v === x.v && one.saat.h !== x.h); assert.ok(one.gun.date !== x.date && one.gun.v === x.v && one.gun.h === x.h); assert.ok(one.salon.date === x.date && one.salon.v !== x.v && one.salon.h === x.h);
});
test('own date: a place and hour has the same number whichever date is the starting point', () => sureDay('k1', () => {
  const a = own('2027-03-19', 19, 'nene'), b = own(a.fix.date, a.fix.h, a.fix.v.id), n = E.trustOwn(drama, a.x, [a.x, a.fix]), m = E.trustOwn(drama, b.x, [b.x]);
  assert.equal(n[0].ok, 0); assert.ok(n[1].ok >= 95); assert.ok(Math.abs(n[1].n - m[0].n) < 1e-6);
}));
// what to confirm first
const asked = (o, r, rivals) => { let z; for (z of E.askFirst(o, r, { rivals })); return z; }, seg = (f, v) => ({ cat: 'tekno', target: f, dur: 2, promo: 'normal', env: 'any', ...v });
test('confirm: a made-up day moves in about 30 of 100 trials, a confirmed one and a published one never, and all is put back', () => {
  const all = () => JSON.stringify([M.external, M.iyi]), before = all(), at = id => [...M.external, ...M.iyi].find(q => q.id === id), days = id => { const d = at(id).date, r = {}; for (let k = 1; k <= M.sapma.kez; k++) E.world(k, () => { const n = E.dayDiff(d, at(id).date); r[n] = (r[n] || 0) + 1; }); return r; };
  for (const [id, step] of [['k1', 7], ['s1', 7], ['d3', 1]]) { const r = days(id), n = 100 - r[0]; assert.ok(n > 15 && n < 45, `${id}: ${n}`); assert.deepEqual(new Set(Object.keys(r).map(Number)), new Set([0, step, -step])); }
  for (const id of ['m1', 'i6']) assert.deepEqual(days(id), { 0: 100 }); sureDay('k1', () => assert.deepEqual(days('k1'), { 0: 100 })); assert.equal(all(), before);
});
test('confirm: one confirmed week of a faculty leaves its other weeks a guess', () => {
  M.odev.kesin.muh = [true, false]; M.vize.kesin.tip = [false, true, false]; const n = [0, 0, 0, 0], a = [...M.odev.hafta.muh], b = [...M.vize.hafta.tip];
  try { for (let k = 1; k <= 100; k++) E.world(k, () => { [0, 1].forEach(i => { n[i] += M.odev.hafta.muh[i] !== a[i]; n[2 + i] += M.vize.hafta.tip[i] !== b[i]; }); }); } finally { delete M.odev.kesin.muh; delete M.vize.kesin.tip; } assert.equal(n[0], 0); assert.ok(n[1] > 35); assert.ok(n[2] > 15); assert.equal(n[3], 0);
});
test('confirm: the midterm week is the question for a day next to it, and the answer names a better day', () => {
  const o = seg('muh', { from: '2027-03-30', days: 15 }), p = E.planEvent(o), r = E.attend(o, E.day('2027-04-06'), 17.5, V('muhk'), true), before = JSON.stringify([M.vize, M.odev, M.external, M.iyi]), z = asked(o, r, p.rivals), q = z[0];
  assert.equal(JSON.stringify([M.vize, M.odev, M.external, M.iyi]), before); assert.equal(q.tur, 'vize'); assert.equal(q.f, 'muh'); assert.deepEqual(q.answers.map(a => a.to), ['2027-03-29', '2027-03-22', '2027-04-05']); assert.ok(Math.abs(q.answers.reduce((x, a) => x + a.p, 0) - 1) < 1e-9);
  const [same, , late] = q.answers; assert.equal(same.go, false); assert.ok(late.go && late.n > 2 * late.stay && E.dayDiff('2027-04-11', late.r.date) > 0, late.r.date); assert.ok(z.every((x, i) => !i || x.value <= z[i - 1].value));
  // the promise holds in trials that nobody has used
  let gain = 0; for (let k = 241; k <= 400; k++) E.world(k, () => { const a = q.answers.find(a => a.to === M.vize.hafta.muh[0]), n = s => E.attend(o, E.day(s.date), s.h, s.v)?.people || 0; if (a.go) gain += n(a.r) - n(r); }); assert.ok(gain / 160 > .5 * q.value && gain / 160 < 1.6 * q.value, `${gain / 160} against ${q.value}`);
  M.vize.kesin.muh = [true]; const y = asked(o, r, p.rivals); delete M.vize.kesin.muh; assert.ok(y.every(q => q.tur !== 'vize' || q.f !== 'muh'), 'a confirmed week is no question');
});
test('confirm: a faculty with a made-up timetable is asked for its freest hour, engineering is not', () => {
  const o = seg('iib', { cat: 'kariyer', from: '2027-04-12', days: 14 }), p = E.planEvent(o), q = asked(o, p.top[0], p.rivals).find(q => q.tur === 'saat'); assert.ok(q && q.answers.length > 1 && q.answers.length <= M.sor.saat); assert.equal(q.answers[0].r.date, p.top[0].date); assert.equal(q.answers[0].go, false);
  assert.ok(Math.abs(q.answers.reduce((x, a) => x + a.p, 0) - 1) < 1e-9); assert.ok(q.value >= M.sor.deger * p.top[0].people); const id = a => E.day(a.r.date).dow + '|' + a.r.h; assert.equal(new Set(q.answers.map(id)).size, q.answers.length);
  const m = seg('muh', { from: '2027-04-12', days: 14 }), w = E.planEvent(m); assert.ok(asked(m, w.top[0], w.rivals).every(q => q.tur !== 'saat'));
});
test('confirm: before moving away from a made-up concert, ask for its day; if it is another day, stay', () => {
  const gig = { ...drama, cat: 'muzik' }, o = { ...gig, from: '2027-03-12', days: 15 }, A = own('2027-03-19', 19, 'nene', gig), ask = () => { let z; for (z of E.askFirst(o, A.fix, { rivals: A.rivals, mine: A.x })); return z; }, q = ask()[0]; assert.equal(q.e?.id, 'k1'); assert.equal(q.answers[0].go, false);
  for (const a of q.answers.slice(1)) { assert.ok(a.stays && a.go, a.to); assert.ok(a.r.date === '2027-03-19' && a.r.h === 19 && a.r.v.id === 'nene'); assert.ok(a.n >= .95 * a.stay); } sureDay('k1', () => assert.ok(ask().every(q => q.e?.id !== 'k1')));
});
test('confirm: what a faculty says about its freest hour holds in the estimate and in every trial, for nobody else, and can be taken back', () => {
  const S = f => E.segs.filter(s => s.fac.id === f), busy = (f, [d, h]) => S(f).reduce((a, s) => a + s.n * Math.max(0, ...s.plan.bahar.week[d - 1].map(([x, y]) => Math.min(1, Math.max(0, Math.min(h + 2, y) - Math.max(h, x))))), 0) / S(f).reduce((a, s) => a + s.n, 0), plans = () => JSON.stringify(E.segs.map(s => s.plan)), before = plans(), other = JSON.stringify(S('fen').map(s => s.plan));
  const now = [2, 12.5], than = [[2, 11], [3, 12.5]], holds = () => than.every(t => busy('iib', now) <= busy('iib', t) + .0101); let had = 0; for (let k = 1; k <= 100; k++) E.world(k, () => { had += holds(); }); assert.ok(had < 60, `without the answer it holds in ${had} trials`);
  try { E.tellHours([{ fac: 'iib', dur: 2, now, than }]); E.resetFlow(); assert.ok(holds()); assert.equal(JSON.stringify(S('fen').map(s => s.plan)), other); const told = plans(); let n = 0; for (let k = 1; k <= 140; k++) E.world(k, () => { n += holds(); }); assert.equal(n, 140); assert.equal(plans(), told); } finally { E.tellHours([]); E.resetFlow(); } assert.equal(plans(), before);
});
// how long an event should be
const longs = (o, r, w) => { let z; for (const q of E.lengths(o, r, w)) if (q) z = q; return z ?? null; };
test('length: an event shorter than a full programme loses interest, a full one and a festival lose nothing', () => {
  const n = (cat, dur, c = E.day('2027-04-22')) => E.attend(seg('all', { cat, dur }), c, 19, V(cat === 'yemek' ? 'stad' : 'nene'), true).planned, keep = M.sure.kisa, ratio = cat => { const a = n(cat, 1.5); M.sure.kisa = 0; const b = n(cat, 1.5); M.sure.kisa = keep; return a / b; };
  assert.ok(Math.abs(ratio('tiyatro') - (1 - keep / 2)) < 1e-9); assert.equal(ratio('yemek'), 1); assert.equal(ratio('kariyer'), 1); const seen = new Set(); for (let k = 1; k <= 100; k++) E.world(k, () => seen.add(M.sure.kisa)); assert.ok(seen.size > 90 && Math.min(...seen) >= keep / 2 - 1e-9 && Math.max(...seen) <= keep * 2 + 1e-9); assert.equal(M.sure.kisa, keep);
});
test('length: a daytime talk of three hours is cut, and the gain holds in trials nobody has used', () => {
  const o = seg('all', { cat: 'kariyer', dur: 3, from: '2027-03-15', days: 14 }), r = E.planEvent(o).top[0], z = longs(o, r, o); assert.ok(z.best && z.best.dur < 3 && z.best.go && z.best.ok >= 70); assert.ok(z.best.n[0] >= 1.08 * z.now[0]);
  let a = 0, b = 0; for (let k = 401; k <= 480; k++) E.world(k, () => { a += E.attend(o, E.day(r.date), r.h, r.v).people; b += E.attend({ ...o, dur: z.best.dur }, E.day(z.best.r.date), z.best.r.h, z.best.r.v).people; }); assert.ok(b > 1.08 * a, `${b / a}`);
  const same = E.trustOwn({ ...o, dur: z.best.dur }, z.best.r, [z.best.r])[0]; assert.ok(Math.abs(same.n - z.best.n[0]) < 1e-6, 'the page shows the same number after the change');
});
test('length: no length below the sensible minimum, no advice for an evening play or a festival', () => {
  const o = { ...drama, from: '2027-04-19', days: 7 }, z = longs(o, E.planEvent(o).top[0], o); assert.equal(z.best, null); assert.ok(z.list.every(l => l.dur >= 1.5 && l.dur !== 2)); assert.equal(z.more?.dur, 3);
  const y = seg('all', { cat: 'yemek', from: '2027-05-03', days: 7 }); assert.equal(longs(y, E.planEvent(y).top[0], y), null); const m = seg('edb', { cat: 'sinema', dur: 3, from: '2027-05-03', days: 7 }); assert.ok(longs(m, E.planEvent(m).top[0], m).list.every(l => l.dur >= 2));
});
test('length: for an own date the day and the hall stay', () => {
  const o = seg('muh', { cat: 'seminer', dur: 3 }), r = E.attend(o, E.day('2027-04-05'), 14, V('muhk'), true), z = longs(o, r, { from: r.date, days: 1, venue: 'muhk' }); assert.ok(z.list.length && z.list.every(l => l.r.date === r.date && l.r.v.id === 'muhk'));
});
test('week lengths: the long summit is cut, the week gains in unused trials, and the page shows the same plan after the click', () => {
  let z; for (const q of E.weekLengths(shared)) if (q) z = q; const l = z.list[0], i = l.i, spots = w => Object.fromEntries(w.rows.map(({ o, joint: j }) => [o.id, { date: j.date, h: j.h, v: j.v.id }])), was = last(E.trustWeek(shared)).joint.rows.map(r => r.n);
  assert.equal(l.id, 'c7'); assert.ok(l.go && l.dur < 3 && l.ok >= 70 && l.rows[i] > z.now[i]); was.forEach((n, j) => assert.ok(Math.abs(n - z.now[j]) < 1e-6, 'today is the number the page shows'));
  const next = E.planWeek(l.week.rows.map(r => r.o), WEEK, 7, {}, spots(l.week)); assert.deepEqual(spots(next), spots(l.week)); last(E.trustWeek(next)).joint.rows.forEach((r, j) => assert.ok(Math.abs(r.n - l.rows[j]) < 1e-6));
  const total = w => { const camp = w.rows.map(({ o, joint: j }) => ({ ...o, date: j.date, h: j.h, v: j.v.id })); return w.rows.reduce((t, { o, joint: j }) => t + E.attend({ ...o, env: 'any', self: o.id }, E.day(j.date, { camp }), j.h, j.v).people, 0); };
  let a = 0, b = 0; for (let k = 521; k <= 540; k++) E.world(k, () => { a += total(shared); b += total(l.week); }); assert.ok(b > 1.01 * a, `${b / a}`);
});
test('week lengths: a pinned event keeps its place, a festival and a lone film give nothing to try', () => {
  const run = l => { let z; const W = E.planWeek(l, WEEK); for (const q of E.weekLengths(W)) if (q) z = q; return [W, z]; }, fixed = { date: '2027-05-04', h: 14, v: 'nene' }, [W, z] = run([club('a', { cat: 'kariyer', dur: 3, fixed }), club('b', { cat: 'muzik' })].map(o => ({ ...o, fixed: o.fixed && { ...o.fixed, date: W0(3) } })));
  for (const l of z.list.filter(l => l.id === 'a')) { const j = l.week.rows[l.i].joint, n = W.rows[l.i].joint; assert.deepEqual([j.date, j.h, j.v.id], [n.date, n.h, n.v.id]); }
  const [, y] = run([club('f', { cat: 'yemek' })]); assert.equal(y.tried, 0); assert.deepEqual(y.list, []);
});
test('people leave for a concert in town before it starts', () => {
  const o = { ...drama, promo: 'normal' }, c = E.day('2027-03-19'), free = { ...c, ext: [] }, lost = h => 1 - E.attend(o, c, h, V('nene')).demand / E.attend(o, free, h, V('nene')).demand;
  assert.ok(lost(18) > .2, 'ends when the concert starts'); assert.ok(lost(17) < 1e-6, 'ends an hour before');
});
test('stands: without doubt every trial brings exactly the advised number, and no event means no stand', () => {
  const list = shared.rows.map(r => ({ o: r.o, r: r.joint })), P = plain(list, { staff: 2 }), z = P.sure; assert.ok(P.stands.length && z.low === z.half && z.half === z.high && z.ok === 1); assert.ok(Math.abs(P.stands.reduce((a, s) => a + s.extra, 0) - P.total) < 1e-6 && Math.abs(P.extra.reduce((a, b) => a + b, 0) - P.total) < 1e-6);
  const none = last(E.safeStands([], {})); assert.equal(none.stands.length, 0); assert.equal(none.total, 0);
});
test('stands: every advised one brings enough people and is worth its hours in most trials, and doubt never adds helpers', () => {
  for (const [cat, target, from] of [['spor', 'all', '2027-03-15'], ['espor', 'all', '2027-04-19'], ['tiyatro', 'all', '2027-03-15']]) { const o = search(cat, target, from), list = [{ o, r: E.planEvent(o).top[0] }], P = last(E.safeStands(list, { staff: 3, max: 3 })), Q = plain(list, { staff: 3, max: 3 });
    assert.ok(P.stands.length >= 1 && P.stands.every(s => s.ok >= 70 && s.extra > .8 * M.stant.enAz)); assert.ok(P.sure.low <= P.total && P.total <= P.sure.high); assert.ok(P.hours <= Q.hours, `${P.hours} against ${Q.hours}`); }
});
test('stands: the same spot brings fewer new faces on a second day, and the page can say why there is no second one', () => {
  const o = search('spor', 'all', '2027-03-15'), list = [{ o, r: E.planEvent(o).top[0] }], opts = { staff: 1, max: 3 }, keep = { ...M.stant };
  const now = last(E.safeStands(list, opts)); assert.ok(now.next && now.next.extra < M.stant.enAz && now.next.yeni < .7, JSON.stringify(now.next)); assert.ok(now.stands.every(s => s.date !== now.next.date));
  Object.assign(M.stant, { yine: 1 }); const naive = last(E.safeStands(list, opts)); Object.assign(M.stant, keep);
  assert.ok(naive.hours > now.hours, `${naive.hours} > ${now.hours}`); assert.ok(naive.total > now.total); const again = naive.stands.slice(1); assert.ok(again.length && again.every(s => s.yeni < .6)); assert.equal(naive.stands[0].yeni, 1);
  assert.deepEqual(last(E.safeStands(list, opts)), now);
});
test('stands: the faculties a stand reaches add up, and an event for one faculty shows its departments', () => {
  for (const [cat, target] of [['tiyatro', 'all'], ['tekno', 'muh']]) { const o = search(cat, target, target === 'all' ? '2027-03-15' : '2027-05-03'), s = plain([{ o, r: E.planEvent(o).top[0] }], { staff: 3, max: 1 }).stands[0]; assert.ok(s, cat); assert.ok(Math.abs(s.kim.reduce((a, q) => a + q[1], 0) - 1) < 1e-6); assert.ok(s.kim.length > 1 && s.kim.every(([ad]) => target === 'all' ? M.faculties.some(f => f.ad === ad) : E.segs.some(q => q.dept === ad))); }
});
test('stands: two sessions of one event share who has seen a stand, two events do not', () => {
  const o = search('spor', 'all', '2027-05-03'), r = E.planEvent(o).top[0], one = plain([{ o, r }, { o, r }], { staff: 1 }), two = plain([{ o, r }, { o: { ...o }, r }], { staff: 1 });
  assert.equal(new Set(two.stands.map(s => s.e)).size, 2); for (const e of [0, 1]) assert.equal(two.stands.find(s => s.e === e).yeni, 1);
  assert.ok(one.stands.length && two.total > one.total + 1, `${two.total} against ${one.total}`);
});
test('stands: none for a handful of people, and none for a hall that often fills by itself', () => {
  const few = search('tiyatro', 'muh', '2027-03-15'), a = last(E.safeStands([{ o: few, r: E.planEvent(few).top[0] }], { staff: 3, max: 3 })); assert.equal(a.stands.length, 0); assert.equal(a.often[0], 0);
  const o = search('kariyer', 'all', '2027-05-03'), list = [{ o, r: E.planEvent(o).top[0] }], b = last(E.safeStands(list, { staff: 3, max: 3 })); assert.equal(b.full[0], false); assert.ok(b.often[0] > .3); assert.equal(b.stands.length, 0); assert.ok(plain(list, { staff: 3, max: 3 }).stands.length > 0, 'today it still looks worth it');
});
test('own date: the middle number of the trials lies inside their range', () => {
  const a = own('2027-03-19', 19, 'nene'); for (const t of E.trustOwn(drama, a.x, [a.x, a.fix])) assert.ok(t.low > 0 && t.low <= t.n && t.n <= t.high);
});
test('the PDF file has one A4 page, a title with Turkish letters and a correct table of contents', async () => {
  const jpg = Uint8Array.of(255, 216, 1, 2, 3, 255, 217), b = wrapPdf(jpg, 20, 30, 'Şenlik'), raw = Buffer.from(await b.arrayBuffer()), s = raw.toString('latin1');
  assert.equal(b.type, 'application/pdf'); assert.ok(s.startsWith('%PDF-1.4') && s.endsWith('%%EOF\n')); assert.equal(s.match(/\/Type\/Page\//g).length, 1); assert.ok(s.includes('MediaBox[0 0 595.28 841.89]') && s.includes('<FEFF015e0065006e006c0069006b>'));
  const from = +s.match(/startxref\n(\d+)/)[1]; assert.ok(s.startsWith('xref\n0 7\n', from)); const at = [...s.slice(from).matchAll(/(\d{10}) 00000 n/g)].map(m => +m[1]); assert.equal(at.length, 6); at.forEach((o, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, o)));
  const i = s.indexOf('/Length 7>>\nstream\n') + 19; assert.deepEqual([...raw.subarray(i, i + 7)], [...jpg]);
});

// the hour of an event comes from the students' timetables
const film = { cat: 'sinema', target: 'all', dur: 2, env: 'any', promo: 'normal' }, came = (o, d, h, v = 'nene', x = {}) => E.attend({ ...o, ...x }, E.day(d), h, V(v), true);
test('hour: no effect of the hour ever adds people, and all of them together make the difference to a day without such effects', () => {
  for (const cat of E.CATS) for (const h of [9, 12, 15, 17.5, 20, 21]) { const o = { ...film, cat }, v = cat === 'yemek' ? 'medi' : 'muhk', r = came(o, '2027-03-24', h, v); if (!r) continue; const H = E.hourCost(o, E.day('2027-03-24'), r); assert.ok(H.lost.every(([, n]) => n > 0) && H.done >= 0 && H.done <= 1); assert.ok(came(o, '2027-03-24', h, v, { duz: 1 }).demand >= r.demand + Math.max(0, ...H.lost.map(q => q[1])) - 1e-6); }
});
test('hour: evening events wait for the end of classes, daytime events do not', () => {
  const kept = (o, d, h) => came(o, d, h).demand / came(o, d, h, 'nene', { duz: 1 }).demand, talk = { ...film, cat: 'seminer' };
  assert.ok(kept(film, '2027-03-24', 12) < .6 && kept(film, '2027-03-24', 18.5) > .9); assert.ok(kept(talk, '2027-03-24', 14) > .9 && kept(talk, '2027-03-24', 19) < .5);
  const c = E.day('2027-03-24'), at = h => E.hourCost(film, c, came(film, '2027-03-24', h)).done; assert.ok(at(12) < at(15) && at(15) < at(18) && at(18) > .9, 'classes end during the afternoon');
});
test('hour: a late end costs less when nobody has an early class the next morning', () => {
  const late = d => 1 - came(film, d, 20.5).demand / came(film, d, 20.5, 'nene', { yok: 'sabah' }).demand; assert.ok(late('2027-03-24') > .03, 'Wednesday'); assert.equal(late('2027-04-09'), 0, 'Friday'); assert.ok(late('2027-04-11') > .03, 'Sunday');
});
test('hour: the reasons name what is wrong with it, and every hour of the day is listed', () => {
  const why = (o, h, v = 'nene') => own('2027-03-24', h, v, o), a = why(film, 12); assert.ok(a.why.some(w => w.tur === 'keyif')); assert.ok(why({ ...film, cat: 'seminer' }, 19, 'muhk').why[0].tur === 'mesai'); assert.ok(why(film, 20.5).why.some(w => w.tur === 'sabah'));
  assert.equal(a.hours.length, 25); assert.ok(a.hours.every(t => t.r.date === a.x.date && t.r.v === a.x.v && t.r.h === t.h)); assert.equal(a.one.saat.h, a.hours.reduce((p, q) => q.h !== 12 && q.r.score > (p?.r.score || 0) ? q : p, null).h);
});
test('hour: the trials move these estimates too and put them back', () => {
  const old = JSON.stringify([M.saat, Object.values(M.cats).map(c => c.aksam)]); let moved = 0; for (let k = 1; k < 6; k++) E.world(k, () => { if (JSON.stringify([M.saat, Object.values(M.cats).map(c => c.aksam)]) !== old) moved++; assert.ok(Object.values(M.cats).every(c => Math.abs(c.aksam) <= 1)); }, {});
  assert.equal(moved, 5); assert.equal(JSON.stringify([M.saat, Object.values(M.cats).map(c => c.aksam)]), old);
});

// time to announce
test('notice: more days bring more people, two normal weeks are enough, and without a start date nothing changes', () => {
  const at = n => E.heard({ ...film, duyuru: E.addDays('2027-04-22', -n) }, '2027-04-22'); let last = 0; for (const n of [0, 1, 2, 3, 5, 7, 10, 14]) { assert.ok(at(n) > last || at(n) === 1); last = at(n); } assert.ok(at(0) < .15 && at(1) < .4 && at(14) === 1);
  assert.equal(E.heard(film, '2027-04-22'), 1); assert.equal(came(film, '2027-04-22', 19).demand, came(film, '2027-04-22', 19, 'nene', { duyuru: '2027-03-22' }).demand);
  const loud = E.heard({ ...film, promo: 'guclu', duyuru: '2027-04-19' }, '2027-04-22'); assert.ok(loud > at(3), 'strong promotion is faster');
});
test('notice: days when nobody is on campus hardly count, so a holiday means starting earlier', () => {
  const days = d => E.dayDiff(E.announceBy(film, d), d); assert.ok(days('2027-03-17') > days('2027-04-22') + 2, `${days('2027-03-17')} against ${days('2027-04-22')} days`); assert.ok(E.heard({ ...film, duyuru: E.announceBy(film, '2027-04-22') }, '2027-04-22') >= .95);
});
test('notice: the planner never picks a day before the announcement and waits when that pays', () => {
  const o = { ...film, from: '2027-04-19', days: 14 }, free = E.planEvent(o).high, p = E.planEvent({ ...o, duyuru: '2027-04-21' }); assert.ok(free.date < '2027-04-21'); assert.ok([...p.top, ...p.rivals].every(r => r.date >= '2027-04-21')); assert.ok(E.dayDiff('2027-04-21', p.top[0].date) >= 5);
  const c = E.day(p.top[0].date); assert.ok(p.top[0].people > 5 * E.attend({ ...film, duyuru: free.date }, E.day(free.date), free.h, free.v).people && c);
});
test('notice: a short one is named as the reason, and stands are worth more but never open before the start', () => {
  const talk = drama, o = { ...talk, duyuru: '2027-03-22' }, r = own('2027-03-24', 19, 'nene', o); assert.equal(r.why[0].tur, 'duyuru'); assert.equal(r.why[0].gun, 2); assert.ok(r.fix.date > '2027-03-24'); assert.equal(own('2027-03-20', 19, 'nene', o), null);
  const late = plain([{ o, r: r.x }], { staff: 3, max: 3 }), x = own('2027-03-24', 19, 'nene', talk).x, early = plain([{ o: talk, r: x }], { staff: 3, max: 3 }); assert.ok(late.stands.length && late.stands.every(s => s.date >= o.duyuru)); assert.ok(late.stands.at(-1).extra > early.stands.at(-1).extra);
});
test('notice: nothing worked out inside a trial is kept', () => {
  const o = { ...film, duyuru: '2027-05-03' }; let seen; E.world(3, () => { seen = E.heard(o, '2027-05-12'); }, {}); const now = E.heard(o, '2027-05-12'); assert.notEqual(seen, now); assert.equal(now, createEngine(M, globalThis.CAMPUS_MAP).heard(o, '2027-05-12'));
});

// the common event list: the eight clubs of the shared week, as the app hands them to every tab
const camp = shared.rows.map(r => ({ ...r.o, date: r.joint.date, h: r.joint.h, v: r.joint.v.id })), listed = { camp }, night = camp.find(e => e.cat === 'tiyatro'), gig = { cat: 'muzik', target: 'all', dur: 2, env: 'any', promo: 'normal' };
test('a trip only for the event costs people on a day without class, and near ties go to a weekday', () => {
  const at = (d, x = {}) => E.attend({ ...gig, ...x }, E.day(d), 19, V('nene')).demand; assert.ok(at('2027-04-11') < .9 * at('2027-04-11', { yakin: 1 })); assert.ok(at('2027-04-07') / at('2027-04-07', { yakin: 1 }) > .95, 'almost everybody has a class on a Wednesday');
  let weekend = 0; for (const cat of E.CATS) if (E.day(E.planEvent({ ...gig, cat, from: '2027-04-19', days: 14 }).top[0].date).weekend) weekend++; assert.ok(weekend <= 3, `${weekend} of 10 on a weekend`);
  assert.ok(E.day(E.planEvent({ ...gig, cat: 'sosyal', from: '2027-02-15', days: 14 }).top[0].date).weekend, 'a weekend still wins when it is clearly better');
});
test('shared week: pinning an event where it stands moves nobody, and the plan so far only gives way to a clearly better one', () => {
  const old = Object.fromEntries(camp.map(({ id, date, h, v }) => [id, { date, h, v }])), at = W => W.rows.map(r => [r.o.id, r.joint.date, r.joint.h, r.joint.v.id].join()).join(' ');
  for (const c of [M.clubs[0], M.clubs[5]]) assert.equal(at(E.planWeek(M.clubs.map(d => d === c ? { ...c, fixed: old[c.id] } : d), WEEK, 7, {}, old)), at(shared), c.id);
  const more = [...M.clubs, { id: 'x', ad: 'x', cat: 'muzik', target: 'all', dur: 2, promo: 'normal' }]; assert.ok(E.planWeek(more, WEEK, 7, {}, old).joint >= .98 * E.planWeek(more, WEEK).joint);
});
test('event list: a hall that is taken is never recommended, with half an hour to change over', () => {
  const c = E.day(night.date, listed), at = h => E.attend(gig, c, h, V(night.v)); assert.equal(at(night.h), null); assert.equal(at(night.h - 2), null); assert.ok(at(night.h - 2.5));
  for (const cat of E.CATS) { const p = E.planEvent({ ...gig, cat, from: '2027-04-12', days: 7 }, listed); for (const r of [...p.top, ...p.rivals]) assert.ok(!camp.some(e => e.date === r.date && e.v === r.v.id && e.h - .5 < r.h + 2 && r.h - .5 < e.h + e.dur), `${cat} ${r.date} ${r.h} ${r.v.id}`); }
});
test('event list: the promised number is the one the shared week gives', () => {
  const fixed = camp.map(({ date, h, v, ...o }) => ({ ...o, fixed: { date, h, v } }));
  for (const [cat, target] of [['muzik', 'all'], ['tekno', 'muh']]) { const o = { ...gig, cat, target }, p = E.planEvent({ ...o, from: '2027-04-12', days: 7 }, listed).top[0], W = E.planWeek([...fixed, { ...o, id: 'x', ad: 'x', fixed: { date: p.date, h: p.h, v: p.v.id } }], '2027-04-12', 7), x = W.rows.at(-1).joint;
    assert.ok(Math.abs(x.people - p.people) < 1e-6 * p.people); const lost = E.toll(o, p, listed).reduce((a, q) => a + q.lost, 0); assert.ok(Math.abs(shared.joint - (W.joint - x.people) - lost) < .01 * shared.joint, 'what the others lose'); }
});
test('event list: an event does not compete with itself, and other weeks are left alone', () => {
  const { id, ad, date, h, v, ...o } = night, alone = E.attend(o, E.day(date), h, V(v)), me = E.attend({ ...o, self: id }, E.day(date, listed), h, V(v)), row = shared.rows.find(r => r.o.id === id).joint;
  assert.ok(me.people < alone.people && Math.abs(me.people - row.people) < 1e-6 * row.people); assert.equal(E.attend(o, E.day('2027-04-21', listed), h, V(v)).people, E.attend(o, E.day('2027-04-21'), h, V(v)).people);
});
test('own date: a hall that is taken is named, with the smallest way out; a rival club is a reason', () => {
  const a = E.ownDate(gig, { date: night.date, h: night.h, v: V(night.v) }, listed); assert.equal(a.taken.id, night.id); assert.equal(a.good, false); assert.ok(a.fix && E.attend(gig, E.day(a.fix.date, listed), a.fix.h, a.fix.v)); assert.equal(E.trustOwn(gig, a.x, [a.x, a.fix], listed)[1].ok, 100);
  const b = E.ownDate(gig, { date: night.date, h: night.h - 1.5, v: V('kutm') }, listed); assert.equal(b.taken, null); assert.ok(b.why.some(w => w.tur === 'kulup' && w.e.id === night.id));
  assert.ok(E.ownDate({ ...gig, cat: 'tiyatro' }, { date: '2027-04-11', h: 19, v: V('nene') }).why.some(w => w.tur === 'haftasonu'));
});

const Q = createCrowd(M, E), party = { cat: 'muzik', target: 'all', dur: 2, env: 'any', promo: 'normal' };
const living = (date, sc = {}, h = 19, v = 'nene', o = party) => { const c = E.day(date, sc), r = o && E.attend(o, c, h, V(v), true); return Q.crowd(c, r && { o, r, n: r.people }); };
test('live map: every student is somewhere all day, and nobody leaves before arriving', () => {
  const D = living('2027-03-24'), W = Q.view(D); assert.ok(Math.abs(D.agents.length * D.K - E.campusCount('2027-03-24')) < 2 * D.K);
  for (const t of [7, 8.75, 12.25, 15.25, 18.75, 20, 23]) { const i = Q.shown(t); assert.equal(Object.values(W.at).reduce((a, x) => a + x[i], 0) + W.all[i], D.agents.length * D.K, `at ${t}`); }
  for (const g of D.agents) g.stays.forEach((s, i) => { assert.ok(s.out >= s.in - 1e-9); if (i) assert.ok(s.in >= g.stays[i - 1].out - 1e-9); });
});
test('live map: as many people walk to each place as in the traffic behind the stand planner', () => {
  const D = living('2027-03-24', {}, 19, 'nene', null), T = E.trips(D.c), hub = [...E.HALLS, 'kutup', 'kafe', 'cami'], from = (a, b) => T.filter(x => a(x[1]) && b(x[2])).reduce((s, x) => s + x[3], 0), seen = (a, b) => D.legs.filter(l => a(l.a) && b(l.b)).length * D.K;
  const close = (x, y, by, t) => assert.ok(Math.abs(x / y - 1) < by, `${t}: ${Math.round(x)} instead of ${Math.round(y)}`), home = p => !hub.includes(p) && !M.faculties.some(f => f.id === p);
  close(seen(home, p => !home(p)), T.filter(x => x[4] === 'gel' && home(x[2]) || x[4] === 'ara' && home(x[1]) && !home(x[2])).reduce((s, x) => s + x[3], 0), .04, 'arriving on campus');
  for (const [p, by] of [['kutup', .1], ['kafe', .1], ['yemek', .2]]) close(seen(() => true, b => b === p), from(() => true, b => b === p), by, p);
  for (const f of ['muh', 'egt', 'edb']) close(seen(home, b => b === f), T.filter(x => x[4] === 'gel' && x[1] === f && home(x[2])).reduce((s, x) => s + x[3], 0), .1, f);
});
test('live map: the expected number comes to the event, from outside class, and is seated when it starts', () => {
  const came = [], keen = l => l.filter(g => g.type === 'sosyal' || g.type === 'sanatci').length / l.length; let all;
  for (const [d, sc] of [['2027-03-24', {}], ['2027-03-19', {}], ['2027-03-24', { kar: 1 }]]) {
    const D = living(d, sc), go = D.agents.filter(g => g.ev), at = Q.view(D).at['v:nene']; assert.ok(Math.abs(go.length * D.K - D.ev.n) <= 2 * D.K, `${go.length * D.K} for ${D.ev.n}`);
    assert.ok(at[Q.shown(19.25)] > .95 * D.ev.n && at[Q.shown(17.5)] === 0 && at[Q.shown(21.5)] === 0); assert.ok(go.every(g => g.items.every(x => x.why !== 'ders' || Math.min(x.b, 21) - Math.max(x.a, 19) < .01)));
    came.push(...go); all = keen(D.agents);
  }
  assert.ok(keen(came) > 1.5 * all, `the keen types come: ${keen(came)} of the guests, ${all} of the students`);
});
test('live map: a concert in town draws dorm students to the stops, a normal day does not', () => {
  const a = living('2027-03-19'), b = living('2027-03-24'), town = D => D.agents.filter(g => g.town).length * D.K; assert.ok(town(a) > 200); assert.equal(town(b), 0); assert.ok(a.agents.every(g => !(g.town && g.ev)));
  assert.ok(Q.moments(a).some(m => m.tur === 'sehir')); const t = Q.moments(b).map(m => m.t); assert.ok(t.length >= 4 && t.every((x, i) => !i || x >= t[i - 1]));
});
test('live map: the same students live on, whatever is changed about the day', () => {
  const a = living('2027-03-24', {}, 19, 'nene', null), b = living('2027-03-24'); let same = 0; a.agents.forEach((g, i) => { const q = b.agents[i]; assert.ok(g.type === q.type && g.home === q.home && g.s === q.s); if (JSON.stringify(g.stays) === JSON.stringify(q.stays)) same++; });
  assert.equal(same, a.agents.length - b.agents.filter(g => g.ev).length);
});
test('live map: walks follow the path and end at the door', () => {
  const D = living('2027-03-24'); for (const l of D.legs.slice(0, 400)) { const [x, y] = Q.spot(l, l.t0), [p, q] = Q.spot(l, l.t1), A = E.place[l.a], B = E.place[l.b]; assert.ok(Math.hypot(x - E.X(A), y - E.Y(A)) < 1e-6 && Math.hypot(p - E.X(B), q - E.Y(B)) < 1e-6); }
});
test('live map: several events on one day each get their own people', () => {
  const day = night.date, all = camp.filter(e => e.date === day), c = E.day(day, listed), evs = all.map(e => { const o = { ...e, env: 'any', self: e.id }, r = E.attend(o, c, e.h, V(e.v), true); return { o, r, n: r.people }; }), D = Q.crowd(c, evs); assert.ok(evs.length > 1);
  for (const ev of evs) { const got = D.agents.filter(g => g.ev === ev).length * D.K; assert.ok(Math.abs(got - ev.n) < .06 * ev.n + 2 * D.K, `${ev.o.ad}: ${got} instead of ${Math.round(ev.n)}`); }
  assert.equal(Q.moments(D).filter(m => m.tur === 'basla').length, evs.length);
});

// the safest choice
const search = (cat, target, from, more) => ({ cat, target, dur: 2, env: 'any', promo: 'normal', from, days: 14, ...more });
test('safest: over many searches the first pick holds up better than the highest estimate, in trials that did not choose it', () => {
  let a = 0, b = 0, moved = 0; for (const [cat, target, from] of [['muzik', 'all', '2027-03-15'], ['tekno', 'all', '2027-05-03'], ['kariyer', 'all', '2027-04-19'], ['espor', 'muh', '2027-03-15'], ['tekno', 'muh', '2027-03-15'], ['seminer', 'all', '2027-04-19']]) {
    const o = search(cat, target, from), p = E.planEvent(o), [x, y] = E.trustOwn(o, p.high, [p.high, p.top[0]]); a += x.low; b += y.low; if (p.high.date !== p.top[0].date || p.high.v !== p.top[0].v || p.high.h !== p.top[0].h) moved++; assert.ok(p.high.score >= p.top[0].score - 1e-9); }
  assert.ok(moved >= 3, `${moved}`); assert.ok(b > 1.03 * a, `${b} against ${a} on a bad day`);
});
test('safest: a full hall beats an open-air place that brings more people on a good day', () => {
  const o = search('muzik', 'all', '2027-04-19'), p = E.planEvent(o), wide = p.rivals.reduce((a, b) => b.people > a.people ? b : a), [x, y] = E.trustOwn(o, wide, [wide, p.top[0]]); assert.ok(wide.v.open); assert.equal(p.top[0].v.id, 'nene'); assert.ok(x.high > y.high && y.low > x.low + 50, `${x.low} and ${y.low}`);
});
test('safest: the choice is always the same, leaves the estimates alone and is skipped inside a trial', () => {
  const o = search('tekno', 'muh', '2027-04-19'), at = r => r.date + r.h + r.v.id, before = JSON.stringify([M.conv, M.cats, M.yol, M.haber]), one = E.planEvent(o).top.map(at); assert.deepEqual(E.planEvent(o).top.map(at), one); assert.equal(JSON.stringify([M.conv, M.cats, M.yol, M.haber]), before);
  let q; E.world(5, () => { q = E.planEvent({ ...o, days: 2 }); }, {}); assert.equal(at(q.top[0]), at(q.high));
});
test('safest: the smallest change does not save half an hour at the price of many people', () => {
  const r = own('2027-04-21', 12, 'nene', { cat: 'sinema', target: 'all', dur: 2, env: 'any', promo: 'normal' }); assert.equal(r.fix.date, '2027-04-21'); assert.equal(r.fix.h, 18); assert.ok(r.fix.demand > 1.2 * at('2027-04-21', 17, 'nene', { cat: 'sinema' }).demand && r.fix.people >= .95 * r.best.people);
});

test('shared week: every event has the same middle number as in the other tabs, and the totals fit together', () => {
  const t = last(E.trustWeek(shared)), camp = shared.rows.map(({ o, joint: j }) => ({ ...o, date: j.date, h: j.h, v: j.v.id })), sc = { camp };
  camp.forEach((e, i) => { const o = { ...e, self: e.id }, x = E.attend(o, E.day(e.date, sc), e.h, V(e.v)); assert.ok(Math.abs(E.trustOwn(o, x, [x], sc)[0].n - t.joint.rows[i].n) < 1e-6, e.ad); });
  for (const q of ['solo', 'joint']) { assert.equal(t[q].rows.length, shared.rows.length); assert.ok(t[q].rows.every((r, i) => r.n <= shared.rows[i][q].cap && r.lost >= 0)); } assert.ok(t.solo.cost > t.joint.cost && t.joint.cost >= 0);
  const one = last(E.trustWeek(E.planWeek([club('a')], WEEK))); assert.ok(one.joint.rows[0].n > 0 && one.joint.cost === 0 && one.half === 0); const none = last(E.trustWeek(E.planWeek([club('a', { dur: 15 })], WEEK))); assert.equal(none.joint.rows[0].n, 0);
});

// two sessions
const twin = (o, r, sc = {}) => last(E.second(o, r, o, sc)), firstPick = o => E.planEvent(o).top[0];
test('two sessions: nobody is counted twice, no hall holds more than its seats, and a full hall gains the most', () => {
  const o = search('muzik', 'all', '2027-03-15', { promo: 'guclu' }), r = firstPick(o), { T, sure } = twin(o, r); assert.ok(r.demand > 1.4 * r.cap); assert.ok(T.n.every(n => n <= r.cap)); assert.ok(T.want[0] + T.want[1] < T.a.demand + T.b.demand);
  assert.ok(T.want[0] + T.want[1] >= Math.max(T.a.demand, T.b.demand) - 1e-6, 'two times never bring fewer than one'); assert.ok(sure.gain[0] > .7 * r.cap && sure.ok >= 90, `${sure.gain[0]} in ${sure.ok}`);
  const calm = search('kariyer', 'all', '2027-03-15'), c = twin(calm, firstPick(calm)).sure; assert.ok(c.gain[0] < .5 * sure.gain[0], `${c.gain[0]}`); const small = search('tiyatro', 'muh', '2027-03-15'); assert.equal(twin(small, firstPick(small)).sure.ok, 0, 'a handful of people is not worth a second evening');
});
test('two sessions: the second one keeps the hall, leaves half an hour to change over, and respects other clubs and the announcement', () => {
  const o = search('seminer', 'all', '2027-03-15'), r = firstPick(o), { T } = twin(o, r), b = T.b; assert.equal(b.v, r.v); assert.ok(b.date !== r.date || Math.abs(b.h - r.h) >= o.dur + .5);
  const sc = { camp: [{ id: 'x', ad: 'x', cat: 'tekno', target: 'muh', dur: 2, promo: 'normal', date: b.date, h: b.h, v: b.v.id }] }; assert.equal(E.pair(o, r, b, r.v, sc), null); const c = twin(o, r, sc).T.b; assert.ok(c.date !== b.date || Math.abs(c.h - b.h) >= 2.5);
  const late = { ...o, duyuru: '2027-03-18' }, q = twin(late, E.attend(late, E.day('2027-03-24'), 12.5, r.v)); assert.ok(q.T.b.date >= '2027-03-18');
  const one = { ...o, days: 1, from: r.date }, d = twin(one, r); assert.ok(!d || d.T.b.date === r.date);
});
test('two sessions: the printed pair has the same numbers as the advice, and students who are in class at one time come to the other', () => {
  const o = search('seminer', 'all', '2027-03-15'), r = firstPick(o), { T, sure } = twin(o, r), P = E.pair(o, r, T.b, r.v); assert.deepEqual(P.n, T.n); assert.deepEqual(E.trustSecond(o, P), sure); assert.ok(sure.a[1] <= sure.a[0] && sure.a[0] <= sure.a[2]);
  const a = E.attend(o, E.day('2027-03-24'), 10, V('muhk'), true), b = E.attend(o, E.day('2027-03-24'), 10, V('muhk'), true), x = E.pair(o, { date: '2027-03-24', h: 10 }, { date: '2027-03-24', h: 15 }, V('muhk')), y = E.pair(o, { date: '2027-03-24', h: 10 }, { date: '2027-03-24', h: 12.5 }, V('muhk')); assert.ok(a.demand === b.demand && x.want[0] + x.want[1] > a.demand && y.want[0] + y.want[1] > a.demand);
});

// backup plan
const spare = (o, date, h, v, sc = {}) => { o = { target: 'all', dur: 2, env: 'any', promo: 'normal', ...o }; const r = E.attend(o, E.day(date, sc), h, V(v), true), z = last(E.backup(o, r, sc)); return { o, r, z, at: q => z.list.find(l => l.tur === q) }; };
test('backup: one storm or one rainy day changes that day only, and rain hurts an open-air event far more than a hall', () => {
  const o = search('muzik', 'all', '2027-05-03'), n = (date, v, sc) => E.attend(o, E.day(date, sc), 17, V(v)).demand; for (const q of ['kar', 'yagmur']) { assert.ok(n('2027-05-05', 'stad', { [q]: '2027-05-05' }) < .6 * n('2027-05-05', 'stad')); assert.equal(n('2027-05-06', 'stad', { [q]: '2027-05-05' }), n('2027-05-06', 'stad')); }
  assert.ok(n('2027-05-05', 'nene', { yagmur: '2027-05-05' }) > .9 * n('2027-05-05', 'nene')); assert.equal(n('2027-05-05', 'stad', { kar: 1 }), n('2027-05-05', 'stad', { kar: '2027-05-05' }));
});
test('backup: the risks fit the event: snow in winter, rain only in the open air, a match only in the evening', () => {
  const what = (...a) => spare(...a).z.list.map(q => q.tur).join(); assert.equal(what({ cat: 'tiyatro' }, '2027-03-24', 19, 'nene'), 'kar,salon,mac'); assert.equal(what({ cat: 'yemek', dur: 3 }, '2027-05-09', 12.5, 'stad'), 'yagmur,salon'); assert.equal(what({ cat: 'seminer' }, '2027-05-05', 13, 'muhk'), 'salon');
  assert.ok(!what({ cat: 'tiyatro' }, '2027-03-26', 19, 'nene').includes('mac'), 'there is a match already'); assert.ok(!what({ cat: 'tiyatro' }, '2027-03-24', 19, 'nene', { kar: 1 }).includes('kar'), 'the storm is already counted');
});
test('backup: a lost hall is never used that day, a new date keeps the hall, and halls of other clubs stay theirs', () => {
  for (const [cat, date, h, v] of [['muzik', '2027-04-28', 18.5, 'nene'], ['spor', '2027-05-05', 17, 'stad'], ['seminer', '2027-05-05', 13, 'muhk']]) for (const q of spare({ cat }, date, h, v).z.list) for (const w of q.ways) {
    if (q.tur === 'salon' && w.r.date === date) assert.notEqual(w.r.v.id, v); if (w.step === 2) { assert.equal(w.r.v.id, v); const d = E.dayDiff(date, w.r.date); assert.ok(d >= 1 && d <= 7); } else assert.equal(w.r.date, date); assert.equal(w.step === 0, w.r.date === date && w.r.h === h); }
  const a = spare({ cat: 'spor' }, '2027-05-05', 17, 'stad').at('salon').ways[0].r, sc = { camp: [{ id: 'x', ad: 'x', cat: 'tekno', target: 'muh', dur: 2, promo: 'normal', date: a.date, h: a.h, v: a.v.id }] }, b = spare({ cat: 'spor' }, '2027-05-05', 17, 'stad', sc).at('salon').ways[0].r; assert.ok(b.v !== a.v || b.date !== a.date || Math.abs(b.h - a.h) >= 2.5);
});
test('backup: a change is advised only when it clearly beats staying, and a bad day never brings more people', () => {
  for (const a of [[{ cat: 'tiyatro' }, '2027-03-24', 19, 'nene'], [{ cat: 'tiyatro', target: 'muh' }, '2027-03-24', 19, 'nene'], [{ cat: 'yemek', dur: 3, promo: 'guclu' }, '2027-05-09', 12.5, 'stad'], [{ cat: 'muzik' }, '2027-04-28', 18.5, 'nene']]) { const { z } = spare(...a); for (const q of z.list) {
    if (q.stay) assert.ok(q.stay[0] < .95 * z.base[0]); for (const w of q.ways) { assert.ok(w.n[1] <= w.n[0] && w.n[0] <= w.n[2] && w.n[2] <= 1.25 * w.r.v.cap + 1e-6); if (w.go && q.stay) assert.ok(w.ok >= 70 && w.n[0] >= q.stay[0] + 10); } if (q.tur === 'salon') assert.ok(q.stay === null && q.ways.every(w => w.go)); } }
  assert.ok(spare({ cat: 'tiyatro', target: 'muh' }, '2027-03-24', 19, 'nene').at('kar').ways.every(w => !w.go), 'five more people are not worth a new date'); const f = spare({ cat: 'yemek', dur: 3, promo: 'guclu' }, '2027-05-09', 12.5, 'stad').at('yagmur'); assert.equal(f.ways[0].step, 2); assert.ok(f.ways[0].go && f.ways[1].n[0] < f.ways[0].n[0]);
});
test('backup: a new day or hour must be announced again, a new hall need not, and deciding late costs people', () => {
  const o = { ...search('muzik', 'all', '2027-05-03') }, eski = { date: '2027-05-05', h: 18, karar: '2027-05-02' }, n = (date, h, v, q) => E.attend({ ...o, eski: { ...eski, ...q } }, E.day(date), h, V(v)).demand, plain = (date, h, v) => E.attend(o, E.day(date), h, V(v)).demand;
  assert.equal(n('2027-05-05', 18, 'edbk'), plain('2027-05-05', 18, 'edbk')); assert.ok(n('2027-05-05', 17, 'nene') < .95 * plain('2027-05-05', 17, 'nene')); assert.ok(n('2027-05-06', 18, 'nene') > .5 * plain('2027-05-06', 18, 'nene')); assert.ok(n('2027-05-06', 18, 'nene', { karar: '2027-05-05' }) < n('2027-05-06', 18, 'nene'));
  const { z } = spare({ cat: 'muzik', duyuru: '2027-05-04' }, '2027-05-05', 18, 'nene'); assert.ok(z.list.every(q => q.karar === '2027-05-04'), 'nobody decides before the announcement');
});
test('backup: the normal number is the one of the other tabs, and the search leaves the estimates alone', () => {
  const before = JSON.stringify([M.yedek, M.conv, M.haber]), { o, r, z } = spare({ cat: 'muzik' }, '2027-04-28', 18.5, 'nene'), t = E.trustOwn(o, r, [r])[0]; assert.deepEqual(z.base, [t.n, t.low, t.high]); assert.equal(JSON.stringify([M.yedek, M.conv, M.haber]), before);
});

// chance of bad weather
const outside = search('sosyal', 'all', '2027-05-03'), skies = (date, n = 100) => { let bad = 0, snow = 0; for (let k = 1; k <= n; k++) E.world(k, () => { const c = E.day(date); bad += c.rain || c.snow; snow += c.snow; }, {}); return { bad, snow }; };
test('weather: May is the wettest month, cold months bring storms instead of rain, and it comes true in that share of the trials', () => {
  const p = m => E.day(`2027-${m}-15`); for (const m of ['01', '03', '06', '09', '11']) assert.ok(p('05').chance > p(m).chance); assert.ok(p('01').cold && !p('05').cold && p('05').chance > .15 && p('05').chance < .3);
  for (const m of ['05', '10', '01']) { const { bad, snow } = skies(`2027-${m}-15`); assert.ok(Math.abs(bad / 100 - p(m).chance) < .06, `${m}: ${bad}`); assert.equal(snow, m === '01' ? bad : 0); }
  const c = E.day('2027-05-15'); assert.ok(!c.rain && !c.snow && c.risk === c.chance, 'outside the trials nothing is certain'); assert.equal(E.day('2027-05-15', { yagmur: '2027-05-15' }).risk, 0);
});
test('weather: it lowers the bad case and the worth of an open-air place, and hardly touches a hall', () => {
  const at = (h, v) => E.attend(outside, E.day('2027-05-13'), h, V(v), true), a = at(12.5, 'medi'), b = at(12.5, 'nene'), [x] = E.trustOwn(outside, a, [a]), old = M.yagis.gun; let y; M.yagis.gun = old.map(() => 0); try { [y] = E.trustOwn(outside, a, [a]); assert.equal(at(12.5, 'medi').air, 1); } finally { M.yagis.gun = old; }
  assert.ok(a.air < .85 && b.air > .97); assert.ok(x.low < .6 * y.low && x.n < y.n && x.n > .85 * y.n, `${x.low} ${y.low} ${x.n} ${y.n}`);
});
test('weather: an open-air place that is only a little better gives way to a hall, and one that is much better stays', () => {
  const { acik, kapali } = M.iyilik; Object.assign(M.iyilik, { acik: 0, kapali: 0 });       // the first warm days pull the other way: look at the weather alone
  const o = search('sosyal', 'all', '2027-05-03'), old = M.yagis.gun, now = E.planEvent(o).top[0]; let dry; M.yagis.gun = old.map(() => 0); try { dry = E.planEvent(o).top[0]; } finally { M.yagis.gun = old; Object.assign(M.iyilik, { acik, kapali }); } assert.equal(dry.v.open, 1); assert.equal(now.v.open, 0); assert.ok(now.people > .7 * dry.people);
  assert.equal(E.planEvent(outside).top[0].v.open, 1);
});
test('weather: the date tab names the chance as a reason, and the backup plan knows it', () => {
  const r = own('2027-05-13', 12.5, 'medi', { ...outside }); assert.ok(r.why.some(w => w.tur === 'yagis')); const q = spare({ cat: 'sosyal' }, '2027-05-13', 12.5, 'medi').at('yagmur'); assert.equal(q.sans, E.day('2027-05-13').chance); assert.ok(!own('2027-05-13', 12.5, 'nene', { ...outside }).why.some(w => w.tur === 'yagis'));
});

const tell = (o, r, sc) => { let z; for (const q of E.announce(o, r, sc)) if (q) z = q; return z; };
test('announcing: rounds are in the week before, on class days, one after the other, and never before the start', () => {
  const o = ev({ duyuru: '2027-03-20' }), r = at('2027-03-24', 19, 'nene', o), z = tell(o, r); assert.equal(z.list.length, 3);
  for (const q of z.list) { const c = E.day(q.date); assert.ok(q.date >= '2027-03-20' && q.date < '2027-03-24' && c.ders && q.inn > 0 && q.h >= 9 && q.h + M.tur.saat <= 17, `${q.f.id} ${q.date} ${q.h}`); }
  for (const a of z.list) for (const b of z.list) assert.ok(a === b || a.date !== b.date || Math.abs(a.h - b.h) >= M.tur.saat);
  const late = tell(ev({ duyuru: '2027-03-24' }), at('2027-03-24', 19, 'nene', { duyuru: '2027-03-24' })); assert.ok(late.none && !late.list.length && late.others.every(q => q.yok));
});
test('announcing: for a play the small art faculty comes before bigger ones, and a faculty in its midterms is left out for that reason', () => {
  const o = ev(), z = tell(o, at('2027-03-24', 19, 'nene')), ids = z.list.filter(q => q.go).map(q => q.f.id); assert.ok(ids.includes('gsf') && !ids.includes('edb') && !ids.includes('muh'), ids.join());
  assert.equal(z.list.find(q => q.f.id === 'gsf').neden[0].tur, 'ilgi'); assert.equal(z.others.find(q => q.f.id === 'edb').neden[0].tur, 'sinav'); assert.equal(z.others.find(q => q.f.id === 'muh').neden[0].tur, 'ilgi');
});
test('announcing: the advice beats going to the biggest faculties, and its numbers fit together', () => {
  let won = 0, n = 0; for (const [cat, from] of [['tiyatro', '2027-03-01'], ['spor', '2027-03-15'], ['spor', '2027-04-19'], ['kariyer', '2027-04-19'], ['espor', '2027-04-19']]) {
    const o = ev({ cat, from, days: 7 }), z = tell(o, E.planEvent(o).top[0]), go = z.list.filter(q => q.go); if (!go.length) continue;
    assert.ok(Math.abs(go.reduce((a, q) => a + q.n, 0) - z.total) < 1e-6 && z.low <= z.total && z.total <= z.high && z.hours === go.length * M.tur.gorevli * M.tur.saat); assert.ok(go.every(q => q.ok >= M.stant.guven * z.kez && q.n > 0));
    assert.ok(z.boards.length && z.boards.every(b => b.pay > .02 && b.pay <= 1)); if (z.big) { n++; if (z.big.ok > 50) won++; }
  }
  assert.ok(n >= 3 && won === n, `${won} of ${n}`);
});
test('announcing: a full hall needs no rounds, and an engineering event names departments', () => {
  const o = ev({ cat: 'muzik', promo: 'guclu' }), full = tell(o, at('2027-05-05', 19, 'nene', o)); assert.ok(full.full && !full.list.some(q => q.go) && full.total === 0);
  const e = ev({ cat: 'tekno', target: 'muh' }), z = tell(e, at('2027-03-03', 17.5, 'muhk', e)); assert.deepEqual([z.list.map(q => q.f.id), z.others], [['muh'], []]);
  const all = tell(ev({ cat: 'kariyer' }), at('2027-04-14', 13, 'muhk', { cat: 'kariyer' })).list.find(q => q.f.id === 'muh'); assert.ok(all.ilk.length && all.ilk.every(d => E.segs.some(s => s.dept === d)));
});
test('announcing: the same question has the same answer, and the estimates stay as they were', () => {
  const o = ev(), r = at('2027-03-24', 19, 'nene'), key = z => JSON.stringify([z.total, z.list.map(q => [q.f.id, q.n, q.date, q.h]), z.boards]), before = JSON.stringify(M), a = key(tell(o, r)); assert.equal(key(tell(o, r)), a); assert.equal(JSON.stringify(M), before);
});

const booth = (date, o, sc) => { let z; for (const q of E.safeStand({ date, cat: 'sosyal', target: 'all', staff: 3, ...o }, sc)) if (q) z = q; return z; };
test('stand day: the numbers fit together, and helpers stand only where they are worth it in most trials', () => {
  for (const [d, o] of [['2027-03-17'], ['2027-05-05', { cat: 'yemek', staff: 2 }], ['2027-04-14', { cat: 'tekno', target: 'muh' }], ['2027-05-26', { cat: 'muzik', staff: 4 }]]) {
    const z = booth(d, o); assert.ok(Math.abs(z.shifts.reduce((a, s) => a + s.got, 0) - z.total) < 1e-6 && z.low <= z.total && z.total <= z.high, d); assert.equal(z.posts.reduce((a, q) => a + q[2] / 2, 0), z.hours);
    for (const s of z.shifts) { if (s.m === 'acik') assert.ok(s.ok >= M.stant.guven * M.sapma.kez && s.p >= 1 && s.p <= (o?.staff || 3), `${d} ${s.from}`); if (s.m !== 'kapali') assert.ok(s.from >= 8 && s.to <= 21); }
  }
  const z = booth('2027-02-03'); assert.ok(!z.hours && !z.total && !z.sure && !z.bad, 'the semester break');
});
test('stand day: the promised contacts are the middle of trials that neither chose nor judged the plan', () => {
  const o = { date: '2027-05-13', cat: 'spor', target: 'all', staff: 4 }, z = booth(o.date, o), all = [];
  for (let k = 141; k <= 200; k++) E.world(k, () => { const q = E.planStand(o); all.push(z.posts.reduce((a, [s, i, p]) => { const n = q.cont(i, s), talk = Math.min(n, p * M.stant.konus); return a + talk + (n - talk) * M.stant.brosur; }, 0)); });
  all.sort((a, b) => a - b); assert.ok(Math.abs(z.total / all[30] - 1) < .1, `${z.total} ${all[30]}`);
});
test('stand day: bad weather has its own plan, snow in the cold months and rain later, and a storm that is there has none', () => {
  const a = booth('2027-03-17'), b = booth('2027-05-05', { cat: 'yemek', staff: 2 }); assert.deepEqual([a.bad.tur, b.bad.tur], ['kar', 'yagmur']); assert.equal(b.bad.sans, E.day('2027-05-05').chance);
  for (const z of [a, b]) { assert.ok(z.bad.n < z.total && z.bad.left <= z.bad.n + 1e-9); for (const [x, y] of z.bad.keep) assert.ok(z.shifts.some(s => s.m === 'acik' && s.from === x && s.to === y)); assert.equal(z.bad.whole, z.bad.keep.length === z.shifts.filter(s => s.m === 'acik').length); }
  const storm = booth('2027-03-17', {}, { kar: 1 }); assert.ok(!storm.bad && storm.total < .7 * a.total);
});
test('stand day: another day is named only when it is clearly better', () => {
  const l = ['2027-03-20', '2027-03-22', '2027-03-23', '2027-03-24'].map(d => booth(d)), b = E.betterDay(l, l[0]); assert.ok(b && b.day !== l[0] && b.ok >= 70 && b.more > 100); assert.equal(E.betterDay(l, b.day), null); assert.equal(E.betterDay([l[0]], l[0]), null);
});
test('stand day: the same question has the same answer, and the estimates stay as they were', () => {
  const before = JSON.stringify(M), key = z => JSON.stringify([z.total, z.shifts, z.bad]); assert.equal(key(booth('2027-03-17')), key(booth('2027-03-17'))); assert.equal(JSON.stringify(M), before);
});

// --- calculations off the page: a second engine stands for the worker, and everything between the two is copied as postMessage does
await import('../pool.js');
const J = createJobs(M, E), E2 = createEngine(M, CAMPUS_MAP), J2 = createJobs(M, E2), finish = g => { let x; do x = g.next(); while (!x.done); return x.value; };
const plainly = v => JSON.stringify(v, (k, x) => typeof x === 'function' || k === 'F' ? undefined : ArrayBuffer.isView(x) ? [...x] : x);
const away = (name, args) => J.open(structuredClone(J2.pack(finish(J2.steps(name, J2.open(structuredClone(J.pack(args)))))))), here = (name, args) => finish(J.steps(name, args));
test('pool: a job gives the same answer off the page as on it', () => {
  const sc = { camp: [{ id: 'k', ad: 'k', cat: 'muzik', target: 'all', dur: 2, promo: 'normal', date: '2027-03-18', h: 18, v: 'nene' }] }, o = ev({ cat: 'seminer', target: 'edb', dur: 1.5, days: 7, duyuru: '2027-03-08' }), a = here('event', [o, sc]), r = a.p.top[0], R = { rivals: a.p.rivals };
  const z = away('event', [o, sc]); assert.equal(plainly(z), plainly(a)); assert.equal(z.list[0], z.p.top[0]);      // what was one object stays one
  for (const [name, args] of [['trustEvent', [o, r, R, sc]], ['askFirst', [o, r, R, sc]], ['lengths', [o, r, o, sc]], ['backup', [o, r, sc]], ['announce', [o, r, sc]], ['safeStand', [{ date: '2027-03-17', cat: 'sosyal', target: 'all', staff: 3 }, {}]]]) assert.equal(plainly(away(name, args)), plainly(here(name, args)), name);
});
test('pool: places, faculties and days come back as the page knows them', () => {
  const sc = { camp: [] }, z = away('own', [ev(), { date: '2027-03-19', h: 19, v: V('nene') }, sc]), { A, T } = z; assert.equal(A.x.v, V('nene')); assert.equal(typeof A.x.c.temp, 'function'); assert.equal(A.x.c.date, '2027-03-19');
  assert.equal(A.days[0].c.date, A.days[0].date); assert.equal(T.length, J.shown(A).list.length);
  assert.equal(plainly(z), plainly(here('own', [ev(), { date: '2027-03-19', h: 19, v: V('nene') }, sc])));
});
test('pool: a shared week and its trials survive the way there and back', () => {
  const clubs = M.clubs.slice(0, 3), W = here('planWeek', [clubs, '2027-05-03', 7, {}, null]), W2 = away('planWeek', [clubs, '2027-05-03', 7, {}, null]); assert.equal(plainly(W2), plainly(W)); assert.equal(plainly(away('trustWeek', [W2])), plainly(here('trustWeek', [W])));
});
test('pool: the worker hears of everything the organiser changes', () => {
  const was = J.state(), stop = M.stops[0], o = ev({ days: 3 }), base = plainly(here('event', [o, {}]));
  try {
    M.types.sanatci.ilgi.tiyatro = 30; stop.lat += .002; E.setPlace(stop.id, stop); M.external = M.external.map(e => ({ ...e, on: false })); M.vize.hafta = { ...M.vize.hafta, edb: ['2027-03-15'] }; M.vize.kesin = { edb: [true] }; E.tellHours([{ fac: 'edb', dur: 2, now: [3, 13], than: [[2, 13]] }]); E.resetFlow();
    const text = J.state(), direct = plainly(here('event', [o, {}])); assert.notEqual(direct, base); J.setState(was); assert.equal(J.state(), was); assert.equal(plainly(here('event', [o, {}])), base); J.setState(text); assert.equal(plainly(here('event', [o, {}])), direct);
  } finally { J.setState(was); E2.resetFlow(); }
  assert.equal(plainly(here('event', [o, {}])), base);
});
test('pool: without workers the page does the jobs in order, remembers answers and drops what nobody waits for', async () => {
  const P = createPool(J, 'none.js', 2), seen = [], o = { date: '2027-03-17', cat: 'sosyal', target: 'all', staff: 2 }; assert.equal(P.on, false);
  P.run('planStand', [o], 'old').then(() => seen.push('old')); P.fresh('old'); P.run('planStand', [{ ...o, staff: 3 }]).then(() => seen.push('a')); const b = await P.run('planStand', [{ ...o, staff: 1 }]); seen.push('b'); assert.deepEqual(seen, ['a', 'b']);
  assert.equal(await P.run('planStand', [{ ...o, staff: 1 }]), b); assert.equal(P.done, 2);
});
test('pool: jobs go to idle workers, a stopped job is never answered, and broken workers leave the work to the page', async () => {
  const made = [], old = [globalThis.Worker, globalThis.location]; let broken = false;
  globalThis.Worker = class { constructor() { this.got = []; made.push(this); setTimeout(() => this.onmessage({ data: { up: 1 } })); } postMessage(m) { this.got.push(m); if (m.stop) return setTimeout(() => this.onmessage({ data: { id: m.stop, stopped: 1 } })); if (!m.hold && m.name !== 'askFirst') setTimeout(() => broken ? this.onerror() : this.onmessage({ data: { id: m.id, z: J2.pack(finish(J2.steps(m.name, J2.open(m.args)))) } })); } terminate() {} };
  try {
    const P = createPool(J, 'x.js', 2), o = { date: '2027-03-17', cat: 'sosyal', target: 'all', staff: 2 }, q = d => ({ ...o, date: d }); assert.equal(P.on, true); let late = 0;
    P.run('askFirst', [ev(), null, { rivals: [] }], 'check').then(() => late++); const l = await Promise.all(['2027-03-17', '2027-03-18', '2027-03-22'].map(d => P.run('planStand', [q(d)]))); assert.deepEqual(l.map(z => z.c.date), ['2027-03-17', '2027-03-18', '2027-03-22']); assert.equal(made.length, 2);
    P.fresh('check'); await new Promise(r => setTimeout(r, 20)); assert.ok(made.some(w => w.got.some(m => m.stop))); assert.equal(late, 0); assert.ok(made[1].got[0].state && made[1].got[1].state === null);       // what did not change is not sent twice
    broken = true; const z = await P.run('planStand', [q('2027-03-24')]); assert.equal(z.c.date, '2027-03-24'); assert.equal(P.on, false);
  } finally { if (old[0]) globalThis.Worker = old[0]; else delete globalThis.Worker; }
});
test('time to announce: the answer does not depend on what was asked before', () => {
  const o = ev({ duyuru: '2027-03-08' }), v = V('nene'), ask = first => { E.resetFlow(); if (first) E.heard(o, '2027-03-18'); return E.world(7, () => E.attend(o, E.day('2027-03-18'), 19, v).people); }; assert.equal(ask(false), ask(true));
});

// the other faculties: sizes, years of study and made-up weeks
test('schools: the sizes add up to the students who are really there, and every year of study has its classes', () => {
  const n = M.faculties.reduce((a, f) => a + f.n, 0), years = f => new Set(E.segs.filter(s => s.fac.id === f).map(s => s.year)).size; assert.ok(n > 38000 && n < 46000, String(n)); assert.ok(Math.abs(E.segs.reduce((a, s) => a + s.n, 0) - n) < 1);
  for (const [f, y] of [['tip', 6], ['vet', 5], ['iib', 4], ['shm', 2]]) assert.equal(years(f), y, f);
  for (const f of M.faculties) { assert.ok(Math.abs(E.segs.filter(s => s.fac === f).reduce((a, s) => a + s.n, 0) - f.n) < 1e-6, f.ad); for (const k of ['vize', 'odev']) assert.ok(M[k].hafta[f.id]?.length, `${k} ${f.id}`); assert.ok(f.id === 'muh' || M.ders.hafta[f.id].length === (f.yil || 4), f.ad); }
});
test('schools: a made-up week fits the subject and stays near the published ones of engineering', () => {
  const week = f => { const l = E.classYears(f, 'bahar'), n = l.reduce((a, q) => a + q.n, 0); return l.reduce((a, q) => a + q.n * q.here, 0) / n; }, real = week('muh'); assert.ok(week('tip') > 1.3 * real && week('hem') > 1.2 * real);
  for (const f of ['iib', 'edb', 'egt', 'huk', 'ila', 'tur']) assert.ok(Math.abs(week(f) - real) < .2 * real, `${f}: ${week(f)} against ${real}`);
  assert.ok(E.classYears('egt', 'bahar').at(-1).away > 2, 'the last year teaches in schools'); assert.equal(E.classYears('iib', 'bahar').reduce((a, q) => a + q.away, 0), 0);
  for (const s of E.segs) if (!s.plan.bahar.real) for (const d of [0, 1, 2, 3, 4]) { const { week: w, online: o } = s.plan.bahar; assert.ok(!(w[d].length && o[d].length)); for (const [a, b] of [...w[d], ...o[d]]) assert.ok(a >= 8 && b <= 17 && a < b, s.key); }
});
test('schools: the kinds of day stay the same in every trial, only their order and hours change', () => {
  const S = E.segs.filter(s => s.key.startsWith('hem/') && s.year === 4), hours = p => p.bahar.week.flat().reduce((a, [b, e]) => a + e - b, 0), seen = new Set(), n = []; for (let k = 1; k <= 60; k++) E.world(k, () => { for (const s of S) { seen.add(JSON.stringify(s.plan.bahar.week)); n.push(hours(s.plan)); assert.ok(s.plan.bahar.week.every(d => d.length)); } });
  assert.ok(seen.size > 100); assert.ok(Math.min(...n) > 28 && Math.max(...n) < 38, `${Math.min(...n)} to ${Math.max(...n)}`);
});
test('schools: a published timetable of another faculty replaces the made-up ones, in the trials too, and nothing else changes', () => {
  const row = (dept, year, h) => ({ fac: 'huk', dept, year, prog: 'day', term: 'bahar', donem: '2025-2026', week: Array(5).fill([[h, h + 2]]), online: Array(5).fill([]) }), F = createEngine(M, CAMPUS_MAP, [...TIMETABLE, row('Hukuk A', 1, 9), row('Hukuk B', 1, 14), { ...row('Kimya', 1, 20), fac: 'fen' }]);
  const first = F.segs.filter(s => s.fac.id === 'huk' && s.year === 1); assert.deepEqual(first.map(s => s.plan.bahar.week[0][0][0]), [9, 14, 9]); assert.ok(first.every(s => s.plan.bahar.real)); F.world(3, () => assert.equal(first[0].plan.bahar.week[0][0][0], 9));
  const rest = X => JSON.stringify(X.segs.filter(s => !(s.year === 1 && ['huk', 'fen'].includes(s.fac.id))).map(s => [s.key, s.n, s.plan])); assert.equal(rest(F), rest(E));
  assert.ok(F.classLoad('huk', 'bahar')[0].find(q => q.h === 9).here > .6); assert.ok(E.classLoad('huk', 'bahar').flat().some(q => q.here > .4)); assert.ok(E.classLoad('all', 'bahar').flat().some(q => q.online > 0));
});
