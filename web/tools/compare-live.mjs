// The same day in the old and the new live campus: every number and sentence must be the same, at every hour and with every place and student opened.
//   npm run build, npx vite preview --port 5293 --strictPort, then: npm run compare:live
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:5293', HOURS = [7.25, 7.75, 8.8, 9.9, 12.1, 12.8, 15.1, 17.2, 18.75, 19.5, 21, 23.5];
const CASES = {
  'normal day': {}, 'concert in town': { ldate: '2027-03-19' }, 'snow storm': { lkar: true }, 'midterm week': { ldate: '2027-03-30' }, 'holiday': { ldate: '2027-03-09' }, 'festival': { ldate: '2027-05-26' },
  'week of the clubs': { ldate: '2027-05-05', lcat: '' }, 'clubs and an event': { ldate: '2027-05-06', lcat: 'kariyer', lv: 'muhk', lh: 14 }, 'one faculty': { lwho: 'f:muh' }, 'one type': { lwho: 't:sosyal', lcat: 'sosyal', lv: 'bess', lh: 17 },
  'stadium': { ldate: '2027-05-22', lcat: 'muzik', lv: 'kkar', lh: 20 }, 'hall not free': { ldate: '2027-05-05', lcat: 'spor', lv: 'nene', lh: 10 }, 'Ramadan': { ldate: '2027-03-02', lh: 18 }, 'exam weeks': { ldate: '2027-06-09', lcat: '' }, 'weekend': { ldate: '2027-04-10', lcat: 'spor', lv: 'bess', lh: 15 }, 'only engineers': { lcat: 'seminer', lv: 'muhk', lh: 10.5, lopt: { target: 'muh', dur: 1.5 } },
};
const PLACES = ['muh', 'yemek', 'kutup', 'kiz', 'edb'];

const read = () => {
  const text = id => (document.getElementById(id)?.textContent || '').replace(/\s+/g, ' ').trim(), r = {};
  for (const id of ['lTitle', 'lSub', 'lNote', 'n-ders', 'n-ara', 'n-ev', 'n-etkinlik', 'lOut', 'lv', 'lh', 'lcat', 'lwho']) r[id] = text(id); r.lMoments = text('lMoments').replace(/\s/g, ''); r.when = [...document.querySelectorAll('#lMoments [data-t]')].map(b => b.dataset.t).join();
  r.days = [...document.querySelectorAll('#lDays button')].map(b => b.textContent + b.getAttribute('aria-pressed')).join(); r.form = ['ldate', 'lwho', 'lcat', 'lh', 'lv'].map(k => document.getElementById(k).value + document.getElementById(k).disabled).join() + document.getElementById('lkar').checked;
  if (!document.getElementById('lCard').hidden) { r.lName = text('lName'); r.lBody = text('lBody').replace(/Bu (nokta|grup)/, 'Bu').replace(/\s/g, ''); r.bars = [...document.querySelectorAll('#lBody i')].map(i => (+i.style.width.replace('%', '')).toFixed(1)).join(); } return r;
};
const at = async (p, t) => { await p.evaluate(t => { const r = document.getElementById('lTime'); r.value = Math.round(t * 60); r.dispatchEvent(new Event('input')); }, t); return p.evaluate(read); };
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); let bad = 0, seen = 0; const began = Date.now(), jobs = Object.entries(CASES);

const one = async ([name, choice]) => {
  const pages = []; for (const path of ['/old/index.html#canli', '/#canli']) { const c = await browser.newContext({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log(`${name}: ERROR ${e?.message}`); }); if (path.startsWith('/old')) await p.route('**/old/app.js', async r => { const a = await r.fetch(), t = await a.text(); await r.fulfill({ response: a, body: t.replace('const sayLive = () => {', 'globalThis.pickOld = p => { spot = p; who = null; sayLive(); }; globalThis.insideOld = seenIn; const sayLive = () => {') }); });          // the only change: a way to choose a place without the mouse
    await p.addInitScript(s => { if (!localStorage.length) { localStorage.setItem('kampus-nabzi-1', s); localStorage.setItem('kampus-nabzi-harita', '1'); } }, JSON.stringify({ wver: 2, ...choice })); await p.goto(BASE + path); pages.push(p); }
  await Promise.all(pages.map(p => p.waitForFunction(() => /yolda/.test(document.getElementById('lTitle')?.textContent) && !document.querySelector('.live[aria-busy]'), null, { timeout: 40000 }))); await pages[0].waitForTimeout(300);
  const same = (a, b, where) => { const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])], wrong = keys.filter(k => a[k] !== b[k]); seen += keys.length; bad += wrong.length; for (const k of wrong.slice(0, 3)) console.log(`   DIFFERENT ${name}, ${where}, ${k}\n     old: ${String(a[k]).slice(0, 200)}\n     new: ${String(b[k]).slice(0, 200)}`); return wrong.length; };
  let wrong = 0; for (const t of HOURS) wrong += same(...await Promise.all(pages.map(p => at(p, t))), `at ${t}`);
  // the numbers on the picture, once it has come to rest
  for (const t of [9.9, 12.8, 19.6]) {
    await Promise.all(pages.map(p => at(p, t))); let a, b;
    for (let again = 0; again < 8; again++) {          // a busy computer draws the numbers late, which is not a difference: read again before saying so
      await pages[1].waitForTimeout(500);
      b = await pages[1].evaluate(() => Object.fromEntries([...document.querySelectorAll('#lNames button')].map(e => [e.dataset.place, e.classList.contains('event') ? /: ([\d.]+)$/.exec(e.textContent)?.[1] || '' : e.lastElementChild.textContent])));
      a = await pages[0].evaluate(l => Object.fromEntries(l.map(p => [p, insideOld(p) ? Math.round(insideOld(p)).toLocaleString('tr-TR') : ''])), Object.keys(b));
      if (Object.keys(b).every(k => a[k] === b[k])) break;
    }
    wrong += same(a, b, `names at ${t}`);
  }
  // places: the old page is asked through its own variables, the new one through its names
  const events = await pages[1].evaluate(() => [...document.querySelectorAll('#lNames .event')].map(e => e.dataset.place));
  for (const place of [...PLACES, ...events]) { await pages[0].evaluate(p => pickOld(p), place); await pages[1].evaluate(p => document.querySelector(`#lNames [data-place="${p}"]`).click(), place); for (const t of [8.8, 12.8, 19.5]) wrong += same(...await Promise.all(pages.map(p => at(p, t))), `${place} at ${t}`); }
  // students: the same draw of the dice on both sides
  for (const dice of [.13, .57, .88]) { for (const p of pages) await p.evaluate(d => { const real = Math.random; Math.random = () => d; document.getElementById('lAny').click(); Math.random = real; }, dice); wrong += same(...await Promise.all(pages.map(p => p.evaluate(read))), `student ${dice}`); for (const t of [10, 14, 20]) wrong += same(...await Promise.all(pages.map(p => at(p, t))), `student ${dice} at ${t}`); }
  // a moment is pressed, then the storm, then another example day
  for (const p of pages) { await p.evaluate(() => document.getElementById('lShut').click()); await p.evaluate(() => document.querySelector('#lMoments [data-t]')?.click()); } wrong += same(...await Promise.all(pages.map(p => p.evaluate(read))), 'a moment');
  for (const p of pages) await p.evaluate(() => document.querySelector('#lDays [data-i="2"]').click()); await Promise.all(pages.map(p => p.waitForFunction(() => document.querySelector('#lDays [data-i="2"]').getAttribute('aria-pressed') === 'true' && !document.querySelector('.live[aria-busy]'), null, { timeout: 30000 }))); await pages[0].waitForTimeout(400); wrong += same(...await Promise.all(pages.map(p => at(p, 12.8))), 'another day');
  console.log(`${wrong ? 'DIFFERENT' : 'same     '} ${name}: ${(await pages[1].evaluate(() => document.getElementById('lTitle').textContent))}`); for (const p of pages) await p.context().close();
};
await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { for (let j; (j = jobs.shift());) await one(j).catch(e => { bad++; console.log(j[0], 'FAILED', e.message.split('\n')[0]); }); }));
await browser.close(); console.log(`${seen} values compared, ${bad} different, ${Math.round((Date.now() - began) / 1000)} s`); process.exit(bad ? 1 : 0);
