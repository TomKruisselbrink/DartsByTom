// v254 — Wedstrijdmodel (sets en legs onafhankelijk): mmNeed/mmFromLegacy/mmNormalize/mmApplyLeg, één winnaarbepaling,
// setovergangen, currentSet/legInSet/legTotal, kop, oude snapshots (individueel en 2 tegen 2), opslag (legResult/setResult/matchRules).
// Draaien: node tests/core/match-model.mjs (zie tests/README.md).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { browser, page, open, suite, eq, ok, DB, wait } from './h.mjs';
const b = await browser(); const S = suite('match-model');
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = fs.readFileSync(path.join(HERE, '..', '..', 'index.html'), 'utf8');
async function fresh(db = DB('Tom', 'Henk', 'Piet', 'Kees')) {
  const { p, errs } = await page(b, { db, fast: 10 }); await open(p, 500);
  await p.evaluate(() => { window.__won = 0; window.showWin = function () { window.__won++; }; });
  return { p, errs, close: async () => { if (errs.length) throw new Error('pageerror: ' + errs[0]); await p.close(); } };
}
const R = (lf, ln, sf, sn) => ({ v: 1, legs: { fmt: lf, n: ln }, sets: sf ? { fmt: sf, n: sn } : null });
const launch = (rules, pl = ['Tom', 'Henk'], dbl = false) => `launchGame('501',${JSON.stringify(pl)},${dbl},'firstto',1,1,501,0,${JSON.stringify(rules)});`;
const prog = p => p.evaluate(() => ({ lw: state.legWins.slice(), sw: state.setWins.slice(), lis: state.legsInSet.slice(), lt: state.legTotal.slice(), lin: state.legInSet, cs: state.currentSet, cl: state.currentLeg, won: window.__won }));
// speel legs: elke leg wordt door de opgegeven speler gewonnen (zonder dubbelvraag: single out)
const play = (p, ws) => p.evaluate(ws => { ws.forEach(w => { if (window.__won) return; state.scores[w] = 40; state.history = state.history || []; endGame501(state.players[w]); }); }, ws);

await S.t('mmNeed: First to = n, Best of = ceil(n/2), ook voor oude even waarden', async () => {
  const f = await fresh();
  const r = await f.p.evaluate(() => [[1, 2, 3, 4, 5].map(n => mmNeed({ fmt: 'firstto', n })), [1, 3, 5].map(n => mmNeed({ fmt: 'bestof', n })), [2, 4, 6].map(n => mmNeed({ fmt: 'bestof', n }))]);
  eq(r[0], [1, 2, 3, 4, 5], 'First to'); eq(r[1], [1, 2, 3], 'Best of 1/3/5'); eq(r[2], [1, 2, 3], 'oude Best of 2/4/6 (ceil, zoals voorheen)'); await f.close();
});
await S.t('mmFromLegacy = het oude gedrag (legsNeeded/setsNeeded van vóór v254) voor alle oude combinaties', async () => {
  const f = await fresh();
  const bad = await f.p.evaluate(() => {
    const bad = [];
    for (const fmt of ['firstto', 'bestof', undefined, '', 'raar']) for (let n = 1; n <= 7; n++) for (let s = 1; s <= 4; s++) {
      const m = fmt || 'firstto', oldL = m === 'firstto' ? n : Math.ceil(n / 2), oldS = m === 'firstto' ? s : Math.ceil(s / 2);
      const r = mmFromLegacy(fmt, n, s);
      if (mmNeed(r.legs) !== oldL || (s > 1 ? !r.sets || mmNeed(r.sets) !== oldS : r.sets !== null)) bad.push([fmt, n, s]);
    }
    return bad;
  });
  eq(bad, [], 'afwijkingen'); await f.close();
});
await S.t('mmNormalize: geldige regels blijven, ongeldige geven null', async () => {
  const f = await fresh();
  const r = await f.p.evaluate(() => ({
    ok: mmNormalize({ v: 1, legs: { fmt: 'bestof', n: 5 }, sets: { fmt: 'firstto', n: 3 } }), off: mmNormalize({ legs: { fmt: 'firstto', n: 2 }, sets: null }),
    bad: [null, 5, 'x', [], {}, { legs: { fmt: 'x', n: 1 } }, { legs: { fmt: 'firstto', n: 0 } }, { legs: { fmt: 'firstto', n: 1.5 } }, { legs: { fmt: 'firstto', n: 1 }, sets: { fmt: 'firstto' } }, { legs: { fmt: 'firstto', n: 100 } }].map(x => mmNormalize(x))
  }));
  eq(r.ok, { v: 1, legs: { fmt: 'bestof', n: 5 }, sets: { fmt: 'firstto', n: 3 } }, 'geldig'); eq(r.off.sets, null, 'sets uit'); eq(r.bad.every(x => x === null), true, 'alle ongeldige = null'); await f.close();
});
await S.t('mmApplyLeg muteert zijn invoer niet', async () => {
  const f = await fresh();
  const r = await f.p.evaluate(() => { const p = { legWins: [0, 0], setWins: [0, 0], legsInSet: [0, 0], legTotal: [0, 0], legInSet: 0, currentSet: 1 }, snap = JSON.stringify(p); mmApplyLeg(mmNormalize({ legs: { fmt: 'firstto', n: 2 }, sets: { fmt: 'firstto', n: 2 } }), p, 0, []); return JSON.stringify(p) === snap; });
  ok(r, 'invoer ongewijzigd'); await f.close();
});
await S.t('sets First to 3 + legs Best of 5: setovergang, legs per set terug op 0, currentSet en legInSet kloppen', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('bestof', 5, 'firstto', 3)));
  let s = await prog(f.p); eq([s.cs, s.lin, s.lt], [1, 0, [0, 0]], 'start');
  await play(f.p, [0, 1]); s = await prog(f.p); eq([s.cs, s.lin, s.lis, s.lt, s.sw], [1, 2, [1, 1], [1, 1], [0, 0]], 'na 2 legs: nog set 1, 2 legs gespeeld');
  await play(f.p, [0, 0]); s = await prog(f.p); eq([s.cs, s.lin, s.lis, s.sw, s.lt, s.cl], [2, 0, [0, 0], [1, 0], [3, 1], 5], 'BO5 = 3 legs nodig; Tom wint leg 1, 3 en 4 → 3–1 → set voorbij, set 2 begint');
  await f.close();
});
await S.t('set gewonnen → "Set 2 · Leg 1" in de kop; currentLeg blijft doorlopen (voor de starter)', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('bestof', 3, 'firstto', 2)));
  await play(f.p, [0, 0]); await wait(1500);
  const s = await prog(f.p); eq([s.sw, s.lis, s.cs, s.lin, s.cl], [[1, 0], [0, 0], 2, 0, 3], 'set 1 naar Tom (2–0), set 2 begint');
  const h = await f.p.evaluate(() => document.getElementById('x01-head').textContent);
  ok(/Set 2\s*·\s*Leg 1/.test(h), 'kop: ' + h); ok(/Sets FT2 · Legs BO3/.test(h), 'kopregel met formaat: ' + h); await f.close();
});
await S.t('zonder sets: kop toont de doorlopende legteller (Leg 2, Leg 3)', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('firstto', 3, null)));
  let h = await f.p.evaluate(() => document.getElementById('x01-head').textContent); ok(/Leg 1/.test(h) && !/Set/.test(h), 'start: ' + h);
  await play(f.p, [0]); await wait(1500); h = await f.p.evaluate(() => document.getElementById('x01-head').textContent); ok(/Leg 2/.test(h) && !/Set/.test(h), 'na leg 1: ' + h);
  await play(f.p, [1]); await wait(1500); h = await f.p.evaluate(() => document.getElementById('x01-head').textContent); ok(/Leg 3/.test(h), 'na leg 2: ' + h);
  await f.close();
});
await S.t('Sets Uit met First to 1 en Best of 1: één leg = hele wedstrijd; geen legteller in de kop', async () => {
  for (const r of [R('firstto', 1, null), R('bestof', 1, null)]) {
    const f = await fresh(); await f.p.evaluate(launch(r));
    const h = await f.p.evaluate(() => document.getElementById('x01-head').textContent); ok(!/Leg|Set/.test(h.replace('Beurt', '')), 'kop zonder leg/set: ' + h);
    await play(f.p, [1]); const s = await prog(f.p); eq(s.won, 1, 'wedstrijd klaar na 1 leg'); await f.close();
  }
});
await S.t('Sets First to 1 (expliciet aan) is iets anders dan Sets Uit: set + kop met setnummer', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('firstto', 2, 'firstto', 1)));
  const h = await f.p.evaluate(() => document.getElementById('x01-head').textContent); ok(/Set 1\s*·\s*Leg 1/.test(h), 'kop: ' + h);
  await play(f.p, [0]); let s = await prog(f.p); eq([s.won, s.lis], [0, [1, 0]], 'na 1 leg nog niet klaar (legs per set = 2)');
  await play(f.p, [0]); s = await prog(f.p); eq([s.won, s.sw], [1, [1, 0]], 'tweede leg = set = wedstrijd'); await f.close();
});
await S.t('alle combinaties: _x01MatchEnds vóór de leg == einde van de wedstrijd na finishEndGame501 (één winnaarbepaling)', async () => {
  const fmts = [['firstto', 1], ['firstto', 2], ['firstto', 3], ['firstto', 4], ['firstto', 5], ['bestof', 1], ['bestof', 3], ['bestof', 5]];
  const all = [];
  for (const lg of fmts) {
    const f = await fresh(); // per legformaat een verse pagina (geheugen)
    const bad = await f.p.evaluate(lg => {
      const out = [], fm = [null, ['firstto', 1], ['firstto', 2], ['firstto', 3], ['firstto', 5], ['bestof', 1], ['bestof', 3], ['bestof', 5]];
      let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (const sg of fm) for (let rep = 0; rep < 2; rep++) for (const pl of [['Tom', 'Henk'], ['Tom', 'Henk', 'Piet']]) {
        launchGame('501', pl, false, 'firstto', 1, 1, 501, 0, { v: 1, legs: { fmt: lg[0], n: lg[1] }, sets: sg ? { fmt: sg[0], n: sg[1] } : null });
        window.__won = 0; let guard = 0, legs = 0;
        while (!window.__won && guard++ < 200) {
          const w = Math.floor(rnd() * pl.length), pred = _x01MatchEnds(w), before = window.__won;
          state.scores[w] = 40; endGame501(pl[w]); legs++;
          if ((window.__won > before) !== pred) { out.push([lg, sg, pl.length, 'voorspelling ' + pred + ' ≠ uitkomst ' + (window.__won > before)]); break; }
        }
        const tot = state.legTotal.reduce((a, c) => a + c, 0); if (tot !== legs) out.push([lg, sg, 'legTotal ' + tot + ' ≠ gespeeld ' + legs]);
        if (!window.__won) out.push([lg, sg, 'wedstrijd eindigt niet']);
      }
      return out.slice(0, 5);
    }, lg);
    all.push(...bad); await f.close();
  }
  eq(all, [], 'afwijkingen');
});
await S.t('statisch: geen tweede winnaarbepaling — _x01MatchEnds en finishEndGame501 vergelijken niet zelf met "needed"', async () => {
  const fn = n => { const i = SRC.indexOf('function ' + n + '('); let d = 0, j = SRC.indexOf('{', i); const st = j; for (; j < SRC.length; j++) { if (SRC[j] === '{') d++; else if (SRC[j] === '}') { d--; if (!d) break; } } return SRC.slice(st, j + 1); };
  for (const n of ['_x01MatchEnds', 'finishEndGame501']) { const b = fn(n); ok(b.includes('mmApplyLeg('), n + ' gebruikt mmApplyLeg'); ok(!/>=\s*\(?\s*(legsNeeded|setsNeeded)/.test(b) && !/legsNeededToWin\(|setsNeededToWin\(/.test(b), n + ' heeft geen eigen needed-vergelijking'); }
  ok(!/legInSet\[/.test(SRC), 'legInSet is een getal (geen index); legsInSet[] is de array per speler');
  ok(!/state\.matchSets>1|state\.matchN>1/.test(SRC), 'geen lezer meer van het oude trio (matchSets/matchN) buiten de spiegel');
});
await S.t('opslag nieuwe setwedstrijd: setResult, legResult (totaal), matchFormat, matchRules, legData.set; geen "0–0"', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('firstto', 3, 'firstto', 2)));
  // Tom wint set 1 met 3–2, Henk set 2 met 3–0, Tom set 3 met 3–2: sets 2–1 voor Tom, legs totaal 6–7
  await play(f.p, [0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0]);
  const e = await f.p.evaluate(() => dbCache.Tom.gameHistory[0]); const h = await f.p.evaluate(() => dbCache.Henk.gameHistory[0]);
  eq([e.setResult, e.legResult, e.won], ['2–1', '6–7', true], 'Tom'); eq([h.setResult, h.legResult, h.won], ['2–1', '6–7', false], 'Henk: zelfde tekst (spelersvolgorde)');
  eq(e.matchFormat, 'Sets FT2 · Legs FT3', 'matchFormat'); eq(e.matchRules, R('firstto', 3, 'firstto', 2), 'matchRules');
  eq(e.legBreakdown.map(l => l.set), [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3].slice(0, e.legBreakdown.length), 'setnummer per leg');
  ok(e.legResult !== '0–0', 'nooit 0–0 bij sets'); await f.close();
});
await S.t('opslag zonder sets blijft zoals voorheen: legResult uit legWins, matchFormat BO3/FT2, geen setResult', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('bestof', 3, null))); await play(f.p, [0, 1, 0]);
  const e = await f.p.evaluate(() => dbCache.Tom.gameHistory[0]);
  eq([e.legResult, e.setResult, e.matchFormat], ['2–1', undefined, 'BO3'], 'zonder sets'); await f.close();
});
await S.t('oude aanroep launchGame(…,fmt,n,sets) zonder 9e argument = oud gedrag (First to 2, 2 sets)', async () => {
  const f = await fresh(); await f.p.evaluate(`launchGame('501',['Tom','Henk'],false,'firstto',2,2,501,0);`);
  const r = await f.p.evaluate(() => state.rules); eq(r, R('firstto', 2, 'firstto', 2), 'afgeleid');
  await f.p.evaluate(`launchGame('501',['Tom','Henk'],false,'bestof',3,1,501,0);`); eq(await f.p.evaluate(() => state.rules), R('bestof', 3, null), 'Best of 3 zonder sets'); await f.close();
});
await S.t('oude snapshot (zonder rules/legTotal/legInSet, currentSet stond altijd op 1): individueel, 3 spelers', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('firstto', 2, 'firstto', 3), ['Tom', 'Henk', 'Piet']));
  await play(f.p, [0, 0, 1, 1, 2]); // Tom set 1 (2–0), Henk set 2 (2–0), Piet 1 leg in set 3
  await wait(1500);
  const r = await f.p.evaluate(() => {
    _liveSaveNow(); const s = JSON.parse(localStorage.getItem('darts_live')); const st = s.state;
    ['rules', 'legTotal', 'legInSet'].forEach(k => delete st[k]); st.currentSet = 1; st.matchFormat = 'firstto'; st.matchN = 2; st.matchSets = 3;
    _liveResume(s, true); return { cs: state.currentSet, lin: state.legInSet, lt: state.legTotal.slice(), rules: state.rules, sw: state.setWins.slice() };
  });
  eq(r.sw, [1, 1, 0], 'setWins'); eq(r.cs, 3, 'currentSet = 1 + 2 afgeronde sets'); eq(r.lin, 1, 'legInSet = legs in lopende set'); eq(r.lt, [2, 2, 1], 'legTotal uit legsData'); eq(r.rules, R('firstto', 2, 'firstto', 3), 'rules afgeleid'); await f.close();
});
await S.t('oude snapshot 2 tegen 2: currentSet telt teams niet dubbel (ook bij onvolledig gespiegelde setWins)', async () => {
  const f = await fresh(); await f.p.evaluate(`_pendingTeams=[0,1,0,1];` + launch(R('firstto', 1, 'firstto', 3), ['Tom', 'Henk', 'Piet', 'Kees']));
  await play(f.p, [0]); await wait(1500);
  const r = await f.p.evaluate(() => {
    const out = {};
    for (const mode of ['gespiegeld', 'onvolledig']) {
      _liveSaveNow(); const s = JSON.parse(localStorage.getItem('darts_live')); const st = s.state;
      ['rules', 'legTotal', 'legInSet'].forEach(k => delete st[k]); st.currentSet = 1; st.matchSets = 3;
      st.setWins = mode === 'gespiegeld' ? [1, 0, 1, 0] : [1, 0, 0, 0]; st.legsInSet = [0, 0, 0, 0];
      _liveResume(s, true); out[mode] = { cs: state.currentSet, lt: state.legTotal.slice() };
    }
    return out;
  });
  eq(r.gespiegeld.cs, 2, 'gespiegeld: 1 set gewonnen → set 2 (niet 3)'); eq(r.onvolledig.cs, 2, 'onvolledig gespiegeld: ook set 2'); eq(r.gespiegeld.lt, [1, 0, 1, 0], 'legTotal per team'); await f.close();
});
await S.t('oude snapshot zonder sets: currentSet 1, legInSet 0, legTotal = legs gewonnen', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('firstto', 3, null))); await play(f.p, [0, 1, 0]); await wait(1500);
  const r = await f.p.evaluate(() => {
    _liveSaveNow(); const s = JSON.parse(localStorage.getItem('darts_live')); const st = s.state; ['rules', 'legTotal', 'legInSet'].forEach(k => delete st[k]); st.currentSet = 1;
    _liveResume(s, true); return { cs: state.currentSet, lin: state.legInSet, lt: state.legTotal.slice(), lw: state.legWins.slice(), r: state.rules };
  });
  eq([r.cs, r.lin, r.lt, r.lw], [1, 0, [2, 1], [2, 1]], 'afgeleid'); eq(r.r, R('firstto', 3, null), 'rules'); await f.close();
});
await S.t('nieuwe snapshot (mét rules) wordt niet opnieuw afgeleid; hervatten midden in een set houdt de stand', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('bestof', 3, 'bestof', 3))); await play(f.p, [0, 1, 0, 1]); await wait(1500); // set 1 naar Tom? 0,1,0 → Tom 2–1 = set 1; dan Henk 1 leg in set 2
  const before = await prog(f.p);
  const after = await f.p.evaluate(() => { _liveSaveNow(); const s = JSON.parse(localStorage.getItem('darts_live')); _liveResume(s, true); return { sw: state.setWins.slice(), lis: state.legsInSet.slice(), lt: state.legTotal.slice(), lin: state.legInSet, cs: state.currentSet }; });
  eq([after.sw, after.lis, after.lt, after.lin, after.cs], [before.sw, before.lis, before.lt, before.lin, before.cs], 'ongewijzigd'); await f.close();
});
await S.t('rematch en "Laatste potje opnieuw" bewaren en herstellen de regels (nieuw) en leiden ze af (oud)', async () => {
  const f = await fresh(); await f.p.evaluate(launch(R('bestof', 5, 'firstto', 2)) + 'saveRematchConfig();');
  eq(await f.p.evaluate(() => rematchConfig.rules), R('bestof', 5, 'firstto', 2), 'rules in rematchConfig');
  await f.p.evaluate(() => { _doRematch(0); }); await wait(200); eq(await f.p.evaluate(() => state.rules), R('bestof', 5, 'firstto', 2), 'rematch behoudt regels');
  await f.p.evaluate(() => { rematchConfig = { players: ['Tom', 'Henk'], gameType: '501', doubleOut: false, matchFormat: 'bestof', matchN: 3, matchSets: 2, x01Start: 501 }; _doRematch(0); }); await wait(200);
  eq(await f.p.evaluate(() => state.rules), R('bestof', 3, 'bestof', 2), 'oude config (zonder rules): afgeleid uit het trio'); await f.close();
});
await S.t('toernooi-wedstrijd: ongewijzigd (Best of n zonder sets, eigen telling in trn.currentMatch)', async () => {
  const f = await fresh(); await f.p.evaluate(`launchGame('501',['Tom','Henk'],true,'bestof',3,1,501,0);`);
  eq(await f.p.evaluate(() => state.rules), R('bestof', 3, null), 'launch zoals launchTrnMatch het doet'); await f.close();
});
const rc = S.done(); await b.close(); process.exit(rc);
