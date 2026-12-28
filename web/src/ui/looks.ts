// TEMPORARY: three looks of the same answer, to choose one. When it is chosen, this file, the switch and the two other figures go.
export type Look = 'a' | 'b' | 'c';
declare const __LOOKS__: boolean;
const NAMES: [Look, string][] = [['a', 'A: Kâğıt salon'], ['b', 'B: Mürekkep çizgi'], ['c', 'C: Gerçek yer']];
const KEY = 'kampus-nabzi-look', isLook = (x: unknown): x is Look => NAMES.some(([k]) => k === x);

const stored = (): string | null => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const asked = new URLSearchParams(location.search).get('look') || stored();
export let look: Look = __LOOKS__ && isLook(asked) ? asked : 'a';

export const drawLooks = (changed: () => void): void => {
  if (!__LOOKS__) return; document.querySelector('.looks')?.remove();
  const row = document.createElement('div'); row.className = 'looks'; row.innerHTML = '<span class="soft">Görünüm</span>'; const bar = document.createElement('div'); bar.className = 'tray'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Görünümü karşılaştır');
  const draw = () => { document.body.dataset.look = look; for (const b of bar.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.look === look)); };
  bar.innerHTML = NAMES.map(([k, ad]) => `<button type="button" data-look="${k}">${ad}</button>`).join('');
  bar.addEventListener('click', e => { const to = (e.target as HTMLElement).closest<HTMLElement>('[data-look]')?.dataset.look; if (!isLook(to) || to === look) return; look = to; try { sessionStorage.setItem(KEY, to); } catch { /* private window */ } draw(); changed(); });
  row.append(bar); document.getElementById('p-tarih')!.append(row); draw();
};
