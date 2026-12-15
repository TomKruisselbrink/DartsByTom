// Fase 3 — kantinescherm (liggend ≥ 1000 px) en "Verder waar je was". Draaien: node tests/core/fase3.mjs.
// Met REF=<map met oude index.html>: telefoonmaten van het 501-scherm pixel-gelijk aan die versie.
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('fase3');
const L501 = `launchGame('501',['Tom','Henk'],true,'firstto',3,1,501,0);state.scores[0]=121;renderGame();`;
const metric = () => { const sc = document.querySelector('#sb-players .x-score'), pad = document.querySelector('.x01-pad').getBoundingClientRect(), gc = document.getElementById('game-controls').getBoundingClientRect();
  const hits = [...document.querySelectorAll('#screen-game button')].filter(e => { const q = e.getBoundingClientRect(); return q.height > 2 && q.bottom > gc.top + 1 && q.top < gc.bottom - 1 && q.right > gc.left + 1 && q.left < gc.right - 1; }).length;
  return { font: parseFloat(getComputedStyle(sc).fontSize), padW: pad.width, hits, ov: document.documentElement.scrollWidth > innerWidth + 1 }; };
// 4D-1c (akkoord Tom 25-11): invoerdock clamp(380px, 32vw, 600px) i.p.v. max. 520 px
for (const [w, h, min] of [[1920, 1080, 160], [1280, 800, 110], [1600, 900, 120]]) await S.t(`501 liggend ${w}×${h}: score ≥ ${min}px, numpad ≤ 600px, niets onder de spelbalk`, async () => {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
  await p.evaluate(L501); await wait(250); const r = await p.evaluate(metric);
  ok(r.font >= min, 'score ' + r.font); ok(r.padW <= 600.5, 'numpad ' + r.padW); eq(r.hits, 0, 'knoppen onder spelbalk'); ok(!r.ov, 'overloop');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await S.t('oefenspellen liggend 1280×800 en 1366×768: invoer rechts, doel links, niets onder de spelbalk', async () => {
  const G = { bobs27: `launchGame('bobs27',['Tom','Henk'],true,'firstto',1,1,501,0);`, atc: `launchGame('atc',['Tom','Henk'],true,'firstto',1,1,501,0);`, shanghai7: `launchGame('shanghai7',['Tom','Henk','Piet','Kees'],true,'firstto',1,1,501,0);`, checkout121: `launchGame('checkout121',['Tom','Henk','Piet','Kees'],true,'firstto',1,1,501,0);`, cricket: `launchGame('cricket',['Tom','Henk'],true,'firstto',1,1,501,0);`, randomco: `rcoCount=10;launchRandomCheckout(['Tom','Henk','Piet','Kees']);` };
  const bad = [];
  for (const [w, h] of [[1280, 800], [1366, 768]]) {
    const { p, errs } = await page(b, { db: DB('Tom', 'Henk', 'Piet', 'Kees'), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    for (const [g, L] of Object.entries(G)) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(L); await wait(250);
      const r = await p.evaluate(() => { const sc = document.querySelector('.screen.active'), inp = sc.querySelector('.g-input').getBoundingClientRect(), gc = document.getElementById('game-controls').getBoundingClientRect();
        const left = (sc.querySelector('.g-target') || sc.querySelector('#cricket-board')).getBoundingClientRect();
        const hits = [...sc.querySelectorAll('button')].filter(e => { const q = e.getBoundingClientRect(); return q.height > 2 && q.bottom > gc.top + 1 && q.top < gc.bottom - 1 && q.right > gc.left + 1 && q.left < gc.right - 1; }).map(e => e.textContent.trim().slice(0, 12));
        return { right: inp.left > left.right, inpW: inp.width, hits, ov: document.documentElement.scrollWidth > innerWidth + 1 }; });
      if (!r.right) bad.push(`${w} ${g}: invoer niet rechts`); if (r.inpW > 520.5) bad.push(`${w} ${g}: invoer ${r.inpW}px`);
      if (r.hits.length) bad.push(`${w} ${g}: onder balk ${r.hits.join(',')}`); if (r.ov) bad.push(`${w} ${g}: overloop`);
    }
    if (errs.length) bad.push('pageerror ' + errs[0]); await p.close();
  }
  ok(!bad.length, bad.join(' | '));
});
await S.t('laatste potje opnieuw: met een bewaard onafgemaakt potje vraagt AP1 eerst (Annuleren = alles intact, Vervangen = precies één nieuwe start)', async () => {
  // Sinds AP1 (route 2) staat er na het herladen een onafgemaakt potje in darts_live; dat blijft bewust staan (niet wissen):
  // de tik op de beginner moet dan eerst "Lopend potje vervangen?" vragen.
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), fast: 10, seedOnce: true }); await open(p, 500);
  eq(await p.evaluate(() => document.getElementById('home-last').hidden), true, 'verborgen zonder vorig spel');
  await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], false, 'bestof', 3, 1, 301, 0); }); await wait(200);
  await p.reload(); await wait(700); await p.evaluate(() => { try { closeGameSheet(); } catch (e) {} showScreen('screen-home'); }); await wait(200);
  const r = await p.evaluate(() => { const el = document.getElementById('home-last'); return { hid: el.hidden, t: el.innerText, btn: [...el.querySelectorAll('.hl-btns button')].map(x => x.textContent.trim()) }; });
  ok(!r.hid, 'kaart zichtbaar'); ok(/301/.test(r.t) && /Single out/.test(r.t) && /Best of 3/.test(r.t), 'titel: ' + r.t.replace(/\n/g, ' | ')); eq(r.btn, ['Tom', 'Henk', 'Loting'], 'knoppen');
  const LIVE0 = await p.evaluate(() => localStorage.getItem('darts_live')); ok(!!LIVE0 && JSON.parse(LIVE0).state.players.join() === 'Tom,Henk', 'er staat een onafgemaakt potje (301) in darts_live');
  await p.evaluate(() => { document.querySelectorAll('.ask-ov').forEach(e => e.remove()); window.__n = 0; window.__o = window.__o || { launchGame }; launchGame = function () { __n++; return __o.launchGame.apply(this, arguments); }; });
  const ASK = () => p.evaluate(() => { const o = document.querySelectorAll('.ask-ov'); const f = o[0]; return f ? { n: o.length, t: f.querySelector('.ask-t').textContent, s: f.querySelector('.ask-s').textContent, no: f.querySelector('.ask-no').textContent, yes: f.querySelector('.ask-yes').textContent } : null; });
  const SNAP = () => p.evaluate(() => JSON.stringify({ live: localStorage.getItem('darts_live'), scr: _curScreen, rc: rematchConfig, st: state.players, sc: state.scores, last: localStorage.getItem('darts_last_config') }));
  const TXT = { n: 1, t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen' };
  const HENK = () => p.evaluate(() => [...document.querySelectorAll('#home-last .hl-btns button')][1].click());
  // 1. tik op Henk → vraag, nog geen start
  const s0 = await SNAP(); await HENK(); await wait(250);
  eq(await ASK(), TXT, 'AP1-vraag'); eq(await p.evaluate(() => __n), 0, 'nog geen start'); eq(await SNAP(), s0, 'niets gewijzigd vóór het antwoord');
  // 2. Annuleren → alles intact, geen start
  await p.evaluate(() => document.querySelector('.ask-no').click()); await wait(400);
  eq(await ASK(), null, 'dialoog weg'); eq(await p.evaluate(() => __n), 0, 'geen start na Annuleren');
  eq(await p.evaluate(() => localStorage.getItem('darts_live')), LIVE0, 'darts_live byte-gelijk na Annuleren'); eq(await SNAP(), s0, 'state, scherm, rematchConfig en darts_last_config intact');
  eq(await p.evaluate(() => _curScreen), 'screen-home', 'nog op Home');
  // 3. opnieuw tikken, nu Vervangen → precies één start, geen tweede vraag, nieuw potje
  await HENK(); await wait(250); eq((await ASK()).t, TXT.t, 'tweede vraag');
  await p.evaluate(() => document.querySelector('.ask-yes').click()); await wait(500);
  eq(await p.evaluate(() => __n), 1, 'launchGame precies één keer'); eq(await ASK(), null, 'geen tweede vraag');
  const g = await p.evaluate(() => ({ scr: _curScreen, gt: state.gameType, st: state.x01Start, cur: state.players[state.currentPlayer], fmt: state.matchFormat, n: state.matchN, dbl: state.doubleOut }));
  eq(g, { scr: 'screen-game', gt: '501', st: 301, cur: 'Henk', fmt: 'bestof', n: 3, dbl: false }, 'gestart: hetzelfde spel met Henk als beginner');
  const L1 = await p.evaluate(() => JSON.parse(localStorage.getItem('darts_live'))); ok(L1 && L1.state.players.join() === 'Tom,Henk' && L1.state.currentPlayer === 1, 'darts_live = het nieuwe potje (Henk begint)');
  ok(JSON.stringify(L1) !== LIVE0, 'het oude potje is vervangen');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
await S.t('verder waar je was: verwijderde speler = geen kaart; rare naam veilig; Engels', async () => {
  const X = 'A<b>"\'&';
  const cfg = { c: { players: [X, 'Henk'], gameType: 'cricket', botName: null, doubleOut: true, matchN: 1, matchSets: 1, matchFormat: 'firstto', x01Start: 501 }, ts: Date.now() };
  const { p, errs } = await page(b, { db: DB(X, 'Henk'), ls: { darts_last_config: JSON.stringify(cfg), lang: 'en' }, fast: 10 }); await open(p, 700);
  const r = await p.evaluate(() => { const el = document.getElementById('home-last'); return { hid: el.hidden, t: el.innerText, inj: !!el.querySelector('b b, .hl-btns b') }; });
  ok(!r.hid, 'zichtbaar'); ok(/^New game\b/i.test(r.t) && /Play last game again/i.test(r.t) && /Who starts/i.test(r.t) && !/Pick up where you left off/i.test(r.t), 'Engels (O4: groepslabel New game, titel Play last game again): ' + r.t.replace(/\n/g, ' | ')); ok(r.t.includes(X), 'naam als tekst'); ok(!r.inj, 'geen HTML uit naam');
  await p.evaluate(n => { delete dbCache[n]; _renderHomeLast(); }, X); eq(await p.evaluate(() => document.getElementById('home-last').hidden), true, 'verborgen na verwijderen');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});
if (process.env.REF) await S.t('telefoonmaten: 501-scherm pixel-gelijk aan de referentie', async () => {
  const bad = [];
  for (const [w, h, n] of [[375, 667, 2], [390, 844, 2], [430, 932, 4], [375, 812, 6]]) {
    const shots = [];
    for (const root of [process.env.REF, null]) {
      const prev = process.env.ROOT; if (root) process.env.ROOT = root;
      const { p } = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: w, height: h } });
      if (root) { await p.unroute('http://app.test/**'); await p.route('http://app.test/**', r => { const f = new URL(r.request().url()).pathname.slice(1) || 'index.html'; const fp = path.join(root, f); if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(fp), contentType: 'text/html' }); }); }
      await open(p, 1500); await p.evaluate(n => { launchGame('501', ['Tom', 'Henk', 'Piet', 'Kees', 'Jan', 'Kim'].slice(0, n), true, 'firstto', 3, 1, 501, 0); }, n); await p.waitForTimeout(700);
      shots.push(await p.screenshot()); await p.close(); if (root) process.env.ROOT = prev;
    }
    if (!shots[0].equals(shots[1])) bad.push(`${w}×${h}/${n}`);
  }
  ok(!bad.length, 'verschil op ' + bad.join(', '));
});
const rc = S.done(); await b.close(); process.exit(rc);
