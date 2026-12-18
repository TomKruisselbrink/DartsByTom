// Controleert dat de tests echte fouten vangen: zet steeds één bewuste fout in een kopie van index.html en verwacht dat de
// genoemde suites dan ZAKKEN. Draaien: node tests/mutation.mjs (duurt ±10 min), met --visual en REF=<map met faf50f0> ook de
// visuele vergelijking. Niet nodig vóór elke push; wel na wijzigingen aan de tests zelf.
import { spawnSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const MUT = [
  { name: 'bust onder 0 werkt niet meer', find: 'if(newScore<0){', repl: 'if(newScore<-1){', only: 'core/x01' },
  { name: 'bust op 1 bij double out uit', find: 'if(newScore===1&&state.doubleOut){', repl: 'if(false&&newScore===1&&state.doubleOut){', only: 'core/x01' },
  { name: '_grpMerge negeert tombstones', find: "rem.gameHistory.forEach(function(e){var k=_mkey(e);remKeys[k]=1;if(tomb[k])removed.push(e);else out.gameHistory.push(e);});", repl: "rem.gameHistory.forEach(function(e){var k=_mkey(e);remKeys[k]=1;out.gameHistory.push(e);});", only: 'core/data' },
  { name: '_grpMerge telt toegevoegde potjes niet', find: 'added.forEach(function(e){out.games=(out.games||0)+1;', repl: 'added.forEach(function(e){out.games=(out.games||0)+0;', only: 'core/data' },
  { name: 'escapen uitgezet', find: "function _esc(t){return String(t==null?'':t).replace", repl: "function _esc(t){return String(t==null?'':t);String('').replace", only: 'security/taint-local' },
  { name: 'Shanghai direct werkt niet', find: 'if(state.shDarts>=3&&_shIsShanghai()){_shShanghaiWin();return;}', repl: '', only: 'core/games' },
  // Fase 4C-0: de nieuwe tests moeten falen op een bewust geïntroduceerde regressie
  { name: 'contrast: muted in licht te licht', find: '</head>', repl: '<style>:root[data-theme="light"]{--muted:#A39C96}@media (prefers-color-scheme:light){:root:not([data-theme="dark"]){--muted:#A39C96}}</style></head>', only: 'core/contrast' },
  { name: 'contrast: doelgetal ook in licht onleesbaar', find: '</head>', repl: '<style>.g-target-big{color:#E8B89E!important}</style></head>', only: 'core/contrast' },
  { name: 'contrast: tekst op donkere kaart te zwak', find: '</head>', repl: '<style>:root[data-theme="dark"]{--text:#5C5C60}</style></head>', only: 'core/contrast' },
  { name: 'contrast: bekende afwijking C1 wordt ernstiger (doelgetal donker nog donkerder)', find: '</head>', repl: '<style>:root[data-theme="dark"] .g-target-big{color:#8A3A1F!important}</style></head>', only: 'core/contrast' },
  { name: 'contrast: bekende afwijking C10 wordt ernstiger (Stop in lichte balk lichter)', find: '</head>', repl: '<style>:root[data-theme="light"] #game-controls .gc-stop{color:#FF8A80!important}</style></head>', only: 'core/contrast' },
  { name: 'tokens: token krijgt een andere bestaande waarde (--accent-soft .16 → .18)', find: '--accent-soft:rgba(185,78,42,.16);', repl: '--accent-soft:rgba(185,78,42,.18);', only: 'core/tokens' },
  { name: 'tokens: nieuwe maat die de app nergens gebruikt (--fs-micro 11.5px)', find: '--fs-micro:11px;', repl: '--fs-micro:11.5px;', only: 'core/tokens' },
  { name: 'tik: chips overlappen elkaar', find: '</head>', repl: '<style>.known-name-btn{margin-right:-30px!important}</style></head>', only: 'core/tap-390' },
  { name: 'tik: spelbalk bedekt spelknoppen', find: '</head>', repl: '<style>#game-controls{padding-top:80px!important}</style></head>', only: 'core/tap-390' },
  { name: 'tik: filterchip te klein', find: '</head>', repl: '<style>.lb-chip{height:24px!important}</style></head>', only: 'core/tap-390' },
  { name: 'dekking: Stop-venster verschijnt niet meer', find: 'function confirmEndGame(){', repl: 'function confirmEndGame(){return;', only: 'core/tap-390' },
  { name: 'dekking: nieuw scherm zonder scenario', find: '</body>', repl: '<div class="screen" id="screen-nieuw"></div></body>', only: 'core/coverage' },
  { name: 'kleuren: nieuwe hardgecodeerde kleur', find: '</head>', repl: '<style>.x-nieuw{color:#123456}</style></head>', only: 'core/tokens-ratchet' },
  { name: 'thema: nieuwe themaregel voor een component (geen token)', find: '</head>', repl: '<style>[data-theme="light"] .x-nieuw{color:var(--text)}</style></head>', only: 'core/theme-rules' },
  // Herstel 4D-1a: de gerichte tests vangen het terugdraaien van elk herstelpunt
  { name: 'beurtcontrast: "legs" op het beurtvlak weer --text-muted (licht 3,51)', find: '#sb-players .x-card.on .x-meta,#sb-players .x-card.on .x-lg small{color:var(--text-soft)}', repl: '#sb-players .x-card.on .x-meta{color:var(--text-soft)}', only: 'core/contrast-beurt' },
  { name: 'kaart: kantine-legsgetal weer 17 px (4D-1c: grootte uit --p-legs)', find: '#screen-game #sb-players .x-card .x-lg b{font-size:var(--p-legs);', repl: '#screen-game #sb-players .x-card .x-lg b{font-size:17px;', only: 'core/x01-kaart' },
  { name: "kaart: 'niet uitgooibaar' weer weg (alle aantallen spelers)", find: `(imp?'<div class="x-imp">niet uitgooibaar</div>':'')`, repl: "''", only: 'core/x01-kaart' },
  { name: "kaart: 'niet uitgooibaar' op de kantine weer 12 px (4D-1c: niet meer in de meta-maat)", find: '#screen-game #sb-players .x-card .x-lg small,#screen-game #sb-players .x-card .x-imp{font-size:var(--p-meta)}', repl: '#screen-game #sb-players .x-card .x-lg small{font-size:var(--p-meta)}', only: 'core/x01-kaart' },
  { name: "kaart: 'niet uitgooibaar' weer in een impliciete rij (grid-column:1/-1; Safari-afkapping)", find: '#sb-players .x-imp{grid-area:imp;', repl: '#sb-players .x-imp{grid-column:1/-1;grid-row:4;', only: 'core/x01-kaart' },
  { name: "kaart: 'niet uitgooibaar' weer met afkapstijl (nowrap + ellipsis)", find: 'color:var(--text-soft);white-space:normal;overflow:visible}', repl: 'color:var(--text-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}', only: 'core/x01-kaart' },
  { name: "kaart (F12): 'niet uitgooibaar' bij 2 spelers weer in de meta-regel", find: `(imp?'<div class="x-imp">niet uitgooibaar</div>':'')`, repl: `(imp&&n>2?'<div class="x-imp">niet uitgooibaar</div>':'')`, only: 'core/x01-kaart' },
  { name: '4D-1b: invoerblokkade tijdens de beurtwissel uit', find: 'function _x01Locked(){return _x01Busy||', repl: 'function _x01Locked(){return false&&_x01Busy||', only: 'core/x01-invoer' },
  { name: '4D-1b: generatiebewaking van uitgestelde stappen weg (oude timers lopen door na Ongedaan)', find: 'if(g!==_x01Gen)return;', repl: '', only: 'core/x01-invoer' },
  { name: '4D-1b: Ongedaan mag meer dan één stap terug', find: 'if(!last||last.won||_x01UndoUsed)return false;', repl: 'if(!last||last.won)return false;', only: 'core/x01-invoer' },
  { name: '4D-1b: ronde niet teruggezet bij Ongedaan (oude undoThrow-gedrag)', find: '  state.round=_rnd;\n', repl: '', only: 'core/x01-invoer' },
  { name: '4D-1b bot: botscore toch ongedaan te maken (bot gooit opnieuw)', find: 'if(state.botPlayerIndex>=0&&last.player===state.botPlayerIndex)return false;', repl: '', only: 'core/x01-invoer' },
  { name: '4D-1b bot: geen wachttijd (bot gooit na 400 ms zoals voorheen)', find: 'var X01_BOT_WAIT=2500,', repl: 'var X01_BOT_WAIT=0,', only: 'core/x01-invoer' },
  { name: '4D-1b bot: venster blijft open terwijl de bot gooit', find: '  _x01BotOn=true;_x01SubAt=0;\n', repl: '', only: 'core/x01-invoer' },
  { name: '4D-1b bot: na hervatten mag de oude score nog terug', find: 'if(_x01IsBot()&&!_x01SubAt)return false;', repl: '', only: 'core/x01-invoer' },
  { name: '4D-1b bot: geen aftelbalk op Ongedaan', find: "ub0.classList.add('is-win');", repl: '', only: 'core/x01-invoer' },
  { name: '4D-1c: route in de kaart onzichtbaar op grote schermen', find: '  #screen-game #sb-players .x-route{display:flex;', repl: '  #screen-game #sb-players .x-route{display:none;', only: 'core/x01-groot' },
  { name: '4D-1c: route in de kaart ook op de telefoon zichtbaar', find: '.x-route{display:none}', repl: '.x-route{display:flex}', only: 'core/x01-groot' },
  { name: '4D-1c: tegels in één kolom (4–6 spelers)', find: '#screen-game #sb-players.x-compact:not([data-n="3"]){grid-template-columns:repeat(2,minmax(0,1fr)) !important}', repl: '', only: 'core/x01-groot' },
  { name: '4D-1c: matchbalk alleen boven het scorebord (Stats/Stop niet rechtsboven)', find: '  #screen-game #x01-head{grid-column:1/3;', repl: '  #screen-game #x01-head{grid-column:1;', only: 'core/x01-groot' },
  { name: '4D-1c: dekking niet-actieve score weer .8', find: '  #screen-game #sb-players .x-card:not(.on) .x-score{opacity:.72}', repl: '', only: 'core/x01-groot' },
  { name: '4D-1c: geen beurtstreep', find: "  #screen-game #sb-players .x-card.on::before{content:'';", repl: "  #screen-game #sb-players .x-card.on::before{content:none;", only: 'core/x01-groot' },
  { name: '4D-1c: lange naam + GOOIT krijgt geen kleinere score (overlap in tegels)', find: '.x-card.x-long.on{--p-score:min(32cqh,60cqw)}', repl: '.x-card.x-long.on{}', only: 'core/x01-groot' },
  { name: '4D-1c: score volgt de baan niet (vaste 120 px)', find: '--p-score:min(80cqh,38cqw,460px);', repl: '--p-score:120px;', only: 'core/x01-groot' },
  { name: '4D-1c: toetsen groter dan 160 px', find: '  #screen-game .x01-pad .btn{height:clamp(56px,13vh,160px);', repl: '  #screen-game .x01-pad .btn{height:clamp(56px,20vh,260px);', only: 'core/x01-groot' },
  { name: '4D-1c correctie: lange naam weer ingekort (één regel + …)', find: '.x-card .x-nm{overflow:visible;white-space:normal;overflow-wrap:anywhere;text-overflow:clip}', repl: '.x-card .x-nm{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}', only: 'core/x01-groot' },
  { name: '4D-1c correctie: kop toont weer BEURT <naam> naast BEURT n', find: '  #x01-head .x-hm-long{display:none} #x01-head .x-hm-short{display:inline}', repl: '', only: 'core/x01-groot' },
  { name: '4D-1b: double-vraag Terug doet niets', find: 'function x01DoubleBack(){', repl: 'function x01DoubleBack(){return;', only: 'core/x01-invoer' },
  { name: '4D-1b: knop Uit ook zonder mogelijke checkout', find: 'if(!_x01Busy&&rem>1&&getCheckout(rem))uit=true;', repl: 'if(!_x01Busy&&rem>1)uit=true;', only: 'core/x01-invoer' },
  { name: 'kaart: GOOIT-label op de telefoon weer zichtbaar bij 3+ spelers', find: '  #sb-players.x-compact .x-turn{display:none}', repl: '', only: 'core/x01-kaart' },
  // D5: hervatkaarten op Home
  { name: 'D5: opruiming wist ook geldige potjes', find: '||!s.state))_liveClear();', repl: '||!s.state||true))_liveClear();', only: 'core/home-resume' },
  { name: 'D5: toernooi weggooien wist ook het potje', find: '_trnClear();closeGameSheet();try{_renderHomeResume();}', repl: '_trnClear();_liveClear();closeGameSheet();try{_renderHomeResume();}', only: 'core/home-resume' },
  { name: 'D5: omzetting van de toernooi-leg bij weggooien weg', find: "JSON.stringify({ts:Date.now(),trn:s.trn,screen:'screen-trn-overview'})", repl: "JSON.stringify({ts:Date.now(),trn:{},screen:'screen-trn-overview'})", only: 'core/home-resume' },
  { name: 'D5: toernooi-leg en toernooi allebei als kaart (B + C)', find: 't:(trnOk&&!leg)?t:null', repl: 't:trnOk?t:null', only: 'core/home-resume' },
  { name: 'D5: automatisch hervatvenster komt terug', find: 'try{_liveExpire();_renderHomeResume();}', repl: 'try{_liveExpire();_renderHomeResume();_liveOffer();}', only: 'core/home-resume' },
  { name: 'D5: toernooikaart weer terracotta (knop Hervatten)', find: '#home-resume .home-last.hr-trn .hl-btns button:not(.hl-draw){background:var(--hit)}', repl: '', only: 'core/home-resume' },
  { name: 'D5: toernooi-opzet toont gekozen spelers niet meer (geen herrender van de chips)', find: "renderKnownNames('#trn-known-names'); // zoals renderSetupPlayers", repl: "// zoals renderSetupPlayers", only: 'core/home-resume' },
  { name: 'D5: gekozen speler in toernooi-opzet weer terracotta', find: '#screen-trn-setup .known-name-btn.known-name-active{background:var(--hit-soft);border-color:var(--hit);color:var(--hit-text)}', repl: '', only: 'core/home-resume' },
  { name: 'X01-uitgooiroute: lettergrootte weer alleen op hoogte (loopt op 393 px buiten het vak)', find: '.co-big{font-size:clamp(15px,min(34cqh,calc((100cqw - 30px) / 9.6)),54px)}', repl: '.co-big{font-size:clamp(15px,34cqh,54px)}', only: 'core/x01-checkout-breedte' },
  { name: 'X01-spelerskaart: route van wie wacht weer 12 px (niet groter)', find: '#sb-players:not(.x-compact) .co-hint > span{font-size:clamp(12px,calc((50vw - 92px) / 7.03),16px) !important;padding:1px 4px !important}', repl: '#sb-players .nope{}', only: 'core/x01-checkout-breedte' },
  { name: 'X01-spelerskaart: route van wie wacht zonder breedtegrens (wordt afgesneden)', find: 'clamp(12px,calc((50vw - 92px) / 7.03),16px)', repl: '16px', only: 'core/x01-checkout-breedte' },
  // 4D-1c stap 2: X01 op tablet staand
  { name: 'X01 tablet staand: blok geldt niet meer vanaf 700 px (tablet houdt de telefoonopstelling)', find: '@media (orientation:portrait) and (min-width:700px) and (min-height:880px){', repl: '@media (orientation:portrait) and (min-width:5000px) and (min-height:880px){', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: blok geldt ook op de telefoon (vanaf 600 px)', find: '@media (orientation:portrait) and (min-width:700px) and (min-height:880px){', repl: '@media (orientation:portrait) and (min-width:360px) and (min-height:880px){', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: 3 spelers weer als baan i.p.v. tegel (B1)', find: 'html:not(.x01-nocq) #screen-game #sb-players.x-compact .x-card{--p-score:min(50cqh,60cqw)', repl: 'html:not(.x01-nocq) #screen-game #sb-players.x-compact:not([data-n="3"]) .x-card{--p-score:min(50cqh,60cqw)', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: label UITGOOI bij banen weer verborgen', find: '</head>', repl: '<style>@media (orientation:portrait){#screen-game #sb-players:not(.x-compact) .x-route .x-co-lbl{display:none!important}}</style></head>', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: gem. valt weg bij 4 spelers (alleen 5–6 mag)', find: '@container (max-height:132px){', repl: '@container (max-height:9999px){', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: gem. valt nooit weg (route overlapt gem. bij 5–6 spelers)', find: '@container (max-height:132px){', repl: '@container (max-height:1px){', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: dock weer zo groot als liggend (toetsen 13vh)', find: '.x01-pad .btn{height:clamp(52px,5.8vh,72px);', repl: '.x01-pad .btn{height:clamp(56px,13vh,160px);', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: rijafstand tegel weer in cqh (route valt buiten de kaart)', find: 'row-gap:clamp(1px,.35vh,6px);', repl: 'row-gap:clamp(2px,1cqh,10px);', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: terugval zonder containermaten krijgt ook de nieuwe opstelling', find: 'html:not(.x01-nocq) #screen-game.active{display:grid', repl: '#screen-game.active{display:grid', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: grens 880 → 860 (laagste staande afmeting krijgt overlap)', find: '(min-width:700px) and (min-height:880px){', repl: '(min-width:700px) and (min-height:860px){', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: lange naam krijgt weer een scorecap', find: '.x-long{--p-name:', repl: '.x-long{--p-score:min(26cqh,60cqw);--p-name:', only: 'core/x01-tablet-staand' },
  { name: 'X01 tablet staand: naam mag weer buiten de tegel lopen (24×W)', find: '.x-name{flex-wrap:nowrap;line-height:1}', repl: '.x-name{flex-wrap:wrap;line-height:1.1}', only: 'core/x01-tablet-staand' },
  // 4D-1d: X01-onderblad (H2 + K12)
  { name: 'X01 onderblad: tekst in het statistiekenblad weer 10 px (K12)', find: '<div class="notranslate" style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:5px;white-space:nowrap', repl: '<div class="notranslate" style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:5px;white-space:nowrap', only: 'core/x01-onderblad' },
  { name: 'X01 onderblad: zwevende spelbalk komt in X01 terug en bedekt het blad (H2)', find: "if(_inGame&&id!=='screen-game')gb.classList.add('show')", repl: "if(_inGame)gb.classList.add('show')", only: 'core/x01-onderblad' },
  { name: 'X01 onderblad: onderpadding weer 96 px (lege ruimte onder de laatste rij)', find: '#x01-stats-sheet .x01-sheet-panel{padding-bottom:calc(env(safe-area-inset-bottom,0px) + var(--sp-12))}', repl: '#x01-stats-sheet .x01-sheet-panel{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 96px)}', only: 'core/x01-onderblad' },
  { name: '4D-2: Mis-knop in een toetsengroep weer in tekstkleur (F3, Cricket wit in donker)', find: '.g-keys .g-miss{color:var(--state-miss);min-height:56px}', repl: '.g-keys .g-miss{color:var(--text);min-height:56px}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: doel van oefenspellen weer in --accent (C1/K7a)', find: '.g-target-big,.g-target-lbl{color:var(--accent-text)}', repl: '.g-target-big,.g-target-lbl{color:var(--accent)}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: Cricket-rijen weer te hoog, 4 spelers passen niet boven de balk (H3/M3)', find: '#screen-cricket .cr-row{min-height:33px}', repl: '#screen-cricket .cr-row{min-height:44px}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: doellabel/spoor-cijfers weer 11 px (K12b)', find: '.g-target-lbl,.g-big3 small,.g-track span{font-size:var(--fs-caption)}', repl: '.g-target-lbl,.g-big3 small,.g-track span{font-size:var(--fs-micro)}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: Random Checkout-numpad weer 30 px hoog (tikvlak)', find: '#screen-randomco .rco-keys button{height:42px}', repl: '#screen-randomco .rco-keys button{height:30px}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: Eliminatie-spelerslijst weer ruim (4 spelers scrollen)', find: '#eli-root .g-prow-top{line-height:1.05}', repl: '#eli-root .g-prow-top{line-height:1.5}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: 12 px-regel voor ingebouwde kleine tekst weer 11 px (K12b, o.a. Afgooien-bullronde)', find: '#screen-afgooien-bull [style*="font-size:11px"],\n  #screen-afgooien-bull [style*="font-size: 11px"]{font-size:var(--fs-caption)!important}', repl: '#screen-afgooien-bull [style*="font-size:11px"],\n  #screen-afgooien-bull [style*="font-size: 11px"]{font-size:var(--fs-micro)!important}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: 12 px-regel mist de via cssText gezette teksten (Afgooien "Beurten")', find: '#screen-afgooien [style*="font-size: 10px"],', repl: '#screen-afgooien [style*="font-size: 10pxx"],', only: 'core/spelschermen-4d2' },
  { name: '4D-2: Halve It-doelkaart weer niet vast bij scrollen', find: '#hi-root.hi-tight .hi-tcard{position:sticky;top:0;z-index:20;', repl: '#hi-root.hi-tight .hi-tcard{position:relative;top:0;z-index:20;', only: 'core/spelschermen-4d2' },
  { name: '4D-2: sticky Halve It-doelkaart weer doorschijnend (inline achtergrond wint)', find: 'var(--bg)!important;box-shadow:0 6px 0 var(--bg)}', repl: 'var(--bg);box-shadow:0 6px 0 var(--bg)}', only: 'core/spelschermen-4d2' },
  { name: '4D-2: telefoontekstregels gelden ook op tablet en kantine (geen telefoonbeperking)', find: '@media (max-width:699px) and (orientation:portrait){\n  /* K12(b): kleinste tekst', repl: '@media (min-width:1px){\n  /* K12(b): kleinste tekst', only: 'core/spelschermen-4d2' },
  { name: '4D-3: Halve It weer zonder doorzichtige achtergrond (zwart vlak H1/I13)', find: '@media (min-width:700px) and (min-height:700px){\n  #hi-root{background:transparent!important}', repl: '@media (min-width:700px) and (min-height:700px){\n  #hi-root{background:var(--bg)!important}', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Halve It-doelkaart weer in kolom 1 en krimpbaar (valt in elkaar bij 6 spelers)', find: '#hi-root .hi-content > .hi-tcard{grid-column:1/3;grid-row:3;margin:0 0 clamp(8px,1.2vh,16px)!important;height:clamp(84px,17vh,200px);', repl: '#hi-root .hi-content > .hi-tcard{grid-column:1;grid-row:3;margin:0 0 clamp(8px,1.2vh,16px)!important;height:auto;', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Halve It-spelersrijen weer 7vh minimaal (6 spelers passen niet onder de kaart op 1024×600)', find: 'min-height:clamp(38px,6.6vh,96px)!important;max-height', repl: 'min-height:clamp(48px,7vh,96px)!important;max-height', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Halve It-invoer niet meer rechts (kolom weg)', find: '#hi-root .hi-content{display:grid!important;', repl: '#hi-root .hi-content{display:flex!important;', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Eliminatie-numpad niet meer in een eigen kolom', find: '#eli-root{display:grid!important;', repl: '#eli-root{display:flex!important;', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Afgooien weer in de 760-kolom, invoer niet rechts', find: '#afg-root{display:grid!important;', repl: '#afg-root{display:flex!important;', only: 'core/spelschermen-4d3' },
  { name: '4D-3: bullronde weer in één kolom van 560 px (tikvlakken 33 px)', find: '#afg-bull-content .g-wrap{display:grid!important;', repl: '#afg-bull-content .g-wrap{display:block!important;', only: 'core/spelschermen-4d3' },
  { name: '4D-3: kantine-minimum 15 px weer 11 px (K12b)', find: '--k-cap:clamp(15px,2.1vh,30px)', repl: '--k-cap:clamp(11px,2.1vh,30px)', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Halve It-doel zo groot dat de doelkaart zijn eigen tekst niet meer bevat', find: 'font-size:clamp(40px,min(64cqh,12vw),240px)!important', repl: 'font-size:clamp(40px,min(200cqh,12vw),240px)!important', only: 'core/spelschermen-4d3' },
  { name: '4D-3: Cricket-label (inline 14–16 px) weer klein', find: '#screen-cricket .cr-lbl[style*=\"14px\"],#screen-cricket .cr-lbl[style*=\"16px\"]{font-size:clamp(17px,2.6vh,42px)!important}', repl: '#screen-cricket .cr-lbl[style*=\"14px\"],#screen-cricket .cr-lbl[style*=\"16px\"]{font-size:11px!important}', only: 'core/spelschermen-4d3' },
  { name: '4D-3: grid-opstelling ook op de telefoon (media query te ruim)', find: '@media (orientation:landscape) and (min-width:1000px){\n  :root{--k-cap', repl: '@media (min-width:1px){\n  :root{--k-cap', only: 'core/spelschermen-4d3' },
  { name: '4D-4a: foutmelding weer in Tailwind-rood (wit 3,76)', find: 'error:\'var(--toast-danger-bg)\'', repl: 'error:\'rgba(239,68,68,.96)\'', only: 'core/status-4a' },
  { name: '4D-4a: foutmelding verliest zijn 96%-dekking (wordt 100%)', find: '--toast-danger-bg:rgba(179,38,30,.96)', repl: '--toast-danger-bg:rgba(179,38,30,1)', only: 'core/status-4a' },
  { name: '4D-4a: succesmelding weer in Tailwind-groen (wit 2,28)', find: 'success:\'var(--toast-success-bg)\'', repl: 'success:\'rgba(34,197,94,.96)\'', only: 'core/status-4a' },
  { name: '4D-4a: waarschuwing weer een amber vlak met witte tekst (K3: alleen tekst of rand)', find: 'warning:\'rgba(36,36,40,.93)\'', repl: 'warning:\'rgba(208,138,46,.96)\'', only: 'core/status-4a' },
  { name: '4D-4a: waarschuwing zonder amber rand', find: 'var ring=type===\'warning\'?', repl: 'var ring=type===\'nooit\'?', only: 'core/status-4a' },
  { name: '4D-4a: foutmelding gebruikt de bordkleur (K4 ≠ K5 niet meer gescheiden)', find: 'error:\'var(--toast-danger-bg)\'', repl: 'error:\'var(--board-red)\'', only: 'core/status-4a' },
  { name: '4D-4a: --danger-fill niet meer #B3261E', find: '--danger-fill:var(--red-700);', repl: '--danger-fill:var(--red-500);', only: 'core/status-4a' },
  { name: '4D-4a: badge-groen weer #16a34a (wit 3,30, C6)', find: 'return\'var(--board-green)\';          // outer bull', repl: 'return\'#16a34a\';          // outer bull', only: 'core/status-4a' },
  { name: '4D-4a: dartbordrood weer #cc2222', find: '--board-red:#D9232D;', repl: '--board-red:#cc2222;', only: 'core/status-4a' },
  { name: '4D-4a: --warning verandert mee naar amber (×180-kleur mag niet veranderen)', find: '--warning:var(--accent);', repl: '--warning:var(--amber-500);', only: 'core/status-4a' },
  { name: '4D-4a: Halve It-bullknop weer met letterlijk groen (tokens niet consequent)', find: 'font-weight:700;color:var(--board-green);cursor:pointer">Bull (25)', repl: 'font-weight:700;color:#1E7E34;cursor:pointer">Bull (25)', only: 'core/status-4a' },
];
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); let bad = 0;
for (const m of MUT) {
  if (!src.includes(m.find)) { console.log(`? ${m.name}: zoektekst niet gevonden (code veranderd?)`); bad++; continue; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dbt-mut-'));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|json|png|svg|ico)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
  fs.writeFileSync(path.join(tmp, 'index.html'), src.replace(m.find, m.repl));
  const r = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), '--only=' + m.only], { env: Object.assign({}, process.env, { ROOT: tmp }), encoding: 'utf8' });
  const caught = r.status !== 0; if (!caught) bad++;
  console.log(`${caught ? '✓ gevangen' : '✗ NIET gevangen'}  ${m.name}  (${m.only})`);
  fs.rmSync(tmp, { recursive: true, force: true });
}
// --visual: ook de visuele vergelijking een bewuste afwijking van 1 px laten vinden (REF=<map met faf50f0> nodig, ±2 min)
if (process.argv.includes('--visual')) {
  if (!process.env.REF) { console.log('? visueel: zet REF=<map met index.html van faf50f0>'); bad++; }
  else {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dbt-mut-'));
    for (const f of fs.readdirSync(ROOT)) if (/\.(js|json|png|svg|ico)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
    fs.writeFileSync(path.join(tmp, 'index.html'), src.replace('</head>', '<style>.home-quick-tile{padding-top:1px!important}</style></head>'));
    const r = spawnSync(process.execPath, [path.join(HERE, 'visual', 'compare.mjs'), '--only=home,x01-2sp'], { env: Object.assign({}, process.env, { ROOT: tmp }), encoding: 'utf8' });
    const caught = r.status === 1 && /VERSCHIL/.test(r.stdout) && /home\//.test(r.stdout) && !/x01-2sp\//.test(r.stdout.split('visueel:')[0]);
    if (!caught) bad++;
    console.log(`${caught ? '✓ gevangen' : '✗ NIET gevangen'}  visueel: 1 px extra ruimte op de snelstart-tegels (alleen home anders, x01 gelijk)`);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
console.log(`\nmutatie: ${bad ? 'GEZAKT' : 'GESLAAGD'}`); process.exit(bad ? 1 : 0);
