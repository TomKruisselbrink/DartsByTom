// AP1 route 4 (winscherm → Rematch → rematch()): volgens de goedgekeurde tabel "zelfde controle als bij 2/3": in de praktijk geen vraag,
// omdat showWin darts_live wist. Gedekt: echte route X01 → Potje afronden? → winscherm (darts_live leeg), gewone rematch (Zelf kiezen, Loting,
// solo), geen dialoog, geen dubbele start, instellingen behouden; afwijkend pad (darts_live toch aanwezig: S1/S2/S8 → potje-tekst,
// S3/S5/S7 → geen vraag; Annuleren laat winscherm en alles intact; Vervangen opent het blad zonder tweede vraag); ketting route 3 → rematch
// vraagt maar één keer; routes 1–3 houden hun gate. Niet gedekt: route 5/6, Engels, echte iPhone, _doRematch zelf (bewust niet gegate).
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-route4');
const b = await browser();
const { p, errs } = await page(b, { db: DB('Tom', 'Henk') }); await open(p, 900);

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = (done) => ({ format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: done ? 'A' : null, done: !!done }]] });
const TRN = (trn) => JSON.stringify({ ts: Date.now(), trn, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO(false) };
const TXT = { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen', danger: true, n: 1 };

// Echte route naar het winscherm: X01 single out, 40 uitgooien, "Potje afronden?" → Afronden. Daarna tellers op launchGame/_rematchDraw/_doRematch.
const WIN = async (players = ['Tom', 'Henk']) => {
  await p.evaluate((pl) => {
    document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    window.__o = window.__o || { launchGame, _rematchDraw, _doRematch };
    launchGame = window.__o.launchGame; _rematchDraw = window.__o._rematchDraw; _doRematch = window.__o._doRematch;
    state.botPlayerIndex = -1; launchGame('501', pl, false, 'firstto', 1, 1, 501, 0); state.scores[0] = 40; renderGame();
  }, players);
  await wait(300);
  await p.evaluate(() => { numpadPress('4'); numpadPress('0'); numpadPress('enter'); });
  await p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 8000 });
  await p.evaluate(() => document.getElementById('fin-ok').click());
  await p.waitForFunction(() => _curScreen === 'screen-win', null, { timeout: 8000 });
  await wait(1600); // fin-ov sluit na 160 ms; wacht ook op eventuele late snapshot-schrijvers
  await p.evaluate(() => {
    window.__c = { launch: 0, draw: 0, doRe: 0, args: [] };
    launchGame = function () { __c.launch++; __c.args.push(JSON.stringify([].slice.call(arguments))); return __o.launchGame.apply(this, arguments); };
    _rematchDraw = function () { __c.draw++; return __o._rematchDraw.apply(this, arguments); };
    _doRematch = function () { __c.doRe++; return __o._doRematch.apply(this, arguments); };
  });
};
const SEED = (l, t) => p.evaluate(([l, t]) => { localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live'); if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t); }, [l, t]);
const STORE = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const OPT = () => p.evaluate(() => JSON.stringify({ rc: rematchConfig, st: state.players, sc: state.scores, scr: _curScreen, sheet: !!document.querySelector('#game-sheet .rm-pl') }));
const ASK = () => p.evaluate(() => { const o = document.querySelector('.ask-ov'); return o ? { t: o.querySelector('.ask-t').textContent, s: o.querySelector('.ask-s').textContent, no: o.querySelector('.ask-no').textContent, yes: o.querySelector('.ask-yes').textContent, danger: o.querySelector('.ask-yes').classList.contains('btn-danger'), n: document.querySelectorAll('.ask-ov').length } : null; });
const CNT = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__c)));
const REMATCH = () => p.evaluate(() => document.getElementById('btn-rematch').click());
const PICK = (i) => p.evaluate(i => document.querySelector('#game-sheet .rm-pl[data-i="' + i + '"]').click(), i);
const ARGS = (i) => JSON.stringify(['501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, i, { v: 1, legs: { fmt: 'firstto', n: 1 }, sets: null }]); // v254: 9e argument = wedstrijdregels

await T.t('echte route: winscherm heeft geen darts_live meer en toont de Rematch-knop', async () => {
  await WIN();
  const r = await p.evaluate(() => ({ live: localStorage.getItem('darts_live'), scr: _curScreen, btn: document.getElementById('btn-rematch').style.display, cls: window.__o && 1 }));
  eq(r.live, null, 'darts_live'); eq(r.scr, 'screen-win', 'scherm'); eq(r.btn, '', 'knop zichtbaar');
});

await T.t('gewone rematch (Zelf kiezen): blad zonder vraag, één start met gekozen beginner en dezelfde instellingen', async () => {
  await WIN(); await REMATCH(); await wait(150);
  ok(!(await ASK()), 'geen dialoog'); eq(await p.evaluate(() => document.querySelectorAll('#game-sheet .rm-pl').length), 2, 'blad met 2 spelers');
  eq((await CNT()).launch, 0, 'nog niet gestart'); await PICK(1); await wait(700);
  const c = await CNT(), r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, scr: _curScreen, first: state.firstPlayer, pl: state.players.slice(), live: !!localStorage.getItem('darts_live') }));
  eq(c.launch, 1, 'één start'); eq(c.doRe, 1, 'één _doRematch'); eq(c.args[0], ARGS(1), 'zelfde instellingen, Henk begint'); eq(r.ask, 0, 'geen dialoog');
  eq(r.scr, 'screen-game', 'scherm'); eq(r.first, 1, 'beginner'); eq(r.pl, ['Tom', 'Henk'], 'spelers'); ok(r.live, 'nieuw potje bewaard');
});

await T.t('rematch met Loting: één loting, één start, geen dialoog', async () => {
  await WIN(); await REMATCH(); await wait(150);
  await p.evaluate(() => { const r = Math.random; Math.random = () => 0.9; _rematchDraw(); Math.random = r; });
  await p.waitForFunction(() => _curScreen === 'screen-game', null, { timeout: 15000 }); await wait(500);
  const c = await CNT(); eq(c.draw, 1, 'één loting'); eq(c.launch, 1, 'één start'); eq(c.args[0], ARGS(1), 'beginner uit loting (Henk)');
  ok(!(await ASK()), 'geen dialoog');
});

await T.t('solo-potje: rematch start direct (geen blad), één start, geen dialoog', async () => {
  await WIN(['Tom']); await REMATCH(); await wait(600);
  const c = await CNT(); eq(c.launch, 1, 'één start'); eq(c.args[0], JSON.stringify(['501', ['Tom'], false, 'firstto', 1, 1, 501, 0, { v: 1, legs: { fmt: 'firstto', n: 1 }, sets: null }]), 'instellingen'); ok(!(await ASK()), 'geen dialoog');
});

await T.t('afwijkend pad: darts_live toch aanwezig op het winscherm (S1/S2/S8) → potje-tekst, blad opent niet, niets gewijzigd', async () => {
  for (const [naam, l, t] of [['S1', LIVE(), null], ['S2', LIVE(LEG), TRN(KO(false))], ['S8', LIVE(LEG), null]]) {
    await WIN(); await SEED(l, t); const s0 = await STORE(), o0 = await OPT();
    await REMATCH(); await wait(150); eq(await ASK(), TXT, naam);
    await wait(500); eq(await STORE(), s0, naam + ' opslag'); eq(await OPT(), o0, naam + ' state/rematchConfig/scherm/blad'); eq((await CNT()).launch, 0, naam + ' geen start');
  }
});

await T.t('afwijkend pad: geen vraag bij alleen toernooi (S3/S6), afgerond toernooi (S5), verlopen of onleesbaar → blad opent gewoon', async () => {
  const bad = [];
  for (const [naam, l, t] of [['S3/S6', null, TRN(KO(false))], ['S5', null, TRN(KO(true))], ['verlopen', LIVE({ ts: Date.now() - 49 * 36e5 }), null], ['onleesbaar', '{kapot', null]]) {
    await WIN(); await SEED(l, t); await REMATCH(); await wait(150);
    const r = await p.evaluate(() => ({ ask: !!document.querySelector('.ask-ov'), n: document.querySelectorAll('#game-sheet .rm-pl').length }));
    if (r.ask || r.n !== 2) bad.push(naam + ' ' + JSON.stringify(r));
  }
  ok(!bad.length, bad.join('; '));
});

await T.t('afwijkend pad: Annuleren (knop én buiten tikken) laat winscherm, rematchConfig en opslag intact; volgende tik vraagt opnieuw', async () => {
  for (const via of ['knop', 'buiten']) {
    await WIN(); await SEED(LIVE(), TRN(KO(false))); const s0 = await STORE(), o0 = await OPT();
    await REMATCH(); await wait(100);
    if (via === 'knop') await p.click('.ask-no'); else await p.evaluate(() => document.querySelector('.ask-ov').click());
    await wait(500);
    ok(!(await ASK()), via + ': dialoog weg'); eq(await STORE(), s0, via + ' opslag'); eq(await OPT(), o0, via + ' state/rematchConfig');
    eq(await p.evaluate(() => _curScreen), 'screen-win', via + ' winscherm blijft'); eq((await CNT()).launch, 0, via + ' geen start');
    await REMATCH(); await wait(100); ok(!!(await ASK()), via + ': vraagt opnieuw');
  }
});

await T.t('afwijkend pad: Vervangen opent het blad zonder tweede vraag; kiezen start één keer; toernooi blijft staan', async () => {
  const trn = TRN(KO(false));
  await WIN(); await SEED(LIVE(LEG), trn); await REMATCH(); await wait(100); eq((await ASK()).t, TXT.t, 'S2 = potje-tekst');
  await p.click('.ask-yes'); await wait(600);
  const r = await p.evaluate(() => ({ ask: document.querySelectorAll('.ask-ov').length, n: document.querySelectorAll('#game-sheet .rm-pl').length, conf: _ap1Confirmed }));
  eq(r.ask, 0, 'geen tweede dialoog'); eq(r.n, 2, 'blad open'); eq(r.conf, false, 'teken uit'); eq((await CNT()).launch, 0, 'nog niet gestart');
  await PICK(0); await wait(700);
  const c = await CNT(); eq(c.launch, 1, 'één start'); eq(c.args[0], ARGS(0), 'instellingen');
  eq(await p.evaluate(() => localStorage.getItem('darts_trn_live')), trn, 'toernooi ongemoeid');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('darts_live')).state.players.join() === 'Tom,Henk'), 'darts_live nieuw');
});

await T.t('ketting route 3 → rematch(): Vervangen vraagt precies één keer (geen tweede vraag door de gate in rematch)', async () => {
  const CFG = JSON.stringify({ c: { players: ['Tom', 'Henk'], gameType: '501', doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, ts: Date.now() });
  await p.evaluate((cfg) => { document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
    launchGame = window.__o.launchGame; _rematchDraw = window.__o._rematchDraw; _doRematch = window.__o._doRematch;
    state.players = ['Vooraf']; showScreen('screen-home'); localStorage.setItem('darts_last_config', cfg); _renderHomeLast();
    localStorage.setItem('darts_live', JSON.stringify({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null, state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [1, 1], trnMode: false } }));
    window.__asks = 0; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('ask-ov')) window.__asks++; }))).observe(document.body, { childList: true });
    document.querySelector('#home-last .hl-draw').click(); }, CFG);
  await wait(150); await p.click('.ask-yes');
  await p.waitForFunction(() => _curScreen === 'screen-game', null, { timeout: 15000 }); await wait(500);
  eq(await p.evaluate(() => window.__asks), 1, 'precies één dialoog in de hele keten');
});

await T.t('routes 1–3 houden hun gate, route 4 heeft er één, _doRematch niet; routes 5 en 6 hebben er één (zie ap1-route5/6)', async () => {
  const src = await p.evaluate(() => ({ r1: startGame.toString(), r2: homeReplay.toString(), r3: homeReplayDraw.toString(), r4: rematch.toString(),
    rest: [window.__o._doRematch.toString()].join('\n') }));
  const n = s => (s.match(/_ap1Gate/g) || []).length;
  eq([n(src.r1), n(src.r2), n(src.r3), n(src.r4), n(src.rest)], [2, 1, 1, 1, 0], 'gates per route');
});

await T.t('geen pageerrors', async () => { ok(!errs.length, errs.slice(0, 3).join(' | ')); });
await b.close();
process.exit(T.done());
