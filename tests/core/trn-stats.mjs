// Stap 2 fase C — toernooiwedstrijden in Statistieken: één chip "Toernooi", filter, compact blok (wedstrijden / finales /
// titels / beste ronde), gemiddelden alleen waar detailedStats bestaat, oude records zonder ronde, en: bestaande
// statistiekuitkomsten zijn byte-gelijk aan commit 658a3d9 (fase A+B) zolang de optionele filterparameter niet gebruikt wordt.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
import { browser, page, open, suite, eq, ok, wait } from './h.mjs';
const b = await browser(); const S = suite('trn-stats');

const DS = (avg, turns) => ({ avg3: avg, avg1: Math.round(avg / 3 * 100) / 100, turns, count180: 1, count160: 0, count140: 0, count120: 0, count100: 0, count80: 0, count60: 0, count0: 0, highTurn: 140, highFinish: 80, checkoutAttempts: 4, checkoutHits: 2, checkoutPct: 50 });
const LEG = (n, w, set) => ({ legNum: n, winner: w, ...(set ? { set } : {}), start: 501, playerStats: { Tom: { avg: 60, darts: 15 + n }, Henk: { avg: 50, darts: 19 } } });
let T = 1765360000000; const G = (gid, o) => ({ gid, ts: (T -= 600000), date: '10-12-2026', gameType: '501', won: true, darts: 20, score: 0, opponents: ['Henk'], ...o });
const FIX = () => { T = 1765360000000; return [
  G('f1', { trn: { fmt: 'knockout', r: 1, of: 3 }, detailedStats: DS(60, 20), legResult: '2–1', matchFormat: 'Best of 3', legBreakdown: [LEG(1, 'Tom'), LEG(2, 'Henk'), LEG(3, 'Tom')] }),
  G('p1', { detailedStats: DS(50, 18), legResult: '2–0', matchFormat: 'Best of 3' }),
  G('s1', { gameType: '301', won: false, trn: { fmt: 'knockout', r: 2, of: 3 }, detailedStats: DS(40, 24), setResult: '1–2', legResult: '5–6', matchFormat: 'Sets FT2 · Legs FT2', matchRules: { v: 1, legs: { fmt: 'firstto', n: 2 }, sets: { fmt: 'firstto', n: 2 } }, legBreakdown: [LEG(1, 'Tom', 1), LEG(2, 'Tom', 1), LEG(3, 'Henk', 2), LEG(4, 'Henk', 2), LEG(5, 'Henk', 3), LEG(6, 'Tom', 3)] }),
  G('o1', { gameType: 'trn-501', won: false, darts: 22 }),
  G('n1', { trn: { fmt: 'knockout', r: null, of: null }, detailedStats: DS(55, 20) }),
  G('e1', { won: false, trn: { fmt: 'knockout', r: 4, of: 4 }, detailedStats: DS(45, 22) }),
  G('x1', { detailedStats: DS(52, 19) }),
]; };
const mk = (hist, extra = {}) => ({ Tom: { games: hist.length, wins: hist.filter(g => g.won).length, totalDarts: 0, totalScore: 0, gameHistory: hist }, Henk: { games: 0, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: [] }, ...extra });
async function fresh(db, lang, vp) { const { p, errs } = await page(b, { db, fast: 10, ls: lang ? { lang } : undefined, ...(vp ? { viewport: vp } : {}) }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const stats = async (p, name = 'Tom', flt = 'alle', vs) => { await p.evaluate(([n, f, v]) => { statsSelectedPlayer = n; statsGameFilter[n] = f; statsVsFilter[n] = v || 'alle'; showScreen('screen-stats'); renderStats(); }, [name, flt, vs]); await wait(250); };
const chips = p => p.evaluate(() => { const r = document.querySelector('#stats-content .card .lb-subrow'); return r ? [...r.querySelectorAll('.lb-sub')].map(e => e.textContent.trim() + (e.classList.contains('active') ? '*' : '')) : []; });
const summary = p => p.evaluate(() => [...document.querySelectorAll('#stats-content .metrics .metric')].map(e => e.innerText.replace(/\s+/g, ' ').trim()));
const block = p => p.evaluate(() => { const e = document.getElementById('st-trn-block'); return e ? [...e.children].map(t => t.innerText.replace(/\s+/g, ' ').trim()) : null; });
const notes = p => p.evaluate(() => [...document.querySelectorAll('#stats-content .st-trn-note')].map(e => e.textContent.trim()));
const heading = p => p.evaluate(() => { const e = [...document.querySelectorAll('#stats-content div')].find(d => /wedstr\.|games$|matches$/.test(d.textContent) && /^(501\/301|Toernooi|Tournament) — /.test(d.textContent.trim()) && !d.children.length); return e ? e.textContent.trim() : null; });

await S.t('één chip "Toernooi" (oud én nieuw); de aparte chip "Toernooi 501" vervalt; 501/301 blijven bestaan', async () => {
  const f = await fresh(mk(FIX())); await stats(f.p);
  eq(await chips(f.p), ['Alle spellen*', '501', 'Toernooi', '301'], 'chips'); await f.close();
});
await S.t('chip EN: "Tournament"', async () => {
  const f = await fresh(mk(FIX()), 'en'); await stats(f.p);
  eq(await chips(f.p), ['All games*', '501', 'Tournament', '301'], 'chips'); await f.close();
});
await S.t('alleen oude trn-501-potjes: toch één chip "Toernooi"; geen chip bij speler zonder toernooiwedstrijden', async () => {
  const f = await fresh(mk([G('o1', { gameType: 'trn-501' }), G('o2', { gameType: 'trn-501', won: false })])); await stats(f.p);
  eq(await chips(f.p), ['Alle spellen*', 'Toernooi'], 'oud'); await stats(f.p, 'Henk'); eq(await chips(f.p), ['Alle spellen*'], 'Henk');
  await f.p.evaluate(() => { statsGameFilter.Henk = 'toernooi'; }); await stats(f.p, 'Henk', 'toernooi'); eq(await chips(f.p), ['Alle spellen*'], 'filter zonder toernooi valt terug op alle'); await f.close();
});
for (const lang of ['nl', 'en']) await S.t(`filter Toernooi ${lang.toUpperCase()}: tellers, blok (wedstrijden/finales/titels/beste ronde), notities, gemiddelden alleen van wedstrijden met detailedStats`, async () => {
  const nl = lang === 'nl'; const f = await fresh(mk(FIX()), lang); await stats(f.p, 'Tom', 'toernooi');
  eq(await summary(f.p), nl ? ['5 Gespeeld', '2 Gewonnen', '3 Verloren', '40% Win %'] : ['5 Played', '2 Won', '3 Lost', '40% Win %'], 'tellers');
  eq(await block(f.p), nl ? ['5 Wedstrijden', '1 Finale', '1 Titel', 'Finale Beste ronde'] : ['5 Matches', '1 Final', '1 Title', 'Final Best round'], 'blok');
  eq(await notes(f.p), nl ? ['Ronde onbekend bij 2 wedstrijden', 'Geen gemiddelden bij 1 wedstrijd'] : ['Round unknown for 2 matches', 'No averages for 1 match'], 'notities');
  eq(await heading(f.p), nl ? 'Toernooi — 4 wedstr.' : 'Tournament — 4 games', 'kop gemiddelden');
  const a = await f.p.evaluate(() => { const n = calcPlayerAvgStats('Tom', g => _trnEntry(g)); return [n.avg3, n.gamesX01, n.turns, n.count180]; });
  eq(a, [49.4, 4, 86, 4], 'gemiddelde alleen toernooi (4250/86)');
  const rows = await f.p.evaluate(() => [...document.querySelectorAll('#stats-content span[style*="font-size:13px;font-weight:600"]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  eq(rows, nl ? ['Toernooi 501 · Finale', 'Toernooi 301 · Halve finale', 'Toernooi 501', 'Toernooi 501', 'Toernooi 501 · Ronde 1'] : ['Tournament 501 · Final', 'Tournament 301 · Semi-final', 'Tournament 501', 'Tournament 501', 'Tournament 501 · Round 1'], 'rijlabels'); await f.close();
});
for (const lang of ['nl', 'en']) await S.t(`blok: enkelvoud bij 1, meervoud bij 0 en 2 (${lang.toUpperCase()})`, async () => {
  const nl = lang === 'nl'; const fin = (id, won) => G(id, { won, trn: { fmt: 'knockout', r: 1, of: 2 }, detailedStats: DS(50, 20) });
  const f = await fresh(mk([fin('a', true)]), lang); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), nl ? ['1 Wedstrijd', '1 Finale', '1 Titel', 'Finale Beste ronde'] : ['1 Match', '1 Final', '1 Title', 'Final Best round'], '1');
  await f.p.evaluate(() => { dbCache.Tom.gameHistory = dbCache.Tom.gameHistory.concat([JSON.parse(JSON.stringify(dbCache.Tom.gameHistory[0]))]); dbCache.Tom.gameHistory[1].gid = 'b'; dbCache.Tom.gameHistory[1].ts = 2; }); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), nl ? ['2 Wedstrijden', '2 Finales', '2 Titels', 'Finale Beste ronde'] : ['2 Matches', '2 Finals', '2 Titles', 'Final Best round'], '2');
  await f.p.evaluate(() => { dbCache.Tom.gameHistory.forEach(g => { g.won = false; }); }); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), nl ? ['2 Wedstrijden', '2 Finales', '0 Titels', 'Finale Beste ronde'] : ['2 Matches', '2 Finals', '0 Titles', 'Final Best round'], '0 titels'); await f.close();
});
await S.t('blok: verloren finale = finale maar geen titel; alleen halve finale = beste ronde Halve finale; ronde-onbekend toont alleen Wedstrijden', async () => {
  const f = await fresh(mk([G('a', { won: false, trn: { fmt: 'knockout', r: 1, of: 2 }, detailedStats: DS(50, 20) }), G('b', { trn: { fmt: 'knockout', r: 2, of: 2 }, detailedStats: DS(50, 20) })])); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), ['2 Wedstrijden', '1 Finale', '0 Titels', 'Finale Beste ronde'], 'verloren finale');
  await f.p.evaluate(() => { dbCache.Tom.gameHistory = dbCache.Tom.gameHistory.slice(1); }); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), ['1 Wedstrijd', '0 Finales', '0 Titels', 'Halve finale Beste ronde'], 'halve finale');
  await f.p.evaluate(() => { dbCache.Tom.gameHistory = [{ gid: 'z', ts: 1, date: '1-1-2026', gameType: 'trn-501', won: true, opponents: ['Henk'] }, { gid: 'y', ts: 2, date: '1-1-2026', gameType: '501', won: true, trn: { fmt: 'knockout', r: null, of: null } }]; }); await stats(f.p, 'Tom', 'toernooi');
  eq(await block(f.p), ['2 Wedstrijden'], 'alleen aantal'); eq(await notes(f.p), ['Ronde onbekend bij 2 wedstrijden', 'Geen gemiddelden bij 2 wedstrijden'], 'notities'); eq(await heading(f.p), null, 'geen gemiddeldeblok'); await f.close();
});
await S.t('oude trn-501 zonder detailedStats wordt niet als gemiddelde voorgesteld; alleen oude potjes: geen gemiddeldeblok, wel tellers', async () => {
  const f = await fresh(mk([G('o1', { gameType: 'trn-501' }), G('o2', { gameType: 'trn-501', won: false })])); await stats(f.p, 'Tom', 'toernooi');
  eq(await summary(f.p), ['2 Gespeeld', '1 Gewonnen', '1 Verloren', '50% Win %'], 'tellers');
  eq(await f.p.evaluate(() => document.querySelectorAll('#stats-content .dv:not(#st-trn-block .dv)').length), 0, 'geen gemiddeldetegels'); eq(await block(f.p), ['2 Wedstrijden'], 'blok'); await f.close();
});
await S.t('tegenstanderfilter werkt mee in de toernooichip (tellers, blok, gemiddelde)', async () => {
  const h = [G('a', { trn: { fmt: 'knockout', r: 1, of: 2 }, detailedStats: DS(70, 20), opponents: ['Piet'] }), G('b', { trn: { fmt: 'knockout', r: 2, of: 2 }, detailedStats: DS(50, 20) }), G('c', { detailedStats: DS(30, 20), opponents: ['Piet'] })];
  const f = await fresh(mk(h)); await stats(f.p, 'Tom', 'toernooi', 'Piet');
  eq(await summary(f.p), ['1 Gespeeld', '1 Gewonnen', '0 Verloren', '100% Win %'], 'tellers'); eq((await block(f.p))[0], '1 Wedstrijd', 'blok');
  eq(await f.p.evaluate(() => [...document.querySelectorAll('#stats-content .dv:not(#st-trn-block .dv)')].map(e => e.textContent)[0]), '70', '3-pijl gem. alleen die ene wedstrijd'); await f.close();
});
await S.t('overige filters (501, 301, alle): tellers en gemiddeldetegels identiek aan commit 658a3d9; formules byte-gelijk', async () => {
  let ref = process.env.REF;
  if (!ref) { try { ref = fs.mkdtempSync(path.join(os.tmpdir(), 'ref658-')); fs.writeFileSync(path.join(ref, 'index.html'), execFileSync('git', ['show', '658a3d9:index.html'], { cwd: path.resolve(import.meta.dirname, '../..'), maxBuffer: 64e6 })); } catch (e) { ref = null; } }
  if (!ref) { console.log('  (referentiecommit 658a3d9 niet beschikbaar: vergelijking met de referentie overgeslagen)'); return; }
  const DBS = [mk(FIX()), mk([G('q', { detailedStats: DS(48, 20) })])];
  const run = async root => { const out = [];
    for (const db of DBS) { const { p, errs } = await page(b, { db, fast: 10 });
      if (root) { await p.unroute('http://app.test/**'); await p.route('http://app.test/**', r => { const f = new URL(r.request().url()).pathname.slice(1) || 'index.html'; const fp = path.join(root, f); if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(fp), contentType: 'text/html' }); }); }
      await open(p, 500);
      out.push(await p.evaluate(() => { const r = { f: JSON.stringify(['Tom', 'Henk'].map(n => calcPlayerAvgStats(n))), l: JSON.stringify([bestLeg('Tom', 501), bestLeg('Tom', 301)]), rec: buildPersonalRecords('Tom').replace(/<div class="(st-basis|rec-co-n)"[^>]*>.*?<\/div>/g, ''), g: (buildAvgGraph('Tom').match(/<svg viewBox.*?<\/svg>/) || [''])[0], d: buildDoubleStats('Tom'), v: [] };
        ['alle', '501', '301', 'cricket'].forEach(f => { statsSelectedPlayer = 'Tom'; statsGameFilter.Tom = f; showScreen('screen-stats'); renderStats();
          r.v.push([f, [...document.querySelectorAll('#stats-content .metrics .metric')].map(e => e.innerText).join('|'), [...document.querySelectorAll('#stats-content .dv')].map(e => e.textContent).join('|')]); });
        return r; }));
      if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); }
    return out; };
  const a = await run(ref), c = await run(null);
  eq(c, a, 'uitkomsten ≠ referentie');
  const f = await fresh(mk(FIX()));
  eq(await f.p.evaluate(() => [JSON.stringify(calcPlayerAvgStats('Tom')) === JSON.stringify(calcPlayerAvgStats('Tom', () => true)), JSON.stringify(calcPlayerAvgStats('Tom')) === JSON.stringify(calcPlayerAvgStats('Tom', undefined))]), [true, true], 'pred=altijd waar en zonder pred zijn gelijk'); await f.close();
});
await S.t('weergave schrijft nooit: darts_db en dbCache identiek na alle statistiekfilters (NL en EN)', async () => {
  for (const lang of ['nl', 'en']) { const f = await fresh(mk(FIX()), lang); await stats(f.p);
    const snap = () => f.p.evaluate(() => ({ ls: localStorage.getItem('darts_db'), mem: JSON.stringify(dbCache), keys: Object.keys(localStorage).sort().join() }));
    const a = await snap(); for (const t of ['501', '301', 'toernooi', 'alle']) { await stats(f.p, 'Tom', t); await stats(f.p, 'Henk', t); }
    eq(await snap(), a, 'geen wijziging ' + lang); await f.close(); }
});
for (const [w, h] of [[375, 667], [390, 844]]) for (const lang of ['nl', 'en']) await S.t(`${w}×${h} ${lang.toUpperCase()}: toernooiblok past (geen afgekapte tegels, geen horizontale overloop)`, async () => {
  const f = await fresh(mk(FIX()), lang, { width: w, height: h }); await stats(f.p, 'Tom', 'toernooi');
  const r = await f.p.evaluate(() => ({ clip: [...document.querySelectorAll('#st-trn-block .dv')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), ov: document.documentElement.scrollWidth > innerWidth + 1, n: document.querySelectorAll('#st-trn-block > div').length }));
  eq(r, { clip: [], ov: false, n: 4 }, 'passen'); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
