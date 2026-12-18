// 4D-4b (tekstcontrast, C2/C3/C4/C10/C11): lichte tekstwaarden en hun toepassingen.
// - licht --muted #5F5A55 (donker #98989F ongewijzigd); licht --accent-text = --terra-700 (#9A3F22), donker terra-300 ongewijzigd
// - danger-TEKST via --danger-fg: donker = --danger (ongewijzigd), licht = --danger-text (#B3261E); vullingen/randen blijven op --danger
// - --warning blijft alias van --accent; waar het tekst was, staat nu --accent-text; --accent, --terra-600, knopvullingen, pagina-achtergrond en gloed ongewijzigd
// - ≥ 4,5:1 op pagina-achtergrond (ook de gloedhoeken), kaart en wit, in alle zes themastanden; donker exact gelijk
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4b');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const START = '/* ═══ Ontwerpsysteem-tokens (fase 4C-1) ═══', END = '/* ─── DESIGN TOKENS ─── */';
const i0 = src.indexOf(START), i1 = src.indexOf(END, i0);
const block = src.slice(i0, i1), rest = src.slice(0, i0) + src.slice(i1);
const lines = rest.split('\n');

await T.t('statisch: lichte tokenwaarden (muted, accent-text, danger-fg) en wat ongewijzigd blijft', () => {
  eq((src.match(/--muted:#5F5A55/g) || []).length, 2, 'licht --muted (gekozen + automatisch)'); ok(!/--muted:#6B6560/.test(src), 'oude lichte muted is er nog');
  eq((src.match(/--muted:#98989F/g) || []).length >= 2, true, 'donker --muted #98989F ongewijzigd');
  eq((block.match(/--accent-text:var\(--terra-700\)/g) || []).length, 2, 'licht --accent-text (gekozen + automatisch)');
  ok(/--accent-text:var\(--terra-300\)/.test(block), 'donker --accent-text ongewijzigd');
  ok(/--terra-600:#A8431F/.test(block) && /--terra-700:#9A3F22/.test(block) && /--terra-500:#B94E2A/.test(block), 'terra-palet gewijzigd');
  eq((block.match(/--danger-fg:var\(--danger-text\)/g) || []).length, 2, 'licht --danger-fg'); ok(/--danger-fg:var\(--danger\);/.test(block), 'donker --danger-fg moet --danger zijn');
  eq((block.match(/--accent-fg:var\(--accent-text\)/g) || []).length, 2, 'licht --accent-fg (gekozen + automatisch)'); ok(/--accent-fg:var\(--accent\);/.test(block), 'donker --accent-fg moet --accent zijn (exact #B94E2A)');
  ok(/--warning:var\(--accent\)/.test(src), '--warning is geen alias van --accent meer');
  ok(!/--su-orange-text:var\(--terra-600\)/.test(src) && (src.match(/--su-orange-text:var\(--accent-text\)/g) || []).length === 3, '--su-orange-text hoort overal --accent-text te zijn');
  ok(/rgba\(185,78,42,\.14\),rgba\(185,78,42,0\) 62%\),radial-gradient\(ellipse 95% 50% at 100% 100%,rgba\(62,123,79,\.14\)/.test(block), 'lichte pagina-achtergrond/gloed gewijzigd');
});
await T.t('statisch: geen danger- of warning-TEKST meer op de vulkleur; vullingen/randen/sleutels ongemoeid', () => {
  const bad = lines.filter(l => /(?<![\w-])color:\s*var\(--danger\)(?![\w-])/.test(l) || /(?<![\w-])color:\s*var\(--warning\)(?![\w-])/.test(l));
  eq(bad.length, 0, 'tekst op --danger/--warning: ' + bad.map(l => l.trim().slice(0, 80)).join(' || '));
  const strs = lines.filter(l => /'var\(--danger\)'|'var\(--warning\)'/.test(l));
  eq(strs.length, 1, 'tekststrings met var(--danger)/var(--warning): ' + strs.map(l => l.trim().slice(0, 80)).join(' || ')); ok(/setScoreFeedback|color==='var\(--danger\)'/.test(strs[0]) || /var type=/.test(strs[0]), 'enige overblijvende string hoort de setScoreFeedback-sleutel te zijn');
  ok(/\.player-card\.halved\{border-color:var\(--danger\);background:rgba\(255,59,48,\.06\)\}/.test(src), '.player-card.halved (rand/vulling) gewijzigd');
  ok(/border-color:var\(--danger\);color:var\(--danger-fg\);font-size:16px/.test(src), 'Bob/Eliminatie-knop: rand blijft --danger, tekst --danger-fg');
  ok(/\.badge-warning\{background:rgba\(185,78,42,\.14\);color:var\(--accent-fg\)\}/.test(src), '.badge-warning: vulling ongewijzigd, tekst --accent-fg');
  ok(/var\(--danger-edge-35\);background:var\(--danger-tint-08\)/.test(src) && /\.gc-stop:hover\{background:rgba\(255,59,48,\.12\)\}/.test(src), 'danger-vulling/rand gewijzigd');
});
await T.t('statisch: kleine accenttekst (C11) op --accent-fg (donker = --accent); grote cijfers en vulkleuren blijven --accent', () => {
  for (const r of ['\\.ws-row b\\.best\\{color:var\\(--accent-fg\\)\\}', '\\.g-keys button small\\{[^}]*color:var\\(--accent-fg\\)', '\\.cr-pname\\.on\\{color:var\\(--accent-fg\\)', '\\.kn-check\\{[^}]*color:var\\(--accent-fg\\)', '\\.player-card\\.active \\.pname\\{color:var\\(--accent-fg\\)\\}', '\\.standing-pts\\{[^}]*color:var\\(--accent-fg\\)\\}', '\\.lb-sub\\.active\\{[^}]*color:var\\(--accent-fg\\)\\}', '\\.btn\\.active\\{[^}]*color:var\\(--accent-fg\\)', '\\.game-btn\\.selected \\.name\\{color:var\\(--accent-fg\\)\\}'])
    ok(new RegExp(r).test(src), 'ontbreekt: ' + r);
  for (const r of ['\\.g-target-big\\{[^}]*color:var\\(--accent\\)', '\\.rco-disp b\\{[^}]*color:var\\(--accent\\)', '\\.player-card\\.active \\.score-big\\{color:var\\(--accent\\)\\}', '\\.win-title \\.win-name\\{color:var\\(--accent\\)\\}', '\\.x-card\\.on\\{[^}]*border-color:var\\(--accent\\)', '\\.win-btn\\.primary\\{background:var\\(--accent\\)'])
    ok(new RegExp(r).test(src), 'moet ongewijzigd blijven: ' + r);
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
const LIGHT_SURF = { 'basis': BASE, 'gloedhoek terracotta': mix(BASE, TERRA, .14), 'gloedhoek groen': mix(BASE, GREEN, .14), 'kaart': over([242, 238, 233, .96], BASE), 'wit': [255, 255, 255] };
const DARK_SURF = { 'zwart': [0, 0, 0], 'vlak': [28, 28, 30], 'kaart': [44, 44, 46] };
const b = await browser(); const seen = {};
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  if (!ls) await p.addInitScript(() => localStorage.removeItem('theme'));
  await open(p, 900);
  const R = await p.evaluate(() => {
    const out = {}; const probe = (v, prop = 'color') => { const d = document.createElement('div'); d.style[prop] = v; document.body.appendChild(d); const c = getComputedStyle(d)[prop === 'color' ? 'color' : 'backgroundColor']; d.remove(); return c; };
    for (const n of ['muted', 'text-muted', 'accent-text', 'accent-fg', 'danger-fg', 'danger', 'danger-text', 'accent', 'warning', 'terra-600', 'terra-700', 'hit-text']) out[n] = probe('var(--' + n + ')');
    const mk = (html, sel) => { const d = document.createElement('div'); d.innerHTML = html; document.body.appendChild(d); const e = sel ? d.querySelector(sel) : d.firstElementChild; const cs = getComputedStyle(e); const r = { color: cs.color, bg: cs.backgroundColor, bc: cs.borderTopColor }; d.remove(); return r; };
    out.error = mk('<p class="error">x</p>'); out.btnDanger = mk('<button class="btn btn-danger">x</button>'); out.stDanger = mk('<button class="st-danger">x</button>');
    out.spDel = mk('<div class="sp-actions"><button class="btn btn-sm sp-del">x</button></div>', '.sp-del'); out.badgeWarn = mk('<span class="badge-warning">x</span>');
    const st = document.querySelector('#game-controls .gc-stop'); out.stop = st ? getComputedStyle(st).color : null;
    out.bodyBg = getComputedStyle(document.body).backgroundImage;
    out.setupOrange = (() => { const s = document.getElementById('screen-setup'); return s ? getComputedStyle(s).getPropertyValue('--su-orange-text').trim() : null; })();
    out.setupOrangeRGB = (() => { const s = document.getElementById('screen-setup'); if (!s) return null; const d = document.createElement('span'); d.style.color = 'var(--su-orange-text)'; s.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })();
    return out;
  });
  await ctx.close(); seen[mode] = R;
  const dark = (scheme === 'dark' && ls !== 'light') || ls === 'dark';
  await T.t(`${mode}: berekende tekstkleuren, contrast ≥ 4,5 op alle vlakken, vullingen/knoppen ongewijzigd`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    eq(R.accent, 'rgb(185, 78, 42)', '--accent'); eq(R['terra-600'], 'rgb(168, 67, 31)', '--terra-600'); eq(R.danger, 'rgb(255, 59, 48)', '--danger'); eq(R.warning, R.accent, '--warning = --accent');
    eq(R['text-muted'], R.muted, '--text-muted = --muted'); ok(R.stop, 'Stop-knop in de spelbalk ontbreekt');
    if (dark) {
      eq(R.muted, 'rgb(152, 152, 159)', 'donker --muted'); eq(R['accent-fg'], 'rgb(185, 78, 42)', 'donker --accent-fg = --accent (exact #B94E2A)'); eq(R.badgeWarn.color, 'rgb(185, 78, 42)', 'donker .badge-warning tekst exact #B94E2A'); eq(R['accent-text'], 'rgb(224, 122, 85)', 'donker --accent-text'); eq(R['danger-fg'], R.danger, 'donker --danger-fg = --danger');
      eq(R.error.color, R.danger, 'donker .error'); eq(R.stop, R.danger, 'donker Stop'); eq(R.btnDanger.color, R.danger, 'donker .btn-danger'); eq(R.stDanger.color, R.danger, 'donker .st-danger'); eq(R.spDel.color, R.danger, 'donker .sp-del');
    } else {
      eq(R.muted, 'rgb(95, 90, 85)', 'licht --muted'); eq(R['accent-fg'], 'rgb(154, 63, 34)', 'licht --accent-fg'); eq(R['accent-text'], 'rgb(154, 63, 34)', 'licht --accent-text'); eq(R['danger-fg'], 'rgb(179, 38, 30)', 'licht --danger-fg');
      for (const k of ['error', 'btnDanger', 'stDanger', 'spDel']) eq(R[k].color, 'rgb(179, 38, 30)', 'licht ' + k);
      eq(R.stop, 'rgb(179, 38, 30)', 'licht Stop'); eq(R.badgeWarn.color, 'rgb(154, 63, 34)', 'licht .badge-warning tekst');
      if (R.setupOrangeRGB) eq(R.setupOrangeRGB, 'rgb(154, 63, 34)', 'licht --su-orange-text');
    }
    eq(R.badgeWarn.bg, 'rgba(185, 78, 42, 0.14)', '.badge-warning vulling'); eq(R.btnDanger.bg, 'rgba(255, 59, 48, 0.1)', '.btn-danger vulling'); eq(R.stDanger.bg, 'rgba(255, 59, 48, 0.08)', '.st-danger vulling');
    const surf = dark ? DARK_SURF : LIGHT_SURF;
    // donker blijft exact zoals het was (afspraak 4b): danger-tekst #FF3B30 haalt op de donkere kaart 3,93 (bestaand, niet opgelost); daarom hier alleen licht + muted/accent-text donker
    for (const [naam, key] of [['--muted', 'muted'], ['--accent-text', 'accent-text']].concat(dark ? [] : [['--accent-fg', 'accent-fg'], ['--danger-fg', 'danger-fg'], ['Stop', 'stop']])) for (const [sn, s] of Object.entries(surf)) { const r = ratio(num(R[key]), s); ok(r >= 4.5 - 1e-9, `${naam} ${R[key]} op ${sn}: ${r.toFixed(2)} < 4,5`); }
    if (!dark) for (const [naam, tint] of [['.btn-danger', [255, 59, 48, .1]], ['.st-danger', [255, 59, 48, .08]]]) { const bg = over(tint, LIGHT_SURF.kaart); const r = ratio(num(R['danger-fg']), bg); ok(r >= 4.5, `${naam}-tekst op eigen vulling: ${r.toFixed(2)}`); }
  });
}
await T.t('alle zes themastanden: gekozen = automatisch, kruiscombinaties volgen het gekozen thema', () => {
  for (const k of ['muted', 'accent-text', 'accent-fg', 'danger-fg', 'stop']) { eq(seen['donker'][k], seen['auto-donker'][k], k + ' donker'); eq(seen['licht'][k], seen['auto-licht'][k], k + ' licht'); eq(seen['app donker + systeem licht'][k], seen['donker'][k], k + ' kruis 1'); eq(seen['app licht + systeem donker'][k], seen['licht'][k], k + ' kruis 2'); }
});
await b.close();
process.exit(T.done());
