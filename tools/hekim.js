#!/usr/bin/env node
/* points/ içindeki bütün tıbbi cümleleri hekim gözden geçirmesi için docs/HEKIM_GOZDEN_GECIRME.md'ye döker.
   Yeni konu eklenince READ'e kaynağın nasıl okunduğunu yaz: "tam metin", "tam metinde arama", "özet". */
'use strict';
const fs = require('fs'), path = require('path');
const { ROOT, loadCatalog } = require('../tests/lib');
const READ = {
  'epilepsi:m0': 'özet', 'epilepsi:m1': 'tam metinde arama',
  'alzheimer:m0': 'tam metinde arama', 'alzheimer:m1': 'özet',
  'guillain-barre:m0': 'özet', 'guillain-barre:m1': 'tam metin (ilk 7 adım)',
  'pres:m1': 'tam metin',
  'nmosd:m0': 'tam metin', 'nmosd:m1': 'özet ve tam metinde arama',
  'miyastenia-gravis:m0': 'tam metin',
  'status-epileptikus:m0': 'özet', 'status-epileptikus:m1': 'özet'
};
// Cümlelerin yazımında karar verilen, hekimin özellikle bakması istenen yerler.
const ASK = [
  ['guillain-barre', 'Damar içi kortikosteroide karşı öneri kılavuzda zayıf öneri; cümlede "de önerilmez" yazıldı. Bu ayrım cümlede belirtilmeli mi?'],
  ['alzheimer', '2024 biyolojik tanımı herkesçe kabul edilmiyor olabilir; listede kılavuzun görüşü olarak yer alıyor. Klinik tanı vurgusu artırılmalı mı?'],
  ['alzheimer', 'Lekanemabın Türkiye\'deki ruhsat durumuna bakılmadı.'],
  ['epilepsi', 'ILAE 2025 terimlerinin Türkçe karşılıkları (fokalden bilaterale tonik-klonik, sınıflandırılamayan) dernek çevirisiyle karşılaştırılmadı.'],
  ['nmosd', 'NEMOS makalesi için yayımlanmış bir düzeltme var (J Neurol 2024;271(6):3702); içeriği görülmedi.'],
  ['nmosd', 'Atak önleyici ilaçların Türkiye\'deki ruhsat durumuna bakılmadı; cümlede "birçok bölgede" yazıyor.'],
  ['miyastenia-gravis', 'Kortikosteroid ve kolinesteraz inhibitörü cümleleri oküler hastalık önerilerinden alındı; jeneralize hastalık için ayrı cümle gerekir mi?'],
  ['miyastenia-gravis', '2020 güncellemesinden sonra çıkan ilaçlar (efgartigimod gibi) listede yok.'],
  ['status-epileptikus', 'Bilinç bozukluğu olan fokal status için 10 dakika sınırı okunan özette geçmediği için listeye alınmadı.'],
  ['status-epileptikus', 'Fosfenitoinin Türkiye\'de bulunup bulunmadığına bakılmadı.'],
  ['pres', 'Kan basıncını %25 düşürme önerisi 2017 derlemesinden; güncel hipertansif acil kılavuzlarıyla karşılaştırılmadı.']
];
const c = loadCatalog(), BY = Object.fromEntries(c.terms.map(t => [t.id, t]));
const cell = s => String(s).replace(/\|/g, '\\|');
let n = 0, un = 0; const parts = [];
for (const [id, l] of Object.entries(c.points)) {
  const t = BY[id];
  parts.push(`## ${t.tr} (\`${id}\`)\n\n| Onay | Nokta | Doğru diye gösterilen cümle | Kaynak | Nasıl doğrulandı |\n|---|---|---|---|---|\n` + l.map(p => {
    n++; if (p.v === 0) un++;
    const s = p.k[0] === 'm' ? t.src.m[+p.k[1]] : [t.src.k[+p.k[1]], null];
    const how = p.v === 0 ? '**DOĞRULANMADI** (kitap metnine erişilemedi)' : READ[`${id}:${p.k}`];
    if (!how) throw new Error(`READ eksik: ${id}:${p.k}`);
    return `| ☐ | ${cell(p.e)} | ${cell(p.d)} | ${s[1] ? `[${cell(s[0])}](${s[1]})` : cell(s[0])} | ${how} |`;
  }).join('\n'));
}
fs.writeFileSync(path.join(ROOT, 'docs/HEKIM_GOZDEN_GECIRME.md'), `# Hekim gözden geçirmesi: anahtar noktalar

Anlatım bitince açılan listelerdeki bütün tıbbi cümleler. **Hiçbiri henüz hekim onaylı değil.**
Bu dosya \`node tools/hekim.js\` ile \`points/\` klasöründen üretilir; düzeltmeyi \`points/<branş>.js\` içinde yap.

- ${Object.keys(c.points).length} konu, ${n} nokta. Kaynağın metninden doğrulanamayan: **${un}** (uygulamada da "kaynağın metninden doğrulanmadı" yazar).
- "Özet": makalenin yalnız özeti okundu. "Tam metinde arama": tam metin elde edildi, yalnız ilgili cümleler okundu. Ders kitaplarının hiçbirine erişilemedi.
- Makalelere PubMed / PubMed Central üzerinden ulaşıldı; bağlantılar kaynağın DOI adresidir.
- Cümleler Türkçeye özetlenerek çevrildi; çevirinin anlamı koruduğuna da bakılmalı.

## Özellikle sorulanlar

| Konu | Soru |
|---|---|
${ASK.map(([a, b]) => `| ${a} | ${cell(b)} |`).join('\n')}

${parts.join('\n\n')}
`);
console.log(`HEKIM_GOZDEN_GECIRME.md: ${n} nokta, ${un} doğrulanmamış`);
