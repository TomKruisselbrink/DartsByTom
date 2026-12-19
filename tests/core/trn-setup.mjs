// Stap 2, fase B — toernooisetup en weergave: vier instelbare regelblokken, zichtbare blokken volgen het aantal rondes,
// instellingen komen in de wedstrijden terecht, dynamische rondetitels en wedstrijdregels, "Speel wedstrijd", NL/EN,
// round robin en groepsfase ongewijzigd, oude toernooien (zonder regels) tonen en hervatten als voorheen.
// Niet gedekt: echte iPhone, opslag/geschiedenis/statistieken (fase C).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('trn-setup');
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = fs.readFileSync(path.join(HERE, '..', '..', 'index.html'), 'utf8');
const NM = n => Array.from({ length: n }, (_, i) => 'P' + (i + 1));
async function fresh(lang, n = 0) {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk', ...NM(40)), fast: 10, ls: lang ? { lang } : undefined }); await open(p, 500);
  await p.evaluate(n => { showScreen('screen-trn-setup'); renderTrnSetup(); trnPlayers = Array.from({ length: n }, (_, i) => 'P' + (i + 1)); }, n);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } };
}
const step = (p, n) => p.evaluate(n => goToTrnStep(n), n);
const cards = p => p.evaluate(() => Array.from(document.querySelectorAll('#trn-rules-wrap [id^="trn-mm-card-"]')).map(e => e.id.replace('trn-mm-card-', '')));
const click = (p, id) => p.evaluate(id => document.getElementById(id).click(), id);
const txt = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return e ? e.textContent : null; }, id);
const act = (p, b2, part) => p.evaluate(([b2, part]) => Array.from(document.querySelectorAll('#trn-mm-card-' + b2 + ' [id^="trn-mm-' + b2 + '-' + part + '-"].active')).map(e => e.textContent), [b2, part]);
const R = (lf, ln, sf, sn) => ({ v: 1, legs: { fmt: lf, n: ln }, sets: sf ? { fmt: sf, n: sn } : null });
const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; }, id);

await S.t('knock-out: stap 2 toont de regels per ronde en verbergt de oude "Per duel"; round robin en groepsfase andersom (oude Best of 1/3/5 ongewijzigd)', async () => {
  const f = await fresh(null, 4); await step(f.p, 2);
  eq([await vis(f.p, 'trn-rules-wrap'), await vis(f.p, 'trn-bo-wrap')], [true, false], 'knock-out');
  for (const fm of ['roundrobin', 'group']) {
    await f.p.evaluate(fm => { trnFormat = fm; trnRulesRefresh(); }, fm); eq([await vis(f.p, 'trn-rules-wrap'), await vis(f.p, 'trn-bo-wrap')], [false, true], fm);
    await click(f.p, 'trn-bo-5'); eq(await f.p.evaluate(() => trnBO), 5, fm + ': trnBO werkt'); eq(await txt(f.p, 'trn-bar-main'), '501 · Double out · Best of 5', fm + ': actiebalk als voorheen');
  }
  await f.close();
});
await S.t('aantal zichtbare blokken volgt het aantal rondes: 0 spelers → alle vier + uitleg; 2 → 1; 3–4 → 2; 5–8 → 3; 9–16 → 4; 17–32 → 4 met "Ronde 1–2"', async () => {
  const f = await fresh(); await step(f.p, 2);
  eq(await cards(f.p), ['early', 'qf', 'sf', 'final'], '0 spelers'); ok(/hangt af van het aantal deelnemers/.test(await txt(f.p, 'trn-rules-note')), 'uitleg zonder deelnemers');
  const exp = { 2: ['final'], 3: ['sf', 'final'], 4: ['sf', 'final'], 5: ['qf', 'sf', 'final'], 8: ['qf', 'sf', 'final'], 9: ['early', 'qf', 'sf', 'final'], 16: ['early', 'qf', 'sf', 'final'], 17: ['early', 'qf', 'sf', 'final'], 32: ['early', 'qf', 'sf', 'final'] };
  for (const [n, keys] of Object.entries(exp)) { await f.p.evaluate(n => { trnPlayers = Array.from({ length: n }, (_, i) => 'P' + (i + 1)); renderTrnPlayers(); goToTrnStep(2); }, +n); eq(await cards(f.p), keys, n + ' spelers'); }
  const early = n => f.p.evaluate(n => { trnPlayers = Array.from({ length: n }, (_, i) => 'P' + (i + 1)); goToTrnStep(2); return document.querySelector('#trn-mm-card-early > div').textContent; }, n);
  eq(await early(16), 'Vroege rondes · Ronde 1', '16 → 4 rondes → alleen ronde 1'); eq(await early(17), 'Vroege rondes · Ronde 1–2', '17 → 5 rondes'); eq(await early(33), 'Vroege rondes · Ronde 1–3', '33 → 6 rondes');
  eq(await txt(f.p, 'trn-rules-note'), '33 deelnemers · 6 rondes', 'samenvatting'); await f.close();
});
await S.t('beginstand: elk blok Best of 3 legs (= het oude standaardgedrag), sets Uit; afgeleide regel "Eerst 2 legs wint de wedstrijd"', async () => {
  const f = await fresh(null, 16); await step(f.p, 2);
  for (const k of ['early', 'qf', 'sf', 'final']) { eq(await act(f.p, k, 'legs'), ['Best of', '3'], k + ' legs'); eq(await act(f.p, k, 'sets'), ['Uit'], k + ' sets'); eq(await txt(f.p, 'trn-mm-' + k + '-legs-derived'), 'Eerst 2 legs wint de wedstrijd', k); }
  eq(await txt(f.p, 'trn-bar-main'), '501 · Double out · Best of 3', 'actiebalk: overal gelijk → één regel'); await f.close();
});
await S.t('blokken zijn onafhankelijk instelbaar en onthouden per blok/deel/formaat hun aantal (geen omrekening); sets Uit/First to/Best of; actiebalk "Regels per ronde"', async () => {
  const f = await fresh(null, 16); await step(f.p, 2);
  await click(f.p, 'trn-mm-final-sets-bestof'); eq(await act(f.p, 'final', 'sets'), ['Best of', '3'], 'sets Best of → 3 (beginwaarde)'); eq(await txt(f.p, 'trn-mm-final-sets-derived'), 'Eerst 2 sets wint de wedstrijd', 'sets afgeleid');
  eq(await txt(f.p, 'trn-mm-final-legs-derived'), 'Eerst 2 legs wint de set', 'legs per set'); await click(f.p, 'trn-mm-final-sets-n5'); eq(await txt(f.p, 'trn-mm-final-sets-derived'), 'Eerst 3 sets wint de wedstrijd', 'Best of 5 = eerst 3');
  await click(f.p, 'trn-mm-final-sets-firstto'); eq(await act(f.p, 'final', 'sets'), ['First to', '2'], 'First to onthoudt zijn eigen beginwaarde'); await click(f.p, 'trn-mm-final-sets-bestof'); eq(await act(f.p, 'final', 'sets'), ['Best of', '5'], 'Best of onthoudt 5');
  await click(f.p, 'trn-mm-sf-legs-firstto'); await click(f.p, 'trn-mm-sf-legs-n4'); await click(f.p, 'trn-mm-early-legs-n1');
  const bl = await f.p.evaluate(() => trnBlocks);
  eq(bl.final, R('bestof', 3, 'bestof', 5), 'finale'); eq(bl.sf, R('firstto', 4), 'halve finale'); eq(bl.early, R('bestof', 1), 'vroege rondes'); eq(bl.qf, R('bestof', 3), 'kwartfinale ongemoeid');
  eq(await txt(f.p, 'trn-bar-main'), '501 · Double out · Regels per ronde', 'actiebalk'); eq(await txt(f.p, 'trn-mm-final-sum'), 'Sets BO5 · Legs BO3', 'samenvatting finale'); eq(await txt(f.p, 'trn-mm-sf-sum'), 'First to 4', 'samenvatting halve finale');
  await click(f.p, 'trn-mm-final-sets-off'); eq(await f.p.evaluate(() => trnBlocks.final.sets), null, 'sets Uit'); await f.close();
});
await S.t('de instellingen komen in de juiste wedstrijden: 16 spelers, vier verschillende blokken → elke ronde zijn eigen match.rules, ook de latere (automatisch doorgeplaatst)', async () => {
  const f = await fresh(null, 16); await step(f.p, 2);
  await click(f.p, 'trn-mm-early-legs-n1'); await click(f.p, 'trn-mm-qf-legs-firstto'); await click(f.p, 'trn-mm-sf-sets-bestof'); await click(f.p, 'trn-mm-final-sets-firstto'); await click(f.p, 'trn-mm-final-sets-n3');
  const r = await f.p.evaluate(() => {
    localStorage.removeItem('darts_trn_live'); startTournament(); const out = [];
    for (let i = 0; i < 4; i++) { out.push(trn.bracket[i].map(m => JSON.stringify(m.rules))); trn.bracket[i].forEach(m => { if (!m.done) trnRecordMatch(m, m.p1, { legs: [1, 0], sets: null }); }); }
    return { out, ko: trn.koRules };
  });
  const E = JSON.stringify(R('bestof', 1)), Q = JSON.stringify(R('firstto', 2)), Sm = JSON.stringify(R('bestof', 3, 'bestof', 3)), F = JSON.stringify(R('bestof', 3, 'firstto', 3));
  eq(r.out.map(a => [...new Set(a)]), [[E], [Q], [Sm], [F]], 'per ronde'); eq(r.out.map(a => a.length), [8, 4, 2, 1], 'aantallen'); await f.close();
});
await S.t('al opgebouwde wedstrijden houden hun eigen match.rules: setup-globals daarna wijzigen verandert niets; latere rondes volgen trn.koRules van de start', async () => {
  const f = await fresh(null, 8); await step(f.p, 2); await click(f.p, 'trn-mm-qf-legs-n1');
  const r = await f.p.evaluate(() => {
    localStorage.removeItem('darts_trn_live'); startTournament(); const first = trn.bracket[0].map(m => JSON.stringify(m.rules));
    trnBlocks.qf.legs = { fmt: 'bestof', n: 5 }; trnBlocks.sf.legs = { fmt: 'bestof', n: 5 }; // setup verandert na de start
    trn.bracket[0].forEach(m => trnRecordMatch(m, m.p1, { legs: [1, 0], sets: null }));
    return { first, now: trn.bracket[0].map(m => JSON.stringify(m.rules)), sf: trn.bracket[1].map(m => JSON.stringify(m.rules)) };
  });
  eq(r.now, r.first, 'ronde 1 ongewijzigd'); eq(r.first[0], JSON.stringify(R('bestof', 1)), 'ronde 1 = kwartfinale-blok'); eq(r.sf[0], JSON.stringify(R('bestof', 3)), 'halve finale volgt de start, niet de latere setup'); await f.close();
});
await S.t('nieuwe setup begint schoon: renderTrnSetup zet de blokken en onthouden aantallen terug', async () => {
  const f = await fresh(null, 8); await step(f.p, 2); await click(f.p, 'trn-mm-final-legs-firstto'); await click(f.p, 'trn-mm-final-legs-n5');
  await f.p.evaluate(() => renderTrnSetup()); eq(await f.p.evaluate(() => [trnBlocks.final, Object.keys(_trnMem).length]), [{ v: 1, legs: { fmt: 'bestof', n: 3 }, sets: null }, 0], 'reset: verse standaard, geheugen leeg');
  await f.p.evaluate(() => { trnPlayers = ['P1', 'P2']; goToTrnStep(2); }); eq(await act(f.p, 'final', 'legs'), ['Best of', '3'], 'terug naar beginstand'); await f.close();
});
await S.t('stap 3: samenvatting "Wedstrijdregels" per zichtbaar blok, past zich aan het aantal deelnemers aan, "Regels aanpassen" gaat terug naar stap 2; niet bij round robin of zonder deelnemers', async () => {
  const f = await fresh(null, 5); await step(f.p, 3);
  eq(await f.p.evaluate(() => Array.from(document.querySelectorAll('#trn-rules-summary [id^="trn-sum-"]:not(#trn-sum-edit)')).map(e => e.id)), ['trn-sum-qf', 'trn-sum-sf', 'trn-sum-final'], '5 spelers → 3 rondes');
  await f.p.evaluate(() => { trnPlayers.push('P6', 'P7', 'P8', 'P9'); renderTrnPlayers(); }); eq(await f.p.evaluate(() => document.querySelectorAll('#trn-rules-summary [id^="trn-sum-"]:not(#trn-sum-edit)').length), 4, '9 spelers → 4 rondes');
  await f.p.evaluate(() => { trnPlayers.splice(1); renderTrnPlayers(); }); eq(await vis(f.p, 'trn-rules-summary'), false, '1 speler: geen samenvatting');
  await f.p.evaluate(() => { trnPlayers = ['P1', 'P2', 'P3', 'P4']; renderTrnPlayers(); }); eq(await vis(f.p, 'trn-rules-summary'), true, '4 spelers');
  await click(f.p, 'trn-sum-edit'); eq(await f.p.evaluate(() => trnStep), 2, 'terug naar stap 2');
  await f.p.evaluate(() => { trnFormat = 'roundrobin'; goToTrnStep(3); }); eq(await vis(f.p, 'trn-rules-summary'), false, 'round robin: geen samenvatting'); await f.close();
});
// ── weergave
const startKO = (p, n, bl) => p.evaluate(([n, bl]) => { localStorage.removeItem('darts_trn_live'); localStorage.removeItem('darts_live'); trnPlayers = Array.from({ length: n }, (_, i) => 'P' + (i + 1)); trnFormat = 'knockout'; trnDoubleOut = false; trnGame = 501; trnBO = 3; trnBlocks = bl; startTournament(); }, [n, bl]);
const BLK = (e, q, s, f2) => ({ v: 1, early: e, qf: q, sf: s, final: f2 });
await S.t('overzicht: rondetitels met de eigen regels van de ronde; knop "Speel wedstrijd"; geen "Best of" meer in de toernooikop', async () => {
  const f = await fresh(); await startKO(f.p, 8, BLK(R('bestof', 1), R('bestof', 1), R('bestof', 3, 'bestof', 3), R('firstto', 3, 'bestof', 5)));
  const r = await f.p.evaluate(() => ({ t: Array.from(document.querySelectorAll('#trn-overview-content .bracket-round-title')).map(e => e.textContent), btn: Array.from(document.querySelectorAll('#trn-overview-content .g-hit')).map(e => e.textContent), sub: document.querySelector('#trn-overview-content .trn-head .g-head-sub').textContent }));
  eq(r.t, ['Kwartfinale · Best of 1'], 'ronde 1 = kwartfinale-regels'); ok(r.btn.length === 4 && r.btn.every(x => x === 'Speel wedstrijd'), 'knoppen: ' + r.btn); eq(r.sub, 'Toernooi · Knock-out', 'kop zonder Best of');
  await f.p.evaluate(() => { trn.bracket[0].forEach(m => trnRecordMatch(m, m.p1, { legs: [1, 0], sets: null })); trn.bracket[1].forEach(m => trnRecordMatch(m, m.p1, { legs: [1, 0], sets: null })); renderTrnOverview(); });
  eq(await f.p.evaluate(() => Array.from(document.querySelectorAll('#trn-overview-content .bracket-round-title')).map(e => e.textContent)), ['Kwartfinale · Best of 1', 'Halve finale · Sets BO3 · Legs BO3', 'Finale · Sets BO5 · Legs FT3'], 'alle rondes, dynamisch'); await f.close();
});
await S.t('spelscherm: kop toont ronde en wedstrijdregels (ook bij Best of 1); oud leg-voor-leg-toernooi behoudt "Speel leg N", legbalk en kop zonder regels', async () => {
  const f = await fresh(); await startKO(f.p, 4, BLK(R('bestof', 1), R('bestof', 1), R('firstto', 2, 'firstto', 2), R('bestof', 1)));
  await f.p.evaluate(() => { const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); });
  eq(await f.p.evaluate(() => document.querySelector('#x01-head .g-head-sub').textContent), 'Halve finale · 501 · Straight out · Sets FT2 · Legs FT2', 'kop halve finale');
  await f.p.evaluate(() => { showScreen('screen-home'); trn.bracket[0].forEach(m => trnRecordMatch(m, m.p1, { legs: [2, 0], sets: [2, 0] })); const m = trn.bracket[1][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); });
  eq(await f.p.evaluate(() => document.querySelector('#x01-head .g-head-sub').textContent), 'Finale · 501 · Straight out · Best of 1', 'finale met Best of 1 toont toch de regels');
  // oud toernooi: geen rules
  await f.p.evaluate(() => {
    showScreen('screen-home'); trn = { format: 'knockout', doubleOut: false, bestOf: 3, players: ['Tom', 'Henk'], bracket: [[{ p1: 'Tom', p2: 'Henk', w1: 0, w2: 1, winner: null, done: false }]], gameScore: 501, phase: 'group', rrPhase: 'rr', rrPlayoffMatches: [] }; renderTrnOverview(); showScreen('screen-trn-overview');
  });
  const o = await f.p.evaluate(() => ({ t: Array.from(document.querySelectorAll('#trn-overview-content .bracket-round-title')).map(e => e.textContent), btn: document.querySelector('#trn-overview-content .g-hit').textContent, sub: document.querySelector('#trn-overview-content .trn-head .g-head-sub').textContent }));
  eq(o, { t: ['Finale'], btn: 'Speel leg 2', sub: 'Toernooi · Knock-out · Best of 3' }, 'oud toernooi ongewijzigd'); await f.close();
});
await S.t('hervatten: opgeslagen toernooi (JSON) behoudt koRules en match.rules; titels en doorbouwen kloppen na herladen van trn', async () => {
  const f = await fresh(); await startKO(f.p, 8, BLK(R('bestof', 1), R('bestof', 3), R('bestof', 1, 'bestof', 3), R('bestof', 5)));
  const r = await f.p.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('darts_trn_live')); const okk = !!(saved && saved.trn && saved.trn.koRules);
    Object.keys(trn).forEach(k => delete trn[k]); Object.assign(trn, saved.trn); renderTrnOverview();
    trn.bracket[0].forEach(m => trnRecordMatch(m, m.p1, { legs: [2, 0], sets: null }));
    return { okk, t: Array.from(document.querySelectorAll('#trn-overview-content .bracket-round-title')).map(e => e.textContent), sf: JSON.stringify(trn.bracket[1][0].rules) };
  });
  ok(r.okk, 'koRules bewaard'); eq(r.t[0], 'Kwartfinale · Best of 3', 'eerste titel'); eq(r.sf, JSON.stringify(R('bestof', 1, 'bestof', 3)), 'halve finale na hervatten'); await f.close();
});
// ── taal
await S.t('Engels: setup en overzicht volledig vertaald (blokken, uitleg, afgeleide regels, samenvatting, knop), "Off" in plaats van "Uit"', async () => {
  const f = await fresh('en', 0); await step(f.p, 2); await wait(150);
  const t0 = await f.p.evaluate(() => document.getElementById('trn-rules-wrap').innerText);
  ok(/RULES PER ROUND/i.test(t0) && /Early rounds/.test(t0) && /Quarter-final/.test(t0) && /Semi-final/.test(t0) && /Final/.test(t0), 'blokken: ' + t0.slice(0, 120));
  ok(/depends on the number of participants/.test(t0), 'uitleg'); ok(!/Vroege|Kwartfinale|Halve|deelnemers|Eerst/.test(t0), 'geen Nederlands: ' + t0.replace(/\n/g, '|').slice(0, 300));
  eq(await f.p.evaluate(() => document.querySelector('#trn-mm-final-sets-off').textContent.trim()), 'Off', '"Off"');
  await f.p.evaluate(() => { trnPlayers = Array.from({ length: 33 }, (_, i) => 'P' + (i + 1)); renderTrnPlayers(); goToTrnStep(2); }); await wait(150);
  eq(await f.p.evaluate(() => [document.getElementById('trn-rules-note').textContent, document.querySelector('#trn-mm-card-early > div').textContent]), ['33 participants · 6 rounds', 'Early rounds · Round 1–3'], 'aantallen EN');
  await click(f.p, 'trn-mm-final-sets-firstto'); await wait(100); ok(/First to 2 sets wins the match/.test(await txt(f.p, 'trn-mm-final-sets-derived')), 'afgeleid EN: ' + await txt(f.p, 'trn-mm-final-sets-derived'));
  await f.p.evaluate(() => { trnPlayers = ['P1', 'P2', 'P3', 'P4', 'P5']; renderTrnPlayers(); goToTrnStep(3); }); await wait(150);
  const s3 = await f.p.evaluate(() => document.getElementById('trn-rules-summary').innerText); ok(/MATCH RULES/i.test(s3) && /Edit rules/.test(s3) && /Quarter-final/.test(s3), 'samenvatting EN: ' + s3.replace(/\n/g, '|'));
  await startKO(f.p, 8, BLK(R('bestof', 1), R('bestof', 3), R('bestof', 1), R('bestof', 1))); await wait(200);
  const ov = await f.p.evaluate(() => ({ t: document.querySelector('#trn-overview-content .bracket-round-title').textContent, b: document.querySelector('#trn-overview-content .g-hit').textContent }));
  eq(ov, { t: 'Quarter-final · Best of 3', b: 'Play match' }, 'overzicht EN'); await f.close();
});
await S.t('Nederlands: dezelfde schermen tonen de Nederlandse teksten (geen Engelse lekken)', async () => {
  const f = await fresh(null, 5); await step(f.p, 2); await wait(100);
  const t = await f.p.evaluate(() => document.getElementById('trn-rules-wrap').innerText); ok(/REGELS PER RONDE/i.test(t) && /Kwartfinale/.test(t) && /Halve finale/.test(t) && /Eerst 2 legs wint de wedstrijd/.test(t), 'NL: ' + t.replace(/\n/g, '|').slice(0, 200));
  ok(!/Early rounds|Quarter|Semi|RULES PER/.test(t), 'geen Engels'); await f.close();
});
// ── afronding: spelkop (max. twee regels) en scrollruimte van stap 2 op smalle schermen
const VP = [[375, 667], [390, 844]];
async function fresh2(lang, w, h) {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk', ...NM(40)), fast: 10, ls: lang ? { lang } : undefined, viewport: { width: w, height: h } }); await open(p, 500);
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } };
}
for (const [w, h] of VP) for (const lang of ['nl', 'en']) {
  await S.t(`${w}×${h} ${lang.toUpperCase()}: spelkop van een toernooiwedstrijd toont ronde, 501/301, uitgooi en regels volledig (geen afkappen, max. twee regels), kop overlapt de spelerskaarten niet`, async () => {
    const f = await fresh2(lang, w, h);
    const want = { nl: { Finale: 'Finale', out: 'Double out' }, en: { Finale: 'Final', out: 'Double out' } }[lang];
    for (const [bl, rd, expect] of [[BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('bestof', 5, 'bestof', 3)), 0, [want.Finale, '501', 'Double out', 'Sets BO3', 'Legs BO5']], [BLK(R('bestof', 1), R('bestof', 1), R('bestof', 1), R('bestof', 3)), 0, [want.Finale, '501', 'Double out', 'Best of 3']]]) {
      await startKO(f.p, 2, bl); await f.p.evaluate(() => { trnDoubleOut = true; trn.doubleOut = true; const m = trn.bracket[0][0]; launchTrnMatchWithStart(m, _trnResultCb(m), 0); }); await wait(500);
      const r = await f.p.evaluate(() => { const e = document.querySelector('#x01-head .g-head-sub'), lh = parseFloat(getComputedStyle(e).lineHeight) || 16, card = document.querySelector('#screen-game .x-card').getBoundingClientRect(), hd = document.getElementById('x01-head').getBoundingClientRect(); return { t: e.textContent, trunc: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1, lines: Math.round(e.clientHeight / lh), headBottom: hd.bottom, cardTop: card.top, vh: innerHeight, sc: document.documentElement.scrollWidth, iw: innerWidth }; });
      for (const x of expect) ok(r.t.includes(x), `"${x}" ontbreekt in "${r.t}"`);
      ok(!r.trunc, 'afgekapt: ' + r.t); ok(r.lines <= 2, 'meer dan twee regels: ' + r.lines); ok(r.headBottom <= r.cardTop + 1, `kop overlapt kaarten: ${r.headBottom} > ${r.cardTop}`); ok(r.sc <= r.iw, 'horizontale overloop');
      await f.p.evaluate(() => showScreen('screen-home'));
    }
    await f.close();
  });
  await S.t(`${w}×${h} ${lang.toUpperCase()}: stap 2 met 9 en 17 deelnemers (vier blokken): elke knop bereikbaar, onderste inhoud en actiebalk boven de pill-nav, geen horizontale overloop`, async () => {
    const f = await fresh2(lang, w, h);
    for (const n of [9, 17]) {
      await f.p.evaluate(n => { showScreen('screen-trn-setup'); renderTrnSetup(); trnPlayers = Array.from({ length: n }, (_, i) => 'P' + (i + 1)); goToTrnStep(2); trnBlkFmt('final', 'sets', 'bestof'); trnBlkFmt('sf', 'sets', 'firstto'); }, n); await wait(200);
      eq(await cards(f.p), ['early', 'qf', 'sf', 'final'], n + ': vier blokken');
      const r = await f.p.evaluate(() => {
        const sc = document.getElementById('app-content'), nav = document.getElementById('pill-nav').getBoundingClientRect(), bad = [];
        const btns = Array.from(document.querySelectorAll('#trn-rules-wrap button'));
        btns.forEach(bt => { bt.scrollIntoView({ block: 'center' }); const q = bt.getBoundingClientRect(); if (q.bottom > nav.top - 2 || q.top < 0 || q.height < 30) bad.push(bt.id + ' ' + Math.round(q.top) + '–' + Math.round(q.bottom)); });
        sc.scrollTop = 1e6; const bar = document.getElementById('trn-action-bar').getBoundingClientRect(), last = document.getElementById('trn-mm-card-final').getBoundingClientRect(), nx = document.getElementById('trn-btn-next').getBoundingClientRect();
        return { n: btns.length, bad, barBottom: bar.bottom, navTop: nav.top, lastBottom: last.bottom, barTop: bar.top, nxBottom: nx.bottom, over: sc.scrollWidth > sc.clientWidth };
      });
      ok(r.n >= 40, n + ': knoppen gevonden ' + r.n); eq(r.bad, [], n + ': onbereikbare of weggedrukte knoppen'); ok(r.barBottom <= r.navTop - 8, `${n}: actiebalk achter de nav (${r.barBottom} > ${r.navTop})`);
      ok(r.lastBottom <= r.barTop, n + ': laatste kaart onder de actiebalk'); ok(r.nxBottom <= r.navTop - 8, n + ': knop Deelnemers achter de nav'); ok(!r.over, n + ': horizontale overloop');
    }
    await f.close();
  });
}
await S.t('bron: setup-UI bouwt met DOM (geen innerHTML met data), bestaande mmSetup*-functies en -ids onaangeroerd, oude knop "Speel leg" nog aanwezig voor oude wedstrijden', async () => {
  const blk = SRC.slice(SRC.indexOf('// ═══ Toernooisetup: regels per ronde'), SRC.indexOf('function setTrnGroups(v){'));
  ok(blk.length > 2000 && !/innerHTML/.test(blk), 'geen innerHTML in het nieuwe blok'); ok(/function mmSetupRender\(\)/.test(SRC) && /id="mm-card-sets"/.test(SRC), 'gewone setup aanwezig');
  ok(/'Speel leg '\+\(match\.w1\+match\.w2\+1\)/.test(SRC), 'oude knoptekst'); ok(!/trn-mm-[a-z]+-sets-off[^]{0,80}onclick=/.test(blk), 'geen inline handlers');
});
const rc = S.done(); await b.close(); process.exit(rc);
