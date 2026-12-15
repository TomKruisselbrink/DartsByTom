// AP1 route 5 (trnConfirmStart: toernooi → startvenster "Wie begint?" → "Speel →"): bevestiging "Lopend potje vervangen?" bij een
// bewaarde stand (potje-tekst, ook bij S2). Gedekt: geen vraag zonder potje-stand; vraag bij S1/S2/S8 met het startvenster nog open;
// Annuleren laat venster, keuze, state en opslag intact; Vervangen start de toernooileg precies één keer (juiste spelers/volgorde,
// bestof, double out, trnMode) zonder tweede vraag en laat darts_trn_live staan; gate-telling routes 1–5. Niet gedekt: route 6, Engels, iPhone.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-route5');
const b = await browser();
const { p, errs } = await page(b, { db: DB('Tom', 'Henk') }); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn) => JSON.stringify({ ts: Date.now(), trn, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) };
const TXT = { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 };

// Toernooi in het geheugen + startvenster zoals de knop "Speel leg" het opent (launchTrnMatch), daarna Henk (index 1) als beginner gekozen.
const MODAL = async (live, trn) => {
  await p.evaluate(([l, t]) => {
    document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    window.__o = window.__o || { launchGame }; launchGame = window.__o.launchGame;
    state.trnMode = false; state.players = ['Vooraf']; state.scores = [9];
    showScreen('screen-trn-overview');   // eerst weg uit een spelscherm: dat wist darts_live
    localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
    if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t);
    const m = { p1: 'Tom', p2: 'Henk', w1: 0, w2: 0, winner: null, done: false };
    trn = Object.assign(trn || {}, { format: 'knockout', players: ['Tom', 'Henk'], bracket: [[m]], gameScore: 501, doubleOut: true, bestOf: 3 });
    window.__cb = function () {}; window.__m = m;
    window.__c = { launch: 0, args: [] };
    launchGame = function () { __c.launch++; __c.args.push(JSON.stringify([].slice.call(arguments))); return __o.launchGame.apply(this, arguments); };
    launchTrnMatch(m, __cb); trnChooseStart(1);
  }, [live, trn]);
};
const GO = () => p.evaluate(() => document.getElementById('trn-start-go').click());
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ rc: rematchConfig, st: state.players, sc: state.scores, tm: state.trnMode, scr: _curScreen,
  modal: document.getElementById('trn-start-modal').style.display, idx: _trnStartIdx, match: _trnStartMatch === window.__m, cb: _trnStartCallback === window.__cb,
  go: document.getElementById('trn-start-go').style.pointerEvents, res: document.getElementById('trn-start-result').textContent }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
const CNT = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__c)));
const ARGS = JSON.stringify(['501', ['Henk', 'Tom'], true, 'bestof', 3, 1, 501]);

await T.t('startvenster: Speel is pas actief na een beginnerskeuze, venster staat open', async () => {
  await MODAL(null, null);
  const r = await p.evaluate(() => ({ m: document.getElementById('trn-start-modal').style.display, go: document.getElementById('trn-start-go').style.pointerEvents, idx: _trnStartIdx }));
  eq(r, { m: 'flex', go: 'auto', idx: 1 }, 'venster');
});

await T.t('geen vraag zonder potje-stand (niets, alleen toernooi S3/S6, afgerond S5, verlopen, onleesbaar): één start, juiste argumenten', async () => {
  const bad = [];
  for (const [naam, l, t] of [['niets', null, null], ['S3/S6', null, TRN(KO(false))], ['S5', null, TRN(KO(true))], ['verlopen', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['onleesbaar', '{kapot', null]]) {
    await MODAL(l, t); const trn0 = await p.evaluate(() => localStorage.getItem('darts_trn_live'));
    await GO(); await wait(300);
    const c = await CNT(), r = await p.evaluate(() => ({ ask: !!document.querySelector('.ask-ov'), tm: state.trnMode, scr: _curScreen, modal: document.getElementById('trn-start-modal').style.display, trn: localStorage.getItem('darts_trn_live') }));
    if (r.ask) bad.push(naam + ': onverwachte vraag'); if (c.launch !== 1 || c.args[0] !== ARGS) bad.push(naam + ': start ' + JSON.stringify(c));
    if (!r.tm || r.scr !== 'screen-game' || r.modal !== 'none') bad.push(naam + ': ' + JSON.stringify(r)); if (r.trn !== trn0) bad.push(naam + ': toernooi-opslag veranderd');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('S1: vraag met exacte tekst; startvenster blijft open (vraag ligt erboven), niets gewijzigd, geen start', async () => {
  await MODAL(LIVE(), null); const s0 = await STORE(), o0 = await OPT();
  await GO(); await wait(100); eq(await ASK(), TXT, 'dialoog');
  ok(await p.evaluate(() => { const b = document.querySelector('.ask-yes').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!e && !!e.closest('.ask-ov'); }), 'vraag bovenop het startvenster');
  await wait(500); eq(await STORE(), s0, 'opslag'); eq(await OPT(), o0, 'state/venster/keuze'); eq((await CNT()).launch, 0, 'geen start');
});

await T.t('Annuleren (knop én buiten tikken): venster, keuze, callback, state en opslag intact; volgende tik vraagt opnieuw', async () => {
  for (const via of ['knop', 'buiten']) {
    await MODAL(LIVE(), TRN(KO(false))); const s0 = await STORE(), o0 = await OPT();
    await GO(); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(500);
    ok(!(await ASK()), via + ': dialoog weg'); eq(await STORE(), s0, via + ' opslag'); eq(await OPT(), o0, via + ' state/venster/keuze'); eq((await CNT()).launch, 0, via + ' geen start');
    await GO(); await wait(100); ok(!!(await ASK()), via + ': vraagt opnieuw');
  }
});

await T.t('Vervangen (S2): precies één start, juiste spelers/volgorde/bestof/double out, geen tweede vraag, venster dicht, toernooi blijft', async () => {
  const trn = TRN(KO(false));
  await MODAL(LIVE(LEG), trn); await GO(); await wait(100); eq((await ASK()).t, TXT.t, 'S2 = potje-tekst');
  await p.click('.ask-yes'); await wait(800);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, modal: document.getElementById('trn-start-modal').style.display, tm: state.trnMode,
    scr: _curScreen, pl: state.players.slice(), idx: _trnStartIdx, cb: state.trnMatchCallback === window.__cb, live: JSON.parse(localStorage.getItem('darts_live') || 'null'), trn: localStorage.getItem('darts_trn_live'), conf: _ap1Confirmed }));
  eq(c.launch, 1, 'één start'); eq(c.args[0], ARGS, 'argumenten'); eq(r.ask, 0, 'geen dialoog'); eq(r.modal, 'none', 'venster dicht'); eq(r.scr, 'screen-game', 'scherm');
  eq(r.pl, ['Henk', 'Tom'], 'volgorde'); ok(r.tm && r.cb, 'trnMode + callback'); eq(r.idx, null, '_trnStartIdx leeg'); eq(r.conf, false, 'teken uit');
  ok(r.live && r.live.state.trnMode === true && r.live.state.players.join() === 'Henk,Tom', 'darts_live = nieuwe toernooileg'); eq(r.trn, trn, 'toernooi ongemoeid');
});

await T.t('S1, S2 en S8 geven allemaal de potje-tekst', async () => {
  for (const [naam, l, t] of [['S1', LIVE(), null], ['S2', LIVE(LEG), TRN(KO(false))], ['S8', LIVE(LEG), null]]) {
    await MODAL(l, t); await GO(); await wait(100); eq(await ASK(), TXT, naam);
  }
});

await T.t('gate-telling: route 1 (2), 2, 3, 4, 5 elk 1; _doRematch geen, startTournament (route 6) 1', async () => {
  const s = await p.evaluate(() => [startGame, homeReplay, homeReplayDraw, rematch, trnConfirmStart, window.__o ? _doRematch : _doRematch, startTournament].map(f => f.toString()));
  eq(s.map(x => (x.match(/_ap1Gate/g) || []).length), [2, 1, 1, 1, 1, 0, 1], 'gates per functie');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });
await b.close();
process.exit(T.done());
