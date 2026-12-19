// 4D-K2 (smal): koele grijzen in het lichte thema warm; donker ongewijzigd.
// - licht setup/toernooi-setup: --su-text = --text (#1A1714), --su-muted = --muted (#5F5A55), --su-soft = --text-soft (#4A4541), --su-btn #3A3532
// - --text-soft licht #4A4541 (donker #C9BFB8 ongewijzigd)
// - --seq-item-bg (alleen gebruikt op de Afgooien-sleepkaarten): licht #EDE8E2 / donker #2A2523
// - --seq-num-color (nergens gebruikt) blijft ongewijzigd: licht #8E8E93 / donker #636366
// - buiten scope en ongewijzigd: --muted donker #98989F, .ios-toggle, donkere --surface/--card/--nav-bg
import fs from 'fs'; import path from 'path';
import { browser, page, open, suite, ok, eq } from './h.mjs';
import { ROOT } from '../security/lib.mjs';
const T = suite('status-4c2');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const count = (re) => (src.match(re) || []).length;

await T.t('statisch: lichte setup-ingangen (gekozen + automatisch) en --text-soft licht', () => {
  eq(count(/--su-text:var\(--text\);--su-muted:var\(--muted\);--su-soft:var\(--text-soft\);--su-btn:#3A3532;/g), 2, 'lichte --su-*-regels (gekozen + automatisch)');
  eq(count(/--text-soft:#4A4541;/g), 2, '--text-soft licht (gekozen + automatisch)'); ok(/--text-soft:#C9BFB8;/.test(src), 'donker --text-soft ongewijzigd');
  for (const k of ['#1C1C1E;--su-muted', '--su-muted:#6E6E73;--su-soft', '--su-soft:#48484A', '--su-btn:#3A3A3C;--su-card', '--text-soft:#48484A']) ok(!src.includes(k), 'oude koele waarde staat er nog: ' + k);
  eq(count(/--seq-item-bg: #EDE8E2; --seq-pill-bg: rgba\(185,78,42,\.12\); --seq-num-color: #8E8E93;/g), 2, 'volgorde licht (gekozen + automatisch)');
  ok(/:root \{ --seq-item-bg: #2A2523; --seq-pill-bg: rgba\(185,78,42,\.2\); --seq-num-color: #636366; \}/.test(src), 'volgorde donker');
});
await T.t('statisch: buiten scope ongewijzigd', () => {
  ok(count(/--muted:#98989F/g) >= 2, '--muted donker'); ok(/:root:not\(\[data-theme="light"\]\) \.ios-toggle\{background:#3A3A3C;\}/.test(src) && /background:#E5E5EA;/.test(src), '.ios-toggle');
  ok(/\n  --surface:rgba\(28,28,30,0\.72\);\n  --card:rgba\(44,44,46,0\.75\);\n/.test(src), 'donker --surface/--card');
  ok(/--su-text:#F3EDE8;--su-muted:#A8A09A;--su-soft:var\(--text-soft\);--su-btn:#D9D1CB;/.test(src), 'donkere setup-tokens');
});

const MODES = {
  'donker': ['dark', 'dark'], 'licht': ['light', 'light'], 'auto-donker': ['dark', null], 'auto-licht': ['light', null],
  'app donker + systeem licht': ['light', 'dark'], 'app licht + systeem donker': ['dark', 'light'],
};
const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
const lum = (c) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const cr = (a, b) => { let x = lum(rgb(a)), y = lum(rgb(b)); if (x < y) [x, y] = [y, x]; return (x + .05) / (y + .05); };
const WANT = {
  licht: { su: ['rgb(26, 23, 20)', 'rgb(95, 90, 85)', 'rgb(74, 69, 65)', 'rgb(58, 53, 50)'], soft: 'rgb(74, 69, 65)', muted: 'rgb(95, 90, 85)', item: 'rgb(237, 232, 226)', num: 'rgb(142, 142, 147)', toggle: 'rgb(229, 229, 234)' },
  donker: { su: ['rgb(243, 237, 232)', 'rgb(168, 160, 154)', 'rgb(201, 191, 184)', 'rgb(217, 209, 203)'], soft: 'rgb(201, 191, 184)', muted: 'rgb(152, 152, 159)', item: 'rgb(42, 37, 35)', num: 'rgb(99, 99, 102)', toggle: 'rgb(58, 58, 60)' },
};
const b = await browser();
for (const [mode, [scheme, ls]] of Object.entries(MODES)) {
  const { p, errs, ctx } = await page(b, { colorScheme: scheme, ls: ls ? { theme: ls } : {} });
  await open(p, 900);
  const R = await p.evaluate(() => {
    const col = (host, v, prop = 'color') => { const d = document.createElement('div'); d.style[prop] = v; host.appendChild(d); const c = getComputedStyle(d)[prop]; d.remove(); return c; };
    const o = {};
    for (const id of ['screen-setup', 'screen-trn-setup']) { const h = document.getElementById(id); o[id] = ['--su-text', '--su-muted', '--su-soft', '--su-btn'].map(v => col(h, `var(${v})`)); }
    o.soft = col(document.body, 'var(--text-soft)'); o.muted = col(document.body, 'var(--muted)');
    o.item = col(document.body, 'var(--seq-item-bg)', 'backgroundColor'); o.num = col(document.body, 'var(--seq-num-color)');
    o.page = getComputedStyle(document.documentElement).backgroundColor;
    const t = document.createElement('input'); t.type = 'checkbox'; t.className = 'ios-toggle'; document.body.appendChild(t); o.toggle = getComputedStyle(t).backgroundColor; t.remove();
    return o;
  });
  await ctx.close();
  const donker = (scheme === 'dark' && ls !== 'light') || ls === 'dark'; const W = donker ? WANT.donker : WANT.licht;
  await T.t(`${mode}: setup-tokens, --text-soft, --muted, volgorde, schakelaar`, () => {
    ok(!errs.length, 'pageerror: ' + errs[0]);
    eq(R['screen-setup'], W.su, '#screen-setup --su-*'); eq(R['screen-trn-setup'], W.su, '#screen-trn-setup --su-*');
    eq(R.soft, W.soft, '--text-soft'); eq(R.muted, W.muted, '--muted'); eq(R.item, W.item, '--seq-item-bg'); eq(R.num, W.num, '--seq-num-color (ongewijzigd)');
    // .ios-toggle volgt alleen de systeemstand (eigen @media-regel), niet het app-thema; ongewijzigd door K2
    eq(R.toggle, scheme === 'dark' && ls !== 'light' ? WANT.donker.toggle : WANT.licht.toggle, '.ios-toggle');
  });
  await T.t(`${mode}: contrast lichte setup-teksten op de pagina ≥ 4,5:1`, () => {
    if (!donker) { for (const [n, v] of [['su-muted', R['screen-setup'][1]], ['su-soft', R['screen-setup'][2]], ['su-text', R['screen-setup'][0]]]) { const k = cr(v, 'rgb(244, 241, 237)'); ok(k >= 4.5, `${n} op pagina ${k.toFixed(2)}`); } }
  });
}
await b.close();
process.exit(T.done());
