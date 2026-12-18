// 4D-4c (K1): gekozen donker erft de doorschijnende --surface/--card uit :root (zoals automatisch donker).
// - [data-theme="dark"] declareert --surface/--card niet meer; :root-donker en alle lichte waarden ongewijzigd
// - gekozen donker == automatisch donker voor --surface, --card en de berekende achtergrond van kaartselectoren
// - licht (gekozen en automatisch) en automatisch donker blijven exact zoals vóór K1
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4c1');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

await T.t('statisch: gekozen-donker-regel zonder --surface/--card; :root en licht ongewijzigd', () => {
  const m = src.match(/\n\[data-theme="dark"\]\{([^}]*)\}/); ok(m, '[data-theme="dark"]-regel niet gevonden');
  ok(!/--surface\s*:/.test(m[1]) && !/--card\s*:/.test(m[1]), 'de regel declareert --surface/--card niet meer');
  ok(/--bg:#000000;--text:#FFFFFF;--muted:#98989F;/.test(m[1]), 'overige declaraties (bg, text, muted) ongewijzigd');
  ok(/--shadow:0 2px 8px rgba\(0,0,0,0\.45\);--shadow-lg:0 8px 32px rgba\(0,0,0,0\.5\);--header-bg:rgba\(28,28,30,0\.85\);/.test(m[1]), '--shadow, --shadow-lg en --header-bg ongemoeid');
  ok(/\n  --surface:rgba\(28,28,30,0\.72\);\n  --card:rgba\(44,44,46,0\.75\);\n/.test(src), ':root donker --surface/--card ongewijzigd');
  eq((src.match(/--surface:rgba\(255,255,255,\.92\);--card:rgba\(242,238,233,\.96\)/g) || []).length, 2, 'lichte regels (gekozen + automatisch) ongewijzigd');
  ok(/\[data-theme="light"\]\{--bg:#F2F2F7;--surface:rgba\(255,255,255,0\.75\);--card:rgba\(239,239,244,0\.72\)/.test(src), 'oude lichte basisregel ongewijzigd');
});

const MODES = {
  'donker': ['dark', 'dark'], 'licht': ['light', 'light'], 'auto-donker': ['dark', null], 'auto-licht': ['light', null],
  'app donker + systeem licht': ['light', 'dark'], 'app licht + systeem donker': ['dark', 'light'],
};
const SEL = ['.card', '.player-card', '.metric', '.trn-match', '.home-nav-tile', '.home-quick-tile', '.home-last', '.game-btn', '.btn', '.chip', '.x-card', '.win-card', '.g-prow', '.lb-chip', '.empty-state', '.ask-box'];
const b = await browser(); const seen = {};
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  await open(p, 900);
  const R = await p.evaluate(sels => {
    const probe = v => { const d = document.createElement('div'); d.style.backgroundColor = v; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; };
    const o = { surface: probe('var(--surface)'), card: probe('var(--card)'), el: {} };
    for (const s of sels) { const e = document.createElement('div'); e.className = s.replace(/^\./, ''); document.body.appendChild(e); o.el[s] = getComputedStyle(e).backgroundColor; e.remove(); }
    return o;
  }, SEL);
  await ctx.close(); seen[mode] = R;
  const donker = (scheme === 'dark' && ls !== 'light') || ls === 'dark';
  await T.t(`${mode}: --surface/--card en kaartachtergronden`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    if (donker) { eq(R.surface, 'rgba(28, 28, 30, 0.72)', 'donker --surface'); eq(R.card, 'rgba(44, 44, 46, 0.75)', 'donker --card'); }
    else { eq(R.surface, 'rgba(255, 255, 255, 0.92)', 'licht --surface'); eq(R.card, 'rgba(242, 238, 233, 0.96)', 'licht --card'); }
  });
}
await T.t('gekozen donker == automatisch donker (tokens en alle kaartselectoren), ook in de kruiscombinatie', () => {
  for (const m of ['app donker + systeem licht', 'donker']) {
    eq(seen[m].surface, seen['auto-donker'].surface, m + ' --surface'); eq(seen[m].card, seen['auto-donker'].card, m + ' --card');
    for (const s of SEL) eq(seen[m].el[s], seen['auto-donker'].el[s], m + ' ' + s);
  }
});
await T.t('licht ongewijzigd: gekozen == automatisch, ook in de kruiscombinatie', () => {
  for (const m of ['app licht + systeem donker', 'licht']) { eq(seen[m].surface, seen['auto-licht'].surface, m + ' --surface'); eq(seen[m].card, seen['auto-licht'].card, m + ' --card'); for (const s of SEL) eq(seen[m].el[s], seen['auto-licht'].el[s], m + ' ' + s); }
});
await b.close();
process.exit(T.done());
