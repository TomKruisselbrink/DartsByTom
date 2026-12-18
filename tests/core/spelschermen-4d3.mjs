// 4D-3 — Halve It, Eliminatie, Afgooien en Cricket op grote liggende schermen (tablet liggend, 1280×800, kantine).
// Bewaakt: (1) opstelling: scorebord links, invoer rechts (max. 600 px) en onderaan, niets scrollt, niets onder of buiten de spelbalk;
// (2) kantine-minimum 15 px tekst (K12b), tikvlakken ≥ 40 px; (3) Halve It: doelkaart bevat zijn eigen tekst (geen "TOM GOOIT OP" buiten de kaart),
// alle doeltypen, geen effen zwart vlak (H1/I13) ook op tablet staand; (4) telefoon en tablet staand houden hun indeling.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('spelschermen-4d3');
const b = await browser();
const P6 = ['Tom', 'Henk', 'Piet', 'Kees', 'Jan', 'Els'];
const J = n => JSON.stringify(P6.slice(0, n));
const G = {
  halveit: n => `hiRandomOrder=false;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});launchGame('halveit',${J(n)},true,'firstto',1,1,501,0);`,
  eliminatie: n => `eliDoubleOut=false;eliTarget=301;launchGame('eliminatie',${J(n)},true,'firstto',1,1,501,0);`,
  afgooien: n => `afgAssign='random';afgLives=3;afgTeams=0;launchGame('afgooien',${J(n)},true,'firstto',1,1,501,0);try{closeGameSheet()}catch(e){}`,
  cricket: n => `launchGame('cricket',${J(n)},true,'firstto',1,1,501,0);`,
  afgbull: n => `afgAssign='bull';afgLives=3;afgTeams=0;launchGame('afgooien',${J(n)},true,'firstto',1,1,501,0);`,
};
const COUNTS = { halveit: [1, 2, 4, 6], eliminatie: [2, 4, 6], afgooien: [2, 4, 6], cricket: [2, 3, 4], afgbull: [2, 4, 6] };
const MEAS = () => {
  const ac = document.getElementById('app-content'), sc = document.querySelector('.screen.active'), gc = document.getElementById('game-controls');
  ac.scrollTop = 0; const gr = gc.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const vis = el => { const q = el.getBoundingClientRect(), cs = getComputedStyle(el); return q.width > 2 && q.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const hits = (q, r) => q.right > r.left + 1 && q.left < r.right - 1 && q.bottom > r.top + 1 && q.top < r.bottom - 1;
  const btns = [...sc.querySelectorAll('button,[onclick],input,select')].filter(e => !gc.contains(e) && vis(e));
  const underBar = btns.filter(e => hits(e.getBoundingClientRect(), gr)).length;
  const outside = btns.filter(e => { const q = e.getBoundingClientRect(); return q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1; }).length;
  const small = []; sc.querySelectorAll('*').forEach(e => { if (!vis(e)) return; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 14.95) small.push((e.className || e.tagName) + ':' + f + ':' + e.textContent.trim().slice(0, 12)); });
  const textUnder = [...sc.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && hits(e.getBoundingClientRect(), gr)).length;
  const taps = btns.filter(e => { const q = e.getBoundingClientRect(); return q.width < 39.5 || q.height < 39.5; }).map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  const inner = [...sc.querySelectorAll('*')].some(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 50; });
  return { scroll: ac.scrollHeight > ac.clientHeight + 2 || inner, underBar, textUnder, outside, small: small.slice(0, 5), taps: taps.slice(0, 5) };
};
const SIZES = [[1024, 600], [1024, 768], [1280, 720], [1280, 800], [1920, 1080], [2560, 1440]];
for (const lang of ['nl', 'en']) for (const [w, h] of SIZES) {
  await T.t(`${lang} ${w}×${h}: Halve It, Eliminatie, Afgooien, Cricket × 1–6 spelers: niet scrollen, niets onder/buiten de balk, tekst ≥ 15 px, tikvlakken ≥ 40 px`, async () => {
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, ls: { lang }, fast: 10 }); await open(p, 500);
    const bad = [];
    for (const [g, L] of Object.entries(G)) for (const n of COUNTS[g]) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(L(n)); await wait(250);
      const r = await p.evaluate(MEAS);
      if (r.scroll || r.underBar || r.textUnder || r.outside || r.small.length || r.taps.length) bad.push(`${g}/${n}: ${JSON.stringify(r)}`);
    }
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
await T.t('regressie: Halve It 1024×600 met 6 spelers (standaard reeks, alle 12 rondes): doelkaart ≥ 80 px hoog, inhoud binnen de kaart, geen overlap met rondechips of spelersrijen', async () => {
  const { p } = await page(b, { db: DB(...P6), viewport: { width: 1024, height: 600 }, fast: 10 }); await open(p, 500);
  await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G.halveit(6)); await wait(300);
  const bad = [];
  for (let i = 0; i < 12; i++) {
    await p.evaluate(k => { state.hiRound = k; renderHalveIt(); }, i); await wait(200);
    const r = await p.evaluate(() => {
      const c = document.querySelector('.hi-tcard').getBoundingClientRect(), st = document.querySelector('.hi-strip').getBoundingClientRect();
      const rows = [...document.querySelectorAll('.hi-prow')].map(e => e.getBoundingClientRect());
      const leak = [...document.querySelectorAll('.hi-tcard *')].filter(e => { const q = e.getBoundingClientRect(); return q.width > 2 && (q.top < c.top - 1 || q.bottom > c.bottom + 1 || q.left < c.left - 1 || q.right > c.right + 1); }).length;
      return { h: Math.round(c.height), leak, overChips: c.top < st.bottom - 1, overRows: rows.filter(q => q.top < c.bottom - 1).length, n: rows.length };
    });
    if (r.h < 80 || r.leak || r.overChips || r.overRows || r.n !== 6) bad.push(i + ' ' + JSON.stringify(r));
  }
  eq(bad.join('\n'), '', 'doelkaart 6 spelers 1024×600'); await p.context().close();
});
await T.t('opstelling: scorebord links, invoer rechts (≤ 600 px breed) en onderaan; Halve It-doelkaart bevat zijn eigen teksten (1024×768, 1280×800, 1920×1080)', async () => {
  const bad = [];
  for (const [w, h] of [[1024, 768], [1280, 800], [1920, 1080]]) {
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    for (const g of Object.keys(G)) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G[g](4)); await wait(250);
      const r = await p.evaluate(g => {
        const R = s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: q.width }; };
        const inp = { halveit: '.hi-input', eliminatie: '#eli-root > div:last-child', afgooien: '#afg-root > div:last-child', cricket: '#screen-cricket .g-input', afgbull: '#afg-bull-content .g-input' }[g];
        const board = { halveit: '.hi-players', eliminatie: '#eli-root .g-rows', afgooien: '#afg-root .g-target', cricket: '#cricket-board', afgbull: '#afg-bull-content .g-target' }[g];
        const out = { inp: R(inp), board: R(board), H: innerHeight };
        if (g === 'halveit') { const c = document.querySelector('.hi-tcard').getBoundingClientRect(); out.tcardLeak = [...document.querySelectorAll('.hi-tcard *')].filter(e => { const q = e.getBoundingClientRect(); return q.width > 2 && (q.top < c.top - 1 || q.bottom > c.bottom + 1 || q.left < c.left - 1 || q.right > c.right + 1); }).length; }
        return out;
      }, g);
      if (!r.inp || !r.board) { bad.push(`${w}×${h} ${g}: ontbreekt ${JSON.stringify(r)}`); continue; }
      if (!(r.inp.l >= r.board.r - 1)) bad.push(`${w}×${h} ${g}: invoer niet rechts van het scorebord (${Math.round(r.inp.l)} < ${Math.round(r.board.r)})`);
      if (r.inp.w > 601) bad.push(`${w}×${h} ${g}: invoer ${Math.round(r.inp.w)} px breed`);
      if (r.inp.b < r.H * 0.6) bad.push(`${w}×${h} ${g}: invoer niet onderaan (${Math.round(r.inp.b)})`);
      if (r.tcardLeak) bad.push(`${w}×${h} halveit: ${r.tcardLeak} elementen buiten de doelkaart`);
    }
    await p.context().close();
  }
  eq(bad.join('\n'), '', 'opstelling');
});
const HI_OWN = `hiRandomOrder=false;hiMode='own';hiSequence=[{type:'num',val:20},{type:'double'},{type:'treble'},{type:'bull'},{type:'same_color'},{type:'diff_color'},{type:'random3'},{type:'spec_double',val:16},{type:'spec_treble',val:19},{type:'custom',label:'Drie dezelfde kleuren achter elkaar'}];`;
for (const [w, h] of [[1024, 600], [1280, 720], [1280, 800], [1920, 1080]]) for (const n of [1, 2, 4, 6]) {
  await T.t(`Halve It ${w}×${h}, ${n} spelers: alle rondetypen (eigen volgorde): doelkaart over de volle breedte, houdt zijn teksten, overlapt geen rondechips of spelersrijen, geen scroll, invoer boven de balk`, async () => {
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    await p.evaluate(() => showScreen('screen-home')); await p.evaluate(HI_OWN + `launchGame('halveit',${J(n)},true,'firstto',1,1,501,0);`); await wait(300);
    const bad = [], seen = new Set();
    for (let i = 0; i < 10; i++) {
      await p.evaluate(k => { state.hiRound = k; renderHalveIt(); }, i); await wait(250);
      const r = await p.evaluate(() => {
        const t = state.hiSeq[state.hiRound].type, c = document.querySelector('.hi-tcard'); if (!c) return { t, none: true };
        const cq = c.getBoundingClientRect(), gr = document.getElementById('game-controls').getBoundingClientRect();
        const leak = [...c.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width > 2 && (q.top < cq.top - 1 || q.bottom > cq.bottom + 1 || q.left < cq.left - 1 || q.right > cq.right + 1); }).length;
        const btns = [...document.querySelectorAll('#hi-root .hi-input button')].filter(e => e.getBoundingClientRect().width > 2);
        const under = btns.filter(e => { const q = e.getBoundingClientRect(); return q.bottom > gr.top + 1 && q.top < gr.bottom && q.right > gr.left && q.left < gr.right; }).length;
        const outside = btns.filter(e => { const q = e.getBoundingClientRect(); return q.bottom > innerHeight + 1 || q.right > innerWidth + 1; }).length;
        const content = document.querySelector('.hi-content');
        const hit = (x, y) => x.right > y.left + 1 && x.left < y.right - 1 && x.bottom > y.top + 1 && x.top < y.bottom - 1;
        const strip = document.querySelector('.hi-strip').getBoundingClientRect(), rows = [...document.querySelectorAll('.hi-prow')].map(e => e.getBoundingClientRect());
        const overlap = (hit(cq, strip) ? 1 : 0) + rows.filter(q => hit(cq, q)).length + rows.filter((q, k) => k && q.top < rows[k - 1].bottom - 1).length;
        const pl = document.querySelector('.hi-players').getBoundingClientRect(), cr = content.getBoundingClientRect();
        const rowsOut = rows.filter(q => q.bottom > pl.bottom + 1 || q.top < pl.top - 1).length;
        const wide = cq.width > pl.width * 1.3 && cq.height >= 80 && cq.height <= 200.5 && cq.bottom <= pl.top + 1;
        return { t, leak, under, outside, overlap, rowsOut, wide, h: Math.round(cq.height), nbtn: btns.length, scroll: content.scrollHeight > content.clientHeight + 2 };
      });
      seen.add(r.t);
      if (r.none || r.leak || r.under || r.outside || r.overlap || r.rowsOut || !r.wide || r.scroll || !r.nbtn) bad.push(i + ' ' + JSON.stringify(r));
    }
    ok(seen.size >= 8, 'rondetypen gezien: ' + [...seen].join(','));
    eq(bad.join('\n'), '', 'afwijkingen'); await p.context().close();
  });
}
for (const theme of ['dark', 'light']) await T.t(`H1/I13: geen effen vlak achter Halve It (${theme}): 1280×800 en tablet staand 768×1024 transparant; telefoon 375×667 houdt zijn achtergrond`, async () => {
  const got = {};
  for (const [w, h] of [[1280, 800], [768, 1024], [375, 667]]) {
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, ls: { theme }, fast: 10 }); await open(p, 500);
    await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G.halveit(2)); await wait(300);
    got[w] = await p.evaluate(() => getComputedStyle(document.getElementById('hi-root')).backgroundColor);
    await p.context().close();
  }
  eq(got[1280], 'rgba(0, 0, 0, 0)', '1280×800'); eq(got[768], 'rgba(0, 0, 0, 0)', '768×1024'); ok(got[375] !== 'rgba(0, 0, 0, 0)', 'telefoon houdt achtergrond: ' + got[375]);
});
await T.t('telefoon en tablet staand: geen grid-opstelling (Halve It, Eliminatie, Afgooien blijven onder elkaar)', async () => {
  const bad = [];
  for (const [w, h] of [[375, 667], [430, 932], [768, 1024]]) {
    const { p } = await page(b, { db: DB(...P6), viewport: { width: w, height: h }, fast: 10 }); await open(p, 500);
    for (const [g, sel] of [['halveit', '.hi-content'], ['eliminatie', '#eli-root'], ['afgooien', '#afg-root']]) {
      await p.evaluate(() => showScreen('screen-home')); await p.evaluate(G[g](2)); await wait(250);
      const d = await p.evaluate(s => getComputedStyle(document.querySelector(s)).display, sel);
      if (d === 'grid') bad.push(`${w}×${h} ${g}: ${d}`);
    }
    await p.context().close();
  }
  eq(bad.join('\n'), '', 'grid op telefoon/tablet staand');
});
await b.close();
process.exit(T.done());
