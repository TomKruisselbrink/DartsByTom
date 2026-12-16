// 4D-1c stap 2 — X01 op tablet staand (staand vanaf 700 px breed): 1–2 spelers banen, 3–6 spelers tegels in twee kolommen (B1),
// matchbalk met Stats/Stop rechtsboven, uitgooiroute in de kaart, invoerdock onderaan (max. 560 px, toetsen ≤ 160 px).
// Alleen vanaf 880 px hoog (lager: oude opstelling, omdat score, route en rest dan niet overal overlapvrij passen). Label UITGOOI zichtbaar bij banen. Bij 5–6 spelers mag "gem." wegvallen, maar alleen als het anders de route overlapt;
// score en route blijven altijd zichtbaar. Telefoon (< 700 px) en de terugval zonder containermaten blijven de oude opstelling.
import { browser, page, open, suite, ok, eq, wait } from './h.mjs';
const T = suite('x01-tablet-staand');
const b = await browser();
const AVG = n => `state.history=[];for(var i=0;i<4;i++)for(var k=0;k<${n};k++)state.history.push({player:k,score:[100,60,81,45][i],remaining:501,newRemaining:401});`;
const NAMES = ['Tom', 'Jorn', 'Imke', 'Henk', 'Sanne', 'Bas'];
const LN = ['Maximiliaan van Bergenhe', 'Alexandra Vermeulen-Dijk', 'Christiaan de Groot-Haan', 'Wilhelmina Oosterhuisman', 'Bartholomeus Janssen-Kip', 'Femke van der Steenhoven'];
const WN = ['W'.repeat(24), 'W'.repeat(23) + 'V', 'W'.repeat(22) + 'VV', 'M'.repeat(24), 'O'.repeat(24), 'W'.repeat(21) + 'WMW']; // breedste letters, 24 tekens
const SCORES = [141, 227, 96, 310, 255, 230];
const L = (n, names = NAMES, sc = SCORES, extra = '') => `launchGame('501',${JSON.stringify(names.slice(0, n))},true,'firstto',3,1,501,0);state.legWins=${JSON.stringify([1, 0, 1, 0, 0, 0].slice(0, n))};state.scores=${JSON.stringify(sc.slice(0, n))};${AVG(n)}${extra}renderGame();`;
// Meting in de pagina: opbouw + afkap/overlap/buiten de kaart
const MEET = () => {
  const vis = e => e && e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0;
  const sb = document.getElementById('sb-players'), cards = [...sb.querySelectorAll('.x-card')], on = sb.querySelector('.x-card.on');
  const cols = new Set(cards.map(c => Math.round(c.getBoundingClientRect().left))).size;
  const area = cards.reduce((a, c) => { const r = c.getBoundingClientRect(); return a + r.width * r.height; }, 0) / (innerWidth * innerHeight);
  const bad = [];
  cards.forEach((c, i) => { const cr = c.getBoundingClientRect();
    const nm = c.querySelector('.x-nm'); if (nm) { const st = getComputedStyle(nm); if (nm.scrollWidth > nm.clientWidth + 1 || nm.scrollHeight > nm.clientHeight + 1 || st.webkitLineClamp !== 'none' && st.webkitLineClamp !== '' || st.textOverflow === 'ellipsis' && nm.scrollWidth > nm.clientWidth) bad.push(i + ' naam niet volledig'); }
    for (const s of ['.x-meta', '.x-imp', '.x-turn', '.x-route', '.x-legs', '.co-hint', '.x-top']) { const e = c.querySelector(s); if (vis(e) && e.scrollWidth > e.clientWidth + 1) bad.push(i + s + ' afgekapt'); }
    const els = [...c.querySelectorAll('.x-top,.x-legs,.x-score,.x-route,.x-meta,.x-imp,.co-hint')].filter(e => vis(e) && e.textContent.trim());
    for (const e of els) { const r = e.getBoundingClientRect(); if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.top < cr.top - 1 || r.bottom > cr.bottom + 1) bad.push(i + '.' + e.className.split(' ')[0] + ' buiten de kaart'); }
    for (let a = 0; a < els.length; a++) for (let k = a + 1; k < els.length; k++) { const A = els[a].getBoundingClientRect(), B = els[k].getBoundingClientRect();
      if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 2) bad.push(i + ':' + els[a].className.split(' ')[0] + '×' + els[k].className.split(' ')[0]); } });
  const hd = document.getElementById('x01-head'); if (hd.scrollWidth > hd.clientWidth + 1) bad.push('matchbalk afgekapt');
  if (document.scrollingElement.scrollHeight > innerHeight + 2) bad.push('scrollt');
  const fs = e => e ? parseFloat(getComputedStyle(e).fontSize) : 0;
  const route = on && on.querySelector('.x-route .co-big');
  const acts = [...document.querySelectorAll('.x01-act')].filter(vis);
  const key = document.querySelector('#screen-game .x01-pad .btn').getBoundingClientRect(), side = document.getElementById('x01-side').getBoundingClientRect();
  const lbl = on && on.querySelector('.x-route .x-co-lbl'); const gem = on && on.querySelector('.x-meta');
  return { lbl: !!lbl && vis(lbl), gem: !!gem && vis(gem), gemTxt: gem ? gem.textContent.trim() : '', n: cards.length, cols, area, bad, score: fs(on && on.querySelector('.x-score')), route: route && vis(route) ? fs(route) : 0, routeTxt: on && on.querySelector('.x-route') && vis(on.querySelector('.x-route')) ? on.querySelector('.x-route').textContent : '',
    hint: on ? on.querySelector('.co-hint').getBoundingClientRect().height : 0, mid: vis(document.getElementById('checkout-strip')),
    actsInHead: acts.length === 2 && acts.every(a => a.closest('#x01-head')) && acts[1].getBoundingClientRect().right > innerWidth * .9, dot: vis(on && on.querySelector('.x-dot')), stripe: on ? getComputedStyle(on, '::before').content !== 'none' && getComputedStyle(on, '::before').width !== 'auto' : false,
    offOpacity: (() => { const o = sb.querySelector('.x-card:not(.on) .x-score'); return o ? parseFloat(getComputedStyle(o).opacity) : 1; })(), keyH: key.height, sideW: side.width, sideH: side.height, sbH: sb.getBoundingClientRect().height, nocq: document.documentElement.classList.contains('x01-nocq') };
};
const NOANIM = '*,*::before,*::after{transition:none!important;animation:none!important}';
const pg = await page(b, { viewport: { width: 768, height: 1024 } }); const p = pg.p; await open(p, 700); await p.addStyleTag({ content: NOANIM });
const VPS = [[700, 1000], [744, 1133], [768, 1024], [820, 1180], [1024, 1366], [700, 880], [768, 880]]; // 880 hoog = laagste staande afmeting die de opstelling krijgt
const MIN = { // minimale scoregrootte (px) per formaat en aantal spelers (regressiegrens, iets onder de gemeten waarde)
  '700x1000': { 1: 225, 2: 100, 3: 65, 4: 65, 5: 49, 6: 49 }, '744x1133': { 1: 240, 2: 118, 3: 75, 4: 75, 5: 57, 6: 57 },
  '768x1024': { 1: 250, 2: 122, 3: 78, 4: 78, 5: 58, 6: 58 }, '820x1180': { 1: 268, 2: 122, 3: 79, 4: 79, 5: 60, 6: 60 },
  '1024x1366': { 1: 340, 2: 180, 3: 115, 4: 115, 5: 86, 6: 86 }, '700x880': { 1: 225, 2: 95, 3: 60, 4: 60, 5: 45, 6: 45 }, '768x880': { 1: 225, 2: 95, 3: 60, 4: 60, 5: 45, 6: 45 } };

await T.t('telefoon (< 700 px) blijft de oude opstelling: geen route in de kaart, uitgooivak zichtbaar, geen raster', async () => {
  for (const [w, h] of [[360, 640], [375, 667], [390, 844], [430, 932], [699, 1000], [700, 800], [700, 879], [768, 879], [768, 700]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(L(2)); await wait(150);
    const r = await p.evaluate(() => ({ route: getComputedStyle(document.querySelector('#sb-players .x-route')).display, strip: getComputedStyle(document.getElementById('checkout-strip')).display, grid: getComputedStyle(document.getElementById('screen-game')).display, side: getComputedStyle(document.getElementById('x01-side')).display }));
    eq([r.route, r.strip, r.grid, r.side], ['none', 'flex', 'flex', 'contents'], `${w}×${h}`);
  }
});

await T.t('terugval zonder containermaten (html.x01-nocq): tablet staand houdt de oude opstelling', async () => {
  await p.setViewportSize({ width: 768, height: 1024 }); await p.evaluate(() => document.documentElement.classList.add('x01-nocq')); await p.evaluate(L(2)); await wait(150);
  const r = await p.evaluate(() => ({ route: getComputedStyle(document.querySelector('#sb-players .x-route')).display, strip: getComputedStyle(document.getElementById('checkout-strip')).display, grid: getComputedStyle(document.getElementById('screen-game')).display }));
  await p.evaluate(() => document.documentElement.classList.remove('x01-nocq'));
  eq([r.route, r.strip, r.grid], ['none', 'flex', 'flex']);
});

await T.t('banen (1–2) en tegels (3–6), matchbalk, route in de kaart, dock, maten op 700×1000 t/m 1024×1366 (+ 700×880 en 768×880)', async () => {
  const fails = [], seen = [];
  for (const [w, h] of VPS) { const vp = w + 'x' + h; await p.setViewportSize({ width: w, height: h });
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await p.evaluate(L(n)); await wait(120);
      const r = await p.evaluate(MEET); const id = `${vp} ${n}sp`; seen.push(`${id}:${Math.round(r.score)}/${Math.round(r.route)}`);
      if (r.cols !== (n <= 2 ? 1 : 2)) fails.push(`${id}: ${r.cols} kolommen`);
      if (r.score < MIN[vp][n]) fails.push(`${id}: score ${r.score}px < ${MIN[vp][n]}`);
      if (r.route < 18) fails.push(`${id}: route ${r.route}px (< 18)`);
      if (!r.routeTxt) fails.push(`${id}: geen route in de kaart`);
      if (n <= 2 && !r.lbl) fails.push(`${id}: label UITGOOI niet zichtbaar bij banen`);
      if (n >= 3 && r.lbl) fails.push(`${id}: label UITGOOI zichtbaar bij tegels`);
      if (n <= 4 && !r.gem) fails.push(`${id}: gem. weg bij ${n} spelers`);
      if (n >= 5 && !r.gem && !r.routeTxt) fails.push(`${id}: gem. weg zonder route (alleen toegestaan als het de route zou overlappen)`);
      if (n >= 5 && vp === '1024x1366' && !r.gem) fails.push(`${id}: gem. weg terwijl er ruimte is`);
      if (r.mid) fails.push(`${id}: los uitgooivak zichtbaar`);
      if (!r.actsInHead) fails.push(`${id}: Stats/Stop niet in de matchbalk`);
      if (r.dot || !r.stripe) fails.push(`${id}: beurtmarkering (stip ${r.dot}, streep ${r.stripe})`);
      if (n > 1 && Math.abs(r.offOpacity - .72) > .001) fails.push(`${id}: dekking niet-actief ${r.offOpacity}`);
      if (r.keyH > 160.5 || r.keyH < 44) fails.push(`${id}: toets ${r.keyH}px hoog`);
      if (r.sideW > 560.5) fails.push(`${id}: dock ${r.sideW}px breed`);
      if (r.sideH > 600) fails.push(`${id}: dock ${r.sideH}px hoog`);
      if (r.sbH < h * .35) fails.push(`${id}: spelersvlak ${r.sbH}px (< 35 % van de hoogte)`);
      if (r.bad.length) fails.push(`${id}: ${r.bad.join(', ')}`);
    } }
  ok(!fails.length, fails.join('; '));
});

const SPECIAAL = {
  'toernooi lange namen': `trnPlayers=${JSON.stringify(LN.slice(0, 4))};trnFormat='roundrobin';trnBO=3;trnDoubleOut=true;trnGame=501;startTournament();[...document.querySelectorAll('#screen-trn-overview button')].find(b=>/Speel leg/.test(b.textContent)).click();trnChooseStart(0);trnConfirmStart();state.scores=[141,227];${AVG(2)}renderGame();`,
  'toernooi': `trnPlayers=['Tom','Jorn','Imke','Henk'];trnFormat='roundrobin';trnBO=3;trnDoubleOut=true;trnGame=501;startTournament();[...document.querySelectorAll('#screen-trn-overview button')].find(b=>/Speel leg/.test(b.textContent)).click();trnChooseStart(0);trnConfirmStart();state.scores=[141,227];${AVG(2)}renderGame();`,
  'sets': `launchGame('501',['Tom','Jorn'],true,'firstto',3,3,501,0);state.setWins=[1,0];state.legsInSet=[1,2];state.scores=[141,227];${AVG(2)}renderGame();`,
  'teams': `_pendingTeams=[0,1,0,1];launchGame('501',['Tom','Jorn','Imke','Henk'],true,'firstto',3,1,501,0);state.scores=[141,227,141,227];${AVG(4)}renderGame();`,
  'lange namen 1': L(1, LN), 'lange namen 2': L(2, LN), 'lange namen 3': L(3, LN), 'lange namen 4': L(4, LN), 'lange namen 5': L(5, LN, SCORES, 'state.legWins=[1,0,1,0,0];'), 'lange namen 6': L(6, LN),
  'lange namen 4, laatste aan de beurt': L(4, LN, SCORES, 'state.currentPlayer=3;'), 'lange namen 6, niet uitgooibaar': L(6, LN, [169, 227, 96, 310, 255, 230]),
  'niet uitgooibaar 2': L(2, NAMES, [169, 227]), 'niet uitgooibaar 4': L(4, NAMES, [169, 227, 96, 310]), 'niet uitgooibaar 6': L(6, LN, [169, 227, 96, 310, 255, 230]),
  'breedste namen 3': L(3, WN), 'breedste namen 4': L(4, WN), 'breedste namen 5': L(5, WN), 'breedste namen 6': L(6, WN), 'breedste namen 6, laatste aan de beurt': L(6, WN, SCORES, 'state.currentPlayer=5;'),
  'breedste namen 5, niet uitgooibaar': L(5, WN, [169, 227, 96, 310, 255]), 'breedste namen 6, niet uitgooibaar': L(6, WN, [169, 227, 96, 310, 255, 230]),
  'één leg': `launchGame('501',['Tom','Jorn'],true,'firstto',1,1,501,0);state.scores=[141,227];${AVG(2)}renderGame();`,
  'bot': `botEnabled=true;botLevelMode='manual';botManualLevel='medium';launchGame('501',['Tom','Bot'],true,'firstto',3,1,501,0);state.botPlayerIndex=1;state.scores=[141,227];${AVG(2)}renderGame();`,
};
// Alle uitgooien (2–170): de route van wie gooit (in de kaart) past volledig, binnen de kaart en zonder overlap met de rest
await T.t('alle uitgooien 2–170: route in de kaart van wie gooit past (2/3/4/6 spelers, 700×1000 en 768×1024, NL)', async () => {
  const fails = [];
  for (const [w, h] of [[768, 1024], [700, 1000]]) { await p.setViewportSize({ width: w, height: h });
    for (const n of [2, 3, 4, 6]) {
      const r = await p.evaluate(([n]) => { launchGame('501', ['Tom', 'Jorn', 'Imke', 'Henk', 'Sanne', 'Bas'].slice(0, n), true, 'firstto', 3, 1, 501, 0);
        const bad = []; let seen = 0; const vis = e => e && e.offsetParent && e.getBoundingClientRect().width > 0;
        for (let sc = 2; sc <= 170; sc++) { if (!getCheckout(sc)) continue; state.scores[0] = sc; renderGame(); seen++;
          const c = document.querySelector('#sb-players .x-card.on'), rt = c.querySelector('.x-route'), cr = c.getBoundingClientRect();
          if (!vis(rt)) { bad.push(sc + ': route weg'); continue; }
          const q = rt.getBoundingClientRect();
          if (rt.scrollWidth > rt.clientWidth + 1) bad.push(sc + ': afgesneden');
          if (q.left < cr.left - 1 || q.right > cr.right + 1 || q.top < cr.top - 1 || q.bottom > cr.bottom + 1) bad.push(sc + ': buiten de kaart');
          for (const s of ['.x-score', '.x-top', '.x-legs', '.x-meta']) { const e = c.querySelector(s); if (!vis(e) || !e.textContent.trim()) continue; const a = e.getBoundingClientRect();
            if (Math.min(a.right, q.right) - Math.max(a.left, q.left) > 2 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 2) bad.push(sc + ': route × ' + s); }
          if (document.scrollingElement.scrollHeight > innerHeight + 2) bad.push(sc + ': scrollt'); }
        return { bad: bad.slice(0, 4), n: bad.length, seen }; }, [n]);
      if (r.seen < 100 || r.n) fails.push(`${w} ${n}sp: ${r.seen} bekeken, ${r.n} afwijkingen ${r.bad.join(' | ')}`); } }
  ok(!fails.length, fails.join('; '));
});

await T.t('bijzondere situaties (toernooi, sets, teams, lange namen, niet uitgooibaar, bot): niets afgekapt, overlappend of buiten de kaart; score en route altijd zichtbaar', async () => {
  const fails = [];
  for (const [w, h] of VPS) { await p.setViewportSize({ width: w, height: h });
    for (const [id, js] of Object.entries(SPECIAAL)) {
      await p.evaluate(() => { showScreen('screen-home'); state.trnMode = false; state.trnMatchCallback = null; }); await p.evaluate(js); await wait(150);
      const r = await p.evaluate(MEET); const extra = await p.evaluate(() => ({ scr: document.querySelector('.screen.active').id, trn: !!document.getElementById('trn-leg-bar').offsetParent, imp: !!document.querySelector('#sb-players .x-imp') }));
      if (extra.scr !== 'screen-game') { fails.push(`${w} ${id}: scherm ${extra.scr}`); continue; }
      if (r.bad.length) fails.push(`${w} ${id}: ${r.bad.join(', ')}`);
      if (r.score < 24) fails.push(`${w} ${id}: score ${r.score}px`);
      if ((id.startsWith('lange namen') || id.startsWith('breedste')) && r.n >= 3) { const f = id.includes('niet uitgooibaar') ? .72 : id.includes('laatste') ? .8 : .96, mn = MIN[w + 'x' + h][r.n] * f; if (r.score < mn) fails.push(`${w} ${id}: score ${r.score}px < ${Math.round(mn)} (lange naam krijgt dezelfde score als een korte)`); }
      if (!id.startsWith('niet uitgooibaar') && !id.includes('niet uitgooibaar') && !r.routeTxt && id !== 'bot' && !id.includes('laatste') && !id.includes('breedste namen 5, niet') ) fails.push(`${w} ${id}: route niet zichtbaar`);
      if (r.routeTxt && r.route < 18) fails.push(`${w} ${id}: route ${r.route}px`);
      if (id.startsWith('toernooi') && !extra.trn) fails.push(`${w} ${id}: balk ontbreekt`);
      if (id.startsWith('niet uitgooibaar') && !extra.imp) fails.push(`${w} ${id}: melding ontbreekt`);
    } }
  ok(!pg.errs.length, 'pageerror: ' + pg.errs[0]); ok(!fails.length, fails.join('; '));
});

await T.t('Engels: label en route in de kaart vertaald, alle spelersaantallen passen (768×1024 en 700×1000)', async () => {
  const q = await page(b, { ls: { lang: 'en' }, viewport: { width: 768, height: 1024 } }); await open(q.p, 700); await q.p.addStyleTag({ content: NOANIM });
  const fails = [];
  for (const [w, h] of [[768, 1024], [700, 1000]]) { await q.p.setViewportSize({ width: w, height: h });
    for (const n of [1, 2, 3, 6]) { await q.p.evaluate(L(n)); await wait(150); const r = await q.p.evaluate(MEET);
      if (r.bad.length) fails.push(`${w} ${n}sp: ${r.bad.join(', ')}`); if (n <= 2 && !/Checkout/i.test(r.routeTxt)) fails.push(`${w} ${n}sp: label '${r.routeTxt}'`); } }
  ok(!fails.length, fails.join('; ')); await q.ctx.close();
});
process.exit(T.done());
