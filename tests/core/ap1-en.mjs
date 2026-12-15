// AP1 in het Engels: de vervangbevestiging ("Lopend potje/toernooi vervangen?") moet in de Engelse interface volledig Engels zijn
// (titel, uitleg en de knop "Replace"; "Cancel" bestond al) en in het Nederlands ongewijzigd blijven. De dialogen worden via de echte
// routes opgeroepen met echt opgeslagen toestanden (S1 potje via _ap1Gate, S3 toernooi en S4 combinatie via startTournament).
// Gedekt: drie dialogen EN, dezelfde drie NL, een EN-dialoog doorlopen (Cancel = niets gewijzigd, Replace = precies één start),
// en een statische controle dat elke AP1-tekst en het knoplabel een I18N-sleutel hebben. Niet gedekt: echte iPhone.
import fs from 'node:fs';
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('ap1-en');
const b = await browser();

const LIVE = (o = {}) => JSON.stringify(Object.assign({ v: 1, ts: Date.now(), screen: 'screen-game', trn: null,
  state: { gameType: '501', players: ['Oud1', 'Oud2'], scores: [301, 200], trnMode: false } }, o));
const KO = { format: 'knockout', players: ['A', 'B'], bracket: [[{ p1: 'A', p2: 'B', w1: 0, w2: 0, winner: null, done: false }]] };
const TRN = () => JSON.stringify({ ts: Date.now(), trn: KO, screen: 'screen-trn-overview' });
const LEG = { state: { gameType: '501', players: ['A', 'B'], scores: [1, 1], trnMode: true }, trn: KO };

const TXT = {
  nl: {
    potje: { t: 'Lopend potje vervangen?', s: 'Er staat nog een onafgemaakt potje. Als je doorgaat, wordt dit potje vervangen.', no: 'Annuleren', yes: 'Vervangen' },
    toernooi: { t: 'Lopend toernooi vervangen?', s: 'Er staat nog een toernooi opgeslagen. Als je doorgaat, wordt dit toernooi vervangen.', no: 'Annuleren', yes: 'Vervangen' },
    combo: { t: 'Lopend toernooi vervangen?', s: 'Er staat nog een toernooi opgeslagen met een onafgemaakt potje. Als je doorgaat, worden dit toernooi en dat potje vervangen.', no: 'Annuleren', yes: 'Vervangen' },
  },
  en: {
    potje: { t: 'Replace current game?', s: 'There is still an unfinished game. If you continue, this game will be replaced.', no: 'Cancel', yes: 'Replace' },
    toernooi: { t: 'Replace current tournament?', s: 'A tournament is still saved. If you continue, this tournament will be replaced.', no: 'Cancel', yes: 'Replace' },
    combo: { t: 'Replace current tournament?', s: 'A tournament is still saved together with an unfinished game. If you continue, this tournament and that game will be replaced.', no: 'Cancel', yes: 'Replace' },
  },
};
const STATE = {
  potje: [LIVE(), null, () => { window.__g = (window.__g || 0); _ap1Gate(function () { window.__g++; }); }],
  toernooi: [null, TRN(), () => { startTournament(); }],
  combo: [LIVE(LEG), TRN(), () => { startTournament(); }],
};
const ASK = (p) => p.evaluate(() => { const f = document.querySelector('.ask-ov'); return f ? { t: f.querySelector('.ask-t').textContent, s: f.querySelector('.ask-s').textContent, no: f.querySelector('.ask-no').textContent, yes: f.querySelector('.ask-yes').textContent } : null; });
const SETUP = (p, live, trn) => p.evaluate(([l, t]) => {
  document.querySelectorAll('.ask-ov').forEach(e => e.remove()); try { closeGameSheet(); } catch (e) {}
  showScreen('screen-trn-setup'); localStorage.removeItem('darts_live'); localStorage.removeItem('darts_trn_live');
  if (l) localStorage.setItem('darts_live', l); if (t) localStorage.setItem('darts_trn_live', t);
  trnPlayers = ['Tom', 'Henk']; trnFormat = 'knockout'; trnDoubleOut = true; trnBO = 3; trnGroups = 2; trnGame = 501;
}, [live, trn]);
const SHOW = async (p, kind) => { const [l, t, fn] = STATE[kind]; await SETUP(p, l, t); await p.evaluate(fn); await wait(600); return ASK(p); };

for (const lang of ['en', 'nl']) {
  await T.t(`${lang.toUpperCase()}: drie AP1-dialogen (potje, toernooi, combinatie) tonen ${lang === 'en' ? 'Engelse' : 'ongewijzigde Nederlandse'} titel, uitleg en knoppen`, async () => {
    const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), ls: { lang } }); await open(p, 900);
    for (const k of ['potje', 'toernooi', 'combo']) eq(await SHOW(p, k), TXT[lang][k], lang + ' ' + k);
    if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
  });
}

await T.t('EN: de dialoog werkt nog — Cancel = niets gewijzigd en geen start, Replace = precies één start', async () => {
  const { p, errs } = await page(b, { db: DB('Tom', 'Henk'), ls: { lang: 'en' }, fast: 10 }); await open(p, 900);
  const LIVE0 = LIVE();
  await SETUP(p, LIVE0, null); await p.evaluate(() => { window.__g = 0; _ap1Gate(function () { window.__g++; }); }); await wait(500);
  eq((await ASK(p)).yes, 'Replace', 'EN knop');
  await p.evaluate(() => document.querySelector('.ask-no').click()); await wait(400);
  eq(await ASK(p), null, 'dialoog weg'); eq(await p.evaluate(() => window.__g), 0, 'geen start na Cancel');
  eq(await p.evaluate(() => localStorage.getItem('darts_live')), LIVE0, 'darts_live ongewijzigd na Cancel');
  await p.evaluate(() => { _ap1Gate(function () { window.__g++; }); }); await wait(500);
  await p.evaluate(() => document.querySelector('.ask-yes').click()); await wait(400);
  eq(await p.evaluate(() => window.__g), 1, 'precies één start na Replace'); eq(await ASK(p), null, 'geen tweede vraag');
  if (errs.length) throw new Error('pageerror ' + errs[0]); await p.close();
});

await T.t('statisch: elke AP1-tekst en het knoplabel "Vervangen" heeft een I18N-sleutel (geen onvertaalde AP1-tekst meer)', async () => {
  const { p } = await page(b, { db: DB('Tom', 'Henk') }); await open(p, 600);
  const r = await p.evaluate(() => { const all = []; Object.keys(_AP1_TXT).forEach(k => _AP1_TXT[k].forEach(s => all.push(s))); all.push('Vervangen', 'Annuleren');
    return all.filter(s => typeof I18N[s] !== 'string' || !I18N[s]); });
  eq(r, [], 'AP1-teksten zonder I18N-sleutel');
  const html = fs.readFileSync(process.env.ROOT ? process.env.ROOT.replace(/\/?$/, '/') + 'index.html' : new URL('../../index.html', import.meta.url), 'utf8');
  const src = (html.match(/_askConfirm\(_AP1_TXT\[kind\]\[0\],_AP1_TXT\[kind\]\[1\],'([^']+)'/) || [])[1];
  eq(src, 'Vervangen', 'knoplabel in _ap1Gate'); await p.close();
});

await b.close();
process.exit(T.done());
