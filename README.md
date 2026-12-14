# Kur'an-ı Kerîm — Kelime Kelime İ'rab ve Sarf

GitHub Pages'te çalışan, sunucusuz bir site. Kur'an metni Mushaf düzeninde gösterilir; bir kelimeye tıklanınca:

- kelimenin Türkçe anlamı ve âyetin Diyanet meali,
- kelimenin parçaları (önek, kök, ek, zamir) ve her parçanın i'rabı,
- kök, lemma ve bâb bilgisi,
- fiillerde 14 sîga çekim tabloları (mâzî, muzâri merfû/mansûb/meczûm, emir; malum ve meçhul),
- isimlerde hal × sayı tablosu (müfred, tesniye, cemi × merfû, mansûb, mecrûr),
- âyetteki kullanım **yeşil**, Kur'an'ın başka yerlerinde geçen sîgalar **mavi sayı** ile işaretli;
  işaretli hücreye tıklanınca o sîganın geçtiği âyetler listelenir,
- aynı kökten türeyen diğer kelimeler ve geçiş sayıları,
- âyet numarasına tıklanınca **âyet ağacı**: âyet kökte, kelimeler ve harf/ek parçaları sağa doğru dallanır (dar telefon ekranında alt alta girintili); düğüme tıklanınca bilgileri yan panelde açılır.

## Yayınlama (GitHub Pages)

1. Bu klasörü bir GitHub deposuna gönderin.
2. Depo ayarlarında **Settings → Pages → Build and deployment → Deploy from a branch**, dal: `main`, klasör: `/ (root)`.
3. Site `https://<kullanıcı>.github.io/<depo>/` adresinde açılır. Bağlantılar `#2:255` (âyet), `#2:255:3` (kelime) ve `#t2:255` (âyet ağacı) biçimindedir.

Yerelde denemek için `index.html` dosyasına çift tıklamak yeterlidir (veriler `<script>` ile yüklenen `.js` dosyalarıdır).

## Klasörler

- `index.html`, `css/`, `js/` — site
  - `js/sarf.js` — çekim motoru (kök + bâb → sîgalar, türemiş isimler)
  - `js/irab.js` — Corpus etiketlerinden Türkçe i'rab açıklaması
  - `js/app.js` — arayüz
- `data/` — üretilmiş veriler (sitenin okuduğu dosyalar)
  - `surahs.js`, `s/NNN.js` (sûre başına metin, anlam, morfoloji), `r/<kök>.js` (kök başına geçişler)
- `scripts/` — veri hazırlama ve testler
- `raw/` — indirilen ham veriler (depoya konmaz)

## Veriyi yeniden üretmek

```
python -I scripts/fetch_qurancom.py raw     # Türkçe kelime meali + Diyanet meali
python -I scripts/build_data.py raw data    # data/ klasörünü üretir
node scripts/test_sarf.js                   # bilinen çekimlerle motor testi
node scripts/validate_sarf.js               # motorun Kur'an'daki fiillerle uyumu
```

`raw/quran-uthmani.txt` [tanzil.net](https://tanzil.net/download/) (Uthmani, txt-2, işaretli) ve
`raw/morphology.txt` Quranic Arabic Corpus morfoloji dosyasıdır.

## Kaynaklar ve lisanslar

- **Kur'an metni:** Tanzil Project, Uthmani 1.1 — Creative Commons Attribution 3.0. Metin değiştirilmeden kullanılmıştır; kaynak ve tanzil.net bağlantısı sitede belirtilmelidir.
- **Morfoloji:** The Quranic Arabic Corpus (corpus.quran.com), GNU GPL; sitede kaynak ve bağlantı belirtilmelidir.
- **Diyanet meali ve Türkçe kelime meali:** quran.com API'si üzerinden alınmıştır. Diyanet mealinin telif hakkı Diyanet İşleri Başkanlığı'na aittir; herkese açık yayından önce izin alınması gerekir.

## Bilinen sınırlar

- Çekimler kural ile üretilir; Kur'an'daki fiil kullanımlarıyla iskelet düzeyinde %96 uyumludur. Farkların çoğu Kur'an'a özgü yazım ve okuyuşlardır (يَذَّكَّرُ gibi idgamlar, تَبَوَّءَا gibi yazımlar). Kur'an'daki gerçek yazılış her hücrenin altında ayrıca gösterilir.
- Birinci bâbda muzâri harekesi Kur'an'da geçmeyen fiillerde tahmin edilir ve sayfada belirtilir.
- İ'rab: kelime içi görevler (fâil/nâib-i fâil zamiri, mef'ûl bih zamiri, mecrûr zamir) ve hal ile alâmet kesindir; cümle düzeyindeki görevler (muzâfun ileyh, inne'nin ismi) "muhtemel" diye işaretli tahmindir. Fâil, mübtedâ, haber gibi tam cümle tahlili Corpus'un bu dosyasında yoktur.
- Kırık çoğullar üretilemez; yalnız Kur'an'da geçtikleri biçimiyle gösterilir.
