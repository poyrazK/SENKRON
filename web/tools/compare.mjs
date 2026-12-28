// The same choices go through the old and the new date page, and every sentence, number and button must be the same.
//   npm run build, npx vite preview --port 5293 --strictPort, then: npm run compare
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:5293';
const base = { qcat: 'tiyatro', qtarget: 'all', qdur: 2, qdate: '2027-03-19', qh: 19, qv: 'nene' };
const CASES = {
  'example': {}, 'good hour': { qdate: '2027-03-18' }, 'midday lecture': { qcat: 'seminer', qv: 'muhk', qtarget: 'muh', qdate: '2027-03-23', qh: 10.5, qdur: 1.5 },
  'one department': { qcat: 'tekno', qv: 'muhk', qtarget: 'muh:Bilgisayar', qdate: '2027-04-07', qh: 13 }, 'open air': { qcat: 'sosyal', qv: 'kutm', qdate: '2027-05-20', qh: 12, qdur: 3 },
  'open air in winter': { qcat: 'yemek', qv: 'medi', qdate: '2027-02-24', qh: 12, qdur: 1 }, 'stadium': { qcat: 'muzik', qv: 'kkar', qdate: '2027-05-22', qh: 20 },
  'week of the clubs': { qcat: 'muzik', qv: 'nene', qdate: '2027-05-05', qh: 19 }, 'clubs, engineering': { qcat: 'kariyer', qv: 'muhk', qtarget: 'muh', qdate: '2027-05-06', qh: 14 },
  'short notice': { qcat: 'sinema', qv: 'cine', qdate: '2027-02-23', qh: 18, duyuru: '2027-02-20' }, 'before the notice': { duyuru: '2027-04-01' }, 'exam weeks': { qcat: 'espor', qv: 'bowl', qdate: '2027-06-09', qh: 17 },
  'holiday': { qcat: 'sosyal', qv: 'bess', qdate: '2027-05-18', qh: 16, qcat2: '' }, 'weekend': { qcat: 'spor', qv: 'bess', qdate: '2027-04-10', qh: 15 }, 'Ramadan': { qdate: '2027-03-02', qh: 18, qv: 'nene' }, 'one faculty': { qcat: 'sosyal', qtarget: 'tip', qv: 'tipa', qdate: '2027-04-14', qh: 17 },
  'too few people': { qtarget: 'muh:Makine', qv: 'gsfs', qdate: '2027-03-25' }, 'hall too big': { qcat: 'kariyer', qtarget: 'muh:Bilgisayar', qv: 'muhk', qdate: '2027-04-07', qh: 15 }, 'few in a big hall': { qtarget: 'muh:Makine', qdate: '2027-03-25' },
};
const PRESS = { 'example': ['[data-answer]', '[data-len]'], 'one faculty': ['[data-use]'], 'too few people': ['[data-wide]'], 'hall too big': ['[data-use]'], 'few in a big hall': ['[data-wide]'], 'midday lecture': ['[data-use]', '[data-len]'], 'clubs, engineering': ['[data-len]'], 'week of the clubs': ['[data-use]'], 'weekend': ['[data-use]'] };

const read = () => {
  const parts = {}, add = (k, t) => { parts[k] = (parts[k] || '') + t; }; let at = 'top';
  const walk = el => { for (const n of el.childNodes) {
    if (n.nodeType === 3) add(at, n.data); else if (n.nodeType !== 1 || n.hidden || n.matches('.key, .hall, [data-extra]')) continue;
    else if (/^(Ortak haftadaki|Listeyi aç$)/.test(n.textContent.trim())) add('the note about the clubs', n.textContent);          // it follows the last section, whichever that is
    else if (n.tagName === 'H3') { at = n.textContent.trim(); add(at, ''); } else walk(n);
  } };
  const out = document.getElementById('qOut'); walk(out);
  for (const k in parts) parts[k] = parts[k].replace(/\s+/g, '');
  parts['the title'] = document.getElementById('qTitle').textContent;
  parts['what the buttons do'] = [...out.querySelectorAll('[data-use],[data-plan],[data-live],[data-len],[data-answer],[data-two],[data-wide]')].filter(b => !b.closest('[hidden]')).map(b => JSON.stringify({ ...b.dataset, n: undefined, key: undefined }) + (b.title || '')).sort().join('\n');
  const { tab, slots, ...S } = JSON.parse(localStorage.getItem('kampus-nabzi-1')); parts['what is saved'] = JSON.stringify(Object.fromEntries(Object.entries(S).sort()));
  return parts;
};
const settled = async p => {
  await p.waitForFunction(() => { const t = document.getElementById('qTitle')?.textContent, o = document.getElementById('qOut'); return t && t !== 'Hesaplanıyor' && !o.querySelector('[aria-busy=true]') && o.getAttribute('aria-busy') !== 'true' && !/deneniyor/.test(o.textContent); }, null, { timeout: 25000 });
  let last = '', same = 0; while (same < 3) { await p.waitForTimeout(250); const now = await p.evaluate(() => document.getElementById('qOut').innerHTML.length + document.getElementById('qTitle').textContent); same = now === last ? same + 1 : 0; last = now; }          // the last checks can still add a section
};

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); let bad = 0, seen = 0; const began = Date.now(), only = process.argv.slice(2), jobs = Object.entries(CASES).filter(([name]) => !only.length || only.includes(name));
const one = async ([name, choice]) => {
  const state = JSON.stringify({ ...base, wver: 2, ...choice }), pages = [];
  for (const path of ['/old/index.html#tarih', `/?look=${process.env.LOOK || 'a'}#tarih`]) { const c = await browser.newContext({ viewport: { width: 1200, height: 900 } }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log(`${name}: ERROR ${e.message}`); }); await p.goto(BASE + '/kaynak-yok').catch(() => {}); await p.evaluate(s => localStorage.setItem('kampus-nabzi-1', s), state); await p.goto(BASE + path); pages.push(p); }
  for (const press of ['', ...(PRESS[name] || [])]) {
    if (press) {
      const keys = await Promise.all(pages.map(p => p.evaluate(sel => { const l = [...document.querySelectorAll('#qOut ' + sel)].map(b => b.dataset.use || b.dataset.len || b.dataset.answer || b.dataset.wide).sort(); return l[1] || l[0] || null; }, press)));
      if (keys[0] !== keys[1] || !keys[0]) { bad++; console.log(`DIFFERENT ${name}: ${press} old ${keys[0]} new ${keys[1]}`); break; }
      for (const p of pages) { await p.evaluate(([sel, key]) => [...document.querySelectorAll('#qOut ' + sel)].find(b => [b.dataset.use, b.dataset.len, b.dataset.answer, b.dataset.wide].includes(key)).click(), [press, keys[0]]); await p.waitForTimeout(60); }
    }
    await Promise.all(pages.map(settled)); const step = name + (press ? ` then ${press}` : ''); let a, b, wrong, keys;
    for (let again = 0; again < 4; again++) {          // a late section is not a difference: read again before saying so
      [a, b] = await Promise.all(pages.map(p => p.evaluate(read))); keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]; wrong = keys.filter(k => a[k] !== b[k]); if (!wrong.length) break; await pages[0].waitForTimeout(2500);
    }
    seen += keys.length;
    console.log(`${wrong.length ? 'DIFFERENT' : 'same     '} ${step}: ${b['the title']} (${Object.keys(b).length} parts)`); bad += wrong.length;
    for (const k of wrong) { const x = a[k] ?? '(missing)', y = b[k] ?? '(missing)'; let i = 0; while (i < x.length && x[i] === y[i]) i++; console.log(`   ${k}\n     old: ${x.slice(Math.max(0, i - 40), i + 90)}\n     new: ${y.slice(Math.max(0, i - 40), i + 90)}`); }
  }
  for (const p of pages) await p.context().close();
};
await Promise.all(Array.from({ length: +(process.env.JOBS || 5) }, async () => { for (let j; (j = jobs.shift());) await one(j).catch(e => { bad++; console.log(j[0], 'FAILED', e.message.split('\n')[0]); }); }));
await browser.close(); console.log(`${seen} parts compared, ${bad} different, ${Math.round((Date.now() - began) / 1000)} s`); process.exit(bad ? 1 : 0);
