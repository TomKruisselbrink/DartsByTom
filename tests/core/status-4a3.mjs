// 4D-4a-3 (amber): functionele ambertekst en -tinten via tokens.
// - --amber-ink #7F5210 (licht); --amber-text-treble/-halved/-notice: donker = bestaande literals (#f59e0b, #FF9F0A, #E0A055), licht = --amber-ink
// - --amber-a07/-a20/-a25: donker = bestaande rgba's (.07/.2/.25, exact), licht = rgba(208,138,46,…) met dezelfde opacities
// - chip "Spel & geluid": achtergrond/vorm/maat ongewijzigd, icoon via --ink-on-amber (#1A1714)
// - confetti, toast-ring (--amber-500) en ×180 (--warning = --accent) blijven ongemoeid
// - contrast: kleine tekst ≥ 4,5:1, grote tekst ≥ 3:1 op alle lichte vlakken (ook gloedhoeken en gehalveerd-rij), zes themastanden
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4a3');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const START = '/* ═══ Ontwerpsysteem-tokens (fase 4C-1) ═══', END = '/* ─── DESIGN TOKENS ─── */';
const i0 = src.indexOf(START), i1 = src.indexOf(END, i0);
const block = src.slice(i0, i1), rest = src.slice(0, i0) + src.slice(i1);

await T.t('statisch: tokens en lichte overrides', () => {
  ok(/--amber-500:#D08A2E;/.test(block), '--amber-500 ongewijzigd');
  ok(/--amber-ink:#7F5210;/.test(block) && /--ink-on-amber:#1A1714;/.test(block), '--amber-ink / --ink-on-amber');
  for (const [t, v] of [['treble', '#f59e0b'], ['halved', '#FF9F0A'], ['notice', '#E0A055']]) ok(new RegExp('--amber-text-' + t + ':' + v + ';').test(block), 'donker --amber-text-' + t + ' = ' + v);
  ok(/--amber-a07:rgba\(255,159,10,\.07\);/.test(block) && /--amber-a20:rgba\(255,159,10,\.2\);/.test(block) && /--amber-a25:rgba\(245,158,11,\.25\);/.test(block), 'donkere tinten exact bestaand');
  const licht = src.match(/--amber-text-treble:var\(--amber-ink\); --amber-text-halved:var\(--amber-ink\); --amber-text-notice:var\(--amber-ink\); --amber-a07:rgba\(208,138,46,\.07\); --amber-a20:rgba\(208,138,46,\.2\); --amber-a25:rgba\(208,138,46,\.25\);/g) || [];
  eq(licht.length, 2, 'lichte overrides (gekozen + automatisch)');
});
await T.t('statisch: toepassingen A–H, chip, en wat ongemoeid blijft', () => {
  eq((rest.match(/color:var\(--amber-text-treble\);font-size:11px;margin-left:6px/g) || []).length, 2, 'A: T:x/y (2 plekken)');
  ok(/font-size:16px;font-weight:900;color:var\(--amber-text-treble\)">'\+_esc\(hs\.treblePct\)/.test(rest), 'B: triple-% tegel');
  ok(/treble:'var\(--amber-text-treble\)',bull/.test(rest) && /spec_treble:'var\(--amber-text-treble\)'\}/.test(rest), 'C: doelkleur treble en spec_treble');
  ok(/'background:var\(--amber-a07\);border:1px solid var\(--amber-a20\)'/.test(rest), 'D: gehalveerd-rij tint en rand');
  ok(/\(h\.halved\?'var\(--amber-text-halved\)':'var\(--accent2\)'\)/.test(rest), 'E: gehalveerd-label');
  ok(/c2\.style\.background='var\(--amber-a25\)'/.test(rest), 'F: 180-flash');
  ok(/margin:0 4px 12px;color:var\(--amber-text-notice\)">Kies eerst/.test(rest), 'H: melding');
  ok(/<span class="st-ic st-ic-amber" style="background:#D08A2E">/.test(rest) && /\.st-ic-amber svg\{stroke:var\(--ink-on-amber\)\}/.test(rest), 'I: chip, achtergrond ongewijzigd, icoon via token');
  const left = (rest.match(/#f59e0b|#FF9F0A|255,159,10|245,158,11|#E0A055/gi) || []);
  eq(left.length, 1, 'alleen de confetti houdt een amberliteral'); ok(/colors=\['#ff6c00','#ef4444','#f59e0b'/.test(rest), 'confetti ongewijzigd');
  ok(/inset 0 0 0 1\.5px var\(--amber-500\)/.test(rest), 'toast-ring ongewijzigd'); ok(/--warning:var\(--accent\);/.test(src), '--warning blijft --accent (×180)');
});

const MODES = {
  'donker': ['dark', 'dark'], 'licht': ['light', 'light'], 'auto-donker': ['dark', null], 'auto-licht': ['light', null],
  'app donker + systeem licht': ['light', 'dark'], 'app licht + systeem donker': ['dark', 'light'],
};
const L = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const num = s => (s.match(/[\d.]+/g) || []).map(Number);
const over = (c, bg) => { const a = c[3] ?? 1; return c.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a)); };
const mix = (a, c, t) => a.map((v, i) => v * (1 - t) + c[i] * t);
const BASE = [244, 241, 237], TERRA = [185, 78, 42], GREEN = [62, 123, 79];
const glow = { 'basis': BASE, 'gloedhoek terracotta': mix(BASE, TERRA, .14), 'gloedhoek groen': mix(BASE, GREEN, .14) };
const card = bg => over([242, 238, 233, .96], bg), surf = bg => over([255, 255, 255, .92], bg);
const SURF = {}; // lichte meetvlakken per toepassing
for (const [g, bg] of Object.entries(glow)) { SURF['kaart/' + g] = card(bg); SURF['surface/' + g] = surf(bg); SURF['gehalveerd-rij/' + g] = over([208, 138, 46, .07], surf(bg)); SURF['kaal/' + g] = bg; }
SURF['wit'] = [255, 255, 255];
const DARK_SURF = { 'zwart': [0, 0, 0], 'vlak': [28, 28, 30], 'kaart': [44, 44, 46] };
const b = await browser(); const seen = {};
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  if (!ls) await p.addInitScript(() => localStorage.removeItem('theme'));
  await open(p, 900);
  const R = await p.evaluate(() => {
    const out = {}; const probe = (v, prop = 'color') => { const d = document.createElement('div'); d.style[prop] = v; document.body.appendChild(d); const c = getComputedStyle(d)[prop === 'color' ? 'color' : 'backgroundColor']; d.remove(); return c; };
    for (const n of ['amber-500', 'amber-ink', 'ink-on-amber', 'amber-text-treble', 'amber-text-halved', 'amber-text-notice']) out[n] = probe('var(--' + n + ')');
    for (const n of ['amber-a07', 'amber-a20', 'amber-a25']) out[n] = probe('var(--' + n + ')', 'backgroundColor');
    out.warning = probe('var(--warning)');
    const ic = document.querySelector('.st-ic-amber'); const sv = ic && ic.querySelector('svg');
    out.chip = ic ? { bg: getComputedStyle(ic).backgroundColor, w: getComputedStyle(ic).width, h: getComputedStyle(ic).height, r: getComputedStyle(ic).borderTopLeftRadius, stroke: getComputedStyle(sv).stroke } : null;
    const other = document.querySelector('.st-ic:not(.st-ic-amber) svg'); out.otherStroke = other ? getComputedStyle(other).stroke : null;
    return out;
  });
  await ctx.close(); seen[mode] = R;
  const dark = (scheme === 'dark' && ls !== 'light') || ls === 'dark';
  await T.t(`${mode}: berekende amberkleuren, contrast, chip`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    eq(R['amber-500'], 'rgb(208, 138, 46)', '--amber-500'); eq(R['ink-on-amber'], 'rgb(26, 23, 20)', '--ink-on-amber'); eq(R['amber-ink'], 'rgb(127, 82, 16)', '--amber-ink');
    eq(R.warning, 'rgb(185, 78, 42)', '--warning = --accent (×180 ongewijzigd)');
    ok(R.chip, 'chip ontbreekt'); eq(R.chip.bg, 'rgb(208, 138, 46)', 'chip achtergrond'); eq(R.chip.w, '32px', 'chip breedte'); eq(R.chip.h, '32px', 'chip hoogte'); eq(R.chip.r, '9px', 'chip hoek'); eq(R.chip.stroke, 'rgb(26, 23, 20)', 'chip-icoon donker');
    ok(R.otherStroke && /255, 255, 255/.test(R.otherStroke), 'andere chips houden een wit icoon: ' + R.otherStroke);
    ok(ratio([26, 23, 20], [208, 138, 46]) >= 3, 'chip-icoon ≥ 3:1');
    if (dark) {
      eq(R['amber-text-treble'], 'rgb(245, 158, 11)', 'donker treble exact #f59e0b'); eq(R['amber-text-halved'], 'rgb(255, 159, 10)', 'donker halved exact #FF9F0A'); eq(R['amber-text-notice'], 'rgb(224, 160, 85)', 'donker notice exact #E0A055');
      eq(R['amber-a07'], 'rgba(255, 159, 10, 0.07)', 'donker .07'); eq(R['amber-a20'], 'rgba(255, 159, 10, 0.2)', 'donker .2'); eq(R['amber-a25'], 'rgba(245, 158, 11, 0.25)', 'donker .25');
      for (const k of ['amber-text-treble', 'amber-text-halved', 'amber-text-notice']) for (const [sn, s] of Object.entries(DARK_SURF)) ok(ratio(num(R[k]), s) >= 4.5, `${k} donker op ${sn}`);
    } else {
      for (const k of ['amber-text-treble', 'amber-text-halved', 'amber-text-notice']) eq(R[k], 'rgb(127, 82, 16)', 'licht ' + k);
      eq(R['amber-a07'], 'rgba(208, 138, 46, 0.07)', 'licht .07'); eq(R['amber-a20'], 'rgba(208, 138, 46, 0.2)', 'licht .2'); eq(R['amber-a25'], 'rgba(208, 138, 46, 0.25)', 'licht .25');
      const C = num(R['amber-text-treble']);
      const sets = { 'A kaart': k => k.startsWith('kaart/'), 'B kaart': k => k.startsWith('kaart/'), 'C surface (groot, ≥3)': k => k.startsWith('surface/') || k === 'wit', 'E gehalveerd-rij': k => k.startsWith('gehalveerd-rij/'), 'H kaart/kaal/wit': k => k.startsWith('kaart/') || k.startsWith('kaal/') || k === 'wit' };
      for (const [n, f] of Object.entries(sets)) for (const [k, s] of Object.entries(SURF)) if (f(k)) { const r = ratio(C, s), eis = n.includes('groot') ? 3 : 4.5; ok(r >= eis - 1e-9, `${n} op ${k}: ${r.toFixed(2)} < ${eis}`); }
    }
  });
}
await T.t('zes themastanden: gekozen = automatisch, kruiscombinaties volgen het gekozen thema', () => {
  const ks = ['amber-text-treble', 'amber-text-halved', 'amber-text-notice', 'amber-a07', 'amber-a20', 'amber-a25'];
  for (const k of ks) { eq(seen['donker'][k], seen['auto-donker'][k], k + ' donker'); eq(seen['licht'][k], seen['auto-licht'][k], k + ' licht'); eq(seen['app donker + systeem licht'][k], seen['donker'][k], k + ' kruis 1'); eq(seen['app licht + systeem donker'][k], seen['licht'][k], k + ' kruis 2'); }
});
await b.close();
process.exit(T.done());
