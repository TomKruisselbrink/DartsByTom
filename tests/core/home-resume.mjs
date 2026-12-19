// D5: hervatkaarten op Home (vervangen het automatische venster). A = onafgemaakt vrij potje, B = onafgemaakte toernooi-leg, C = onafgemaakt toernooi.
// A en C staan los van elkaar; B en C sluiten elkaar uit (zelfde toernooi). Gedekt: alle 11 combinaties bij een koude start, stille opruiming (alleen
// ongeldige/verlopen snapshots, geldige byte-gelijk), alleen-lezen render, hervatten (potje, toernooi-leg, toernooi) zonder AP1-vraag, weggooien met
// bevestiging per kaart (A raakt C niet en andersom, omzetting van de toernooi-leg exact), herladen, AP1 blijft op de startroutes, EN/namen/XSS,
// layout 320–430, geen kaart van een net verlaten potje, bronscan. Niet gedekt: echte iPhone, visuele goedkeuring (visuele run).
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('home-resume');
const b = await browser();
const CFG = JSON.stringify({ c: { players: ['Tom', 'Henk'], gameType: '501', doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1, x01Start: 501 }, ts: Date.now() });
const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Tom', 'Henk'], scores: [301, 200], trnMode: false, x01Start: 501, doubleOut: true, matchFormat: 'firstto', matchN: 1, matchSets: 1 } }, o));
const KO = (done) => ({ format: 'knockout', players: ['Piet', 'Kees'], bracket: [[{ p1: 'Piet', p2: 'Kees', w1: 0, w2: 0, winner: done ? 'Piet' : null, done: !!done }]] });
const TRN = (trn, ts) => JSON.stringify({ ts: ts || Date.now(), trn: trn || KO(false), screen: 'screen-trn-overview' });
const LEG = (o = {}) => LIVE(Object.assign({ state: { gameType: '501', players: ['Piet', 'Kees'], scores: [400, 301], trnMode: true, x01Start: 501, doubleOut: false, matchFormat: 'bestof', matchN: 3, matchSets: 1 }, trn: KO(false) }, o));
const OLD = (h) => Date.now() - h * 36e5;
const COLD = async (ls, opt = {}) => { const o = await page(b, { db: DB('Tom', 'Henk', 'Piet', 'Kees'), ls: Object.assign({ darts_last_config: CFG }, ls), fast: 10, ...opt }); await open(o.p, 900); return o; };
const KINDS = (p) => p.evaluate(() => { const e = document.getElementById('home-resume'); return { hidden: e.hidden, kinds: [...e.querySelectorAll('.home-last')].map(c => c.dataset.kind), kick: [...e.querySelectorAll('.hr-k')].map(x => x.textContent), n: e.querySelectorAll('.home-last').length }; });
const STORE = (p) => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'darts_errlog').sort().map(k => [k, localStorage.getItem(k)])));
const RAW = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const NOUI = async (p, label) => eq(await p.evaluate(() => [!!document.getElementById('game-sheet'), document.querySelectorAll('.ask-ov').length]), [false, 0], label + ': geen venster, geen vraag');
const CLICK = (p, kind, cls) => p.evaluate(([k, c]) => { const x = document.querySelector('#home-resume .home-last[data-kind="' + k + '"] ' + c); if (!x) throw new Error('knop ontbreekt ' + k + c); x.click(); }, [kind, cls]);
const ASK = (p) => p.evaluate(() => { const o = [...document.querySelectorAll('.ask-ov:not(.out)')].pop(); return o ? { t: o.querySelector('.ask-t').textContent, yes: o.querySelector('.ask-yes').textContent } : null; });
const ANSWER = (p, yes) => p.evaluate(y => [...document.querySelectorAll('.ask-ov:not(.out)')].pop().querySelector(y ? '.ask-yes' : '.ask-no').click(), yes);
const nerr = (errs) => { if (errs.length) throw new Error('pageerror ' + errs[0]); };

await T.t('#home-resume staat in screen-home, direct vóór #home-last (dus bovenaan, vóór "Nieuw spel"); zonder snapshots leeg en verborgen', async () => {
  const { p, errs } = await COLD({});
  const r = await p.evaluate(() => { const d = document.getElementById('home-resume'); return { inHome: !!d.closest('#screen-home'), next: d.nextElementSibling && d.nextElementSibling.id, hidden: d.hidden, html: d.innerHTML, count: document.querySelectorAll('#home-resume').length }; });
  eq(r, { inHome: true, next: 'home-last', hidden: true, html: '', count: 1 }, 'plek/leeg'); nerr(errs); await p.close();
});

await T.t('11 combinaties bij een koude start: juiste kaarten en volgorde, geen venster of vraag; geldige snapshots byte-gelijk, ongeldige/verlopen (en alleen die) gewist', async () => {
  const A = LIVE(), B = LEG(), C = TRN(), Cdone = TRN(KO(true));
  const cases = [
    ['1 potje + toernooi', { darts_live: A, darts_trn_live: C }, ['live', 'trn'], ['Onafgemaakt potje', 'Onafgemaakt toernooi'], [1, 1]],
    ['2 alleen potje', { darts_live: A }, ['live'], ['Onafgemaakt potje'], [1, 0]],
    ['3 alleen toernooi', { darts_trn_live: C }, ['trn'], ['Onafgemaakt toernooi'], [0, 1]],
    ['4 potje verlopen, toernooi geldig', { darts_live: LIVE({ ts: OLD(49) }), darts_trn_live: C }, ['trn'], ['Onafgemaakt toernooi'], [0, 1]],
    ['5 toernooi verlopen (7 dgn), potje geldig', { darts_live: A, darts_trn_live: TRN(KO(false), OLD(24 * 7)) }, ['live'], ['Onafgemaakt potje'], [1, 0]],
    ['6 beide verlopen', { darts_live: LIVE({ ts: OLD(49) }), darts_trn_live: TRN(KO(false), OLD(24 * 7)) }, [], [], [0, 0]],
    ['9 leg + actief toernooi (S2): alleen B', { darts_live: B, darts_trn_live: C }, ['live'], ['Onafgemaakte toernooi-leg'], [1, 1]],
    ['11 leg zonder toernooi (S8): B', { darts_live: B }, ['live'], ['Onafgemaakte toernooi-leg'], [1, 0]],
    ['toernooi aantoonbaar afgerond blijft aangeboden (ongewijzigd gedrag)', { darts_trn_live: Cdone }, ['trn'], ['Onafgemaakt toernooi'], [0, 1]],
    ['potje met onbekend scherm (ongeldig): gewist', { darts_live: LIVE({ screen: 'screen-onbekend' }), darts_trn_live: C }, ['trn'], ['Onafgemaakt toernooi'], [0, 1]],
    ['toernooi zonder format (ongeldig): gewist', { darts_live: A, darts_trn_live: JSON.stringify({ ts: Date.now(), trn: {} }) }, ['live'], ['Onafgemaakt potje'], [1, 0]],
  ];
  const bad = [];
  for (const [naam, ls, kinds, kick, keep] of cases) {
    const { p, errs } = await COLD(ls);
    const k = await KINDS(p), ui = await p.evaluate(() => [!!document.getElementById('game-sheet'), document.querySelectorAll('.ask-ov').length]);
    const l1 = await RAW(p, 'darts_live'), t1 = await RAW(p, 'darts_trn_live');
    if (JSON.stringify(k.kinds) !== JSON.stringify(kinds)) bad.push(naam + ': kaarten ' + k.kinds);
    if (JSON.stringify(k.kick) !== JSON.stringify(kick)) bad.push(naam + ': kopjes ' + k.kick);
    if (k.hidden !== !kinds.length) bad.push(naam + ': hidden ' + k.hidden);
    if (ui[0] || ui[1]) bad.push(naam + ': venster/vraag aanwezig');
    if (keep[0] ? l1 !== ls.darts_live : l1 !== null) bad.push(naam + ': darts_live ' + (keep[0] ? 'veranderd' : 'niet gewist'));
    if (keep[1] ? t1 !== ls.darts_trn_live : t1 !== null) bad.push(naam + ': darts_trn_live ' + (keep[1] ? 'veranderd' : 'niet gewist'));
    if (errs.length) bad.push(naam + ': pageerror ' + errs[0]);
    await p.close();
  }
  ok(!bad.length, bad.join(' | '));
});

await T.t('onleesbare opslag: geen kaart voor die snapshot, niets gewist (net als voorheen), de andere snapshot werkt gewoon', async () => {
  const { p, errs } = await COLD({ darts_live: '{kapot', darts_trn_live: TRN() });
  eq((await KINDS(p)).kinds, ['trn'], 'alleen C'); eq(await RAW(p, 'darts_live'), '{kapot', 'onleesbaar potje niet gewist'); ok(await RAW(p, 'darts_trn_live'), 'toernooi aanwezig');
  await p.close();
  const o = await COLD({ darts_live: LIVE(), darts_trn_live: 'ook{kapot' }); eq((await KINDS(o.p)).kinds, ['live'], 'alleen A'); eq(await RAW(o.p, 'darts_trn_live'), 'ook{kapot', 'onleesbaar toernooi niet gewist'); nerr(errs); nerr(o.errs); await o.p.close();
});

await T.t('renderen schrijft nooit: opslag vóór en na _renderHomeResume en na showScreen("screen-home") is gelijk', async () => {
  const { p, errs } = await COLD({ darts_live: LIVE(), darts_trn_live: TRN() }); const s0 = await STORE(p);
  await p.evaluate(() => { _renderHomeResume(); _renderHomeResume(); showScreen('screen-settings'); showScreen('screen-home'); }); eq(await STORE(p), s0, 'opslag gelijk'); eq((await KINDS(p)).kinds, ['live', 'trn'], 'kaarten'); nerr(errs); await p.close();
});

await T.t('inhoud: potje toont spelnaam en instellingen, spelers, tussenstand en tijd; toernooi toont aantal spelers en namen', async () => {
  const { p } = await COLD({ darts_live: LIVE(), darts_trn_live: TRN() });
  const r = await p.evaluate(() => [...document.querySelectorAll('#home-resume .home-last')].map(c => ({ k: c.querySelector('.hr-k').textContent, ts: c.querySelector('.hr-ts').textContent, sub: (c.querySelector('.hr-sub') || {}).textContent || null, pl: (c.querySelector('.hr-pl') || {}).textContent || null, ex: (c.querySelector('.hr-ex') || {}).textContent || null, btns: [...c.querySelectorAll('.hl-btns button')].map(x => x.textContent) })));
  eq([r[0].sub, r[0].pl, r[0].ex, r[0].btns], ['501 · Double out', 'Tom, Henk', 'Tom 301 · Henk 200', ['Hervatten', 'Weggooien']], 'potje');
  eq([r[1].pl, r[1].ex, r[1].btns, r[1].sub], ['Piet, Kees', '2 spelers', ['Hervatten', 'Weggooien'], null], 'toernooi'); ok(/\d\d-\d\d \d\d:\d\d/.test(r[0].ts), 'tijd'); await p.close();
});

// ── echte snapshots: potje en toernooi-leg uit een lopend spel
const REAL = async () => {
  const { p } = await page(b, { db: DB('Tom', 'Henk', 'Piet', 'Kees'), fast: 10 }); await open(p, 600);
  await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0); state.scores = [121, 140]; renderGame(); _liveSaveNow(); }); await wait(200);
  const live = await RAW(p, 'darts_live'); await p.evaluate(() => { showScreen('screen-home'); });
  await p.evaluate(() => { const m = { p1: 'Piet', p2: 'Kees', w1: 0, w2: 0, winner: null, done: false }; trn = { format: 'knockout', players: ['Piet', 'Kees'], bracket: [[m]], gameScore: 501, doubleOut: false, bestOf: 3, ts: 1 }; window.__cb = 0; launchTrnMatchWithStart(m, function (w) { window.__cb++; trnRecordLegWin(m, w); }, 0); state.scores = [400, 301]; renderGame(); _liveSaveNow(); _trnSave(); }); await wait(200);
  const leg = await RAW(p, 'darts_live'), trnRaw = await RAW(p, 'darts_trn_live'); await p.close(); return { live, leg, trnRaw };
};
const R = await REAL();

await T.t('echte snapshots zijn geldig en B/C-voorwaarden kloppen (voorwaarde voor de volgende tests)', async () => {
  const L = JSON.parse(R.live), G = JSON.parse(R.leg);
  eq([L.state.trnMode, G.state.trnMode, !!G.trn, !!JSON.parse(R.trnRaw).trn.format], [false, true, true, true], 'echte vormen');
});

await T.t('Hervatten (A): potje terug op het spelscherm met de stand, geen vraag, darts_trn_live ongewijzigd, darts_live blijft bewaard; ook na herladen weer aangeboden', async () => {
  const { p, errs } = await COLD({ darts_live: R.live, darts_trn_live: TRN() }); const t0 = await RAW(p, 'darts_trn_live');
  await CLICK(p, 'live', '.hr-go'); await wait(500);
  const r = await p.evaluate(() => ({ scr: _curScreen, sc: state.scores, ask: document.querySelectorAll('.ask-ov').length, live: !!localStorage.getItem('darts_live') }));
  eq(r, { scr: 'screen-game', sc: [121, 140], ask: 0, live: true }, 'hervat'); eq(await RAW(p, 'darts_trn_live'), t0, 'toernooi ongewijzigd');
  const live2 = await RAW(p, 'darts_live'); await p.close();
  const o = await COLD({ darts_live: live2, darts_trn_live: t0 }); eq((await KINDS(o.p)).kinds, ['live', 'trn'], 'na herladen'); nerr(errs); nerr(o.errs); await o.p.close();
});

await T.t('Hervatten (B): toernooi-leg terug met trnMatchCallback; daarna blijft de toernooi-opslag gelijk; geen vraag', async () => {
  const { p, errs } = await COLD({ darts_live: R.leg, darts_trn_live: R.trnRaw }); eq((await KINDS(p)).kinds, ['live'], 'alleen B');
  await CLICK(p, 'live', '.hr-go'); await wait(500);
  const r = await p.evaluate(() => ({ scr: _curScreen, sc: state.scores, tm: state.trnMode, cb: typeof state.trnMatchCallback, ask: document.querySelectorAll('.ask-ov').length }));
  eq(r, { scr: 'screen-game', sc: [400, 301], tm: true, cb: 'function', ask: 0 }, 'leg hervat'); nerr(errs); await p.close();
});

await T.t('Hervatten (C): toernooi-overzicht terug, geen vraag; darts_live (A) ongewijzigd', async () => {
  const { p, errs } = await COLD({ darts_live: R.live, darts_trn_live: R.trnRaw }); const l0 = await RAW(p, 'darts_live');
  await CLICK(p, 'trn', '.hr-go'); await wait(400);
  const r = await p.evaluate(() => ({ scr: _curScreen, fmt: trn.format, ask: document.querySelectorAll('.ask-ov').length })); eq(r, { scr: 'screen-trn-overview', fmt: 'knockout', ask: 0 }, 'toernooi hervat'); eq(await RAW(p, 'darts_live'), l0, 'potje onaangeroerd'); nerr(errs); await p.close();
});

await T.t('snapshot verloopt tussen tekenen en tikken: melding, kaart weg, geen fout, niets gewist door de klik', async () => {
  const { p, errs } = await COLD({ darts_live: LIVE(), darts_trn_live: TRN() });
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('darts_live')); s.ts = Date.now() - 50 * 36e5; localStorage.setItem('darts_live', JSON.stringify(s)); });
  await CLICK(p, 'live', '.hr-go'); await wait(200);
  eq([(await KINDS(p)).kinds, await p.evaluate(() => _curScreen)], [['trn'], 'screen-home'], 'kaart weg, nog op Home'); ok(await RAW(p, 'darts_live'), 'klik wist niets'); nerr(errs); await p.close();
});

await T.t('Weggooien (A) met toernooi (C): eerst alleen de bevestiging; Annuleren laat alles; bevestigen wist alleen darts_live; C ongewijzigd; geen venster; blijft weg na herladen', async () => {
  const { p, errs } = await COLD({ darts_live: LIVE(), darts_trn_live: TRN() }); const s0 = await STORE(p), t0 = await RAW(p, 'darts_trn_live');
  await CLICK(p, 'live', '.hr-del'); eq((await ASK(p)).t, 'Potje weggooien?', 'vraag'); eq(await STORE(p), s0, 'nog niets gewijzigd'); await ANSWER(p, false); await wait(100); eq(await STORE(p), s0, 'na annuleren gelijk'); eq((await KINDS(p)).kinds, ['live', 'trn'], 'kaarten blijven');
  await CLICK(p, 'live', '.hr-del'); await ANSWER(p, true); await wait(200);
  eq([await RAW(p, 'darts_live'), await RAW(p, 'darts_trn_live')], [null, t0], 'alleen potje gewist'); eq((await KINDS(p)).kinds, ['trn'], 'alleen C'); await NOUI(p, 'na weggooien');
  const o = await COLD({ darts_trn_live: t0 }); eq((await KINDS(o.p)).kinds, ['trn'], 'na herladen'); nerr(errs); await p.close(); await o.p.close();
});

await T.t('Weggooien (C) met potje (A): alleen darts_trn_live gewist, darts_live byte-gelijk; A blijft; geen venster', async () => {
  const { p, errs } = await COLD({ darts_live: LIVE(), darts_trn_live: TRN() }); const l0 = await RAW(p, 'darts_live');
  await CLICK(p, 'trn', '.hr-del'); eq((await ASK(p)).t, 'Toernooi weggooien?', 'vraag'); await ANSWER(p, false); eq((await KINDS(p)).kinds, ['live', 'trn'], 'annuleren');
  await CLICK(p, 'trn', '.hr-del'); await ANSWER(p, true); await wait(200);
  eq([await RAW(p, 'darts_live'), await RAW(p, 'darts_trn_live')], [l0, null], 'alleen toernooi gewist'); eq((await KINDS(p)).kinds, ['live'], 'alleen A'); await NOUI(p, 'na weggooien'); nerr(errs); await p.close();
});

await T.t('Weggooien (B, toernooi-leg): omzetting exact zoals voorheen — darts_live weg, darts_trn_live = {ts:nu, trn: de trn uit de leg, screen:overzicht}; daarna kaart C zonder venster', async () => {
  const { p, errs } = await COLD({ darts_live: R.leg }); const trnLeg = JSON.stringify(JSON.parse(R.leg).trn); const t0 = Date.now();
  await CLICK(p, 'live', '.hr-del'); eq((await ASK(p)).t, 'Potje weggooien?', 'bestaande vraag'); await ANSWER(p, true); await wait(300);
  const t = JSON.parse(await RAW(p, 'darts_trn_live'));
  eq([await RAW(p, 'darts_live'), JSON.stringify(t.trn), t.screen, Object.keys(t).sort()], [null, trnLeg, 'screen-trn-overview', ['screen', 'trn', 'ts']], 'omzetting'); ok(t.ts >= t0 - 5000 && t.ts <= Date.now() + 5000, 'ts = nu');
  eq((await KINDS(p)).kinds, ['trn'], 'nu kaart C'); await NOUI(p, 'na omzetting'); nerr(errs); await p.close();
});

await T.t('B + C (S2): na weggooien van de leg staat het toernooi als C klaar; C zelf weggooien daarna wist het toernooi helemaal', async () => {
  const { p, errs } = await COLD({ darts_live: R.leg, darts_trn_live: R.trnRaw }); eq((await KINDS(p)).kinds, ['live'], 'alleen B');
  await CLICK(p, 'live', '.hr-del'); await ANSWER(p, true); await wait(200); eq((await KINDS(p)).kinds, ['trn'], 'C'); eq(await RAW(p, 'darts_live'), null, 'leg weg');
  await CLICK(p, 'trn', '.hr-del'); await ANSWER(p, true); await wait(200); eq([(await KINDS(p)).hidden, await RAW(p, 'darts_trn_live'), await RAW(p, 'darts_live')], [true, null, null], 'alles weg'); nerr(errs); await p.close();
});

await T.t('geen kaart van een net verlaten potje: Stop in een echt potje → Home toont geen kaart en darts_live is gewist', async () => {
  const { p, errs } = await COLD({}); await p.evaluate(() => { launchGame('501', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0); }); await wait(300);
  ok(await RAW(p, 'darts_live'), 'potje opgeslagen'); await p.evaluate(() => showScreen('screen-home')); await wait(150);
  eq([(await KINDS(p)).hidden, await RAW(p, 'darts_live')], [true, null], 'geen kaart, gewist'); nerr(errs); await p.close();
});

await T.t('AP1 blijft: met kaart A zichtbaar vraagt "Laatste potje opnieuw" nog "Lopend potje vervangen?"; Annuleren laat darts_live en kaart staan; Hervatten vroeg niets', async () => {
  const { p, errs } = await COLD({ darts_live: LIVE() }); const l0 = await RAW(p, 'darts_live');
  await p.evaluate(() => { const x = [...document.querySelectorAll('#home-last .hl-btns button')].find(y => y.textContent === 'Tom'); x.click(); });
  eq((await ASK(p)).t, 'Lopend potje vervangen?', 'AP1-vraag'); await ANSWER(p, false); await wait(100);
  eq([await RAW(p, 'darts_live'), (await KINDS(p)).kinds, await p.evaluate(() => _curScreen)], [l0, ['live'], 'screen-home'], 'ongewijzigd'); nerr(errs); await p.close();
});

await T.t('AP1 route 6 blijft: met alleen kaart C vraagt het starten van een nieuw toernooi nog "Lopend toernooi vervangen?"', async () => {
  const { p, errs } = await COLD({ darts_trn_live: TRN() }); await p.evaluate(() => { trnPlayers = ['Tom', 'Henk']; trnFormat = 'knockout'; trnBO = 1; trnDoubleOut = true; trnGame = 501; startTournament(); });
  eq((await ASK(p)).t, 'Lopend toernooi vervangen?', 'AP1 route 6'); await ANSWER(p, false); eq([await RAW(p, 'darts_trn_live') !== null, (await KINDS(p)).kinds], [true, ['trn']], 'ongewijzigd'); nerr(errs); await p.close();
});

await T.t('Engels: kopjes en knoppen vertaald; namen (Winnaar, Stop, Mis, Bot) blijven letterlijk; HTML in een naam wordt niet uitgevoerd', async () => {
  const names = ['Winnaar', 'Stop', 'Mis', 'Bot', '<img src=x onerror="window.__xss=1">'];
  const live = LIVE({ state: { gameType: '501', players: names, scores: [1, 2, 3, 4, 5], trnMode: false, x01Start: 501, doubleOut: true, matchN: 1, matchSets: 1 } });
  const { p, errs } = await COLD({ lang: 'en', darts_live: live, darts_trn_live: TRN(KO(false)) }); await wait(400);
  const r = await p.evaluate(() => ({ lab: document.querySelector('#home-resume .home-section-label').textContent, k: [...document.querySelectorAll('#home-resume .hr-k')].map(x => x.textContent), b: [...document.querySelectorAll('#home-resume .hl-btns button')].map(x => x.textContent), pl: document.querySelector('#home-resume .hr-pl').textContent, ex: document.querySelector('#home-resume .hr-ex').textContent, trnEx: document.querySelectorAll('#home-resume .hr-ex')[1].textContent, xss: window.__xss === 1 ? 1 : 0, imgs: document.querySelectorAll('#home-resume img').length }));
  eq(r.k, ['Unfinished game', 'Unfinished tournament'], 'kopjes'); eq(r.b, ['Resume', 'Discard', 'Resume', 'Discard'], 'knoppen'); eq(r.lab.toLowerCase(), 'resume', 'label');
  ok(r.pl.startsWith('Winnaar, Stop, Mis, Bot, <img'), 'namen letterlijk: ' + r.pl); ok(r.ex.startsWith('Winnaar 1 · Stop 2 · Mis 3 · Bot 4'), 'stand: ' + r.ex); eq(r.trnEx, '2 players', 'aantal spelers'); eq([r.xss, r.imgs], [0, 0], 'geen uitvoering'); nerr(errs); await p.close();
});

await T.t('layout 320/360/375/390/430: geen horizontale overflow, knoppen ≥ 44 px, kaarten onder elkaar vóór "Nieuw spel", ook met lange namen en alle vier de blokken', async () => {
  const long = ['Alexandrina-Maximiliaan1', 'Bartholomeus-Konstantin2', 'Christoffel-Johannes3', 'Dominicus-Valentijn4'];
  const live = LIVE({ state: { gameType: '501', players: long, scores: [501, 400, 300, 200], trnMode: false, x01Start: 501, doubleOut: true, matchN: 1, matchSets: 1 } });
  const bad = [];
  for (const w of [320, 360, 375, 390, 430]) {
    const { p } = await COLD({ darts_live: live, darts_trn_live: TRN(Object.assign(KO(false), { players: long })) }, { viewport: { width: w, height: w === 375 ? 667 : 844 } });
    const r = await p.evaluate(() => { const c = [...document.querySelectorAll('#home-resume .home-last')], rs = c.map(x => x.getBoundingClientRect()), last = document.getElementById('home-last'); const lr = last.hidden ? null : last.getBoundingClientRect();
      return { ov: document.documentElement.scrollWidth > innerWidth + 1 || document.getElementById('app-content').scrollWidth > document.getElementById('app-content').clientWidth + 1, h: [...document.querySelectorAll('#home-resume .hl-btns button')].map(x => Math.round(x.getBoundingClientRect().height)), stack: rs.length === 2 && rs[0].bottom <= rs[1].top + 1, before: !lr || rs[rs.length - 1].bottom <= lr.top + 1, inside: rs.every(x => x.left >= 0 && x.right <= innerWidth + 1), kids: [...document.querySelectorAll('#home-resume .home-last *')].some(e => { const a = e.getBoundingClientRect(), q = e.closest('.home-last').getBoundingClientRect(); return a.width > 0 && (a.right > q.right + 1 || a.left < q.left - 1); }) }; });
    if (r.ov) bad.push(w + ': overflow'); if (r.h.some(x => x < 44)) bad.push(w + ': knop < 44 ' + r.h); if (!r.stack) bad.push(w + ': kaarten niet onder elkaar'); if (!r.before) bad.push(w + ': kaart na Nieuw spel'); if (!r.inside) bad.push(w + ': buiten scherm'); if (r.kids) bad.push(w + ': kind buiten kaart');
    await p.close();
  }
  ok(!bad.length, bad.join(' | '));
});

await T.t('kleur (donker en licht): toernooikaarten (B, C) groen — rand, kop en knop Hervatten; potjeskaart (A) ongewijzigd terracotta; Weggooien blijft neutraal', async () => {
  const bad = [];
  for (const th of ['dark', 'light']) {
    for (const [naam, ls, kinds] of [['A+C', { darts_live: LIVE(), darts_trn_live: TRN() }, ['A', 'C']], ['B', { darts_live: LEG() }, ['B']]]) {
      const { p } = await COLD(Object.assign({ theme: th }, ls));
      const r = await p.evaluate(() => { const css = (e, k) => getComputedStyle(e)[k]; const root = getComputedStyle(document.documentElement);
        return { hit: root.getPropertyValue('--hit').trim(), hitT: root.getPropertyValue('--hit-text').trim(), acc: root.getPropertyValue('--accent').trim(), card: [...document.querySelectorAll('#home-resume .home-last')].map(c => ({ trn: c.classList.contains('hr-trn'), border: css(c, 'borderTopColor'), kick: css(c.querySelector('.hr-k'), 'color'), go: css(c.querySelector('.hr-go'), 'backgroundColor'), del: css(c.querySelector('.hr-del'), 'backgroundColor') })) }; });
      const toRgb = (h) => { if (h.startsWith('#')) { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; } return h; };
      kinds.forEach((k, i) => { const c = r.card[i]; const g = k !== 'A';
        if (c.trn !== g) bad.push(th + ' ' + k + ': hr-trn ' + c.trn);
        if (g) { if (c.go !== toRgb(r.hit)) bad.push(th + ' ' + k + ': knop niet groen ' + c.go); if (c.border !== toRgb(r.hit)) bad.push(th + ' ' + k + ': rand niet groen ' + c.border); if (c.kick !== toRgb(r.hitT)) bad.push(th + ' ' + k + ': kop niet groen ' + c.kick); }
        else { if (c.go !== toRgb(r.acc)) bad.push(th + ' A: knop niet terracotta ' + c.go); if (c.border === toRgb(r.hit)) bad.push(th + ' A: rand groen'); }
        if (c.del === c.go) bad.push(th + ' ' + k + ': Weggooien niet neutraal'); });
      await p.close();
    }
  }
  ok(!bad.length, bad.join(' | '));
});

await T.t('toernooi-opzet: gekozen spelers meteen herkenbaar (vinkje + groene tekst), ook na verwijderen weer neutraal; normale opzet blijft terracotta; selectie ongewijzigd (klik op gekozen speler doet niets)', async () => {
  const bad = [];
  for (const th of ['dark', 'light']) {
    const { p, errs } = await COLD({ theme: th });
    await p.evaluate(() => { showScreen('screen-trn-setup'); goToTrnStep(3); });
    const st = () => p.evaluate(() => { const root = getComputedStyle(document.documentElement); return { hit: root.getPropertyValue('--hit').trim(), hitT: root.getPropertyValue('--hit-text').trim(), chips: [...document.querySelectorAll('#trn-known-names .known-name-btn')].map(c => ({ t: c.textContent.replace(/\s+/g, ' ').trim(), on: c.classList.contains('known-name-active'), chk: !!c.querySelector('.kn-check'), col: getComputedStyle(c).color, ck: c.querySelector('.kn-check') ? getComputedStyle(c.querySelector('.kn-check')).color : null })), n: trnPlayers.length }; });
    const rgb = (h) => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
    let s0 = await st(); if (s0.chips.some(c => c.on)) bad.push(th + ': vooraf al gekozen');
    await p.evaluate(() => { document.querySelector('#trn-known-names .known-name-btn').click(); }); // klik op een bekende naam: voegt toe
    let s1 = await st(); const on = s1.chips.filter(c => c.on);
    if (s1.n !== 1 || on.length !== 1) bad.push(th + ': na toevoegen n=' + s1.n + ' gekozen=' + on.length);
    else { if (!on[0].chk || !on[0].t.startsWith('✓')) bad.push(th + ': geen vinkje'); if (on[0].col !== rgb(s1.hitT) && on[0].col !== s1.hitT) bad.push(th + ': tekst niet groen ' + on[0].col); if (on[0].ck !== on[0].col) bad.push(th + ': vinkje andere kleur'); }
    await p.evaluate(() => { document.querySelector('#trn-known-names .known-name-active').click(); }); // klik op gekozen speler: niets
    eq((await st()).n, 1, th + ': klik op gekozen speler verandert niets');
    await p.evaluate(() => trnRemovePlayer(0)); const s2 = await st(); if (s2.n !== 0 || s2.chips.some(c => c.on)) bad.push(th + ': na verwijderen nog gekozen');
    // normale opzet: ongewijzigd terracotta
    await p.evaluate(() => { showScreen('screen-setup'); selectGame('501'); goToSetupStep(3); document.getElementById('player-name-input').value = 'Tom'; addPlayer(); });
    const n = await p.evaluate((th) => { const e = document.querySelector('#known-names .known-name-active'); const pr = document.createElement('i'); pr.style.color = th === 'light' ? 'var(--accent-fg)' : 'var(--accent)'; document.body.appendChild(pr); const want = getComputedStyle(pr).color; pr.remove(); return [getComputedStyle(e).color, want]; }, th);
    // donker: --accent (terracotta); licht: --accent-fg = --terra-700 (4D-4b, goedgekeurde tekstcontrast), niet meer --accent
    if (n[0] !== n[1]) bad.push(th + ': normale opzet niet terracotta ' + n[0] + ' (verwacht ' + n[1] + ')'); if (errs.length) bad.push('pageerror ' + errs[0]); await p.close();
  }
  ok(!bad.length, bad.join(' | '));
});

await T.t('bron: lezen en tekenen schrijven/wissen niets; opruiming gebruikt exact de criteria van _liveOffer; geen automatisch venster; wrapper tekent ná het wissen; geen data in HTML-strings', async () => {
  const src = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const cut = (a, z) => { const i = src.indexOf(a), j = src.indexOf(z, i); if (i < 0 || j < 0) throw new Error('niet gevonden ' + a); return src.slice(i, j); };
  const rd = cut('function _hrRead(', 'function _liveExpire('), rn = cut('function _hrCard(', 'function homeResume(');
  ok(!/setItem|removeItem|_liveClear|_trnClear|saveDB|_lsSet/.test(rd + rn), 'lezen/tekenen schrijft of wist niet');
  const ex = cut('function _liveExpire(', 'function _hrCard(');
  ok(/!s\.ts\|\|now-s\.ts>LIVE_MAX_AGE\|\|!_LIVE_RENDER\[s\.screen\]\|\|!s\.state/.test(ex) && /!t\.ts\|\|now-t\.ts>LIVE_MAX_AGE\*3\|\|!t\.trn\|\|!t\.trn\.format/.test(ex), 'criteria gelijk aan _liveOffer');
  const lo = cut('function _liveOffer(', 'function _liveResumeStored');
  ok(lo.includes('!s.ts||now-s.ts>LIVE_MAX_AGE||!_LIVE_RENDER[s.screen]||!s.state') && lo.includes('!t.ts||now-t.ts>LIVE_MAX_AGE*3||!t.trn||!t.trn.format'), '_liveOffer-criteria ongewijzigd');
  ok(!/setTimeout\(_liveOffer/.test(src), 'geen automatisch venster meer');
  ok(/_liveClear\(\);\}\s*\n\s*if\(id==='screen-home'\)\{try\{_renderHomeResume\(\)/.test(src), 'wrapper tekent na _liveClear');
  const dis = cut('function _liveDiscard(', 'function _trnResumeStored');
  ok(dis.includes("localStorage.setItem(TRN_KEY,JSON.stringify({ts:Date.now(),trn:s.trn,screen:'screen-trn-overview'}))"), 'omzetting letterlijk behouden'); ok(!/_liveOffer/.test(dis), 'geen herbieding via venster');
  ok(!/<\/?(div|span|button)[^>]*'\s*\+|\+\s*'[^']*<(div|span|button)/.test(rn.replace(/'<div class="home-last">[^]*?<\/div><\/div>';/, '')), 'geen data in HTML-strings');
});

process.exit(T.done());
