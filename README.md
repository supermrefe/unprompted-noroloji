# Unprompted Tıp

31 tıp branşından (klinik ve temel bilimler, 519 konu) seçtiğin branşlara göre rastgele bir konu gelir. Tek branş, birkaç branş ya da "tüm tıp karışık" seçilebilir; seçim kaydedilir. Yapay zekâ kullanmadan makalelerden araştırırsın (Kolay 5 dk, Orta 10 dk, Zor 15 dk), sonra notlara bakmadan 1,5 dakikada sesli anlatırsın. Uygulama anlatımını yazıya döker. Hangi kavramları yakaladığını ve neyi atladığını gösterir, konuşma hızını ve dolgu kelimelerini ölçer. Geçtiğin konu 1, 3, 7, 14 ve 30 gün sonra tekrar kuyruğuna düşer.

## Çalıştırma

```bash
python -m http.server 5178 --directory C:/unprompted-noroloji
```

Sonra Chrome ya da Edge'de `http://localhost:5178` adresini aç. Mikrofon ve konuşma tanıma yalnızca `localhost` ya da `https` adresinde çalışır. Dosyayı çift tıklayıp açınca çalışmaz.

## Telefonda kullanmak

Canlı adres: **https://supermrefe.github.io/unprompted-noroloji/**

Telefonda Chrome'dan açıp "Ana ekrana ekle" dersen uygulama gibi kurulur (PWA). Site GitHub Pages'te, bu depodaki `main` dalından yayınlanıyor. Derleme adımı yok, dosyaları değiştirip push etmen yeterli.

## Dosyalar

- `terms/index.js`: branş listesi; `terms/<branş>.js`: o branşın konuları (her konuda Türkçe/İngilizce ad, kavramlar, anahtar kelimeler ve 2 kitap + 2 makale kaynağı).
- `points/<branş>.js`: anahtar nokta listeleri (şimdilik 7 nöroloji konusu; branş dosyaları `terms/index.js` içindeki `POINT_FILES` listesinde).
- `scoring.js`: puanlama (uygulama ve testler aynı kodu kullanır).
- `tests/`: `node tests/run.js` (iyi/zayıf/dikte anlatımları, çapraz eşleşme, kısa anahtar taraması), `tests/points.js` (anahtar nokta listeleri), `tests/points-ui.js` (liste ekranı, telefon ve geniş ekran), `tests/persist.js` (eski ilerleme verisinin korunması), `tests/ui.js` (390×844 telefon ekranı). Tarayıcı testleri için bir kez `npm install` ve `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium` (Chromium proje içine iner); sonra testleri `PLAYWRIGHT_BROWSERS_PATH=0` ile çalıştır.
- `docs/HEKIM_GOZDEN_GECIRME.md`: anahtar noktalardaki bütün tıbbi cümleler, hekim onayı bekliyor.
- `docs/KLINIK-INCELEME.md`, `docs/klinik/`: hekimin doğrulaması gereken maddeler.
- `app.js`: akış, zamanlayıcılar, kayıt, konuşma tanıma, puanlama, tekrar takvimi.
- `styles.css`, `index.html`: arayüz.
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA (çevrimdışı açılış, ana ekrana ekleme).

## Günün 3'lüsü nasıl seçilir

Her seviyeden (Kolay/Orta/Zor) seçili branşlardaki hiç çalışılmamış konulardan biri gelir. Vadesi gelen tekrarlar günün setine girmez, "Tekrar kuyruğu" kartında durur. Yeni konu kalmayınca dünün seti ve son 2 günde çalışılanlar dışlanır, en uzun süredir çalışılmayanlardan seçilir; böylece geçilemeyen bir konu her gün geri dönmez.

## Puanlama nasıl çalışır

Her konuda 6–8 kavram var. "Temel" işaretli kavramlar iki kat sayılır. Anlatımında kavramın anahtar kelimelerinden biri geçerse kavram yakalanmış sayılır. Türkçe ekler, büyük-küçük harf ve ş/ı/ğ gibi karakter farkları yok sayılır, uzun terimlerde 1–2 harflik tanıma hatası tolere edilir. Dikte bir kısaltmayı ya da uzun terimi bölerse ("ABCD2" → "abc'deki 2", "IVIG" → "IV IG") parçalar birleştirilerek tanınır. Varsayılan geçme eşiği %60, ayarlardan değiştirilebilir.

### Anahtar nokta listesi

Listesi olan konularda sonuç yüzde değil "12'den 8" diye yazılır. Anlatım bitince 8–12 noktanın hepsi açılır: sözcükleri anlatımda geçenler işaretli gelir, her noktanın altında kısa doğru cümle ve kaynağı durur, kullanıcı işareti kendisi düzeltir. İşaret yalnız konuya **değinildiğini** gösterir, doğru söylendiğini değil. Yalnız olumsuz cümlede geçen nokta ("IVIG verilmez") işaretlenmez, kullanıcıya sorulur. Geçme eşiği, tekrar takvimi ve XP düzeltilmiş işaretlere göre hesaplanır. Yazıya dökülemeyen anlatımda liste boş açılıp elle işaretlenebilir. Listesi olmayan konular yukarıdaki kavram puanlamasıyla çalışır.

Yeni liste eklemek: `points/<branş>.js` içine yaz (yeni branşsa `terms/index.js` ve `sw.js` içindeki `POINT_FILES`'a ekle, `CACHE`'i artır), `tools/hekim.js` içindeki `READ`'e kaynağın nasıl okunduğunu gir, `node tools/hekim.js` ve `node tests/points.js` çalıştır.

İlerleme (skorlar, seri, XP, notlar) yalnızca o tarayıcıda saklanır.
