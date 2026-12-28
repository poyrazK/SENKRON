// The other tools, old page against new page: the same saved choices, the same presses, and every word, number, button and saved value must be the same.
//   npm run build, npx vite preview --port 5293 --strictPort, then: npm run compare:tools [etkinlik|stant|hafta|dersler|ogrenci|takvim|plan ...]
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:5293', only = process.argv.slice(2);
const click = (sel, i = 0) => ['click', sel, i], set = (sel, v) => ['set', sel, v];
const ev = { cat: 'tiyatro', target: 'all', dur: 2, env: 'any', promo: 'normal', from: '2027-03-15', days: 14 }, sheet = { o: { cat: 'tiyatro', target: 'all', dur: 2, env: 'any', promo: 'normal' }, date: '2027-03-25', h: 18.5, v: 'nene', kar: false, back: 'etkinlik' };
const plan = (o, rest, names = {}) => ({ sheet: { ...sheet, ...rest, o: { ...sheet.o, ...o } }, pname: '', porg: '', ...names });
const CASES = [
  ['etkinlik', 'example', ev, [click('#picks button', 1), click('#grid button', 90), click('[data-theme2]')]],
  ['etkinlik', 'one faculty', { ...ev, cat: 'sosyal', target: 'tip', from: '2027-04-05' }, [click('[data-len]'), click('[data-promo]')]],
  ['etkinlik', 'one department', { ...ev, cat: 'tekno', target: 'muh:Bilgisayar', from: '2027-04-05', dur: 1.5 }, [click('[data-toplan]')]],
  ['etkinlik', 'questions', { ...ev, cat: 'kariyer', target: 'tip', env: 'in', from: '2027-04-19' }, [click('[data-answer]', 1)]],
  ['etkinlik', 'two sessions', { ...ev, cat: 'muzik', from: '2027-04-05', promo: 'guclu' }, [click('[data-two]')]],
  ['etkinlik', 'higher number', { ...ev, cat: 'yemek', env: 'out', from: '2027-04-05', promo: 'guclu' }, [click('[data-high]')]],
  ['etkinlik', 'too few people', { ...ev, target: 'muh:Makine', from: '2027-04-05' }, [click('[data-wide]')]],
  ['etkinlik', 'open air', { ...ev, cat: 'yemek', env: 'out', from: '2027-05-03', dur: 3 }, [click('#picks button', 2)]],
  ['etkinlik', 'snow, ticket', { ...ev, cat: 'sinema', from: '2027-02-15', kar: true, paid: true }, [click('#grid button', 40)]],
  ['etkinlik', 'credit', { ...ev, cat: 'seminer', target: 'muh', credit: 'muh', from: '2027-04-19', days: 7 }, [set('#cat2', 'kariyer'), set('#duyuru', '2027-04-15')]],
  ['etkinlik', 'nothing fits', { ...ev, cat: 'spor', env: 'in', from: '2027-05-16', days: 7, duyuru: '2027-06-01' }, []],
  ['etkinlik', 'match', { ...ev, cat: 'espor', from: '2027-03-22', days: 28 }, [click('[data-tolive]')]],
  ['stant', 'example', { sdate: '2027-03-17', scat: 'sosyal', starget: 'all', staff: 3, hour: 10 }, [set('#hour', 14), click('[data-day]', 1), set('#staff', 1)]],
  ['stant', 'one faculty', { sdate: '2027-04-13', scat: 'tekno', starget: 'muh', staff: 2 }, [set('#starget', 'edb')]],
  ['stant', 'weekend', { sdate: '2027-04-10', scat: 'spor', starget: 'all', staff: 4 }, []],
  ['stant', 'Ramadan, food', { sdate: '2027-03-02', scat: 'yemek', starget: 'all', staff: 3 }, []],
  ['stant', 'snow', { sdate: '2027-02-24', scat: 'muzik', starget: 'all', staff: 3, skar: true }, [click('#skar')]],
  ['stant', 'holiday', { sdate: '2027-05-18', scat: 'sosyal', starget: 'all', staff: 3 }, []],
  ['stant', 'festival', { sdate: '2027-05-26', scat: 'sosyal', starget: 'all', staff: 3 }, []],
  ['hafta', 'example', {}, [click('[data-view=solo]'), set('#wstaff', 4), click('[data-pin]', 1), click('[data-view=joint]'), click('[data-del]', 2)]],
  ['hafta', 'length', {}, [click('#wLens [data-len]'), click('#wLens [data-undo]'), set('#wAd', 'Satranç <b>turnuvası</b>'), set('#wCat', 'espor'), set('#wDur', '3'), click('#wAdd .btn'), click('#wReset')]],
  ['hafta', 'match week', { wfrom: '2027-03-22' }, [set('#wfrom', '2027-04-19')]],
  ['hafta', 'festival', { wfrom: '2027-05-24', wview: 'solo' }, []],
  ['hafta', 'empty list', { clubs: [] }, [click('#wAdd .btn')]],
  ['dersler', 'example', {}, [set('#dterm', 'guz'), set('#dtarget', 'muh:Bilgisayar'), set('#dtarget', 'muh:Yapay Zeka ve Veri'), set('#dterm', 'bahar'), set('#dtarget', 'muh:Makine')]],
  ['dersler', 'other schools', {}, [set('#dtarget', 'all'), set('#dtarget', 'huk'), set('#dtarget', 'egt'), set('#dterm', 'guz'), set('#dtarget', 'shm')]],
  ['ogrenci', 'example', {}, [set('#types input', 77), ['set', '#types input', 130, 23], ['set', '#types input', '', 40]]],
  ['takvim', 'example', { bos: [{ fac: 'edb', dur: 2, now: [2, 14], than: [[1, 10], [3, 15.5]] }] }, [click('#events [data-ok]'), set('#events [data-day]', '2027-02-09'), click('#iyiler [data-ok]'), click('#events input[type=checkbox]', 3), click('#iyiler input[type=checkbox]', 2), click('#vizeler [data-sure]', 2), click('#vizeler [data-sure]', 2), ['set', '#vizeler select', '2027-04-19', 1], ['set', '#odevler select', '', 3], click('#boslar button')]],
  ['takvim', 'new entries', {}, [set('#aAd', 'Final <i>maçı</i>'), click('#add .btn'), set('#aTur', 'konser'), click('#add .btn'), set('#aTur', 'etkinlik'), click('#add .btn'), set('#aTur', 'proje'), set('#aAd', 'devre'), click('#add .btn'), set('#aTur', 'senlik'), click('#add .btn'), set('#aTur', 'ozel'), set('#aAd', 'Kitap günü'), click('#add .btn')]],
  ['plan', 'example', plan({}, {}), [set('#pname', 'Bahar oyunu'), set('#porg', 'Tiyatro kulübü'), click('#planBack')]],
  ['plan', 'two sessions', plan({ cat: 'muzik', promo: 'guclu' }, { date: '2027-04-14', two: { date: '2027-04-15', h: 18.5 } }), []],
  ['plan', 'long names', plan({}, { date: '2027-04-07', h: 19 }, { pname: 'Uluslararası Doğu Anadolu Üniversiteleri Tiyatro Topluluğu Buluşması', porg: 'Atatürk Üniversitesi Tiyatro ve Sahne Sanatları Kulübü' }), []],
  ['plan', 'credit', plan({ cat: 'seminer', target: 'muh', credit: 'muh', dur: 1.5 }, { date: '2027-04-21', h: 12, v: 'muhk' }), []],
  ['plan', 'open air', plan({ cat: 'yemek', dur: 3 }, { date: '2027-05-20', h: 12, v: 'kutm', back: 'tarih' }), [click('#planBack')]],
  ['plan', 'snow, theme, ticket', plan({ cat: 'sinema', cat2: 'sosyal', paid: true }, { date: '2027-02-23', h: 18, v: 'cine', kar: true }), []],
  ['plan', 'hall taken', plan({ cat: 'muzik' }, { date: '2027-05-05', h: 19 }), []],
  ['plan', 'hall closed', plan({ cat: 'spor' }, { date: '2027-05-29', h: 12, v: 'bess' }), []],
];

/** What one page says, in parts. It runs in the page. */
const read = isNew => {
  const root = [...document.querySelectorAll('[id^="p-"]')].find(e => !e.hidden && /^(MAIN|SECTION)$/.test(e.tagName)), id = root?.id.slice(2) || location.hash.slice(1), parts = { page: id }, $ = q => root.querySelector(q) || (id === 'etkinlik' || id === 'stant' ? document.querySelector(q) : null);
  const plain = t => t.replace(/\s+/g, '').replace(/u\d{13}/g, 'uID'), text = e => { if (!e || e.nodeType === 1 && (e.hidden || e.matches('.unseen, .signs [aria-hidden], .key, [data-extra]'))) return ''; return e.nodeType === 3 ? e.data : [...e.childNodes].map(text).join(''); }, put = (k, q) => { const e = $(q); parts[k] = e ? plain(text(e)) : '(no element)'; };
  const list = (k, q, f) => { parts[k] = [...root.querySelectorAll(q)].filter(e => !e.closest('[hidden], [data-extra]')).map(f).map(plain).join('\n'); }, byHead = (e, from = 0) => { let at = '', n = -1; const walk = e => { for (const c of e.childNodes) { if (c.nodeType === 1 && (c.hidden || c.matches('.signs [aria-hidden], .key, #eHow, [data-extra]'))) continue; if (/^H[23]$/.test(c.nodeName)) { n++; at = c.textContent.trim(); if (n >= from) parts['# ' + at] = ''; } else if (c.nodeType === 3 || !c.querySelector?.('h2, h3')) { if (n >= from) parts['# ' + at] += plain(text(c)); } else walk(c); } }; walk(e); };
  const data = b => { const d = { ...b.dataset }; for (const k in d) if (!['toplan', 'tolive', 'two', 'high', 'len', 'answer', 'theme2', 'promo', 'use', 'pin', 'del', 'undo', 'view', 'ok', 'sure', 'i', 'fac', 'day'].includes(k)) delete d[k]; return JSON.stringify(Object.fromEntries(Object.entries(d).sort())); };
  const marks = () => { const m = isNew ? document.querySelector('.planmap')?.marks?.() : globalThis.oldMarks?.(); parts['on the map'] = [...new Set(m || ['(none)'])].filter(t => !t.startsWith('Afiş yeri')).sort().join('\n'); };          // a poster next to a stand is one mark, and how near depends on the zoom
  if (id === 'etkinlik') {
    const g = [...document.querySelectorAll('#grid button')]; put('the list', '#picks'); parts['every hour'] = g.map(b => isNew ? b.getAttribute('aria-label') : b.title).join('\n'); parts['hour on'] = g.findIndex(b => b.matches('.on')) + '';
    const d = $('#detail'); if (isNew) { put('title', '#eTitle'); put('lead', '#eHead > p'); put('advice on the size', '#eHead .advise'); put('how they come', '#eHow .parts'); byHead(d); } else if (d.children.length) { put('title', '#detail h3'); put('lead', '#detail h3 + p'); put('advice on the size', '#detail .advise'); put('how they come', '#detail .keys'); byHead(d, 1); } else { parts.title = 'Uygunyeryok'; parts.lead = parts['advice on the size'] = parts['how they come'] = '(no element)'; }
    list('buttons', '#detail button, #eHead button', data); parts.buttons = parts.buttons.split('\n').filter(b => b !== '{}').sort().join('\n'); if (d.children.length) marks();
  } else if (id === 'stant') {
    const all = isNew ? ['#sTitle', '#sHead', '#sSureBox', '#sPlan .shifts', '#sBad'].map(q => $(q)) : [...$('#standOut').children].slice(0, [...$('#standOut').children].findIndex(e => /^Sonraki/.test(e.textContent))); parts['the plan'] = plain(all.map(text).join(''));
    const n = isNew ? $('#sNext') : null, out = isNew ? [...n.children] : (l => l.slice(l.findIndex(e => /^Sonraki/.test(e.textContent))))([...$('#standOut').children]); parts['the next days'] = out.filter(e => !e.querySelector('[data-day]')).map(e => plain(text(e))).join('\n');
    parts['each day'] = [...document.querySelectorAll('[data-day]')].map(b => `${b.dataset.day} ${b.getAttribute('aria-pressed')} ${isNew ? b.querySelector('span').textContent : b.closest('.bar').lastElementChild.textContent}`).join('\n'); parts.hour = document.getElementById('hourOut').textContent; marks();
  } else if (id === 'hafta') {
    for (const k of ['wTitle', 'wText', 'wVize', 'wIyi', 'wTiles', 'wTrust', 'wk', 'wsTitle', 'wsText', 'wsSure', 'wStands', 'wlTitle', 'wlText', 'wLens', 'wList', 'wNote']) put(k, '#' + k); parts['lengths hidden'] = $('#wlBox').hidden + ''; list('on the board', '#wk [title]', e => e.title + (e.matches('.hot') ? ' hot' : '') + (e.matches('.out') ? ' out' : '')); list('buttons', '#wTiles button, #wList button, #wLens button', b => data(b) + b.getAttribute('aria-pressed') + b.disabled); parts.buttons = parts.buttons.split('\n').sort().join('\n');
  } else if (id === 'dersler') { for (const k of ['dTitle', 'dNote', 'dText', 'dGrid', 'dSrc']) put(k, '#' + k); put('where from', isNew ? '#dWhence' : '#dFrom'); parts['note hidden'] = $('#dNote').hidden + ''; list('cells', '#dGrid td', e => e.title); list('links', '#dSrc a', e => e.href); }
  else if (id === 'ogrenci') { put('types', '#types'); put('faculties', '#facs'); list('points', '#types input', i => i.dataset.k + '=' + i.value); }
  else if (id === 'takvim') { for (const k of ['yearTitle', 'events', 'iyiler', 'kulupler', 'boslar', 'vizeler', 'odevler']) put(k, '#' + k); parts['free hours hidden'] = $('#bosH').hidden + ''; list('weeks', '#vizeler select, #odevler select', s => (s.getAttribute('aria-label') || '') + '=' + s.value); list('buttons', '#events button, #iyiler button, #vizeler button, #odevler button', b => data(b) + b.getAttribute('aria-pressed') + b.textContent); list('on', '#events input, #iyiler input', i => (i.dataset.id || i.dataset.day) + '=' + (i.type === 'checkbox' ? i.checked : i.value)); list('form', '#add label', l => l.firstChild.textContent + l.querySelector('input, select')?.id); }
  else if (id === 'plan') { const s = $('#sheet'), li = [...s.querySelectorAll('li')], was = li.map(e => e.hidden); li.forEach(e => { e.hidden = false; }); put('the page', '#sheet'); li.forEach((e, i) => { e.hidden = was[i]; }); list('bars', '.shd i', i => Math.round(parseFloat(i.style.height)) + ''); parts['days on'] = [...s.querySelectorAll('.shd > div')].map(e => +e.matches('.me')).join(''); parts['can be saved'] = !$('#planGo').hidden + ''; }
  const S = JSON.parse(localStorage.getItem('kampus-nabzi-1') || '{}'); if (id !== 'hafta') delete S.slots; delete S.tab; parts['what is saved'] = plain(JSON.stringify(Object.fromEntries(Object.entries(S).sort())));
  if (id === 'canli') return { page: id, 'what is saved': parts['what is saved'] };
  return parts;
};
/** Reasons on the sheet of paper, and whether everything lies inside its margins. */
const paper = () => { const s = document.getElementById('sheet'); if (!s?.querySelector('li')) return null; const k = s.getBoundingClientRect().width / 794, low = Math.max(...[...s.children].map(e => e.getBoundingClientRect().bottom)) - s.getBoundingClientRect().top; return { shown: s.querySelectorAll('li:not([hidden])').length, all: s.querySelectorAll('li').length, left: Math.round(1122 - low / k), tight: s.className }; };
const act = ([what, sel, a, i = 0]) => {
  const root = [...document.querySelectorAll('[id^="p-"]')].find(e => !e.hidden && /^(MAIN|SECTION)$/.test(e.tagName)), all = q => root.querySelectorAll(q).length ? [...root.querySelectorAll(q)] : [...document.querySelectorAll(q)], e = all(sel)[what === 'click' ? a : i]; if (!e) return 'nothing to press';
  if (what === 'click') e.click(); else { e.value = a; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); if (sel.startsWith('#types')) { e.dispatchEvent(new FocusEvent('blur')); e.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); } } return 'pressed';
};
const settled = async p => {
  let last = '', same = 0; for (let i = 0; i < 160 && same < 4; i++) { await p.waitForTimeout(200); const [t, wait] = await p.evaluate(() => { const r = [...document.querySelectorAll('[id^="p-"]')].filter(e => !e.hidden).map(e => e.innerHTML).join(''); return [r.length + (document.getElementById('grid')?.innerHTML.length || 0) + '', /Hesaplanıyor|deneniyor|Hazırlanıyor|…</.test(r) || !!document.querySelector('[aria-busy=true]')]; }); same = t === last && !wait ? same + 1 : 0; last = t; }
};

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); let bad = 0, seen = 0; const began = Date.now(), jobs = CASES.filter(c => !only.length || only.includes(c[0]) || only.includes(c[0] + ':' + c[1])), sheets = [];
const one = async ([tool, name, choice, steps]) => {
  const state = JSON.stringify({ wver: 2, ...choice }), pages = await Promise.all([`/old/index.html#${tool}`, `/#${tool}`].map(async (path, n) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log(`${tool}, ${name}: ERROR ${n ? 'new' : 'old'} ${e.message}`); });
    if (!n) await p.route('**/old/app.js', async r => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace('let marks = [];', 'let marks = []; globalThis.oldMarks = () => marks.map(m => m.t);') }); });
    await p.addInitScript(s => { if (!localStorage.getItem('kampus-nabzi-1')) localStorage.setItem('kampus-nabzi-1', s); }, state); await p.goto(BASE + path); if (!n && tool === 'plan') await p.evaluate(() => 0); return p;
  }));
  const log = [];
  for (const step of [null, ...steps]) {
    let label = 'as saved'; if (step) { label = `${step[0]} ${step[1]} ${step[2]}`; const r = await Promise.all(pages.map(p => p.evaluate(act, step))); if (r[0] !== r[1] || r[0] !== 'pressed') { log.push(`  ${label}: old ${r[0]}, new ${r[1]}`); if (r[0] !== r[1]) bad++; if (r[0] !== 'pressed') continue; } }
    await Promise.all(pages.map(settled)); let a, b, wrong, keys;
    for (let again = 0; again < 4; again++) { [a, b] = await Promise.all(pages.map((p, i) => p.evaluate(read, !!i))); keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]; wrong = keys.filter(k => a[k] !== b[k]); if (!wrong.length) break; await pages[0].waitForTimeout(1500); }          // a late answer is not a difference: read again before saying so
    seen += keys.length; bad += wrong.length; const pa = await Promise.all(pages.map(p => p.evaluate(paper))); if (pa[1]) sheets.push(`${name}: reasons old ${pa[0].shown}, new ${pa[1].shown} of ${pa[1].all}; room at the foot old ${pa[0].left}, new ${pa[1].left} ${pa[1].tight}`);
    if (wrong.length) log.push(`  ${label}`); for (const k of wrong) { const x = a[k] ?? '(missing)', y = b[k] ?? '(missing)'; let i = 0; while (i < x.length && x[i] === y[i]) i++; log.push(`    ${k}\n      old: ${x.slice(Math.max(0, i - 40), i + 100).replace(/\n/g, ' | ')}\n      new: ${y.slice(Math.max(0, i - 40), i + 100).replace(/\n/g, ' | ')}`); }
  }
  console.log(`${log.some(l => l.startsWith('    ')) ? 'DIFFERENT' : 'same     '} ${tool}, ${name} (${steps.length + 1} steps)${log.length ? '\n' + log.join('\n') : ''}`); for (const p of pages) await p.context().close();
};
await Promise.all(Array.from({ length: +(process.env.JOBS || 5) }, async () => { for (let j; (j = jobs.shift());) await one(j).catch(e => { bad++; console.log(j[0], j[1], 'FAILED', e.message.split('\n')[0]); }); }));
await browser.close(); if (sheets.length) console.log('Paper\n  ' + sheets.sort().join('\n  ')); console.log(`${seen} parts compared, ${bad} different, ${Math.round((Date.now() - began) / 1000)} s`); process.exit(bad ? 1 : 0);
