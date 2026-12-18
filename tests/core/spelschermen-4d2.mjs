// 4D-2 — overige spelschermen op de telefoon (Cricket, oefenspellen, Random Checkout, Halve It, Eliminatie, Afgooien).
// Bewaakt: (1) alles boven de spelbalk zonder scrollen op 360×640, 375×667, 390×844, 430×932 bij 1/2/4 spelers (K10b: 320 mag scrollen, hier niet getest),
// (2) geen tekst < 12 px (K12b), (3) tikvlakken ≥ 40 px op ≥ 360 breed, (4) Mis-knop in een toetsengroep rood in beide thema's (F3),
// (5) doel/doellabel in --accent-text (C1/K7a), (6) tablet/kantine blijft buiten de telefoonregels.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('spelschermen-4d2');
const b = await browser();
const P4 = ['Tom', 'Henk', 'Piet', 'Kees'];
const J = n => JSON.stringify(P4.slice(0, n));
const G = {
  cricket: n => `launchGame('cricket',${J(n)},true,'firstto',1,1,501,0);`,
  atc: n => `launchGame('atc',${J(n)},true,'firstto',1,1,501,0);`,
  shanghai7: n => `launchGame('shanghai7',${J(n)},true,'firstto',1,1,501,0);`,
  halveit: n => `hiRandomOrder=false;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});launchGame('halveit',${J(n)},true,'firstto',1,1,501,0);`,
  bobs27: n => `launchGame('bobs27',${J(n)},true,'firstto',1,1,501,0);`,
  eliminatie: n => `eliDoubleOut=false;eliTarget=301;launchGame('eliminatie',${J(n)},true,'firstto',1,1,501,0);`,
  checkout121: n => `launchGame('checkout121',${J(n)},true,'firstto',1,1,501,0);`,
  randomco: n => `rcoCount=10;rcoMode='default';launchRandomCheckout(${J(n)});`,
  afgbull: n => `afgAssign='bull';afgLives=3;afgTeams=0;launchGame('afgooien',${J(n)},true,'firstto',1,1,501,0);`,
  afgooien: n => `afgAssign='random';afgLives=3;afgTeams=0;launchGame('afgooien',${J(n)},true,'firstto',1,1,501,0);try{closeGameSheet()}catch(e){}`,
};
const MEAS = () => {
  const ac = document.getElementById('app-content'), sc = document.querySelector('.screen.active'), gc = document.getElementById('game-controls');
  ac.scrollTop = 0; const gr = gc.getBoundingClientRect();
  const vis = el => { const q = el.getBoundingClientRect(), cs = getComputedStyle(el); return q.width > 2 && q.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const btns = [...sc.querySelectorAll('button,[onclick],input,select')].filter(e => !gc.contains(e) && vis(e));
  const hidden = btns.filter(e => e.getBoundingClientRect().bottom > gr.top + 1 && e.getBoundingClientRect().top < gr.bottom).length;
  const small = []; sc.querySelectorAll('*').forEach(e => { if (!vis(e)) return; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 11.99) small.push((e.className || e.tagName) + ':' + f); });
  const taps = btns.filter(e => { const q = e.getBoundingClientRect(); return q.width < 39.5 || q.height < 39.5; }).map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  const inner = [...sc.querySelectorAll('#eli-root>div')].some(e => getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight + 2); // Eliminatie scrollt binnen het scherm
  return { scroll: ac.scrollHeight > ac.clientHeight + 2 || inner, hidden, small: small.slice(0, 5), taps: taps.slice(0, 5) };
};
for (const [w, h] of [[360, 640], [375, 667], [390, 844], [430, 932]]) {
  await T.t(`${w}×${h}: 10 spelschermen (incl. Afgooien-bullronde) × 1/2/4 spelers: niet scrollen, niets onder de balk, tekst ≥ 12 px, tikvlakken ≥ 40 px`, async () => {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    const bad = [];
    for (const [g, L] of Object.entries(G)) for (const n of (g === 'afgbull' ? [2, 3, 4] : [1, 2, 4])) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(L(n)); await wait(250);
      const r = await p.evaluate(MEAS);
      if (r.scroll || r.hidden || r.small.length || r.taps.length) bad.push(`${g}/${n}: ${JSON.stringify(r)}`);
    }
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
for (const theme of ['dark', 'light']) {
  await T.t(`F3: Mis-knop in Cricket en Halve It is rood (--state-miss), thema ${theme}`, async () => {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: 375, height: 667 }, ls: { theme }, fast: 10 }); await open(p, 500);
    const out = {};
    for (const g of ['cricket', 'halveit']) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G[g](2)); await wait(300);
      out[g] = await p.evaluate(() => { const mis = [...document.querySelectorAll('.screen.active button')].filter(e => e.textContent.trim() === 'Mis' && e.getBoundingClientRect().width > 2)[0]; const probe = document.createElement('i'); probe.style.color = 'var(--state-miss)'; document.body.appendChild(probe); const want = getComputedStyle(probe).color; probe.remove(); return { got: getComputedStyle(mis).color, want }; });
    }
    for (const g of ['cricket', 'halveit']) eq(out[g].got, out[g].want, 'kleur Mis ' + g);
    await p.context().close();
  });
}
await T.t('C1/K7a: doel en doellabel van de oefenspellen in --accent-text (telefoon staand)', async () => {
  const { p } = await page(b, { db: DB(...P4), viewport: { width: 375, height: 667 }, fast: 10 }); await open(p, 500);
  const bad = [];
  for (const g of ['atc', 'shanghai7', 'bobs27', 'checkout121']) {
    await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G[g](2)); await wait(300);
    const r = await p.evaluate(() => { const probe = document.createElement('i'); probe.style.color = 'var(--accent-text)'; document.body.appendChild(probe); const want = getComputedStyle(probe).color; probe.remove(); const e = document.querySelector('.screen.active .g-target-big'); return { got: e ? getComputedStyle(e).color : null, want }; });
    if (r.got !== r.want) bad.push(g + ' ' + JSON.stringify(r));
  }
  eq(bad.join('\n'), '', 'doelkleur'); await p.context().close();
});
await T.t('tablet en kantine: geen telefoonregels (Cricket-rijen en oefenspel-doel houden hun oorspronkelijke maat)', async () => {
  const res = {};
  for (const [w, h] of [[768, 1024], [1280, 800]]) {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G.cricket(2)); await wait(300);
    res[w] = await p.evaluate(() => { const r = document.querySelector('#screen-cricket .cr-row:not(.head)'); const k = document.querySelector('#screen-cricket .g-keys button'); return { row: Math.round(r.getBoundingClientRect().height), key: Math.round(k.getBoundingClientRect().height) }; });
    await p.context().close();
  }
  for (const w of [768, 1280]) ok(res[w].row >= 34 && res[w].key >= 52, `tablet/kantine ${w}: rij ${res[w].row}, toets ${res[w].key} (telefoonregel zou 33/48 geven)`);
});
for (const lang of ['nl', 'en']) for (const [w, h] of [[360, 640], [375, 667], [430, 932]]) {
  await T.t(`Afgooien-bullronde ${lang} ${w}×${h}: 2/3/4/6 spelers, niet scrollen, tekst ≥ 12 px, tikvlakken ≥ 40 px`, async () => {
    const P6 = ['Tom', 'Henk', 'Piet', 'Kees', 'Jan', 'Els'];
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, ls: { lang }, fast: 10 }); await open(p, 500);
    const bad = [];
    for (const n of [2, 3, 4, 6]) {
      await p.evaluate(() => showScreen('screen-home'));
      await p.evaluate(`afgAssign='bull';afgLives=3;afgTeams=0;launchGame('afgooien',${JSON.stringify(P6.slice(0, n))},true,'firstto',1,1,501,0);`); await wait(300);
      const r = await p.evaluate(MEAS); const id = await p.evaluate(() => document.querySelector('.screen.active').id);
      if (id !== 'screen-afgooien-bull' || r.scroll || r.small.length || r.taps.length) bad.push(`${n}: ${id} ${JSON.stringify(r)}`);
    }
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
// Halve It: bij scrollen blijft het actieve doel zichtbaar en de laatste knop boven de spelbalk, voor alle rondetypen
for (const [w, h] of [[360, 640], [375, 667]]) for (const n of [2, 4]) {
  await T.t(`Halve It ${w}×${h}, ${n} spelers: alle 12 rondes, doelkaart zichtbaar na scrollen, invoer bereikbaar`, async () => {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    await p.evaluate(G.halveit(n)); await wait(300);
    const bad = []; const types = new Set();
    for (let k = 0; k < 12; k++) {
      await p.evaluate(`state.hiRound=${k};renderHalveIt();`); await wait(300);
      const r = await p.evaluate(() => {
        const root = document.getElementById('hi-root'), c = [...root.children].find(e => getComputedStyle(e).overflowY === 'auto');
        const gc = document.getElementById('game-controls').getBoundingClientRect(), tc = root.querySelector('.hi-tcard');
        const scroll = c.scrollHeight - c.clientHeight; c.scrollTop = c.scrollHeight;
        const cr = c.getBoundingClientRect(), tr = tc.getBoundingClientRect();
        const bs = [...c.querySelectorAll('button')].filter(e => e.getBoundingClientRect().width > 2);
        return { type: hiCurItem().type, scroll, tgt: tr.top >= cr.top - 1 && tr.bottom <= cr.bottom + 1, low: Math.round(Math.max(...bs.map(e => e.getBoundingClientRect().bottom))), bar: Math.round(gc.top) };
      });
      types.add(r.type);
      if (!r.tgt || r.low > r.bar) bad.push(`ronde ${k + 1} ${r.type}: ${JSON.stringify(r)}`);
    }
    ok(['double', 'treble', 'diff_color', 'same_color', 'random3', 'num', 'bull'].every(t => types.has(t)), 'alle rondetypen getest: ' + [...types]);
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
// Halve It met eigen volgorde (alle rondetypen incl. eigen opdracht en D/T-doelen) en willekeurige volgorde:
// de sticky doelkaart bedekt geen knop, elke knop is op één of andere scrollstand volledig bereikbaar boven de spelbalk, de kaart is ondoorzichtig.
const HI_OWN = [{ type: 'num', val: 20, label: '20' }, { type: 'bull', val: 25, label: 'Bull' }, { type: 'spec_double', val: 20, label: 'D20' }, { type: 'spec_treble', val: 19, label: 'T19' }, { type: 'same_color', val: 0, label: '3 dezelfde kleuren' }, { type: 'diff_color', val: 0, label: '3 verschillende kleuren' }, { type: 'random3', val: 0, label: '1 van 3 getallen' }, { type: 'double', val: 0, label: 'Double' }, { type: 'treble', val: 0, label: 'Triple' }, { type: 'custom', val: 0, label: 'Raak de bovenste rij van het bord met twee pijlen' }, { type: 'custom', val: 0, label: 'Kort' }, { type: 'num', val: 7, label: '7' }];
const HI_MEAS = () => {
  const root = document.getElementById('hi-root'), c = [...root.children].find(e => getComputedStyle(e).overflowY === 'auto');
  const gc = document.getElementById('game-controls').getBoundingClientRect(), tc = root.querySelector('.hi-tcard');
  const area = () => c.getBoundingClientRect(), lim = () => Math.min(area().bottom, gc.top);
  const bs = [...c.querySelectorAll('button,[onclick]')].filter(e => e.getBoundingClientRect().width > 2 && !e.closest('.hs-row'));
  const max = c.scrollHeight - c.clientHeight, reach = new Set();
  for (let sc = 0; sc <= max + 10; sc += Math.max(6, Math.floor(max / 40) || 6)) {
    c.scrollTop = Math.min(sc, max); const tr = tc.getBoundingClientRect();
    bs.forEach((e, i) => { const q = e.getBoundingClientRect(); if ((q.top >= tr.bottom - 0.5 && q.bottom <= lim() + 0.5) || (c.scrollTop === 0 && q.top >= area().top)) reach.add(i); });
  }
  c.scrollTop = max; const tr = tc.getBoundingClientRect(), cr = area();
  const covered = bs.filter(e => { const q = e.getBoundingClientRect(); return q.top < tr.bottom - 1 && q.bottom > tr.top + 1; }).length;
  const cs = getComputedStyle(tc); c.scrollTop = 0;
  return { type: hiCurItem().type, scroll: max, tgt: tr.top >= cr.top - 1 && tr.bottom <= cr.bottom + 1, unreach: bs.length - reach.size, covered, sticky: cs.position === 'sticky', opaque: cs.backgroundImage.includes('linear-gradient') };
};
for (const mode of ['eigen', 'willekeurig']) for (const [w, h] of [[360, 640], [375, 667]]) for (const n of [2, 4]) {
  await T.t(`Halve It ${mode} ${w}×${h}, ${n} spelers: sticky doelkaart bedekt niets, alle knoppen bereikbaar`, async () => {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    await p.evaluate((mode === 'eigen' ? `hiRandomOrder=false;hiSequence=${JSON.stringify(HI_OWN)};` : `hiRandomOrder=true;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});`) + `launchGame('halveit',${J(n)},true,'firstto',1,1,501,0);`);
    await wait(300);
    const len = await p.evaluate(() => state.hiSeq.length), bad = []; let scrolled = 0; const types = new Set();
    for (let k = 0; k < len; k++) {
      await p.evaluate(`state.hiRound=${k};renderHalveIt();`); await wait(250);
      const r = await p.evaluate(HI_MEAS); types.add(r.type);
      if (r.scroll > 2) { scrolled++; if (!r.sticky || !r.opaque) bad.push(`ronde ${k + 1} ${r.type}: sticky=${r.sticky} ondoorzichtig=${r.opaque}`); }
      if ((r.scroll > 2 && !r.tgt) || r.unreach || r.covered) bad.push(`ronde ${k + 1} ${r.type}: ${JSON.stringify(r)}`);
    }
    if (mode === 'eigen') ok(['spec_double', 'spec_treble', 'custom', 'same_color', 'diff_color', 'random3', 'double', 'treble', 'bull', 'num'].every(t => types.has(t)), 'alle typen: ' + [...types]);
    if (mode === 'eigen' && n === 4) ok(scrolled > 0, 'er is minstens één scrollende ronde om de sticky kaart te testen');
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
// tablet en kantine houden hun oorspronkelijke maten en kleuren (de 4D-2-tekstmaten zijn alleen voor de telefoon)
await T.t('tablet staand: JS-teksten van 9/10/11 px blijven; liggend ≥ 1000 px: kantinemaat ≥ 15 px (4D-3); Halve It-Mis houdt #FF8A7A (licht)', async () => {
  for (const [w, h] of [[768, 1024], [1280, 800], [1920, 1080]]) {
    const { p } = await page(b, { db: DB(...P4), viewport: { width: w, height: h }, ls: { theme: 'light' }, fast: 10 }); await open(p, 500);
    const r = {};
    for (const g of ['cricket', 'afgooien', 'eliminatie', 'halveit']) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G[g](2)); await wait(300);
      r[g] = await p.evaluate(() => { let min = 99; document.querySelectorAll('.screen.active *').forEach(e => { if (e.getBoundingClientRect().width < 2) return; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; min = Math.min(min, parseFloat(getComputedStyle(e).fontSize)); }); const m = [...document.querySelectorAll('#hi-root .g-miss')].find(e => e.getBoundingClientRect().width > 2); return { min, mis: m ? getComputedStyle(m).color : null }; });
    }
    // tablet staand: geen telefoonregel (JS-teksten blijven < 12 px); liggend vanaf 1000 px (4D-3) geldt de kantinemaat van minimaal 15 px (zie spelschermen-4d3)
    for (const g of ['cricket', 'afgooien', 'halveit']) { if (w < 1000) ok(r[g].min < 12, `${w}×${h} ${g}: kleinste tekst ${r[g].min}px (oorspronkelijk < 12, geen telefoonregel)`); else ok(r[g].min >= 14.95, `${w}×${h} ${g}: kleinste tekst ${r[g].min}px (kantinemaat 4D-3, ≥ 15)`); }
    if (r.halveit.mis) eq(r.halveit.mis, 'rgb(255, 138, 122)', `${w}×${h} Halve It-Mis kleur`);
    await p.context().close();
  }
});
await b.close();
process.exit(T.done());
