// Four groups instead of eight equal tabs. Every address of the old page still works.
export interface Section { id: string; ad: string }
export const GROUPS: { ad: string; sections: Section[] }[] = [
  { ad: 'Planla', sections: [{ id: 'tarih', ad: 'Tarihim uygun mu?' }, { id: 'etkinlik', ad: 'Etkinlik planla' }, { id: 'stant', ad: 'Stant planla' }] },
  { ad: 'Ortak hafta', sections: [{ id: 'hafta', ad: 'Ortak hafta' }] },
  { ad: 'Canlı kampüs', sections: [{ id: 'canli', ad: 'Canlı kampüs' }] },
  { ad: 'Veriler', sections: [{ id: 'dersler', ad: 'Ders saatleri' }, { id: 'ogrenci', ad: 'Öğrenci tipleri' }, { id: 'takvim', ad: 'Takvim' }, { id: 'kaynaklar', ad: 'Kaynaklar ve tahminler' }] },
];
/** The printed plan has no link of its own: it opens from an event. */
export const PLAN: Section = { id: 'plan', ad: 'Etkinlik planı' };
/** The opening: the live campus with a few words and two ways on. */
export const OPENING: Section = { id: 'acilis', ad: 'Kampüs nabzı' };
export const sectionOf = (id: string): Section | undefined => id === 'plan' ? PLAN : id === 'acilis' ? OPENING : GROUPS.flatMap(g => g.sections).find(s => s.id === id);

/** back = where the printed plan was opened from. */
export const drawNav = (box: HTMLElement, id: string, back = 'tarih'): void => {
  const at = id === 'plan' ? back : id === 'acilis' ? 'canli' : id, open = GROUPS.find(g => g.sections.some(s => s.id === at))!;
  const link = (s: Section, text: string, here: string) => `<a href="#${s.id}"${here}><span>${text}</span></a>`;
  const row = box.querySelector<HTMLElement>('.sections'), key = open.ad + id.replace(at, '');
  if (row && row.dataset.key === key) { for (const a of row.querySelectorAll('a')) if (a.hash === '#' + at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); return; }          // the key slides to the other section
  box.innerHTML = `<div class="bar-top"><a class="name" href="#acilis">Kampüs nabzı</a>
    <nav class="groups" aria-label="Bölümler">${GROUPS.map(g => link(g === open ? g.sections.find(s => s.id === at)! : g.sections[0], g.ad, g === open && id !== 'acilis' ? ` aria-current="${g.sections.length > 1 ? 'true' : 'page'}"` : '')).join('')}</nav></div>
    ${open.sections.length > 1 ? `<nav class="sections" data-key="${key}" aria-label="${open.ad}"><div class="tray">${open.sections.map(s => link(s, s.ad, s.id === at ? ' aria-current="page"' : '')).join('')}</div></nav>` : ''}`;
  for (const row of box.querySelectorAll<HTMLElement>('nav')) { const on = row.querySelector<HTMLElement>('[aria-current]'); if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 40; }
};
