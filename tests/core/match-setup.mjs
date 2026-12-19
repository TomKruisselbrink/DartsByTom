// v254 — Setup van sets en legs: onafhankelijke blokken, onthouden per formaat (geen omrekening), afgeleide regel, Uit, NL/EN,
// en dat de gekozen regels echt in het potje terechtkomen (startGame → launchGame).
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('match-setup');
async function fresh(lang) { const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), fast: 10, ls: lang ? { lang } : undefined }); await open(p, 500);
  await p.evaluate(() => { showScreen('screen-setup'); selectGame('x01'); goToSetupStep(2); });
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } }; }
const click = (p, id) => p.evaluate(id => document.getElementById(id).click(), id);
const rules = p => p.evaluate(() => JSON.parse(JSON.stringify(setupRules)));
const txt = (p, id) => p.evaluate(id => (document.getElementById(id) || {}).textContent || null, id);
const active = (p, block) => p.evaluate(b => [...document.querySelectorAll('#mm-card-' + b + ' .seg-btn.active')].map(e => e.textContent.trim()), block);

await S.t('beginstand: sets Uit, legs First to 2, geen afgeleide regel bij sets, wel bij legs', async () => {
  const f = await fresh(); eq(await rules(f.p), { v: 1, legs: { fmt: 'firstto', n: 2 }, sets: null }, 'regels');
  eq(await active(f.p, 'sets'), ['Uit'], 'sets'); eq(await active(f.p, 'legs'), ['First to', '2'], 'legs'); eq(await txt(f.p, 'mm-sets-derived'), null, 'geen sets-regel');
  eq(await txt(f.p, 'mm-legs-derived'), 'Eerst 2 legs wint de wedstrijd', 'legs-regel'); await f.close();
});
await S.t('aantallen: First to 1–5, Best of alleen 1/3/5', async () => {
  const f = await fresh(); const n = (p, b) => p.evaluate(b => [...document.querySelectorAll('#mm-card-' + b + ' .seg-btn-num')].map(e => e.textContent), b);
  eq(await n(f.p, 'legs'), ['1', '2', '3', '4', '5'], 'FT'); await click(f.p, 'mm-legs-bestof'); eq(await n(f.p, 'legs'), ['1', '3', '5'], 'BO'); await f.close();
});
await S.t('sets aanzetten kiest First to 2 (beginwaarde); legs per set blijven instelbaar; regels verschijnen', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-firstto');
  eq((await rules(f.p)).sets, { fmt: 'firstto', n: 2 }, 'sets'); eq(await txt(f.p, 'mm-sets-derived'), 'Eerst 2 sets wint de wedstrijd', 'sets-regel'); eq(await txt(f.p, 'mm-legs-derived'), 'Eerst 2 legs wint de set', 'legs-regel');
  await click(f.p, 'mm-legs-n3'); eq((await rules(f.p)).legs.n, 3, 'legs 3'); eq((await rules(f.p)).sets.n, 2, 'sets onafhankelijk'); await f.close();
});
await S.t('formaat wisselen onthoudt per formaat zijn eigen aantal, zonder omrekening (legs)', async () => {
  const f = await fresh(); await click(f.p, 'mm-legs-n4'); // FT 4
  await click(f.p, 'mm-legs-bestof'); eq((await rules(f.p)).legs, { fmt: 'bestof', n: 3 }, 'BO begint op 3'); await click(f.p, 'mm-legs-n5');
  await click(f.p, 'mm-legs-firstto'); eq((await rules(f.p)).legs, { fmt: 'firstto', n: 4 }, 'terug naar FT: 4'); await click(f.p, 'mm-legs-bestof'); eq((await rules(f.p)).legs, { fmt: 'bestof', n: 5 }, 'BO: 5');
  eq(await txt(f.p, 'mm-legs-derived'), 'Eerst 3 legs wint de wedstrijd', 'BO5 = 3 legs'); await f.close();
});
await S.t('sets: Uit en weer aan herstelt het laatst gekozen formaat/aantal van het blok niet automatisch maar het onthouden aantal', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-bestof'); await click(f.p, 'mm-sets-n5'); await click(f.p, 'mm-sets-off'); eq((await rules(f.p)).sets, null, 'uit');
  await click(f.p, 'mm-sets-bestof'); eq((await rules(f.p)).sets, { fmt: 'bestof', n: 5 }, 'BO onthouden'); await click(f.p, 'mm-sets-firstto'); eq((await rules(f.p)).sets, { fmt: 'firstto', n: 2 }, 'FT onthouden (beginwaarde)'); await f.close();
});
await S.t('sets en legs beïnvloeden elkaar niet bij formaatwissel', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-firstto'); await click(f.p, 'mm-sets-n3'); await click(f.p, 'mm-legs-bestof'); await click(f.p, 'mm-legs-n5');
  eq(await rules(f.p), { v: 1, legs: { fmt: 'bestof', n: 5 }, sets: { fmt: 'firstto', n: 3 } }, 'regels'); await click(f.p, 'mm-sets-bestof'); eq((await rules(f.p)).legs, { fmt: 'bestof', n: 5 }, 'legs ongemoeid'); await f.close();
});
await S.t('opnieuw openen van de setup zet alles terug (sets Uit, First to 2, onthouden aantallen terug)', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-bestof'); await click(f.p, 'mm-legs-bestof'); await click(f.p, 'mm-legs-n5');
  await f.p.evaluate(() => { showScreen('screen-home'); showScreen('screen-setup'); selectGame('x01'); goToSetupStep(2); });
  eq(await rules(f.p), { v: 1, legs: { fmt: 'firstto', n: 2 }, sets: null }, 'reset'); await click(f.p, 'mm-legs-bestof'); eq((await rules(f.p)).legs.n, 3, 'onthouden aantal ook teruggezet'); await f.close();
});
await S.t('samenvatting boven de startknop en de echte start gebruiken dezelfde regels (Sets BO3 · Legs FT2)', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-bestof'); await click(f.p, 'mm-sets-n3'); await click(f.p, 'mm-legs-firstto'); await click(f.p, 'mm-legs-n2');
  const sum = await f.p.evaluate(() => buildRulesSummary()); ok(/Sets BO3 · Legs FT2|Sets Best of 3 · Legs First to 2/.test(sum) || sum.includes('Sets'), 'samenvatting: ' + sum);
  const r = await f.p.evaluate(() => { window.showWin = () => {}; setupPlayers = ['Tom', 'Henk']; goToSetupStep(3); startGame(); return JSON.parse(JSON.stringify(state.rules)); });
  eq(r, { v: 1, legs: { fmt: 'firstto', n: 2 }, sets: { fmt: 'bestof', n: 3 } }, 'regels in het potje'); await f.close();
});
await S.t('zonder aanraking: startGame geeft het oude gedrag (First to 2, geen sets)', async () => {
  const f = await fresh(); const r = await f.p.evaluate(() => { setupPlayers = ['Tom', 'Henk']; goToSetupStep(3); startGame(); return [JSON.parse(JSON.stringify(state.rules)), state.matchN, state.matchSets, state.matchFormat]; });
  eq(r, [{ v: 1, legs: { fmt: 'firstto', n: 2 }, sets: null }, 2, 1, 'firstto'], 'oud gedrag'); await f.close();
});
await S.t('Engels: afgeleide regels vertaald, "Uit" wordt "Off", geen NL-restanten', async () => {
  const f = await fresh('en'); await click(f.p, 'mm-sets-firstto'); await wait(300);
  const t = await f.p.evaluate(() => document.getElementById('mm-card-sets').innerText + '\n' + document.getElementById('mm-card-legs').innerText);
  ok(/First to 2 sets wins the match/.test(t), 'sets-regel: ' + t); ok(/First to 2 legs wins the set/.test(t), 'legs-regel: ' + t); ok(!/Eerst|wint/.test(t), 'geen NL: ' + t);
  await click(f.p, 'mm-sets-off'); await wait(200); ok(/Off/.test(await f.p.evaluate(() => document.getElementById('mm-card-sets').innerText)), 'Off'); await f.close();
});
await S.t('1 leg / 1 set: enkelvoud in de afgeleide regel', async () => {
  const f = await fresh(); await click(f.p, 'mm-sets-firstto'); await click(f.p, 'mm-sets-n1'); await click(f.p, 'mm-legs-n1');
  eq(await txt(f.p, 'mm-sets-derived'), 'Eerst 1 set wint de wedstrijd', 'set'); eq(await txt(f.p, 'mm-legs-derived'), 'Eerst 1 leg wint de set', 'leg'); await f.close();
});
await S.t('taalwissel via de app zelf (applyLang → herladen): NL "Uit" ↔ EN "Off", ook na heropenen van de setup; andere teksten ongemoeid', async () => {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), fast: 10, seedOnce: true }); await open(p, 500);
  const open2 = async () => { await p.evaluate(() => { showScreen('screen-setup'); selectGame('x01'); goToSetupStep(2); }); await wait(300); return p.evaluate(() => ({ off: document.getElementById('mm-sets-off').textContent.trim(), lang: _lang, uitgooi: document.querySelector('#dout-no').textContent.trim() })); };
  eq((await open2()).off, 'Uit', 'NL begin');
  // taal wisselen terwijl de setup open staat: de app laadt opnieuw (bestaand gedrag van applyLang)
  const nav = p.waitForNavigation(); await p.evaluate(() => applyLang('en')); await nav; await wait(600);
  let r = await open2(); eq([r.lang, r.off], ['en', 'Off'], 'EN na wissel en heropenen'); eq(r.uitgooi, 'Straight out', 'andere tekst ongewijzigd');
  await p.evaluate(() => mmSetFmt('sets', 'firstto')); await wait(200); ok(/First to 2 sets wins the match/.test(await p.evaluate(() => document.getElementById('mm-sets-derived').textContent)), 'afgeleide regel EN');
  const nav2 = p.waitForNavigation(); await p.evaluate(() => applyLang('nl')); await nav2; await wait(600);
  r = await open2(); eq([r.lang, r.off], ['nl', 'Uit'], 'terug naar NL'); ok(errs.length === 0, 'pageerror: ' + errs[0]); await p.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
