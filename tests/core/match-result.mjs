// v254 — Uitslag in Statistieken/Geschiedenis (_resText): regels 1–6, eigen score eerst, 0–0 alleen voor afgeronde uitslagen,
// oude setrecords zonder betrouwbaar setResult tonen niets, en de weergave schrijft nooit naar een record.
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('match-result');
async function fresh(db = DB('Tom', 'Henk')) { const { p, errs } = await page(b, { db, fast: 10 }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const T = (p, g) => p.evaluate(g => _resText(g), g);
const base = { gameType: '501', won: true, opponents: ['Henk'] };
const RSETS = { v: 1, legs: { fmt: 'firstto', n: 3 }, sets: { fmt: 'firstto', n: 2 } };

await S.t('F1 nieuwe setwedstrijd 6–7 legs, sets 2–1: winnaar én verliezer, eigen score eerst, setwinnaar met minder totaal-legs', async () => {
  const f = await fresh();
  eq(await T(f.p, { ...base, won: true, setResult: '2–1', legResult: '6–7', matchRules: RSETS, matchFormat: 'Sets FT2 · Legs FT3' }), 'Sets 2–1 · Legs totaal 6–7', 'winnaar');
  eq(await T(f.p, { ...base, won: false, setResult: '2–1', legResult: '6–7', matchRules: RSETS, matchFormat: 'Sets FT2 · Legs FT3' }), 'Sets 1–2 · Legs totaal 7–6', 'verliezer');
  eq(await T(f.p, { ...base, won: true, setResult: '1–2', legResult: '7–6', matchRules: RSETS }), 'Sets 2–1 · Legs totaal 6–7', 'winnaar op tweede plek in de string'); await f.close();
});
await S.t('F2 oude setwedstrijd met geldig setResult en legResult "0–0": alleen Sets', async () => {
  const f = await fresh(); eq(await T(f.p, { ...base, setResult: '2–1', legResult: '0–0', matchFormat: 'FT2 · 2 sets' }), 'Sets 2–1', 'oud'); await f.close();
});
await S.t('F3 oude setwedstrijd zonder setResult en legResult 0–0: geen uitslag', async () => {
  const f = await fresh(); eq(await T(f.p, { ...base, legResult: '0–0', matchFormat: 'FT1 · 2 sets' }), '', 'leeg'); await f.close();
});
await S.t('F4 oude setwedstrijd zonder setResult maar met legResult ≠ 0–0: óók geen uitslag (geen schatting)', async () => {
  const f = await fresh(); eq(await T(f.p, { ...base, legResult: '3–1', matchFormat: 'FT3 · 2 sets' }), '', 'leeg'); await f.close();
});
await S.t('F5 gewone wedstrijd 1–3: winnaar "Legs 3–1", verliezer "Legs 1–3" (idempotent bij reeds eigen-eerst)', async () => {
  const f = await fresh();
  eq(await T(f.p, { ...base, won: true, legResult: '1–3', matchFormat: 'FT3' }), 'Legs 3–1', 'winnaar'); eq(await T(f.p, { ...base, won: true, legResult: '3–1' }), 'Legs 3–1', 'idem');
  eq(await T(f.p, { ...base, won: false, legResult: '1–3' }), 'Legs 1–3', 'verliezer'); eq(await T(f.p, { ...base, won: false, legResult: '3–1' }), 'Legs 1–3', 'verliezer gedraaid'); await f.close();
});
await S.t('F6 0–0 zonder setbewijs: geen uitslag; ontbrekend en rommel ook niet', async () => {
  const f = await fresh();
  for (const g of [{ ...base, legResult: '0–0' }, { ...base }, { ...base, legResult: 'abc' }, { ...base, legResult: '2-1' }, { ...base, legResult: '' }, { ...base, legResult: 5 }, { ...base, legResult: '1–2–' }, { ...base, legResult: '<b>1–2</b>' }])
    eq(await T(f.p, g), '', JSON.stringify(g.legResult)); await f.close();
});
await S.t('F7 3+ spelers: tekst blijft zoals opgeslagen (geen perspectief)', async () => {
  const f = await fresh(); eq(await T(f.p, { gameType: '501', won: false, opponents: ['A', 'B'], legResult: '1–3' }), 'Legs 1–3', 'verliezer'); eq(await T(f.p, { gameType: '501', won: true, opponents: ['A', 'B'], legResult: '1–3' }), 'Legs 1–3', 'winnaar blijft zoals opgeslagen');
  eq(await T(f.p, { gameType: '501', won: true, opponents: ['A', 'B'], legResult: '1–2–3' }), 'Legs 1–2–3', 'drie getallen'); await f.close();
});
await S.t('F8 2 tegen 2: perspectief werkt met partners en 2 tegenstanders; ander structuur niet', async () => {
  const f = await fresh();
  eq(await T(f.p, { gameType: '501', won: true, partners: ['P'], opponents: ['A', 'B'], legResult: '1–3' }), 'Legs 3–1', 'team gewonnen');
  eq(await T(f.p, { gameType: '501', won: false, partners: ['P'], opponents: ['A', 'B'], legResult: '3–1' }), 'Legs 1–3', 'team verloren');
  eq(await T(f.p, { gameType: '501', won: true, partners: ['P', 'Q'], opponents: ['A'], legResult: '1–3' }), 'Legs 1–3', 'vreemde structuur ongewijzigd'); await f.close();
});
await S.t('F9 gelijke getallen, `won` ontbreekt of geen boolean: ongewijzigd', async () => {
  const f = await fresh(); eq(await T(f.p, { ...base, legResult: '2–2' }), 'Legs 2–2', 'gelijk'); eq(await T(f.p, { gameType: '501', opponents: ['H'], legResult: '1–3' }), 'Legs 1–3', 'geen won');
  eq(await T(f.p, { ...base, won: 'ja', legResult: '1–3' }), 'Legs 1–3', 'won geen boolean'); await f.close();
});
await S.t('setResult aanwezig maar ongeldig: geen uitslag (ook niet uit legResult)', async () => {
  const f = await fresh(); for (const sr of ['0–0', 'x', '2-1', 7]) eq(await T(f.p, { ...base, setResult: sr, legResult: '3–1' }), '', String(sr)); await f.close();
});
await S.t('nieuwe setwedstrijd zonder geldig legResult: alleen Sets; oud record zonder matchRules: nooit "Legs totaal"', async () => {
  const f = await fresh(); eq(await T(f.p, { ...base, setResult: '2–1', legResult: '0–0', matchRules: RSETS }), 'Sets 2–1', 'nieuw, leg 0–0'); eq(await T(f.p, { ...base, setResult: '2–1', legResult: '6–7' }), 'Sets 2–1', 'oud zonder matchRules'); await f.close();
});
await S.t('weergave in Geschiedenis: kaart toont de uitslag; oude 0–0-kaart toont geen "0–0"; geen record gewijzigd', async () => {
  const db = DB('Tom', 'Henk'); const now = Date.now(); const dd = new Date(now).toLocaleDateString('nl-NL').replace(/\//g, '-');
  const mk = (i, o) => ({ gid: 'dt-' + i, ts: now - i * 1000, date: dd, gameType: '501', won: true, darts: 20, score: 0, opponents: ['Henk'], ...o });
  db.Tom.gameHistory = [mk(1, { setResult: '2–1', legResult: '6–7', matchRules: RSETS, matchFormat: 'Sets FT2 · Legs FT3' }), mk(2, { legResult: '0–0', matchFormat: 'FT1 · 2 sets' }), mk(3, { legResult: '1–3', matchFormat: 'FT3' })]; db.Tom.games = 3;
  const f = await fresh(db);
  const r = await f.p.evaluate(async () => { const a = JSON.stringify(dbCache); showScreen('screen-history'); renderHistory(); await new Promise(r => setTimeout(r, 400));
    return { txt: document.getElementById('screen-history').innerText, same: a === JSON.stringify(dbCache) }; });
  ok(r.txt.includes('Sets 2–1 · Legs totaal 6–7'), 'nieuwe kaart: ' + r.txt.slice(0, 400)); ok(r.txt.includes('· 3–1'), 'gewone kaart gedraaid (kale uitslag, eigen score eerst)'); ok(!r.txt.includes('0–0'), 'geen 0–0 zichtbaar'); ok(r.same, 'dbCache onveranderd');
  await f.p.evaluate(() => setLang && setLang('en')).catch(() => {}); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
