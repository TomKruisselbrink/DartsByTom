// P1 stap 1 — basis van statistieken zichtbaar (alleen weergave):
// A gemiddeldeblok (aantal X01-wedstrijden, beurten, buiten spelchip/tegenstander, zonder detailstatistieken),
// B ranglijst (aantal wedstrijden bij 3-pijl gem., 180's, Hoogste beurt), C records (aantal + treffers/pogingen van Best dubbel %),
// D grafiek (werkelijk aantal, max. 12). Bestaande berekeningen/volgorde zijn ongewijzigd t.o.v. commit 4f7800b (fase C).
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
import { browser, page, open, suite, eq, ok, wait } from './h.mjs';
const b = await browser(); const S = suite('stats-basis');

const DS = (avg, turns, co = [4, 2], extra = {}) => ({ avg3: avg, avg1: Math.round(avg / 3 * 100) / 100, turns, count180: 1, count160: 0, count140: 0, count120: 0, count100: 0, count80: 0, count60: 0, count0: 0, highTurn: 100 + turns, highFinish: 80,
  ...(co ? { checkoutAttempts: co[0], checkoutHits: co[1], checkoutPct: co[0] ? Math.round(co[1] / co[0] * 100) : null } : {}), ...extra });
let T = 1765360000000; const G = (gid, o) => ({ gid, ts: (T -= 600000), date: '10-12-2026', gameType: '501', won: true, darts: 20, score: 0, opponents: ['Henk'], ...o });
const P = hist => ({ games: hist.length, wins: hist.filter(g => g.won).length, totalDarts: 0, totalScore: 0, gameHistory: hist });
// Tom: 3 met detailstatistieken (20+18+22 = 60 beurten), 2 X01 zonder (trn-501 en 301), 1 cricket
const TOM = () => { T = 1765360000000; return [
  G('a', { detailedStats: DS(60, 20, [4, 2]) }),
  G('b', { gameType: '301', won: false, detailedStats: DS(50, 18, [5, 4]) }),
  G('c', { gameType: 'trn-501', won: false }),
  G('d', { gameType: '301' }),
  G('e', { detailedStats: DS(40, 22, [3, 1]), trn: { fmt: 'knockout', r: 1, of: 2 } }),
  G('f', { gameType: 'cricket', score: 50 }),
]; };
const mk = (tom, extra = {}) => ({ Tom: P(tom), Henk: P([]), ...extra });
async function fresh(db, lang, vp) { const { p, errs } = await page(b, { db, fast: 10, ls: lang ? { lang } : undefined, ...(vp ? { viewport: vp } : {}) }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const stats = async (p, name = 'Tom', flt = 'alle', vs) => { await p.evaluate(([n, f, v]) => { statsSelectedPlayer = n; statsGameFilter[n] = f; statsVsFilter[n] = v || 'alle'; showScreen('screen-stats'); renderStats(); }, [name, flt, vs]); await wait(250); };
const basis = p => p.evaluate(() => [...document.querySelectorAll('#stats-content .st-avg-basis .st-basis')].map(e => e.textContent.trim()));
const allBasis = p => p.evaluate(() => [...document.querySelectorAll('#stats-content .st-basis')].map(e => e.textContent.trim()));
const tiles = p => p.evaluate(() => [...document.querySelectorAll('#stats-content .dv')].map(e => e.textContent).slice(-8)); // de 8 tegels van het gemiddeldeblok
const lb = async (p, tab) => { await p.evaluate(t => { showScreen('screen-leaderboard'); renderLeaderboard(t); }, tab); await wait(250);
  return p.evaluate(() => [...document.querySelectorAll('#leaderboard-content > div:not(:first-child)')].map(r => ({ n: r.querySelector('.notranslate').textContent.trim(), b: (r.querySelector('.lb-basis') || {}).textContent || null, v: r.lastElementChild.textContent.trim() }))); };

const NL = ['Op basis van 3 X01-wedstrijden · 60 beurten', 'Alle X01-wedstrijden met detailstatistieken, los van spelchip en tegenstander', '2 X01-wedstrijden zonder detailstatistieken (niet meegeteld)'];
const EN = ['Based on 3 X01 matches · 60 turns', 'All X01 matches with detailed stats, regardless of game chip and opponent', '2 X01 matches without detailed stats (not counted)'];

for (const lang of ['nl', 'en']) await S.t(`A ${lang.toUpperCase()}: gemiddeldeblok toont aantal wedstrijden, beurten, onafhankelijkheid van filters en potjes zonder detailstatistieken`, async () => {
  const f = await fresh(mk(TOM()), lang); const exp = lang === 'nl' ? NL : EN;
  await stats(f.p); eq(await basis(f.p), exp, 'alle'); const t0 = await tiles(f.p);
  // zelfde basis en zelfde tegels bij spelchip 501, 301 en een tegenstanderfilter: het blok volgt die filters niet
  for (const [flt, vs] of [['501'], ['301'], ['alle', 'Henk'], ['cricket']]) { await stats(f.p, 'Tom', flt, vs); if (flt === 'cricket') { eq(await basis(f.p), [], 'geen X01-blok bij cricket'); continue; } eq(await basis(f.p), exp, flt + (vs || '')); eq(await tiles(f.p), t0, 'tegels ' + flt); }
  await f.close();
});
await S.t('A: enkelvoud (1 wedstrijd, 1 beurt, 1 zonder) NL+EN; geen regel "zonder" als alles detailstatistieken heeft', async () => {
  T = 1765360000000; const h = [G('a', { detailedStats: DS(60, 1) }), G('b', { gameType: '301' })];
  let f = await fresh(mk(h)); await stats(f.p); eq(await basis(f.p), ['Op basis van 1 X01-wedstrijd · 1 beurt', NL[1], '1 X01-wedstrijd zonder detailstatistieken (niet meegeteld)'], 'nl'); await f.close();
  f = await fresh(mk(h), 'en'); await stats(f.p); eq(await basis(f.p), ['Based on 1 X01 match · 1 turn', EN[1], '1 X01 match without detailed stats (not counted)'], 'en'); await f.close();
  f = await fresh(mk([G('a', { detailedStats: DS(60, 20) })])); await stats(f.p); eq((await basis(f.p)).length, 2, 'geen derde regel'); await f.close();
});
await S.t('A: toernooichip toont alleen de basisregel van de toernooiwedstrijden (de toernooinotities melden wat ontbreekt)', async () => {
  const f = await fresh(mk(TOM())); await stats(f.p, 'Tom', 'toernooi'); eq(await basis(f.p), ['Op basis van 1 X01-wedstrijd · 22 beurten'], 'toernooi');
  eq(await f.p.evaluate(() => [...document.querySelectorAll('#stats-content .st-trn-note')].map(e => e.textContent.trim())), ['Ronde onbekend bij 1 wedstrijd', 'Geen gemiddelden bij 1 wedstrijd'], 'notities'); await f.close();
});
for (const lang of ['nl', 'en']) await S.t(`B ${lang.toUpperCase()}: ranglijst toont aantal wedstrijden bij 3-pijl gem., 180's en Hoogste beurt; niet bij Wins/Dubbel %`, async () => {
  const nl = lang === 'nl'; const f = await fresh(mk(TOM(), { Anna: P([G('z', { detailedStats: DS(70, 10) })]), Kees: P([G('y', { gameType: 'cricket' })]) }), lang);
  const w = (n) => nl ? (n === 1 ? '1 wedstrijd' : n + ' wedstrijden') : (n === 1 ? '1 match' : n + ' matches');
  for (const tab of ['avg', '180', 'high']) { const r = await lb(f.p, tab); const base = Object.fromEntries(r.map(x => [x.n, x.b]));
    eq(base.Tom, w(3), tab + ' Tom'); eq(base.Anna, w(1), tab + ' Anna'); if (tab === '180') eq(base.Kees, w(0), '180 Kees (0 wedstrijden, rij blijft zoals voorheen)'); else ok(!('Kees' in base), tab + ': Kees niet in lijst'); }
  for (const tab of ['wins', 'co']) { const r = await lb(f.p, tab); ok(r.length && r.every(x => x.b === null), tab + ' zonder basisregel'); }
  await f.close();
});
await S.t('C: records tonen aantal wedstrijden en treffers/pogingen van Best dubbel %', async () => {
  for (const lang of ['nl', 'en']) { const f = await fresh(mk(TOM()), lang); await stats(f.p);
    eq(await f.p.evaluate(() => { const el = document.querySelector('#stats-content .rec-co-n'); const t = [...document.querySelectorAll('#stats-content .dv')].map(e => e.textContent); return [el && el.textContent, t.includes('80%')]; }), ['4/5', true], 'best dubbel: 80% = 4/5 (' + lang + ')');
    const bs = await allBasis(f.p); ok(bs.includes(lang === 'nl' ? 'Op basis van 3 X01-wedstrijden' : 'Based on 3 X01 matches'), 'records-regel ' + lang + ': ' + JSON.stringify(bs)); await f.close(); }
  // ontbrekende pogingen: geen verzonnen "treffers/pogingen"
  T = 1765360000000; const f = await fresh(mk([G('a', { detailedStats: DS(60, 20, null, { checkoutPct: 50 }) })])); await stats(f.p);
  eq(await f.p.evaluate(() => (document.querySelector('#stats-content .rec-co-n') || {}).textContent), '', 'geen pogingen bekend'); await f.close();
});
await S.t('D: grafiek toont werkelijk aantal wedstrijden (2, 12) en max. 12 bij meer; EN en enkelvoud', async () => {
  const mkN = n => { T = 1765360000000; return Array.from({ length: n }, (_, i) => G('g' + i, { detailedStats: DS(40 + i, 10 + i) })); };
  const label = p => p.evaluate(() => { const s = [...document.querySelectorAll('#stats-content .st-basis')].map(e => e.textContent.trim()).filter(t => /^(Laatste|Latest)/.test(t)); return s; });
  for (const [n, nl, en] of [[2, 'Laatste 2 wedstrijden (max. 12)', 'Latest 2 matches (max. 12)'], [5, 'Laatste 5 wedstrijden (max. 12)', 'Latest 5 matches (max. 12)'], [12, 'Laatste 12 wedstrijden (max. 12)', 'Latest 12 matches (max. 12)'], [15, 'Laatste 12 wedstrijden (max. 12)', 'Latest 12 matches (max. 12)']]) {
    let f = await fresh(mk(mkN(n))); await stats(f.p); eq(await label(f.p), [nl], 'nl ' + n);
    eq(await f.p.evaluate(() => document.querySelectorAll('#stats-content svg circle[r="3.5"]').length), Math.min(n, 12), 'punten ' + n); await f.close();
    if (n === 5) { f = await fresh(mk(mkN(n)), 'en'); await stats(f.p); eq(await label(f.p), [en], 'en'); await f.close(); } }
  const f = await fresh(mk(mkN(1))); await stats(f.p); eq(await label(f.p), [], 'geen grafiek bij 1 wedstrijd'); await f.close();
});
await S.t('berekeningen, volgorde en tellers ongewijzigd t.o.v. commit 4f7800b (fase C); records/grafiek identiek na weglaten van de nieuwe regels', async () => {
  let ref = process.env.REF;
  if (!ref) { try { ref = fs.mkdtempSync(path.join(os.tmpdir(), 'ref4f78-')); fs.writeFileSync(path.join(ref, 'index.html'), execFileSync('git', ['show', '4f7800b:index.html'], { cwd: path.resolve(import.meta.dirname, '../..'), maxBuffer: 64e6 })); } catch (e) { ref = null; } }
  if (!ref) { console.log('  (referentiecommit 4f7800b niet beschikbaar: vergelijking met de referentie overgeslagen)'); return; }
  const DBS = [mk(TOM(), { Anna: P([G('z', { detailedStats: DS(70, 10) })]) }), mk(Array.from({ length: 14 }, (_, i) => G('g' + i, { detailedStats: DS(40 + i, 10 + i) })))];
  const run = async root => { const out = [];
    for (const db of DBS) { const { p, errs } = await page(b, { db, fast: 10 });
      if (root) { await p.unroute('http://app.test/**'); await p.route('http://app.test/**', r => { const f = new URL(r.request().url()).pathname.slice(1) || 'index.html'; const fp = path.join(root, f); if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(fp), contentType: 'text/html' }); }); }
      await open(p, 500);
      out.push(await p.evaluate(() => {
        const strip = h => h.replace(/<div class="st-basis"[^>]*>.*?<\/div>/g, '').replace(/<div class="rec-co-n"[^>]*>.*?<\/div>/g, '');
        const svg = h => (h.match(/<svg viewBox.*?<\/svg>/) || [''])[0];
        const r = { f: JSON.stringify(['Tom', 'Henk', 'Anna'].map(n => calcPlayerAvgStats(n))), l: JSON.stringify([bestLeg('Tom', 501), bestLeg('Tom', 301)]), rec: strip(buildPersonalRecords('Tom')), g: svg(buildAvgGraph('Tom')), d: buildDoubleStats('Tom'), v: [], lb: [] };
        ['alle', '501', '301', 'cricket', 'toernooi'].forEach(f => { statsSelectedPlayer = 'Tom'; statsGameFilter.Tom = f; showScreen('screen-stats'); renderStats();
          r.v.push([f, [...document.querySelectorAll('#stats-content .metrics .metric')].map(e => e.innerText).join('|'), [...document.querySelectorAll('#stats-content .dv')].map(e => e.textContent).join('|')]); });
        ['avg', '180', 'high', 'wins', 'co'].forEach(t => { showScreen('screen-leaderboard'); renderLeaderboard(t); r.lb.push([t, [...document.querySelectorAll('#leaderboard-content > div:not(:first-child)')].map(x => x.querySelector('.notranslate').textContent + '=' + x.lastElementChild.textContent).join('|')]); });
        return r; }));
      if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); }
    return out; };
  const a = await run(ref), c = await run(null);
  eq(c, a, 'uitkomsten ≠ referentie');
});
await S.t('alleen weergave: darts_db en dbCache blijven byte-gelijk na renderen van statistieken, ranglijst, records en grafiek', async () => {
  const f = await fresh(mk(TOM(), { Anna: P([G('z', { detailedStats: DS(70, 10) })]) }));
  const before = await f.p.evaluate(() => [localStorage.getItem('darts_db'), JSON.stringify(dbCache)]);
  for (const flt of ['alle', '501', 'toernooi']) await stats(f.p, 'Tom', flt); for (const t of ['avg', '180', 'high']) await lb(f.p, t);
  eq(await f.p.evaluate(() => [localStorage.getItem('darts_db'), JSON.stringify(dbCache)]), before, 'geschreven'); await f.close();
});
for (const [w, h] of [[375, 667], [320, 568]]) for (const lang of ['nl', 'en']) await S.t(`passen op ${w}×${h} ${lang.toUpperCase()}: regels niet afgekapt, geen horizontale overflow (statistieken, ranglijst)`, async () => {
  const f = await fresh(mk(TOM(), { Anna: P([G('z', { detailedStats: DS(70, 10) })]) }), lang, { width: w, height: h });
  const chk = () => f.p.evaluate(() => ({ clip: [...document.querySelectorAll('.st-basis,.lb-basis')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).map(e => e.textContent), ov: document.documentElement.scrollWidth > innerWidth + 1, n: document.querySelectorAll('.st-basis,.lb-basis').length }));
  await stats(f.p); let r = await chk(); eq([r.clip, r.ov, r.n >= 3], [[], false, true], 'statistieken');
  await lb(f.p, 'avg'); r = await chk(); eq([r.clip, r.ov, r.n >= 2], [[], false, true], 'ranglijst'); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
