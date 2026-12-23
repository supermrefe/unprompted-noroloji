#!/usr/bin/env node
/* Anahtar nokta listesi, tarayıcıda baştan sona: telefon (390×844) ve geniş ekran (1280×900) aynı anda.
   Yazılı ve sahte dikteli anlatım, uzun/boş metin, elle düzeltme, yenileme, konuşma tanımayan tarayıcı, listesiz konu.
   Gerçek ses tanıma burada denenmez; SpeechRecognition ve mikrofon taklit edilir. */
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { serve } = require('./serve');
const { ROOT, loadFixtures } = require('./lib');
const OUT = path.join(__dirname, 'screens');
const GOOD = [].concat(loadFixtures(['noroloji'])['guillain-barre'].good)[0];
const SIZES = {
  telefon: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  genis: { viewport: { width: 1280, height: 900 } }
};
// Mikrofon sessiz bir ses kaynağı; tanıma, verilen metni 200 ms sonra kesin sonuç olarak yollar.
const fakeSpeech = text => `
  navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => this.onresult && this.onresult({ results: ${JSON.stringify(text ? [text] : [])}.map(t => Object.assign([{ transcript: t }], { isFinal: true })) }), 200); }
    stop() { setTimeout(() => this.onend && this.onend(), 50); }
  };`;
const noSpeech = `
  navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined });`;

async function run(name, opt, browser, url) {
  const log = []; let fails = 0;
  const check = (ok, m) => { log.push((ok ? '✓ ' : '✗ ') + name + ': ' + m); if (!ok) fails++; };
  const errors = [];
  const open = async (init, extra = {}) => {
    const ctx = await browser.newContext({ ...opt, reducedMotion: 'reduce', serviceWorkers: 'block', ...extra });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    if (init) await page.addInitScript(init);
    await page.goto(url); await page.waitForFunction(() => window.__upn && window.__upn.ready);
    return page;
  };
  const toExplain = async (page, id) => {
    await page.evaluate(i => { const b = document.querySelector(`[data-term="${i}"]`); b.closest('details').open = true; b.click(); }, id);
    await page.click('#r-done');
    await page.waitForSelector('#v-explain:not([hidden])');
  };
  const type = async (page, text) => { await page.click('#type-instead'); await page.fill('#typed', text); await page.click('#typed-submit'); };
  const store = (page, k) => page.evaluate(x => JSON.parse(localStorage.getItem('upn:' + x)), k);
  const wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  const n = page => page.$$eval('#p-list input:checked', l => l.length);

  /* 1. sahte dikte → liste → düzeltme → yenileme */
  let p = await open(fakeSpeech(GOOD));
  await toExplain(p, 'guillain-barre');
  await p.click('#rec-btn'); await p.waitForSelector('#rec-btn.on'); await p.waitForTimeout(500); await p.click('#rec-btn');
  await p.waitForSelector('#v-result:not([hidden])');
  check(await p.isVisible('#c-points') && !(await p.isVisible('#c-old')), 'dikteden sonra anahtar nokta listesi açıldı');
  const n0 = await n(p);
  check(n0 >= 8 && n0 < 12 && (await p.textContent('#s-num')) === String(n0) && (await p.textContent('#s-unit')) === '/12', `sonuç ${n0}/12 olarak yazıyor, yüzde yok`);
  check(new RegExp(`^12'den ${n0} noktaya değindin\\. Eksikler: `).test(await p.textContent('#s-sum')), 'özet: ' + (await p.textContent('#s-sum')).slice(0, 90));
  check((await p.$$('#p-list .say')).length === 12 && (await p.$$('#p-list .ref')).length === 12, 'her noktada doğru cümle ve kaynak var');
  check(await wide(p), 'sonuç ekranında yatay kaydırma yok');
  await p.screenshot({ path: path.join(OUT, `p-${name}-liste.png`), fullPage: true });
  await p.screenshot({ path: path.join(OUT, `p-${name}-ilk.png`) });
  const i0 = await p.$$eval('#p-list input', l => l.findIndex(x => !x.checked));
  const xp0 = await store(p, 'xp');
  await p.click(`#p-list li[data-pt="${i0}"] label`);
  check(await n(p) === n0 + 1 && (await p.textContent('#s-num')) === String(n0 + 1), 'elle işaret sayıyı güncelledi');
  check(Math.abs((await store(p, 'prog'))['guillain-barre'].best - (n0 + 1) / 12) < 1e-9 && (await store(p, 'prog'))['guillain-barre'].n === 1 && (await store(p, 'hist')).length === 1, 'kayıt düzeltmeyi izledi, ikinci deneme yazılmadı');
  check(await store(p, 'xp') > xp0, 'XP düzeltmeyi izledi');
  await p.reload(); await p.waitForFunction(() => window.__upn && window.__upn.ready);
  check(await p.isVisible('#v-result') && await n(p) === n0 + 1, 'yenilemeden sonra liste ve elle işaret duruyor');
  await p.click(`#p-list li[data-pt="${i0}"] label`);
  check(await n(p) === n0 && (await store(p, 'hist')).length === 1, 'yenilemeden sonra da düzeltilebiliyor, kayıt tek');
  await p.click(`#p-list li[data-pt="0"] label`);
  await p.click('.t-fix summary'); await p.fill('#t-edit', 'refleksler azalır, IVIG veririz'); await p.click('#t-rescore');
  check(await n(p) === 2 && !(await p.isChecked('#pt-0')) && (await store(p, 'hist')).length === 1, 'döküm düzeltilince yeniden işaretlendi');
  await p.click('#v-result [data-act="home"]');
  check(/2\/12/.test(await p.textContent('#hist')), 'geçmişte 2/12 yazıyor');
  await p.reload(); await p.waitForFunction(() => window.__upn && window.__upn.ready);
  check(await p.isVisible('#v-home'), 'ana sayfaya dönülünce yenileme listeyi geri açmıyor');

  /* 2. olumsuz cümle, HTML ve çok uzun metin */
  await toExplain(p, 'guillain-barre');
  await type(p, 'IVIG verilmez <img src=x onerror=alert(1)>');
  check(await n(p) === 0 && /Olumsuz bir cümlede geçti/.test(await p.textContent('#p-list')), 'olumsuz cümle işaretlenmedi, kullanıcıya soruldu');
  check((await p.$$('#v-result img')).length === 0, 'anlatımdaki HTML çalışmıyor');
  await p.click('#v-result [data-act="home"]'); await toExplain(p, 'guillain-barre');
  const t0 = Date.now(); await type(p, (GOOD + ' ').repeat(25)); await p.waitForSelector('#p-list input:checked');
  check(Date.now() - t0 < 8000 && await wide(p), `çok uzun anlatım (${GOOD.split(' ').length * 25} kelime) ${Date.now() - t0} ms`);

  /* 3. boş anlatım */
  await p.click('#v-result [data-act="home"]'); await toExplain(p, 'nmosd');
  await p.click('#type-instead'); await p.click('#typed-submit');
  check(await p.isVisible('#v-explain'), 'boş metin gönderilmiyor');
  const h0 = (await store(p, 'hist')).length;
  await p.click('#typed-skip');
  check(await n(p) === 0 && (await store(p, 'hist')).length === h0 && await p.isVisible('#c-points'), 'yazmadan açılan liste boş; işaret konmadan kayıt yok');
  await p.click('#p-list li[data-pt="3"] label');
  check((await store(p, 'hist')).length === h0 + 1 && (await p.textContent('#s-num')) === '1', 'ilk işaretle kayıt oluştu');

  /* 4. listesiz konu eskisi gibi */
  await p.click('#v-result [data-act="home"]'); await toExplain(p, 'migren');
  check(!(await p.isVisible('#typed-skip')), 'listesiz konuda "yazmadan aç" düğmesi yok');
  await type(p, 'Migren tek taraflı zonklayıcı ağrıdır, bulantı ve fotofobi olur, triptan verilir.');
  check(await p.isVisible('#c-old') && !(await p.isVisible('#c-points')) && (await p.textContent('#s-unit')) === '%', 'listesiz konu eski kavram ekranını gösteriyor');
  await p.reload(); await p.waitForFunction(() => window.__upn && window.__upn.ready);
  check(await p.isVisible('#v-home'), 'listesiz konuda yenileme eskisi gibi ana sayfa');
  await p.context().close();

  /* 5. konuşma tanımayan tarayıcı */
  p = await open(noSpeech);
  await toExplain(p, 'pres');
  check(/yazıya çeviremiyor/.test(await p.textContent('#sr-warn')), 'dikte desteklenmiyor uyarısı görünüyor');
  await p.click('#rec-btn'); await p.waitForSelector('#rec-btn.on'); await p.waitForTimeout(400); await p.click('#rec-btn');
  await p.waitForSelector('#typed-wrap:not([hidden])');
  await p.screenshot({ path: path.join(OUT, `p-${name}-diktesiz.png`) });
  await p.click('#typed-skip');
  check(await p.isVisible('#c-points') && await n(p) === 0, 'diktesiz tarayıcıda liste elle işaretlenmek üzere açılıyor');
  await p.context().close();

  /* 6. dikte sessiz döndü */
  p = await open(fakeSpeech(''));
  await toExplain(p, 'epilepsi');
  await p.click('#rec-btn'); await p.waitForSelector('#rec-btn.on'); await p.waitForTimeout(400); await p.click('#rec-btn');
  await p.waitForSelector('#typed-wrap:not([hidden])');
  check(/yazıya dökülemedi/.test(await p.textContent('#typed-label')), 'sessiz kayıtta yazma kutusu açılıyor');
  await p.context().close();

  /* 7. koyu tema görüntüsü */
  p = await open(null, { colorScheme: 'dark' });
  await toExplain(p, 'alzheimer'); await type(p, 'unutkanlık olur, amiloid plaklar birikir, memantin verilir');
  await p.screenshot({ path: path.join(OUT, `p-${name}-koyu.png`), fullPage: true });
  await p.context().close();

  check(errors.length === 0, 'konsol/sayfa hatası yok' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  return { log, fails };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const S = await serve(ROOT), browser = await chromium.launch();
  const rs = await Promise.all(Object.entries(SIZES).map(([k, o]) => run(k, o, browser, S.url).catch(e => ({ log: [`✗ ${k}: ${e.message}`], fails: 1 }))));
  await browser.close(); S.close();
  rs.forEach(r => r.log.forEach(l => console.log(l)));
  const f = rs.reduce((s, r) => s + r.fails, 0);
  console.log(f ? `HATA: ${f}` : 'TAMAM');
  process.exit(f ? 1 : 0);
})();
