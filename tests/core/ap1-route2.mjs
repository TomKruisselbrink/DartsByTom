// AP1 route 2 (homeReplay: Home → "Verder waar je was" → knop met begin-speler): bevestiging "Lopend potje vervangen?" bij een
// bewaarde stand. Gebruikt _ap1Classify/_ap1Gate (getest in ap1-route1). Gedekt: knop op Home echt aangeklikt, geen vraag zonder
// potje-stand (S3/S5/S6/S7), vraag bij S1/S2/S8 met potje-tekst, Annuleren laat rematchConfig/state/opslag/scherm intact,
// Vervangen start één keer (juiste beginner, geen tweede vraag). Niet gedekt: routes 3–6, Engelse tekst (P3), echte iPhone.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-route2');
const b = await browser();
const CFG = JSON.stringify({ c: { players: ['Tom', 'Henk'], gameType: '501', doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, ts: Date.now() });
const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), ls: { darts_last_config: CFG } }); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn, ts) => JSON.stringify({ ts: ts || Date.now(), trn, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) };

const SETUPHOME = async (live, trn) => {
  await p.evaluate(([cfg, l, t]) => {
    document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    localStorage.setItem('darts_last_config', cfg);
    state.players = ['Vooraf']; state.scores = [9]; state.trnMode = false;
    showScreen('screen-home'); _renderHomeLast();   // eerst naar Home: het verlaten van een spelscherm wist darts_live
    localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
    if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t);
    rematchConfig = { sentinel: 'onaangeroerd' };
  }, [CFG, live, trn]);
};
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ rc: rematchConfig, st: state.players, sc: state.scores, scr: _curScreen, g: selectedGame, sp: setupPlayers }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
// Klik echt op de Home-knop met de naam van de beginner.
const CLICK = (naam) => p.evaluate(n => { const btn = [...document.querySelectorAll('#home-last .hl-btns button')].find(x => x.textContent === n); if (!btn) throw new Error('knop ' + n + ' ontbreekt'); btn.click(); }, naam);
const TXT = { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 };

await T.t('Home toont de kaart met knoppen per beginner', async () => {
  await SETUPHOME(null, null);
  eq(await p.evaluate(() => [...document.querySelectorAll('#home-last .hl-btns button')].map(x => x.textContent)), ['Tom', 'Henk', 'Loting'], 'knoppen');
});

await T.t('geen vraag zonder potje-stand (niets, S3/S6 toernooi, S5 afgerond, verlopen, onleesbaar): meteen starten met gekozen beginner, opslag toernooi ongemoeid', async () => {
  const bad = [];
  const cases = [['niets', null, null], ['S3/S6 toernooi', null, TRN(KO(false))], ['S5 afgerond', null, TRN(KO(true))],
    ['verlopen', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['onleesbaar', '{kapot', null]];
  for (const [naam, l, t] of cases) {
    await SETUPHOME(l, t); const trn0 = await p.evaluate(() => localStorage.getItem('darts_trn_live'));
    await CLICK('Henk'); await wait(300);
    const r = await p.evaluate(() => ({ ask: !!document.querySelector('.ask-ov'), pl: state.players.slice(), scr: _curScreen, first: state.firstPlayer, trn: localStorage.getItem('darts_trn_live') }));
    if (r.ask) bad.push(naam + ': onverwachte vraag');
    if (r.pl.join() !== 'Tom,Henk' || r.scr !== 'screen-game') bad.push(naam + ': niet gestart ' + JSON.stringify(r));
    if (r.first !== 1) bad.push(naam + ': beginner ' + r.first);
    if (r.trn !== trn0) bad.push(naam + ': toernooi-opslag veranderd');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('S1: vraag met exacte tekst; vóór het antwoord is niets gewijzigd (rematchConfig, state, scherm, opslag, Setup)', async () => {
  await SETUPHOME(LIVE(), null); const s0 = await STORE(), o0 = await OPT();
  await CLICK('Tom'); await wait(100);
  eq(await ASK(), TXT, 'dialoog'); eq(await STORE(), s0, 'opslag'); eq(await OPT(), o0, 'state/rematchConfig');
  ok(JSON.parse(o0).rc.sentinel === 'onaangeroerd', 'sentinel aanwezig vooraf');
});

await T.t('Annuleren (knop én buiten tikken): alles intact, kaart blijft, volgende tik vraagt opnieuw', async () => {
  for (const via of ['knop', 'buiten']) {
    await SETUPHOME(LIVE(), TRN(KO(false))); const s0 = await STORE(), o0 = await OPT();
    await CLICK('Henk'); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(350);
    ok(!(await ASK()), via + ': dialoog weg'); eq(await STORE(), s0, via + ' opslag'); eq(await OPT(), o0, via + ' state/rematchConfig');
    ok(await p.evaluate(() => !document.getElementById('home-last').hidden), via + ': kaart zichtbaar');
    await CLICK('Henk'); await wait(100); ok(!!(await ASK()), via + ': vraagt opnieuw');
  }
});

await T.t('Vervangen: precies één start met de gekozen beginner, geen tweede vraag, darts_live = nieuw potje, toernooi blijft (S2)', async () => {
  const trn = TRN(KO(false));
  await SETUPHOME(LIVE(LEG), trn); await CLICK('Henk'); await wait(100); eq((await ASK()).t, TXT.t, 'S2 = potje-tekst');
  await p.evaluate(() => { window.__launches = 0; const o = launchGame; launchGame = function () { window.__launches++; return o.apply(this, arguments); }; });
  await p.click('.ask-yes'); await wait(800);
  const r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, n: window.__launches, pl: state.players.slice(), first: state.firstPlayer, cur: state.currentPlayer, scr: _curScreen,
    live: JSON.parse(localStorage.getItem('darts_live') || 'null'), trn: localStorage.getItem('darts_trn_live'), conf: _ap1Confirmed, rc: rematchConfig }));
  eq(r.ask, 0, 'geen dialoog'); eq(r.n, 1, 'launchGame precies één keer'); eq(r.pl, ['Tom', 'Henk'], 'spelers'); eq(r.first, 1, 'Henk begint'); eq(r.scr, 'screen-game', 'scherm');
  ok(r.live && r.live.state.players.join() === 'Tom,Henk', 'darts_live is het nieuwe potje'); eq(r.trn, trn, 'toernooi ongemoeid'); eq(r.conf, false, 'teken uit');
  eq(r.rc.players, ['Tom', 'Henk'], 'rematchConfig = laatste instellingen pas ná Vervangen');
});

await T.t('S8 (leg zonder toernooi) en S1 geven de potje-tekst; S2 geen O1-tekst', async () => {
  for (const [naam, l, t] of [['S8', LIVE(LEG), null], ['S1', LIVE(), null], ['S2', LIVE(LEG), TRN(KO(false))]]) {
    await SETUPHOME(l, t); await CLICK('Tom'); await wait(100); eq(await ASK(), TXT, naam);
  }
});

await T.t('_doRematch niet aangeraakt: geen gate (routes 3–6 hebben die wel, zie ap1-route3/4/5/6)', async () => {
  const src = await p.evaluate(() => [ _doRematch.toString()].join('\n'));
  ok(!/_ap1Gate/.test(src), 'geen gate in _doRematch');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });
await b.close();
process.exit(T.done());
