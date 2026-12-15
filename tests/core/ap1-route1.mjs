// AP1 route 1 (startGame): bevestiging "Lopend potje vervangen?" bij een bewaarde stand (S1–S8, alleen lezen).
// Gedekt: classificatie, geen vraag zonder geldige stand of bij toernooi-alleen, tekst en knoppen, Annuleren laat alles intact
// (Setup-opties, rematchConfig, localStorage, state), Vervangen start één keer zonder tweede vraag, 2 tegen 2, invoercontrole eerst.
// Niet gedekt: andere startroutes (2–6), Engelse tekst (niet goedgekeurd, P3), echte iPhone.
import { browser, page, open, suite, ok, eq, wait } from './h.mjs';
const T = suite('ap1-route1');
const b = await browser();
const { p, errs } = await page(b); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn, ts) => JSON.stringify({ ts: ts || Date.now(), trn, screen: 'screen-trn-overview' });

// Setup: twee spelers, X01, daarna startGame() aanroepen zoals de knop "Start spel" doet.
const SETUP = (players = ['Tom', 'Henk'], teams = false) => p.evaluate(([pl, tm]) => {
  localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
  document.querySelectorAll('.ask-ov').forEach(e => e.remove());
  showScreen('screen-setup'); selectedGame = 'x01'; setupPlayers = pl.slice(); x01StartScore = 501; x01Teams = tm; doubleOut = true;
  state.trnMode = false; state.players = ['Vooraf']; state.scores = [9];
}, [players, teams]);
const SEED = (live, trn) => p.evaluate(([l, t]) => { if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t); }, [live, trn]);
// darts_errlog (bestaande foutlog, _errLog bij onleesbare JSON) telt niet mee: dat is geen spel-/toernooigegeven.
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ g: selectedGame, sp: setupPlayers, rc: rematchConfig, st: state.players, sc: state.scores, scr: _curScreen, t: x01Teams }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
const START = () => p.evaluate(() => { startGame(); });
const CLASS = () => p.evaluate(() => _ap1Classify());

const TXT = { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 };

await T.t('classificatie S1/S2/S3/S5/S7/S8 + verlopen/onleesbaar/onbekend scherm (alleen lezen)', async () => {
  const cases = [
    ['S7 niets', null, null, 'S7'],
    ['S1 vrij potje', LIVE(), null, 'S1'],
    ['S1 vrij potje + toernooi niet afgerond', LIVE(), TRN(KO(false)), 'S1'],
    ['S2 leg + actief toernooi', LIVE({ state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) }), TRN(KO(false)), 'S2'],
    ['S8 leg zonder toernooi', LIVE({ state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) }), null, 'S8'],
    ['S8 leg + aantoonbaar afgerond toernooi', LIVE({ state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(true) }), TRN(KO(true)), 'S8'],
    ['S8 leg + toernooi ouder dan 6 dagen', LIVE({ state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) }), TRN(KO(false), Date.now() - 7 * 864e5), 'S8'],
    ['S3 toernooi niet afgerond', null, TRN(KO(false)), 'S3'],
    ['S5 knock-out afgerond', null, TRN(KO(true)), 'S5'],
    ['S3 round robin poule klaar zonder play-off', null, TRN({ format: 'roundrobin', rrPhase: 'rr', rrPlayoffMatches: [], players: ['A', 'B'] }), 'S3'],
    ['S5 round robin play-off klaar', null, TRN({ format: 'roundrobin', rrPhase: 'playoff', rrPlayoffMatches: [{ done: true }], players: ['A', 'B'] }), 'S5'],
    ['S3 round robin play-off niet klaar', null, TRN({ format: 'roundrobin', rrPhase: 'playoff', rrPlayoffMatches: [{ done: true }, { done: false }], players: ['A', 'B'] }), 'S3'],
    ['S3 groepsfase (nooit afgerond, ook met oude bracket)', null, TRN({ format: 'group', phase: 'group', bracket: KO(true).bracket, players: ['A', 'B'] }), 'S3'],
    ['S5 groep → knock-out afgerond', null, TRN({ format: 'group', phase: 'knockout', bracket: KO(true).bracket, players: ['A', 'B'] }), 'S5'],
    ['S3 ontbrekende velden = niet aantoonbaar afgerond', null, TRN({ format: 'knockout', players: ['A'] }), 'S3'],
    ['S7 potje ouder dan 48 uur', LIVE({ ts: Date.now() - 49 * 36e5 }), null, 'S7'],
    ['S7 onbekend scherm', LIVE({ screen: 'screen-bestaatniet' }), null, 'S7'],
    ['S7 zonder state', LIVE({ state: null }), null, 'S7'],
    ['S7 onleesbare JSON', '{kapot', '[[', 'S7'],
    ['S7 toernooi zonder formaat', null, TRN({ players: ['A'] }), 'S7'],
  ];
  const bad = [];
  for (const [naam, l, t, want] of cases) {
    await SETUP(); await SEED(l, t);
    const before = await STORE();
    const got = await CLASS();
    const after = await STORE();
    if (got !== want) bad.push(`${naam}: ${got} ≠ ${want}`);
    if (before !== after) bad.push(`${naam}: classificatie schreef/wiste opslag`);
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('geen vraag: niets bewaard, alleen toernooi (S6/S5), verlopen, onleesbaar → start meteen en verandert opslag niet bij verlopen', async () => {
  const bad = [];
  const cases = [['niets', null, null], ['alleen toernooi niet afgerond', null, TRN(KO(false))], ['alleen afgerond toernooi', null, TRN(KO(true))],
    ['verlopen potje', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['onleesbaar', '{kapot', null]];
  for (const [naam, l, t] of cases) {
    await SETUP(); await SEED(l, t);
    const trnBefore = await p.evaluate(() => localStorage.getItem('darts_trn_live'));
    await START(); await wait(150);
    const r = await p.evaluate(() => ({ ask: !!document.querySelector('.ask-ov'), pl: state.players.slice(), scr: _curScreen, trn: localStorage.getItem('darts_trn_live') }));
    if (r.ask) bad.push(naam + ': onverwachte vraag');
    if (r.pl.join() !== 'Tom,Henk') bad.push(naam + ': spel niet gestart ' + r.pl.join());
    if (r.trn !== trnBefore) bad.push(naam + ': darts_trn_live veranderd');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('S1: vraag met exacte tekst en knoppen; er is niets gewijzigd vóór het antwoord', async () => {
  await SETUP(); await SEED(LIVE()); const s0 = await STORE(), o0 = await OPT();
  await START(); await wait(100);
  eq(await ASK(), TXT, 'dialoog');
  eq(await STORE(), s0, 'opslag'); eq(await OPT(), o0, 'Setup/state/rematchConfig');
  ok(await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('ask-no')), 'focus op Annuleren');
});

await T.t('Annuleren (knop én buiten tikken): Setup-opties, rematchConfig, state, scherm en alle opslag intact; volgende start vraagt opnieuw', async () => {
  for (const via of ['knop', 'buiten']) {
    await SETUP(); await SEED(LIVE(), TRN(KO(false))); const s0 = await STORE(), o0 = await OPT();
    await START(); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(350);
    ok(!(await ASK()), via + ': dialoog weg');
    eq(await STORE(), s0, via + ' opslag'); eq(await OPT(), o0, via + ' Setup/state');
    await START(); await wait(100); ok(!!(await ASK()), via + ': tweede start vraagt opnieuw');
  }
});

await T.t('Vervangen: spel start precies één keer, geen tweede vraag, bewaard potje vervangen door het nieuwe, toernooi blijft staan (S2)', async () => {
  await SETUP();
  const trn = TRN(KO(false));
  await SEED(LIVE({ state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [1, 1], trnMode: true }, trn: KO(false) }), trn);
  await START(); await wait(100);
  await p.click('.ask-yes'); await wait(700);
  const r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, pl: state.players.slice(), scr: _curScreen, live: JSON.parse(localStorage.getItem('darts_live') || 'null'), trn: localStorage.getItem('darts_trn_live'), conf: _ap1Confirmed }));
  eq(r.ask, 0, 'geen dialoog'); eq(r.pl, ['Tom', 'Henk'], 'spelers'); eq(r.scr, 'screen-game', 'scherm');
  ok(r.live && r.live.state.players.join() === 'Tom,Henk', 'darts_live is het nieuwe potje'); eq(r.trn, trn, 'toernooi ongemoeid'); eq(r.conf, false, 'eenmalig teken weer uit');
});

await T.t('na Vervangen is een volgende start (na afronden/verlaten) weer normaal: nieuwe bewaarde stand vraagt weer', async () => {
  await SETUP(); await SEED(LIVE()); await START(); await wait(100); await p.click('.ask-yes'); await wait(600);
  await SETUP(); await SEED(LIVE({ state: { gameType: '501', players: ['X', 'Y'], scores: [1, 1], trnMode: false } }));
  await START(); await wait(100); ok(!!(await ASK()), 'vraag komt terug');
});

await T.t('S8 (leg zonder toernooi) en S2 (leg + toernooi): potje-tekst, niet de toernooi-tekst', async () => {
  for (const [naam, t] of [['S8', null], ['S2', TRN(KO(false))]]) {
    await SETUP(); await SEED(LIVE({ state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) }), t);
    await START(); await wait(100); eq(await ASK(), TXT, naam);
  }
});

await T.t('invoercontrole eerst: zonder spelers foutmelding en géén vraag; state ongemoeid', async () => {
  await SETUP([]); await SEED(LIVE()); const s0 = await STORE(), o0 = await OPT();
  await START(); await wait(100);
  ok(!(await ASK()), 'geen dialoog');
  eq(await p.evaluate(() => document.getElementById('setup-error').textContent), 'Voeg minimaal één speler toe.', 'foutmelding');
  eq(await STORE(), s0, 'opslag'); eq(await OPT(), o0, 'Setup/state');
});

await T.t('2 tegen 2: zelfde vraag; 3 spelers = bestaande foutmelding zonder vraag; Vervangen start de teams', async () => {
  await SETUP(['A', 'B', 'C'], true); await SEED(LIVE()); await START(); await wait(100);
  ok(!(await ASK()), 'geen vraag bij 3 spelers');
  eq(await p.evaluate(() => document.getElementById('setup-error').textContent), 'Voor 2 tegen 2 heb je precies 4 spelers nodig.', 'foutmelding');
  await SETUP(['A', 'B', 'C', 'D'], true); await SEED(LIVE()); const s0 = await STORE(), o0 = await OPT();
  await START(); await wait(100); eq(await ASK(), TXT, 'dialoog teams');
  eq(await STORE(), s0, 'opslag voor antwoord'); eq(await OPT(), o0, 'opties voor antwoord');
  await p.click('.ask-yes'); await wait(700);
  const r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, pl: state.players.slice(), teams: state.teamOf }));
  eq(r.ask, 0, 'geen tweede vraag'); eq(r.pl, ['A', 'C', 'B', 'D'], 'teamvolgorde'); eq(r.teams, [0, 1, 0, 1], 'teams');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });

await b.close();
process.exit(T.done());
