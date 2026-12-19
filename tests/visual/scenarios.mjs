// Inventaris van de schermen voor de visuele baseline. Elk scenario zet de app in een vaste toestand.
// land: ook liggend (kantinescherm) vastleggen. group: indeling in het rapport.
const P2 = "['Tom','Henk']", P4 = "['Tom','Henk','Imke','Jorn']";
const SUB = v => `document.getElementById('score-input').value='${v}';submitScore();`;
// Toernooiwedstrijden (stap 2 fase C) voor de scenario's geschiedenis-toernooi en statistieken-toernooi: alleen in het geheugen toegevoegd (geen opslag)
const TRN_INJECT = `(function(){var ds=function(a,t){return {avg3:a,avg1:Math.round(a/3*100)/100,turns:t,count180:1,count160:0,count140:0,count120:0,count100:0,count80:0,count60:0,count0:0,highTurn:140,highFinish:80,checkoutAttempts:4,checkoutHits:2,checkoutPct:50};};
var lg=function(n,w,st){return {legNum:n,winner:w,set:st,start:301,playerStats:{Tom:{avg:61.2,darts:15+n},Henk:{avg:52.4,darts:19}}};};
var base={date:'20-11-2026',won:true,darts:20,score:0,opponents:['Henk']};
var a=Object.assign({},base,{gid:'v1',ts:1763660000000,gameType:'501',trn:{fmt:'knockout',r:1,of:3},detailedStats:ds(60.4,20),legResult:'2–1',matchFormat:'Best of 3',matchRules:{v:1,legs:{fmt:'bestof',n:3},sets:null}});
var b=Object.assign({},base,{gid:'v2',ts:1763659000000,gameType:'301',won:false,trn:{fmt:'knockout',r:2,of:3},detailedStats:ds(48.2,24),setResult:'1–2',legResult:'5–6',matchFormat:'Sets FT2 · Legs FT2',matchRules:{v:1,legs:{fmt:'firstto',n:2},sets:{fmt:'firstto',n:2}},legBreakdown:[lg(1,'Tom',1),lg(2,'Tom',1),lg(3,'Henk',2),lg(4,'Henk',2),lg(5,'Henk',3),lg(6,'Tom',3)]});
var c=Object.assign({},base,{gid:'v3',ts:1763658000000,gameType:'trn-501',won:false,darts:22});
dbCache.Tom.gameHistory.unshift(a,b,c);})();`;
export const SCENARIOS = [
  // Start en navigatie
  { id: 'home', group: 'Start', label: 'Beginscherm met "Verder waar je was"', land: true, setup: `showScreen('screen-home');` },
  { id: 'home-leeg', group: 'Start', label: 'Beginscherm, nieuwe gebruiker (geen data)', empty: true, setup: `showScreen('screen-home');` },
  // Nieuw spel
  { id: 'setup-1-spelkeuze', group: 'Nieuw spel', label: 'Stap 1: spel kiezen', setup: `showScreen('screen-setup');goToSetupStep(1);` },
  { id: 'setup-2-x01', group: 'Nieuw spel', label: 'Stap 2: regels X01', setup: `showScreen('screen-setup');selectGame('x01');goToSetupStep(2);` },
  { id: 'setup-2-halveit', group: 'Nieuw spel', label: 'Stap 2: regels Halve It', setup: `showScreen('screen-setup');selectGame('halveit');goToSetupStep(2);` },
  { id: 'setup-2-randomco', group: 'Nieuw spel', label: 'Stap 2: regels Random Checkout', setup: `showScreen('screen-setup');selectGame('randomco');goToSetupStep(2);` },
  { id: 'setup-2-afgooien', group: 'Nieuw spel', label: 'Stap 2: regels Afgooien', setup: `showScreen('screen-setup');selectGame('afgooien');goToSetupStep(2);` },
  { id: 'setup-3-spelers', group: 'Nieuw spel', label: 'Stap 3: spelers en wie begint', setup: `showScreen('screen-setup');selectGame('x01');goToSetupStep(2);setupPlayers=${P2};goToSetupStep(3);` },
  // Spelschermen
  { id: 'x01-2sp', group: 'Spellen', label: '501, 2 spelers, uitgooi-route zichtbaar', land: true, setup: `launchGame('501',${P2},true,'firstto',3,1,501,0);${SUB(60)}state.scores=[121,140];state.currentPlayer=0;renderGame();` },
  { id: 'x01-4sp', group: 'Spellen', label: '501, 4 spelers (compact)', land: true, setup: `launchGame('501',${P4},true,'firstto',1,1,501,0);state.scores=[121,301,96,501];renderGame();` },
  { id: 'x01-teams', group: 'Spellen', label: '501, 2 tegen 2', setup: `_pendingTeams=[0,1,0,1];launchGame('501',${P4},false,'firstto',1,1,501,0);` },
  { id: 'x01-double-vraag', group: 'Spellen', label: '501: "Was het op een double?"', setup: `launchGame('501',${P2},true,'firstto',1,1,501,0);state.scores[0]=40;renderGame();${SUB(40)}` },
  { id: 'x01-dubbel-kiezen', group: 'Spellen', label: '501: welke dubbel', setup: `launchGame('501',${P2},true,'firstto',1,1,501,0);state.scores[0]=40;renderGame();${SUB(40)}document.querySelector('#dbl-yn-overlay .btn-primary').click();` },
  { id: 'x01-stats-blad', group: 'Spellen', label: '501: statistieken-onderblad', setup: `launchGame('501',${P2},true,'firstto',3,1,501,0);${SUB(100)}${SUB(45)}${SUB(60)}toggleX01Stats(true);` },
  { id: 'cricket', group: 'Spellen', label: 'Cricket', land: true, setup: `launchGame('cricket',${P2},true,'firstto',1,1,501,0);state.crMarks[0]=[3,2,1,0,0,0,0];state.crScores=[20,0];renderCricket();` },
  { id: 'atc', group: 'Spellen', label: 'Around the Clock', land: true, setup: `launchGame('atc',${P2},true,'firstto',1,1,501,0);` },
  { id: 'shanghai', group: 'Spellen', label: 'Shanghai, 4 spelers', land: true, setup: `launchGame('shanghai7',${P4},true,'firstto',1,1,501,0);` },
  { id: 'halveit', group: 'Spellen', label: 'Halve It', land: true, setup: `hiRandomOrder=false;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});launchGame('halveit',${P2},true,'firstto',1,1,501,0);` },
  { id: 'bobs27', group: 'Spellen', label: "Bob's 27", land: true, setup: `launchGame('bobs27',${P2},true,'firstto',1,1,501,0);` },
  { id: 'checkout121', group: 'Spellen', label: '121 Checkout', land: true, setup: `launchGame('checkout121',${P2},true,'firstto',1,1,501,0);` },
  { id: 'randomco', group: 'Spellen', label: 'Random Checkout, 3 spelers', land: true, setup: `rcoCount=10;rcoMode='default';rcoDarts=9;launchRandomCheckout(['Tom','Henk','Imke']);` },
  { id: 'eliminatie', group: 'Spellen', label: 'Eliminatie', land: true, setup: `eliDoubleOut=false;eliTarget=301;launchGame('eliminatie',${P2},true,'firstto',1,1,501,0);` },
  { id: 'afgooien-bull', group: 'Spellen', label: 'Afgooien: bullronde', setup: `afgAssign='manual';afgTeams=0;afgLives=3;launchGame('afgooien',${P2},true,'firstto',1,1,501,0);` },
  { id: 'afgooien', group: 'Spellen', label: 'Afgooien: spel', land: true, setup: `afgAssign='random';afgTeams=0;afgLives=3;launchGame('afgooien',['Tom','Henk','Imke'],true,'firstto',1,1,501,0);closeGameSheet();` },
  { id: 'afgooien-nummers', group: 'Spellen', label: 'Afgooien: "Jullie nummers" bij de start', setup: `afgAssign='random';afgTeams=0;afgLives=3;launchGame('afgooien',['Tom','Henk','Imke'],true,'firstto',1,1,501,0);` },
  { id: 'potje-afronden', group: 'Spellen', label: '"Potje afronden?"', setup: `launchGame('atc',${P2},true,'firstto',1,1,501,0);state.atcTarget[0]=atcMaxTarget();renderATC();atcHitMult(1);` },
  // Uitslag
  { id: 'winst', group: 'Uitslag', label: 'Winstscherm 501', land: true, setup: `launchGame('501',${P2},false,'firstto',1,1,501,0);state.scores[0]=40;renderGame();${SUB(40)}document.getElementById('fin-ok').click();` },
  { id: 'verlies-solo', group: 'Uitslag', label: "Verliesscherm (Bob's 27 solo uit)", setup: `bobStopNeg=true;launchGame('bobs27',['Tom'],true,'firstto',1,1,501,0);for(var i=0;i<8&&_curScreen!=='screen-win';i++){if(document.getElementById('fin-ok')){document.getElementById('fin-ok').click();break;}bobThrow(0);}` },
  { id: 'rematch', group: 'Uitslag', label: 'Rematch: wie begint', setup: `launchGame('501',${P2},false,'firstto',1,1,501,0);state.scores[0]=40;renderGame();${SUB(40)}document.getElementById('fin-ok').click();rematch();` },
  // Geschiedenis, statistieken, ranglijst
  { id: 'geschiedenis', group: 'Overzichten', label: 'Geschiedenis', setup: `historySelectedPlayer='Tom';showScreen('screen-history');` },
  { id: 'geschiedenis-detail', group: 'Overzichten', label: 'Geschiedenis: potje open met legtabel', setup: `historySelectedPlayer='Tom';showScreen('screen-history');var el=[...document.querySelectorAll('#history-content [onclick^="toggleHistoryDetail"]')].find(function(x){return /501/.test(x.innerText);});if(el)el.click();` },
  { id: 'statistieken', group: 'Overzichten', label: 'Statistieken: Tom, alle spellen', setup: `statsSelectedPlayer='Tom';showScreen('screen-stats');` },
  { id: 'statistieken-x01', group: 'Overzichten', label: 'Statistieken: Tom, filter 501', setup: `statsSelectedPlayer='Tom';statsGameFilter.Tom='501';showScreen('screen-stats');` },
  { id: 'ranglijst', group: 'Overzichten', label: 'Ranglijst: winst', land: true, setup: `showScreen('screen-leaderboard');renderLeaderboard('wins');` },
  // Instellingen
  { id: 'instellingen', group: 'Instellingen', label: 'Instellingen-menu', setup: `showScreen('screen-settings');` },
  { id: 'inst-account', group: 'Instellingen', label: 'Account (niet ingelogd)', setup: `showScreen('screen-settings');stOpen('account');` },
  { id: 'inst-vrienden', group: 'Instellingen', label: 'Vrienden (niet ingelogd)', setup: `showScreen('screen-settings');stOpen('friends');` },
  { id: 'inst-account-ingelogd', group: 'Instellingen', label: 'Account (ingelogd als tom)', user: { uid: 'uT', email: 'tom@dartsbytom.app' }, fb: { 'users/uT': { username: 'tom', player: 'Tom' } }, setup: `showScreen('screen-settings');stOpen('account');` },
  { id: 'inst-vrienden-ingelogd', group: 'Instellingen', label: 'Vrienden (ingelogd, 2 vrienden)', user: { uid: 'uT', email: 'tom@dartsbytom.app' }, fb: { 'users/uT': { username: 'tom', player: 'Tom' }, 'users/uT/friends/uH': { username: 'henk', since: 1763500000000 }, 'users/uT/friends/uI': { username: 'imke', since: 1763500000000 }, 'users/uH/public/stats': { player: 'Henk' } }, ls: { darts_friend_links: JSON.stringify({ Henk: { uid: 'uH', username: 'henk' } }) }, setup: `showScreen('screen-settings');stOpen('friends');` },
  { id: 'inst-spelers', group: 'Instellingen', label: 'Spelers', setup: `showScreen('screen-settings');stOpen('players');` },
  { id: 'inst-spel', group: 'Instellingen', label: 'Spel (omroeper, geluid)', setup: `showScreen('screen-settings');stOpen('game');` },
  { id: 'inst-weergave', group: 'Instellingen', label: 'Weergave', setup: `showScreen('screen-settings');stOpen('appearance');` },
  { id: 'inst-gegevens', group: 'Instellingen', label: 'Gegevens met foutlog en synchronisatieproblemen', errlog: true, setup: `_compatNote('Back-up','Gast','geen geldige spelergegevens');showScreen('screen-settings');stOpen('data');` },
  // Toernooi
  { id: 'toernooi-setup', group: 'Toernooi', label: 'Toernooi opzetten', setup: `showScreen('screen-trn-setup');` },
  { id: 'toernooi-overzicht', group: 'Toernooi', label: 'Toernooi: overzicht round robin', land: true, setup: `trnPlayers=${P4};trnFormat='roundrobin';trnBO=3;trnDoubleOut=true;trnGame=501;startTournament();` },
  { id: 'toernooi-stand', group: 'Toernooi', label: 'Toernooi: stand', setup: `trnPlayers=${P4};trnFormat='roundrobin';trnBO=3;trnDoubleOut=true;trnGame=501;startTournament();showScreen('screen-trn-standings');renderStandings();` },
  // Aanvullende toestanden (fase 4C-0, alleen toegevoegd: de 46 scenario's hierboven zijn ongewijzigd)
  { id: 'bevestig-stop', group: 'Toestanden', label: 'Stop tijdens een potje: bevestigvenster', land: true, setup: `launchGame('501',${P2},true,'firstto',3,1,501,0);confirmEndGame();` },
  { id: 'hervatten', group: 'Toestanden', label: '"Potje hervatten?" na herstart', setup: `launchGame('501',${P2},true,'firstto',3,1,501,0);state.scores=[121,140];renderGame();_liveSaveNow();var __s=localStorage.getItem(LIVE_KEY);showScreen('screen-home');localStorage.setItem(LIVE_KEY,__s);_liveOffer();` },
  { id: 'toernooi-wie-begint', group: 'Toestanden', label: 'Toernooi: wie begint (munt)', land: true, setup: `trnPlayers=${P4};trnFormat='roundrobin';trnBO=3;trnDoubleOut=true;trnGame=501;startTournament();[...document.querySelectorAll('#screen-trn-overview button')].find(b=>/Speel leg/.test(b.textContent)).click();` },
  { id: 'update-banner', group: 'Toestanden', label: 'Melding nieuwe versie op het beginscherm', setup: `showScreen('screen-home');_updAvail=9999;_updSetUI();` },
  { id: 'ios-uitleg', group: 'Toestanden', label: 'Uitleg "Zet op beginscherm" (iPhone)', setup: `showScreen('screen-home');document.getElementById('ios-install-modal').classList.add('show');` },
  { id: 'randomco-uitgegooid', group: 'Toestanden', label: 'Random Checkout: "Uitgegooid?"', setup: `rcoCount=10;rcoMode='default';rcoDarts=9;launchRandomCheckout(['Tom','Henk','Imke']);rcoScore(rco.rest);` },
  { id: 'halveit-rondes', group: 'Toestanden', label: 'Halve It: rondes-onderblad tijdens het spel', setup: `hiRandomOrder=false;hiSequence=DEFAULT_SEQ.map(function(s){return Object.assign({},s);});launchGame('halveit',${P2},true,'firstto',1,1,501,0);gameBarInfo();` },
  { id: 'eindstand-corrigeren', group: 'Toestanden', label: 'Geschiedenis: "Eindstand corrigeren" (formulier)', setup: `historySelectedPlayer='Tom';showScreen('screen-history');var __g=getDB().Tom.gameHistory.find(function(e){return e.gameType==='cricket'});ecOpen('Tom',_mkey(__g));` },
  { id: 'rondes-corrigeren', group: 'Toestanden', label: 'Geschiedenis: "Rondes corrigeren" Halve It (formulier)', setup: `historySelectedPlayer='Tom';showScreen('screen-history');var __g=getDB().Tom.gameHistory.find(function(e){return e.gameType==='halveit'&&e.hiRoundHistory});hiCorrectOpen('Tom',_mkey(__g));` },
  // 4D-K2 (aanvulling): bewijs voor --seq-item-bg (sleepkaarten) en de Halve It-volgorde-editor
  { id: 'afgooien-volgorde', group: 'Toestanden', label: 'Afgooien: "Volgorde bepalen" (sleepkaarten bij gelijkspel)', setup: `afgAssign='manual';afgTeams=0;afgLives=3;launchGame('afgooien',['Tom','Henk','Imke'],true,'firstto',1,1,501,0);_afg.bullHits={Tom:{type:'num',val:20},Henk:{type:'miss'},Imke:{type:'num',val:5}};afgooienStartGame();` },
  { id: 'setup-2-halveit-eigen', group: 'Toestanden', label: 'Stap 2: Halve It, eigen volgorde (editor)', setup: `showScreen('screen-setup');selectGame('halveit');goToSetupStep(2);hiOwnSeq=null;setHiMode('own');hiSequence=[{type:'num',val:20,label:'20'},{type:'spec_double',val:16,label:'D16'},{type:'num',val:19,label:'19'},{type:'spec_treble',val:18,label:'T18'},{type:'bull',val:25,label:'Bull'}];_hiMarkOwn();` },
  { id: 'setup-2-x01-sets', group: 'Toestanden', label: 'Stap 2: X01 met sets aan (Sets BO3 · Legs FT2, afgeleide regels)', setup: `showScreen('screen-setup');selectGame('x01');goToSetupStep(2);mmSetFmt('sets','bestof');mmSetN('sets',3);` },
  { id: 'toernooi-setup-2', group: 'Toestanden', label: 'Toernooi stap 2: regels per ronde (17 deelnemers, vier blokken, finale met sets)', setup: `showScreen('screen-trn-setup');renderTrnSetup();trnPlayers=Array.from({length:17},function(_,i){return 'P'+(i+1)});goToTrnStep(2);trnBlkFmt('sf','sets','firstto');trnBlkFmt('final','sets','bestof');` },
  { id: 'toernooi-setup-3', group: 'Toestanden', label: 'Toernooi stap 3: deelnemers met samenvatting Wedstrijdregels', setup: `showScreen('screen-trn-setup');renderTrnSetup();trnPlayers=Array.from({length:17},function(_,i){return 'P'+(i+1)});goToTrnStep(2);trnBlkFmt('sf','sets','firstto');trnBlkFmt('final','sets','bestof');goToTrnStep(3);` },
  { id: 'geschiedenis-toernooi', group: 'Overzichten', label: 'Geschiedenis: filter Toernooi (nieuw met ronde, setwedstrijd met Set · Leg, oud)', setup: TRN_INJECT + `historySelectedPlayer='Tom';_histFilter='toernooi';showScreen('screen-history');var el=[...document.querySelectorAll('#history-content [onclick^="toggleHistoryDetail"]')][1];if(el)el.click();` },
  { id: 'statistieken-toernooi', group: 'Overzichten', label: 'Statistieken: Tom, chip Toernooi met blok', setup: TRN_INJECT + `statsSelectedPlayer='Tom';statsGameFilter.Tom='toernooi';showScreen('screen-stats');` },
];
export const PHONES = [[375, 667, 'se'], [390, 844, 'mobiel'], [430, 932, 'groot']];
export const LANDS = [[1280, 800, 'kantine-1280'], [1920, 1080, 'kantine-1920']];
// Fase 4C-0 (aanvullend): tablet staand/liggend en een smalle Android-telefoon. Zie DEKKING hieronder voor wat waar draait.
export const TABLETS = [[768, 1024, 'tablet-staand'], [1024, 768, 'tablet-liggend']];
export const NARROW = [[360, 640, 'android-360']];

// ═══ Dekking (fase 4C-0) ═══
// EXPECT: waar elk scenario moet landen (scherm, instellingenpagina, zichtbare overlays). tests/core/tap-390.mjs controleert
// dit bij elke run; tests/core/coverage.mjs controleert dat elk scherm, elke instellingenpagina en elke overlay van de app
// door minstens één scenario gedekt wordt, of hieronder met reden is uitgezonderd.
export const EXPECT = {
  'home': ['screen-home'], 'home-leeg': ['screen-home'],
  'setup-1-spelkeuze': ['screen-setup'], 'setup-2-x01': ['screen-setup'], 'setup-2-halveit': ['screen-setup'], 'setup-2-randomco': ['screen-setup'], 'setup-2-afgooien': ['screen-setup'], 'setup-3-spelers': ['screen-setup'],
  'x01-2sp': ['screen-game'], 'x01-4sp': ['screen-game'], 'x01-teams': ['screen-game'], 'x01-double-vraag': ['screen-game', '', ['dubbel-ja-nee']], 'x01-dubbel-kiezen': ['screen-game', '', ['welke-dubbel']], 'x01-stats-blad': ['screen-game', '', ['x01-stats']],
  'cricket': ['screen-cricket'], 'atc': ['screen-atc'], 'shanghai': ['screen-shanghai'], 'halveit': ['screen-halveit'], 'bobs27': ['screen-bobs27'], 'checkout121': ['screen-checkout121'], 'randomco': ['screen-randomco'], 'eliminatie': ['screen-eliminatie'],
  'afgooien-bull': ['screen-afgooien-bull'], 'afgooien': ['screen-afgooien'], 'afgooien-nummers': ['screen-afgooien', '', ['sheet:Jullie nummers']], 'potje-afronden': ['screen-atc', '', ['bevestig']],
  'winst': ['screen-win'], 'verlies-solo': ['screen-win'], 'rematch': ['screen-win'],
  'geschiedenis': ['screen-history'], 'geschiedenis-detail': ['screen-history'], 'statistieken': ['screen-stats'], 'statistieken-x01': ['screen-stats'], 'geschiedenis-toernooi': ['screen-history'], 'statistieken-toernooi': ['screen-stats'], 'ranglijst': ['screen-leaderboard'],
  'instellingen': ['screen-settings'], 'inst-account': ['screen-settings', 'account'], 'inst-vrienden': ['screen-settings', 'friends'], 'inst-account-ingelogd': ['screen-settings', 'account'], 'inst-vrienden-ingelogd': ['screen-settings', 'friends'], 'inst-spelers': ['screen-settings', 'players'], 'inst-spel': ['screen-settings', 'game'], 'inst-weergave': ['screen-settings', 'appearance'], 'inst-gegevens': ['screen-settings', 'data'],
  'toernooi-setup': ['screen-trn-setup'], 'toernooi-overzicht': ['screen-trn-overview'], 'toernooi-stand': ['screen-trn-standings'],
  'bevestig-stop': ['screen-game', '', ['bevestig']], 'hervatten': ['screen-home', '', ['sheet:Potje hervatten?']], 'toernooi-wie-begint': ['screen-trn-overview', '', ['toernooi-start']], 'update-banner': ['screen-home', '', ['update-banner']], 'ios-uitleg': ['screen-home', '', ['ios-uitleg']],
  'randomco-uitgegooid': ['screen-randomco', '', ['sheet:Uitgegooid?']], 'halveit-rondes': ['screen-halveit', '', ['sheet:Rondes']], 'eindstand-corrigeren': ['screen-history', '', ['sheet:Eindstand corrigeren']], 'rondes-corrigeren': ['screen-history', '', ['sheet:Rondes corrigeren']],
  'afgooien-volgorde': ['screen-afgooien-bull'], 'setup-2-halveit-eigen': ['screen-setup'], 'setup-2-x01-sets': ['screen-setup'],
  'toernooi-setup-2': ['screen-trn-setup'], 'toernooi-setup-3': ['screen-trn-setup'],
};
// Overlays van de app (selector) en wat er bewust niet als eigen scenario in staat, met reden.
export const OVERLAYS = { 'sheet': '#game-sheet', 'bevestig': '.ask-ov', 'dubbel-ja-nee': '#dbl-yn-overlay', 'welke-dubbel': '#double-modal', 'toernooi-start': '#trn-start-modal', 'update-banner': '#upd-banner', 'ios-uitleg': '#ios-install-modal', 'x01-stats': '#x01-stats-sheet', 'groep': '#group-modal', 'laden': '#fb-loading', 'install-banner': '#install-banner' };
export const OVERLAY_EXEMPT = {
  'groep': 'groepscode-venster: groups staat sinds 21-11 dicht, wordt in fase 6 verwijderd',
  'laden': 'laadscherm bij Firebase-verbinding: kortstondig, niet deterministisch vast te leggen',
  'install-banner': 'Android-installatiebanner: verschijnt alleen na beforeinstallprompt van Chrome; zelfde opmaak als update-banner',
};
// Onderbladen (openGameSheet) zijn één component. Gedekt: Jullie nummers, Potje hervatten?, Uitgegooid?, Rondes,
// Eindstand corrigeren, Rondes corrigeren. De overige (tekst + knoppen in hetzelfde blad) staan hier met reden.
export const SHEETS_EXEMPT = {
  'Aantal levens': 'keuzeknoppen, zelfde opmaak als Jullie nummers', 'App downloaden': 'tekst + knoppen', 'Eerdere potjes meesturen?': 'vraag + 2 knoppen (vrienden, alleen ingelogd)',
  'Herstellen uit back-up': 'vraag + knoppen (account)', 'Herstellen': 'vraag + knoppen (account)', 'Is dit dezelfde ': 'vraag + knoppen (vrienden koppelen)', 'Jouw uitnodigingslink': 'tekst + kopieerknop',
  'Pogingen': 'lijst, zelfde opmaak als Rondes', 'Samenvoegen': 'keuzelijst spelers', 'Spelers': 'keuzelijst spelers', 'Toernooi hervatten?': 'zelfde opmaak als Potje hervatten?', 'Uitloggen?': 'vraag + 2 knoppen',
  'Uitnodiging van ': 'vraag + 2 knoppen (vrienden)', 'Vriend verwijderen?': 'vraag + 2 knoppen', 'Welke speler ben jij?': 'keuzelijst spelers (account)', 'Wie begint de rematch?': 'gedekt via scenario rematch (zelfde keuze op het winstscherm)',
  'Wie wil je delen met de groep?': 'groepscode, verdwijnt in fase 6',
};
// Matrix (zie shoot.mjs matrix()): waarom deze dimensies.
export const DEKKING = {
  telefoons: '375×667, 390×844, 430×932 × NL/EN × licht/donker: elk scenario (taal bepaalt tekstlengte, dus EN op smal)',
  liggend: '1280×800, 1920×1080 × NL/EN × licht/donker: scenario\'s met land:true (spelschermen en hoofdoverzichten)',
  tablet: '768×1024, 1024×768 × NL × licht/donker: elk scenario (breed genoeg dat EN geen andere afbreking geeft)',
  smal: '360×640 × NL × licht/donker: elk scenario (gangbare Android-maat)',
  automatisch: 'systeemthema zonder keuze in de app (donker en licht) op 390×844 NL voor elk scenario, plus donker op 1920×1080 voor land:true',
};
