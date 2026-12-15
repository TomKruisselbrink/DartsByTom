// AP1 route 3 (homeReplayDraw: Home → "Verder waar je was" → Loting / "Kies wie begint"): bevestiging "Lopend potje vervangen?"
// vóór rematchConfig, het beginnersvenster en de loting. Gebruikt _ap1Classify/_ap1Gate (route 1). Gedekt: geen vraag zonder
// potje-stand, vraag bij S1/S2/S8 (potje-tekst), Annuleren = geen loting, geen venster, niets gewijzigd; Vervangen = één loting,
// één start; > 4 spelers ("Kies wie begint"): na Vervangen opent alleen het venster, geen loting. Niet gedekt: routes 4–6, Engels, iPhone.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-route3');
const b = await browser();
const mk = (pl) => JSON.stringify({ c: { players: pl, gameType: '501', doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, ts: Date.now() });
const CFG2 = mk(['Tom', 'Henk']), CFG5 = mk(['Tom', 'Henk', 'A1', 'A2', 'A3']);
const { p, errs } = await page(b, { db: DB('Tom', 'Henk', 'A1', 'A2', 'A3'), ls: { darts_last_config: CFG2 } }); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn) => JSON.stringify({ ts: Date.now(), trn, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) };

// Telt launchGame/_rematchDraw/_doRematch; wordt telkens opnieuw gezet (idempotent via __orig).
const SETUPHOME = async (cfg, live, trn) => {
  await p.evaluate(([cfg, l, t]) => {
    document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    localStorage.setItem('darts_last_config', cfg);
    state.players = ['Vooraf']; state.scores = [9]; state.trnMode = false;
    showScreen('screen-home'); _renderHomeLast();   // eerst naar Home: het verlaten van een spelscherm wist darts_live
    localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
    if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t);
    rematchConfig = { sentinel: 'onaangeroerd' };
    window.__c = { launch: 0, draw: 0, doRe: 0 };
    window.__o = window.__o || { launchGame, _rematchDraw, _doRematch };
    launchGame = function () { __c.launch++; return __o.launchGame.apply(this, arguments); };
    _rematchDraw = function () { __c.draw++; return __o._rematchDraw.apply(this, arguments); };
    _doRematch = function () { __c.doRe++; return __o._doRematch.apply(this, arguments); };
  }, [cfg, live, trn]);
};
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ rc: rematchConfig, st: state.players, sc: state.scores, scr: _curScreen, sheet: !!document.querySelector('#game-sheet .rm-pl') }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
const CNT = () => p.evaluate(() => Object.assign({}, window.__c));
const CLICKDRAW = () => p.evaluate(() => { const btn = document.querySelector('#home-last .hl-draw'); if (!btn) throw new Error('lotingknop ontbreekt'); btn.click(); });
const TXT = { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 };
const DONE = () => p.waitForFunction(() => _curScreen === 'screen-game', null, { timeout: 15000 });

await T.t('Home: Loting-knop bij 2 spelers, "Kies wie begint" bij 5', async () => {
  await SETUPHOME(CFG2, null, null); eq(await p.evaluate(() => document.querySelector('#home-last .hl-draw').textContent), 'Loting', '2 spelers');
  await SETUPHOME(CFG5, null, null); eq(await p.evaluate(() => document.querySelector('#home-last .hl-draw').textContent), 'Kies wie begint', '5 spelers');
});

await T.t('geen vraag zonder potje-stand (niets, S3/S6, S5, verlopen, onleesbaar): loting en start gaan door, één start', async () => {
  const bad = [];
  const cases = [['niets', null, null], ['S3/S6', null, TRN(KO(false))], ['S5', null, TRN(KO(true))], ['verlopen', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['onleesbaar', '{kapot', null]];
  for (const [naam, l, t] of cases) {
    await SETUPHOME(CFG2, l, t); const trn0 = await p.evaluate(() => localStorage.getItem('darts_trn_live'));
    await CLICKDRAW(); await wait(100);
    if (await ASK()) bad.push(naam + ': onverwachte vraag');
    await DONE(); await wait(300);
    const c = await CNT(), r = await p.evaluate(() => ({ pl: state.players.slice(), f: state.firstPlayer, trn: localStorage.getItem('darts_trn_live') }));
    if (c.launch !== 1 || c.draw !== 1) bad.push(naam + ': launch/draw ' + JSON.stringify(c));
    if (r.pl.join() !== 'Tom,Henk' || ![0, 1].includes(r.f)) bad.push(naam + ': ' + JSON.stringify(r));
    if (r.trn !== trn0) bad.push(naam + ': toernooi-opslag veranderd');
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('S1: vraag met exacte tekst; vóór het antwoord geen venster, geen loting, niets gewijzigd (ook niet na 1,5 s)', async () => {
  await SETUPHOME(CFG2, LIVE(), null); const s0 = await STORE(), o0 = await OPT();
  await CLICKDRAW(); await wait(100); eq(await ASK(), TXT, 'dialoog');
  await wait(1500);
  eq(await STORE(), s0, 'opslag'); eq(await OPT(), o0, 'state/rematchConfig/venster'); eq(await CNT(), { launch: 0, draw: 0, doRe: 0 }, 'geen loting/start');
});

await T.t('Annuleren (knop én buiten tikken): geen loting, geen venster, niets gewijzigd, kaart blijft; volgende tik vraagt opnieuw', async () => {
  for (const via of ['knop', 'buiten']) {
    await SETUPHOME(CFG2, LIVE(), TRN(KO(false))); const s0 = await STORE(), o0 = await OPT();
    await CLICKDRAW(); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(1500);
    ok(!(await ASK()), via + ': dialoog weg'); eq(await STORE(), s0, via + ' opslag'); eq(await OPT(), o0, via + ' state/rematchConfig');
    eq(await CNT(), { launch: 0, draw: 0, doRe: 0 }, via + ' geen loting/start');
    ok(await p.evaluate(() => !document.getElementById('home-last').hidden), via + ': kaart');
    await CLICKDRAW(); await wait(100); ok(!!(await ASK()), via + ': vraagt opnieuw');
  }
});

await T.t('Vervangen (S2, 2 spelers): precies één loting en één start, geen tweede vraag, darts_live nieuw, toernooi blijft', async () => {
  const trn = TRN(KO(false));
  await SETUPHOME(CFG2, LIVE(LEG), trn); await CLICKDRAW(); await wait(100); eq((await ASK()).t, TXT.t, 'S2 = potje-tekst');
  await p.click('.ask-yes'); await DONE(); await wait(600);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, pl: state.players.slice(), f: state.firstPlayer,
    live: JSON.parse(localStorage.getItem('darts_live') || 'null'), trn: localStorage.getItem('darts_trn_live'), conf: _ap1Confirmed, rc: rematchConfig }));
  eq(c.draw, 1, 'één loting'); eq(c.launch, 1, 'één start'); eq(c.doRe, 1, 'één _doRematch'); eq(r.ask, 0, 'geen dialoog'); eq(r.pl, ['Tom', 'Henk'], 'spelers');
  ok([0, 1].includes(r.f), 'beginner uit loting'); ok(r.live && r.live.state.players.join() === 'Tom,Henk', 'darts_live nieuw'); eq(r.trn, trn, 'toernooi ongemoeid');
  eq(r.conf, false, 'teken uit'); eq(r.rc.players, ['Tom', 'Henk'], 'rematchConfig pas na Vervangen');
});

await T.t('Vervangen bij > 4 spelers ("Kies wie begint"): alleen het venster opent, geen automatische loting of start', async () => {
  await SETUPHOME(CFG5, LIVE(), null); const s0 = await STORE(); await CLICKDRAW(); await wait(100); eq((await ASK()).t, TXT.t, 'vraag');
  eq(await STORE(), s0, 'opslag voor antwoord'); eq((await CNT()).draw, 0, 'nog geen loting');
  await p.click('.ask-yes'); await wait(1200);
  const r = await p.evaluate(() => ({ n: document.querySelectorAll('#game-sheet .rm-pl').length, scr: _curScreen }));
  eq(r.n, 5, 'venster met 5 spelers'); eq(await CNT(), { launch: 0, draw: 0, doRe: 0 }, 'geen loting/start'); ok(r.scr !== 'screen-game', 'nog niet gestart');
});

await T.t('S8, S1, S2 geven de potje-tekst', async () => {
  for (const [naam, l, t] of [['S8', LIVE(LEG), null], ['S1', LIVE(), null], ['S2', LIVE(LEG), TRN(KO(false))]]) {
    await SETUPHOME(CFG2, l, t); await CLICKDRAW(); await wait(100); eq(await ASK(), TXT, naam);
  }
});

await T.t('route 1 en 2 ongewijzigd (gate staat er nog) en _doRematch hebben geen gate (routes 4–6: zie ap1-route4/5/6)', async () => {
  const src = await p.evaluate(() => ({ r12: [startGame.toString(), homeReplay.toString()].join('\n'), r3: homeReplayDraw.toString(), r46: [(window.__o ? window.__o._doRematch : _doRematch).toString()].join('\n') }));
  ok((src.r12.match(/_ap1Gate/g) || []).length === 3, 'startGame (2×) + homeReplay (1×)'); ok(/_ap1Gate/.test(src.r3), 'route 3 heeft gate'); ok(!/_ap1Gate/.test(src.r46), 'geen gate in _doRematch');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });
await b.close();
process.exit(T.done());
