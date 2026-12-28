// One day on campus: who is where at every hour, and the words for it. The sentences are those of the old page.
import { itself, hoursOf, knownWeek, needWeek, sceneOf } from '../core/clubs';
import { E, M, Pool } from '../core/engine';
import { clock, esc, facNames, hallName, num, round, targetName } from '../core/format';
import { S, told } from '../core/state';
import type { Any, EventWish } from '../core/types';

export const Q: Any = (globalThis as Any).createCrowd(M, E);
export type Goal = 'ders' | 'ara' | 'ev' | 'etkinlik';
export const GOALS: Record<Goal, string> = { ders: 'Derse', ara: 'Yemekhane, kütüphane, kafe', ev: 'Eve ya da şehre', etkinlik: 'Etkinliğe' };
export const KINDS = Object.keys(GOALS) as Goal[];
export const SCENES: [name: string, date: string, storm: boolean][] = [['Normal gün', '2027-03-24', false], ['Şehirde konser', '2027-03-19', false], ['Kar fırtınası', '2027-03-24', true], ['Vize haftası', '2027-03-30', false], ['Bayram', '2027-03-09', false], ['Üniversite şenliği', '2027-05-26', false], ['Kulüp etkinlikleri', '', false]];
/** The day of the shared week with the most events. null = the week is not worked out yet. */
export const busyDay = (): string | null => { const w = knownWeek(); if (!w) return null; const n: Record<string, number> = {}; for (const r of w.rows) if (r.joint) n[r.joint.date] = (n[r.joint.date] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1))[0] || S.wfrom; };

const HUB: Record<string, string> = { yemek: 'Merkezi yemekhane ve kafeler', kafe: 'Merkezi yemekhane ve kafeler', kutup: 'Kütüphane', cami: 'Üniversite Camii', sehir: 'Şehir' };
const venue = (id: string): Any => M.venues.find((v: Any) => v.id === id);
export const placeName = (p: string): string => HUB[p] || (p.startsWith('v:') ? venue(p.slice(2)) : M.hubs[p] || [...M.faculties, ...M.homes, ...M.stops].find((x: Any) => x.id === p)).ad;
const yearOf = (s: Any): string => s.dept ? `${s.dept} ${s.year}. sınıf${({ evening: ', ikinci öğretim', english: ', İngilizce' } as Any)[s.prog] || ''}` : `${s.fac.ad} ${s.year}. sınıf`;
export const degrees = (t: number): string => String(Math.round(t) || 0).replace('-', '−');
export const mine = (g: Any): boolean => !S.lwho || (S.lwho[0] === 't' ? g.type : g.s.fac.id) === S.lwho.slice(2);
export const eventName = (ev: Any): string => ev.ad || M.cats[ev.o.cat].ad;
/** Where a place is, in metres on the map. */
export const spotOf = (p: string): [number, number] | null => { const o = p.startsWith('v:') ? venue(p.slice(2)) : M.hubs[p] || [...M.faculties, ...M.homes, ...M.stops].find((x: Any) => x.id === p); return o?.lat ? E.xy(o) : null; };

export const dayKey = (): string => JSON.stringify([S.ldate, S.lcat, S.lh, S.lv, S.lkar, S.lopt, S.ilgi, S.stops, S.off, S.added, S.projects, S.gunler, S.vize, S.odev, S.tarih, S.bos, S.clubs, S.wfrom, told(S.ldate)]);

export class Day {
  key = ''; crowd: Any; see: Any; ev: Any = null; fests: Any[] = []; moments: Any[] = []; private taken: Any; private closed = false;
  get c(): Any { return this.crowd.c; }
  get K(): number { return this.crowd.K; }

  /** Works the chosen day out. null = something newer was chosen meanwhile. */
  static async of(current: () => boolean): Promise<Day | null> {
    const key = dayKey(); await needWeek(S.ldate, 1); if (!current()) return null;
    const sc = sceneOf(S.lkar, S.ldate, 1), c = E.day(S.ldate, sc), t = told(S.ldate), v = venue(S.lv);
    const o = itself({ cat: S.lcat, target: 'all', dur: 2, env: 'any', ...S.lopt, duyuru: t! > S.ldate ? null : t }, S.ldate, S.lh, S.lv, sc), r = S.lcat ? E.attend(o, c, S.lh, v, true) : null;
    // the other clubs that day, with the audience that is left when everybody's events are known
    const rest = sc.camp.filter(e => e.id !== o.self), all: Any = { ...sc, camp: r ? [...rest, { ...o, id: 'me', date: S.ldate, h: S.lh, v: S.lv }] : rest }, cd = E.day(S.ldate, all);
    const clubs: Any[] = rest.filter(e => e.date === S.ldate).map(e => { const q = { ...e, env: 'any', self: e.id }, k = E.attend(q, cd, e.h, venue(e.v), true); return k && { o: q, r: k, ad: e.ad }; }).filter(Boolean);
    // the same middle numbers as in the date check
    const mid = (o: EventWish | Any, r: Any, sc: Any): Promise<number> => Pool.run('trustOwn', [o, r, [r], sc]).then(([t]: Any) => Math.min(r.v.cap, round(t.n)));
    const [n, ...ns] = await Promise.all([r ? mid(o, r, sc) : 0, ...clubs.map(k => mid(k.o, k.r, all))]); if (!current()) return null; clubs.forEach((k, i) => { k.n = ns[i]; });
    const d = new Day(); d.key = key; d.crowd = Q.crowd(c, [r && { o, r, n, ad: sc.camp.find(e => e.id === o.self)?.ad }, ...clubs]); d.ev = r ? d.crowd.evs[0] : null;
    d.fests = E.fest(c).map((e: Any) => ({ fest: e, ad: e.ad, o: { dur: e.len, cat: e.cat }, r: { h: e.at, v: venue(e.yer) } }));
    d.closed = !!S.lcat && !r; d.taken = d.closed && rest.find(e => e.date === S.ldate && e.v === S.lv && e.h - .5 < S.lh + o.dur && S.lh - .5 < e.h + e.dur);
    d.moments = Q.moments(d.crowd); d.filter(); return d;
  }
  /** Counts only the students that are picked out. */
  filter(): void { this.see = Q.view(this.crowd, S.lwho ? mine : null); }

  get events(): Any[] { return [...this.crowd.evs, ...this.fests]; }
  /** The event at a place: the one now or next, or the last one of the day. */
  eventAt(p: string, t: number): Any { const l = this.events.filter(e => 'v:' + e.r.v.id === p).sort((a, b) => a.r.h - b.r.h); return l.find(e => t < e.r.h + e.o.dur + .3) || l.at(-1); }
  get eventPlaces(): string[] { return [...new Set(this.events.map(e => 'v:' + e.r.v.id))]; }
  at(p: string, t: number): number { const a = this.see.at[p]; if (!a) return 0; const i = Q.shown(t), f = (t - Q.T0) / Q.STEP - i, b = a[Math.min(i + 1, Q.STEPS - 1)]; return a[i] + (b - a[i]) * Math.max(0, Math.min(1, f)); }
  inside(p: string, t: number): number { return Math.round((p === 'yemek' ? this.at('yemek', t) + this.at('kafe', t) : this.at(p, t)) / this.K) * this.K; }
  walking(k: Goal, t: number): number { return this.see.W[k]?.[Q.shown(t)] || 0; }
  walkers(t: number): number { return KINDS.reduce((a, k) => a + this.walking(k, t), 0); }
  whereIs(g: Any, t: number): [number, number] | null { const l = this.crowd.active(t).find((q: Any) => q.g === g); if (l) { const p = Q.spot(l, t); return [p[0] + g.dx, p[1] + g.dy]; } const s = g.stays.find((q: Any) => q.in <= t && q.out > t); return s ? spotOf(s.p) : null; }

  /* ---------- in words ---------- */
  now(t: number): string {
    const sum = (l: string[]) => l.reduce((a, p) => a + this.at(p, t), 0), extra = this.eventPlaces.reduce((a, p) => a + this.inside(p, t), 0);
    return `Fakültelerde ${num(round(sum(M.faculties.map((f: Any) => f.id))))}, yemekhane, kütüphane ve kafelerde ${num(round(sum([...E.HALLS, 'kutup', 'kafe'])))}, yurtlarda ${num(round(sum(['kiz', 'bati'])))} öğrenci var.${extra >= 1 ? ` ${this.events.length > 1 ? 'Etkinliklerde' : 'Etkinlikte'} ${num(extra)} kişi.` : ''} Hava ${degrees(this.c.temp(t))} °C.`;
  }
  note(): string {
    const { c, ev } = this, say: string[] = [];
    if (c.hol) say.push(`${esc(c.hol.ad)}: öğrencilerin çoğu Erzurum dışında, kampüs neredeyse boş.`); else if (c.weekend) say.push('Hafta sonu ders yok: fakülteler boş, kütüphane ve yemekhane daha sakin, yurtta kalanların bir bölümü şehre iniyor.'); else if (c.exam) say.push(`${esc(c.period.ad)}: ders yok, yalnızca sınavı olanlar geliyor.`); else if (!c.ders) say.push(`${esc(c.period.ad)}: ders yok, kampüste çok az öğrenci var.`);
    const sit = E.sitting(c, 'all'); if (sit.facs.length && !c.weekend && !c.hol) say.push(`Vize haftası: ${facNames(sit.facs)}. Orada ders yok, yalnızca sınavı olanlar geliyor.`);
    for (const e of this.fests) say.push(`<b>${esc(e.ad)}</b>, ${clock(e.r.h)} - ${clock(e.r.h + e.o.dur)}, ${esc(e.r.v.ad)}.`);
    if (c.ram && !c.hol) say.push('Ramazan: öğlen yemekhaneye çok az kişi gidiyor.'); if (c.snow && c.ders) say.push('Kar: yurttan yürüyenler azalıyor, duraklar kalabalıklaşıyor.');
    if (this.taken) say.push(`Bu salon o saatte dolu: ${esc(this.taken.ad)}, ${hoursOf(this.taken)}.`); else if (this.closed) say.push('Bu salon o gün bu etkinlik için kullanılamıyor.');
    else if (ev) say.push(`<b>${esc(eventName(ev))}, ${clock(ev.r.h)} - ${clock(ev.r.h + ev.o.dur)}, ${esc(ev.r.v.ad)}: yaklaşık ${num(ev.n)} kişi.</b>${ev.o.target !== 'all' ? ` Kime: ${esc(targetName(ev.o.target))}.` : ''}`);
    const other = this.crowd.evs.filter((e: Any) => e !== ev); if (other.length) say.push(`${ev ? 'Aynı gün öteki kulüpler' : 'Kulüp etkinlikleri'}: ${other.map((e: Any) => `${esc(e.ad)} (${clock(e.r.h)}, ${esc(e.r.v.ad)}, yaklaşık ${num(e.n)} kişi)`).join(', ')}.`);
    return say.join(' ');
  }
  momentsHtml(): string {
    const { c } = this, T: Record<string, (m: Any) => string> = { ders: () => c.exam ? 'Sınava gidiş' : 'Derse gidiş', ara: m => m.t > 11.4 && m.t < 13.6 ? 'Öğle arası' : !c.ders && !c.exam || m.t > 17 ? 'Yemekhane ve kütüphaneye gidiş' : 'Ders arası', ev: m => (({ ders: c.exam ? 'Sınav çıkışı' : 'Ders çıkışı', etkinlik: 'Etkinlik çıkışı', yurt: 'Şehre gidiş', sehir: 'Şehirden dönüş' } as Record<string, string>)[m.was] || 'Eve dönüş'), etkinlik: () => 'Etkinliğe gidiş', basla: m => `Etkinliğe gidiş: ${esc(eventName(m.ev))}`, sehir: m => esc(m.e.ad), senlik: m => esc(m.e.ad) };
    return this.moments.map(m => `<li><button data-t="${m.t}"><b><span class="when">${clock(m.t)}</span> ${T[m.tur](m)}</b><small>${m.tur === 'basla' ? `Yaklaşık ${num(m.ev.n)} kişi, ${esc(m.ev.r.v.ad)}, başlangıç ${clock(m.ev.r.h)}` : m.tur === 'senlik' ? `Gün boyunca yaklaşık ${num(round(m.n))} öğrenci gidiyor, ${esc(hallName(m.e.yer))}` : m.tur === 'sehir' ? `Yurtlardan yaklaşık ${num(round(m.n))} öğrenci şehre gidiyor` : `${num(round(m.n))} öğrenci yolda, en kalabalık yer ${esc(E.markName(m.yer))}`}</small></button></li>`).join('') || '<li class="soft">Bu gün kampüste kalabalık bir an yok.</li>';
  }

  /** The student who is being followed: the whole day, stop by stop. */
  studentCard(g: Any, t: number): [title: string, body: string] {
    const T = M.types[g.type], row = (s: Any, i: number): string => {
      const l = this.crowd.legs.find((q: Any) => q.g === g && Math.abs(q.t0 - s.out) < 1e-9), stop = l && M.stops.find((q: Any) => q.id === l.a || q.id === l.b), now = s.in <= t && s.out > t;
      const text = s.e ? esc(s.e.ad) : s.why === 'ders' ? `${E.examOf(g.s, this.c) ? 'Sınav' : 'Ders'}, ${esc(placeName(s.p))}` : s.p === 'sehir' ? g.home === 'sehir' ? 'Şehirde, evde' : 'Şehirde' : s.why === 'etkinlik' ? `<b>${esc(eventName(g.ev))}</b>, ${esc(placeName(s.p))}` : esc(placeName(s.p));
      return `<li ${now ? 'aria-current="true"' : ''}><span>${i ? clock(s.in) : ''}</span><span>${text}${l ? `<small>${clock(l.t0)} ${stop?.id === l.a ? stop.ad : 'çıkış'}, ${Math.max(1, Math.round((l.t1 - l.t0) * 60))} dakika yürüyüş${stop?.id === l.b ? `, ${stop.ad}` : ''}</small>` : ''}</span></li>`;
    };
    return [yearOf(g.s), `<p class="soft">${T.ad} tipi: ${T.not.toLocaleLowerCase('tr')}. Bu grup onun gibi ${this.K} öğrenci.</p><ol class="stays">${g.stays.map(row).join('')}</ol>`];
  }
  /** Who is in a building right now. */
  placeCard(p: string, t: number): [title: string, body: string] {
    const l: Any[] = [...this.crowd.inside(p, t), ...(p === 'yemek' ? this.crowd.inside('kafe', t) : [])].filter(mine), n = this.inside(p, t), ev = p.startsWith('v:') ? this.eventAt(p, t) : null;
    let html = `<p class="sum"><span class="big">${num(n)}</span> kişi içeride</p>`;
    if (ev) {
      const come = this.crowd.legs.filter((q: Any) => q.b === p && (ev.fest || q.g.ev === ev) && mine(q.g)).map((q: Any) => q.a), c = (f: (a: string) => Any) => come.filter(f).length * this.K;
      html += `<p>Gelenlerin ${num(c(a => a === 'kiz' || a === 'bati'))} kadarı yurttan yürüyor, ${num(c(a => M.stops.some((s: Any) => s.id === a)))} kadarı duraktan, ${num(c(a => M.faculties.some((f: Any) => f.id === a) || M.hubs[a]))} kadarı dersten ya da kampüsten geliyor.</p>`;
      const e = this.crowd.agents.filter((g: Any) => (ev.fest ? g.items.some((x: Any) => x.e === ev.fest) : g.ev === ev) && mine(g));
      html += `<h3>Hangi öğrenci tipleri?</h3>${bars(this.group(e, g => M.types[g.type].ad).slice(0, 5))}<h3>Hangi fakülteler?</h3>${bars(this.group(e, g => g.s.fac.ad).slice(0, 5))}`;
    } else if (M.faculties.some((f: Any) => f.id === p)) {
      const cls = new Map<string, number>(); let idle = 0;
      for (const g of l) { const s = g.stays.find((q: Any) => q.p === p && q.in <= t && q.out > t); if (s.why === 'ders' && s.a - .3 <= t && s.b >= t) { const k = `${yearOf(g.s)}|${clock(s.a)} - ${clock(s.b)}`; cls.set(k, (cls.get(k) || 0) + this.K); } else idle += this.K; }
      const top = [...cls].sort((a, b) => b[1] - a[1]);
      html += top.length ? `<h3>Şimdi hangi ${this.c.exam || this.c.vize?.[p] ? 'sınavlar' : 'dersler'} var?</h3>${top.slice(0, 5).map(([k, m]) => { const [a, b] = k.split('|'); return `<div class="cls"><span>${esc(a.replace(placeName(p) + ' ', ''))}</span><span>${b}</span><b>${num(m)}</b></div>`; }).join('')}${top.length > 5 ? `<p class="soft">Ve ${top.length - 5} sınıf daha.</p>` : ''}` : '';
      if (idle) html += `<p>${num(idle)} öğrenci ${this.c.exam ? 'bekliyor' : 'ders arasında'} ya da çıkmak üzere.</p>`;
      if (n) html += `<h3>Hangi öğrenci tipleri?</h3>${bars(this.group(l, g => M.types[g.type].ad).slice(0, 4))}`;
    } else if (n) html += `<h3>Hangi fakülteler?</h3>${bars(this.group(l, g => g.s.fac.ad).slice(0, 5))}`;
    return [ev ? `${esc(eventName(ev))}, ${esc(placeName(p))}` : esc(placeName(p)), html];
  }
  private group(l: Any[], f: (g: Any) => string): [string, number][] { const m = new Map<string, number>(); for (const g of l) { const k = f(g); if (k != null) m.set(k, (m.get(k) || 0) + this.K); } return [...m].sort((a, b) => b[1] - a[1]); }
}
const bars = (list: [string, number][]): string => { const m = Math.max(1, ...list.map(q => q[1])); return list.map(([t, n]) => `<div class="count"><span>${esc(t)}</span><span><i style="width:${(n / m * 100).toFixed(1)}%"></i></span><span>${num(n)}</span></div>`).join(''); };
