// Öğrenci tipleri: what each type of student likes. Every number can be changed, and every answer follows.
import './data.css';
import { E, M } from '../core/engine';
import { num } from '../core/format';
import { S, applyState, save } from '../core/state';
import type { Any } from '../core/types';
import { fold } from '../ui/fold';
import { $ } from '../ui/parts';
import type { View } from '../ui/view';

const head = `<thead><tr><th><span class="unseen">Kim?</span></th>${E.CATS.map((c: string) => `<th scope="col">${M.cats[c].ad}</th>`).join('')}</tr></thead>`;
const PAGE = `<main class="page tool" id="p-ogrenci">
  <h1 class="title">Hangi öğrenci neyi sever?</h1>
  <p>0 ile 100 arası ilgi puanı. Bir kutuyu değiştirin, bütün öneriler yeniden hesaplanır.</p>
  <div class="scroll block"><table id="types" class="heat">${head}<tbody>${E.TYPES.map((t: string) => `<tr><th scope="row">${M.types[t].ad}<small>${M.types[t].not}</small></th>${E.CATS.map((c: string) => `<td><input type="number" inputmode="numeric" min="0" max="100" id="i-${t}-${c}" data-k="${t}.${c}" aria-label="${M.types[t].ad}, ${M.cats[c].ad}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="folds after">${fold('oFacs', '<h2>Fakültelerin ilgisi</h2>', `<p>Her fakülte bu tiplerin bir karışımıdır. Tablo yukarıdaki puanlardan hesaplanır.</p><div class="scroll"><table id="facs" class="heat">${head}<tbody>${M.faculties.map((f: Any) => `<tr><th scope="row">${f.ad}</th>${E.CATS.map((c: string) => `<td><div data-f="${f.id}" data-c="${c}"></div></td>`).join('')}</tr>`).join('')}</tbody></table></div>`, 'Yukarıdaki puanlardan hesaplanır')}
  ${fold('oFrom', 'Bu sayılar nereden geldi?', '<p>Şimdilik tahmin. Kısa bir anketle bu tabloyu gerçek veriye çevirebilirsiniz.</p>')}</div>
</main>`;

const paint = (e: HTMLElement, v: number): void => e.style.setProperty('--v', v.toFixed(3));
const show = (): void => {
  for (const i of $('types').querySelectorAll('input')) { const [t, c] = i.dataset.k!.split('.'), v: number = M.types[t].ilgi[c]; if (document.activeElement !== i) i.value = String(v); paint(i, v / 100); }
  for (const d of $('facs').querySelectorAll<HTMLElement>('[data-f]')) { const v: number = E.interest(M.faculties.find((f: Any) => f.id === d.dataset.f), d.dataset.c), t = num(v); if (d.textContent !== t) d.textContent = t; paint(d, Math.max(0, Math.min(1, (v - 10) / 70))); }
};

export const typesView: View = {
  open(root) {
    root.innerHTML = PAGE; show();
    $('types').addEventListener('input', e => { const i = e.target as HTMLInputElement, k = i.dataset.k; if (!k) return; S.ilgi[k] = Math.max(0, Math.min(100, +i.value || 0)); applyState(); show(); save(); });
    $('types').addEventListener('focusout', show);          // an emptied or too large number shows what was kept
  },
};
