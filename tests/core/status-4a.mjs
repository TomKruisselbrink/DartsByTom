// 4D-4a (K4/K5, C5/C6/C8): statuskleuren van meldingen en uitgooi-badges via tokens.
// - meldingen: fout = --danger-fill op 96% (zelfde dekking als voorheen), succes = --hit op 96%, waarschuwing = donker vlak
//   (zoals info) met amber rand (K3, geen amber vlak), info ongewijzigd; geen verschil in afmeting door de rand
// - badges en Halve It-bord: dartbordrood/-groen (K5) uit --board-red/--board-green; functionele danger blijft gescheiden
// - --warning, --danger en de ×180-kleur blijven ongewijzigd
// - in alle zes themastanden (donker, licht, automatisch donker/licht, en de twee kruiscombinaties)
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq, wait } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4a');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const START = '/* ═══ Ontwerpsysteem-tokens (fase 4C-1) ═══', END = '/* ─── DESIGN TOKENS ─── */';
const i0 = src.indexOf(START), i1 = src.indexOf(END, i0);
const rest = src.slice(0, i0) + src.slice(i1);
const fn = (name) => { const a = src.indexOf('function ' + name + '('); const b = src.indexOf('\nfunction ', a + 10); return src.slice(a, b); };

await T.t('statisch: geen Tailwind/iOS-kleuren meer in showToast en dartBadgeColor, geen letterlijk bordrood/-groen buiten het tokenblok', () => {
  const toast = fn('showToast'), badge = fn('dartBadgeColor');
  ok(!/239,\s*68,\s*68|34,\s*197,\s*94|255,\s*149,\s*0|#ef4444|#22c55e|#ff9500/i.test(toast), 'showToast bevat nog een Tailwind/iOS-kleur');
  ok(!/#16a34a|#cc2222/i.test(badge) && !/#16a34a|#cc2222/i.test(rest.replace(/#cc2222[^\n]*singles/i, '')), 'oude badgekleur in de code');
  ok(!/#D9232D|#1E7E34/i.test(rest), 'letterlijk #D9232D/#1E7E34 buiten het tokenblok');
});
await T.t('statisch (stap 1): Halve It-bordtinten via tokens, dekkingen .30/.12/.09/.08 exact behouden', () => {
  const tok = (n) => (src.slice(i0, i1).match(new RegExp('--' + n + ':\\s*([^;]+);')) || [])[1];
  eq(tok('board-red-edge'), 'rgba(217,35,45,.3)'); eq(tok('board-green-edge'), 'rgba(30,126,52,.3)');
  eq(tok('board-red-chip'), 'rgba(217,35,45,.12)'); eq(tok('board-green-chip'), 'rgba(30,126,52,.12)');
  eq(tok('board-red-soft'), 'rgba(217,35,45,.09)'); eq(tok('board-green-soft'), 'rgba(30,126,52,.09)');
  const lit = rest.match(/rgba\((217,\s*35,\s*45|30,\s*126,\s*52),\s*[\d.]+\)/g) || [];
  ok(lit.length === 2 && lit.every(x => /\.08\)$/.test(x)), 'alleen de twee .08-knopachtergronden mogen letterlijk blijven, gevonden: ' + lit.join(' '));
  ok(/var bc=isRed\?'var\(--board-red-edge\)':'var\(--board-green-edge\)'/.test(rest), 'D/T-knoprand gebruikt de edge-tokens niet');
  ok(/rood:'var\(--board-red-chip\)'/.test(rest) && /groen:'var\(--board-green-chip\)'/.test(rest), 'kleurchips gebruiken de chip-tokens niet');
});
await T.t('statisch: functionele danger en bordkleur blijven gescheiden (K4 ≠ K5)', () => {
  const toast = fn('showToast'), badge = fn('dartBadgeColor');
  ok(!/board-/.test(toast), 'showToast gebruikt een bordkleur');
  ok(!/danger-fill|toast-danger|--danger\)/.test(badge), 'dartBadgeColor gebruikt een danger-kleur');
  ok(/board-red/.test(badge) && /board-green/.test(badge), 'dartBadgeColor gebruikt de bordtokens niet');
  ok(/toast-danger-bg/.test(toast) && /toast-success-bg/.test(toast) && /amber-500/.test(toast), 'showToast moet de toast-tokens en --amber-500 gebruiken');
});

const MODES = {
  'donker': ['dark', 'dark'], 'licht': ['light', 'light'], 'auto-donker': ['dark', null], 'auto-licht': ['light', null],
  'app donker + systeem licht': ['light', 'dark'], 'app licht + systeem donker': ['dark', 'light'],
};
const L = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const num = s => (s.match(/[\d.]+/g) || []).map(Number);
const over = (c, bg) => c.slice(0, 3).map((v, i) => v * (c[3] ?? 1) + bg[i] * (1 - (c[3] ?? 1)));
const b = await browser(); const seen = {};
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  if (!ls) await p.addInitScript(() => localStorage.removeItem('theme'));
  await open(p, 900);
  const R = await p.evaluate(() => {
    const out = { toast: {}, size: {} };
    const mk = (type, msg) => { const n0 = document.body.children.length; showToast(msg, type); const el = [...document.body.children].slice(n0).find(e => (e.textContent || '') === msg); const cs = getComputedStyle(el); const r = { bg: cs.backgroundColor, color: cs.color, shadow: cs.boxShadow, w: el.offsetWidth, h: el.offsetHeight }; return r; };
    for (const t of ['error', 'success', 'warning', 'info']) out.toast[t] = mk(t, 'Zelfde tekst voor alle meldingen');
    out.toast.leeg = mk(undefined, 'Zelfde tekst voor alle meldingen');
    document.querySelectorAll('body > div').forEach(e => { if ((e.textContent || '').startsWith('Zelfde tekst')) e.remove(); });
    const probe = v => { const d = document.createElement('div'); d.style.background = v; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; };
    out.badge = { red: probe(dartBadgeColor('T20')), green: probe(dartBadgeColor('T19')), bullRed: probe(dartBadgeColor('D-Bull')), bullGreen: probe(dartBadgeColor('Bull')), singleRed: probe(dartBadgeColor('20')), singleGreen: probe(dartBadgeColor('19')) };
    const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    out.tok = { warning: probe('var(--warning)'), accent: probe('var(--accent)'), danger: probe('var(--danger)'), dangerFill: probe('var(--danger-fill)'), amber: probe('var(--amber-500)'), br: probe('var(--board-red)'), bg: probe('var(--board-green)') };
    return out;
  });
  await ctx.close();
  seen[mode] = R;
  await T.t(`${mode}: meldingen — fout/succes op 96%, waarschuwing donker vlak met amber rand, info ongewijzigd, wit ≥ 4,5 (C8)`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    eq(R.toast.error.bg, 'rgba(179, 38, 30, 0.96)', 'fout-achtergrond'); eq(R.toast.success.bg, 'rgba(62, 123, 79, 0.96)', 'succes-achtergrond');
    eq(R.toast.warning.bg, 'rgba(36, 36, 40, 0.93)', 'waarschuwing-vlak'); eq(R.toast.info.bg, 'rgba(36, 36, 40, 0.93)', 'info-vlak'); eq(R.toast.leeg.bg, 'rgba(36, 36, 40, 0.93)', 'melding zonder type');
    for (const t of ['error', 'success', 'warning', 'info']) eq(R.toast[t].color, 'rgb(255, 255, 255)', t + ' tekstkleur');
    ok(/rgb\(208, 138, 46\)[^,]*inset|inset[^,]*rgb\(208, 138, 46\)/.test(R.toast.warning.shadow) && /1\.5px/.test(R.toast.warning.shadow), 'amber rand ontbreekt: ' + R.toast.warning.shadow);
    for (const t of ['error', 'success', 'info']) ok(!/208, 138, 46/.test(R.toast[t].shadow), t + ' heeft een amber rand');
    for (const t of ['error', 'success']) for (const page of [[0, 0, 0], [255, 255, 255], [244, 241, 237]]) { const r = ratio([255, 255, 255], over(num(R.toast[t].bg).concat(num(R.toast[t].bg).length < 4 ? [1] : []), page)); ok(r >= 4.5, `${t} op ${page}: wit ${r.toFixed(2)} < 4,5`); }
    ok(ratio([208, 138, 46], [36, 36, 40]) >= 3, 'amber rand tegen het toastvlak < 3');
    for (const t of ['error', 'warning', 'success']) { eq(R.toast[t].w, R.toast.info.w, t + ' breedte (rand verandert de afmeting niet)'); eq(R.toast[t].h, R.toast.info.h, t + ' hoogte'); }
  });
  await T.t(`${mode}: badges = dartbordrood/-groen (C6, wit ≥ 4,5), singles en --warning/--danger/--accent ongewijzigd`, () => {
    eq(R.badge.red, 'rgb(217, 35, 45)', 'rood vak'); eq(R.badge.bullRed, 'rgb(217, 35, 45)', 'bullseye'); eq(R.badge.green, 'rgb(30, 126, 52)', 'groen vak'); eq(R.badge.bullGreen, 'rgb(30, 126, 52)', 'outer bull');
    eq(R.badge.singleRed, 'rgb(55, 65, 81)', 'single rood vak (K2, 4d)'); eq(R.badge.singleGreen, 'rgb(75, 85, 99)', 'single groen vak (K2, 4d)');
    ok(ratio([255, 255, 255], [217, 35, 45]) >= 4.5 && ratio([255, 255, 255], [30, 126, 52]) >= 4.5, 'wit op bordkleur < 4,5');
    eq(R.tok.warning, R.tok.accent, '--warning blijft gelijk aan --accent (×180-kleur)'); eq(R.tok.accent, 'rgb(185, 78, 42)', '--accent'); eq(R.tok.danger, 'rgb(255, 59, 48)', '--danger');
    eq(R.tok.dangerFill, 'rgb(179, 38, 30)', '--danger-fill'); eq(R.tok.amber, 'rgb(208, 138, 46)', '--amber-500'); eq(R.tok.br, 'rgb(217, 35, 45)', '--board-red'); eq(R.tok.bg, 'rgb(30, 126, 52)', '--board-green');
  });
}
await T.t('meldingen en badges zijn in alle zes themastanden gelijk (themaonafhankelijk)', () => {
  const ref = JSON.stringify(seen['donker']); const bad = Object.entries(seen).filter(([, v]) => JSON.stringify(v) !== ref).map(([k]) => k);
  ok(!bad.length, 'verschilt van donker: ' + bad.join(', '));
});
// C5: geen kleine witte tekst op de danger-vulkleur (#FF3B30, wit 3,55)
await T.t('C5: nergens kleine witte tekst op een --danger-vlak (home, X01, Bob\'s 27, Eliminatie, instellingen)', async () => {
  const { p } = await page(b, { db: { Tom: { games: 0, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: [] }, Henk: { games: 0, wins: 0, totalDarts: 0, totalScore: 0, gameHistory: [] } }, viewport: { width: 390, height: 844 }, fast: 10 }); await open(p, 700);
  const scan = () => p.evaluate(() => [...document.querySelectorAll('.screen.active *, #game-sheet *, body > div')].filter(e => { const cs = getComputedStyle(e); if (!(e.getBoundingClientRect().width > 2) || !(cs.backgroundColor === 'rgb(255, 59, 48)')) return false; return cs.color === 'rgb(255, 255, 255)' && (parseFloat(cs.fontSize) < 24 && !(parseFloat(cs.fontSize) >= 18.7 && parseInt(cs.fontWeight) >= 700)); }).map(e => (e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 20)));
  const bad = [];
  for (const go of [() => showScreen('screen-home'), () => launchGame('501', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0), () => launchGame('bobs27', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0), () => launchGame('eliminatie', ['Tom', 'Henk'], true, 'firstto', 1, 1, 501, 0), () => stOpen('data')]) {
    await p.evaluate(go); await wait(250); bad.push(...await scan());
  }
  ok(!bad.length, 'kleine witte tekst op danger-vlak: ' + bad.join(' | '));
  await p.context().close();
});
await b.close();
process.exit(T.done());
