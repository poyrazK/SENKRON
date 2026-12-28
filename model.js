// Every assumption of the model lives here. Change numbers here, never in engine.js.
// src: 'osm' = position from OpenStreetMap, 'tahmin' = our guess, must be checked on campus.
globalThis.MODEL = {
  // Event categories. weekend = weekend multiplier. aksam = is it something for the evening? 1 = only after the day's classes, -1 = only in working hours, 0 = any time ('tahmin')
  cats: {
    spor:    { ad: 'Spor',                 weekend: 1.1, aksam: .35 },
    tiyatro: { ad: 'Tiyatro ve sanat',     weekend: 1.0, aksam: .5 },
    muzik:   { ad: 'Konser ve müzik',      weekend: 1.1, aksam: .6 },
    tekno:   { ad: 'Teknoloji',            weekend: .9, aksam: -.35 },
    kariyer: { ad: 'Kariyer',              weekend: .55, aksam: -.6 },
    espor:   { ad: 'Oyun ve e-spor',       weekend: 1.2, aksam: .4 },
    sosyal:  { ad: 'Topluluk', weekend: .9, aksam: -.4 },
    seminer: { ad: 'Akademik seminer',     weekend: .4, aksam: -.7 },
    yemek:   { ad: 'Yemek ve festival',    weekend: 1.1, aksam: 0 },
    sinema:  { ad: 'Sinema',               weekend: 1.1, aksam: .6 },
  },

  // Student types: interest per category, 0..100. 'tahmin' until the survey replaces it.
  types: {
    uretici:   { ad: 'Üretici',         not: 'Kod yazar, proje yapar, yarışmaya girer', ilgi: { spor: 30, tiyatro: 12, muzik: 35, tekno: 92, kariyer: 60, espor: 60, sosyal: 25, seminer: 50, yemek: 45, sinema: 40 } },
    taraftar:  { ad: 'Taraftar',        not: 'Maç kaçırmaz, halı sahaya gider',         ilgi: { spor: 95, tiyatro: 8,  muzik: 45, tekno: 20, kariyer: 30, espor: 50, sosyal: 25, seminer: 8,  yemek: 60, sinema: 35 } },
    sanatci:   { ad: 'Sanatsever',      not: 'Tiyatro, sergi ve konser takip eder',     ilgi: { spor: 15, tiyatro: 92, muzik: 80, tekno: 18, kariyer: 25, espor: 15, sosyal: 50, seminer: 35, yemek: 50, sinema: 85 } },
    sosyal:    { ad: 'Sosyal',          not: 'Arkadaşları neredeyse orada',             ilgi: { spor: 50, tiyatro: 45, muzik: 85, tekno: 20, kariyer: 35, espor: 30, sosyal: 85, seminer: 15, yemek: 92, sinema: 65 } },
    kariyerci: { ad: 'Kariyer odaklı',  not: 'Staj, sertifika ve bağlantı arar',        ilgi: { spor: 25, tiyatro: 20, muzik: 30, tekno: 60, kariyer: 95, espor: 15, sosyal: 45, seminer: 65, yemek: 40, sinema: 30 } },
    oyuncu:    { ad: 'Oyuncu',          not: 'Akşamları çevrim içi, turnuvaya gelir',   ilgi: { spor: 25, tiyatro: 10, muzik: 35, tekno: 60, kariyer: 20, espor: 95, sosyal: 15, seminer: 12, yemek: 50, sinema: 60 } },
    akademik:  { ad: 'Akademik',        not: 'Kütüphanede yaşar, derse öncelik verir',  ilgi: { spor: 12, tiyatro: 35, muzik: 25, tekno: 40, kariyer: 55, espor: 10, sosyal: 30, seminer: 85, yemek: 30, sinema: 35 } },
    yogun:     { ad: 'Çalışan',         not: 'Part-time işi var, dersten sonra gider',  ilgi: { spor: 25, tiyatro: 10, muzik: 25, tekno: 20, kariyer: 45, espor: 15, sosyal: 10, seminer: 10, yemek: 35, sinema: 20 } },
  },

  // Faculties. n = students who come to the campus, mix = student types in percent, yil = years of study if not 4, myo = a vocational school, not a faculty.
  // Official (June 2025, face to face): 36,995 undergraduates and 14,076 in vocational schools, some of them in other towns. Only the size of engineering is published, the others are shared out by the
  // places filled in the 2024 entrance exam ('tahmin'). Medicine counts the guests from two other universities. Left out: postgraduates, who are rarely on campus by day, and the schools in Oltu and other towns
  faculties: [
    { id: 'muh', ad: 'Mühendislik', lat: 39.90114, lon: 41.24371, src: 'osm', n: 3402, evening: 564,             // official: 2,838 day and 564 evening students; split over departments equally
      mix: { uretici: 27, taraftar: 20, sanatci: 4, sosyal: 12, kariyerci: 13, oyuncu: 14, akademik: 5, yogun: 5 },
      depts: ['Bilgisayar', 'Elektrik-Elektronik', 'Makine', 'İnşaat', 'Endüstri', 'Kimya', 'Çevre', 'Metalurji ve Malzeme', 'Yazılım', 'Yapay Zeka ve Veri'],
      lastYear: { 'Yapay Zeka ve Veri': 3 } },   // the 2024-2025 timetables only have a first year, so there is no fourth year yet
    { id: 'edb', ad: 'Edebiyat', lat: 39.89454, lon: 41.2263, src: 'osm', n: 4600, mix: { uretici: 3, taraftar: 14, sanatci: 27, sosyal: 23, kariyerci: 7, oyuncu: 6, akademik: 12, yogun: 8 } },
    { id: 'iib', ad: 'İktisadi ve İdari Bilimler', lat: 39.89928, lon: 41.24548, src: 'osm', n: 3500, mix: { uretici: 5, taraftar: 24, sanatci: 8, sosyal: 23, kariyerci: 18, oyuncu: 9, akademik: 5, yogun: 8 } },
    { id: 'egt', ad: 'Eğitim', lat: 39.8996, lon: 41.24377, src: 'osm', n: 3700, mix: { uretici: 5, taraftar: 14, sanatci: 18, sosyal: 28, kariyerci: 9, oyuncu: 6, akademik: 14, yogun: 6 } },
    { id: 'tip', ad: 'Tıp', lat: 39.90124, lon: 41.24114, src: 'osm', n: 2500, yil: 6, mix: { uretici: 6, taraftar: 12, sanatci: 13, sosyal: 16, kariyerci: 12, oyuncu: 7, akademik: 32, yogun: 2 } },
    { id: 'dis', ad: 'Diş Hekimliği', lat: 39.89837, lon: 41.24243, src: 'osm', n: 1050, yil: 5, mix: { uretici: 5, taraftar: 12, sanatci: 14, sosyal: 20, kariyerci: 14, oyuncu: 7, akademik: 26, yogun: 2 } },
    { id: 'huk', ad: 'Hukuk', lat: 39.89574, lon: 41.2339, src: 'osm', n: 1100, mix: { uretici: 2, taraftar: 14, sanatci: 17, sosyal: 20, kariyerci: 20, oyuncu: 4, akademik: 19, yogun: 4 } },
    { id: 'ecz', ad: 'Eczacılık', lat: 39.89645, lon: 41.23672, src: 'osm', n: 600, yil: 5, mix: { uretici: 5, taraftar: 10, sanatci: 14, sosyal: 20, kariyerci: 16, oyuncu: 6, akademik: 26, yogun: 3 } },
    { id: 'mim', ad: 'Mimarlık ve Tasarım', lat: 39.89321, lon: 41.2311, src: 'osm', n: 1200, mix: { uretici: 20, taraftar: 9, sanatci: 32, sosyal: 17, kariyerci: 10, oyuncu: 6, akademik: 3, yogun: 3 } },
    { id: 'ilt', ad: 'İletişim', lat: 39.90272, lon: 41.23456, src: 'osm', n: 1800, mix: { uretici: 9, taraftar: 18, sanatci: 23, sosyal: 27, kariyerci: 9, oyuncu: 7, akademik: 2, yogun: 5 } },
    { id: 'zir', ad: 'Ziraat', lat: 39.90276, lon: 41.23696, src: 'osm', n: 1600, mix: { uretici: 9, taraftar: 23, sanatci: 6, sosyal: 22, kariyerci: 10, oyuncu: 9, akademik: 8, yogun: 13 } },
    { id: 'sag', ad: 'Sağlık Bilimleri', lat: 39.89948, lon: 41.24009, src: 'osm', n: 950, mix: { uretici: 3, taraftar: 10, sanatci: 16, sosyal: 31, kariyerci: 13, oyuncu: 4, akademik: 17, yogun: 6 } },
    { id: 'ila', ad: 'İlahiyat', lat: 39.89972, lon: 41.24796, src: 'osm', n: 1300, mix: { uretici: 3, taraftar: 15, sanatci: 11, sosyal: 32, kariyerci: 6, oyuncu: 4, akademik: 23, yogun: 6 } },
    { id: 'spr', ad: 'Spor Bilimleri', lat: 39.89827, lon: 41.25425, src: 'osm', n: 1400, mix: { uretici: 2, taraftar: 58, sanatci: 4, sosyal: 21, kariyerci: 4, oyuncu: 5, akademik: 1, yogun: 5 } },
    { id: 'fen', ad: 'Fen', lat: 39.8994, lon: 41.24426, src: 'tahmin', n: 1600, mix: { uretici: 14, taraftar: 14, sanatci: 11, sosyal: 18, kariyerci: 10, oyuncu: 10, akademik: 16, yogun: 7 } },
    { id: 'gsf', ad: 'Güzel Sanatlar', lat: 39.89772, lon: 41.24885, src: 'tahmin', n: 900, mix: { uretici: 5, taraftar: 5, sanatci: 63, sosyal: 14, kariyerci: 3, oyuncu: 4, akademik: 2, yogun: 4 } },
    { id: 'hem', ad: 'Hemşirelik', lat: 39.90029, lon: 41.23786, src: 'tahmin', n: 1700, mix: { uretici: 2, taraftar: 9, sanatci: 16, sosyal: 32, kariyerci: 13, oyuncu: 4, akademik: 17, yogun: 7 } },
    { id: 'vet', ad: 'Veteriner', lat: 39.90329, lon: 41.23895, src: 'tahmin', n: 750, yil: 5, mix: { uretici: 5, taraftar: 18, sanatci: 11, sosyal: 21, kariyerci: 10, oyuncu: 7, akademik: 23, yogun: 5 } },
    { id: 'tur', ad: 'Turizm', lat: 39.89444, lon: 41.23508, src: 'tahmin', n: 1500, mix: { uretici: 3, taraftar: 18, sanatci: 15, sosyal: 32, kariyerci: 12, oyuncu: 6, akademik: 2, yogun: 12 } },
    { id: 'shm', ad: 'Sağlık Hizmetleri MYO', lat: 39.89648, lon: 41.25625, src: 'osm', n: 3400, yil: 2, myo: 1, mix: { uretici: 3, taraftar: 14, sanatci: 14, sosyal: 31, kariyerci: 14, oyuncu: 7, akademik: 7, yogun: 10 } },
    { id: 'tbm', ad: 'Teknik Bilimler MYO', lat: 39.90001, lon: 41.2531, src: 'tahmin', n: 1800, yil: 2, myo: 1, mix: { uretici: 19, taraftar: 27, sanatci: 4, sosyal: 15, kariyerci: 8, oyuncu: 13, akademik: 1, yogun: 13 } },
    { id: 'sbm', ad: 'Sosyal Bilimler MYO', lat: 39.89835, lon: 41.25506, src: 'tahmin', n: 1700, yil: 2, myo: 1, mix: { uretici: 4, taraftar: 20, sanatci: 11, sosyal: 28, kariyerci: 13, oyuncu: 9, akademik: 2, yogun: 13 } },
  ],
  years: 4,
  // Weekly timetables of the faculties whose own ones could not be reached ('tahmin'). hafta = the five days of a class, one letter each, by year of study; the engine shuffles the days and draws their hours,
  // so the kind of week is right for the subject but not the hour of a lecture. t = lectures in the morning and the afternoon, s = morning, o = afternoon, l = lecture and laboratory, a = studio or workshop
  // all day, k = hospital or clinic, u = practice in a school, hospital or company in town (busy, but not on campus), b = no class. gun = the hours such a day can have, with their weights.
  // cuma = chance that the lightest day is put on Friday, as in the published engineering timetables
  ders: {
    cuma: .3,
    // where a school publishes its real timetables; tools/read-timetables.py can read them, and then they replace the made-up ones
    sayfa: { huk: 'https://atauni.edu.tr/hukuk-fakultesi/ders-programlari/', tip: 'https://atauni.edu.tr/tip-fakultesi/2025-2026-tip-fakultesi-ders-programlari-2/', shm: 'https://atauni.edu.tr/saglik-hizmetleri-meslek-yuksekokulu/ders-programlari/' },
    gun: {
      t: [[25, [[9, 12], [13, 15]]], [20, [[8, 10], [13, 16]]], [15, [[10, 12], [13, 16]]], [10, [[9, 12], [14, 16]]], [10, [[8, 12], [13, 15]]], [10, [[9, 11], [14, 17]]], [10, [[10, 13], [14, 16]]]],
      s: [[30, [[9, 12]]], [20, [[8, 12]]], [20, [[8, 11]]], [15, [[10, 12]]], [15, [[10, 13]]]],
      o: [[30, [[13, 16]]], [20, [[13, 17]]], [20, [[13, 15]]], [20, [[15, 17]]], [10, [[12, 15]]]],
      l: [[40, [[10, 12], [13, 17]]], [30, [[8, 10], [13, 16]]], [30, [[8, 12], [13, 15]]]],
      a: [[40, [[9, 12], [13, 17]]], [35, [[8, 12], [13, 17]]], [25, [[9, 12], [13, 16]]]],
      k: [[60, [[8, 12], [13, 16]]], [40, [[8, 12], [13, 17]]]],
      u: [[60, [[8, 15]]], [40, [[9, 13]]]],
      b: [[1, []]],
    },
    hafta: {
      edb: ['tttso', 'ttsso', 'ttsob', 'tsoob'], iib: ['tttso', 'ttsso', 'ttsob', 'tsoob'], egt: ['tttso', 'tttso', 'ttsso', 'tsoub'], tip: ['tttll', 'tttll', 'tttts', 'kkkks', 'kkkkk', 'kkkkk'],
      dis: ['tttll', 'ttlls', 'ttkkl', 'skkkk', 'kkkkk'], huk: ['tttso', 'tttso', 'ttsso', 'ttsob'], ecz: ['ttlls', 'ttlls', 'ttlls', 'tlsob', 'uuusb'], mim: ['aatso', 'aatso', 'aatob', 'aasbb'],
      ilt: ['tttso', 'ttaso', 'tasob', 'tsoub'], zir: ['ttlso', 'ttlso', 'tllsb', 'lsoub'], sag: ['tttso', 'ttkso', 'tkkso', 'skkub'], ila: ['tttts', 'tttso', 'ttsso', 'tsoub'], spr: ['ttsso', 'ttsso', 'tsoob', 'tsoub'],
      fen: ['tttls', 'ttlls', 'tllso', 'tlsob'], gsf: ['aatso', 'aaatb', 'aaasb', 'aasob'], hem: ['tttls', 'ttkls', 'tkkso', 'skkkk'], vet: ['tttll', 'tttll', 'ttlls', 'tkkls', 'kkkkk'], tur: ['tttso', 'ttaso', 'ttsob', 'tsoub'],
      shm: ['tttso', 'tkkso'], tbm: ['ttlls', 'tlsub'], sbm: ['tttso', 'ttsob'],
    },
  },
  spring: '2027-02-08',   // from this day the spring timetables apply

  // Venues. fit = how well each category works there (missing = not possible), sinav = national exams are held there, meydan = a square without seats.
  // The last ones are small rooms: every faculty has some, but nobody publishes a list, so they stand for the usual sizes in every part of the campus
  venues: [
    { id: 'nene', ad: 'Nenehatun Kültür Merkezi', lat: 39.89813, lon: 41.25042, src: 'resmi', cap: 510, open: 0, fit: { tiyatro: 1, muzik: .95, sinema: .85, seminer: .8, kariyer: .85, tekno: .7, sosyal: .8, espor: .7, spor: .45 } },
    { id: 'muhk', ad: 'Mühendislik konferans salonu', lat: 39.90114, lon: 41.24371, src: 'resmi', cap: 350, open: 0, sinav: 1, fit: { tekno: 1, kariyer: 1, seminer: 1, espor: .8, sinema: .6, sosyal: .65, tiyatro: .45 } },
    { id: 'iibk', ad: 'İİBF konferans salonu', lat: 39.89928, lon: 41.24548, src: 'tahmin', cap: 250, open: 0, sinav: 1, fit: { kariyer: 1, seminer: 1, tekno: .85, sinema: .6, sosyal: .7, tiyatro: .5 } },
    { id: 'edbk', ad: 'Edebiyat konferans salonu', lat: 39.89454, lon: 41.2263, src: 'tahmin', cap: 250, open: 0, sinav: 1, fit: { tiyatro: .7, seminer: 1, sinema: .7, sosyal: .7, muzik: .5, kariyer: .85, tekno: .7 } },
    { id: 'tipa', ad: 'Tıp Fakültesi amfileri', lat: 39.90271, lon: 41.24105, src: 'osm', cap: 300, open: 0, sinav: 1, fit: { seminer: 1, kariyer: .85, tekno: .8, sinema: .6, sosyal: .6 } },
    { id: 'bess', ad: 'BESYO spor salonu', lat: 39.89827, lon: 41.25425, src: 'osm', cap: 800, open: 0, fit: { spor: 1, espor: .8, muzik: .6, yemek: .45, kariyer: .5 } },
    { id: 'stad', ad: 'Kampüs stadı (merkez)', lat: 39.89946, lon: 41.25111, src: 'resmi', cap: 3000, open: 1, fit: { spor: 1, muzik: .95, yemek: .9, sinema: .7, sosyal: .7 } },
    { id: 'bstd', ad: 'BESYO stadı', lat: 39.89687, lon: 41.25428, src: 'osm', cap: 1500, open: 1, fit: { spor: 1, muzik: .8, yemek: .8, sosyal: .6 } },
    { id: 'kkar', ad: 'Kâzım Karabekir Stadyumu', lat: 39.91116, lon: 41.23811, src: 'osm', cap: 20000, open: 1, fit: { spor: 1, muzik: .9 } },
    { id: 'buz',  ad: 'Buz Hokeyi Arena', lat: 39.9135, lon: 41.23054, src: 'osm', cap: 2500, open: 0, fit: { spor: 1, muzik: .7, espor: .6 } },
    { id: 'fuar', ad: 'Recep Tayyip Erdoğan Fuar Merkezi', lat: 39.9140, lon: 41.23863, src: 'osm', cap: 4000, open: 0, fit: { kariyer: 1, tekno: 1, yemek: .85, espor: .95, muzik: .75, sosyal: .7, tiyatro: .4 } },
    { id: 'kutm', ad: 'Kütüphane önü', lat: 39.90085, lon: 41.2459, src: 'osm', cap: 700, open: 1, meydan: 1, fit: { sosyal: 1, yemek: 1, muzik: .85, tekno: .6, tiyatro: .5, sinema: .5 } },
    { id: 'medi', ad: 'Merkezi yemekhane önü', lat: 39.89835, lon: 41.2471, src: 'osm', cap: 500, open: 1, meydan: 1, fit: { sosyal: 1, yemek: 1, muzik: .75, kariyer: .5 } },
    { id: 'pikn', ad: 'Üniversite piknik alanı', lat: 39.90533, lon: 41.24151, src: 'osm', cap: 1500, open: 1, meydan: 1, fit: { yemek: 1, muzik: .85, sosyal: .9, spor: .6, sinema: .6 } },
    { id: 'bowl', ad: 'Bowling salonu', lat: 39.89842, lon: 41.24921, src: 'osm', cap: 120, open: 0, fit: { espor: 1, sosyal: .85, yemek: .6 } },
    { id: 'cine', ad: 'Cinetekno (Teknokent)', lat: 39.89311, lon: 41.23932, src: 'osm', cap: 180, open: 0, fit: { sinema: 1, tekno: .8, espor: .7, seminer: .7, tiyatro: .4 } },
    { id: 'muze', ad: 'Biyoçeşitlilik Bilim Müzesi', lat: 39.89384, lon: 41.2306, src: 'osm', cap: 120, open: 0, fit: { seminer: .9, sosyal: .7, tiyatro: .45 } },
    { id: 'muhs', ad: 'Mühendislik seminer salonu', lat: 39.9008, lon: 41.2431, src: 'tahmin', cap: 90, open: 0, sinav: 1, fit: { kariyer: 1, seminer: 1, tekno: .95, espor: .75, sosyal: .7, sinema: .55 } },
    { id: 'iibs', ad: 'İİBF seminer salonu', lat: 39.8989, lon: 41.2451, src: 'tahmin', cap: 80, open: 0, sinav: 1, fit: { kariyer: 1, seminer: 1, tekno: .8, sosyal: .7, sinema: .55 } },
    { id: 'egts', ad: 'Eğitim Fakültesi salonu', lat: 39.8996, lon: 41.2434, src: 'tahmin', cap: 150, open: 0, sinav: 1, fit: { seminer: 1, kariyer: .9, tiyatro: .75, sosyal: .8, muzik: .65, tekno: .75, sinema: .65 } },
    { id: 'edbs', ad: 'Edebiyat seminer salonu', lat: 39.8949, lon: 41.2269, src: 'tahmin', cap: 90, open: 0, sinav: 1, fit: { seminer: 1, kariyer: .9, tiyatro: .65, sosyal: .75, muzik: .5, tekno: .7, sinema: .65 } },
    { id: 'huks', ad: 'Hukuk seminer salonu', lat: 39.8956, lon: 41.2344, src: 'tahmin', cap: 100, open: 0, sinav: 1, fit: { seminer: 1, kariyer: 1, tekno: .75, sosyal: .7, tiyatro: .5, sinema: .55 } },
    { id: 'tips', ad: 'Tıp seminer salonu', lat: 39.9015, lon: 41.2405, src: 'tahmin', cap: 80, open: 0, sinav: 1, fit: { seminer: 1, kariyer: .95, tekno: .8, sosyal: .65, sinema: .5 } },
    { id: 'gsfs', ad: 'Güzel Sanatlar küçük sahne', lat: 39.8978, lon: 41.2491, src: 'tahmin', cap: 130, open: 0, fit: { tiyatro: .95, muzik: .95, sinema: .75, sosyal: .8, seminer: .75, kariyer: .6 } },
    { id: 'myos', ad: 'Meslek yüksekokulları salonu', lat: 39.8979, lon: 41.2557, src: 'tahmin', cap: 100, open: 0, sinav: 1, fit: { seminer: 1, kariyer: 1, tekno: .85, sosyal: .75, tiyatro: .55, espor: .65, sinema: .6 } },
    { id: 'besk', ad: 'BESYO küçük salon', lat: 39.8985, lon: 41.2537, src: 'tahmin', cap: 150, open: 0, fit: { spor: .95, espor: .75, sosyal: .6, muzik: .5 } },
    { id: 'kulp', ad: 'Öğrenci kulüpleri odası', lat: 39.8986, lon: 41.2478, src: 'tahmin', cap: 45, open: 0, fit: { sosyal: .95, espor: .85, seminer: .75, kariyer: .7, tekno: .75, sinema: .7, tiyatro: .5, muzik: .6, yemek: .6 } },
  ],

  // Where students sleep and arrive. share = share of all students.
  homes: [
    { id: 'kiz',  ad: 'Kız yurtları (doğu)', lat: 39.8952, lon: 41.2512, src: 'osm', share: .18, yurt: 1 },
    { id: 'bati', ad: 'KYK yurtları (batı)', lat: 39.8909, lon: 41.2305, src: 'osm', share: .14, yurt: 1 },
    { id: 'sehir', ad: 'Şehir (duraklar)', share: .68, yurt: 0 },
  ],
  // Campus stops are missing in OSM. pull = share of city students using it before distance counts.
  stops: [
    { id: 'd1', ad: 'Kuzeydoğu kapı durağı', lat: 39.9052, lon: 41.2539, src: 'tahmin', pull: 1.4 },
    { id: 'd2', ad: 'Rektörlük durağı', lat: 39.9024, lon: 41.2484, src: 'tahmin', pull: 1.2 },
    { id: 'd3', ad: 'Tıp kavşağı durağı', lat: 39.9019, lon: 41.2404, src: 'tahmin', pull: 1 },
    { id: 'd4', ad: 'KYK / yemekhane durağı', lat: 39.8972, lon: 41.2482, src: 'tahmin', pull: 1 },
    { id: 'd5', ad: 'Hastane kavşağı durağı', lat: 39.8945, lon: 41.2404, src: 'tahmin', pull: .7 },
    { id: 'd6', ad: 'Batı kampüs durağı', lat: 39.8950, lon: 41.2288, src: 'tahmin', pull: .9 },
  ],
  // pay = dining hall: how many eat there before distance counts. The university has eight; nobody publishes where all of them are, so three estimated ones stand for the others
  hubs: {
    yemek: { ad: 'Merkezi yemekhane', lat: 39.89835, lon: 41.2471, pay: 1 },
    yemt:  { ad: 'Tıp yemekhanesi', lat: 39.9021, lon: 41.2391, src: 'tahmin', pay: .6 },
    yemb:  { ad: 'Batı kampüs yemekhanesi', lat: 39.8944, lon: 41.2291, src: 'tahmin', pay: .6 },
    yemm:  { ad: 'Meslek yüksekokulları yemekhanesi', lat: 39.8972, lon: 41.2557, src: 'tahmin', pay: .5 },
    kutup: { ad: 'Kütüphane', lat: 39.90085, lon: 41.2459 },
    kafe:  { ad: 'Kampüs kafeler', lat: 39.8983, lon: 41.2473 },
    cami:  { ad: 'Üniversite Camii', lat: 39.89764, lon: 41.25214 },
  },
  // Names for a stand position: nearest one within 160 m
  marks: [
    ['Mühendislik Fakültesi', 39.90114, 41.24371], ['Kütüphane', 39.90125, 41.24564], ['Rektörlük', 39.90156, 41.2477],
    ['Merkezi yemekhane', 39.89807, 41.24666], ['İİBF', 39.89928, 41.24548], ['Eğitim Fakültesi', 39.8996, 41.24377],
    ['Tıp Fakültesi', 39.90124, 41.24114], ['Tıp kavşağı', 39.90233, 41.23999], ['İletişim Fakültesi', 39.90272, 41.23456],
    ['Ziraat Fakültesi', 39.90276, 41.23696], ['İlahiyat Fakültesi', 39.89972, 41.24796], ['Nenehatun Kültür Merkezi', 39.89813, 41.25042],
    ['Kampüs stadı', 39.89946, 41.25111], ['BESYO', 39.89827, 41.25425], ['KYK İl Müdürlüğü', 39.89675, 41.24785],
    ['Kız yurtları', 39.8952, 41.2512], ['Diş Hekimliği', 39.89837, 41.24243], ['Öğrenci İşleri', 39.8969, 41.24446],
    ['Hastane kavşağı', 39.8945, 41.2404], ['Eczacılık Fakültesi', 39.89645, 41.23672], ['Hukuk Fakültesi', 39.89574, 41.2339],
    ['Mimarlık Fakültesi', 39.89321, 41.2311], ['Edebiyat Fakültesi', 39.89454, 41.2263], ['Batı KYK yurtları', 39.8909, 41.2305],
    ['Üniversite Market', 39.90325, 41.25308], ['Kuzeydoğu kapı', 39.9052, 41.2539], ['Yabancı Diller', 39.90001, 41.24182],
    ['Sağlık Bilimleri', 39.89948, 41.24009], ['Çalışma Salonu', 39.89732, 41.24547], ['Üniversite Camii', 39.89764, 41.25214],
  ],

  local: .28,          // students whose family lives in Erzurum: they stay in holidays
  attendClass: .78,    // share of enrolled students who really go to class
  conv: .15,           // share of interested, free, nearby students who show up at normal promotion, in an audience of kitle.kisi students
  // An event made for a small group draws a bigger share of it ('tahmin'): friends tell each other and a teacher asks them to come. kisi = size of the audience for which conv holds as it is,
  // us = how fast the share falls as the audience grows (0 = not at all), en = how many times conv it can be at most, az = an event for fewer people than this is not worth the work
  kitle: { kisi: 12000, us: .4, en: 4, az: 15 },
  // An empty hall spoils an event ('tahmin'). yari = share of the seats from which a hall feels full, bos = what every person counts in a nearly empty one (a hall that is a third full loses little), meydan = the same on a square without seats, which never looks as empty, az = below this share we look for a smaller hall
  dolu: { yari: .5, bos: .35, meydan: .8, az: .25 },
  promo: { az: .6, normal: 1, guclu: 1.6 },
  // Announcing takes time ('tahmin'): after `gun` class days 63% of those who will ever hear about it have heard, stronger promotion is faster. evde = what a day without class counts (phones only),
  // bugun = what the day of the event itself counts, tam = class days after which conv holds in full
  haber: { gun: 4, evde: .4, bugun: .3, tam: 10 },
  // Walking ('tahmin'). mesafe = metres after which about a third still comes, sehir = share of city students who take the bus back for an event on a day with classes,
  // bosgun = the same on a day without any class of their own (weekend, free day): the trip is only for the event. haftaici = how much better a weekend must be to beat a weekday,
  // kal = hours until everybody has left after the last class, gecen = share of interested passers-by who join an outdoor event (half of it indoors)
  yol: { mesafe: 1500, sehir: .45, bosgun: .3, kal: 3, gecen: .05 },
  // What the hour of an event costs, seen from each student's own timetable ('tahmin'). Everything else about the hour (who is in class, who is on campus) comes from the timetables
  // kalk = hour from which someone without an earlier class comes easily [class day, day off], erken = share lost per hour before that,
  // yorgun = share lost per class hour behind them after the fourth, ogle = share lost if the event takes the only lunch break,
  // sabah = share of those with a class at 9 or earlier the next morning lost per hour home after 22:00, eve = hours to get home,
  // keyif = hours between which the evening mood grows, once the classes are over, mesai = hours between which working hours fade, ogun = share a food event loses away from meal times
  // olagan = hours at which events of a kind usually start; tatil = on a day off they may start from this hour on. Another hour must be better by disi for every hour it is away, by enCok at most
  saat: { kalk: [10.5, 11.5], erken: .25, yorgun: .03, ogle: .25, sabah: .15, eve: .75, keyif: [11, 18], mesai: [16, 20], ogun: .35, disi: .1, enCok: .25, tatil: 13,
    olagan: { spor: [14, 19], tiyatro: [18.5, 20.5], muzik: [18.5, 20.5], tekno: [10, 17], kariyer: [11, 17], espor: [13, 19], sosyal: [12, 19], seminer: [11, 17], yemek: [11.5, 19], sinema: [18, 20.5] } },
  // Where students go after a class ('tahmin'): [normally, at noon] for a dining hall, [normally, in exam weeks] for the library. kal = hours they stay there
  ugrak: { yemek: [.05, .42], kutup: [.1, .24], kafe: .09, kal: { yemek: .7, kutup: 2.5, kafe: 1.5 } },
  // Where they go on their own ('tahmin'): on a day without a class of their own (bos: weekends, free days, exam weeks without an exam that day) and in the evening after their classes (aksam).
  // pay = share of the students who live in a dorm, [normally, in exam weeks], saat = hours between which they leave, kal = hours they stay. sehir = how many times that share for those who live in town, yurt = nobody from town,
  // tatil = what is left in weeks without any classes or exams, kar = in a snow storm, erken = hours after the last class from which they go out again
  gezi: { sehir: .3, tatil: .4, kar: .5,
    bos: [{ yer: 'kutup', pay: [.06, .12], saat: [8.3, 14], kal: 3.5 }, { yer: 'yemek', pay: [.08, .12], saat: [11.7, 13], kal: .7, yurt: 1 }, { yer: 'kafe', pay: [.07, .05], saat: [11, 19], kal: 1.5 }, { yer: 'sehir', pay: [.18, .06], saat: [11, 16.5], kal: 4, yurt: 1 }, { yer: 'yemek', pay: [.08, .1], saat: [17.2, 18.6], kal: .7, yurt: 1 }, { yer: 'kutup', pay: [.05, .1], saat: [15, 20], kal: 2.5 }],
    aksam: [{ yer: 'yemek', pay: [.15, .15], saat: [17.2, 18.6], kal: .7, yurt: 1 }, { yer: 'sehir', pay: [.1, .03], saat: [17.5, 19.5], kal: 3, yurt: 1 }, { yer: 'kutup', pay: [.04, .12], saat: [18.3, 20.3], kal: 2.5 }, { yer: 'kafe', pay: [.05, .02], saat: [18.5, 20.5], kal: 1.5 }] },

  // presence of students from other cities, study load (share of free time left), classes on/off
  // 'resmi' = Senate calendar 2026-2027 (17.04.2026). Midterm weeks are not in it, see `vize`
  periods: [
    { from: '2026-10-05', to: '2026-12-27', ad: 'Ders dönemi', away: 1, free: 1, ders: 1, src: 'tahmin' },   // only so that announcements in December count
    { from: '2026-12-28', to: '2027-01-03', ad: 'Güz döneminin son haftası', away: .95, free: .6, ders: 1, src: 'resmi' },
    { from: '2027-01-04', to: '2027-01-17', ad: 'Final haftaları', away: .9, free: .3, ders: 0, sinav: 1, src: 'resmi' },
    { from: '2027-01-18', to: '2027-01-24', ad: 'Bütünleme haftası', away: .35, free: .4, ders: 0, sinav: .4, src: 'resmi' },
    { from: '2027-01-25', to: '2027-02-07', ad: 'Yarıyıl tatili', away: .06, free: 1, ders: 0, src: 'resmi' },
    { from: '2027-02-08', to: '2027-02-14', ad: 'Baharın ilk haftası', away: .85, free: 1.1, ders: .8, src: 'resmi' },
    { from: '2027-02-15', to: '2027-05-30', ad: 'Ders dönemi', away: 1, free: 1, ders: 1, src: 'resmi' },
    { from: '2027-05-31', to: '2027-06-13', ad: 'Bahar finalleri', away: .85, free: .3, ders: 0, sinav: 1, src: 'resmi' },
    { from: '2027-06-14', to: '2027-06-20', ad: 'Bahar bütünlemesi', away: .3, free: .4, ders: 0, sinav: .4, src: 'resmi' },
    { from: '2027-06-21', to: '2027-06-30', ad: 'Yaz tatili', away: .08, free: 1, ders: 0, src: 'resmi' },
  ],
  // Midterm weeks per faculty, by their Monday ('tahmin', around last spring's 28 March to 3 April; the organiser can set the real ones, kesin = those). Medicine and dentistry have a committee exam every few weeks instead (kurul).
  // In that week a faculty has no classes and only a share `free` of its usual free time; sinav = how many exams there are, as in `periods`
  vize: { free: .4, sinav: .8, kurul: ['tip', 'dis'], kesin: {}, hafta: {
    edb: ['2027-03-22'], ila: ['2027-03-22'], ilt: ['2027-03-22'], muh: ['2027-03-29'], egt: ['2027-03-29'], fen: ['2027-03-29'], spr: ['2027-03-29'], iib: ['2027-04-05'], huk: ['2027-04-05'], mim: ['2027-04-05'], gsf: ['2027-04-05'],
    zir: ['2027-04-12'], sag: ['2027-04-12'], ecz: ['2027-04-12'], hem: ['2027-04-12'], vet: ['2027-04-05'], tur: ['2027-04-05'], shm: ['2027-03-29'], tbm: ['2027-03-29'], sbm: ['2027-03-29'], tip: ['2027-03-01', '2027-04-12', '2027-05-24'], dis: ['2027-03-22', '2027-05-03'] } },
  // Weeks in which most project and homework deadlines of a faculty fall, by their Monday ('tahmin': nobody publishes them, the organiser can set the real ones, kesin = those; '' = none): one a few weeks after the midterms, one at the end of the term.
  // gun = days before a deadline that it eats free time, the day itself included. yuk = share of its free time a faculty loses on the busiest days, on average over its classes: juries in architecture take most, law and medicine have exams instead
  odev: { gun: 6, kesin: {}, hafta: {
    muh: ['2027-04-19', '2027-05-24'], mim: ['2027-04-26', '2027-05-24'], gsf: ['2027-04-26', '2027-05-24'], ilt: ['2027-04-12', '2027-05-10'], egt: ['2027-04-19', '2027-05-10'], fen: ['2027-04-19', '2027-05-24'], iib: ['2027-04-26', '2027-05-10'], edb: ['2027-04-12', '2027-05-24'],
    zir: ['2027-05-03', '2027-05-24'], sag: ['2027-05-03', '2027-05-24'], ecz: ['2027-05-03', '2027-05-24'], ila: ['2027-04-12', '2027-05-10'], spr: ['2027-04-19', '2027-05-10'], huk: ['2027-05-03', ''], dis: ['2027-04-19', ''], tip: ['2027-05-10', ''],
    hem: ['2027-05-03', '2027-05-24'], vet: ['2027-05-03', ''], tur: ['2027-04-26', '2027-05-10'], shm: ['2027-04-19', ''], tbm: ['2027-04-26', '2027-05-24'], sbm: ['2027-04-19', ''] },
    yuk: { muh: .4, mim: .65, gsf: .5, ilt: .35, egt: .3, fen: .25, iib: .2, edb: .2, zir: .2, sag: .25, ecz: .2, ila: .12, spr: .12, huk: .1, dis: .2, tip: .08, hem: .25, vet: .12, tur: .2, shm: .12, tbm: .3, sbm: .15 } },
  // Public holidays. away = presence of out-of-town students (long holidays empty the campus)
  holidays: [
    { from: '2027-01-01', to: '2027-01-01', ad: 'Yılbaşı', away: .8 },
    { from: '2027-03-06', to: '2027-03-07', ad: 'Bayram yolculuğu', away: .35, yol: 1 },
    { from: '2027-03-08', to: '2027-03-11', ad: 'Ramazan Bayramı', away: .1 },
    { from: '2027-03-12', to: '2027-03-14', ad: 'Bayram dönüşü', away: .4, yol: 1 },
    { from: '2027-04-23', to: '2027-04-23', ad: '23 Nisan', away: .75 },
    { from: '2027-05-14', to: '2027-05-14', ad: 'Bayram yolculuğu', away: .4, yol: 1 },
    { from: '2027-05-15', to: '2027-05-19', ad: 'Kurban Bayramı ve 19 Mayıs', away: .1 },
    { from: '2027-05-20', to: '2027-05-21', ad: 'Bayram dönüşü', away: .4, yol: 1 },
  ],
  ramadan: { from: '2027-02-08', to: '2027-03-08' },

  // Two campus events share the same students. Share of the competition that counts: same hour, same day, next day ('tahmin')
  rival: { saat: .8, gun: .35, ertesi: .1 },
  haftaici: .1,
  yerinde: .01,        // an existing week plan stays unless a new one is better by more than this share
  fair: .05,           // in a shared week no club may lose more than this share compared with planning alone
  // A stand that promotes an event ('tahmin'). davet = share of the interested, free and nearby students who would have stayed away, but come after a talk at the stand (compare conv),
  // unutma = what is left of the effect after each day, gun = class days before the event worth using, saat = people one helper hour must bring at least, enAz = people one stand must bring at least, guven = share of the trials in which it must be worth its helper hours
  // alisk = share of the passers-by who come the same way at the same hour every day, yine = what is left of the effect on someone who has already walked past a stand of this event
  // dur = share of passers-by who stop, konus = people one helper can talk to in 30 minutes, brosur = share of the others who take a flyer by themselves
  stant: { davet: .41, unutma: .92, gun: 3, saat: 1.5, enAz: 5, guven: .7, dur: .11, konus: 16, brosur: .25, alisk: .5, yine: .35 },
  // A round of announcing in one faculty ('tahmin'): gorevli helpers for saat hours put up posters at its doors and speak in a few classes. kisi = students a round reaches in a very big faculty (a small one is reached almost whole),
  // kazanc = what those students gain compared with strong promotion (1 = the same; being asked in person does more than a poster), gun = how many days before the event at most, en = rounds at most
  tur: { gorevli: 2, saat: 2, kisi: 2000, kazanc: 1.3, gun: 7, en: 3 },
  // What to confirm first ('tahmin'). pay = share of the audience a faculty must have before we ask about its weeks, az = share of the score an answer must be worth at a first look, en = questions tried in full,
  // enAz, fark = people and share another plan must bring to be worth the change, deger = share of the audience an answer must bring on average, saat = hours to ask a faculty about, yakin = how good they must be compared with the plan
  sor: { pay: .1, az: .003, en: 4, enAz: 5, fark: .05, deger: .01, saat: 3, yakin: .7 },
  // Hours a faculty has told us about, see tellHours in engine.js
  bos: [],
  // The same event twice ('tahmin'). Most students who can come to one session could also come to the other, and they come once. ayni, gun = how many more of them come because there are two times to choose from
  // [the same day, another day], gec = share of those who find one session full and go to the other, enAz = people a second session must add, pay = and the share it must add, to be worth the work
  seans: { ayni: .05, gun: .15, gec: .7, enAz: 40, pay: .2 },
  // How long an event should be ('tahmin'). boy = lengths to compare, in hours. program: en = shortest length that still makes sense for this kind, tam = length of a full programme; no entry = students come and go as they like, so the length is no question.
  // kisa = share of the interest lost for every hour less than a full programme: a short evening is a weaker reason to come. enAz, fark = people and share another length must bring to be worth the change
  sure: { boy: [1, 1.5, 2, 3], kisa: .15, enAz: 5, fark: .08, hafta: 3, program: { spor: { en: 1.5, tam: 2 }, tiyatro: { en: 1.5, tam: 2 }, muzik: { en: 1.5, tam: 2 }, tekno: { en: 1, tam: 2 }, kariyer: { en: 1, tam: 1.5 }, espor: { en: 2, tam: 2 }, sosyal: { en: 1, tam: 2 }, seminer: { en: 1, tam: 1.5 }, sinema: { en: 2, tam: 2 } } },
  // Chance of bad weather during an event. gun = days with rain or snow in a month, January to December (official: MGM, normals of Erzurum). The rest is 'tahmin': isabet = share of those days on which heavy rain falls at the hours of the event,
  // firtina = the same for a snow storm in the cold months, soguk = average temperature of the day below which it is snow
  yagis: { gun: [9.9, 9.8, 12.27, 16.93, 19.27, 12.63, 8.43, 7.9, 6.9, 10.8, 8.5, 9.97], isabet: .35, firtina: .2, soguk: 2 },
  // Backup plan ('tahmin'). gun = days before the event on which you must decide: the forecast is good enough by then, and a big match gets its day about a week ahead.
  // bilen = share of the audience that hears about a new day or hour from the club at once,
  // yagmur = share that still comes to an open-air event in heavy rain, mac = a big match in the evening, gunler = how many days later still counts as the same event,
  // yakin = a smaller change is chosen if it is this close to the best one, enAz and pay = people and share a change must bring to be worth it: another hall, another hour, another day
  yedek: { gun: { kar: 3, yagmur: 3, salon: 3, mac: 7 }, bilen: .5, yagmur: .35, mac: { tur: 'mac', at: 20, len: 2, cat: 'spor', pull: .85, ad: 'Büyük maç' }, gunler: 7, yakin: .9, enAz: 10, pay: [.1, .15, .25] },
  // Confidence check: how wrong each estimate may be. .3 = somewhere between 1.3 times higher and 1.3 times lower. All of them move at once, in every trial. kayma = hours by which the clock times in `saat` may be wrong.
  // Official numbers (engineering timetables and students, calendar, hall capacities with src 'resmi') stay as they are; the made-up timetables of the other faculties are drawn again (program: 1).
  // sec = trials that choose between good options. They are not the kez trials that judge the choice afterwards, so the advice cannot flatter itself
  // iyi = the days that help: nobody has measured them here, so they may be off by a lot
  // vize = share of the trials in which a midterm week that nobody has confirmed is one week earlier or later
  // odev = the same for the deadline weeks, which are known even less; yuk = how much time they take
  // tarih = share of the trials in which a calendar entry whose date nobody has announced (src 'tahmin' or 'örnek') is on another day: a match a day, a concert or a big campus day a week earlier or later
  // gezi = where students go on their own, on days off and in the evening
  // kitle = how fast the share of an audience falls with its size
  // sure = what cutting an event short costs: nobody has measured it, so it may be half or twice as much
  sapma: { gezi: .4, kitle: .3, sure: 1, tarih: .3, odev: .5, yuk: .4, tur: .5, iyi: .6, vize: .3, kez: 100, sec: 40, conv: .5, haber: .4, ilgi: .3, tip: .3, saat: .4, haftasonu: .2, uyum: .15, yer: .25, yol: .3, nufus: .15, devam: .12, kayma: .75, donem: .15, cekim: .3, hava: 4, durak: .4, yurt: .2, rakip: .4, ugrak: .3, stant: .3, seans: .5, yedek: .4, yagis: .3, program: 1 },
  // Live map ('tahmin'). nokta = students per dot, hiz = walking speed in m/s, kar = what is left of it in snow,
  // erken = minutes people arrive before a class, kapi = before an event, gec = minutes until the last ones have left a class or an event
  canli: { nokta: 5, hiz: 1.3, kar: .8, erken: [3, 15], kapi: [5, 30], gec: 12 },
  // Example clubs for the shared week
  clubs: [
    { id: 'c1', ad: 'Bahar oyunu', cat: 'tiyatro', target: 'all', dur: 2, promo: 'normal' },
    { id: 'c2', ad: 'Akustik gece', cat: 'muzik', target: 'all', dur: 2, promo: 'normal' },
    { id: 'c3', ad: 'Mezunlar anlatıyor', cat: 'kariyer', target: 'all', dur: 1.5, promo: 'normal' },
    { id: 'c4', ad: 'Robot yarışması', cat: 'tekno', target: 'muh', dur: 2, promo: 'guclu' },
    { id: 'c5', ad: 'E-spor finali', cat: 'espor', target: 'all', dur: 3, promo: 'normal' },
    { id: 'c6', ad: 'Film gecesi', cat: 'sinema', target: 'all', dur: 2, promo: 'normal' },
    { id: 'c7', ad: 'Girişimcilik zirvesi', cat: 'kariyer', target: 'all', dur: 3, promo: 'guclu' },
    { id: 'c8', ad: 'Bahar şenliği', cat: 'yemek', target: 'all', dur: 3, promo: 'guclu' },
  ],

  // Hours before the start when people already leave for a match or a concert in town ('tahmin')
  yolda: { mac: .5, konser: 1 },
  // Things that pull students away. pull = share of fully interested students lost while it overlaps
  external: [
    { id: 'm1', on: 1, tur: 'mac', date: '2027-03-26', at: 20, len: 2, cat: 'spor', pull: .85, ad: 'Milli maç: Türkiye - Slovakya', src: 'haber' },
    { id: 'm2', on: 1, tur: 'mac', date: '2027-03-29', at: 21.75, len: 2, cat: 'spor', pull: .75, ad: 'Milli maç: San Marino - Türkiye', src: 'haber' },
    { id: 'd1', on: 1, tur: 'mac', date: '2027-02-06', at: 20, len: 2, cat: 'spor', pull: .8, ad: 'Derbi: Beşiktaş - Fenerbahçe', src: 'tahmin' },
    { id: 'd2', on: 1, tur: 'mac', date: '2027-03-13', at: 20, len: 2, cat: 'spor', pull: .85, ad: 'Derbi: Fenerbahçe - Galatasaray', src: 'tahmin' },
    { id: 'd3', on: 1, tur: 'mac', date: '2027-04-17', at: 20, len: 2, cat: 'spor', pull: .8, ad: 'Derbi: Galatasaray - Beşiktaş', src: 'tahmin' },
    { id: 'k1', on: 1, tur: 'konser', date: '2027-03-19', at: 20, len: 3, cat: 'muzik', pull: .6, ad: 'Şehirde konser', src: 'örnek' },
    { id: 'a1', on: 1, tur: 'sinav', date: '2027-01-09', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF finali, binalar dolu', src: 'haber', bina: 1 },
    { id: 'a2', on: 1, tur: 'sinav', date: '2027-01-10', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF finali, binalar dolu', src: 'haber', bina: 1 },
    { id: 'a3', on: 1, tur: 'sinav', date: '2027-02-13', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF bütünlemesi, binalar dolu', src: 'haber', bina: 1 },
    { id: 'a4', on: 1, tur: 'sinav', date: '2027-02-14', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF bütünlemesi, binalar dolu', src: 'haber', bina: 1 },
    { id: 'a5', on: 1, tur: 'sinav', date: '2027-05-29', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF bahar finali, binalar dolu', src: 'haber', bina: 1 },
    { id: 'a6', on: 1, tur: 'sinav', date: '2027-05-30', at: 9, len: 8, cat: null, pull: 0, ad: 'AÖF bahar finali, binalar dolu', src: 'haber', bina: 1 },
  ],
  // Days that bring more people. The dates of the theme days are real, how much they help is 'tahmin'; the two big campus days are examples.
  // tema = kinds of events that gain, artis = how much more people come, fac = only these faculties. A theme day also helps the days around it, less with every day
  // A big day on campus (a festival, a fair) also has: gun = number of days, at and len = hours, yer = the place, cat = what it is about, gel = share of the students with middling interest who go there,
  // pull = share of the very interested who would rather be there than at another event at the same hour. The place is taken then
  iyi: [
    { id: 'i1', on: 1, date: '2027-03-04', tema: ['tekno', 'kariyer', 'seminer'], artis: .2, fac: ['muh'], ad: 'Dünya Mühendislik Günü', src: 'takvim' },
    { id: 'i2', on: 1, date: '2027-03-21', tema: ['sosyal', 'yemek', 'muzik'], artis: .15, ad: 'Nevruz', src: 'takvim' },
    { id: 'i3', on: 1, date: '2027-03-27', tema: ['tiyatro'], artis: .25, ad: 'Dünya Tiyatro Günü', src: 'takvim' },
    { id: 'i4', on: 1, date: '2027-04-06', tema: ['spor'], artis: .15, ad: 'Dünya Spor Günü', src: 'takvim' },
    { id: 'i5', on: 1, date: '2027-04-07', tema: ['seminer'], artis: .25, fac: ['tip', 'sag', 'dis', 'ecz', 'hem', 'shm'], ad: 'Dünya Sağlık Günü', src: 'takvim' },
    { id: 'i6', on: 1, date: '2027-04-21', tema: ['tekno', 'kariyer'], artis: .15, ad: 'Dünya Yaratıcılık ve Yenilik Günü', src: 'takvim' },
    { id: 'i7', on: 1, date: '2027-04-30', tema: ['muzik'], artis: .15, ad: 'Dünya Caz Günü', src: 'takvim' },
    { id: 'i8', on: 1, date: '2027-05-06', tema: ['yemek', 'sosyal'], artis: .15, ad: 'Hıdırellez', src: 'takvim' },
    { id: 's1', on: 1, date: '2027-04-20', gun: 2, at: 10, len: 7, yer: 'kutm', cat: 'kariyer', gel: .2, pull: .3, tema: ['kariyer', 'seminer', 'tekno'], artis: .2, ad: 'Kariyer fuarı', src: 'örnek' },
    { id: 's2', on: 1, date: '2027-05-26', gun: 2, at: 12, len: 9, yer: 'stad', cat: 'muzik', gel: .3, pull: .5, tema: ['yemek', 'sosyal', 'espor'], artis: .2, ad: 'Üniversite şenliği', src: 'örnek' },
  ],
  // yakin = days around a theme day that still gain. rahat = how much more students go out in the week after their midterms, eglence = to these kinds of events.
  // bahar = the first warm days after the winter ('tahmin'): in daylight acik = gain of an open-air place, kapali = loss of a hall. kayma = share of the trials in which they come a week earlier or later
  iyilik: { yakin: 3, rahat: .15, eglence: ['tiyatro', 'muzik', 'sinema', 'espor', 'sosyal', 'spor', 'yemek'], bahar: { from: '2027-04-26', to: '2027-05-09' }, acik: .25, kapali: .08, kayma: .4 },
  // A professor's project eats free time during the last days before the deadline
  projects: [
    { id: 'p1', on: 1, fac: 'muh', dept: 'Bilgisayar', year: 3, due: '2027-03-19', days: 5, load: .7, ad: 'Bilgisayar 3: veri tabanı projesi', src: 'örnek' },
    { id: 'p2', on: 1, fac: 'muh', dept: 'Makine', year: 4, due: '2027-03-24', days: 7, load: .6, ad: 'Makine 4: bitirme ara raporu', src: 'örnek' },
  ],
  // About average daily temperature in Erzurum by month (°C)
  temp: [-10, -9, -2.5, 5.5, 10.5, 15, 19, 19.5, 14.5, 8, 0, -7],
};
