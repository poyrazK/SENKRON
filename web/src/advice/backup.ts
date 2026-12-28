import { clock, dayName, esc, lowerFirst, num, seats } from '../core/format';
import type { Any, Part, Slot } from '../core/types';

const weather = (d: string) => `Hava tahminine ${d} günü bakın.`;
const RISK: Record<string, [name: string, check: (d: string) => string]> = {
  kar: ['Kar fırtınası', weather], yagmur: ['Yağmur', weather],
  salon: ['Salon iptal', d => `Salonu ${d} günü yeniden teyit edin.`], mac: ['Büyük maç', d => `Maç programına ${d} günü bakın.`],
};
const AS_IS = 'Olduğu gibi yapın';

const wayOut = (r: Slot, w: Any): string => w.step === 0 ? `Yeri değiştirin: ${esc(w.r.v.ad)}`
  : w.step === 1 ? `Saati değiştirin: ${clock(w.r.h)}${w.r.v === r.v ? '' : ', ' + esc(w.r.v.ad)}` : `Erteleyin: ${dayName(w.r.date)} ${clock(w.r.h)}`;

export interface Risk { ad: string; son: string; bak: string; sans: number; stay: number | null; n: number; yap: string; go: boolean; yoksa: { yap: string; n: number } | null }
/** For every risk: what to do, how many people then, and what is left if it cannot wait for another day. */
export const riskRows = (r: Slot, z: Any): Risk[] => z.list.map((q: Any): Risk => {
  const go = q.ways.find((w: Any) => w.go), day = q.ways.find((w: Any) => w.step < 2), n = (w: Any) => seats(w.r, w.n[0]), stay = q.stay && seats(r, q.stay[0]);
  return {
    ad: q.tur === 'salon' && r.v.open ? 'Yer iptal' : RISK[q.tur][0], son: q.karar, bak: RISK[q.tur][1](dayName(q.karar)), sans: q.sans && Math.round(q.sans * 100),
    stay, n: go ? n(go) : stay, yap: go ? wayOut(r, go) : q.stay ? AS_IS : 'Etkinliği iptal edin', go: !!go,
    yoksa: go?.step !== 2 ? null : day?.go ? { yap: wayOut(r, day), n: n(day) } : q.stay ? { yap: AS_IS, n: stay } : null,
  };
});

/** z = the last value of E.backup. */
export const backupPart = (r: Slot, z: Any): Part => {
  if (!z?.list.length) return null;
  const line = (q: Risk) => q.go ? `Yaklaşık ${num(q.n)} kişi gelir.${q.stay === null ? '' : ` Hiçbir şeyi değiştirmezseniz ${num(q.stay)}.`}`
    : q.stay === null ? 'O hafta uygun başka yer yok.' : `Yaklaşık ${num(q.n)} kişi gelir. Değiştirmek emeğe değmez.`;
  const note = (q: Risk) => `${q.sans ? `İhtimali yaklaşık %${q.sans}. ` : ''}${q.yoksa ? `Erteleyemezseniz: ${lowerFirst(q.yoksa.yap)}, yaklaşık ${num(q.yoksa.n)} kişi. ` : ''}${q.go ? q.bak : ''}`;
  return { title: 'Aksilik olursa ne yapmalı?', body: `<p class="soft">Normalde yaklaşık ${num(seats(r, z.base[0]))} kişi beklenir. Değişikliği yazılı günde duyurduğunuzu varsaydık.</p>
    <ul class="lines">${riskRows(r, z).map(q => `<li><b class="when">${q.ad}</b><span><b>${q.yap}</b><br>${line(q)}<small>${note(q)}</small></span></li>`).join('')}</ul>` };
};
