// P1 stap 2 — basis van statistieken zichtbaar (alleen weergave): Bob's 27, Random Checkout, winscherm (Dubbel %: treffers/pogingen).
// Bestaande berekeningen zijn ongewijzigd t.o.v. de toestand na P1 stap 1: tegels/waarden gelijk na weglaten van de nieuwe regels.
import { browser, page, open, suite, eq, ok } from './h.mjs';
const b = await browser(); const S = suite('stats-basis2');
let T = 1765360000000; const G = (gid, o) => ({ gid, ts: (T -= 600000), date: '10-12-2026', darts: 20, won: false, opponents: ['Henk'], ...o });
const P = h => ({ games: h.length, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: h });
const BOB = () => { T = 1765360000000; return [
  G('b1', { gameType: 'bobs27', score: 300, highScore: 300, bobStats: { hits: 10, att: 40, reached: 21, out: false, stop: true } }),
  G('b2', { gameType: 'bobs27', score: 100, highScore: 100, bobStats: { hits: 5, att: 20, reached: 8, out: true, stop: true } }),
  G('b3', { gameType: 'bobs27', score: 500, highScore: 500 }), // oud potje zonder bobStats
]; };
const RCO = () => { T = 1765360000000; return [
  G('r1', { gameType: 'randomco', score: 40, rcoStats: { hits: 3, att: 10, best: 60, brk: { '41–60': [3, 10] }, mode: 'default', darts: 9 } }),
  G('r2', { gameType: 'randomco', score: 90, rcoStats: { hits: 2, att: 5, best: 40, brk: { '2–40': [2, 5] }, mode: 'default', darts: 9 } }),
  G('r3', { gameType: 'randomco', score: 70 }), G('r4', { gameType: 'randomco', score: 10 }),
]; };
async function fresh(db, lang, vp) { const { p, errs } = await page(b, { db, fast: 10, ls: lang ? { lang } : undefined, ...(vp ? { viewport: vp } : {}) }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const stats = async (p, flt) => { await p.evaluate(f => { statsSelectedPlayer = 'Tom'; statsGameFilter.Tom = f; statsVsFilter.Tom = 'alle'; showScreen('screen-stats'); renderStats(); }, flt); await p.waitForTimeout(250); };
const basis = (p, sel) => p.evaluate(s => [...document.querySelectorAll('#stats-content ' + s + ' .st-basis')].map(e => e.textContent.trim()), sel);
const tilesOf = (p, sel) => p.evaluate(s => [...document.querySelectorAll('#stats-content ' + s + ' .metric .val')].map(e => e.textContent), sel);

for (const lang of ['nl', 'en']) await S.t(`A ${lang.toUpperCase()}: Bob's 27 toont aantallen per dataset en potjes zonder details`, async () => {
  const nl = lang === 'nl'; const f = await fresh({ Tom: P(BOB()), Henk: P([]) }, lang); await stats(f.p, 'bobs27');
  eq(await basis(f.p, '.bob-basis'), nl
    ? ['Hoogste score en Gemiddeld: 3 potjes', 'Dubbels raak: 15/60', 'Dubbels raak en Uitgespeeld: 2 potjes met details', "1 potje zonder Bob's 27-details (niet meegeteld bij Dubbels raak en Uitgespeeld)"]
    : ['Highest score and Average: 3 games', 'Doubles hit: 15/60', 'Doubles hit and Finished: 2 games with details', "1 game without Bob's 27 details (not counted for Doubles hit and Finished)"], 'regels');
  await f.close(); });
await S.t("A: Bob's 27 enkelvoud, alles met details = geen 'zonder'-regel, niets bij 0 details", async () => {
  T = 1765360000000; let f = await fresh({ Tom: P([BOB()[0]]), Henk: P([]) }); await stats(f.p, 'bobs27');
  eq(await basis(f.p, '.bob-basis'), ['Hoogste score en Gemiddeld: 1 potje', 'Dubbels raak: 10/40', 'Dubbels raak en Uitgespeeld: 1 potje met details'], 'nl 1'); await f.close();
  f = await fresh({ Tom: P([BOB()[2]]), Henk: P([]) }, 'en'); await stats(f.p, 'bobs27');
  eq(await basis(f.p, '.bob-basis'), ['Highest score and Average: 1 game', "1 game without Bob's 27 details (not counted for Doubles hit and Finished)"], 'en alleen oud'); await f.close(); });
for (const lang of ['nl', 'en']) await S.t(`B ${lang.toUpperCase()}: Random Checkout toont treffers/pogingen en potjes zonder rcoStats`, async () => {
  const nl = lang === 'nl'; const f = await fresh({ Tom: P(RCO()), Henk: P([]) }, lang); await stats(f.p, 'randomco');
  eq(await basis(f.p, '.rco-basis'), nl ? ['Uitgegooid: 5/15 uit 2 potjes met details', '2 potjes zonder uitgooi-details (niet meegeteld bij Uitgegooid en Hoogste checkout)']
    : ['Checked out: 5/15 from 2 games with details', '2 games without checkout details (not counted for Checked out and Highest checkout)'], 'regels');
  await f.close(); });
await S.t('B: Random Checkout zonder details = alleen de zonder-regel (bestaand bericht blijft); alles met details = geen zonder-regel', async () => {
  T = 1765360000000; let f = await fresh({ Tom: P([RCO()[2]]), Henk: P([]) }); await stats(f.p, 'randomco');
  eq(await basis(f.p, '.rco-basis'), ['1 potje zonder uitgooi-details (niet meegeteld bij Uitgegooid en Hoogste checkout)'], 'nl'); await f.close();
  f = await fresh({ Tom: P(RCO().slice(0, 1)), Henk: P([]) }); await stats(f.p, 'randomco');
  eq(await basis(f.p, '.rco-basis'), ['Uitgegooid: 3/10 uit 1 potje met details'], 'alles'); await f.close(); });
await S.t('A/B: tegelwaarden ongewijzigd (Bob: 500, 300, 50%… ; RCO: 30%) en geen schrijfactie op darts_db', async () => {
  const f = await fresh({ Tom: P(BOB().concat(RCO())), Henk: P([]) }); const before = await f.p.evaluate(() => localStorage.getItem('darts_db'));
  await stats(f.p, 'bobs27'); const bob = await tilesOf(f.p, '');
  eq(bob.slice(-4), ['500', '300', '25%', '1×'], "Bob's tegels"); // 15/60 = 25%; hoogste 500
  await stats(f.p, 'randomco'); const rco = await f.p.evaluate(() => [...document.querySelectorAll('#stats-content .dv')].map(e => e.textContent)); eq(rco.slice(-3), ['33%', '60', '90'], 'RCO-tegels');
  eq(await f.p.evaluate(() => localStorage.getItem('darts_db')), before, 'darts_db ongewijzigd'); await f.close(); });

// C winscherm
const win = (p, pls, hist, lang) => p.evaluate(([pl, h]) => { state.players = pl; state.history = h; state.allHistory = h; state.gameType = '501'; return _winStatsTable(); }, [pls, hist]);
const turn = (player, score, extra = {}) => ({ player, score, bust: false, ...extra });
await S.t('C: winscherm Dubbel %: treffers/pogingen waar bekend, anders —; Dubbel %-rij ongewijzigd; NL+EN', async () => {
  for (const lang of ['nl', 'en']) { const f = await fresh({ Tom: P([]), Henk: P([]) }, lang);
    const html = await win(f.p, ['Tom', 'Henk'], [turn(0, 60, { checkoutAttempt: true }), turn(0, 40, { checkoutAttempt: true, checkoutHit: true, won: true }), turn(1, 45)]);
    await f.p.evaluate(h => { document.getElementById('win-stats').innerHTML = h; }, html); await f.p.waitForTimeout(250);
    const rows = await f.p.evaluate(() => [...document.querySelectorAll('#win-stats .ws-row')].map(r => [...r.children].map(c => c.textContent.trim())));
    eq(rows[rows.length - 2], [lang === 'nl' ? 'Dubbel %' : 'Double %', '50%', '—'], 'Dubbel %-rij');
    eq(rows[rows.length - 1], [lang === 'nl' ? 'Treffers / pogingen' : 'Hits / attempts', '1/2', '—'], 'treffers/pogingen'); await f.close(); } });
await S.t('C: geen pogingen bij niemand = geen extra rij (niets verzonnen)', async () => {
  const f = await fresh({ Tom: P([]), Henk: P([]) }); const html = await win(f.p, ['Tom', 'Henk'], [turn(0, 60), turn(1, 45)]);
  ok(!/ws-co-n/.test(html), 'geen rij'); await f.close(); });
await S.t('C: 4 spelers passen op 320 en 375 px (geen horizontale overloop van de kaart)', async () => {
  for (const w of [320, 375]) { const f = await fresh({ Tom: P([]), Henk: P([]) }, 'nl', { width: w, height: 667 });
    const hist = [0, 1, 2, 3].flatMap(i => [turn(i, 100, { checkoutAttempt: true, checkoutHit: i % 2 === 0 }), turn(i, 41, { checkoutAttempt: true })]);
    const html = await win(f.p, ['Tom', 'Henk', 'Anna', 'Kees'], hist); await f.p.evaluate(h => { showScreen('screen-win'); document.getElementById('win-stats').innerHTML = h; }, html); await f.p.waitForTimeout(250);
    const r = await f.p.evaluate(() => { const c = document.querySelector('#win-stats .win-card').getBoundingClientRect(); const last = document.querySelector('#win-stats .ws-co-n'); return { sw: document.documentElement.scrollWidth, iw: innerWidth, bad: [...last.children].some(e => e.getBoundingClientRect().right > c.right + 1), t: [...last.children].map(e => e.textContent) }; });
    ok(r.sw <= r.iw && !r.bad, w + ': ' + JSON.stringify(r)); eq(r.t.slice(1), ['1/2', '0/2', '1/2', '0/2'], 'waarden ' + w); await f.close(); } });
await S.t('html: namen met < > & in het winscherm blijven ge-escapet', async () => {
  const f = await fresh({ Tom: P([]), Henk: P([]) }); const html = await win(f.p, ['<b>x</b>', 'A&B'], [turn(0, 60, { checkoutAttempt: true }), turn(1, 45)]);
  ok(!/<b>x<\/b>/.test(html) && /&lt;b&gt;x/.test(html), 'escape'); await f.close(); });
const rc = S.done(); await b.close(); process.exit(rc);
