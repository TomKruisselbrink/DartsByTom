// AP1 route 6 (startTournament: Toernooi → Setup → "Toernooi starten"): bevestiging vóór de eerste wijziging aan trn.
// S3 (actief toernooi, geen leg) → "Lopend toernooi vervangen?" · toernooi-tekst; S4 (actief toernooi + lopende toernooi-leg) → O1-tekst;
// S8 (leg zonder actief toernooi) → potje-tekst; S5 (aantoonbaar afgerond), S7 (niets/verlopen/onleesbaar) en een vrij potje zonder
// toernooi → geen vraag. Vervangen wist bij S4/S8 de oude leg (darts_live), anders komt die terug via "Potje hervatten?" (O1).
// Alleen route 6 gebruikt de O1-tekst; routes 1–5 houden de potje-tekst (ook S2). Niet gedekt: Engels (P3), echte iPhone.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-route6');
const b = await browser();
const { p, errs } = await page(b, { db: DB('Tom', 'Henk') }); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn, ts) => JSON.stringify({ ts: ts || Date.now(), trn, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) };
const TX = {
  toernooi: { t: 'Lopend toernooi vervangen?', s: 'Er staat nog een toernooi opgeslagen. Als je doorgaat, wordt dit toernooi vervangen.' },
  combo: { t: 'Lopend toernooi vervangen?', s: 'Er staat nog een toernooi opgeslagen met een onafgemaakt potje. Als je doorgaat, worden dit toernooi en dat potje vervangen.' },
  potje: { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.' },
};
const WANT = k => ({ t: TX[k].t, s: TX[k].s, no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 });

const SETUP = async (live, trn, players = ['Tom', 'Henk']) => {
  await p.evaluate(([l, t, pl]) => {
    document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    state.trnMode = false; state.players = ['Vooraf']; state.scores = [9];
    showScreen('screen-trn-setup');   // eerst weg uit een spelscherm: dat wist darts_live
    localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
    if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t);
    trnPlayers = pl.slice(); trnFormat = 'knockout'; trnDoubleOut = true; trnBO = 3; trnGroups = 2; trnGame = 501;
    trn = { format: 'oud-in-geheugen', marker: 'onaangeroerd', players: ['X'] };
    window.__c = { build: 0, over: 0 };
    window.__o = window.__o || { buildKnockoutBracket, renderTrnOverview };
    buildKnockoutBracket = function () { __c.build++; return __o.buildKnockoutBracket.apply(this, arguments); };
    renderTrnOverview = function () { __c.over++; return __o.renderTrnOverview.apply(this, arguments); };
    document.getElementById('trn-setup-error').textContent = '';
  }, [live, trn, players]);
};
const START = () => p.evaluate(() => { startTournament(); });
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ trn: trn, tp: trnPlayers, scr: _curScreen, st: state.players, tm: state.trnMode, err: document.getElementById('trn-setup-error').textContent, rc: rematchConfig }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
const CNT = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__c)));
const R6 = () => p.evaluate(() => _ap1Route6());
const CLS = () => p.evaluate(() => _ap1Classify());

await T.t('classificatie route 6 (S3/S4/S8/geen) én routes 1–5 (S1/S2/S8) op echte opgeslagen gegevens; alleen lezen', async () => {
  const OLD = Date.now() - 7 * 864e5;
  const cases = [
    // [naam, live, trn, route 6, routes 1–5]
    ['S7 niets', null, null, null, 'S7'],
    ['S3 toernooi niet afgerond', null, TRN(KO(false)), 'toernooi', 'S3'],
    ['S5 toernooi afgerond', null, TRN(KO(true)), null, 'S5'],
    ['S5 round robin play-off klaar', null, TRN({ format: 'roundrobin', rrPhase: 'playoff', rrPlayoffMatches: [{ done: true }], players: ['A', 'B'] }), null, 'S5'],
    ['S3 round robin poule klaar zonder play-off', null, TRN({ format: 'roundrobin', rrPhase: 'rr', rrPlayoffMatches: [], players: ['A', 'B'] }), 'toernooi', 'S3'],
    ['S3 groepsfase met oude afgeronde bracket', null, TRN({ format: 'group', phase: 'group', bracket: KO(true).bracket, players: ['A', 'B'] }), 'toernooi', 'S3'],
    ['S7 toernooi verlopen (>6 dagen)', null, TRN(KO(false), OLD), null, 'S7'],
    ['S7 toernooi onleesbaar', null, '[[', null, 'S7'],
    ['S6 vrij potje zonder toernooi: geen vraag bij route 6', LIVE(), null, null, 'S1'],
    ['S1 vrij potje + actief toernooi: toernooi-tekst, potje blijft', LIVE(), TRN(KO(false)), 'toernooi', 'S1'],
    ['S4 leg + actief toernooi', LIVE(LEG), TRN(KO(false)), 'combo', 'S2'],
    ['S8 leg zonder toernooi', LIVE(LEG), null, 'potje', 'S8'],
    ['S8 leg + afgerond toernooi', LIVE(LEG), TRN(KO(true)), 'potje', 'S8'],
    ['S8 leg + verlopen toernooi', LIVE(LEG), TRN(KO(false), OLD), 'potje', 'S8'],
    ['S8 leg + onleesbaar toernooi', LIVE(LEG), '[[', 'potje', 'S8'],
    ['S3 verlopen leg + actief toernooi', LIVE(Object.assign({}, LEG, { ts: Date.now() - 49 * 36e5 })), TRN(KO(false)), 'toernooi', 'S3'],
    ['S7 verlopen leg zonder toernooi', LIVE(Object.assign({}, LEG, { ts: Date.now() - 49 * 36e5 })), null, null, 'S7'],
  ];
  const bad = [];
  for (const [naam, l, t, w6, w15] of cases) {
    await SETUP(l, t); const s0 = await STORE(); const g6 = await R6(), g15 = await CLS(); const s1 = await STORE();
    if (g6 !== w6) bad.push(`${naam}: route 6 ${g6} ≠ ${w6}`); if (g15 !== w15) bad.push(`${naam}: routes 1–5 ${g15} ≠ ${w15}`); if (s0 !== s1) bad.push(naam + ': classificatie schreef/wiste opslag');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('S3, S4, S8: exacte tekst en knoppen (Annuleren / Vervangen in danger-stijl), niets gewijzigd vóór het antwoord', async () => {
  for (const [naam, kind, l, t] of [['S3', 'toernooi', null, TRN(KO(false))], ['S4', 'combo', LIVE(LEG), TRN(KO(false))], ['S8', 'potje', LIVE(LEG), null]]) {
    await SETUP(l, t); const s0 = await STORE(), o0 = await OPT();
    await START(); await wait(100); eq(await ASK(), WANT(kind), naam);
    await wait(400); eq(await STORE(), s0, naam + ' opslag'); eq(await OPT(), o0, naam + ' trn/Setup/state'); eq(await CNT(), { build: 0, over: 0 }, naam + ' niets gebouwd');
  }
});

await T.t('geen vraag bij S5 (afgerond), S7 (niets/verlopen/onleesbaar) en vrij potje zonder toernooi: toernooi start één keer; vrij potje blijft', async () => {
  const bad = [];
  const OLD = Date.now() - 7 * 864e5;
  for (const [naam, l, t] of [['niets', null, null], ['S5 knock-out afgerond', null, TRN(KO(true))], ['S5 play-off klaar', null, TRN({ format: 'roundrobin', rrPhase: 'playoff', rrPlayoffMatches: [{ done: true }], players: ['A', 'B'] })],
    ['toernooi verlopen', null, TRN(KO(false), OLD)], ['toernooi onleesbaar', null, '[['], ['potje verlopen', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['vrij potje', LIVE(), null]]) {
    await SETUP(l, t); await START(); await wait(300);
    const c = await CNT(), r = await p.evaluate(() => ({ ask: !!document.querySelector('.ask-ov'), scr: _curScreen, fmt: trn.format, live: localStorage.getItem('darts_live'), tl: JSON.parse(localStorage.getItem('darts_trn_live') || 'null') }));
    if (r.ask) bad.push(naam + ': onverwachte vraag'); if (c.build !== 1 || c.over < 1) bad.push(naam + ': bouw/overzicht ' + JSON.stringify(c));
    if (r.scr !== 'screen-trn-overview' || r.fmt !== 'knockout') bad.push(naam + ': ' + JSON.stringify([r.scr, r.fmt]));
    if (!r.tl || r.tl.trn.players.slice().sort().join() !== 'Henk,Tom') bad.push(naam + ': nieuw toernooi niet bewaard');
    if (naam === 'vrij potje' && r.live !== l) bad.push('vrij potje is aangeraakt');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('Annuleren (knop én buiten tikken) bij S3 en S4: toernooi in geheugen, Setup, lopende leg en alle opslag intact; volgende start vraagt opnieuw', async () => {
  for (const [naam, l, t] of [['S3', null, TRN(KO(false))], ['S4', LIVE(LEG), TRN(KO(false))]]) for (const via of ['knop', 'buiten']) {
    await SETUP(l, t); const s0 = await STORE(), o0 = await OPT();
    await START(); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(500);
    ok(!(await ASK()), `${naam} ${via}: dialoog weg`); eq(await STORE(), s0, `${naam} ${via} opslag`); eq(await OPT(), o0, `${naam} ${via} trn/Setup`); eq(await CNT(), { build: 0, over: 0 }, `${naam} ${via} niets gebouwd`);
    await START(); await wait(100); ok(!!(await ASK()), `${naam} ${via}: vraagt opnieuw`);
  }
});

await T.t('Vervangen S3: nieuw toernooi precies één keer, geen tweede vraag; oud toernooi vervangen; los vrij potje blijft staan', async () => {
  const free = LIVE();
  await SETUP(free, TRN(KO(false))); await START(); await wait(100); eq((await ASK()).s, TX.toernooi.s, 'S3 (vrij potje + actief toernooi) = toernooi-tekst');
  await p.click('.ask-yes'); await wait(600);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, scr: _curScreen, conf: _ap1Confirmed, live: localStorage.getItem('darts_live'), tl: JSON.parse(localStorage.getItem('darts_trn_live')), fmt: trn.format, pl: trn.players.slice().sort() }));
  eq(c.build, 1, 'één keer gebouwd'); eq(r.ask, 0, 'geen tweede vraag'); eq(r.scr, 'screen-trn-overview', 'scherm'); eq(r.conf, false, 'teken uit');
  eq(r.pl, ['Henk', 'Tom'], 'nieuw toernooi'); eq(r.tl.trn.players.slice().sort(), ['Henk', 'Tom'], 'darts_trn_live is het nieuwe toernooi'); eq(r.live, free, 'vrij potje ongemoeid');
});

await T.t('Vervangen S4: toernooi én lopende leg vervangen (darts_live gewist), één start, geen tweede vraag; geen "Potje hervatten?" voor de oude leg', async () => {
  await SETUP(LIVE(LEG), TRN(KO(false))); await START(); await wait(100); eq(await ASK(), WANT('combo'), 'O1');
  await p.click('.ask-yes'); await wait(600);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, scr: _curScreen, live: localStorage.getItem('darts_live'), tl: JSON.parse(localStorage.getItem('darts_trn_live')), cls: _ap1Classify() }));
  eq(c.build, 1, 'één keer gebouwd'); eq(r.ask, 0, 'geen tweede vraag'); eq(r.live, null, 'oude leg gewist'); eq(r.tl.trn.players.slice().sort(), ['Henk', 'Tom'], 'nieuw toernooi bewaard');
  eq(r.scr, 'screen-trn-overview', 'scherm'); ok(r.cls !== 'S2' && r.cls !== 'S8' && r.cls !== 'S1', 'geen leg meer die hervat kan worden: ' + r.cls);
});

await T.t('Vervangen S8: alleen de leg wordt gewist (er was geen toernooi); nieuw toernooi start één keer', async () => {
  await SETUP(LIVE(LEG), null); await START(); await wait(100); eq(await ASK(), WANT('potje'), 'S8');
  await p.click('.ask-yes'); await wait(600);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, live: localStorage.getItem('darts_live'), tl: JSON.parse(localStorage.getItem('darts_trn_live')) }));
  eq(c.build, 1, 'één keer gebouwd'); eq(r.ask, 0, 'geen tweede vraag'); eq(r.live, null, 'leg gewist'); eq(r.tl.trn.players.slice().sort(), ['Henk', 'Tom'], 'nieuw toernooi');
});

await T.t('invoercontrole eerst: te weinig spelers → foutmelding en géén vraag', async () => {
  await SETUP(LIVE(LEG), TRN(KO(false)), ['Tom']); const s0 = await STORE();
  await START(); await wait(100); ok(!(await ASK()), 'geen dialoog');
  eq(await p.evaluate(() => document.getElementById('trn-setup-error').textContent), 'Minimaal 2 spelers nodig.', 'foutmelding'); eq(await STORE(), s0, 'opslag');
});

await T.t('routes 1–5 behouden de potje-tekst en gedrag: S2 vraagt bij startGame (route 1) en trnConfirmStart (route 5) de potje-tekst, nooit de O1-tekst (routes 2–4: zie ap1-route2/3/4)', async () => {
  // route 1
  await SETUP(LIVE(LEG), TRN(KO(false)));
  await p.evaluate(() => { document.querySelectorAll('.ask-ov').forEach(e => e.remove()); showScreen('screen-setup'); selectedGame = 'x01'; setupPlayers = ['Tom', 'Henk']; x01StartScore = 501; x01Teams = false; doubleOut = true; });
  await p.evaluate(([l, t]) => { localStorage.setItem('darts_live', l); localStorage.setItem('darts_trn_live', t); startGame(); }, [LIVE(LEG), TRN(KO(false))]); await wait(100);
  const a1 = await ASK(); eq([a1.t, a1.s], [TX.potje.t, TX.potje.s], 'route 1 potje-tekst (S2)');
  // route 5
  await p.evaluate(() => { document.querySelectorAll('.ask-ov').forEach(e => e.remove());
    const m = { p1: 'Tom', p2: 'Henk', w1: 0, w2: 0, winner: null, done: false }; trn = Object.assign({}, { format: 'knockout', players: ['Tom', 'Henk'], bracket: [[m]], gameScore: 501, doubleOut: true, bestOf: 3 });
    launchTrnMatch(m, function () {}); trnChooseStart(0); });
  await p.evaluate(([l, t]) => { localStorage.setItem('darts_live', l); localStorage.setItem('darts_trn_live', t); document.getElementById('trn-start-go').click(); }, [LIVE(LEG), TRN(KO(false))]); await wait(100);
  const a5 = await ASK(); eq([a5.t, a5.s], [TX.potje.t, TX.potje.s], 'route 5 potje-tekst (S2)');
  const n = await p.evaluate(() => [startGame, homeReplay, homeReplayDraw, rematch, trnConfirmStart, _doRematch, startTournament].map(f => (f.toString().match(/_ap1Gate/g) || []).length));
  eq(n, [2, 1, 1, 1, 1, 0, 1], 'gate-telling per functie');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });
await b.close();
process.exit(T.done());
