// What a page does not say at first glance lies one press away: a question, the start of its answer, and a key that opens the rest.
const opened = new Set<string>();
document.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement, k = d.dataset?.fold; if (k) { if (d.open) opened.add(k); else opened.delete(k); } }, true);
const state = (key: string): string => `data-fold="${key}"${opened.has(key) ? ' open' : ''}`, knob = '<span class="knob" data-glyph="plus" data-extra aria-hidden="true"></span>';

/** The first thing an answer says, short enough for one line. */
export const hintOf = (body: string): string => {
  const plain = (h: string) => h.replace(/<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(), p = /<p>(.*?)<\/p>/s.exec(body)?.[1] || /<p[^>]*>(.*?)<\/p>/s.exec(body)?.[1] || '', b = /^\s*<b>(.*?)<\/b>/s.exec(p)?.[1], text = b ? plain(b) : plain(p).split(/(?<=[^\d]\.) /)[0]; return text.length > 90 ? '' : text.replace(/[.:]$/, '');
};
/** A section that opens and stays open when its answer is drawn anew. head may bring its own heading with an id. */
export const fold = (key: string, head: string, body: string, hint = hintOf(body)): string => `<details class="fold" ${state(key)}><summary>${head.startsWith('<h') ? head : `<h3>${head}</h3>`}<span class="hint" data-extra>${hint}</span>${knob}</summary><div class="folded">${body}</div></details>`;
/** The choices of a form that most people leave as they are. The line beside the key says what they are now. */
export const more = (key: string, fields: string): string => `<details class="more wide" ${state(key)}><summary>${knob}<span data-extra>Daha fazla seçenek</span><small id="${key}" data-extra></small></summary><div class="form">${fields}</div></details>`;
export const sayMore = (key: string, now: (string | false | null | undefined)[]): void => { const e = document.getElementById(key), t = now.filter(Boolean).join(', '); if (e && e.textContent !== t) e.textContent = t; };
/** What a list shows as chosen. */
export const chosen = (id: string): string => (document.getElementById(id) as HTMLSelectElement).selectedOptions[0]?.text || '';
