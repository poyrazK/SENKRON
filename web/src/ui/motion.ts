// How the parts of a page move when an answer arrives. Text that is being read stays where it is; only what changed moves.
import { calm } from './hall';

const OUT = 'cubic-bezier(.23, 1, .32, 1)', IN_OUT = 'cubic-bezier(.77, 0, .175, 1)';
const still = (): boolean => calm() || document.hidden;

/** Things that start to move only when somebody can see them. */
export const whenSeen = (el: Element, go: () => void): void => { const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); go(); } }, { threshold: .2 }); watch.observe(el); };

/** The new title: a rise the first time, after that only a short fade. */
export const arrive = (el: HTMLElement, first: boolean): void => { el.animate(first && !still() ? [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .2 }, { opacity: 1 }], { duration: first ? 600 : 200, easing: OUT }); };

/** A thing goes from its old place on the screen to its new one. */
export const carry = (el: HTMLElement, from: DOMRect): void => {
  if (still()) return; const to = el.getBoundingClientRect(), x = from.left - to.left, y = from.top - to.top; if (Math.hypot(x, y) < 2) return;
  el.style.zIndex = '1'; el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 560, easing: IN_OUT }).finished.finally(() => { el.style.zIndex = ''; }).catch(() => {});
};

export interface Bars { x: Map<string, number>; v: Map<string, number> }
const nameOf = (b: HTMLElement): string => b.dataset.key!, heightOf = (b: HTMLElement): number => parseFloat(b.querySelector('i')?.style.getPropertyValue('--v') || '0');
export const barsOf = (cols: HTMLElement | null): Bars | null => { if (!cols) return null; const all = [...cols.querySelectorAll<HTMLElement>('button')]; return { x: new Map(all.map(b => [nameOf(b), b.offsetLeft])), v: new Map(all.map(b => [nameOf(b), heightOf(b)])) }; };

/** The first time the bars grow, starting at the chosen day. After that every day slides to its new place and its bar to its new height. */
export const moveBars = (cols: HTMLElement, before: Bars | null): void => {
  if (still()) return; const all = [...cols.querySelectorAll<HTMLElement>('button')], mine = Math.max(0, all.findIndex(b => b.classList.contains('me')));
  const grow = (b: HTMLElement, from: number, duration: number, delay = 0) => b.querySelector('i')?.animate([{ transform: `scaleY(${from})` }, { transform: 'none' }], { duration, delay, easing: OUT, fill: 'backwards' });
  if (!before) { for (const b of all) grow(b, 0, 1, 1e6); const waiting = all.flatMap(b => b.querySelector('i')?.getAnimations() || []); whenSeen(cols, () => { waiting.forEach(a => a.cancel()); all.forEach((b, i) => grow(b, 0, 520, 30 * Math.sqrt(Math.abs(i - mine)) * 1.8)); }); return; }
  for (const b of all) {
    const x = before.x.get(nameOf(b)), v = before.v.get(nameOf(b)), now = heightOf(b); if (x === undefined) { b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: OUT }); continue; }
    if (Math.abs(x - b.offsetLeft) > 1) b.animate([{ transform: `translateX(${x - b.offsetLeft}px)` }, { transform: 'none' }], { duration: 420, easing: IN_OUT });
    if (v && now && Math.abs(v - now) > .004) grow(b, v / now, 420);
  }
};

/** The rule under a row is drawn from the left, the first one first. */
export const drawRules = (root: HTMLElement): void => { if (still()) return; for (const list of root.querySelectorAll<HTMLElement>('.weights')) { const rules = [...list.children].map((li, i) => li.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { pseudoElement: '::after', duration: 420, delay: Math.sqrt(i) * 70, easing: OUT, fill: 'backwards' })); rules.forEach(a => a.pause()); whenSeen(list, () => rules.forEach(a => a.play())); } };
