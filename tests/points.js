#!/usr/bin/env node
/* Anahtar nokta listeleri (points/) için testler: kayıt doğrulama, iyi/zayıf/dikte anlatımları, olumsuz cümle,
   eş anlamlı ve yazım örnekleri, başka konunun anlatımıyla çapraz kontrol. Kullanım: node tests/points.js [-v] */
'use strict';
const fs = require('fs'), path = require('path');
const { S, ROOT, loadCatalog, loadFixtures } = require('./lib');
const { dictate } = require('./dictation');
const verbose = process.argv.includes('-v');
const cat = loadCatalog(), fx = loadFixtures(cat.present);
const BY = Object.fromEntries(cat.terms.map(t => [t.id, t]));
let fails = 0; const check = (ok, m) => { if (!ok) { fails++; console.log('✗ ' + m); } else if (verbose) console.log('✓ ' + m); };
const P = Object.fromEntries(Object.entries(cat.points).map(([id, l]) => [id, S.compilePoints(l)]));
const run = (id, text) => S.evaluatePoints(BY[id], P[id], text);
const bits = r => r.concepts.map(c => (c.hit ? '1' : '0')).join('');
const nHit = r => r.concepts.filter(c => c.hit).length;

/* 1. kayıt */
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const swList = JSON.parse(sw.match(/const POINT_FILES = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
check(JSON.stringify(swList) === JSON.stringify(cat.POINT_FILES), 'sw.js POINT_FILES = terms/index.js POINT_FILES');
for (const [id, l] of Object.entries(cat.points)) {
  const t = BY[id];
  check(!!t, `${id}: konu var`); if (!t) continue;
  check(l.length >= 8 && l.length <= 12, `${id}: 8–12 nokta (${l.length})`);
  check(new Set(l.map(p => p.e)).size === l.length, `${id}: etiketler tekrarsız`);
  for (const p of l) {
    check(p.e && p.e.length <= 48, `${id}: etiket kısa: ${p.e}`);
    check(p.d && p.d.length >= 30 && p.d.length <= 150 && /\.$/.test(p.d), `${id}: cümle 30–150 harf (${p.d.length}): ${p.e}`);
    check(/^[mk][01]$/.test(p.k) && (p.k[0] === 'm' ? t.src.m : t.src.k)[+p.k[1]], `${id}: kaynak konunun kendi listesinde: ${p.e}`);
    check(p.k[0] === 'm' || p.v === 0, `${id}: okunmamış kitap v:0 olmalı: ${p.e}`);
    check(nHit({ concepts: [run(id, p.d).concepts[l.indexOf(p)]] }) === 1, `${id}: doğru cümlenin kendisi noktayı işaretliyor: ${p.e}`);
  }
}

/* 2. iyi, zayıf ve dikte anlatımları */
for (const id of Object.keys(P)) {
  const g = run(id, [].concat(fx[id].good)[0]), w = run(id, fx[id].weak), d = run(id, dictate([].concat(fx[id].good)[0])), n = P[id].length;
  console.log(`${id}: iyi ${nHit(g)}/${n} · dikte ${nHit(d)}/${n} · zayıf ${nHit(w)}/${n} · iyi anlatımda eksik: ${g.concepts.filter(c => !c.hit).map(c => c.label).join('; ') || '-'}`);
  check(nHit(g) / n >= 0.6, `${id}: iyi anlatım en az %60'ına değiniyor`);
  check(nHit(w) / n < 0.6, `${id}: zayıf anlatım %60'ın altında (${nHit(w)}/${n})`);
  check(bits(d) === bits(g), `${id}: dikte sürümü aynı noktaları işaretliyor · fark: ${d.concepts.filter((c, i) => c.hit !== g.concepts[i].hit).map(c => c.label).join('; ')}`);
  check(nHit(run(id, '')) === 0, `${id}: boş anlatım hiçbir noktayı işaretlemiyor`);
  check(bits(run(id, [].concat(fx[id].good)[0].toLocaleUpperCase('tr-TR'))) === bits(g), `${id}: tümü büyük harf (İ/I) aynı sonucu veriyor`);
  // çapraz: başka konunun iyi anlatımı listenin yarısına ulaşmamalı
  let worst = ['', 0];
  for (const [oid, f] of Object.entries(fx)) if (oid !== id) { const k = nHit(run(id, [].concat(f.good)[0])); if (k > worst[1]) worst = [oid, k]; }
  check(worst[1] / n < 0.6, `${id}: en yüksek çapraz ${worst[1]}/${n} (${worst[0]})`);
  if (verbose) console.log(`  çapraz en yüksek: ${worst[1]}/${n} ${worst[0]}`);
}

/* 3. tek cümleler: [konu, cümle, nokta etiketinin başı, beklenen: 1 değindi · 0 yok · 'neg' olumsuz cümlede geçti] */
const CASES = [
  ['guillain-barre', 'Refleksler alınmaz', 'Refleks', 1],
  ['guillain-barre', 'derin tendon refleksleri kaybolur', 'Refleks', 1],
  ['guillain-barre', 'refleks kaybı görülmez', 'Refleks', 'neg'],
  ['guillain-barre', 'refleksler kaybolmaz', 'Refleks', 'neg'],
  ['guillain-barre', 'reflekslerin yokluğu tipiktir', 'Refleks', 1],
  ['guillain-barre', 'kortikosteroidler bu hastalarda önerilmez', 'Kortikosteroid', 1],
  ['guillain-barre', 'steroidin yeri yoktur', 'Kortikosteroid', 1],
  ['guillain-barre', 'tedavide yüksek doz steroid veririz', 'Kortikosteroid', 0],
  ['guillain-barre', 'steroid önerilmektedir', 'Kortikosteroid', 0],
  ['guillain-barre', 'IVIG verilmez', 'IVIg', 'neg'],
  ['guillain-barre', 'tedavide i v i g ya da plazma ferez', 'IVIg', 1],
  ['guillain-barre', 'intravenöz immün globülin beş gün', 'IVIg', 1],
  ['guillain-barre', 'solunum yetmezliği gelişebilir', 'Solunum', 1],
  ['guillain-barre', 'solunum yetmezliği olmaz', 'Solunum', 'neg'],
  ['guillain-barre', 'GÜÇSÜZLÜK İKİ TARAFLI VE BACAKLARDAN BAŞLIYOR', 'Bacaklardan', 1],
  ['guillain-barre', 'arefleksi görülür bilinç bozulmaz', 'Refleks', 1],
  ['epilepsi', 'provoke olmayan iki nöbet geçirmesi gerekir', 'En az iki', 1],
  ['epilepsi', 'provoke edilmemiş nöbetler', 'En az iki', 1],
  ['epilepsi', 'iki provoke nöbet epilepsidir', 'En az iki', 0],
  ['epilepsi', 'antiepileptik ilaç başlanmaz', 'Tedavi', 'neg'],
  ['epilepsi', 'eeg çekilmesi gerekli değil', 'EEG', 'neg'],
  ['epilepsi', 'fokal nöbet beynin bir yarım küresinden başlar', 'Fokal nöbet', 1],
  ['epilepsi', 'beyin bir organdır', 'Fokal nöbet', 0],
  ['alzheimer', 'aria riski var', 'ARIA', 1],
  ['alzheimer', 'apo e dört aleli', 'APOE', 1],
  ['alzheimer', 'dört evresi vardır', 'APOE', 0],
  ['alzheimer', 'bir hastalıktır', 'Tanıda', 0],
  ['alzheimer', 'unutkanlık olmaz', 'Yakın bellek', 'neg'],
  ['alzheimer', 'hipokampüs erken etkilenir', 'Medial', 1],
  ['pres', 'tansiyonu yavaşça düşürürüz', 'Tedavi', 1],
  ['pres', 'bulgular geri dönmez', 'Gidiş', 'neg'],
  ['pres', 'nöbet olmaz, ama sonra nöbet geçirebilir', 'Nöbet', 1],
  ['pres', 'pre eklampside görülür', 'Preeklampsi', 1],
  ['nmosd', 'MS değil ayrı bir hastalık', "MS'ten", 1],
  ['nmosd', 'hedef miyelin değil astrositlerdir', "MS'ten", 1],
  ['nmosd', 'oligoklonal bant bulunmaz', 'Oligoklonal', 1],
  ['nmosd', 'oligoklonal bant pozitiftir', 'Oligoklonal', 0],
  ['nmosd', 'aku aporin dört antikoru', 'Akuaporin', 1],
  ['nmosd', 'inatçı hıçkırık', 'Area', 1],
  ['miyastenia-gravis', 'göz kapağı düşer', 'Pitoz', 1],
  ['miyastenia-gravis', 'duyu kusuru olmaz pitoz olur', 'Pitoz', 1],
  ['miyastenia-gravis', 'timektomi yapılmamalıdır', 'Timektomi', 'neg'],
  ['status-epileptikus', 'beş dakikayı geçen nöbet', '5 dakika', 1],
  ['status-epileptikus', 'damar yolu yoksa kas içi midazolam', 'Damar yolu', 1],
  ['status-epileptikus', 'diazepam verilmemeli', 'İlk basamak', 'neg']
];
for (const [id, text, lab, want] of CASES) for (const [kind, tx] of [['', text], [' (dikte)', dictate(text)]]) {
  const c = run(id, tx).concepts.find(x => x.label.startsWith(lab));
  const got = c ? (c.hit ? 1 : c.neg ? 'neg' : 0) : 'etiket yok';
  // Dikte sürümünde virgül kaybolur; olumsuzluk sınırı yalnız fiillerden anlaşılır.
  check(got === want, `${id}${kind}: "${tx}" → ${lab}: beklenen ${want}, gelen ${got}`);
}
/* 4. fixtures dışında, başka sözcüklerle ve dikte gibi noktalamasız yazılmış anlatımlar.
   Beklenen işaretler elle, anahtarlara bakmadan konuldu: söylenen noktaların sıra numaraları (1'den). */
const FREE = [
  ['guillain-barre', 'şimdi guillain barre dediğimiz hastalık bağışıklık sisteminin sinirlere saldırmasıyla oluyor hastaların çoğu birkaç hafta önce ishal geçirmiş oluyor sonra ayaklarda uyuşma başlıyor kuvvet kaybı bacaklardan kollara doğru çıkıyor muayenede refleksleri alamıyoruz bel suyunda protein yüksek ama hücre artmamış bazı hastalarda tansiyon oynuyor ritim bozuluyor bir de nefes kasları tutulursa makineye bağlıyoruz o yüzden solunumu takip etmek lazım tedavide immünoglobulin veriyoruz ya da plazma değişimi yapıyoruz kortizonun faydası yok', [1, 2, 3, 4, 5, 9, 10, 11, 12]],
  ['epilepsi', 'epilepsi beynin nöbet geçirmeye yatkın olması demek tanı için bir günden uzun arayla iki tane tetiklenmemiş nöbet lazım ya da tek nöbet geçirip tekrar etme ihtimali yüksekse yine epilepsi diyoruz nöbetler fokal ve jeneralize diye ayrılıyor fokal olan beynin tek tarafından başlıyor bilinç açık kalabilir ya da kapanabilir jeneralize olanda iki yarım küre birden tutuluyor eeg çekiyoruz ilaç olarak levetirasetam başlıyoruz', [1, 2, 3, 5, 6, 7, 8, 10, 12]],
  ['nmosd', 'bu hastalık eskiden emes sanılıyordu ama emesten farklı bir hastalık olduğu anlaşıldı akuaporin dört antikoru var hastada iki gözde birden görme kaybı oluyor omurilikte üç vertebradan uzun lezyon görüyoruz geçmeyen hıçkırık ve kusma çok tipik oligoklonal bant genelde bulunmaz atakta damardan kortizon veriyoruz cevap yoksa plazmaferez yapıyoruz atakları önlemek için rituksimab kullanılıyor', [1, 2, 3, 4, 5, 9, 11, 12]],
  ['alzheimer', 'alzheimer en sık demans nedeni hasta önce yakın geçmişi unutuyor eski anılar korunuyor beyinde amiloid birikiyor ve tau yumakları oluşuyor hipokampus küçülüyor kandan fosforile tau bakılabiliyor amiloid pet çekilebiliyor donepezil ve memantin veriyoruz hastalığı durdurmaz yeni ilaç lekanemab amiloide karşı antikor beyinde ödem ve kanama yapabiliyor', [2, 3, 4, 6, 7, 9, 10, 11]]
  ,['miyastenia-gravis', 'miyastenide vücut kendi asetilkolin reseptörüne karşı antikor yapıyor hasta sabah iyi akşama doğru kötüleşiyor göz kapağı düşüyor çift görüyor buz koyunca kapağın açıldığını görebiliyoruz sinire arka arkaya uyarı verince cevap küçülüyor tedaviye piridostigminle başlıyoruz yetmezse kortizon ekliyoruz sonra kortizonu azaltmak için azatioprin veriyoruz timus bezini çıkarmak genç hastada işe yarıyor bazı antibiyotikler hastalığı alevlendiriyor nefes alamazsa kriz diyoruz', [1, 2, 3, 4, 5, 6, 7, 8, 11, 12]],
  ['pres', 'pres beynin arka kısmında ödem olması tansiyon birden yükseliyor beyin damarları bunu dengeleyemiyor damar duvarı da zarar görüyor gebelikte eklampside çıkıyor organ nakli sonrası takrolimus kullananda da oluyor hasta nöbet geçiriyor gözü görmüyor başı ağrıyor bilinci bulanıyor emarda arka loblarda parlaklık var tansiyonu yavaş yavaş düşürüyoruz ilacı kesiyoruz çoğu hasta tamamen düzeliyor', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  ['status-epileptikus', 'nöbetin kendi kendine durmaması demek beş dakikadan uzun sürerse status diyoruz yarım saati geçince beyin hücreleri zarar görmeye başlıyor önce hava yolunu açıyoruz ilk ilaç diazepam ya da lorazepam damar yolu açamazsak kalçadan midazolam yapıyoruz durmazsa fenitoin ya da levetirasetam yüklüyoruz ona da cevap vermezse yoğun bakımda propofolle uyutuyoruz', [1, 2, 3, 6, 7, 9, 10, 11]]
];
let miss = 0, extra = 0, total = 0;
for (const [id, text, want] of FREE) {
  const r = run(id, text), got = r.concepts.flatMap((c, i) => (c.hit ? [i + 1] : []));
  const m = want.filter(i => !got.includes(i)), x = got.filter(i => !want.includes(i));
  miss += m.length; extra += x.length; total += want.length;
  console.log(`serbest ${id}: beklenen ${want.length}, bulunan ${got.length} · kaçan: ${m.map(i => r.concepts[i - 1].label).join('; ') || '-'} · fazladan: ${x.map(i => r.concepts[i - 1].label).join('; ') || '-'}`);
}
check(miss <= total * 0.15, `serbest anlatımlarda kaçan nokta en çok %15 (${miss}/${total})`);
check(extra === 0, `serbest anlatımlarda fazladan işaret yok (${extra})`);
console.log(fails ? `HATA: ${fails}` : `TAMAM · ${Object.keys(P).length} liste, ${CASES.length} cümle`);
process.exit(fails ? 1 : 0);
