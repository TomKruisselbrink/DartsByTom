// Stap 2 van darts_last_done: _doneRead() leest en valideert het record (alleen lezen). Gedekt: geldig record na echte afrondroutes,
// ontbrekende speler, verwijderd/gecorrigeerd potje, ongeldige winnaar, tijdsmarge, corrupte/ongeldige opslag (geen crash), niets wordt
// geschreven of gewist (record byte-gelijk, darts_db gelijk, geen setItem/removeItem behalve de foutlog), bron-scan.
// Niet gedekt: weergave (stap 3), echte iPhone.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('last-done-read');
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
const FIN = async (p) => { await p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 6000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(350); };
const NEW = async (extra = {}) => { const o = await page(b, Object.assign({ db: DB('Tom', 'Henk', 'Piet', 'Kees'), fast: 10 }, extra)); await open(o.p, 500); return o; };
const RAW = (p) => p.evaluate(() => localStorage.getItem('darts_last_done'));
const READ = (p) => p.evaluate(() => _doneRead());
const f501 = async (p, players = ['Tom', 'Henk']) => { await p.evaluate((pl) => { showScreen('screen-home'); launchGame('501', pl, false, 'firstto', 1, 1, 501, 0); }, players); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); };

for (const [g, c] of Object.entries(CASES)) {
  await T.t('echte afrondroute ' + g + ': _doneRead geeft het geldige record terug (zelfde winnaar/spelers/type als opgeslagen)', async () => {
    const { p, errs } = await NEW();
    await p.evaluate(c.launch); await wait(200); await p.evaluate(c.toEnd); await wait(150); await p.evaluate(c.last); await wait(250); await FIN(p);
    const raw = JSON.parse(await RAW(p)), r = await READ(p);
    ok(r, 'record moet geldig zijn voor ' + g + ' (gekregen null)');
    eq([r.gameType, r.players, r.winner, r.solo, r.lost, r.tm, r.bot, r.ts], [raw.gameType, raw.players, raw.winner, raw.solo, raw.lost, raw.tm, raw.bot, raw.ts], 'velden gelijk aan opgeslagen');
    eq(r.winnerHidden, false, 'winnaar niet verborgen');
    if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
  });
}

await T.t("Bob's 27 uit (lost), bot als winnaar en Afgooien-teams: geldig teruggelezen met juiste vlaggen", async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { bobStopNeg = true; launchGame('bobs27', ['Tom'], true, 'firstto', 1, 1, 501, 0); state.bobScores[0] = 0; bobThrow(0); }); await FIN(p);
  let r = await READ(p); ok(r, 'bob lost'); eq([r.lost, r.winner, r.winnerHidden], [true, null, false], 'bob lost');
  await p.evaluate(() => { showScreen('screen-home'); state.botPlayerIndex = 1; launchGame('501', ['Tom', 'Bot'], false, 'firstto', 1, 1, 501, 0); }); await wait(200);
  await p.evaluate(() => { endGame501('Bot'); }); await wait(500);
  r = await READ(p); ok(r, 'bot'); eq([r.bot, r.winner, r.players], ['Bot', 'Bot', ['Tom', 'Bot']], 'bot-winnaar');
  await p.evaluate(() => { showScreen('screen-home'); afgAssign = 'random'; afgLives = 3; afgTeams = 2; afgTeamOf = { Tom: 0, Henk: 1, Piet: 0, Kees: 1 }; launchGame('afgooien', ['Tom', 'Henk', 'Piet', 'Kees'], true, 'firstto', 1, 1, 501, 0); }); await wait(300);
  await p.evaluate(() => { _afg.players[1].eliminated = true; _afgFinish(); }); await FIN(p);
  r = await READ(p); ok(r, 'afgooien teams'); eq([r.tm, r.winner], [true, 'Tom & Piet'], 'teamwinnaar');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('X01 2 tegen 2: teamwinnaar geldig; teamnaam die niet bij de winnende spelers past = null', async () => {
  const { p } = await NEW();
  await p.evaluate(() => { showScreen('screen-home'); _pendingTeams = [0, 1, 0, 1]; launchGame('501', ['Tom', 'Piet', 'Henk', 'Kees'], false, 'firstto', 1, 1, 501, 0); }); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p);
  const r = await READ(p); ok(r && r.tm && / & /.test(r.winner), 'team geldig ' + JSON.stringify(r && r.winner));
  const bad = await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('darts_last_done')); x.winner = 'Tom & Kees'; localStorage.setItem('darts_last_done', JSON.stringify(x)); const a = _doneRead(); x.winner = x.winner === 'Tom & Kees' ? 'Kees & Henk' : 'x'; return a; });
  ok(bad === null || bad.winner !== 'Tom & Kees', 'onjuist team niet geldig');
  await p.close();
});

await T.t('ontbrekende speler: een speler die niet meer in dbCache staat (of geen geschiedenis heeft) = null; de opslag blijft ongemoeid', async () => {
  const { p } = await NEW(); await f501(p); const raw = await RAW(p); ok(await READ(p), 'eerst geldig');
  eq(await p.evaluate(() => { const k = dbCache.Henk; delete dbCache.Henk; const a = _doneRead(); dbCache.Henk = k; return a; }), null, 'Henk weg');
  eq(await p.evaluate(() => { const k = dbCache.Tom.gameHistory; dbCache.Tom.gameHistory = null; const a = _doneRead(); dbCache.Tom.gameHistory = k; return a; }), null, 'geen gameHistory');
  eq(await RAW(p), raw, 'record ongewijzigd'); ok(await READ(p), 'na herstel weer geldig'); await p.close();
});

await T.t('verwijderd potje (entry weg uit een van de spelers) = null; de bot hoeft geen entry te hebben', async () => {
  const { p } = await NEW(); await f501(p); const raw = await RAW(p);
  eq(await p.evaluate(() => { const h = dbCache.Henk.gameHistory; const e = h.shift(); const a = _doneRead(); h.unshift(e); return a; }), null, 'entry van Henk verwijderd');
  eq(await p.evaluate(() => { const h = dbCache.Tom.gameHistory; const e = h.shift(); const a = _doneRead(); h.unshift(e); return a; }), null, 'entry van Tom verwijderd');
  eq(await p.evaluate(() => { const h = dbCache.Tom.gameHistory; const e = h[0]; e.gameType = 'cricket'; const a = _doneRead(); e.gameType = '501'; return a; }), null, 'ander spelsoort');
  eq(await RAW(p), raw, 'record ongewijzigd'); await p.close();
});

await T.t('gecorrigeerd potje: geen (verouderde) winnaar getoond, record zelf blijft geldig met winnerHidden', async () => {
  const { p } = await NEW(); await f501(p); const raw = await RAW(p);
  const r = await p.evaluate(() => { const e = dbCache.Tom.gameHistory[0]; e.corrected = { from: 'g-oud', at: Date.now() }; const a = _doneRead(); delete e.corrected; return a; });
  ok(r, 'record blijft bestaan'); eq([r.winner, r.winnerHidden], [null, true], 'winnaar verborgen');
  const r2 = await p.evaluate(() => { const e = dbCache.Henk.gameHistory[0]; e.corrected = { from: 'g-oud', at: 1 }; const a = _doneRead(); delete e.corrected; return a; }); eq([r2.winner, r2.winnerHidden], [null, true], 'ook via de tegenstander');
  eq(await RAW(p), raw, 'record ongewijzigd'); eq((await READ(p)).winnerHidden, false, 'na herstel weer normaal'); await p.close();
});

await T.t('ongeldige winnaar: winnaar komt niet overeen met won in de actuele gegevens (omdraaien, twee winnaars, niemand), onbekende winnaar = null', async () => {
  const { p } = await NEW(); await f501(p); const raw = JSON.parse(await RAW(p)); const w = raw.winner, l = w === 'Tom' ? 'Henk' : 'Tom';
  const t = (fn) => p.evaluate((src) => { const f = new Function('H', src); const a = f({ Tom: dbCache.Tom.gameHistory[0], Henk: dbCache.Henk.gameHistory[0] }); return a; }, fn);
  eq(await t(`const o={Tom:H.Tom.won,Henk:H.Henk.won};H.Tom.won=!H.Tom.won;H.Henk.won=!H.Henk.won;const a=_doneRead();H.Tom.won=o.Tom;H.Henk.won=o.Henk;return a;`), null, 'won omgedraaid');
  eq(await t(`const o={Tom:H.Tom.won,Henk:H.Henk.won};H.Tom.won=true;H.Henk.won=true;const a=_doneRead();H.Tom.won=o.Tom;H.Henk.won=o.Henk;return a;`), null, 'twee winnaars');
  eq(await t(`const o={Tom:H.Tom.won,Henk:H.Henk.won};H.Tom.won=false;H.Henk.won=false;const a=_doneRead();H.Tom.won=o.Tom;H.Henk.won=o.Henk;return a;`), null, 'geen winnaar');
  const set = (patch) => p.evaluate((patch) => { const x = JSON.parse(localStorage.getItem('darts_last_done')); Object.assign(x, patch); localStorage.setItem('darts_last_done', JSON.stringify(x)); return _doneRead(); }, patch);
  eq(await set({ winner: 'Iemand' }), null, 'winnaar niet bij de spelers'); eq(await set({ winner: l }), null, 'verliezer als winnaar');
  eq(await set({ winner: Bot() }), null, 'bot als winnaar zonder bot');
  const ok1 = await set({ winner: w }); ok(ok1 && ok1.winner === w, 'terugzetten = weer geldig'); await p.close();
  function Bot() { return 'Bot'; }
});

await T.t('tijdsmarge: entry binnen ±10 s geldig, daarbuiten null; kiest per speler de dichtstbijzijnde', async () => {
  const { p } = await NEW(); await f501(p);
  const at = (d) => p.evaluate((d) => { const e = dbCache.Tom.gameHistory[0]; const o = e.ts; e.ts = JSON.parse(localStorage.getItem('darts_last_done')).ts + d; const a = _doneRead(); e.ts = o; return !!a; }, d);
  eq([await at(0), await at(9000), await at(-9000), await at(10000), await at(10001), await at(-10001), await at(60000)], [true, true, true, true, false, false, false], 'marge');
  await p.close();
});

await T.t('corrupte of ongeldige opslag: nooit een crash, altijd null, record niet aangepast of gewist door _doneRead', async () => {
  const { p, errs } = await NEW(); await f501(p); const good = JSON.parse(await RAW(p));
  const m = (o) => Object.assign(JSON.parse(JSON.stringify(good)), o);
  const rawCases = { 'geen JSON': 'garbage{', leeg: '', 'null': 'null', 'string': '"x"', 'getal': '42', 'array': '[]', 'leeg object': '{}', 'half': JSON.stringify(good).slice(0, 40) };
  const objCases = { 'v2': m({ v: 2 }), 'v string': m({ v: '1' }), 'ts NaN': m({ ts: null }), 'ts negatief': m({ ts: -5 }), 'ts string': m({ ts: '1' }),
    'trn-501': m({ gameType: 'trn-501', c: Object.assign({}, good.c, { gameType: 'trn-501' }) }), 'checkout121': m({ gameType: 'checkout121', c: Object.assign({}, good.c, { gameType: 'checkout121' }) }),
    '__proto__': m({ gameType: '__proto__' }), 'type getal': m({ gameType: 5 }), 'c ander type': m({ c: Object.assign({}, good.c, { gameType: 'cricket' }) }), 'c ontbreekt': m({ c: null }), 'c array': m({ c: [] }),
    'spelers leeg': m({ players: [] }), 'spelers geen array': m({ players: 'Tom' }), 'spelers dubbel': m({ players: ['Tom', 'Tom'] }), 'speler getal': m({ players: ['Tom', 5] }), 'speler leeg': m({ players: ['Tom', ''] }),
    'te veel spelers': m({ players: Array.from({ length: 13 }, (_, i) => 'P' + i) }), 'speler enorm': m({ players: ['Tom', 'x'.repeat(500)] }), 'onbekende speler': m({ players: ['Tom', 'Niemand'] }),
    '__proto__ speler': m({ players: ['__proto__', 'Tom'] }), 'constructor speler': m({ players: ['constructor', 'Tom'] }),
    'bot niet in spelers': m({ bot: 'Bot' }), 'bot getal': m({ bot: 7 }), 'winner object': m({ winner: { a: 1 } }), 'winner getal': m({ winner: 3 }),
    'solo met winnaar': m({ solo: true }), 'lost met winnaar': m({ lost: true }), 'solo bij 2 spelers zonder winnaar': m({ solo: true, winner: null }),
    'flags geen boolean': m({ solo: 0 }), 'tm geen boolean': m({ tm: 'ja' }), 'teamOf verkeerde lengte': m({ c: Object.assign({}, good.c, { teamOf: [0, 1, 0] }) }), 'teamOf waarden': m({ c: Object.assign({}, good.c, { teamOf: [0, 7] }) }),
    'tm zonder teamOf': m({ tm: true }), 'x01Start tekst': m({ c: Object.assign({}, good.c, { x01Start: '501' }) }), 'x01Start Infinity-achtig': m({ c: Object.assign({}, good.c, { x01Start: 1e12 }) }), 'matchN negatief': m({ c: Object.assign({}, good.c, { matchN: -1 }) }),
    'matchFormat object': m({ c: Object.assign({}, good.c, { matchFormat: {} }) }), 'doubleOut tekst': m({ c: Object.assign({}, good.c, { doubleOut: 'ja' }) }) };
  const out = await p.evaluate(({ rawCases, objCases }) => {
    const res = {}; const dbs = JSON.stringify(dbCache);
    const run = (k, raw) => { localStorage.setItem('darts_last_done', raw); let thrown = null, v; try { v = _doneRead(); } catch (e) { thrown = String(e); } res[k] = { thrown, v: v === null ? 'null' : 'NIET-NULL', same: localStorage.getItem('darts_last_done') === raw }; };
    for (const k in rawCases) run('raw:' + k, rawCases[k]); for (const k in objCases) run('obj:' + k, JSON.stringify(objCases[k]));
    localStorage.removeItem('darts_last_done'); res.__none = { v: String(_doneRead()) };
    const gi = Storage.prototype.getItem; Storage.prototype.getItem = function () { throw new Error('SecurityError'); }; try { res.__getItemThrows = { v: String(_doneRead()) }; } catch (e) { res.__getItemThrows = { thrown: String(e) }; } Storage.prototype.getItem = gi;
    res.__dbSame = { v: JSON.stringify(dbCache) === dbs }; return res; }, { rawCases, objCases });
  for (const [k, v] of Object.entries(out)) { if (k === '__none' || k === '__getItemThrows') { eq(v, { v: 'null' }, k); continue; } if (k === '__dbSame') { ok(v.v, 'dbCache onaangetast'); continue; }
    eq(v.thrown, null, k + ': geen exception'); eq(v.v, 'null', k + ': moet null geven'); ok(v.same, k + ': opgeslagen tekst niet aangepast'); }
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('alleen lezen: _doneRead schrijft/wist niets (geen setItem/removeItem/clear; bij corrupte JSON hooguit de bestaande foutlog); record en darts_db byte-gelijk', async () => {
  const { p } = await NEW({ ls: { darts_hidden_archive: '{"O":{}}', darts_db_before_restore: '{"x":1}', darts_merge_backup: '{}', darts_correct_backup: '{}' } }); await f501(p);
  const r = await p.evaluate(() => { const w = [], d = []; const si = Storage.prototype.setItem, ri = Storage.prototype.removeItem, cl = Storage.prototype.clear;
    Storage.prototype.setItem = function (k) { w.push(k); return si.apply(this, arguments); }; Storage.prototype.removeItem = function (k) { d.push(k); return ri.apply(this, arguments); }; Storage.prototype.clear = function () { d.push('*'); return cl.apply(this, arguments); };
    const snap = () => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)]));
    const s0 = snap(); _doneRead(); _doneRead(); const goodW = w.slice(), goodD = d.slice(), s1 = snap(); w.length = 0; d.length = 0;
    localStorage.setItem('darts_last_done', 'kapot{'); const s2 = snap(); w.length = 0; _doneRead(); const bad = w.slice(), badD = d.slice(), s3 = snap();
    Storage.prototype.setItem = si; Storage.prototype.removeItem = ri; Storage.prototype.clear = cl; return { goodW, goodD, same1: s0 === s1, bad, badD, same2: s2 === s3 }; });
  eq(r.goodW, [], 'geldig: geen schrijfacties'); eq(r.goodD, [], 'geldig: niets gewist'); ok(r.same1, 'geldig: alle opslag gelijk');
  ok(r.bad.every(k => k === 'darts_errlog'), 'corrupt: alleen foutlog (' + r.bad + ')'); eq(r.badD, [], 'corrupt: niets gewist'); ok(r.same2, 'corrupt: alle andere opslag gelijk, record niet aangepast of gewist');
  await p.close();
});

await T.t('geen invloed op afronden: een potje afronden met een corrupt of verouderd record ervoor werkt en overschrijft het met een geldig record', async () => {
  const { p } = await NEW({ ls: { darts_last_done: 'kapot{' } }); eq(await READ(p), null, 'corrupt = null'); await f501(p);
  const r = await READ(p); ok(r && r.gameType === '501', 'nieuw potje geldig teruggelezen'); await p.close();
});

await T.t('bron: _doneRead leest alleen (geen setItem/removeItem/_lsSet/saveDB in de functie), gebruikt dbCache en geen Home-kaart/render (stap 3)', async () => {
  const src = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const a = src.indexOf('function _doneRead('), z = src.indexOf('// Potje klaar = wissen.'); ok(a > 0 && z > a, 'functie gevonden'); const fn = src.slice(a, z);
  ok(!/setItem|removeItem|_lsSet|saveDB|clear\(|innerHTML|getDB\(/.test(fn), 'geen schrijven, geen html, geen getDB'); ok(/dbCache/.test(fn), 'dbCache'); ok(!/catch\(e\)\{\s*\}/.test(fn), 'geen lege catch');
  eq((src.match(/_doneRead\(/g) || []).length, 2, 'definitie + één aanroep (alleen _renderHomeDone)'); ok(/var r=_doneRead\(\)/.test(src.slice(src.indexOf('function _renderHomeDone('), src.indexOf('function quickStart('))), 'enige aanroep staat in _renderHomeDone');
});

process.exit(T.done());
