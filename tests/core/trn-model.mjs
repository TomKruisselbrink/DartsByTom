// Stap 2, fase A — toernooi: regelblokken per ronde (Vroege rondes · Kwartfinale · Halve finale · Finale), knock-out-engine,
// een toernooiwedstrijd = één volledige X01-wedstrijd met het v254-model, resultaat naar de bracket, markering in de historie,
// hervatten (nieuw én oud leg-voor-leg), round robin / groepsfase ongewijzigd (geen regels).
// Niet gedekt (fase B/C): setup-UI voor de blokken, dynamische titels in de UI, weergave van de uitslag in Geschiedenis/Statistieken.
// Draaien: node tests/core/trn-model.mjs (zie tests/README.md).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('trn-model');
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = fs.readFileSync(path.join(HERE, '..', '..', 'index.html'), 'utf8');
const NAMES = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'];
async function fresh(names = ['Tom', 'Henk', ...NAMES]) {
  const { p, errs } = await page(b, { db: DB(...names), fast: 10 }); await open(p, 500);
  await p.evaluate(() => { window.__won = 0; window.showWin = function () { window.__won++; }; });
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } };
}
const R = (lf, ln, sf, sn) => ({ v: 1, legs: { fmt: lf, n: ln }, sets: sf ? { fmt: sf, n: sn } : null });
const BLK = (e, q, s, f) => ({ v: 1, early: e, qf: q, sf: s, final: f });
// start een knock-out via de echte startTournament
const start = (p, players, blocks, bo = 3, dbl = false) => p.evaluate(([pl, bl, bo, dbl]) => {
  localStorage.removeItem('darts_trn_live'); localStorage.removeItem('darts_live'); // testpagina: geen AP1-vraag bij een tweede start
  trnPlayers = pl; trnFormat = 'knockout'; trnDoubleOut = dbl; trnGame = 501; trnBO = bo; trnBlocks = bl; startTournament();
}, [players, blocks, bo, dbl]);
const bracket = p => p.evaluate(() => trn.bracket.map(r => r.map(m => ({ p1: m.p1, p2: m.p2, done: m.done, winner: m.winner, rules: m.rules || null }))));
// beslis alle nog openstaande wedstrijden van de laatste ronde (p1 wint) via de engine
const finishRound = p => p.evaluate(() => { const r = trn.bracket[trn.bracket.length - 1]; r.forEach(m => { if (!m.done) trnRecordMatch(m, m.p1, { legs: [1, 0], sets: null }); }); return trn.bracket.length; });

await S.t('8 spelers, standaardblokken uit trnBO=3: elke wedstrijd krijgt zijn eigen kopie (legs BO3), koTotal 3, koRules op trn', async () => {
  const f = await fresh(); await start(f.p, NAMES.slice(0, 8), null, 3);
  const r = await f.p.evaluate(() => ({ kr: trn.koRules, total: _koTotal(), n: trn.bracket.length, m0: trn.bracket[0].map(m => m.rules) }));
  eq(r.total, 3, 'totaal rondes'); eq(r.n, 1, 'alleen ronde 1 gebouwd'); eq(r.m0.length, 4, '4 wedstrijden');
  r.m0.forEach(x => eq(x, R('bestof', 3), 'regels per wedstrijd')); eq(Object.keys(r.kr).sort(), ['early', 'final', 'qf', 'sf', 'v'], 'blokken');
  // kopie, geen gedeelde verwijzing
  const sh = await f.p.evaluate(() => { trn.bracket[0][0].rules.legs.n = 99; return [trn.bracket[0][1].rules.legs.n, trn.koRules.early.legs.n, trn.koRules.qf.legs.n]; });
  eq(sh, [3, 3, 3], 'wijzigen van één wedstrijd raakt de rest en de blokken niet'); await f.close();
});
await S.t('rondenamen kloppen al vóór de latere rondes bestaan (8 → Kwartfinale, 4 → Halve finale, 2 → Finale)', async () => {
  const f = await fresh();
  for (const [n, name] of [[8, 'Kwartfinale'], [4, 'Halve finale'], [2, 'Finale']]) {
    await start(f.p, NAMES.slice(0, n), null);
    const t = await f.p.evaluate(() => { renderTrnOverview(); return Array.from(document.querySelectorAll('#trn-overview-content .bracket-round-title')).map(e => e.firstChild.textContent); }); // alleen de rondenaam; de regels staan in een eigen span (fase B)
    eq(t, [name], n + ' spelers: titel ronde 1');
  }
  await start(f.p, NAMES.slice(0, 16), null);
  eq(await f.p.evaluate(() => [0, 1, 2, 3].map(i => koRoundName(i, _koTotal()))), ['Ronde 1', 'Kwartfinale', 'Halve finale', 'Finale'], '16 spelers'); await f.close();
});
await S.t('vier blokken: 16 spelers → Vroege rondes / Kwartfinale / Halve finale / Finale krijgen elk hun eigen regels, automatisch doorgeplaatst', async () => {
  const f = await fresh(); const E = R('bestof', 1), Q = R('bestof', 3), Sm = R('firstto', 2, 'firstto', 1), F = R('bestof', 5, 'bestof', 3);
  await start(f.p, NAMES.slice(0, 16), BLK(E, Q, Sm, F));
  const seen = [];
  for (let i = 0; i < 4; i++) { const br = await bracket(f.p); eq(br.length, i + 1, 'rondes gebouwd na ronde ' + i); seen.push(br[i].map(m => m.rules)); await finishRound(f.p); }
  eq(seen[0].length, 8, '8 wedstrijden'); seen[0].forEach(r => eq(r, E, 'ronde 1 = Vroege rondes'));
  eq(seen[1].length, 4, '4'); seen[1].forEach(r => eq(r, Q, 'ronde 2 = Kwartfinale'));
  eq(seen[2].length, 2, '2'); seen[2].forEach(r => eq(r, Sm, 'ronde 3 = Halve finale'));
  eq(seen[3].length, 1, '1'); eq(seen[3][0], F, 'ronde 4 = Finale');
  const done = await f.p.evaluate(() => { const fm = trn.bracket[3][0]; return { champ: fm.winner, round: trn.bracket.length }; }); eq(done.round, 4, 'geen vijfde ronde'); ok(done.champ, 'winnaar finale'); await f.close();
});
await S.t('verschillende lengtes per ronde bij 8 spelers (Best of 1 · Best of 3 · Best of 5 sets): kwartfinale = qf-blok, geen early-blok gebruikt', async () => {
  const f = await fresh();
  await start(f.p, NAMES.slice(0, 8), BLK(R('bestof', 7), R('bestof', 1, 'bestof', 1), R('bestof', 3, 'bestof', 3), R('bestof', 3, 'bestof', 5)));
  let br = await bracket(f.p); br[0].forEach(m => eq(m.rules, R('bestof', 1, 'bestof', 1), 'kwartfinale'));
  await finishRound(f.p); br = await bracket(f.p); br[1].forEach(m => eq(m.rules, R('bestof', 3, 'bestof', 3), 'halve finale'));
  await finishRound(f.p); br = await bracket(f.p); eq(br[2][0].rules, R('bestof', 3, 'bestof', 5), 'finale'); await f.close();
});
await S.t('2 spelers: één ronde = Finale met het finale-blok; 3 en 5 spelers: byes lopen automatisch door en houden hun ronderegels', async () => {
  const f = await fresh();
  await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('bestof', 5)));
  let br = await bracket(f.p); eq(br.length, 1, '1 ronde'); eq(br[0].length, 1, '1 wedstrijd'); eq(br[0][0].rules, R('bestof', 5), 'finale-regels');
  await start(f.p, NAMES.slice(0, 3), BLK(R('bestof', 1), R('bestof', 1), R('bestof', 3), R('bestof', 5)));
  br = await bracket(f.p); eq(br[0].length, 2, '2 wedstrijden in ronde 1'); eq(br[0].filter(m => m.done).length, 1, 'één bye klaar'); eq(br[0].find(m => m.p2 === null).winner, br[0].find(m => m.p2 === null).p1, 'bye: p1 door');
  await finishRound(f.p); br = await bracket(f.p); eq(br.length, 2, 'finale gebouwd'); eq(br[1][0].rules, R('bestof', 5), 'finale-regels');
  await start(f.p, NAMES.slice(0, 5), null); br = await bracket(f.p); eq(br[0].length, 4, '5 spelers → 8 plekken'); eq(await f.p.evaluate(() => _koTotal()), 3, 'totaal 3'); await f.close();
});
await S.t('ongeldige blokken vallen terug op de standaard (nooit een toernooi zonder regels); geldige worden verse kopieën', async () => {
  const f = await fresh();
  for (const bad of [{ v: 1, early: R('bestof', 3) }, BLK(R('bestof', 3), R('bestof', 3), R('bestof', 3), { v: 1, legs: { fmt: 'bestof', n: 0 }, sets: null }), 'x', 7])
    { await start(f.p, NAMES.slice(0, 4), bad, 5); eq((await bracket(f.p))[0][0].rules, R('bestof', 5), 'terugval op trnBO'); }
  const g = BLK(R('bestof', 1), R('bestof', 1), R('bestof', 3), R('bestof', 5)); await f.p.evaluate(g => { window.__g = g; }, g);
  await start(f.p, NAMES.slice(0, 4), g); const same = await f.p.evaluate(() => trn.koRules !== window.__g && trn.koRules.final !== window.__g.final); ok(same, 'kopie'); await f.close();
});
await S.t('round robin en groepsfase: geen regelblokken, geen match.rules (ook niet in de knock-out na de groepen) — oude werking', async () => {
  const f = await fresh();
  const r = await f.p.evaluate(() => {
    trnPlayers = ['A1', 'A2', 'A3', 'A4']; trnFormat = 'roundrobin'; trnDoubleOut = false; trnGame = 501; trnBO = 3; trnBlocks = null; localStorage.removeItem('darts_trn_live'); startTournament();
    const rr = { kr: trn.koRules, rules: trn.rrMatches.some(m => m.rules), fmt: trn.format };
    trnPlayers = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']; trnFormat = 'group'; trnGroups = 2; localStorage.removeItem('darts_trn_live'); startTournament();
    const gr = { kr: trn.koRules, rules: trn.groupMatches.some(m => m.rules), fmt: trn.format, n: trn.groupMatches.length };
    trn.groupMatches.forEach(m => { m.w1 = 2; m.w2 = 0; m.winner = m.p1; m.done = true; updateGroupStandings(m); });
    startGroupKnockout(); trn.phase = 'knockout';
    return { rr, gr, ko: trn.bracket.flat().some(m => m.rules), n: trn.bracket.length };
  });
  eq(r.rr, { kr: null, rules: false, fmt: 'roundrobin' }, 'round robin'); eq(r.gr, { kr: null, rules: false, fmt: 'group', n: 6 }, 'groepsfase (2 groepen van 3 = 6 wedstrijden)'); eq(r.ko, false, 'knock-out na groepen zonder regels'); await f.close();
});
await S.t('wedstrijd starten: volledige X01-wedstrijd met match.rules in state.rules, trnFull, geen legbalk, kop volgens v254', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('firstto', 2, 'firstto', 2)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatch(m, _trnResultCb(m)); });
  await f.p.waitForSelector('#trn-start-modal', { state: 'visible' }); await f.p.evaluate(() => trnChooseStart(1)); await wait(100); await f.p.evaluate(() => trnConfirmStart()); await wait(300);
  const r = await f.p.evaluate(() => ({ full: state.trnFull, tm: state.trnMode, rules: state.rules, pl: state.players, m1: trn.bracket[0][0].p1, bar: document.getElementById('trn-leg-bar').style.display, sub: document.querySelector('#x01-head .g-head-sub').textContent, main: document.querySelector('#x01-head .g-head-main').textContent, scr: _curScreen }));
  eq([r.full, r.tm, r.scr], [true, true, 'screen-game'], 'vlaggen en scherm'); eq(r.rules, R('firstto', 2, 'firstto', 2), 'state.rules = match.rules');
  eq(r.pl[0], r.pl[0] === r.m1 ? r.m1 : r.pl[0], 'volgorde'); ok(r.pl[0] !== r.m1, 'gekozen starter (idx 1 = p2) staat vooraan'); eq(r.bar, 'none', 'oude legbalk verborgen');
  ok(/Sets FT2 · Legs FT2/.test(r.sub), 'subregel: ' + r.sub); ok(/Set 1 · Leg 1/.test(r.main), 'kop: ' + r.main); await f.close();
});
await S.t('starter: één keer gekozen, daarna wisselt de beginner per leg zoals bij een gewone wedstrijd', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('firstto', 3), R('firstto', 3), R('firstto', 3), R('firstto', 3)));
  const r = await f.p.evaluate(() => {
    const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 1); const first = state.players[state.currentPlayer], out = [first];
    state.scores[0] = 40; endGame501(state.players[0]); out.push(state.players[state.currentPlayer]);
    state.scores[1] = 40; endGame501(state.players[1]); out.push(state.players[state.currentPlayer]); return { out, p2: m.p2, p1: m.p1 };
  });
  eq(r.out, [r.p2, r.p1, r.p2], 'p2 begint, dan p1, dan p2'); await f.close();
});
await S.t('hele wedstrijd Best of 3 legs: pas na de beslissende leg gaat het resultaat naar de bracket; entries met marker; geen winscherm; ronde bouwt door', async () => {
  const f = await fresh(); await start(f.p, NAMES.slice(0, 4), BLK(R('bestof', 3), R('bestof', 3), R('bestof', 3), R('bestof', 3)));
  const m0 = await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); return { p1: m.p1, p2: m.p2 }; });
  const mid = await f.p.evaluate(() => { state.scores[0] = 40; endGame501(state.players[0]); const m = trn.currentMatch; return { done: m.done, w: [m.w1, m.w2], scr: _curScreen, tm: state.trnMode, gh: dbCache.A1 ? 0 : 0 }; });
  eq([mid.done, mid.w, mid.scr, mid.tm], [false, [0, 0], 'screen-game', true], 'na leg 1 nog niets in de bracket');
  const afterLeg1 = await f.p.evaluate(() => dbCache[state.players[0]].gameHistory.length); eq(afterLeg1, 0, 'geen entry per leg');
  await f.p.evaluate(() => { state.scores[1] = 40; endGame501(state.players[1]); }); await wait(100);
  eq(await f.p.evaluate(() => trn.currentMatch.done), false, '1–1: nog bezig');
  await f.p.evaluate(() => { state.scores[state.currentPlayer] = 40; endGame501(state.players[state.currentPlayer]); }); await wait(200);
  const r = await f.p.evaluate(() => { const m = trn.bracket[0][0]; return { m: { w: [m.w1, m.w2], win: m.winner, done: m.done, lt: m.legTotal, st: m.setTotal }, scr: _curScreen, tm: state.trnMode, cb: state.trnMatchCallback, won: window.__won, r1: trn.bracket.length, E1: dbCache[m.p1].gameHistory, E2: dbCache[m.p2].gameHistory }; });
  eq(r.scr, 'screen-trn-overview', 'terug naar het toernooi'); eq([r.tm, r.cb, r.won], [false, null, 0], 'vlag uit, geen winscherm');
  ok(r.m.done && r.m.win, 'wedstrijd klaar met winnaar'); eq(r.m.w[0] + r.m.w[1], 3, 'legstand 2–1 in w1/w2'); eq(r.m.lt, r.m.w, 'legTotal'); eq(r.m.st, null, 'geen sets');
  eq([r.E1.length, r.E2.length], [1, 1], 'precies één entry per speler');
  for (const e of [r.E1[0], r.E2[0]]) { eq(e.gameType, '501', 'gameType'); eq(e.trn, { fmt: 'knockout', r: 2, of: 2 }, 'marker (halve finale van 2 rondes = r 2)'); eq(e.matchRules, R('bestof', 3), 'matchRules'); eq(e.matchFormat, 'BO3', 'matchFormat'); eq(e.legResult.split('–').map(Number).reduce((a, c) => a + c), 3, 'legResult'); ok(e.detailedStats, 'detailedStats'); ok(e.legBreakdown && e.legBreakdown.length === 3, '3 legs in legBreakdown'); eq(e.setResult, undefined, 'geen setResult'); }
  eq([r.E1[0].won, r.E2[0].won].sort(), [false, true], 'één winnaar'); await f.close();
});
await S.t('setwedstrijd (Sets FT2 · Legs FT1): w1/w2 = sets, legTotal = alle legs, entry met setResult en Sets-label; marker finale r 1', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('firstto', 1, 'firstto', 2)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); });
  await f.p.evaluate(() => { const w = state.players.indexOf(trn.currentMatch.p1); state.scores[w] = 40; endGame501(state.players[w]); state.scores[w] = 40; endGame501(state.players[w]); }); await wait(200);
  const r = await f.p.evaluate(() => { const m = trn.bracket[0][0]; return { m, E: dbCache[m.p1].gameHistory[0], L: dbCache[m.p2].gameHistory[0], scr: _curScreen, n: trn.bracket.length }; });
  eq([r.m.w1, r.m.w2, r.m.legTotal, r.m.setTotal, r.m.winner], [2, 0, [2, 0], [2, 0], r.m.p1], 'resultaat'); eq(r.scr, 'screen-trn-overview', 'overzicht'); eq(r.n, 1, 'finale is de laatste ronde');
  eq([r.E.setResult, r.E.legResult, r.E.matchFormat, r.E.trn], ['2–0', '2–0', 'Sets FT2 · Legs FT1', { fmt: 'knockout', r: 1, of: 1 }], 'entry winnaar'); eq(r.L.won, false, 'verliezer'); eq(r.L.setResult, '2–0', 'verliezer: zelfde uitslag, speler-1-eerst'); await f.close();
});
await S.t('echte invoerroute, single out: laatste worp → "Potje afronden?" → Afronden → resultaat in de bracket; Ongedaan zet de stand terug zonder iets op te slaan', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('bestof', 1)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); }); await wait(300);
  const sub = () => f.p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); });
  await sub(); await f.p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 6000 });
  eq(await f.p.evaluate(() => [trn.bracket[0][0].done, dbCache.Tom.gameHistory.length]), [false, 0], 'vóór bevestigen niets opgeslagen');
  // Ongedaan: stand van vóór de laatste worp terug, toernooiwedstrijd nog open en nog steeds aan het toernooi gekoppeld
  await f.p.evaluate(() => document.getElementById('fin-undo').click()); await wait(700);
  const u = await f.p.evaluate(() => ({ full: state.trnFull, tm: state.trnMode, cb: !!state.trnMatchCallback, same: trn.currentMatch === trn.bracket[0][0], done: trn.bracket[0][0].done, sc: state.scores.slice(), t: dbCache.Tom.gameHistory.length, gate: !!document.getElementById('fin-ov') }));
  eq([u.full, u.tm, u.cb, u.same, u.done, u.t], [true, true, true, true, false, 0], 'na Ongedaan: nog dezelfde open toernooiwedstrijd, niets opgeslagen'); ok(u.sc.every(x => x === 501), 'beginstand terug: ' + u.sc);
  await sub(); await f.p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 6000 });
  await f.p.evaluate(() => document.getElementById('fin-ok').click()); await wait(500);
  const r = await f.p.evaluate(() => ({ done: trn.bracket[0][0].done, scr: _curScreen, t: dbCache.Tom.gameHistory.length, h: dbCache.Henk.gameHistory.length, ch: !!document.querySelector('.trn-champ') }));
  eq([r.done, r.scr, r.t, r.h, r.ch], [true, 'screen-trn-overview', 1, 1, true], 'afgerond, kampioen getoond'); await f.close();
});
await S.t('double out werkt als bij gewone X01: dubbelvraag verschijnt, gekozen dubbel naar doubleStats, daarna pas de wedstrijduitslag', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('bestof', 1)), 1, true);
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); });
  await f.p.evaluate(() => { state.scores[0] = 40; endGame501(state.players[0]); });
  eq(await f.p.evaluate(() => [getComputedStyle(document.getElementById('double-modal')).display !== 'none', trn.bracket[0][0].done]), [true, false], 'dubbelvraag open, wedstrijd nog niet klaar');
  await f.p.evaluate(() => onDoubleSelected('D20')); await wait(300);
  const r = await f.p.evaluate(() => { const m = trn.bracket[0][0]; const w = m.winner; return { done: m.done, w, ds: dbCache[w].doubleStats || null, scr: _curScreen }; });
  ok(r.done && r.w, 'klaar'); eq(r.ds && r.ds.D20, 1, 'doubleStats D20'); eq(r.scr, 'screen-trn-overview', 'overzicht'); await f.close();
});
await S.t('Stop midden in een wedstrijd: terug naar het overzicht, wedstrijd blijft open (0–0), niets opgeslagen, opnieuw te spelen', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 3), R('bestof', 3), R('bestof', 3), R('bestof', 3)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); state.scores[0] = 40; endGame501(state.players[0]); });
  await f.p.evaluate(() => confirmEndGame()); await f.p.waitForSelector('.ask-ov'); await f.p.evaluate(() => document.querySelector('.ask-ov .ask-ok, .ask-ov .btn-danger, .ask-ov button:last-child').click()); await wait(300);
  const r = await f.p.evaluate(() => { const m = trn.bracket[0][0]; return { done: m.done, w: [m.w1, m.w2], scr: _curScreen, t: dbCache.Tom.gameHistory.length, h: dbCache.Henk.gameHistory.length, tm: state.trnMode }; });
  eq(r, { done: false, w: [0, 0], scr: 'screen-trn-overview', t: 0, h: 0, tm: false }, 'staat'); await f.close();
});
await S.t('hervatten midden in een nieuwe wedstrijd (1 leg gespeeld): trnFull, rules en voortgang terug, callback aan de échte bracket-wedstrijd, afronden werkt', async () => {
  const f = await fresh(); await start(f.p, ['Tom', 'Henk'], BLK(R('bestof', 3), R('bestof', 3), R('bestof', 3), R('firstto', 2)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); state.scores[0] = 40; endGame501(state.players[0]); });
  await wait(1500);
  const snap = await f.p.evaluate(() => JSON.stringify(_liveSnapshot()));
  await f.p.evaluate(() => { showScreen('screen-home'); }); // sluit alles af zoals een herstart
  await f.p.evaluate(s => { _liveResume(JSON.parse(s), true); }, snap); await wait(400);
  const r = await f.p.evaluate(() => ({ full: state.trnFull, tm: state.trnMode, rules: state.rules, lw: state.legTotal.slice(), cb: !!state.trnMatchCallback, same: trn.currentMatch === trn.bracket[0][0] }));
  eq([r.full, r.tm, r.cb, r.same], [true, true, true, true], 'toestand'); eq(r.rules, R('firstto', 2), 'rules'); eq(r.lw.reduce((a, c) => a + c, 0), 1, 'voortgang behouden');
  await f.p.evaluate(() => { const w = state.legTotal.indexOf(1); state.scores[w] = 40; endGame501(state.players[w]); }); await wait(300);
  const e = await f.p.evaluate(() => ({ m: trn.bracket[0][0], scr: _curScreen, t: dbCache.Tom.gameHistory.length })); ok(e.m.done && e.m.winner, 'wedstrijd klaar na hervatten'); eq([e.scr, e.t], ['screen-trn-overview', 1], 'overzicht en opslag'); await f.close();
});
await S.t('oude lopende toernooien blijven leg voor leg: wedstrijd zonder rules en toernooi zonder koRules — start, legteller, callback per leg, hervatten (snapshot zonder trnFull)', async () => {
  const f = await fresh();
  await f.p.evaluate(() => {
    trn = { format: 'knockout', doubleOut: false, bestOf: 3, players: ['Tom', 'Henk'], bracket: [[{ p1: 'Tom', p2: 'Henk', w1: 0, w2: 0, winner: null, done: false }]], gameScore: 501, phase: 'group', rrPhase: 'rr', rrPlayoffMatches: [] };
    const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0);
  });
  const a = await f.p.evaluate(() => ({ full: state.trnFull, bar: document.getElementById('trn-leg-bar').textContent, rules: state.rules.legs, tot: _koTotal() }));
  eq(a.full, false, 'legacy'); ok(/LEG 1 VAN 3/.test(a.bar), 'oude legbalk: ' + a.bar); eq(a.tot, 1, 'ronde-totaal ook uit een oud toernooi af te leiden');
  // snapshot zoals v254 hem schreef: zonder trnFull
  const snap = await f.p.evaluate(() => { const s = _liveSnapshot(); delete s.state.trnFull; return JSON.stringify(s); });
  await f.p.evaluate(() => showScreen('screen-home')); await f.p.evaluate(s => { _liveResume(JSON.parse(s), true); }, snap); await wait(400);
  eq(await f.p.evaluate(() => [state.trnMode, !!state.trnFull, !!state.trnMatchCallback, trn.currentMatch === trn.bracket[0][0]]), [true, false, true, true], 'hervat als oud');
  await f.p.evaluate(() => { state.scores[0] = 40; endGame501(state.players[0]); }); await wait(300);
  const r = await f.p.evaluate(() => { const m = trn.bracket[0][0]; return { w: [m.w1, m.w2], done: m.done, scr: _curScreen, n: dbCache.Tom.gameHistory.length, gt: dbCache.Tom.gameHistory[0] && dbCache.Tom.gameHistory[0].gameType }; });
  eq([r.w[0] + r.w[1], r.done, r.scr], [1, false, 'screen-trn-overview'], 'één leg geteld, wedstrijd nog open');
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); state.scores[0] = 40; endGame501(state.players[0]); }); await wait(300);
  const q = await f.p.evaluate(() => ({ done: trn.bracket[0][0].done, gt: dbCache.Tom.gameHistory[0].gameType, mr: dbCache.Tom.gameHistory[0].matchRules || null, tr: dbCache.Tom.gameHistory[0].trn || null }));
  eq([q.done, q.gt, q.mr, q.tr], [true, 'trn-501', null, null], 'oude registratie: trn-501 zonder nieuwe velden'); await f.close();
});
await S.t('oud toernooi dat doorbouwt (geen koRules): nieuwe rondes krijgen geen regels, rondenamen kloppen', async () => {
  const f = await fresh();
  const r = await f.p.evaluate(() => {
    trn = { format: 'knockout', doubleOut: false, bestOf: 3, players: [], bracket: [[{ p1: 'A1', p2: 'A2', w1: 2, w2: 0, winner: 'A1', done: true }, { p1: 'A3', p2: 'A4', w1: 0, w2: 2, winner: 'A4', done: true }]], gameScore: 501 };
    advanceKnockout(); return { n: trn.bracket.length, rules: trn.bracket.flat().some(m => m.rules), names: trn.bracket.map((r, i) => koRoundName(i, _koTotal())) };
  });
  eq(r, { n: 2, rules: false, names: ['Halve finale', 'Finale'] }, 'oud toernooi'); await f.close();
});
await S.t('bron: oude legcallback alleen voor het oude model; nieuwe velden alleen aanvullend; round robin/groep roepen _koMatch niet aan', async () => {
  ok(/function endGame501[\s\S]{0,400}_trnIsLegacy\(\)&&state\.trnMatchCallback/.test(SRC), 'endGame501 gate');
  ok(/function _x01MatchEnds\(wi\)\{\s*if\(_trnIsLegacy\(\)/.test(SRC), '_x01MatchEnds gate');
  ok(!/state\.trnMode&&trn\.currentMatch\)\{\s*var m=trn\.currentMatch;\s*legBar/.test(SRC), 'legbalk niet meer op trnMode alleen');
  ok(/if\(data\.trn\)entry\.trn=data\.trn;/.test(SRC), 'updatePlayerStat neemt marker over');
  eq((SRC.match(/_koMatch\(/g) || []).length, 3, '_koMatch: definitie + build + advance');
});
const rc = S.done(); await b.close(); process.exit(rc);
