// Small things every tool page needs.
import type { Part } from '../core/types';
import { fold } from './fold';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const partHtml = (p: Part, key: string): string => p ? fold(key, p.title, p.body) : '';
/** Fills a section of advice. A section with nothing to say takes no room. */
export const putPart = (id: string, p: Part): void => { const e = $(id); if (e) { keepFocus(e, () => { e.innerHTML = partHtml(p, id); }); e.hidden = !p; } };
export const column = (rows: [name: string, n: number, text?: string][], most = Math.max(1, ...rows.map(q => q[1])), kind = ''): string => `<div class="counts ${kind}">${rows.map(([name, n, text]) => `<div class="count"><span>${name}</span><span><i style="width:${(n / most * 100).toFixed(1)}%"></i></span><span>${text ?? n}</span></div>`).join('')}</div>`;

/** Rows are drawn anew after a press. The keyboard stays on the same button, or goes to `lost` when that button is gone. */
export const keepFocus = (box: HTMLElement, draw: () => void, lost?: HTMLElement): void => {
  const was = document.activeElement as HTMLElement | null, mine = !!was && was !== box && box.contains(was), sign = (e: HTMLElement) => e.tagName + e.id + JSON.stringify(e.dataset), key = mine ? sign(was) : ''; draw();
  if (mine && !box.contains(document.activeElement)) ([...box.querySelectorAll<HTMLElement>('button, input, select, a, summary')].find(e => sign(e) === key) || lost)?.focus({ preventScroll: true });
};

/** Ties form fields to the saved choices. Numbers stay numbers; an emptied date is ignored. */
export const bind = (S: Record<string, unknown>, fields: string[], changed: (k: string) => void): void => {
  for (const k of fields) $(k).addEventListener('change', () => { const e = $<HTMLInputElement>(k), v = e.type === 'checkbox' ? e.checked : e.value; if (v === '' && e.type === 'date') return; S[k] = typeof S[k] === 'number' ? +v : v; changed(k); });
};
export const fillFields = (S: Record<string, unknown>, fields: string[]): void => { for (const k of fields) { const e = $<HTMLInputElement>(k); if (e.type === 'checkbox') e.checked = !!S[k]; else e.value = String(S[k]); } };
export const DURATIONS: [number, string][] = [[1, '1 saat'], [1.5, '1,5 saat'], [2, '2 saat'], [3, '3 saat']];
export const PROMOS: [string, string][] = [['az', 'Az'], ['normal', 'Normal'], ['guclu', 'Güçlü']];
