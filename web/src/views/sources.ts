import type { View } from '../ui/view';

export const sourcesView: View = {
  open(root) {
    root.innerHTML = `<main class="page away"><h1>Kaynaklar ve tahminler</h1>
<p>Resmi kaynaktan: Mühendislik ders programları, fakültenin öğrenci sayısı, akademik takvim, aylık yağışlı gün sayısı (Meteoroloji), Nenehatun, Mühendislik salonu ve stat kapasiteleri (Atatürk Üniversitesi). Bina, yol, yurt ve stadyum konumları OpenStreetMap'ten. Bayram, milli maç ve AÖF sınav tarihleri haber sitelerinden.</p>
<p>Tahmin: diğer fakültelerin ders programları ve öğrenci sayıları, ilgi puanları, öteki salonların kapasiteleri, kampüs durakları, fakültelerin vize ve proje teslim haftaları, özel günlerin ve kampüs şenliklerinin etkisi, vizeden sonraki rahatlama, ilk sıcak günler, derbi günleri, maça ve konsere gidenlerin sayısı ve yola çıkma saati, canlı haritadaki yürüme hızı ve derse ya da etkinliğe ne kadar erken gelindiği, etkinliklerin birbirinden öğrenci çekme payı, dersi olmadığı gün yalnızca bir etkinlik için otobüse binen öğrencilerin payı, kısa programın ilgiyi ne kadar azalttığı, günün saatinin etkisi (ders sonrası keyif, yorgunluk, öğle arası, ertesi sabahın erken dersi), duyurunun yayılma hızı, yağmurun ya da kar fırtınasının etkinlik saatine denk gelme ihtimali, o havada gelenlerin payı, değişikliği hemen duyanların payı ve stantta konuşulan öğrencinin gelme oranı, her gün aynı saatte aynı yoldan geçenlerin payı ve ikinci kez stant görenlerde kalan etki, bir fakültede yapılan duyuru turunun ulaştığı öğrenci sayısı ve etkisi. Ortak haftadaki kulüpler örnektir. Hepsi değiştirilebilir. Sağlamlık denemesinde bu tahminlerin hepsi birlikte, her denemede rastgele artırılıp azaltılır; resmi veriler sabit kalır. Fen ve Güzel Sanatlar fakültelerinin yeri haritada yaklaşık.</p>
<p class="soft">Harita verisi © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>, ODbL.</p></main>`;
  },
};
