// Stale toernooistatus (state.trnMode / trnMatchCallback) mag een zelfstandig potje niet aan een oude toernooicallback koppelen.
// Gedekt: reset in _doRematch (via homeReplay, homeReplayDraw, rematch-keuze, rematch-loting), zelfstandig potje wordt daarna opgeslagen
// (darts_db + darts_last_done, _doneRead geldig), oude toernooimatch ongewijzigd, echte toernooi-leg werkt nog, bron-scan (geen reset in launchGame).
// Niet gedekt: een echte UI-route die de vlag laat staan (niet gevonden), echte iPhone.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('trn-stale');
const b = await browser();
const NEW = async () => { const o = await page(b, { db: DB('Tom', 'Henk', 'Piet', 'Kees'), fast: 10 }); await open(o.p, 500); return o; };
const FIN = async (p) => { await p.waitForFunction(() => !!document.getElementById('fin-ov'), null, { timeout: 6000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(400); };
const out = async (p) => { await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); };
// vrij potje klaar (zet darts_last_config + rematchConfig), dan toernooi-leg starten en zonder Stop naar Home = stale toestand
const stale = async (p) => {
  await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); }); await wait(200); await out(p); await FIN(p);
  await p.evaluate(() => { showScreen('screen-home'); const m = { p1: 'Piet', p2: 'Kees', w1: 0, w2: 0, winner: null, done: false }; trn = { format: 'knockout', players: ['Piet', 'Kees'], bracket: [[m]], gameScore: 501, doubleOut: false, bestOf: 3, ts: 1 }; window.__m = m; window.__cb = 0; launchTrnMatchWithStart(m, function (w) { __cb++; trnRecordLegWin(m, w); }, 0); }); await wait(200);
  await p.evaluate(() => showScreen('screen-home')); await wait(150);
  const s = await p.evaluate(() => ({ t: state.trnMode, cb: !!state.trnMatchCallback })); eq(s, { t: true, cb: true }, 'voorwaarde: stale toestand aanwezig');
  return await p.evaluate(() => ({ m: JSON.stringify(__m), tom: dbCache.Tom.gameHistory.length, ts: JSON.parse(localStorage.getItem('darts_last_done')).ts }));
};
const assertFree = async (p, base, label) => {
  eq(await p.evaluate(() => [state.trnMode, state.trnMatchCallback]), [false, null], label + ': stale vlag en callback gewist');
  await out(p); await FIN(p);
  eq(await p.evaluate(() => _curScreen), 'screen-win', label + ': winscherm');
  const r = await p.evaluate(() => ({ rec: JSON.parse(localStorage.getItem('darts_last_done')), rd: _doneRead(), tom: dbCache.Tom.gameHistory.length, henk: dbCache.Henk.gameHistory.length, gt: dbCache.Tom.gameHistory[0].gameType, m: JSON.stringify(__m), cb: __cb }));
  ok(r.rec.ts > base.ts, label + ': nieuw darts_last_done'); eq([r.rec.gameType, r.rec.players], ['501', ['Tom', 'Henk']], label + ': record');
  ok(r.rd && r.rd.gameType === '501' && r.rd.players.join() === 'Tom,Henk', label + ': _doneRead geldig'); eq([r.tom, r.henk], [base.tom + 1, base.tom + 1], label + ': entries in darts_db'); eq(r.gt, '501', label + ': geen trn-501-entry');
  eq(r.m, base.m, label + ': oude toernooimatch ongewijzigd'); eq(r.cb, 0, label + ': oude toernooicallback niet aangeroepen');
};

await T.t('homeReplay na stale trnMode: reset, potje afgerond en opgeslagen (db + darts_last_done), _doneRead geldig, toernooimatch ongewijzigd', async () => {
  const { p, errs } = await NEW(); const base = await stale(p); await p.evaluate(() => homeReplay(0)); await wait(300); await assertFree(p, base, 'homeReplay');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await T.t('homeReplayDraw (loting) na stale trnMode: zelfde', async () => {
  const { p, errs } = await NEW(); const base = await stale(p); await p.evaluate(() => homeReplayDraw()); await p.waitForFunction(() => state.gameType === '501' && _curScreen === 'screen-game' && state.players.length === 2 && !document.querySelector('#game-sheet .rm-pl'), null, { timeout: 9000 }); await wait(300);
  await assertFree(p, base, 'homeReplayDraw'); if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await T.t('rematch()-keuze en direct _doRematch na stale trnMode: zelfde', async () => {
  const { p, errs } = await NEW(); let base = await stale(p);
  await p.evaluate(() => { rematchConfig = JSON.parse(localStorage.getItem('darts_last_config')).c; rematch(); }); await p.waitForSelector('#game-sheet .rm-pl'); await p.evaluate(() => document.querySelector('#game-sheet .rm-pl').click()); await wait(300);
  await assertFree(p, base, 'rematch-keuze'); await p.close();
  const o = await NEW(); base = await stale(o.p); await o.p.evaluate(() => { rematchConfig = JSON.parse(localStorage.getItem('darts_last_config')).c; _doRematch(1); }); await wait(300);
  await assertFree(o.p, base, '_doRematch(1)'); if (errs.length || o.errs.length) throw new Error('pageerror ' + (errs[0] || o.errs[0])); await o.p.close();
});
await T.t('gewone rematch (zonder stale toestand) blijft werken: nieuw record, vlaggen onveranderd false', async () => {
  const { p } = await NEW(); await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], false, 'firstto', 1, 1, 501, 0); }); await wait(200); await out(p); await FIN(p);
  const t0 = await p.evaluate(() => JSON.parse(localStorage.getItem('darts_last_done')).ts); await wait(20);
  await p.evaluate(() => _doRematch(0)); await wait(300); eq(await p.evaluate(() => [state.trnMode, state.trnMatchCallback]), [false, null], 'vlaggen'); await out(p); await FIN(p);
  const r = await p.evaluate(() => ({ ts: JSON.parse(localStorage.getItem('darts_last_done')).ts, rd: !!_doneRead() })); ok(r.ts > t0 && r.rd, 'nieuw geldig record'); await p.close();
});
await T.t('echte toernooi-leg blijft lopen: vlag aan na launchTrnMatchWithStart, callback aangeroepen met de winnaar, vlag daarna uit, geen darts_last_done', async () => {
  const { p, errs } = await NEW();
  await p.evaluate(() => { const m = { p1: 'Piet', p2: 'Kees', w1: 0, w2: 0, winner: null, done: false }; trn = { format: 'knockout', players: ['Piet', 'Kees'], bracket: [[m]], gameScore: 501, doubleOut: false, bestOf: 3, ts: 1 }; window.__m = m; window.__cb = []; launchTrnMatchWithStart(m, function (w) { __cb.push(w); trnRecordLegWin(m, w); }, 0); }); await wait(250);
  eq(await p.evaluate(() => [state.trnMode, !!state.trnMatchCallback, state.players]), [true, true, ['Piet', 'Kees']], 'vlag aan');
  await out(p); await wait(900);
  const r = await p.evaluate(() => ({ cb: __cb, t: state.trnMode, c: state.trnMatchCallback, w1: __m.w1, w2: __m.w2, rec: localStorage.getItem('darts_last_done') }));
  eq(r.cb.length, 1, 'callback precies één keer'); ok(['Piet', 'Kees'].includes(r.cb[0]), 'winnaar uit de match'); eq([r.t, r.c], [false, null], 'vlag daarna uit'); eq(r.w1 + r.w2, 1, 'leg geteld'); eq(r.rec, null, 'trn-leg schrijft geen darts_last_done');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await T.t('bron: reset staat in _doRematch vóór launchGame; niet in launchGame; _doRematch-aanroepen zijn vrije starts; toernooi start alleen via launchTrnMatchWithStart', async () => {
  const src = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const a = src.indexOf('function _doRematch('), z = src.indexOf('function quickScore('); const fn = src.slice(a, z);
  ok(fn.indexOf('state.trnMode=false;state.trnMatchCallback=null;') > 0 && fn.indexOf('state.trnMode=false;state.trnMatchCallback=null;') < fn.indexOf('launchGame('), 'reset vóór launchGame in _doRematch');
  const l = src.indexOf('function launchGame('); const lg = src.slice(l, src.indexOf('\nfunction ', l + 10)); ok(!/trnMode\s*=\s*false|trnMatchCallback\s*=\s*null/.test(lg), 'geen reset in launchGame');
  ok(!/_doRematch/.test(src.slice(src.indexOf('function launchTrnMatchWithStart('), src.indexOf('function launchGame('))), 'toernooi-start gebruikt _doRematch niet');
  eq((src.match(/launchTrnMatchWithStart\(/g) || []).length, 2, 'definitie + één aanroep (trnConfirmStart)');
});
process.exit(T.done());
