import './ui/base.css';
import { startControls } from './clay/controls';
import { warmUp } from './core/clubs';
import { M, newJob } from './core/engine';
import { S, restore, save } from './core/state';
import type { Any } from './core/types';
import { drawNav, sectionOf } from './nav';
import type { View } from './ui/view';
import { calendarView } from './views/calendar';
import { classesView } from './views/classes';
import { dateView } from './views/date';
import { eventView } from './views/event';
import { liveView } from './views/live';
import { planView } from './views/plan';
import { sourcesView } from './views/sources';
import { standView } from './views/stand';
import { typesView } from './views/types';
import { weekView } from './views/week';

const VIEWS: Record<string, View> = {
  tarih: dateView, etkinlik: eventView, stant: standView, hafta: weekView, canli: liveView, acilis: liveView,
  dersler: classesView, ogrenci: typesView, takvim: calendarView, kaynaklar: sourcesView, plan: planView,
};
const root = document.getElementById('icerik')!, top = document.getElementById('top')!;
let view: View | null = null, shown = '';

const show = (wanted: string, byUser = false): void => {
  const planReady = M.cats[S.sheet.o?.cat] && M.venues.some((v: Any) => v.id === S.sheet.v);
  const id = sectionOf(wanted) && (wanted !== 'plan' || planReady) ? wanted : 'tarih';
  if (id === shown) return;
  const next = VIEWS[id], opening = id === 'acilis'; document.documentElement.dataset.opening = opening ? '1' : ''; S.tab = opening ? 'canli' : id; save();
  if (view !== next) { view?.close?.(); newJob(); } shown = id;          // answers for the section that is left are thrown away
  drawNav(top, id, sectionOf(S.sheet.back) && S.sheet.back !== 'plan' ? S.sheet.back : 'tarih'); document.title = id === 'tarih' || opening ? 'Kampüs nabzı' : `${sectionOf(id)!.ad}, Kampüs nabzı`;
  if (view === next && view.turn) view.turn(opening); else { view = next; view.open(root); }
  if (byUser) { scrollTo(0, 0); root.focus({ preventScroll: true }); }
};

const start = (given?: Any): void => {
  let known = !!given; try { known ||= !!localStorage.getItem('kampus-nabzi-1'); } catch { /* no memory: everybody is new */ }
  restore(given);
  const id = location.hash.slice(1);
  const first = id || (known ? S.tab : 'acilis'); show(first); startControls(); warmUp();        // the opening is for the first visit; after that the last section opens
  addEventListener('hashchange', () => { const next = location.hash.slice(1) || first; if (next !== 'icerik') show(next, true); });
  const recolor = () => view?.recolor?.();
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
};

// Inside claude.ai the page is given the choices of the version before it
const hot = (globalThis as Any).claude?.hot;
hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(start); else start(hot?.data);
