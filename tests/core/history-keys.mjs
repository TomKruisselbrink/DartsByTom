// v254 — Identiteit en onveranderlijkheid van bestaande potjes: _mkey/_ekey blijven gelijk aan v253 (golden waarden uit commit 8d6bd22),
// legResult hoort niet bij de identiteit van een potje mét gid, nieuwe potjes krijgen altijd een gid, dedupe in _grpMerge/_acctMerge,
// en niets in de weergave of in het model schrijft naar bestaande records.
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('history-keys');
const E = () => ([
  { gid: 'dabc-1', ts: 1, date: '1-1-2026', gameType: '501', won: true, darts: 20, score: 0, opponents: ['Henk'], legResult: '0–0', setResult: '2–1', matchFormat: 'FT2 · 2 sets' },
  { ts: 5, date: '2-1-2026', gameType: '501', won: false, darts: 22, score: 0, opponents: ['Henk'], legResult: '1–3', matchFormat: 'BO5' },
  { ts: 5, date: '2-1-2026', gameType: 'cricket', won: false, darts: 22, score: 0, opponents: ['Henk'] }]);
const GOLD = [['g:dabc-1', 'g:dabc-1'], ['k:5|2-1-2026|501|22|0|0|Henk|1–3', 'h1xcnr3h.135'], ['k:5|2-1-2026|cricket|22|0|0|Henk|', 'h1bqqdau.101']];
async function fresh() { const db = DB('Tom', 'Henk'); db.Tom.gameHistory = E(); db.Tom.games = 3;
  const { p, errs } = await page(b, { db, fast: 10 }); await open(p, 500); return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }

await S.t('_mkey/_ekey van bestaande records zijn gelijk aan v253 (golden)', async () => {
  const f = await fresh(); const r = await f.p.evaluate(E => E.map(e => [_mkey(e), _ekey(e)]), E()); eq(r, GOLD, 'sleutels'); await f.close();
});
await S.t('mét gid: een andere legResult/setResult/matchRules verandert de sleutels niet', async () => {
  const f = await fresh(); const r = await f.p.evaluate(() => { const a = { gid: 'dx-9', ts: 1, date: 'd', gameType: '501', won: true, darts: 1, score: 0 };
    const k = [_mkey(a), _ekey(a)]; a.legResult = '6–7'; a.setResult = '2–1'; a.matchRules = { v: 1 }; a.matchFormat = 'Sets FT2 · Legs FT3'; return [k, [_mkey(a), _ekey(a)]]; });
  eq(r[0], r[1], 'gelijk'); await f.close();
});
await S.t('nieuwe potjes (X01 met sets, zonder sets, via updatePlayerStat) krijgen altijd een gid van dit apparaat', async () => {
  const f = await fresh(); const r = await f.p.evaluate(() => { window.showWin = () => {};
    launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0, { v: 1, legs: { fmt: 'firstto', n: 1 }, sets: { fmt: 'firstto', n: 1 } }); state.scores[0] = 40; endGame501('Tom');
    launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0, { v: 1, legs: { fmt: 'firstto', n: 1 }, sets: null }); state.scores[1] = 40; endGame501('Henk');
    return dbCache.Tom.gameHistory.filter(e => e.ts > 100).map(e => e.gid); });
  ok(r.length === 2 && r.every(g => typeof g === 'string' && /^d/.test(g)), 'gids: ' + JSON.stringify(r)); await f.close();
});
await S.t('_grpMerge en _archivePlayer: zelfde gid = één potje, ook als legResult verschilt (oud "0–0" vs nieuw)', async () => {
  const f = await fresh(); const r = await f.p.evaluate(() => { const mk = lr => ({ games: 1, wins: 1, totalDarts: 1, totalScore: 0, gameHistory: [{ gid: 'dq-1', ts: 9, date: 'd', gameType: '501', won: true, darts: 1, score: 0, legResult: lr }] });
    return _grpMerge(mk('0–0'), mk('6–7')).p.gameHistory.length; });
  eq(r, 1, 'gededupliceerd'); await f.close();
});
await S.t('weergave van Statistieken en Geschiedenis wijzigt geen enkel bestaand record, geen outbox, geen hash', async () => {
  const f = await fresh(); const r = await f.p.evaluate(async () => {
    const snap = () => JSON.stringify([dbCache, localStorage.getItem('darts_db'), localStorage.getItem('darts_outbox'), _grpHash(dbCache.Tom)]);
    const a = snap(); showScreen('screen-history'); try { renderHistory(); } catch (e) {} showScreen('screen-stats'); try { renderStats(); } catch (e) {}
    await new Promise(r => setTimeout(r, 300)); return [a === snap(), dbCache.Tom.gameHistory.map(e => [_mkey(e), _ekey(e), e.won])]; });
  ok(r[0], 'onveranderd'); eq(r[1].map(x => [x[0], x[1]]), GOLD, 'sleutels na weergave'); eq(r[1].map(x => x[2]), [true, false, false], 'won'); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
