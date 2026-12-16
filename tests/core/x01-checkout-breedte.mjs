// X01 uitgooiroute (#checkout-strip) past op elke telefoonbreedte: geen overloop, alle pijlen zichtbaar.
// Oorzaak van de oude fout: lettergrootte, pijl en tussenruimte volgden alleen de hoogte (cqh) van #x01-mid; op hogere
// telefoons (393×852, 430×932) werd de route daardoor breder dan het vak. Draaien: node tests/core/x01-checkout-breedte.mjs
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('x01-checkout-breedte');
const NAMES = ['Tom', 'Henk', 'Piet', 'Kees', 'Jan', 'Bram'];
// loopt alle uitgooien (2–170) langs en geeft de afwijkingen terug; geen DOM-aanpassing behalve de score van speler 1
const SCAN = (names) => { launchGame('501', names, true, 'firstto', 3, 1, 501, 0);
  const bad = []; let seen = 0, maxDarts = 0;
  for (let r = 2; r <= 170; r++) { const co = getCheckout(r); if (!co) continue;
    state.scores[0] = r; renderGame(); updateCheckoutStrip();
    const strip = document.getElementById('checkout-strip'); if (strip.style.display === 'none') { bad.push(r + ': strip verborgen'); continue; }
    seen++; const n = co.split(' ').length; maxDarts = Math.max(maxDarts, n);
    const s = strip.getBoundingClientRect(), row = strip.querySelector('.co-row'), big = row.querySelectorAll('.co-big'), arr = row.querySelectorAll('.co-arr');
    const kids = [...row.children].map(k => k.getBoundingClientRect());
    const mid = document.getElementById('x01-mid').getBoundingClientRect();
    if (big.length !== n || arr.length !== n - 1) bad.push(r + ': ' + big.length + ' vakken, ' + arr.length + ' pijlen');
    if (Math.min(...kids.map(k => k.left)) < s.left + 1 || Math.max(...kids.map(k => k.right)) > s.right - 1) bad.push(r + ' ' + co + ': route buiten het vak');
    if (row.scrollWidth > strip.clientWidth || strip.scrollWidth > strip.clientWidth + 1) bad.push(r + ': scrollbreedte ' + row.scrollWidth + ' > ' + strip.clientWidth);
    if (s.left < mid.left - 0.5 || s.right > mid.right + 0.5 || s.top < mid.top - 0.5 || s.bottom > mid.bottom + 0.5) bad.push(r + ': vak buiten #x01-mid');
    [...big].forEach(e => { const q = e.getBoundingClientRect(); if (!(q.width > 0 && q.height > 0) || e.textContent.length < 2) bad.push(r + ': vak leeg'); });
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(r + ': pagina scrolt horizontaal');
  }
  return { bad: bad.slice(0, 5), n: bad.length, seen, maxDarts }; };
const SIZES = [[320, 568], [360, 740], [393, 852], [430, 932], [375, 667], [390, 844]];
for (const lang of ['nl', 'en']) for (const [w, h] of SIZES) for (const n of [2, 4, 6]) await S.t(`${lang} ${w}×${h}, ${n} spelers: alle uitgooien (2–170) passen in het vak, alle pijlen zichtbaar`, async () => {
  const { p, errs } = await page(b, { db: DB(...NAMES.slice(0, n)), viewport: { width: w, height: h }, fast: 10, ls: lang === 'en' ? { lang: 'en' } : {} }); await open(p, 500);
  const r = await p.evaluate(SCAN, NAMES.slice(0, n)); await wait(50);
  eq(await p.evaluate(() => document.querySelector('#checkout-strip .co-lbl').textContent), lang === 'en' ? 'Checkout' : 'Uitgooi', 'taal van het label');
  ok(r.seen > 100 && r.maxDarts === 3, 'te weinig uitgooien bekeken: ' + r.seen);
  ok(!r.n, r.n + ' afwijkingen, bv. ' + r.bad.join(' | '));
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await S.t('liggend < 1000 px (900×600): ook geen overloop; vak groeit niet voorbij 54 px lettergrootte (tablet staand: route in de kaart, zie x01-tablet-staand)', async () => {
  for (const [w, h] of [[900, 600]]) {
    const { p } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    const r = await p.evaluate(SCAN, ['Tom', 'Henk']); ok(!r.n, w + ': ' + r.bad.join(' | '));
    const f = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#checkout-strip .co-big')).fontSize)); ok(f <= 54.01, 'lettergrootte ' + f);
    await p.close();
  }
});
await S.t('hoge telefoon behoudt de grote route: 393×852 niet kleiner dan nodig (≥ 34 px) en 320×568 gelijk aan de hoogtemaat (≥ 15 px)', async () => {
  for (const [w, h, min] of [[393, 852, 34], [430, 932, 38], [320, 568, 15]]) {
    const { p } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    const f = await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], true, 'firstto', 3, 1, 501, 0); state.scores[0] = 101; renderGame(); updateCheckoutStrip(); return parseFloat(getComputedStyle(document.querySelector('#checkout-strip .co-big')).fontSize); });
    ok(f >= min, w + ': lettergrootte ' + f + ' < ' + min); await p.close();
  }
});
// route van wie NIET gooit (en de voorspelde route van wie typt) in de spelerskaart: groter dan de oude 12 px, nooit afgesneden of buiten de kaart
const SCANCARD = (names) => { launchGame('501', names, true, 'firstto', 3, 1, 501, 0);
  const bad = []; let seen = 0, minF = 99;
  const chk = (r, card, tag) => { const h = card.querySelector('.co-hint'); if (!h || !h.children.length || getComputedStyle(h).display === 'none') return; seen++;
    const hc = h.getBoundingClientRect(), cc = card.getBoundingClientRect(), kids = [...h.children].map(k => k.getBoundingClientRect());
    minF = Math.min(minF, parseFloat(getComputedStyle(h.children[0]).fontSize));
    if (h.scrollWidth > h.clientWidth + 1) bad.push(r + ' ' + tag + ': afgesneden (' + h.scrollWidth + ' > ' + h.clientWidth + ')');
    if (Math.max(...kids.map(k => k.right)) > hc.right + 0.5 || Math.min(...kids.map(k => k.left)) < hc.left - 0.5) bad.push(r + ' ' + tag + ': buiten de routerij');
    if (hc.right > cc.right + 0.5 || hc.left < cc.left - 0.5) bad.push(r + ' ' + tag + ': buiten de kaart');
    if (kids.length !== h.textContent.split('→').length * 2 - 1) bad.push(r + ' ' + tag + ': aantal onderdelen'); };
  for (let r = 2; r <= 170; r++) { if (!getCheckout(r)) continue;
    state.scores[1] = r; renderGame(); chk(r, document.querySelector('#sb-players .x-card[data-pi="1"]'), 'wacht');
    state.scores[0] = r; renderGame(); updateScoreboardCheckout(''); const on = document.querySelector('#sb-players .x-card.on'); if (on.querySelector('.co-hint').children.length) chk(r, on, 'typt');
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(r + ': pagina scrolt horizontaal'); }
  return { bad: bad.slice(0, 5), n: bad.length, seen, minF }; };
for (const [w, h] of [[320, 568], [344, 700], [360, 740], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932], [768, 1024], [900, 600], [1024, 768]]) await S.t(`spelerskaart ${w}×${h}, 2 spelers: route van wie niet gooit en van wie typt past volledig (geen afsnijding, binnen de kaart)`, async () => {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
  const r = await p.evaluate(SCANCARD, ['Tom', 'Henk']);
  ok(r.seen > 100, 'te weinig routes bekeken: ' + r.seen); ok(!r.n, r.n + ' afwijkingen: ' + r.bad.join(' | ')); ok(r.minF >= 12, 'lettergrootte ' + r.minF + ' < 12');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await S.t('spelerskaart 2 spelers: groter dan de oude 12 px en schaalt mee (393 ≥ 14, 430 = 16, 360 ≥ 12,5); EN gelijk', async () => {
  const f = {};
  for (const [w, h, lang] of [[320, 568, 'nl'], [360, 740, 'nl'], [393, 852, 'nl'], [430, 932, 'nl'], [393, 852, 'en']]) {
    const { p } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10, ls: lang === 'en' ? { lang: 'en' } : {} }); await open(p, 500);
    f[w + lang] = await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], true, 'firstto', 3, 1, 501, 0); state.scores[1] = 101; renderGame(); return parseFloat(getComputedStyle(document.querySelector('#sb-players .x-card[data-pi="1"] .co-hint > span')).fontSize); });
    await p.close(); }
  const J = JSON.stringify(f);
  ok(f['393nl'] >= 14 && f['430nl'] === 16 && f['360nl'] >= 12.5 && f['320nl'] >= 12, J); ok(f['430nl'] > f['393nl'] && f['393nl'] > f['360nl'] && f['360nl'] > f['320nl'], 'schaalt niet mee ' + J); ok(f['393en'] === f['393nl'], 'EN anders ' + J);
});
await S.t('spelerskaart 3+ spelers (compact) blijft ongewijzigd: 12 px, geen overloop van de pagina', async () => {
  for (const [w, h, n] of [[393, 852, 3], [393, 852, 4], [430, 932, 4], [360, 740, 6]]) {
    const { p } = await page(b, { db: DB(...NAMES.slice(0, n)), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    const r = await p.evaluate((nm) => { launchGame('501', nm, true, 'firstto', 3, 1, 501, 0); state.scores[1] = 101; renderGame(); const sp = document.querySelector('#sb-players .x-card[data-pi="1"] .co-hint > span'); return { f: sp ? parseFloat(getComputedStyle(sp).fontSize) : 12, ov: document.documentElement.scrollWidth > innerWidth + 1 }; }, NAMES.slice(0, n));
    eq(r.f, 12, w + '/' + n + ' lettergrootte'); ok(!r.ov, w + '/' + n + ' overloop'); await p.close(); }
});
await S.t('desktop liggend 1280×800 en 1920×1080: losse strip blijft verborgen, route staat in de kaart van de speler die gooit, geen overloop', async () => {
  for (const [w, h] of [[1280, 800], [1920, 1080]]) {
    const { p } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    const r = await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], true, 'firstto', 3, 1, 501, 0); state.scores[0] = 101; renderGame(); updateCheckoutStrip();
      const card = document.querySelector('#sb-players .x-card.on'), rt = card.querySelector('.x-route'), c = card.getBoundingClientRect(), q = rt.getBoundingClientRect();
      return { midHidden: getComputedStyle(document.getElementById('x01-mid')).display === 'none', darts: rt.querySelectorAll('.co-big').length, inCard: q.left >= c.left - 0.5 && q.right <= c.right + 0.5 && q.bottom <= c.bottom + 0.5, ov: document.documentElement.scrollWidth > innerWidth + 1 }; });
    ok(r.midHidden, w + ': strip zichtbaar'); eq(r.darts, 3, w + ' pijlen in de kaart'); ok(r.inCard, w + ': route buiten de kaart'); ok(!r.ov, w + ': overloop'); await p.close();
  }
});
process.exit(S.done());
