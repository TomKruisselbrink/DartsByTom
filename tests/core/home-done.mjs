// Stap 4 van darts_last_done: _renderHomeDone() toont #home-done op Home op basis van _doneRead() (enige bron). Gedekt: plek in de DOM,
// verborgen zonder/bij ongeldig record, weergave per spelsoort (winnaar, solo, Bob's 27 uit, teams, bot, gecorrigeerd), verwijderde spelers/potjes,
// klik en toets openen de geschiedenis (geen replay), geen invloed op #home-last/snelstart/hervatten/toernooi, geen schrijfacties, escaping, bron-scan.
// Niet gedekt: vormgeving (geen nieuwe CSS in deze stap), vertalingen (nog niet toegevoegd), echte iPhone.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('home-done');
const b = await browser();
const NEW = async (names = ['Tom', 'Henk', 'Piet', 'Kees'], ls) => { const o = await page(b, { db: DB(...names), fast: 10, ls: ls || {}, seedOnce: true }); await open(o.p, 600); return o; };
const FIN = async (p) => { await p.waitForFunction(() => !!document.getElementById('fin-ok'), null, { timeout: 6000 }); await p.evaluate(() => document.getElementById('fin-ok').click()); await wait(400); };
const f501 = async (p, players = ['Tom', 'Henk'], extra = '') => { await p.evaluate((a) => { showScreen('screen-home'); launchGame('501', a[0], false, 'firstto', 1, 1, 501, 0); }, [players]); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); };
const home = async (p) => { await p.evaluate(() => showScreen('screen-home')); await wait(150); };
const card = (p) => p.evaluate(() => { const e = document.getElementById('home-done'); const q = (s) => (e.querySelector(s) || {}).textContent || null; return { hidden: e.hidden, html: e.innerHTML, text: e.innerText, label: q('.home-section-label'), title: q('.hl-top b'), time: q('.hl-top small'), set: q('.hd-set'), players: q('.hd-pl'), winLabel: q('.hd-wl'), winner: q('.hd-wn'), btns: e.querySelectorAll('button').length }; });
const rec = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('darts_last_done')));

await T.t('#home-done staat in screen-home, in de centreerwrapper, direct ná het snelstartraster; bij geen record leeg en verborgen', async () => {
  const { p } = await NEW();
  const r = await p.evaluate(() => { const d = document.getElementById('home-done'); const w = d.parentElement; const prev = d.previousElementSibling; return { inHome: !!d.closest('#screen-home'), last: d === w.lastElementChild, prevQuick: [...document.querySelectorAll('#screen-home .home-quick-tile')].every(q => prev.contains(q)), count: document.querySelectorAll('#home-done').length, hidden: d.hidden, html: d.innerHTML }; });
  eq(r, { inHome: true, last: true, prevQuick: true, count: 1, hidden: true, html: '' }, 'plek/leeg'); await p.close();
});

await T.t('geldig 501-record: kaart zichtbaar met label, spelnaam + instellingen, spelers, tijd en winnaar; _doneRead is de bron', async () => {
  const { p, errs } = await NEW(); await f501(p); await home(p);
  const c = await card(p), r = await rec(p), d = await p.evaluate(() => _doneRead());
  eq(c.hidden, false, 'zichtbaar'); eq(c.label, 'Laatst afgerond', 'label'); eq(c.title, '501', 'spelnaam'); eq(c.time, await p.evaluate((t) => _fmtTs(t), r.ts), 'tijd = _fmtTs(ts)');
  eq([c.set, c.players], ['Single out', 'Tom, Henk'], 'instellingen en spelers apart'); eq([c.winLabel, c.winner], ['Winnaar', r.winner], 'winnaarregel'); eq(d.winner, r.winner, 'zelfde als _doneRead');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('ontbrekend of ongeldig record houdt de kaart verborgen en leeg (corrupt, versie, verwijderd potje, verwijderde speler) — zonder iets te wissen of te schrijven', async () => {
  const { p, errs } = await NEW(); await f501(p); await home(p); eq((await card(p)).hidden, false, 'eerst zichtbaar'); const raw0 = await p.evaluate(() => localStorage.getItem('darts_last_done'));
  const hid = async (label) => { await p.evaluate(() => _renderHomeDone()); const c = await card(p); eq([c.hidden, c.html], [true, ''], label); };
  await p.evaluate(() => { window.__e = dbCache.Henk.gameHistory.shift(); }); await hid('potje verwijderd'); await p.evaluate(() => { dbCache.Henk.gameHistory.unshift(__e); }); eq((await card(p)).hidden === true, true, 'nog verborgen tot herrender'); await p.evaluate(() => _renderHomeDone()); eq((await card(p)).hidden, false, 'terug na herstel');
  await p.evaluate(() => { window.__h = dbCache.Henk; delete dbCache.Henk; }); await hid('speler verwijderd'); await p.evaluate(() => { dbCache.Henk = __h; });
  for (const [k, v] of Object.entries({ corrupt: 'kapot{', v2: JSON.stringify(Object.assign(JSON.parse(raw0), { v: 2 })), array: '[]', leeg: '' })) { await p.evaluate((x) => localStorage.setItem('darts_last_done', x), v); await hid(k); eq(await p.evaluate(() => localStorage.getItem('darts_last_done')), v, k + ': opslag niet aangepast'); }
  await p.evaluate(() => localStorage.removeItem('darts_last_done')); await hid('geen record');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t("Bob's 27 solo en uit (lost): kaart zonder winnaar; Bob's 27 met meerdere spelers allemaal uit: ook zonder winnaar", async () => {
  const { p } = await NEW();
  await p.evaluate(() => { bobStopNeg = true; launchGame('bobs27', ['Tom'], true, 'firstto', 1, 1, 501, 0); state.bobScores[0] = 0; bobThrow(0); }); await FIN(p); await home(p);
  let c = await card(p); eq([c.hidden, c.title, c.winner], [false, "Bob's 27", null], 'solo uit'); ok(!/Winnaar/.test(c.text), 'geen winnaarregel'); eq(c.winLabel, null, 'geen winnaarlabel');
  await p.evaluate(() => { showScreen('screen-home'); bobStopNeg = true; launchGame('bobs27', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0); state.bobScores = [0, 0]; bobThrow(0); state.bobScores[state.currentPlayer] = 0; bobThrow(0); }); await FIN(p); await home(p);
  c = await card(p); eq([c.hidden, c.winner], [false, null], 'meerdere uit'); ok(!/Winnaar/.test(c.text), 'geen winnaarregel'); eq(c.players, 'Tom, Henk', 'spelers'); await p.close();
});

await T.t('solo-potje (bijv. 501 met één speler): zonder winnaarregel', async () => {
  const { p } = await NEW(); await f501(p, ['Tom']); await home(p); const c = await card(p); eq(c.hidden, false, 'zichtbaar'); ok(!/Winnaar/.test(c.text) && c.winner === null, 'geen winnaar bij solo: ' + c.text); await p.close();
});

await T.t('gecorrigeerd potje: kaart blijft, maar geen (verouderde) winnaar; zonder correctie wel', async () => {
  const { p } = await NEW(); await f501(p); await home(p); ok((await card(p)).winner, 'winnaar eerst zichtbaar');
  await p.evaluate(() => { dbCache.Tom.gameHistory[0].corrected = { from: 'x', at: 1 }; _renderHomeDone(); }); let c = await card(p); eq([c.hidden, c.winner], [false, null], 'gecorrigeerd'); ok(!/Winnaar/.test(c.text), 'geen winnaarregel');
  await p.evaluate(() => { delete dbCache.Tom.gameHistory[0].corrected; _renderHomeDone(); }); ok((await card(p)).winner, 'terug na ongedaan maken'); await p.close();
});

await T.t('teams (X01 2 tegen 2 en Afgooien-teams): winnende teamnaam getoond; bot als winnaar: botnaam', async () => {
  const { p } = await NEW();
  await p.evaluate(() => { showScreen('screen-home'); _pendingTeams = [0, 1, 0, 1]; launchGame('501', ['Tom', 'Piet', 'Henk', 'Kees'], false, 'firstto', 1, 1, 501, 0); }); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); await home(p);
  let c = await card(p), r = await rec(p); ok(r.tm && / & /.test(r.winner), 'record is team'); eq(c.winner, r.winner, 'x01-teamnaam'); eq(c.set, 'Single out · 2 tegen 2', 'instelling 2 tegen 2');
  await p.evaluate(() => { showScreen('screen-home'); afgAssign = 'random'; afgLives = 3; afgTeams = 2; afgTeamOf = { Tom: 0, Henk: 1, Piet: 0, Kees: 1 }; launchGame('afgooien', ['Tom', 'Henk', 'Piet', 'Kees'], true, 'firstto', 1, 1, 501, 0); }); await wait(300);
  await p.evaluate(() => { _afg.players[1].eliminated = true; _afgFinish(); }); await FIN(p); await home(p); c = await card(p); eq([c.title, c.winner], ['Afgooien', 'Tom & Piet'], 'afgooien-team');
  await p.evaluate(() => { showScreen('screen-home'); state.botPlayerIndex = 1; launchGame('501', ['Tom', 'Bot'], false, 'firstto', 1, 1, 501, 0); }); await wait(200); await p.evaluate(() => endGame501('Bot')); await wait(600); await home(p);
  c = await card(p); eq([c.hidden, c.winner], [false, 'Bot'], 'bot als winnaar'); eq(c.players, 'Tom, Bot', 'spelers met bot'); await p.close();
});

await T.t('andere spelsoorten: titel en instellingen (eliminatie tot 301, legs Best of, 301)', async () => {
  const { p } = await NEW();
  await p.evaluate(() => { showScreen('screen-home'); launchGame('501', ['Tom', 'Henk'], true, 'bestof', 3, 1, 501, 0); }); await wait(200);
  await p.evaluate(() => { _x01Reset && _x01Reset(); }); await p.evaluate(() => { saveRematchConfig(); });
  // direct een geldig record via de echte schrijver en echte entries is al bewezen; hier alleen de titelopbouw voor alle soorten op basis van _doneRead-uitvoer
  const t = await p.evaluate(() => [['eliminatie', { gameType: 'eliminatie', eliTarget: 301, eliDoubleOut: true }], ['501', { gameType: '501', x01Start: 501, doubleOut: true, matchFormat: 'bestof', matchN: 3, matchSets: 1 }], ['301', { gameType: '301', x01Start: 301, doubleOut: false, matchFormat: 'firstto', matchN: 2, matchSets: 2 }], ['cricket', { gameType: 'cricket' }]].map(([g, c]) => _homeLastTitle(c)));
  eq(t.map(x => x.t + '|' + x.sub), ['Eliminatie|tot 301 · double out', '501|Double out · Best of 3', '301|Single out · Sets FT2 · Legs FT2', 'Cricket|'], 'titels'); await p.close();
});

await T.t('kaart opent de wedstrijdgeschiedenis (klik en toetsenbord), zonder replay-actie of knoppen; er wordt niets gestart of opgeslagen', async () => {
  const { p, errs } = await NEW(); await f501(p); await home(p);
  const c = await card(p); eq(c.btns, 0, 'geen knoppen (geen replay)'); ok(!/begint|Loting|opnieuw/i.test(c.text), 'geen replay-tekst: ' + c.text);
  const before = await p.evaluate(() => [localStorage.getItem('darts_last_done'), localStorage.getItem('darts_db'), JSON.stringify(state.players), localStorage.getItem('darts_live')]);
  await p.evaluate(() => document.querySelector('#home-done .home-last').click()); await wait(200); eq(await p.evaluate(() => [_curScreen, !!document.querySelector('#screen-history').classList.contains('active')]), ['screen-history', true], 'klik → geschiedenis');
  await home(p); await p.evaluate(() => document.querySelector('#home-done .home-last').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))); await wait(200); eq(await p.evaluate(() => _curScreen), 'screen-history', 'Enter');
  await home(p); await p.evaluate(() => document.querySelector('#home-done .home-last').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))); await wait(200); eq(await p.evaluate(() => _curScreen), 'screen-history', 'spatie');
  eq(await p.evaluate(() => [localStorage.getItem('darts_last_done'), localStorage.getItem('darts_db'), JSON.stringify(state.players), localStorage.getItem('darts_live')]), before, 'opslag en spelstatus ongewijzigd');
  eq(await p.evaluate(() => { const e = document.querySelector('#home-done .home-last'); return [e.getAttribute('role'), e.getAttribute('tabindex')]; }), ['button', '0'], 'toegankelijk als knop');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('geen invloed op #home-last, snelstart, hervatten en toernooi; render schrijft/wist niets', async () => {
  const { p, errs } = await NEW(); await f501(p); await home(p);
  const r = await p.evaluate(() => { const snap = () => JSON.stringify([document.getElementById('home-last').innerHTML, document.getElementById('home-last').hidden, [...document.querySelectorAll('#screen-home .home-tile,#screen-home .home-quick-tile')].map(e => e.outerHTML)]);
    const w = [], d = []; const si = Storage.prototype.setItem, ri = Storage.prototype.removeItem, cl = Storage.prototype.clear; Storage.prototype.setItem = function (k) { w.push(k); return si.apply(this, arguments); }; Storage.prototype.removeItem = function (k) { d.push(k); return ri.apply(this, arguments); }; Storage.prototype.clear = function () { d.push('*'); return cl.apply(this, arguments); };
    const all = () => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])); const s0 = snap(), a0 = all(); w.length = 0; _renderHomeDone(); _renderHomeDone(); const out = { same: s0 === snap(), w: w.slice(), d: d.slice(), store: a0 === all() };
    Storage.prototype.setItem = si; Storage.prototype.removeItem = ri; Storage.prototype.clear = cl; return out; });
  eq(r, { same: true, w: [], d: [], store: true }, 'render raakt niets anders aan');
  // hervatten + homeReplay + snelstart + toernooi blijven werken
  await p.evaluate(() => homeReplay(0)); await wait(300); eq(await p.evaluate(() => _curScreen), 'screen-game', 'homeReplay (O4/AP1) werkt'); await p.evaluate(() => { showScreen('screen-home'); }); 
  const tm = await p.evaluate(() => { const m = { p1: 'Piet', p2: 'Kees', w1: 0, w2: 0, winner: null, done: false }; trn = { format: 'knockout', players: ['Piet', 'Kees'], bracket: [[m]], gameScore: 501, doubleOut: false, bestOf: 3, ts: 1 }; const a = JSON.stringify(trn); _renderHomeDone(); showScreen('screen-home'); return a === JSON.stringify(trn); }); ok(tm, 'toernooidata ongewijzigd');
  await p.evaluate(() => document.querySelector("#screen-home .home-quick-tile[onclick*=\"'501'\"]").click()); await wait(200); eq(await p.evaluate(() => _curScreen), 'screen-setup', 'snelstart werkt');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('dynamische tekst is veilig: namen met HTML/aanhalingstekens (spelers en winnaar) worden als tekst getoond, geen element, geen script', async () => {
  const n1 = '<img src=x onerror="window.__pwned=1">', n2 = `"><b id=pwn>Z'&amp;`;
  const { p, errs } = await NEW([n1, n2]);
  await p.evaluate((a) => { showScreen('screen-home'); launchGame('501', a, false, 'firstto', 1, 1, 501, 0); }, [n1, n2]); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); await home(p);
  const r = await p.evaluate(([a, b2]) => { const e = document.getElementById('home-done'); return { hidden: e.hidden, imgs: e.querySelectorAll('img').length, pwn: !!document.getElementById('pwn'), bs: e.querySelectorAll('b').length, x: window.__pwned === undefined, t: e.textContent.includes(a) && e.textContent.includes(b2), w: [...e.querySelectorAll('.hd-wn')].map(x => x.textContent) }; }, [n1, n2]);
  eq([r.hidden, r.imgs, r.pwn, r.bs, r.x, r.t], [false, 0, false, 1, true, true], 'geen injectie, namen als tekst'); ok(r.w.length === 1 && [n1, n2].includes(r.w[0]), 'winnaar als tekst: ' + r.w);
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('render bij initialisatie én bij heropenen van Home: na herladen staat de kaart er direct, na een nieuw potje is hij bijgewerkt', async () => {
  const { p } = await NEW(); await f501(p); await p.reload(); await wait(1200); const c1 = await card(p); eq(c1.hidden, false, 'na herladen zichtbaar'); const t1 = (await rec(p)).ts;
  await wait(30); await f501(p, ['Henk', 'Piet']); await home(p); const c2 = await card(p), r2 = await rec(p); ok(r2.ts > t1, 'nieuw record'); eq(c2.players, 'Henk, Piet', 'bijgewerkt'); await p.close();
});

await T.t('bron: _renderHomeDone gebruikt alleen _doneRead (geen opslag/getItem), _esc voor alle dynamische tekst, geen replay/knoppen, geen CSS of I18N-regel voor de kaart; aangeroepen vanuit showScreen en initApp', async () => {
  const src = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const a = src.indexOf('function _renderHomeDone('), z = src.indexOf('function quickStart('); const fn = src.slice(a, z);
  ok(/_doneRead\(\)/.test(fn) && !/localStorage|getItem|setItem|removeItem|DONE_KEY|JSON\.parse|saveDB|_lsSet/.test(fn), 'alleen _doneRead als bron, geen opslag');
  for (const v of ['h.t', 'h.sub', '_fmtTs', 'r.players.join', 'r.winner']) ok(new RegExp('_esc\\([^;]*' + v.replace(/\./g, '\\.')).test(fn), v + ' via _esc'); ok(!/\+\s*(h\.|r\.)/.test(fn.replace(/_esc\([^;]*\)/g, '')), 'geen data buiten _esc in een string');
  ok(!/<button|homeReplay|_doRematch|startGame/.test(fn), 'geen replay'); ok(/showScreen\('screen-history'\)/.test(fn.replace(/\n/g, '')) || /function homeDoneOpen\(\)\{showScreen\('screen-history'\);\}/.test(src), 'opent geschiedenis');
  ok(/_renderHomeDone\(\);\}catch\(e\)\{_errLog\(e,'showScreen'\)/.test(src) && /_renderHomeDone\(\);\}catch\(e\)\{_errLog\(e,'initApp'\)/.test(src), 'showScreen + initApp');
  const css = src.match(/\/\* Laatst afgerond \(stap 5[^]*?\.hd-wn\{[^}]*\}/)[0]; ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl/.test(css), 'CSS: geen hardgecodeerde kleuren'); ok(css.split('\n').slice(1).every(l => !l.trim() || l.startsWith('#home-done ')), 'CSS: alle regels beperkt tot #home-done'); ok(/"Laatst afgerond": "Last finished"/.test(src), 'I18N Laatst afgerond'); ok(/"Winnaar": "Winner"/.test(src), 'I18N Winnaar bestaat');
});

await T.t('Engels: label, winnaarlabel en instellingen vertaald; namen en spelnaam blijven; kaart blijft klikbaar', async () => {
  const { p } = await NEW(); await f501(p); await p.evaluate(() => { localStorage.setItem('lang', 'en'); }); await p.reload(); await wait(1200); await home(p); await wait(300);
  const c = await card(p); eq([c.hidden, c.label, c.winLabel, c.set], [false, 'Last finished', 'Winner', 'Single out'], 'EN teksten'); eq(c.players, 'Tom, Henk', 'namen onvertaald'); eq(c.title, '501', 'spelnaam');
  await p.evaluate(() => { dbCache.Tom.gameHistory[0]; document.querySelector('#home-done .home-last').click(); }); await wait(200); eq(await p.evaluate(() => _curScreen), 'screen-history', 'opent geschiedenis');
  await p.close();
});
await T.t('EN: instellingen met legs/sets en eliminatie worden vertaald (gebruikt de bestaande vertalingen, geen nieuwe)', async () => {
  const { p } = await NEW(); await p.evaluate(() => localStorage.setItem('lang', 'en')); await p.reload(); await wait(1000);
  await p.evaluate(() => { const el = document.getElementById('home-done'); el.hidden = false; el.innerHTML = '<div class="hd-set">Double out · Best of 3 · 2 sets</div><div class="hd-set">tot 301 · double out</div><div class="hd-set">Single out · 2 tegen 2</div>'; }); await wait(300);
  const t = await p.evaluate(() => [...document.querySelectorAll('#home-done .hd-set')].map(e => e.textContent)); eq(t, ['Double out · Best of 3 · 2 sets', 'to 301 · double out', 'Single out · 2 vs 2'], 'EN instellingen'); await p.close();
});
await T.t('lange namen en veel spelers: de kaart zelf loopt op 320 px niet over (kinderen binnen de kaart, kaart niet breder dan het raster)', async () => {
  const long = 'Maximiliaanalexandrovitsjvanderheijdenkruisselbrink', many = ['Alexandra-Wilhelmina', 'Bartholomeus-Konstantijn', 'Christiaan-Ferdinand', 'Dorothea-Henriette', 'Evert-Jan-Theodorus'];
  const { p } = await NEW([long, ...many]); await p.setViewportSize({ width: 320, height: 640 });
  await p.evaluate((a) => { showScreen('screen-home'); launchGame('501', a, false, 'firstto', 1, 1, 501, 0); }, [long, ...many]); await wait(200);
  await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p); await home(p);
  const r = await p.evaluate(() => { const c = document.querySelector('#home-done .home-last'), q = document.querySelector('#screen-home .home-quick-tile'), cr = c.getBoundingClientRect(), qr = document.querySelector('#screen-home .home-quick-tile').parentElement.getBoundingClientRect(), ac = document.getElementById('app-content');
    const kids = [...c.querySelectorAll('*')].map(e => e.getBoundingClientRect()); return { fits: kids.every(k => k.right <= cr.right + 0.5 && k.left >= cr.left - 0.5), cardW: Math.round(cr.width), gridW: Math.round(qr.width), hscroll: document.documentElement.scrollWidth > innerWidth || ac.scrollWidth > ac.clientWidth, h: Math.round(cr.height), clip: [...c.querySelectorAll('.hd-pl,.hd-set,.hd-wn')].some(e => e.scrollWidth > e.clientWidth + 1) }; });
  ok(r.fits, 'alle kinderen binnen de kaart'); ok(r.cardW <= r.gridW + 1, 'kaart niet breder dan het raster: ' + r.cardW + ' vs ' + r.gridW); /* paginabreed scrollen wordt hier niet getoetst: #home-last (O4) loopt bij zulke namen zelf over, buiten de scope van deze kaart */ ok(!r.clip, 'geen horizontaal afgekapte tekst'); ok(r.h >= 84, 'kaart groeit mee met alle namen (geen hoogtegrens meer sinds stap 7): ' + r.h + 'px'); await p.close();
});
await T.t('toegankelijkheid en interactie: focus-ring bij toetsfocus, aanwijzer pointer, tikvlak minstens 44 px hoog', async () => {
  const { p } = await NEW(); await f501(p); await home(p);
  const r = await p.evaluate(() => { const e = document.querySelector('#home-done .home-last'); const cs = getComputedStyle(e); return { cur: cs.cursor, h: e.getBoundingClientRect().height, ta: cs.touchAction }; }); eq(r.cur, 'pointer', 'cursor'); ok(r.h >= 44, 'hoogte ' + r.h); eq(r.ta, 'manipulation', 'touch-action');
  await p.keyboard.press('Tab'); await p.evaluate(() => document.querySelector('#home-done .home-last').focus()); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); const o = await p.evaluate(() => { const e = document.activeElement; return e && e.matches('#home-done .home-last') ? getComputedStyle(e).outlineStyle : 'niet gefocust'; }); ok(o === 'solid' || o === 'auto', 'focus-ring: ' + o); await p.close();
});

// Stap 7: volledige spelerslijst (geen line-clamp/ellipsis), ook bij 6 spelers, lange namen zonder spaties en X01 2 tegen 2; NL + EN; 320/360/390.
const LONGN = 'Maximiliaanalexandrovitsjvanderheijdenkruisselbrink';
const S7 = { twee: [['Tom', 'Henk'], false], zes: [['Alexandra-Wilhelmina', 'Bartholomeus Konstantijn', 'Christiaan', 'Dorothea', 'Evert-Jan', 'Floris'], false], lang: [[LONGN, 'Alexandra-Wilhelmina', 'Bartholomeus Konstantijn', 'Christiaan', 'Dorothea', 'Evert-Jan'], false],
  team: [['Alexandra-Wilhelmina', 'Bartholomeus-Konstantijn', 'Christiaan-Ferdinand', 'Dorothea-Henriette'], true] };
for (const [sn, [names, teams]] of Object.entries(S7)) {
  await T.t('stap 7 ' + sn + ': alle namen volledig zichtbaar (geen clamp/ellipsis), geen horizontale pagina-overflow, 320/360/390 × NL/EN', async () => {
    const { p } = await NEW(names); await p.evaluate(({ n, t }) => { showScreen('screen-home'); if (t) _pendingTeams = [0, 1, 0, 1]; launchGame('501', n, false, 'firstto', 1, 1, 501, 0); }, { n: names, t: teams }); await wait(200);
    await p.evaluate(() => { state.scores[state.currentPlayer] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); }); await FIN(p);
    await p.evaluate(() => { localStorage.removeItem('darts_last_config'); }); // O4-kaart (buiten scope) buiten beeld, zodat de paginabreedte alleen van #home-done afhangt
    for (const lang of ['nl', 'en']) { await p.evaluate((l) => localStorage.setItem('lang', l), lang);
      for (const w of [320, 360, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.reload(); await wait(1000); await home(p); await wait(200);
        const r = await p.evaluate((nm) => { const c = document.querySelector('#home-done .home-last'), pl = c.querySelector('.hd-pl'), cr = c.getBoundingClientRect(), cs = getComputedStyle(pl);
          const range = document.createRange(); range.selectNodeContents(pl); const rr = range.getBoundingClientRect(); const kids = [...c.querySelectorAll('*')].map(e => e.getBoundingClientRect());
          return { txt: pl.textContent, all: nm.every(n => pl.textContent.includes(n)), clamp: cs.webkitLineClamp, ov: cs.overflow, disp: cs.display, noClip: pl.scrollHeight <= pl.clientHeight + 1 && pl.scrollWidth <= pl.clientWidth + 1, textInside: rr.right <= cr.right + 0.5 && rr.left >= cr.left - 0.5,
            fits: kids.every(k => k.right <= cr.right + 0.5 && k.left >= cr.left - 0.5), doc: document.documentElement.scrollWidth <= innerWidth, ac: document.getElementById('app-content').scrollWidth <= document.getElementById('app-content').clientWidth, win: (c.querySelector('.hd-wn') || {}).textContent, set: (c.querySelector('.hd-set') || {}).textContent, h: Math.round(cr.height) }; }, names);
        const tag = sn + ' ' + w + ' ' + lang; ok(r.all && r.noClip, tag + ': alle namen zichtbaar en niet afgekapt'); eq([r.clamp, r.ov], ['none', 'visible'], tag + ': geen line-clamp'); ok(r.textInside && r.fits, tag + ': alles binnen de kaart'); ok(r.doc && r.ac, tag + ': geen horizontale overflow'); ok(r.txt === names.join(', '), tag + ': volgorde en scheiding ongewijzigd');
        if (teams) { ok(/2 (tegen|vs) 2/.test(r.set), tag + ': teamindeling in instellingen'); eq(r.win, names[0] + ' & ' + names[2], tag + ': teamwinnaar'); } } }
    await p.close(); }); }
process.exit(T.done());
