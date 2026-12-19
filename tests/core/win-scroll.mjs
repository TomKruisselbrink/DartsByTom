// Winscherm op lage schermen: scrollbaar, Nieuw spel + links bereikbaar boven de pill-navigatie, rij Treffers / pogingen compact,
// confetti/animatie blijven bestaan, op hoge schermen blijft overflow hidden (ongewijzigd).
import { browser, page, open, suite, eq, ok } from './h.mjs';
const b = await browser(); const S = suite('win-scroll');
const E = { games: 0, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: [] };
const NAMES = ['Tom', 'Henk', 'Anna', 'Kees'];
async function win(w, h, lang, n) {
  const db = Object.fromEntries(NAMES.slice(0, n).map(x => [x, E]));
  const { p, errs } = await page(b, { db, fast: 10, ls: lang === 'en' ? { lang } : undefined, viewport: { width: w, height: h } }); await open(p, 500);
  await p.evaluate(ns => { launchGame('501', ns, false, 'firstto', 1, 1, 501, 0); state.scores[0] = 40; renderGame(); document.getElementById('score-input').value = '40'; submitScore(); document.getElementById('fin-ok').click(); }, NAMES.slice(0, n));
  await p.waitForTimeout(1200); return { p, errs };
}
const info = p => p.evaluate(() => { const s = document.getElementById('screen-win'); const cs = getComputedStyle(s);
  s.scrollTop = s.scrollHeight; const nav = document.getElementById('pill-nav'); const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
  const find = re => [...s.querySelectorAll('button,a,[onclick]')].filter(x => x.offsetParent && re.test(x.textContent.trim())).pop();
  const R = re => { const e = find(re); if (!e) return null; const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), above: r.bottom <= navTop + 1 && r.top >= 0, hit: !!hit && (hit === e || e.contains(hit)) }; };
  const co = s.querySelector('.ws-co-n');
  return { oy: cs.overflowY, ox: cs.overflowX, sh: s.scrollHeight, ch: s.clientHeight, sw: s.scrollWidth, cw: s.clientWidth, navTop: Math.round(navTop),
    nieuw: R(/^(Nieuw spel|New game)$/), rang: R(/^(Ranglijst|Leaderboard)$/), stat: R(/^(Statistieken|Statistics)$/), home: R(/^Home$/),
    coH: co ? Math.round(co.getBoundingClientRect().height) : null, coText: co ? co.textContent.replace(/\s+/g, ' ').trim() : null };
});
for (const [w, h] of [[375, 667], [320, 568]]) for (const lang of ['nl', 'en']) for (const n of [1, 4]) await S.t(`${w}×${h} ${lang.toUpperCase()} ${n} speler(s): scrollbaar en alle knoppen bereikbaar`, async () => {
  const { p, errs } = await win(w, h, lang, n); let r = await info(p);
  eq([r.oy, r.ox], ['auto', 'hidden'], 'overflow');
  ok(r.sh > r.ch, 'inhoud hoger dan scherm (scroll nodig): ' + r.sh + '/' + r.ch); ok(r.sw <= r.cw, 'geen horizontale overloop');
  for (const k of ['nieuw', 'rang', 'stat', 'home']) ok(r[k] && r[k].above && r[k].hit, k + ' bereikbaar na scrollen: ' + JSON.stringify(r[k]) + ' navTop ' + r.navTop);
  if (n === 4) ok(/[0-9]\/[0-9]/.test(r.coText || ''), 'rij Treffers/pogingen zichtbaar bij 4 spelers: ' + r.coText);
  // echt bedienbaar: Statistieken opent het statistiekenscherm
  await p.evaluate(() => { const s = document.getElementById('screen-win'); s.scrollTop = s.scrollHeight; });
  const rect = await p.evaluate(() => { const e = [...document.querySelectorAll('#screen-win button,#screen-win a,#screen-win [onclick]')].filter(x => x.offsetParent && /^(Statistieken|Statistics)$/.test(x.textContent.trim())).pop(); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.click(rect[0], rect[1]); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('screen-stats').classList.contains('active')), 'klik op Statistieken opent statistieken');
  if (errs.length) throw new Error(errs[0]); await p.close(); });
await S.t('rij Treffers / pogingen compact op lage schermen (NL ≤ 40 px bij 2 spelers, 375 px) en label+waarden aanwezig', async () => {
  for (const lang of ['nl', 'en']) { const { p } = await win(375, 667, lang, 2); const r = await info(p); ok(r.coH && r.coH <= 40, lang + ' hoogte ' + r.coH); ok(/1\/1/.test(r.coText) && /(Treffers|Hits)/.test(r.coText), r.coText); await p.close(); } });
await S.t('confetti-canvas en dartbord-animatie blijven bestaan en draaien', async () => {
  const { p } = await win(375, 667, 'nl', 2);
  const r = await p.evaluate(() => { const c = document.getElementById('confetti-canvas'); const a = document.querySelector('#win-icon-anim .wb-dart');
    return { cpos: getComputedStyle(c).position, cw: c.width, iw: innerWidth, anim: !!a && (getComputedStyle(a).animationName !== 'none' || a.getAnimations().length > 0 || getComputedStyle(document.getElementById('win-icon-anim')).display !== 'none') }; });
  eq(r.cpos, 'fixed', 'confetti blijft fixed'); eq(r.cw, r.iw, 'confetti-canvas heeft schermbreedte (zoals voorheen)'); ok(r.anim, 'animatie aanwezig'); await p.close(); });
await S.t('hoge schermen (390×844, 430×932): overflow blijft hidden zoals voorheen, geen scrollbehoefte', async () => {
  for (const [w, h] of [[390, 844], [430, 932]]) { const { p } = await win(w, h, 'nl', 2); const r = await info(p); eq(r.oy, 'hidden', w + ' overflow-y'); ok(r.sh <= r.ch + 2, w + ' past: ' + r.sh + '/' + r.ch); await p.close(); } });
const rc = S.done(); await b.close(); process.exit(rc);
