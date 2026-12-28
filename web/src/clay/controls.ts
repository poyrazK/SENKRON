// The site's own controls. Underneath, each one is an ordinary button, select, date or checkbox: the pages read and set those as before, and the keyboard and screen readers meet nothing new.
// This file gives them their shape and behaviour; kiln.ts, which brings three.js, is loaded after the page and gives them their form. Without it they stay flat and work the same.
import './clay.css';
import { isDark } from '../ui/planmap';
import type { Form, Kiln, Piece, Tone } from './kiln';

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string): string => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const make = (tag: string, cls: string, html = ''): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.dataset.extra = ''; e.innerHTML = html; return e; };
/** The page sets a field without an event; the control has to hear of it. */
const watchField = (e: HTMLInputElement | HTMLSelectElement, prop: 'value' | 'checked', heard: () => void): void => { const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), prop)!; Object.defineProperty(e, prop, { configurable: true, get() { return d.get!.call(this); }, set(v) { d.set!.call(this, v); heard(); } }); e.addEventListener('change', heard); };
const told = (e: HTMLElement): void => { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
const labelText = (e: HTMLElement): string => e.getAttribute('aria-label') || [...(e.closest('label')?.childNodes || [])].filter(n => n.nodeType === 3 || (n as HTMLElement).matches?.('span:not([data-extra])')).map(n => n.textContent!.trim()).join(' ').trim();

/* ---------- one sheet for all lists and calendars ---------- */
let sheet: HTMLElement | null = null, owner: HTMLElement | null = null, onKey: ((e: KeyboardEvent) => void) | null = null;
const shut = (back = false): void => { const o = owner; if (!o) return; owner = null; onKey = null; o.setAttribute('aria-expanded', 'false'); if (sheet?.matches(':popover-open')) sheet.hidePopover(); if (back) o.focus({ preventScroll: true }); };
const unfold = (from: HTMLElement, cls: string, fill: (box: HTMLElement) => void, key: (e: KeyboardEvent) => void): void => {
  if (owner === from) return shut(true); shut();
  if (!sheet) { sheet = make('div', 'sheet3'); sheet.setAttribute('popover', 'auto'); sheet.addEventListener('toggle', e => { if ((e as ToggleEvent).newState === 'closed' && owner && !sheet!.matches(':popover-open')) shut(sheet!.contains(document.activeElement)); }); sheet.addEventListener('keydown', e => onKey?.(e)); }
  if (!sheet.isConnected) document.body.append(sheet); sheet.className = `sheet3 ${cls}`; sheet.innerHTML = ''; fill(sheet); owner = from; onKey = key; from.setAttribute('aria-expanded', 'true'); sheet.showPopover();
  const b = from.getBoundingClientRect(), W = document.documentElement.clientWidth; sheet.style.minWidth = `${b.width}px`; const w = sheet.offsetWidth, h = sheet.offsetHeight, up = b.bottom + h + 12 > innerHeight && b.top - h - 12 > 0; sheet.style.left = `${Math.max(8, Math.min(b.left, W - w - 8)) + scrollX}px`; sheet.style.top = `${(up ? b.top - h - 8 : b.bottom + 8) + scrollY}px`; sheet.style.transformOrigin = up ? 'bottom left' : 'top left';
};

/* ---------- choosing from a list ---------- */
const pick = (s: HTMLSelectElement): void => {
  const b = make('button', 'pick') as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<span></span>'; s.after(b);
  const show = () => { const t = s.selectedOptions[0]?.textContent || ''; if (b.firstElementChild!.textContent !== t) b.firstElementChild!.textContent = t; b.setAttribute('aria-label', `${labelText(s)} ${t}`.trim()); b.disabled = s.disabled; }; show(); watchField(s, 'value', show); new MutationObserver(show).observe(s, { childList: true, attributes: true, attributeFilter: ['disabled'] });
  let at = 0, typed = '', since = 0; const items = () => [...sheet!.querySelectorAll<HTMLElement>('[role=option]')];
  const go = (i: number) => { const l = items(); at = Math.max(0, Math.min(l.length - 1, i)); l.forEach((o, j) => o.classList.toggle('at', j === at)); l[at]?.scrollIntoView({ block: 'nearest' }); sheet!.firstElementChild!.setAttribute('aria-activedescendant', l[at]?.id || ''); };
  const take = (i: number) => { const o = s.options[i]; shut(true); if (!o || o.value === s.value) return; s.value = o.value; told(s); };
  const open = () => {
    const all = [...s.options], hours = all.length > 8 && all.every(o => /^\d\d:\d\d$/.test(o.text)); let group: Element | null = null;
    unfold(b, hours ? 'hours' : all.length > 14 ? 'long' : '', box => {
      const list = make('div', 'options'); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', labelText(s)); list.tabIndex = 0;
      list.innerHTML = all.map((o, i) => { const g = o.parentElement!.tagName === 'OPTGROUP' ? o.parentElement : null, head = g !== group && g ? `<div class="over" role="presentation">${esc((g as HTMLOptGroupElement).label)}</div>` : ''; group = g; return `${head}<div role="option" id="opt3-${i}" aria-selected="${o.selected}">${esc(o.text)}</div>`; }).join('');
      list.addEventListener('click', e => { const o = (e.target as HTMLElement).closest('[role=option]'); if (o) take(items().indexOf(o as HTMLElement)); }); list.addEventListener('pointermove', e => { const o = (e.target as HTMLElement).closest('[role=option]'); if (o && !o.classList.contains('at')) { items().forEach(q => q.classList.toggle('at', q === o)); at = items().indexOf(o as HTMLElement); } }); box.append(list);
    }, e => {
      const row = hours ? 4 : 1, by = ({ ArrowDown: row, ArrowUp: -row, ArrowRight: hours ? 1 : 0, ArrowLeft: hours ? -1 : 0, PageDown: 8, PageUp: -8, Home: -999, End: 999 } as Record<string, number>)[e.key];
      if (by) { e.preventDefault(); go(at + by); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); take(at); } else if (e.key === 'Tab') shut(true);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { typed = e.timeStamp - since > 700 ? e.key : typed + e.key; since = e.timeStamp; const w = typed.toLocaleLowerCase('tr'), i = all.findIndex(o => o.text.toLocaleLowerCase('tr').startsWith(w)); if (i >= 0) go(i); }
    });
    if (owner === b) { (sheet!.firstElementChild as HTMLElement).focus({ preventScroll: true }); go(s.selectedIndex); }
  };
  b.addEventListener('click', open); b.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (owner !== b) open(); } }); s.addEventListener('focus', () => b.focus());
};

/* ---------- two to four choices, all of them in sight ---------- */
const segments = (s: HTMLSelectElement): void => {
  const all = [...s.options], words = all.map(o => o.text.split(' ')), unit = words.every(w => w.length > 1 && w.at(-1) === words[0].at(-1)) ? words[0].at(-1)! : '', tray = make('div', 'tray'); tray.setAttribute('role', 'radiogroup'); tray.setAttribute('aria-label', labelText(s));
  tray.innerHTML = all.map((o, i) => `<button type="button" role="radio" data-n="${i}"${unit ? ` aria-label="${esc(o.text)}"` : ''}>${esc(unit ? o.text.slice(0, -unit.length - 1) : o.text)}</button>`).join(''); s.after(tray); if (unit && s.closest('label')) s.before(make('span', 'unit', esc(unit)));
  const show = () => { [...tray.querySelectorAll('button')].forEach((b, i) => { const on = i === s.selectedIndex; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); refresh(tray); }; show(); watchField(s, 'value', show);
  const take = (i: number, move = false) => { const o = s.options[(i + all.length) % all.length]; if (o.value !== s.value) { s.value = o.value; told(s); } if (move) tray.querySelector<HTMLElement>('[aria-checked=true]')?.focus(); };
  tray.addEventListener('click', e => { e.preventDefault(); const b = (e.target as HTMLElement).closest<HTMLElement>('[data-n]'); if (b) take(+b.dataset.n!); }); tray.addEventListener('keydown', e => { const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key]; if (by) { e.preventDefault(); take(s.selectedIndex + by, true); } }); s.addEventListener('focus', () => tray.querySelector<HTMLElement>('[aria-checked=true]')?.focus());
};

/* ---------- a day ---------- */
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const parse = (d: string): Date => new Date(d + 'T00:00:00Z'), iso = (d: Date): string => d.toISOString().slice(0, 10), plus = (d: string, n: number): string => { const t = parse(d); t.setUTCDate(t.getUTCDate() + n); return iso(t); }, column = (d: Date): number => (d.getUTCDay() + 6) % 7;
const spoken = (d: string): string => { const t = parse(d); return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${DAYS[column(t)]}`; };
const day = (i: HTMLInputElement): void => {
  const b = make('button', 'pick date') as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<span></span>'; i.after(b); let at = '';
  const show = () => { const t = i.value ? spoken(i.value) : 'Gün seçin'; if (b.firstElementChild!.textContent !== t) b.firstElementChild!.textContent = t; b.setAttribute('aria-label', `${labelText(i)} ${t}`.trim()); }; show(); watchField(i, 'value', show);
  const lo = () => i.min || '2026-12-28', hi = () => i.max || '2027-06-30', keep = (d: string) => d < lo() ? lo() : d > hi() ? hi() : d, take = (d: string) => { shut(true); if (d === i.value) return; i.value = d; told(i); };
  const draw = (box: HTMLElement, focus = true) => {
    const t = parse(at), y = t.getUTCFullYear(), m = t.getUTCMonth(), first = new Date(Date.UTC(y, m, 1)), many = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), prev = iso(new Date(Date.UTC(y, m, 0))), next = iso(new Date(Date.UTC(y, m + 1, 1)));
    box.innerHTML = `<div class="month"><button type="button" class="knob" data-glyph="left" data-to="${prev}" aria-label="Önceki ay"${prev < lo() ? ' disabled' : ''}></button><b aria-live="polite">${MONTHS[m]} ${y}</b><button type="button" class="knob" data-glyph="right" data-to="${next}" aria-label="Sonraki ay"${next > hi() ? ' disabled' : ''}></button></div><div class="days3">${DAYS.map(d => `<span aria-hidden="true">${d}</span>`).join('')}${Array.from({ length: many }, (_, k) => { const d = iso(new Date(Date.UTC(y, m, k + 1))); return `<button type="button" data-d="${d}"${k ? '' : ` style="grid-column:${column(first) + 1}"`} tabindex="${d === at ? 0 : -1}" aria-label="${spoken(d)}"${d === i.value ? ' aria-current="date"' : ''}${d < lo() || d > hi() ? ' disabled' : ''}>${k + 1}</button>`; }).join('')}</div>`;
    if (focus) box.querySelector<HTMLElement>(`[data-d="${at}"]`)?.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => {
    at = keep(i.value || lo()); unfold(b, 'calendar', box => { box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', labelText(i)); draw(box, false); box.onclick = e => { const q = (e.target as HTMLElement).closest<HTMLElement>('button'); if (q?.dataset.d) take(q.dataset.d); else if (q?.dataset.to) { const g = q.dataset.glyph; at = keep(q.dataset.to); draw(box, false); (box.querySelector<HTMLElement>(`[data-glyph=${g}]:not(:disabled)`) || box.querySelector<HTMLElement>(`[data-d="${at}"]`))?.focus(); } }; }, e => {
      const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -28, PageDown: 28 } as Record<string, number>)[e.key]; if (by && (e.target as HTMLElement).dataset.d) { e.preventDefault(); at = keep(plus(at, by)); draw(sheet!); }
    }); if (owner === b) sheet!.querySelector<HTMLElement>(`[data-d="${at}"]`)?.focus({ preventScroll: true });
  }); i.addEventListener('focus', () => b.focus());
};

/* ---------- on and off ---------- */
const flip = (i: HTMLInputElement): void => { const box = make('span', 'tick'); delete box.dataset.extra; i.before(box); const k = make('i', 'switch'); box.append(i, k); watchField(i, 'checked', () => refresh(k)); };
const bed = (i: HTMLInputElement): void => { const box = make('span', 'bed'); delete box.dataset.extra; i.before(box); box.append(i); };

/* ---------- the forms ---------- */
let kiln: Kiln | null = null, make3: typeof import('./kiln') | null = null; const pieces = new Map<Element, Piece>();
const GLYPHS: Record<string, number> = { plus: 1, minus: 1, left: 2, right: 3 }, FORMS = '.btn:not(.quiet), .knob, .tray, .pick, .bed, .switch, .bead';
const readForm = (e: HTMLElement): Form => {
  const f: Form = { kind: 0, tone: 'porcelain', round: 10, held: 0, on: 0, slot: null, glyph: 0, turn: 0 }, c = e.classList;
  if (c.contains('btn')) { const on = e.getAttribute('aria-pressed') === 'true'; if (c.contains('go') || on) f.tone = 'celadon'; if (on) f.held = .6; if ((e as HTMLButtonElement).disabled) f.held = .75; }
  else if (c.contains('knob')) { f.round = 99; f.glyph = GLYPHS[e.dataset.glyph || ''] || 0; const d = e.closest('details'); f.turn = e.dataset.glyph === 'minus' || f.glyph === 1 && d?.open && e.closest('summary') ? 1 : 0; if ((e as HTMLButtonElement).disabled) f.held = .8; }
  else if (c.contains('switch')) { f.kind = 2; f.tone = 'celadon'; f.round = 99; f.on = (e.previousElementSibling as HTMLInputElement | null)?.checked ? 1 : 0; }
  else if (c.contains('bead')) { f.kind = 3; f.tone = (e.dataset.tone as Tone) || 'persimmon'; }
  else { f.kind = 1; if (c.contains('tray')) { f.round = 12; const a = e.querySelector<HTMLElement>('[aria-checked=true], [aria-pressed=true], [aria-current]'); if (a) f.slot = [a.offsetLeft + a.offsetWidth / 2 - e.offsetWidth / 2, a.offsetWidth / 2 - 1]; } }
  return f;
};
/** A control has a new state. */
export const refresh = (e: Element | null): void => { if (e) pieces.get(e)?.update(); };
/** Day has turned to night, or back, in this part of the page. */
export const relight = (part: Element): void => { for (const [e, p] of pieces) if (part.contains(e)) p.update(true); };
const near = new IntersectionObserver(l => { for (const e of l) { const p = pieces.get(e.target); if (p) { p.seen = e.isIntersecting; if (p.seen && p.dirty) kiln?.wake(p); } } }, { rootMargin: '700px' }), sizes = new ResizeObserver(l => { for (const e of l) { const p = pieces.get(e.target); if (p) p.update(true); } });
/** The place of the key in a tray, so that it can slide when the tray is drawn anew. */
const form = (root: ParentNode): void => {
  if (!kiln || !make3) return; const fresh: Piece[] = [], all = [...root.querySelectorAll<HTMLElement>(FORMS)]; if (root instanceof HTMLElement && root.matches(FORMS)) all.unshift(root);
  for (const e of all) { const old = pieces.get(e); if (old) { if (!old.canvas.isConnected) { e.append(old.canvas); } continue; } const p = new make3.Piece(e, () => readForm(e), kiln); pieces.set(e, p); near.observe(e); sizes.observe(e); fresh.push(p); }
  if (!fresh.length) return; const boxes = fresh.map(p => p.host.getBoundingClientRect()); fresh.forEach((p, i) => { p.seen = boxes[i].bottom > -700 && boxes[i].top < innerHeight + 700; p.update(true); }); kiln.now(fresh);
};
const FIELDS = 'select, input[type=date], input[type=checkbox], input[type=text], input[type=time], input:not([type])';
const dress = (root: ParentNode): void => {
  const all = [...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>(FIELDS)]; if (root instanceof HTMLElement && root.matches(FIELDS)) all.push(root as HTMLInputElement);
  for (const e of all) { if (e.dataset.clay !== undefined) continue; e.dataset.clay = ''; if (e instanceof HTMLSelectElement) { if (!('showPopover' in e)) continue; e.classList.add('native3'); e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); if (e.options.length > 1 && e.options.length <= 4 && !e.querySelector('optgroup') && e.dataset.as !== 'list') segments(e); else pick(e); } else if (e.type === 'date') { if (!('showPopover' in e)) continue; e.classList.add('native3'); e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); day(e); } else if (e.type === 'checkbox') flip(e); else bed(e); }
  form(root);
};
const hostOf = (e: Event): Piece | undefined => { const t = e.target as Element; if (!t.closest) return undefined; const s = t.closest('summary'), h = s ? s.querySelector('.knob') : t.closest(FORMS) || t.closest('.tick, .check')?.querySelector('.switch'); return h ? pieces.get(h) : undefined; };

/** Called once. From then on every control that a page puts into the document is dressed before it is painted. */
export const startControls = (): void => {
  dress(document.body); let over: Piece | undefined, held: Piece | undefined;
  new MutationObserver(l => {
    for (const m of l) { if (m.type === 'attributes') { const t = m.target as Element; refresh(t); if (m.attributeName !== 'disabled') refresh(t.closest('.tray')); if (m.attributeName === 'open') refresh(t.querySelector(':scope > summary .knob')); continue; }
      for (const n of m.addedNodes) if (n instanceof HTMLElement && !n.matches('.form3')) dress(n); if ((m.target as Element).matches?.(FORMS)) { form(m.target as HTMLElement); refresh(m.target as Element); }
      for (const n of m.removedNodes) if (n instanceof HTMLElement && pieces.size) { for (const e of [n, ...n.querySelectorAll(FORMS)]) { const p = pieces.get(e); if (p && !e.isConnected) { near.unobserve(e); sizes.unobserve(e); pieces.delete(e); } } } }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-checked', 'aria-current', 'disabled', 'open'] });
  document.addEventListener('pointermove', e => { const p = e.pointerType === 'touch' ? undefined : hostOf(e); if (p !== over) { over?.point(false); if (held && held !== p) { held.hold(false); held = undefined; } over = p; } p?.point(true, e.clientX, e.clientY); }, { passive: true });
  document.addEventListener('pointerdown', e => { if (e.button) return; held = hostOf(e); if (held && !(held.host as HTMLButtonElement).disabled) { held.point(e.pointerType !== 'touch', e.clientX, e.clientY); held.hold(true); } }, { passive: true });
  const up = () => { held?.hold(false); held = undefined; }; for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, up, { passive: true });
  document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { const p = hostOf(e); if (p) { p.hold(true); setTimeout(() => p.hold(false), 110); } } });
  const theme = () => { if (!kiln) return; kiln.light(isDark()); for (const p of pieces.values()) p.update(true); }; new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); addEventListener('resize', () => { if (kiln && Math.min(2, devicePixelRatio || 1) !== kiln.ratio) theme(); });
  const flat = () => { document.documentElement.classList.remove('fired'); for (const p of pieces.values()) p.remove(); pieces.clear(); kiln = null; };
  const fire = () => void import('./kiln').then(async m => { const k = new m.Kiln(calm, flat); if (!await k.ready()) throw new Error('shader'); make3 = m; kiln = k; kiln.light(isDark()); document.documentElement.classList.add('fired'); form(document.body); (globalThis as { kiln3?: unknown }).kiln3 = kiln; }).catch(e => { console.warn('The controls stay flat', e); flat(); });
  if ('requestIdleCallback' in window) requestIdleCallback(fire, { timeout: 1200 }); else setTimeout(fire, 300);
};
