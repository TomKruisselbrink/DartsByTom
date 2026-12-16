// 4D-1d — X01-onderblad "Statistieken deze wedstrijd" (H2). X01 heeft sinds 4D-1b geen zwevende spelbalk meer (Stats/Stop zitten in de kop),
// dus het blad mag nergens meer onder iets vallen. Controleert op alle contexten: blad volledig zichtbaar en bovenaan het scherm bereikbaar,
// geen element van een andere laag erover (elementFromPoint), kop en sluitknop te raken, geen zwevende balk, alle tekst ≥ 12 px (K12), niets buiten de kaartjes.
import { browser, page, open, suite, ok, eq, wait, DB } from './h.mjs';
const T = suite('x01-onderblad');
const b = await browser();
const NAMES = ['Tom', 'Henk', 'Imke', 'Sanne', 'Bas', 'Femke'];
const NOANIM = '*,*::before,*::after{transition:none!important;animation:none!important}';
const THROWS = [100, 45, 180, 140, 26, 81];
async function meet(p, n, via) {
  const names = NAMES.slice(0, n);
  await p.evaluate(`launchGame('501',${JSON.stringify(names)},true,'firstto',3,1,501,0);renderGame();for(var i=0;i<2;i++)for(var k=0;k<${n};k++){_numpadVal=String([100,45,180,140,26,81][k]);submitScore();}`);
  await wait(1300);
  if (via) { await p.evaluate(() => { const bt = [...document.querySelectorAll('.x01-act')].filter(e => e.offsetParent && /toggleX01Stats/.test(e.getAttribute('onclick') || ''))[0]; bt.click(); }); }
  else await p.evaluate(() => toggleX01Stats(true));
  await wait(250);
  return p.evaluate(n => {
    const sh = document.getElementById('x01-stats-sheet'), pn = sh.querySelector('.x01-sheet-panel'), hd = sh.querySelector('.x01-sheet-head'), cb = hd.querySelector('button');
    const pr = pn.getBoundingClientRect(), hr = hd.getBoundingClientRect(), cr = cb.getBoundingClientRect();
    const covered = []; [['kop', hr.left + 20, hr.top + hr.height / 2], ['sluiten', cr.left + cr.width / 2, cr.top + cr.height / 2], ['paneel boven', pr.left + pr.width / 2, pr.top + 6], ['paneel onder', pr.left + pr.width / 2, pr.bottom - 4]]
      .forEach(([nm, x, y]) => { const e = document.elementFromPoint(x, y); if (!e || !sh.contains(e)) covered.push(nm); });
    let minfs = 99; const small = [];
    pn.querySelectorAll('*').forEach(e => { if (e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0) { const f = parseFloat(getComputedStyle(e).fontSize); minfs = Math.min(minfs, f); if (f < 12) small.push(e.textContent.trim().slice(0, 10) + ' ' + f); } });
    let spill = 0; const cards = [...pn.querySelectorAll('#stats-grid>div,#history-grid>div')];
    cards.forEach(c => { const rc = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > rc.right + .5 || r.left < rc.left - .5)) spill++; }); });
    pn.scrollTop = pn.scrollHeight;
    const lastEl = document.getElementById('history-grid'), below = Math.round(pn.getBoundingClientRect().bottom - lastEl.getBoundingClientRect().bottom), padB = parseFloat(getComputedStyle(pn).paddingBottom);
    pn.scrollTop = 0;
    const gc = document.getElementById('game-controls');
    return { below, padB, open: sh.classList.contains('open'), n: pn.querySelectorAll('#stats-grid>div').length, h: pn.querySelectorAll('#history-grid>div').length, rows: pn.querySelectorAll('#history-grid>div>div').length, top: pr.top, bottom: pr.bottom, vh: innerHeight, headTop: hr.top, headBottom: hr.bottom, covered, minfs, small, spill, scrollsBody: document.scrollingElement.scrollHeight > innerHeight + 2, gc: getComputedStyle(gc).display, gcShow: gc.classList.contains('show'), close: [cr.width, cr.height], panelW: pr.width, vw: innerWidth };
  }, n);
}
const VP = [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
for (const [w, h] of VP) {
  await T.t(`blad volledig zichtbaar, niets erover, geen spelbalk, tekst ≥ 12 px, niets buiten de kaartjes: ${w}×${h} NL, 2/4/6 spelers`, async () => {
    const bad = [];
    for (const n of [2, 4, 6]) {
      const q = await page(b, { db: DB(...NAMES.slice(0, n)), viewport: { width: w, height: h }, fast: 10 }); await open(q.p, 500); await q.p.addStyleTag({ content: NOANIM });
      const r = await meet(q.p, n, n === 2);
      const id = `${n}sp`;
      if (!r.open) bad.push(`${id}: blad niet open`);
      if (r.n !== n || r.h !== n) bad.push(`${id}: ${r.n}/${r.h} kaartjes i.p.v. ${n}`);
      if (r.rows < n) bad.push(`${id}: geen beurten in de lijst`);
      if (r.covered.length) bad.push(`${id}: bedekt: ${r.covered.join(', ')}`);
      if (r.headTop < 0 || r.top < 0) bad.push(`${id}: kop buiten beeld (${r.headTop})`);
      if (Math.abs(r.bottom - r.vh) > 1) bad.push(`${id}: blad sluit niet aan op de onderrand (${r.bottom}/${r.vh})`);
      if (r.gc !== 'none' || r.gcShow) bad.push(`${id}: zwevende spelbalk zichtbaar bij X01`);
      if (r.small.length) bad.push(`${id}: tekst < 12 px: ${r.small.slice(0, 3).join(', ')}`);
      if (r.spill) bad.push(`${id}: ${r.spill} elementen buiten hun kaartje`);
      if (r.padB > 24.5 || r.below > 24.5) bad.push(`${id}: ${r.below}px lege ruimte onder de laatste rij (max 24 + safe-area)`);
      if (r.below < 8) bad.push(`${id}: laatste rij te dicht op de onderrand (${r.below})`);
      if (r.close[0] < 40 || r.close[1] < 40) bad.push(`${id}: sluitknop ${r.close}`);
      if (q.errs && q.errs.length) bad.push('pageerror ' + q.errs[0]);
      await q.p.context().close();
    }
    ok(!bad.length, bad.join('; '));
  });
}
for (const [lang, theme, w, h] of [['en', 'dark', 375, 667], ['en', 'light', 390, 844], ['nl', 'light', 1280, 800]]) {
  await T.t(`${lang.toUpperCase()} / ${theme}: ${w}×${h}, 4 spelers: niets erover, tekst ≥ 12 px`, async () => {
    const q = await page(b, { db: DB(...NAMES.slice(0, 4)), viewport: { width: w, height: h }, ls: { lang, theme }, fast: 10 }); await open(q.p, 500); await q.p.addStyleTag({ content: NOANIM });
    const r = await meet(q.p, 4, true);
    ok(r.open && !r.covered.length && !r.small.length && !r.spill && r.gc === 'none', JSON.stringify({ c: r.covered, s: r.small, sp: r.spill, gc: r.gc }));
    await q.p.context().close();
  });
}
await T.t('lange namen: kaartjes blijven binnen hun vak (4 spelers, 375×667)', async () => {
  const LN = ['Maximiliaan van Bergenhe', 'Alexandra Vermeulen-Dijk', 'W'.repeat(24), 'Wilhelmina Oosterhuisman'];
  const q = await page(b, { db: DB(...LN), viewport: { width: 375, height: 667 }, fast: 10 }); await open(q.p, 500); await q.p.addStyleTag({ content: NOANIM });
  await q.p.evaluate(`launchGame('501',${JSON.stringify(LN)},true,'firstto',3,1,501,0);renderGame();for(var i=0;i<2;i++)for(var k=0;k<4;k++){_numpadVal=String([100,45,180,140][k]);submitScore();}toggleX01Stats(true);`); await wait(400);
  const r = await q.p.evaluate(() => { let spill = 0; document.querySelectorAll('#stats-grid>div,#history-grid>div').forEach(c => { const rc = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > rc.right + .5 || r.left < rc.left - .5)) spill++; }); }); return spill; });
  eq(r, 0, 'elementen buiten hun kaartje'); await q.p.context().close();
});
await T.t('.game-sheet (andere spellen) houdt zijn eigen onderpadding en wordt niet door de X01-regel geraakt', async () => {
  const q = await page(b, { db: DB('Tom', 'Henk'), viewport: { width: 375, height: 667 }, fast: 10 }); await open(q.p, 500);
  const r = await q.p.evaluate(() => { openGameSheet('T', '<div>x</div>'); const e = document.querySelector('.game-sheet .x01-sheet-panel'); const o = { pad: getComputedStyle(e).paddingBottom, m: e.matches('#x01-stats-sheet .x01-sheet-panel') }; closeGameSheet(); return o; });
  eq(r.pad, '96px', 'game-sheet padding'); ok(!r.m, 'game-sheet valt onder de X01-selector'); await q.p.context().close();
});
process.exit(T.done());
