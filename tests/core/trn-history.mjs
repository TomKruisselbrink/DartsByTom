// Stap 2 fase C — toernooiwedstrijden in Geschiedenis: herkenning, labels (NL/EN), Set n · Leg m, filter met behoud van de
// originele index (verwijderen!), Toon meer, vriendenweergave en "weergave schrijft nooit naar een record".
import { browser, page, open, suite, eq, ok, wait } from './h.mjs';
const b = await browser(); const S = suite('trn-history');

const DS = (avg, turns) => ({ avg3: avg, avg1: Math.round(avg / 3 * 100) / 100, turns, count180: 1, count160: 0, count140: 0, count120: 0, count100: 0, count80: 0, count60: 0, count0: 0, highTurn: 140, highFinish: 80, checkoutAttempts: 4, checkoutHits: 2, checkoutPct: 50 });
const LEG = (n, w, set) => ({ legNum: n, winner: w, ...(set ? { set } : {}), playerStats: { Tom: { avg: 60, darts: 17 }, Henk: { avg: 50, darts: 19 } } });
let T = 1765360000000; const G = (gid, o) => ({ gid, ts: (T -= 600000), date: '10-12-2026', gameType: '501', won: true, darts: 20, score: 0, opponents: ['Henk'], ...o });
const FIX = () => { T = 1765360000000; return [
  G('f1', { trn: { fmt: 'knockout', r: 1, of: 3 }, detailedStats: DS(60, 20), legResult: '2–1', matchFormat: 'Best of 3', matchRules: { v: 1, legs: { fmt: 'bestof', n: 3 }, sets: null }, legBreakdown: [LEG(1, 'Tom'), LEG(2, 'Henk'), LEG(3, 'Tom')] }),
  G('p1', { detailedStats: DS(50, 18), legResult: '2–0', matchFormat: 'Best of 3' }),
  G('s1', { gameType: '301', won: false, trn: { fmt: 'knockout', r: 2, of: 3 }, detailedStats: DS(40, 24), setResult: '1–2', legResult: '5–6', matchFormat: 'Sets FT2 · Legs FT2', matchRules: { v: 1, legs: { fmt: 'firstto', n: 2 }, sets: { fmt: 'firstto', n: 2 } }, legBreakdown: [LEG(1, 'Tom', 1), LEG(2, 'Tom', 1), LEG(3, 'Henk', 2), LEG(4, 'Henk', 2), LEG(5, 'Henk', 3), LEG(6, 'Tom', 3)] }),
  G('o1', { gameType: 'trn-501', won: false, darts: 22 }),
  G('n1', { trn: { fmt: 'knockout', r: null, of: null }, detailedStats: DS(55, 20) }),
  G('e1', { won: false, trn: { fmt: 'knockout', r: 4, of: 4 }, detailedStats: DS(45, 22) }),
  G('x1', { detailedStats: DS(52, 19) }),
]; };
const mk = (hist, extra = {}) => ({ Tom: { games: hist.length, wins: hist.filter(g => g.won).length, totalDarts: 0, totalScore: 0, gameHistory: hist }, Henk: { games: 0, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: [] }, ...extra });
async function fresh(db, lang) { const { p, errs } = await page(b, { db, fast: 10, ls: lang ? { lang } : undefined }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const hist = async p => { await p.evaluate(() => { historySelectedPlayer = 'Tom'; _histLimit = 30; _histFilter = 'alle'; showScreen('screen-history'); renderHistory(); }); await wait(250); };
const titles = p => p.evaluate(() => [...document.querySelectorAll('#history-content .fade-in div[style*="font-size:15px;font-weight:800"]')].map(e => e.textContent.trim()));
const yes = p => p.evaluate(() => { const y = document.querySelector('.ask-yes'); if (!y) throw new Error('geen bevestigingsvenster'); y.click(); });

await S.t('herkenning: trn-object of gameType trn-501; ronde alleen als r/of geldig zijn; geen verzonnen ronde', async () => {
  const f = await fresh(mk(FIX()));
  const r = await f.p.evaluate(() => ({
    e: [{ trn: { r: 1, of: 1 } }, { gameType: 'trn-501' }, { gameType: '501' }, { trn: [] }, { trn: 'x' }, {}, null].map(g => _trnEntry(g)),
    n: [{ trn: { r: 1, of: 3 } }, { trn: { r: 2, of: 3 } }, { trn: { r: 3, of: 3 } }, { trn: { r: 4, of: 4 } }, { trn: { r: 0, of: 3 } }, { trn: { r: 5, of: 4 } }, { trn: { r: '1', of: 3 } }, { trn: { r: 1.5, of: 3 } }, { trn: { r: null, of: null } }, { gameType: 'trn-501' }, { trn: { r: 1 } }].map(g => _trnRoundName(g)),
  }));
  eq(r.e, [true, true, false, false, false, false, false], 'herkenning');
  eq(r.n, ['Finale', 'Halve finale', 'Kwartfinale', 'Ronde 1', '', '', '', '', '', '', ''], 'rondenamen');
  await f.close();
});
await S.t('Set n · Leg m alleen bij betrouwbare setnummers (gehele, niet-dalende getallen op elke leg)', async () => {
  const f = await fresh(mk(FIX()));
  const r = await f.p.evaluate(() => [
    _legLabel([{ set: 1 }, { set: 1 }, { set: 2 }], 2), _legLabel([{ set: 1 }, { set: 2 }, { set: 1 }], 0), _legLabel([{ set: 1 }, {}, { set: 2 }], 0),
    _legLabel([{ set: 1.5 }], 0), _legLabel([{ set: 0 }], 0), _legLabel([], 0), _legLabel(null, 0), _legLabel([{ set: 2 }, { set: 2 }, { set: 3 }], 1)]);
  eq(r, ['Set 2 · Leg 1', null, null, null, null, null, null, 'Set 2 · Leg 2'], 'labels'); await f.close();
});
for (const lang of ['nl', 'en']) {
  const EXP = lang === 'nl'
    ? ['Toernooi 501 · Finale', '501', 'Toernooi 301 · Halve finale', 'Toernooi 501', 'Toernooi 501', 'Toernooi 501 · Ronde 1', '501']
    : ['Tournament 501 · Final', '501', 'Tournament 301 · Semi-final', 'Tournament 501', 'Tournament 501', 'Tournament 501 · Round 1', '501'];
  await S.t(`labels ${lang.toUpperCase()}: nieuw "Toernooi 501/301" met ronde; oud en zonder ronde alleen "Toernooi 501"; gewoon 501 ongewijzigd`, async () => {
    const f = await fresh(mk(FIX()), lang); await hist(f.p); eq(await titles(f.p), EXP, 'titels'); await f.close();
  });
  await S.t(`Set n · Leg m in de legdetails ${lang.toUpperCase()} (setwedstrijd), Leg n zonder sets`, async () => {
    const f = await fresh(mk(FIX()), lang); await hist(f.p);
    const r = await f.p.evaluate(() => [...document.querySelectorAll('#history-content .fade-in')].map(c => [...c.querySelectorAll('.leg-h span:first-child')].map(e => e.textContent.trim())));
    eq(r[0], ['Leg 1', 'Leg 2', 'Leg 3'], 'zonder sets'); eq(r[2], ['Set 1 · Leg 1', 'Set 1 · Leg 2', 'Set 2 · Leg 1', 'Set 2 · Leg 2', 'Set 3 · Leg 1', 'Set 3 · Leg 2'], 'met sets'); await f.close();
  });
  await S.t(`filter ${lang.toUpperCase()}: chips Alles/Toernooi alleen bij toernooiwedstrijden; filter toont oud én nieuw`, async () => {
    const f = await fresh(mk(FIX()), lang); await hist(f.p);
    const chips = () => f.p.evaluate(() => [...document.querySelectorAll('#history-content .lb-subrow .lb-sub')].map(e => e.textContent.trim() + (e.classList.contains('active') ? '*' : '')));
    eq(await chips(), lang === 'nl' ? ['Alle potjes*', 'Toernooi'] : ['All games*', 'Tournament'], 'chips');
    await f.p.evaluate(() => setHistoryFilter('toernooi')); await wait(250);
    eq(await titles(f.p), EXP.filter(t => /oernooi|ournament/.test(t)), 'gefilterd'); eq(await chips(), lang === 'nl' ? ['Alle potjes', 'Toernooi*'] : ['All games', 'Tournament*'], 'chips na filter');
    await f.p.evaluate(() => setHistoryFilter('alle')); await wait(250); eq((await titles(f.p)).length, 7, 'terug naar alles');
    await f.p.evaluate(() => { historySelectedPlayer = 'Henk'; renderHistory(); }); await wait(250);
    eq(await f.p.evaluate(() => document.querySelectorAll('#history-content .lb-subrow').length), 0, 'geen chips bij speler zonder toernooiwedstrijden'); await f.close();
  });
}
await S.t('speler zonder toernooiwedstrijden: Geschiedenis verandert niet (geen filterrij, labels zoals voorheen)', async () => {
  const f = await fresh(mk([G('a', { detailedStats: DS(50, 18) }), G('b', { gameType: 'cricket' })])); await hist(f.p);
  eq(await f.p.evaluate(() => document.querySelectorAll('#history-content .lb-subrow').length), 0, 'filterrij'); eq(await titles(f.p), ['501', 'Cricket'], 'titels'); await f.close();
});
await S.t('verwijderen onder een filter raakt het juiste potje (originele index, tombstone, tellers)', async () => {
  const f = await fresh(mk(FIX())); await hist(f.p);
  await f.p.evaluate(() => setHistoryFilter('toernooi')); await wait(250);
  // gefilterde lijst = f1, s1, o1, n1, e1; verwijder de derde (o1, oud trn-501): in de volledige historie staat die op index 3
  await f.p.evaluate(() => document.querySelectorAll('#history-content [onclick*="deleteMatchEntry"]')[2].click()); await wait(100);
  eq(await f.p.evaluate(() => dbCache.Tom.gameHistory.length), 7, 'nog niets weg vóór bevestigen'); await yes(f.p); await wait(200);
  const r = await f.p.evaluate(() => ({ ids: dbCache.Tom.gameHistory.map(e => e.gid), d: dbCache.Tom.deleted, g: dbCache.Tom.games }));
  eq(r.ids, ['f1', 'p1', 's1', 'n1', 'e1', 'x1'], 'alleen o1 weg'); ok((r.d || []).includes('g:o1'), 'tombstone o1'); eq(r.g, 6, 'teller −1');
  eq(await titles(f.p), ['Toernooi 501 · Finale', 'Toernooi 301 · Halve finale', 'Toernooi 501', 'Toernooi 501 · Ronde 1'], 'lijst na verwijderen nog gefilterd');
  // zonder filter: de laatste rij (x1, index 5) verwijderen
  await f.p.evaluate(() => setHistoryFilter('alle')); await wait(250);
  await f.p.evaluate(() => { const b = document.querySelectorAll('#history-content [onclick*="deleteMatchEntry"]'); b[b.length - 1].click(); }); await wait(100); await yes(f.p); await wait(200);
  eq(await f.p.evaluate(() => dbCache.Tom.gameHistory.map(e => e.gid)), ['f1', 'p1', 's1', 'n1', 'e1'], 'x1 weg'); await f.close();
});
await S.t('Toon meer klopt onder filter en zonder filter; detail-id\'s blijven uniek', async () => {
  const many = []; T = 1765360000000;
  for (let i = 0; i < 70; i++) many.push(G('m' + i, i % 2 ? { trn: { fmt: 'knockout', r: 1, of: 2 }, detailedStats: DS(50, 20) } : { detailedStats: DS(50, 20) }));
  const f = await fresh(mk(many)); await hist(f.p);
  const more = () => f.p.evaluate(() => { const b = [...document.querySelectorAll('#history-content .btn')].find(x => /Toon meer|Show more/.test(x.textContent)); return b ? b.textContent.trim() : null; });
  const cnt = () => f.p.evaluate(() => document.querySelectorAll('#history-content .fade-in').length);
  eq([await cnt(), await more()], [30, 'Toon meer (40 oudere)'], 'alles');
  await f.p.evaluate(() => setHistoryFilter('toernooi')); await wait(250);
  eq([await cnt(), await more()], [30, 'Toon meer (5 oudere)'], 'filter (35 toernooi)');
  await f.p.evaluate(() => { _histLimit += 50; renderHistory(); }); await wait(250);
  eq([await cnt(), await more()], [35, null], 'na Toon meer');
  const ids = await f.p.evaluate(() => [...document.querySelectorAll('#history-content [id^="gd-"]')].map(e => e.id).filter(i => !/-arrow$/.test(i)));
  eq(new Set(ids).size, ids.length, 'unieke detail-id\'s'); await f.close();
});
await S.t('vriendenweergave (_viewDB): labels en filter werken, verwijderknop doet niets', async () => {
  const f = await fresh(mk(FIX()));
  const r = await f.p.evaluate(async () => {
    const view = JSON.parse(JSON.stringify({ Fri: { games: 3, wins: 1, totalDarts: 0, totalScore: 0, gameHistory: dbCache.Tom.gameHistory.slice(0, 3) } }));
    const out = {}; _statsScope = 'friends';
    _withView(view, () => { historySelectedPlayer = 'Fri'; _histFilter = 'toernooi'; _renderHistoryImpl();
      out.t = [...document.querySelectorAll('#history-content .fade-in div[style*="font-size:15px;font-weight:800"]')].map(e => e.textContent.trim());
      const d = document.querySelector('#history-content [onclick*="deleteMatchEntry"]'); if (d) d.click(); });
    await new Promise(r => setTimeout(r, 150)); out.ask = !!document.querySelector('.ask-yes'); _statsScope = 'local'; _histFilter = 'alle';
    out.len = dbCache.Tom.gameHistory.length; return out; });
  eq(r.t, ['Toernooi 501 · Finale', 'Toernooi 301 · Halve finale'], 'vriend gefilterd'); eq(r.ask, false, 'geen verwijdervenster'); eq(r.len, 7, 'eigen historie intact'); await f.close();
});
await S.t('weergave schrijft nooit: darts_db en dbCache identiek na renderen, filteren en openen van details', async () => {
  const f = await fresh(mk(FIX()), 'en'); await hist(f.p);
  const snap = () => f.p.evaluate(() => ({ ls: localStorage.getItem('darts_db'), mem: JSON.stringify(dbCache), keys: Object.keys(localStorage).sort().join() }));
  const a = await snap();
  await f.p.evaluate(() => { setHistoryFilter('toernooi'); document.querySelectorAll('#history-content [onclick*="toggleHistoryDetail"]').forEach(e => e.click()); setHistoryFilter('alle'); showScreen('screen-stats'); renderStats(); setStatsFilter('Tom', 'toernooi'); setStatsFilter('Tom', 'alle'); }); await wait(300);
  eq(await snap(), a, 'geen wijziging'); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
