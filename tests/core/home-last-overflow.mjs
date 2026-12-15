// Stap 8: #home-last (O4) loopt bij lange namen niet meer over (320/360/390 px, NL/EN, korte namen, lange namen met en zonder spaties, 6 spelers, solo),
// ook niet als #home-done tegelijk zichtbaar is. Namen op de knoppen blijven volledig zichtbaar (afbreken i.p.v. afkappen) en de knop start nog steeds het potje.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('home-last-overflow');
const b = await browser();
const LONG = 'Maximiliaanalexandrovitsjvanderheijdenkruisselbrink';
const SETS = { kort: ['Tom', 'Henk'], spaties: ['Maximiliaan Alexandrovitsj van der Heijden Kruisselbrink', 'Henk'], zonder: [LONG, 'Henk'], zes: ['Tom', 'Henk', 'Piet', 'Kees', 'Imke', 'Sven'], solo: [LONG] };
const cfg = (pl) => JSON.stringify({ c: { players: pl, botName: null, gameType: '501', doubleOut: false, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, ts: Date.now() });
const measure = (p, pl) => p.evaluate((pl) => { const ac = document.getElementById('app-content'), c = document.querySelector('#home-last .home-last'), cr = c.getBoundingClientRect(), bs = [...c.querySelectorAll('.hl-btns button')];
  return { doc: document.documentElement.scrollWidth <= innerWidth, ac: ac.scrollWidth <= ac.clientWidth, grid: Math.round(c.parentElement.getBoundingClientRect().width) >= Math.round(cr.width),
    inside: [...c.querySelectorAll('*')].every(e => { const r = e.getBoundingClientRect(); return r.right <= cr.right + .5 && r.left >= cr.left - .5; }),
    clip: [...c.querySelectorAll('.hl-sub,.hl-btns button')].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
    names: pl.length > 1 && pl.length < 6 ? pl.every(n => bs.some(x => x.textContent === n)) : true, sub: c.querySelector('.hl-sub').textContent.includes(pl.join(', ')), btnH: Math.min(...bs.map(x => x.getBoundingClientRect().height)) }; }, pl);
for (const [k, pl] of Object.entries(SETS)) {
  await T.t('#home-last ' + k + ': geen overflow, binnen het raster, namen volledig, knoppen ≥ 44 px (320/360/390 × NL/EN)', async () => {
    for (const lang of ['nl', 'en']) for (const w of [320, 360, 390]) {
      const { p } = await page(b, { db: DB(...pl), ls: { darts_last_config: cfg(pl), lang }, viewport: { width: w, height: 800 }, seedOnce: true }); await open(p, 900);
      const r = await measure(p, pl), tag = k + ' ' + lang + ' ' + w;
      ok(r.doc && r.ac, tag + ': geen horizontale overflow'); ok(r.grid && r.inside, tag + ': binnen raster en kaart'); ok(!r.clip, tag + ': niets afgekapt'); ok(r.names && r.sub, tag + ': namen volledig'); ok(r.btnH >= 44, tag + ': tikvlak ' + r.btnH);
      await p.close(); } });
}
await T.t('oplossing hangt niet af van #home-done: met lange namen en een zichtbare #home-done-kaart geen overflow op 320 px', async () => {
  const pl = [LONG, 'Henk'], { p } = await page(b, { db: DB(...pl), fast: 10, ls: {}, viewport: { width: 320, height: 800 }, seedOnce: true }); await open(p, 700);
  await p.evaluate((pl) => { showScreen('screen-home'); launchGame('501', pl, false, 'firstto', 1, 1, 501, 0); }, pl); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); });
  await p.waitForFunction(() => !!document.getElementById('fin-ok'), null, { timeout: 6000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(400);
  await p.evaluate(() => showScreen('screen-home')); await wait(300);
  const r = await measure(p, pl), v = await p.evaluate(() => [document.getElementById('home-done').hidden, document.getElementById('home-last').hidden]);
  eq(v, [false, false], 'beide kaarten zichtbaar'); ok(r.doc && r.ac && r.inside && !r.clip && r.names, 'geen overflow, niets afgekapt: ' + JSON.stringify(r)); await p.close();
});
await T.t('knop met lange naam werkt nog: homeReplay(0) start het potje met die speler als beginner; zonder gevolgen voor #home-done-regels (scoped)', async () => {
  const pl = [LONG, 'Henk'], { p } = await page(b, { db: DB(...pl), ls: { darts_last_config: cfg(pl) }, viewport: { width: 320, height: 800 }, seedOnce: true }); await open(p, 900);
  await p.evaluate(() => document.querySelector('#home-last .hl-btns button').click()); await wait(500);
  const r = await p.evaluate(() => ({ scr: _curScreen, first: state.firstPlayer, p0: state.players[0] })); eq([r.scr, r.first, r.p0], ['screen-game', 0, LONG], 'potje gestart met de lange naam als beginner');
  const css = (await import('node:fs')).readFileSync(new URL('../../index.html', import.meta.url), 'utf8'); const rules = css.match(/#home-last \.[^{]*\{[^}]*\}/g) || [];
  ok(rules.length >= 3 && !/\.home-last \.hl-(sub|btns)[^{]*\{[^}]*overflow-wrap/.test(css), 'nieuwe regels alleen onder #home-last (geen invloed op #home-done)'); await p.close();
});

// Stap 12: .hl-sub — speltype en instellingen vertaald, namen beschermd (eigen elementen, geen notranslate om de hele regel), solo en meerdere spelers.
const subOf = (p) => p.evaluate(() => { const h = document.querySelector('#home-last .hl-sub'); const nt = h.querySelector('.notranslate'); return { text: h.textContent, nt: nt && nt.textContent, game: (h.querySelector('.hl-game') || {}).textContent, set: (h.querySelector('.hl-set') || {}).textContent, wholeNT: !!h.closest('.notranslate') || h.classList.contains('notranslate') }; });
const cfg2 = (pl, extra) => JSON.stringify({ c: Object.assign({ players: pl, botName: null, gameType: '501', doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, extra || {}), ts: Date.now() });
await T.t('stap 12: .hl-sub — speltype en instellingen blijven vertaald, namen exact (solo Mis, solo Winnaar, botsende namen, normale namen; NL en EN)', async () => {
  const cases = [[['Mis'], 'Mis'], [['Winnaar'], 'Winnaar'], [['Mis', 'Winnaar', 'Toernooi', 'Stand'], 'Mis, Winnaar, Toernooi, Stand'], [['Tom', 'Henk'], 'Tom, Henk']];
  for (const lang of ['nl', 'en']) for (const [pl, joined] of cases) {
    const { p } = await page(b, { db: DB(...pl), ls: { darts_last_config: cfg2(pl, { matchFormat: 'bestof', matchN: 3 }), lang }, viewport: { width: 375, height: 800 }, seedOnce: true }); await open(p, 900);
    const r = await subOf(p), tag = lang + ' ' + pl.join('/');
    eq(r.nt, joined, tag + ': naam(en) exact, beschermd'); ok(!r.wholeNT, tag + ': hele regel niet beschermd');
    eq(r.text.startsWith(r.game + ' · ') && r.text.endsWith(' · ' + joined), true, tag + ': scheidingstekens en volgorde ongewijzigd: ' + r.text);
    eq(r.set, 'Double out · Best of 3', tag + ': instellingen onveranderd en (EN) vertaald');
    const btn = await p.evaluate(() => [...document.querySelectorAll('#home-last .hl-btns button')].map(x => x.textContent)); eq(btn.slice(0, pl.length > 1 ? Math.min(pl.length, 4) : 0), pl.length > 1 ? pl : [], tag + ': knoppen ongewijzigd');
    await p.close(); } });
await T.t('stap 12: instellingen en speltype in EN vertaald terwijl de naam blijft (Single out, Best of, eliminatie)', async () => {
  const pl = ['Mis'], { p } = await page(b, { db: DB(...pl), ls: { darts_last_config: cfg2(pl, { doubleOut: false }), lang: 'en' }, seedOnce: true }); await open(p, 900);
  eq((await subOf(p)).text, '501 · Single out · Mis', 'EN solo Mis: Single out blijft, naam niet "Miss"'); await p.close();
  const q = await page(b, { db: DB('Mis', 'Henk'), ls: { darts_last_config: cfg2(['Mis', 'Henk'], { gameType: 'eliminatie', eliTarget: 301, eliDoubleOut: true }), lang: 'en' }, seedOnce: true }); await open(q.p, 900);
  const t = await subOf(q.p); ok(/to 301/.test(t.text) && /Mis, Henk$/.test(t.text), 'EN eliminatie: "tot 301"→"to 301", namen exact: ' + t.text); await q.p.close();
});
await T.t('stap 12: lange naam zonder spaties op 320 px, solo en meerdere spelers (NL/EN): geen overflow, naam volledig, regel afgebroken', async () => {
  for (const lang of ['nl', 'en']) for (const pl of [[LONG], [LONG, 'Henk']]) {
    const { p } = await page(b, { db: DB(...pl), ls: { darts_last_config: cfg2(pl), lang }, viewport: { width: 320, height: 800 }, seedOnce: true }); await open(p, 900);
    const r = await measure(p, pl), tag = lang + ' ' + pl.length; ok(r.doc && r.ac && r.inside && !r.clip, tag + ': geen overflow/afkappen: ' + JSON.stringify(r)); eq((await subOf(p)).nt, pl.join(', '), tag + ': naam volledig'); await p.close(); } });
process.exit(T.done());
