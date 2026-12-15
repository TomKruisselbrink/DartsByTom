// Stap 1 van darts_last_done (v252+): _doneRecord schrijft na elk volledig afgerond VRIJ potje één kaartrecord in darts_last_done.
// Alleen opslaan (geen _doneRead, geen Home-kaart). Gedekt: echte afrondroutes per spel (via "Potje afronden?" → Afronden), toernooi/121/Stop/
// verlaten/Ongedaan/herladen schrijven niet, Bob's 27 uit (lost), solo, teams, bot, Afgooien (lege/oude teamgegevens ≠ team), duplicaatcontrole
// (dubbele showWin = 1 record; twee echte potjes snel achter elkaar = 2 schrijfacties), foutisolatie, darts_db en vangnetten ongemoeid.
// Niet gedekt: weergave/validatie bij renderen (stap 2), Home-kaart (stap 3), echte iPhone.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('last-done');
const b = await browser();
const P2 = ['Tom', 'Henk'];
const CASES = {
  atc: { launch: `launchGame('atc',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.atcTarget[state.currentPlayer]=atcMaxTarget();renderATC();`, last: `atcHitMult(1);`, screen: 'screen-atc' },
  cricket: { launch: `launchGame('cricket',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.crMarks[0]=[3,3,3,3,3,3,2];state.crScores=[10,0];state.currentPlayer=0;state.crMult=1;renderCricket();`, last: `cricketHit(6);`, screen: 'screen-cricket' },
  shanghai: { launch: `launchGame('shanghai7',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.shTarget=state.shMaxTarget;state.shRound=state.shMaxTarget;state.currentPlayer=1;state.shScores=[30,20];renderShanghai();`, last: `shEndTurn();`, screen: 'screen-shanghai' },
  bob: { launch: `launchGame('bobs27',${JSON.stringify(['Tom'])},true,'firstto',1,1,501,0);`, toEnd: `state.bobRound[0]=20;state.bobScores[0]=200;renderBob();`, last: `bobThrow(1);`, screen: 'screen-bobs27' },
  halveit: { launch: `hiRandomOrder=false;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});launchGame('halveit',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.hiRound=state.hiSeq.length-1;state.currentPlayer=1;state.hiScores=[100,80];renderHalveIt();`, last: `hiAddPts(0);hiAddPts(0);hiAddPts(0);`, screen: 'screen-halveit' },
  shanghaiDirect: { launch: `launchGame('shanghai7',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.shTarget=3;state.shRound=3;state.currentPlayer=0;renderShanghai();shScore(1);shScore(2);`, last: `shScore(3);`, screen: 'screen-shanghai', want: 2 },
  randomco: { launch: `rcoCount=1;rcoMode='default';launchRandomCheckout(${JSON.stringify(P2)});`, toEnd: `rcoResult(true);`, last: `rcoResult(false);`, screen: 'screen-randomco', want: 2 },
  afgooien: { launch: `afgAssign='random';afgLives=3;afgTeams=0;launchGame('afgooien',${JSON.stringify(['Tom','Henk','Piet'])},true,'firstto',1,1,501,0);`, toEnd: `_afg.players[2].eliminated=true;_afg.players.forEach(function(q){q.score=_afg.target;q.killer=true;});_afg.players[1].score=1;_afg.currentIdx=0;_afg.dartsLeft=3;renderAfgooien();`, last: `afgAttack('Henk',1);`, screen: 'screen-afgooien', want: 3 },
  eliminatie: { launch: `eliDoubleOut=false;eliTarget=301;launchGame('eliminatie',${JSON.stringify(P2)},true,'firstto',1,1,501,0);`, toEnd: `state.eliScores[state.currentPlayer]=state.eliTarget-20;renderEliminatie();`, last: `eliNumQuick(20);eliSubmit();`, screen: 'screen-eliminatie' },
  x01: { launch: `launchGame('501',${JSON.stringify(P2)},false,'firstto',1,1,501,0);`, toEnd: `state.scores[state.currentPlayer]=40;renderGame();`, last: `document.getElementById('score-input').value='40';submitScore();`, screen: 'screen-game' },
  x01Legs: { launch: `launchGame('501',${JSON.stringify(P2)},false,'bestof',3,1,501,0);`, toEnd: `state.legWins=[1,1];state.scores[state.currentPlayer]=40;renderGame();`, last: `document.getElementById('score-input').value='40';submitScore();`, screen: 'screen-game' },
  x01Sets: { launch: `launchGame('501',${JSON.stringify(P2)},false,'firstto',2,2,501,0);`, toEnd: `state.setWins=[1,1];state.legsInSet=[1,1];state.scores[state.currentPlayer]=40;renderGame();`, last: `document.getElementById('score-input').value='40';submitScore();`, screen: 'screen-game' },
  x01Teams: { launch: `_pendingTeams=[0,1,0,1];launchGame('501',['Tom','Piet','Henk','Kees'],false,'firstto',1,1,501,0);`, toEnd: `state.scores=state.scores.map(function(){return 40;});renderGame();`, last: `document.getElementById('score-input').value='40';submitScore();`, screen: 'screen-game', want: 4 },
};
const KEYS = ['bot', 'c', 'gameType', 'lost', 'players', 'solo', 'tm', 'ts', 'v', 'winner'];
const REC = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('darts_last_done') || 'null'));
const RAW = (p) => p.evaluate(() => localStorage.getItem('darts_last_done'));
const FIN = async (p) => { await p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 6000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(350); };
const NEW = async (extra = {}) => { const o = await page(b, Object.assign({ db: DB('Tom', 'Henk', 'Piet', 'Kees'), fast: 10 }, extra)); await open(o.p, 500); return o; };
const SAFE = { darts_hidden_archive: '{"Oud":{"games":1,"wins":0,"totalDarts":0,"totalScore":0,"gameHistory":[]}}', darts_db_before_restore: '{"x":1}', darts_merge_backup: '{"a @1":{}}', darts_correct_backup: '{"b @2":{}}' };

const EXPECT = {
  x01: r => { eq(r.gameType, '501', 'gameType'); eq(r.players, P2, 'spelers'); ok(P2.includes(r.winner), 'winnaar ' + r.winner); eq(r.tm, false, 'geen team'); eq(r.c.x01Start, 501, 'startscore'); },
  x01Legs: r => { eq(r.c.matchFormat, 'bestof', 'format'); eq(r.c.matchN, 3, 'legs'); ok(P2.includes(r.winner), 'winnaar'); eq(r.tm, false, 'geen team'); },
  x01Sets: r => { eq(r.c.matchSets, 2, 'sets'); ok(P2.includes(r.winner), 'winnaar'); eq(r.tm, false, 'geen team'); },
  x01Teams: r => { eq(r.tm, true, 'team'); ok(/ & /.test(r.winner), 'teamnaam ' + r.winner); eq(r.c.teamOf, [0, 1, 0, 1], 'teamOf'); eq(r.players.length, 4, '4 spelers'); },
  atc: r => { eq(r.gameType, 'atc', 'gt'); ok(P2.includes(r.winner), 'winnaar'); eq(r.tm, false, 'geen team'); },
  cricket: r => { eq(r.gameType, 'cricket', 'gt'); ok(P2.includes(r.winner), 'winnaar'); },
  shanghai: r => { eq(r.gameType, 'shanghai7', 'gt'); ok(P2.includes(r.winner), 'winnaar'); },
  shanghaiDirect: r => { eq(r.gameType, 'shanghai7', 'gt'); ok(P2.includes(r.winner), 'winnaar'); },
  bob: r => { eq(r.gameType, 'bobs27', 'gt'); eq(r.players, ['Tom'], 'solo'); eq(r.solo, true, 'solo'); eq(r.winner, null, 'geen winnaar'); eq(r.lost, false, 'niet lost'); },
  halveit: r => { eq(r.gameType, 'halveit', 'gt'); ok(P2.includes(r.winner), 'winnaar'); },
  randomco: r => { eq(r.gameType, 'randomco', 'gt'); ok(P2.includes(r.winner), 'winnaar'); },
  afgooien: r => { eq(r.gameType, 'afgooien', 'gt'); eq(r.players.slice().sort(), ['Henk', 'Piet', 'Tom'], 'spelers'); ok(r.players.includes(r.winner), 'winnaar'); eq(r.tm, false, 'GEEN team bij Afgooien zonder teams'); },
  eliminatie: r => { eq(r.gameType, 'eliminatie', 'gt'); ok(P2.includes(r.winner), 'winnaar'); eq(r.c.eliTarget, 301, 'doel'); },
};

for (const [g, c] of Object.entries(CASES)) {
  await T.t('echte afrondroute ' + g + ': record na Afronden, juiste velden, gameType = die van de entries, darts_live gewist', async () => {
    const { p, errs } = await NEW({ ls: SAFE });
    await p.evaluate(c.launch); await wait(200); await p.evaluate(c.toEnd); await wait(150);
    eq(await RAW(p), null, 'nog geen record vóór het laatste');
    await p.evaluate(c.last); await wait(250);
    eq(await RAW(p), null, 'nog geen record zolang "Potje afronden?" open staat');
    const dbBefore = await p.evaluate(() => localStorage.getItem('darts_db'));
    await FIN(p);
    eq(await p.evaluate(() => _curScreen), c.endScreen || 'screen-win', 'winscherm');
    const r = await REC(p); ok(r, 'record ontbreekt');
    eq(Object.keys(r).sort(), KEYS, 'veldenlijst (geen scores/HTML/sub)'); eq(r.v, 1, 'v'); ok(Math.abs(Date.now() - r.ts) < 60000, 'ts');
    ok(r.c && r.c.gameType === r.gameType, 'c.gameType'); eq(r.lost, false, 'lost'); eq(r.bot, null, 'bot');
    EXPECT[g](r);
    const eg = await p.evaluate((n) => (dbCache[n].gameHistory[0] || {}).gameType, r.players[0]);
    eq(eg, r.gameType, 'gameType gelijk aan dat van de opgeslagen entry');
    eq(await p.evaluate(() => localStorage.getItem('darts_live')), null, 'darts_live gewist');
    ok(await p.evaluate(() => localStorage.getItem('darts_db')) !== dbBefore, 'darts_db is door de bestaande opslag bijgewerkt (niet door ons)');
    for (const k of Object.keys(SAFE)) eq(await p.evaluate(k => localStorage.getItem(k), k), SAFE[k], 'vangnet ' + k + ' ongemoeid');
    if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
  });
}

await T.t("Bob's 27 waarbij iedereen uit is (lost): record met lost:true en zonder winnaar (solo en meerdere spelers)", async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { bobStopNeg = true; launchGame('bobs27', ['Tom'], true, 'firstto', 1, 1, 501, 0); state.bobScores[0] = 0; bobThrow(0); }); await FIN(p);
  let r = await REC(p); eq([r.gameType, r.lost, r.winner, r.solo, r.players], ['bobs27', true, null, false, ['Tom']], 'solo uit');
  await p.evaluate(() => { showScreen('screen-home'); localStorage.removeItem('darts_last_done'); bobStopNeg = true; launchGame('bobs27', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0); state.bobScores = [0, 0]; bobThrow(0); state.bobScores[state.currentPlayer] = 0; bobThrow(0); }); await FIN(p);
  r = await REC(p); eq([r.gameType, r.lost, r.winner, r.players], ['bobs27', true, null, ['Tom', 'Henk']], 'iedereen uit');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('bot als winnaar: bot en winnaar = botnaam (bot komt uit rematchConfig, ook als botPlayerIndex al -1 is)', async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { state.botPlayerIndex = 1; launchGame('501', ['Tom', 'Bot'], false, 'firstto', 1, 1, 501, 0); }); await wait(200);
  await p.evaluate(() => { endGame501('Bot'); }); await wait(500);
  const r = await REC(p); eq([r.bot, r.winner, r.players, r.solo, r.tm], ['Bot', 'Bot', ['Tom', 'Bot'], false, false], 'bot');
  eq(await p.evaluate(() => (dbCache.Bot || null)), null, 'geen entries voor de bot (bestaand gedrag)');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('Afgooien-teams: tm:true en teamnaam als winnaar; daarna een Afgooien zonder teams en een 501 zijn weer tm:false (oud _afg telt niet)', async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { afgAssign = 'random'; afgLives = 3; afgTeams = 2; afgTeamOf = { Tom: 0, Henk: 1, Piet: 0, Kees: 1 }; launchGame('afgooien', ['Tom', 'Henk', 'Piet', 'Kees'], true, 'firstto', 1, 1, 501, 0); }); await wait(300);
  await p.evaluate(() => { _afg.players[1].eliminated = true; _afgFinish(); }); await FIN(p);
  let r = await REC(p); eq([r.gameType, r.tm, r.winner, r.players.slice().sort()], ['afgooien', true, 'Tom & Piet', ['Henk', 'Kees', 'Piet', 'Tom']], 'team');
  await p.evaluate(() => { showScreen('screen-home'); localStorage.removeItem('darts_last_done'); launchGame('501', P2x(), false, 'firstto', 1, 1, 501, 0); function P2x() { return ['Tom', 'Henk']; } state.scores[0] = 40; renderGame(); });
  await p.evaluate(() => { document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p);
  r = await REC(p); eq([r.gameType, r.tm], ['501', false], 'oud _afg.teams (true) mag een 501 niet tot team maken');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('lege of ongeldige teamgegevens = geen team (direct op _doneRecord): _afg.teams niet true, lege members, state.teamOf [] of null', async () => {
  const { p } = await NEW();
  const run = (st, afg) => p.evaluate(([st, afg]) => { localStorage.removeItem('darts_last_done'); const keep = { gt: state.gameType, pl: state.players, to: state.teamOf, tm: state.trnMode, cb: state.trnMatchCallback, afg: typeof _afg !== 'undefined' ? _afg : null };
    state.gameType = st.gt; state.players = st.pl; state.teamOf = st.to; state.trnMode = false; state.trnMatchCallback = null; if (afg !== undefined) window._afg = afg;
    showScreen('screen-home'); _doneRecord('Tom', '', {}); const r = JSON.parse(localStorage.getItem('darts_last_done') || 'null');
    state.gameType = keep.gt; state.players = keep.pl; state.teamOf = keep.to; state.trnMode = keep.tm; state.trnMatchCallback = keep.cb; window._afg = keep.afg; return r && r.tm; }, [st, afg]);
  eq(await run({ gt: 'afgooien', pl: ['Tom', 'Henk'], to: null }, { teams: true, players: [{ members: [] }, { members: [] }] }), false, 'teams:true maar lege members');
  eq(await run({ gt: 'afgooien', pl: ['Tom', 'Henk'], to: null }, { teams: true, players: [] }), false, 'lege spelerslijst');
  eq(await run({ gt: 'afgooien', pl: ['Tom', 'Henk'], to: null }, { teams: 1, players: [{ members: ['Tom'] }] }), false, 'teams is niet exact true');
  eq(await run({ gt: 'afgooien', pl: ['Tom', 'Henk'], to: null }, { teams: false, players: [{ members: ['Tom'] }] }), false, 'teams:false');
  eq(await run({ gt: 'afgooien', pl: ['Tom', 'Henk'], to: null }, null), false, '_afg null');
  eq(await run({ gt: '501', pl: ['Tom', 'Henk'], to: [] }, undefined), false, 'teamOf []');
  eq(await run({ gt: '501', pl: ['Tom', 'Henk'], to: null }, { teams: true, players: [{ members: ['Tom'] }] }), false, 'oud _afg bij een ander spel');
  eq(await run({ gt: '501', pl: ['Tom', 'Piet', 'Henk', 'Kees'], to: [0, 1, 0, 1] }, undefined), true, 'echt team = wel');
  await p.close();
});

await T.t('NIET geschreven bij: toernooiwedstrijd, 121 (Stop), Stop/verlaten, nieuw potje, rematch-start, Ongedaan op de afrondvraag, herladen midden in een potje, stale trnMode; bestaand record blijft byte-gelijk', async () => {
  const SENT = JSON.stringify({ v: 1, ts: 1, gameType: 'cricket', players: ['Oud1'], bot: null, winner: null, solo: true, lost: false, tm: false, c: { gameType: 'cricket' } });
  const { p, errs } = await NEW({ ls: { darts_last_done: SENT } });
  const same = async (w) => eq(await RAW(p), SENT, w + ': record ongewijzigd');
  // toernooiwedstrijd (via de echte callback; showWin wordt niet bereikt)
  await p.evaluate(() => { window.__sw = 0; const s = window.showWin; window.showWin = function () { __sw++; return s.apply(this, arguments); }; const m = { p1: 'Tom', p2: 'Henk', w1: 0, w2: 0, winner: null, done: false }; trn = { format: 'knockout', players: P2y(), bracket: [[m]], gameScore: 501, doubleOut: false, bestOf: 1, ts: 1 }; function P2y() { return ['Tom', 'Henk']; } launchTrnMatchWithStart(m, function (w) { trnRecordLegWin(m, w); }, 0); }); await wait(250);
  await p.evaluate(() => { endGame501('Tom'); }); await wait(400);
  eq(await p.evaluate(() => [__sw, dbCache.Tom.gameHistory[0].gameType]), [0, 'trn-501'], 'toernooi: geen showWin, entry trn-501'); await same('toernooiwedstrijd');
  // 121 + Stop
  await p.evaluate(() => { showScreen('screen-home'); launchGame('checkout121', ['Tom'], true, 'firstto', 1, 1, 501, 0); state.co121Scores[0].attempts = 1; state.co121Scores[0].dartsUsed = [3]; saveCo121Stats(); }); await wait(250);
  eq(await p.evaluate(() => [__sw, dbCache.Tom.gameHistory[0].gameType]), [0, 'checkout121'], '121: geen showWin, entry bij Stop'); await same('121 Stop');
  // verlaten, nieuw potje, rematch-start
  await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); }); await wait(150); await same('nieuw potje');
  await p.evaluate(() => { showScreen('screen-home'); }); await wait(100); await same('verlaten');
  await p.evaluate(() => { localStorage.removeItem('darts_live'); _doRematch(1); }); await wait(250); await same('rematch-start');
  // Ongedaan op de afrondvraag
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); });
  await p.waitForFunction(() => !!document.getElementById('fin-ov')); await same('afrondvraag open'); await p.evaluate(() => document.getElementById('fin-undo').click()); await wait(400); await same('Ongedaan');
  // herladen midden in een potje
  await p.reload(); await wait(800); await same('herladen');
  // stale trnMode: een "vrij" potje dat nog trnMode heeft schrijft niet
  await p.evaluate(() => { showScreen('screen-home'); launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); state.trnMode = true; showWin('Tom', 'x', ''); }); await wait(200);
  await same('stale trnMode');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('duplicaatcontrole: dubbele showWin voor één potje = 1 schrijfactie; twee echte potjes snel achter elkaar (zelfde spelers, zelfde type) = 2 schrijfacties', async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { window.__w = 0; const si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'darts_last_done') __w++; return si.apply(this, arguments); }; });
  const finish501 = async () => { await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); };
  await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); }); await wait(200); await finish501();
  eq(await p.evaluate(() => __w), 1, '1e potje: 1 schrijfactie'); const r1 = await RAW(p);
  await p.evaluate(() => { showWin('Tom', 'nog eens', ''); showWin('Tom', 'nog eens', ''); }); await wait(100);
  eq(await p.evaluate(() => __w), 1, 'dubbele showWin: geen extra schrijfactie'); eq(await RAW(p), r1, 'record byte-gelijk');
  // 2e echt potje, meteen na het eerste: zelfde spelers en type
  await p.evaluate(() => { _doRematch(0); }); await wait(250); await finish501();
  eq(await p.evaluate(() => __w), 2, '2e echt potje wordt NIET onderdrukt');
  const r2 = JSON.parse(await RAW(p)); ok(r2.ts >= JSON.parse(r1).ts, 'ts bijgewerkt'); eq(r2.players, ['Tom', 'Henk'], 'spelers');
  await p.evaluate(() => { _doRematch(1); }); await wait(250); await finish501();
  eq(await p.evaluate(() => __w), 3, '3e potje ook');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('foutisolatie: een opslagfout of een fout in _doneRecord blokkeert het afronden en het winscherm nooit', async () => {
  const { p, errs } = await NEW({ ls: SAFE });
  const f = (wat) => p.evaluate((wat) => { localStorage.removeItem('darts_errlog'); showScreen('screen-home'); localStorage.removeItem('darts_last_done'); launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0);
    if (wat === 'quota') { window.__si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'darts_last_done') throw new Error('QuotaExceeded'); return __si.apply(this, arguments); }; }
    if (wat === 'throw') { window.__dr = window._doneRecord; window._doneRecord = function () { throw new Error('boem'); }; }
    state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }, wat);
  const after = async (wat) => { await FIN(p); const r = await p.evaluate(() => ({ scr: _curScreen, title: document.getElementById('win-title').textContent, live: localStorage.getItem('darts_live'), g: dbCache.Tom.gameHistory.length, rec: localStorage.getItem('darts_last_done'), err: localStorage.getItem('darts_errlog') || '' }));
    eq(r.scr, 'screen-win', wat + ': winscherm'); ok(r.title.length > 0, wat + ': titel gevuld'); eq(r.live, null, wat + ': darts_live gewist'); ok(r.g >= 1, wat + ': potje in darts_db'); eq(r.rec, null, wat + ': geen record'); return r; };
  await f('quota'); let r = await after('opslagfout'); ok(/Quota/.test(r.err), 'fout staat in de foutlog'); await p.evaluate(() => { Storage.prototype.setItem = __si; });
  await f('throw'); r = await after('fout in _doneRecord'); ok(/boem/.test(r.err), 'fout staat in de foutlog (showWinDone)'); await p.evaluate(() => { window._doneRecord = __dr; });
  for (const k of Object.keys(SAFE)) eq(await p.evaluate(k => localStorage.getItem(k), k), SAFE[k], 'vangnet ' + k);
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('bewijs ongemoeid: _doneRecord schrijft alleen darts_last_done (geen darts_db, geen vangnetten, nooit wissen)', async () => {
  const { p } = await NEW({ ls: SAFE });
  const r = await p.evaluate(() => { const w = [], d = []; const si = Storage.prototype.setItem, ri = Storage.prototype.removeItem, cl = Storage.prototype.clear;
    Storage.prototype.setItem = function (k) { w.push(k); return si.apply(this, arguments); }; Storage.prototype.removeItem = function (k) { d.push(k); return ri.apply(this, arguments); }; Storage.prototype.clear = function () { d.push('*'); return cl.apply(this, arguments); };
    const all = () => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_last_done' && k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)]));
    launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); state.botPlayerIndex = -1; showScreen('screen-game'); const before = all(); w.length = 0; d.length = 0;
    _doneRecord('Tom', 'x', {}); const same = all() === before; Storage.prototype.setItem = si; Storage.prototype.removeItem = ri; Storage.prototype.clear = cl; return { w, d, same, rec: !!localStorage.getItem('darts_last_done') }; });
  eq(r.w, ['darts_last_done'], 'alleen deze sleutel geschreven'); eq(r.d, [], 'niets gewist'); ok(r.same, 'alle andere opslag byte-gelijk (darts_db en vangnetten)'); ok(r.rec, 'record geschreven');
  await p.close();
});

await T.t('bron: _doneRecord alleen aangeroepen in de showWin-wrapper (vóór _liveClear), de sleutel alleen daar geschreven, geen lege catch, geen _doneRead/Home-kaart (stap 1)', async () => {
  const src = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  eq((src.match(/_doneRecord\(/g) || []).length, 2, 'definitie + één aanroep'); eq((src.match(/_doneRecord\(arguments/g) || []).length, 1, 'één aanroep');
  const w = src.indexOf('window.showWin=function(){'); const seg = src.slice(w, w + 260);
  ok(seg.indexOf('_doneRecord(arguments') > 0 && seg.indexOf('_doneRecord(arguments') < seg.indexOf('_liveClear()'), 'aanroep vóór _liveClear in de wrapper');
  eq((src.match(/darts_last_done/g) || []).length, 1, 'sleutelnaam alleen in DONE_KEY'); eq((src.match(/_lsSet\(DONE_KEY/g) || []).length, 1, 'één schrijfplek');
  const fn = src.slice(src.indexOf('function _doneRecord('), src.indexOf('// Potje klaar = wissen.')); ok(!/catch\(e\)\{\s*\}/.test(fn), 'geen lege catch'); ok(/_errLog\(e,'_doneRecord'\)/.test(fn), 'fout gelogd');
  ok(!/_doneRecord\(/.test(src.slice(src.indexOf('function _renderHomeDone('), src.indexOf('function quickStart('))), 'de Home-kaart schrijft nooit (geen _doneRecord in _renderHomeDone)');
});

process.exit(T.done());
