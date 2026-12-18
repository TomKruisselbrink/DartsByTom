// 4D-4a-2: functionele succes-/danger-kleuren via tokens.
// - succes-tekst en -iconen: --hit-text (themagevoelig, ≥ 4,5 op kaart/vlak in alle zes themastanden)
// - succes-vullingen/-randen en danger-vullingen/-randen: eigen tokens met de bestaande dekking per plek
// - --success zelf en de twee setScoreFeedback-sleutels blijven ongewijzigd; danger-tekst is sinds 4b --danger-fg, teamkleuren, confetti,
//   rondetypekleuren, amber, schakelaar (.ios-toggle), flashRed en de ranglijstrij op plek 1 zijn niet aangeraakt
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4a2');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const START = '/* ═══ Ontwerpsysteem-tokens (fase 4C-1) ═══', END = '/* ─── DESIGN TOKENS ─── */';
const i0 = src.indexOf(START), i1 = src.indexOf(END, i0);
const block = src.slice(i0, i1), rest = src.slice(0, i0) + src.slice(i1);
const tok = n => (block.match(new RegExp('--' + n + ':\\s*([^;]+);')) || [])[1];
const lines = rest.split('\n');

await T.t('statisch: de acht tokens hebben de afgesproken waarde (dekkingen .14 .15 .3 | .08 .12 .3 .2 .35)', () => {
  const W = { 'success-tint-14': 'rgba(52,199,89,.14)', 'success-tint-15': 'rgba(34,197,94,.15)', 'success-tint-15-alt': 'rgba(46,204,113,.15)', 'success-edge-30': 'rgba(34,197,94,.3)',
    'danger-tint-08': 'rgba(255,59,48,.08)', 'danger-tint-12': 'rgba(255,59,48,.12)', 'danger-tint-30': 'rgba(255,59,48,.3)', 'danger-edge-20': 'rgba(255,59,48,.2)', 'danger-edge-35': 'rgba(255,59,48,.35)' };
  for (const [n, v] of Object.entries(W)) eq(tok(n), v, '--' + n);
  eq(tok('danger-soft'), 'rgba(255,59,48,.1)', '--danger-soft (.1)');
});
await T.t('statisch: --success, de twee setScoreFeedback-sleutels en setScoreFeedback zelf zijn ongewijzigd', () => {
  eq((src.match(/\n\s*--success:\s*([^;]+);/) || [])[1], '#34C759', '--success (definitie staat buiten het tokenblok)');
  ok(src.includes("var type=(color==='var(--danger)')?'error':(color==='var(--success)')?'success':(color==='var(--muted)')?'info':'info';"), 'setScoreFeedback gewijzigd');
  const f = lines.filter(l => /var\(--success\)/.test(l));
  eq(f.length, 2, 'aantal var(--success) buiten het tokenblok');
  ok(f.every(l => /color==='var\(--success\)'|setScoreFeedback\(/.test(l)), 'var(--success) staat nog ergens als kleur');
});
await T.t('statisch: Tailwind-rood/-groen is weg op de goedgekeurde plekken; alleen uitgesloten plekken blijven', () => {
  const red = lines.filter(l => /239,\s*68,\s*68|#ef4444/i.test(l));
  ok(red.every(l => /flashRed|i===0\?'rgba\(239,68,68|var colors=\[|Mis<\/span>/.test(l)), 'rest: ' + red.filter(l => !/flashRed|i===0\?'rgba\(239,68,68|var colors=\[|Mis<\/span>/.test(l)).map(l => l.trim().slice(0, 90)).join(' || '));
  eq(red.filter(l => /i===0\?'rgba\(239,68,68/.test(l)).length, 3, 'ranglijstrij plek 1 (niet aanraken)'); ok(red.some(l => /flashRed/.test(l)), 'flashRed is verwijderd');
  eq(red.filter(l => /Mis<\/span>/.test(l) && /background:rgba\(239,68,68,\.1\);color:var\(--muted\)/.test(l)).length, 1, '✕ Mis-chip moet op de oorspronkelijke rgba(239,68,68,.1) staan');
  const grn = lines.filter(l => /#22c55e|34,\s*197,\s*94|46,\s*204,\s*113|52,\s*199,\s*89/i.test(l));
  ok(grn.every(l => /diff_color|var colors=\[/.test(l)), 'rest: ' + grn.filter(l => !/diff_color|var colors=\[/.test(l)).map(l => l.trim().slice(0, 90)).join(' || '));
  ok(/\.ios-toggle:checked\{background:#34C759;\}/.test(src), '.ios-toggle moet buiten 4a-2 blijven');
});
await T.t('statisch: succes-tekst is --hit-text; danger-tekst sinds 4b via --danger-fg', () => {
  ok(/\.leg-w\{color:var\(--hit-text\)/.test(src) && /\.badge-success\{background:var\(--success-tint-14\);color:var\(--hit-text\)\}/.test(src), 'leg-w/badge-success');
  ok(/\.trn-player-row\.winner \.trn-player-name\{color:var\(--hit-text\)\}/.test(src) && /\.trn-player-row\.winner \.trn-player-wins\{color:var\(--hit-text\)\}/.test(src), 'toernooiwinnaar');
  ok(/\.st-danger\{[^}]*border:1px solid var\(--danger-edge-35\);background:var\(--danger-tint-08\);color:var\(--danger-fg\);/.test(src), '.st-danger: vulling/rand via token, tekst via --danger-fg (4b)');
  ok(/pct>=50\?'var\(--hit-text\)':'var\(--danger-fg\)'/.test(src), 'win%: succes-tak hit-text, danger-tak --danger-fg (4b)');
  ok(/background:var\(--danger-tint-12\);border:none;border-radius:6px;padding:5px 10px;cursor:pointer;color:var\(--danger-fg\)/.test(src), 'verwijderknop: tekst via --danger-fg (4b)');
  ok(/background:var\(--danger-tint-12\);color:var\(--danger-fg\);padding:12px;border:1px solid var\(--danger-edge-20\)/.test(src), 'verbreek-knop: tekst via --danger-fg (4b)');
  ok(/cell\.style\.background='var\(--danger-tint-30\)'/.test(src), 'bust-flits');
  ok(/background:var\(--success-tint-15-alt\);color:var\(--hit-text\);padding:1px 5px/.test(src), 'Uit!-label op de oorspronkelijke 46,204,113-tint');
  ok(/g\.won\?'var\(--success-tint-15\)':'var\(--danger-soft\)'/.test(src) && /color:'\+\(g\.won\?'var\(--hit-text\)':'var\(--muted\)'\)/.test(src), 'geschiedenisrij winst/verlies');
  ok(/dot\.style\.background='var\(--hit-text\)'/.test(src) && /badge\.style\.background='var\(--success-tint-15\)'/.test(src) && /tile\.style\.borderColor='var\(--success-edge-30\)'/.test(src), 'groepstegel');
});

const MODES = {
  'donker': ['dark', 'dark'], 'licht': ['light', 'light'], 'auto-donker': ['dark', null], 'auto-licht': ['light', null],
  'app donker + systeem licht': ['light', 'dark'], 'app licht + systeem donker': ['dark', 'light'],
};
const L = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const num = s => (s.match(/[\d.]+/g) || []).map(Number);
const b = await browser(); const seen = {};
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  if (!ls) await p.addInitScript(() => localStorage.removeItem('theme'));
  await open(p, 900);
  const R = await p.evaluate(() => {
    const out = {};
    const mk = (cls, html) => { const d = document.createElement('div'); d.innerHTML = html; document.body.appendChild(d); const e = d.firstElementChild; const cs = getComputedStyle(e); const r = { color: cs.color, bg: cs.backgroundColor, border: cs.borderTopColor, bw: cs.borderTopWidth }; d.remove(); return r; };
    out.badge = mk('', '<span class="badge-success">x</span>');
    out.legw = mk('', '<span class="leg-w">x</span>');
    out.stDanger = mk('', '<button class="st-danger">x</button>');
    const probe = v => { const d = document.createElement('div'); d.style.color = v; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
    out.hit = probe('var(--hit-text)'); out.success = probe('var(--success)'); out.danger = probe('var(--danger)');
    out.tok = {}; for (const n of ['success-tint-14', 'success-tint-15', 'success-edge-30', 'danger-tint-08', 'danger-tint-12', 'danger-tint-30', 'danger-edge-20', 'danger-edge-35', 'danger-soft']) out.tok[n] = probe('var(--' + n + ')');
    return out;
  });
  await ctx.close(); seen[mode] = R;
  await T.t(`${mode}: tokens, .badge-success/.leg-w/.st-danger berekend, --hit-text ≥ 4,5 op kaart/vlak`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    eq(R.tok['success-tint-14'], 'rgba(52, 199, 89, 0.14)', 't14'); eq(R.tok['success-tint-15'], 'rgba(34, 197, 94, 0.15)', 't15'); eq(R.tok['success-edge-30'], 'rgba(34, 197, 94, 0.3)', 'e30');
    eq(R.tok['danger-tint-08'], 'rgba(255, 59, 48, 0.08)', 'd08'); eq(R.tok['danger-tint-12'], 'rgba(255, 59, 48, 0.12)', 'd12'); eq(R.tok['danger-tint-30'], 'rgba(255, 59, 48, 0.3)', 'd30');
    eq(R.tok['danger-edge-20'], 'rgba(255, 59, 48, 0.2)', 'e20'); eq(R.tok['danger-edge-35'], 'rgba(255, 59, 48, 0.35)', 'e35'); eq(R.tok['danger-soft'], 'rgba(255, 59, 48, 0.1)', 'soft');
    eq(R.badge.bg, 'rgba(52, 199, 89, 0.14)', 'badge-success vulling'); eq(R.badge.color, R.hit, 'badge-success tekst'); eq(R.legw.color, R.hit, 'leg-w');
    eq(R.stDanger.bg, 'rgba(255, 59, 48, 0.08)', 'st-danger vulling'); eq(R.stDanger.border, 'rgba(255, 59, 48, 0.35)', 'st-danger rand'); eq(R.stDanger.color, scheme === 'dark' && ls !== 'light' || ls === 'dark' ? R.danger : 'rgb(179, 38, 30)', 'st-danger tekst: donker --danger, licht --danger-text (4b)');
    eq(R.success, 'rgb(52, 199, 89)', '--success ongewijzigd');
    const dark = scheme === 'dark' && ls !== 'light' || ls === 'dark';
    const surfaces = dark ? [[0, 0, 0], [28, 28, 30], [44, 44, 46]] : [[255, 255, 255], [239, 239, 244], [242, 242, 247]];
    const c = num(R.hit);
    for (const s of surfaces) ok(ratio(c, s) >= 4.5, `--hit-text ${R.hit} op ${s}: ${ratio(c, s).toFixed(2)} < 4,5`);
  });
}
await T.t('alle zes themastanden: --hit-text is themagevoelig (donker ≠ licht) en gelijk in gekozen en automatisch', () => {
  eq(seen['donker'].hit, seen['auto-donker'].hit, 'donker = auto-donker'); eq(seen['licht'].hit, seen['auto-licht'].hit, 'licht = auto-licht');
  ok(seen['donker'].hit !== seen['licht'].hit, 'donker en licht moeten verschillen');
  eq(seen['app donker + systeem licht'].hit, seen['donker'].hit, 'kruis 1'); eq(seen['app licht + systeem donker'].hit, seen['licht'].hit, 'kruis 2');
});
await b.close();
process.exit(T.done());
