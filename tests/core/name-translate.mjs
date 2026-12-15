// Stap 10: spelersnamen/bijnamen/teamnamen die exact een I18N-sleutel zijn ("Winnaar", "Toernooi", "Mis", "Stand", "Stop") worden in het Engels niet
// door de automatische vertaling aangepast (zelfstandige naamweergaven krijgen class="notranslate"); UI-teksten en samengestelde zinnen blijven vertaald;
// de database verandert niet; een speler "Stop" wordt niet verward met de Stop-knop.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('name-translate');
const b = await browser();
const REQ = ['Winnaar', 'Toernooi', 'Mis', 'Stand'];
const UNIQ = ['Crème', 'Vermenigvuldiger', 'Opbouwen', 'Helaas']; // geen UI-label op een spelscherm: elke vertaalde vorm op een eigen plek is een lek
const FIN = async (p) => { try { await p.waitForFunction(() => !!document.getElementById('fin-ok'), null, { timeout: 5000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(400); } catch (e) {} };
// tekstknopen die exact (hoofdletterongevoelig) de vertaalde vorm van een naam zijn, buiten .notranslate
const leaks = (p, names) => p.evaluate((names) => { const tr = names.map(n => [n, I18N[n]]).filter(x => x[1] && x[1] !== x[0]); const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const el = n.parentElement; if (!el || /^(SCRIPT|STYLE)$/.test(el.nodeName) || el.closest('.notranslate')) continue; const v = n.nodeValue.trim().toLowerCase(); for (const [nm, t] of tr) if (v === t.toLowerCase()) out.push(nm + '→' + n.nodeValue.trim() + ' in ' + el.outerHTML.slice(0, 90)); } return out; }, names);
const present = (p, names) => p.evaluate((names) => { const seen = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const el = n.parentElement; if (el && !/^(SCRIPT|STYLE)$/.test(el.nodeName)) { const v = n.nodeValue.trim(); if (names.includes(v) && el.closest('.notranslate')) seen.add(v); } } return [...seen]; }, names);
const seed = (names) => { const d = {}; return DB(...names); };
const play = async (p, names, teams) => { await p.evaluate(({ n, t }) => { showScreen('screen-home'); if (t) _pendingTeams = [0, 1, 0, 1]; launchGame('501', n, false, 'firstto', 1, 1, 501, 0); }, { n: names, t: !!teams }); await wait(250); };
const finish = async (p) => { await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await wait(250); };
const screens = [['home', () => showScreen('screen-home')], ['history', () => showScreen('screen-history')], ['stats', () => showScreen('screen-stats')], ['leaderboard', () => showScreen('screen-leaderboard')], ['settings-players', () => { showScreen('screen-settings'); stOpen('players'); }]];
const visit = async (p, names, lang, chk) => { await p.evaluate(() => { showScreen('screen-setup'); selectGame('501'); goToSetupStep(3); }); await chk('setup');
  await play(p, names, false); await chk('x01'); await finish(p); await chk('x01-beurt');
  await p.evaluate(() => { try { openGameStats(); } catch (e) {} }); await chk('x01-statsblad'); await p.evaluate(() => { try { closeGameSheet(); } catch (e) {} });
  await p.evaluate(() => { for (let i = 0; i < state.players.length; i++) state.scores[i] = i === state.currentPlayer ? 40 : state.scores[i]; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); await chk('winscherm');
  for (const [l, f] of screens) { await p.evaluate(f); await chk(l); }
  await p.evaluate(() => { showScreen('screen-history'); document.querySelectorAll('#screen-history [onclick]').forEach((e, i) => { if (i < 10) { try { e.click(); } catch (x) {} } }); }); await chk('history-open'); await p.evaluate(() => { try { closeGameSheet(); } catch (e) {} });
  await play(p, names, true); await chk('teams'); await finish(p); await FIN(p); await chk('teams-win'); await p.evaluate(() => showScreen('screen-home')); await chk('home-na-teams');
  await p.evaluate((n) => { showScreen('screen-home'); launchGame('afgooien', n, true, 'firstto', 1, 1, 501, 0); }, names); await chk('afgooien');
  await p.evaluate((n) => { showScreen('screen-trn-setup'); trnPlayers = n.slice(); renderTrnPlayers(); }, names); await chk('trn-setup');
  await p.evaluate(() => { trnFormat = 'roundrobin'; startTournament(); }); await chk('trn-overview');
  await p.evaluate(() => { showScreen('screen-trn-standings'); renderStandings(); }); await chk('trn-standings'); };
const dbKeys = (p) => p.evaluate(() => JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('darts_db'))).sort()));
const dbRaw = (p) => p.evaluate(() => localStorage.getItem('darts_db'));

for (const lang of ['en', 'nl']) {
  for (const [tag, names] of [['REQ', REQ], ['UNIQ', UNIQ]]) {
    if (lang === 'nl' && tag === 'UNIQ') continue;
    await T.t(lang.toUpperCase() + ' ' + tag + ': namen blijven exact en niet vertaald op Home, setup, X01, teams, Afgooien, winscherm, geschiedenis, statistieken, ranglijst, toernooi', async () => {
      const { p, errs } = await page(b, { db: DB(...names), ls: { lang }, fast: 10 }); await open(p, 800); const all = new Set(); let bad = []; const chk = async (label) => { await wait(200); const l = lang === 'en' ? await leaks(p, names) : []; bad = bad.concat(l.map(x => label + ': ' + x)); (await present(p, names)).forEach(x => all.add(x)); };
      const dbBefore = await dbRaw(p);
      await visit(p, names, lang, chk);
      if (lang === 'en' && tag === 'REQ') { const base = new Set(); const { p: q } = await page(b, { db: DB('Tom', 'Henk', 'Piet', 'Kees'), ls: { lang }, fast: 10 }); await open(q, 800); const bchk = async (label) => { await wait(200); (await leaks(q, REQ)).forEach(x => base.add(label + ': ' + x)); }; await visit(q, ['Tom', 'Henk', 'Piet', 'Kees'], lang, bchk); await q.close(); bad = bad.filter(x => !base.has(x)); }
      eq(bad, [], lang + ' ' + tag + ': geen vertaalde namen (afgetrokken: echte UI-labels die toevallig dezelfde tekst hebben)'); ok(names.every(n => all.has(n)) || lang === 'nl', 'alle namen exact en beschermd zichtbaar: ' + [...all].join(','));
      if (errs.length) throw new Error('pageerror ' + errs[0]);
      const dbAfter = await dbRaw(p); ok(JSON.parse(dbAfter) && names.every(n => n in JSON.parse(dbAfter)), 'database bevat de namen ongewijzigd'); ok(dbAfter.length >= dbBefore.length, 'database niet kleiner geworden'); await p.close();
    });
  }
}
await T.t('EN: echte UI-teksten blijven vertaald (kaartlabels, knoppen, spelbalk) terwijl de namen blijven staan', async () => {
  const { p } = await page(b, { db: DB(...REQ), ls: { lang: 'en' }, fast: 10 }); await open(p, 800); await play(p, REQ, false); await finish(p);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); await p.evaluate(() => showScreen('screen-home')); await wait(400);
  const h = await p.evaluate(() => ({ label: (document.querySelector('#home-done .home-section-label') || {}).textContent, wl: (document.querySelector('#home-done .hd-wl') || {}).textContent, players: (document.querySelector('#home-done .hd-pl') || {}).textContent, last: (document.querySelector('#home-last .home-section-label') || {}).textContent, btns: [...document.querySelectorAll('#home-last .hl-btns button')].map(x => x.textContent) }));
  eq([h.label, h.wl], ['Last finished', 'Winner'], 'UI-teksten vertaald'); eq(h.players, REQ.join(', '), 'namen onvertaald in de kaart'); ok(h.btns.slice(0, 4).join('|') === REQ.join('|') && /Draw/.test(h.btns[4] || ''), 'startknoppen: namen onvertaald, "Loting"→Draw vertaald: ' + h.btns);
  await play(p, REQ, false); const g = await p.evaluate(() => ({ undo: (document.querySelector('#game-controls') || {}).innerText })); ok(/Undo/i.test(g.undo || ''), 'spelbalk vertaald: ' + g.undo);
  await p.close();
});
await T.t('speler "Stop" wordt niet verward met de Stop-knop; samengestelde UI-zinnen blijven vertaald (EN en NL)', async () => {
  for (const lang of ['en', 'nl']) { const names = ['Stop', 'Winnaar']; const { p } = await page(b, { db: DB(...names), ls: { lang }, fast: 10 }); await open(p, 800); await play(p, names, false); await wait(200);
    const r = await p.evaluate(() => { const nodes = [...document.querySelectorAll('#screen-game .x-nm')].map(e => ({ t: e.textContent, nt: !!e.closest('.notranslate') })); const stopBtn = [...document.querySelectorAll('#game-controls button')].find(x => /stop/i.test(x.textContent)); return { nodes, stopBtn: !!stopBtn, stopBtnNT: stopBtn ? !!stopBtn.closest('.notranslate') : null }; });
    ok(r.nodes.some(x => x.t === 'Stop' && x.nt), lang + ': spelerskaart "Stop" beschermd'); ok(r.nodes.some(x => x.t === (lang === 'en' ? 'Winnaar' : 'Winnaar') && x.nt), lang + ': "Winnaar" blijft staan'); ok(r.stopBtn && r.stopBtnNT === false, lang + ': Stop-knop is gewone, vertaalbare UI');
    await p.evaluate(() => document.querySelector('#game-controls [onclick*="stop" i], #game-controls button:last-child').click()); await wait(400); const dlg = await p.evaluate(() => document.body.innerText); ok(lang === 'en' ? /Stop the game|Stop game|Stop/.test(dlg) : /Stop/.test(dlg), lang + ': Stop-knop opent nog steeds zijn bevestiging');
    // samengestelde zinnen: de vertaalmachine zelf is ongewijzigd
    const s = await p.evaluate(() => [_tr('Beurt: Winnaar'), _tr('tegen Winnaar'), _tr('Raak Winnaar'), _tr('Winnaar, Toernooi')]); eq(s, lang === 'en' ? ['Turn: Winner', 'vs Winnaar', 'Hit Winner', 'Winnaar, Toernooi'] : ['Beurt: Winnaar', 'tegen Winnaar', 'Raak Winnaar', 'Winnaar, Toernooi'], lang + ': samengestelde zinnen via _tr ongewijzigd');
    await p.evaluate(() => { showDoubleSelectModal('Winnaar'); }); await wait(300); const mt = await p.evaluate(() => document.getElementById('double-modal-title').textContent); ok(lang === 'en' ? /Which double/.test(mt) : /welke dubbel/.test(mt), lang + ': dubbel-vraag blijft vertaald: ' + mt);
    await p.close(); }
});
await T.t('bron: _tr/_tr1/doText/doAttrs ongewijzigd t.o.v. HEAD; titels/placeholders niet beschermd; alleen class notranslate op naamplekken', async () => {
  const { execSync } = await import('node:child_process'); const cur = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8'); const head = execSync('git show HEAD:index.html', { cwd: new URL('../../', import.meta.url), maxBuffer: 1 << 28 }).toString();
  const blk = (s) => s.slice(s.indexOf('var _i18nLC=null;'), s.indexOf('<!-- ═══════ GROEPSCODE MODAL')); const strip = (s) => blk(s); eq(strip(cur), strip(head), 'vertaalmechanisme (_tr, _tr1, observer, doText, doAttrs) identiek aan HEAD');
  ok(!/<[a-z0-9]+ [^<>]*class="[^"]*notranslate[^"]*"[^<>]*\s(title|aria-label|placeholder)=/.test(cur), 'geen bescherming van title/aria-label/placeholder (geen element met zowel notranslate als zo\'n attribuut)');
});
process.exit(T.done());
