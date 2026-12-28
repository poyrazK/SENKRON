// Where to stand before an event, and what it brings. z = the last value of E.safeStands.
import { M } from '../core/engine';
import { clock, dayName, esc, listed, num, share } from '../core/format';
import { RARE } from '../core/words';
import type { Any, Part } from '../core/types';

export const crew = (s: Any): string => `${s.p} görevli, yaklaşık ${num(s.extra)} kişi daha`;
/** The faculties or departments a stand mainly brings people from. */
const fromWhere = (s: Any): string => s.kim.length < 2 ? '' : `En çok ${listed(s.kim.slice(0, 3).map(([ad, n]: [string, number]) => `${esc(ad)} (${share(n)})`))} öğrencilerini getirir. `;
/** Why one more day is not worth it. */
const noMore = (z: Any): string => !z.next || z.next.extra >= M.stant.enAz ? '' : `<p class="soft"><b>${z.stands.length === 1 ? 'Neden ikinci bir gün yok?' : 'Neden daha fazla stant yok?'}</b> En iyisi ${dayName(z.next.date)} ${clock(z.next.from)}, ${esc(z.next.ad)} olurdu ama yalnızca yaklaşık ${num(Math.max(1, z.next.extra))} kişi daha getirir.${z.next.yeni < .7 ? ` Oradan geçenlerin ${share(1 - z.next.yeni)} kadarı zaten öteki stantla karşılaşıyor.` : ''}</p>`;

export const standsPart = (z: Any): Part => {
  const title = 'Bu etkinlik için stant'; if (!z) return { title, body: '<p class="soft">Stantlar farklı tahminlerle deneniyor.</p>' };
  const often = Math.round(z.often[0] * 100);
  if (!z.stands.length) return { title, body: `<p>${z.full[0] ? 'Salon zaten doluyor, stant kurmaya gerek yok.' : z.often[0] >= RARE ? `<b>Stant kurmayın.</b> Denemelerin %${often} kadarında salon kendiliğinden doluyor, stant o zaman boşa gider.` : `<b>Stant kurmayın.</b> Hiçbir stant en az ${M.stant.enAz} kişi getirip harcanan saate değmiyor. Tanıtımı başka yoldan yapın.`}</p>` };
  return { title, body: `<p>${z.stands.length === 1 ? 'Bu stantla' : `Bu ${z.stands.length} stantla`} yaklaşık ${num(z.total)} kişi daha gelir. Toplam ${num(z.hours)} görevli saati.${z.often[0] >= .1 ? ` Denemelerin %${often} kadarında salon kendiliğinden doluyor; o zaman stant bir şey eklemez.` : ''}</p>
    <ul class="lines">${z.stands.map((s: Any) => `<li><b class="when">${dayName(s.date)}</b><span><b>${clock(s.from)} - ${clock(s.to)}</b> ${esc(s.ad)}<small>${crew(s)}. ${fromWhere(s)}${s.yeni < .95 ? `Geçenlerin ${share(s.yeni)} kadarı etkinliği stantta ilk kez görür. ` : ''}${z.sure.kez} denemenin ${s.ok} tanesinde emeğe değdi.</small></span></li>`).join('')}</ul>${noMore(z)}` };
};
