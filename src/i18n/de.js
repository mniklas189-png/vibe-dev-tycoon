// All German UI text. For English: copy this file, translate it, and switch the import in ui/text.js.
// Assistant names never appear here, they come from config/assistants.js.

import { ideas } from './ideas.de.js';

const nf = (digits) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const whole = nf(0);
const one = nf(1);
const two = nf(2);
const minus = (s) => s.replace('-', '−');

export const fmt = {
  int: (v) => minus(whole.format(Math.round(v) || 0)),
  dec: (v) => minus(one.format(Math.abs(v) < 0.05 ? 0 : v)),
  factor: (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(v),
  points: (v) => (Number.isInteger(v) ? whole.format(v) : one.format(v)),
  money(v) {
    if (Math.abs(v) < 0.005) return '0\u00a0$'; // no "−0 $"
    const a = Math.abs(v);
    if (a >= 1e6) return `${minus(two.format(v / 1e6))}\u00a0Mio.\u00a0$`;
    return `${minus((a < 100 && !Number.isInteger(v) ? two : whole).format(v))}\u00a0$`;
  },
  signedMoney: (v) => (v > 0 ? '+' : '') + fmt.money(v),
  signed: (v) => (v > 0.05 ? '+' : '') + fmt.dec(v),
  percent: (v) => `${fmt.int(v * 100)}\u00a0%`,
  trend: (v) => `${fmt.signed(v)} % pro Tag`,
  span: ([a, b], unit = '') => [a, b].map((v) => `${v > 0 ? '+' : ''}${fmt.int(v)}`).join(' bis ') + unit,
  range: ([a, b], sign = '') => `${sign}${fmt.int(a)} bis ${sign}${fmt.int(b)}`,
  inDays: (n) => (n === 1 ? '1 Tag' : `${whole.format(n)} Tagen`),
  days: (n) => (n === 1 ? '1 Tag' : `${whole.format(n)} Tage`),
  pts: (n) => (n === 1 ? '1 Punkt' : `${fmt.points(n)} Punkte`),
};

const genres = {
  puzzle: { name: 'Puzzle', blurb: 'Kleines Publikum, das ewig bleibt.' },
  roguelike: { name: 'Roguelike', blurb: 'Solide in allem. Sterben gehört dazu.' },
  party: { name: 'Partyspiel', blurb: 'Viele Spieler, wenig Geld pro Kopf, schnell vergessen.' },
  simulation: { name: 'Simulation', blurb: 'Wenige Spieler, die gern bezahlen.' },
  horror: { name: 'Horror', blurb: 'Alle schreien zum Start. Dann kennen sie das Ende.' },
  racing: { name: 'Rennspiel', blurb: 'Schneller Start, breite Masse, spürbarer Verschleiß.' },
  strategy: { name: 'Strategie', blurb: 'Kleine Runde. Zahlt gut und spielt jahrelang dieselbe Partie.' },
  rpg: { name: 'Rollenspiel', blurb: 'Treue Fans mit Geld und einer Liste von Wünschen.' },
};

const tiers = { free: 'Free', plus: 'Plus', pro: 'Pro', studio: 'Studio-Vertrag' };

const updates = {
  hotfix: { name: 'Hotfix', blurb: 'Repariert Kleinkram und Laune.' },
  content: { name: 'Content-Update', blurb: 'Neue Inhalte, neue Spieler.' },
  major: { name: 'Major-Update', blurb: 'Großer Wurf. Setzt die Alterung zurück.' },
};

const regressions = {
  controller: 'Controller-Support', typo: 'Schriftart im Menü', volume: 'Lautstärkeregler',
  crashAlt: 'Alt-Tab ohne Absturz', achievements: 'Erfolge', physics: 'Sprungphysik',
  memory: 'Speicherverbrauch', translation: 'Übersetzungen', shop: 'Shop', savegames: 'Spielstände',
  multiplayer: 'Mehrspielermodus', framerate: 'Bildrate', tutorial: 'Tutorial',
};
// What players report once it is really broken.
const broken = {
  controller: 'Der Controller steuert jetzt nur noch das Menü. Rückwärts.',
  typo: 'Das Menü spricht jetzt fließend Wingdings.',
  volume: 'Es gibt zwei Lautstärken: stumm und Flughafen.',
  crashAlt: 'Alt-Tab beendet das Spiel. Und manchmal den Browser.',
  achievements: 'Alle haben „Spiel durchgespielt“. Beim Start.',
  physics: 'Springen klappt. Landen ist jetzt optional.',
  memory: 'Das Spiel belegt 31 GB. Für das Logo.',
  translation: '„Speichern“ heißt jetzt „Verlassen“.',
  shop: 'Der Shop verschenkt alles. Außer dem Umsatz.',
  savegames: 'Spielstände von gestern sind jetzt philosophische Fragen.',
  multiplayer: 'Mehrspieler läuft. Jeder für sich.',
  framerate: 'Neun Bilder pro Sekunde. Kinoreif, sagt niemand.',
  tutorial: 'Das Tutorial endet nicht mehr.',
};

const roles = {
  dev: { name: 'Entwicklung' }, design: { name: 'Design' }, test: { name: 'Qualitätstest' }, market: { name: 'Marketing' },
};
const offices = { room: 'Dein Zimmer', yard: 'Hinterhofbüro', loft: 'Loft', house: 'Eigenes Studiohaus' };
const engineParts = { tempo: 'Bautempo', tests: 'Testautomat', graphics: 'Grafik', live: 'Live-Dienst' };

const buyers = {
  kaufrausch: 'Kaufrausch Interactive', onkel: 'Onkel Horst Beteiligungen', pixelgrab: 'Pixelgrab GmbH',
  hedge: 'Heckenschnitt Capital', rentner: 'Zwei Rentner mit Bitcoin',
};

const promises = {
  small: { name: 'Fotomodus', blurb: 'Klingt nach einem Nachmittag. Klingt immer danach.' },
  medium: { name: 'Koop-Modus', blurb: '„Ist doch nur ein zweiter Spieler.“' },
  big: { name: 'Offene Welt', blurb: 'Du hast das wirklich in den Devlog geschrieben.' },
};

// core and casual: who they are and what they want
const topics = {
  movement: { title: 'Steuerung', core: ['Speedrunner', 'Präzise Sprünge. Kein Pixel Gnade.'], casual: ['Gelegenheitsspieler', 'Mehr Checkpoints. Wir haben auch Kinder.'] },
  difficulty: { title: 'Schwierigkeit', core: ['Hartgesottene', 'Der Endboss ist zu nett. Er hat sich entschuldigt.'], casual: ['Feierabendspieler', 'Der Endboss soll sich weiter entschuldigen.'] },
  weapon: { title: 'Lieblingswaffe', core: ['Turnierspieler', 'Der Löffel ist zu stark. Bitte abschwächen.'], casual: ['Löffel-Fans', 'Finger weg vom Löffel.'] },
  skip: { title: 'Zwischensequenzen', core: ['Dialogleser', 'Wer überspringt, hat das Spiel nicht verdient.'], casual: ['Ungeduldige', 'Überspringen-Knopf. Jetzt. Nein, jetzt.'] },
  grind: { title: 'Sammelei', core: ['Sammler', '400 Pilze sind angemessen. 500 wären besser.'], casual: ['Berufstätige', 'Niemand hat Zeit für 400 Pilze.'] },
  interface: { title: 'Menüs', core: ['Statistik-Freunde', 'Zeigt uns alle 60 Werte. Gleichzeitig.'], casual: ['Neulinge', 'Ein Knopf, auf dem „Spielen“ steht. Bitte.'] },
  timer: { title: 'Zeitlimit', core: ['Rekordjäger', 'Ohne Zeitlimit ist das ein Bildschirmschoner.'], casual: ['Entdecker', 'Wir wollten uns nur die Blumen ansehen.'] },
};

const trophies = {
  firstRelease: ['Es lebt', 'Erstes Spiel veröffentlicht.'],
  allGenres: ['Kann ja jeder', 'In jedem Genre etwas veröffentlicht.'],
  fullHouse: ['Volles Regal', 'Fünf Spiele gleichzeitig live.'],
  bigCrowd: ['Der Server schwitzt', '500 Spieler in einem Spiel.'],
  firstSale: ['Loslassen', 'Erstes Spiel verkauft.'],
  bigSale: ['Notartermin', 'Ein Spiel für mindestens 1.000 $ verkauft.'],
  gambler: ['Läuft bei mir', 'Update mit mindestens 45 % Risiko direkt veröffentlicht. Es hielt.'],
  missedBug: ['Tester des Monats', 'Die Beta fand nichts. Die Spieler schon.'],
  rollback: ['War nie passiert', 'Erster Rollback.'],
  keptBig: ['Tatsächlich offen', 'Eine offene Welt versprochen und geliefert.'],
  cutPromise: ['Kommt per Patch', 'Ein Versprechen gestrichen.'],
  peacemaker: ['Forenfrieden', 'Beiden Spielergruppen etwas recht gemacht.'],
  comeback: ['Dispo-Held', 'Aus dem Minus zurückgekommen.'],
  haggler: ['Basarmeister', 'Mindestens 20 % herausgehandelt.'],
  firstBuy: ['Gebraucht wie neu', 'Erstes Spiel auf dem Marktplatz gekauft.'],
  flip: ['Durchlauferhitzer', 'Ein gekauftes Spiel mit Gewinn weiterverkauft.'],
  sequel: ['Teil 2: Jetzt mit Teil 2', 'Eine Fortsetzung veröffentlicht.'],
  betterSequel: ['Besser als das Buch', 'Eine Fortsetzung, die mindestens so gut ist wie erwartet.'],
  scoop: ['Erster!', 'Kurz vor einem Konkurrenz-Hit im selben Genre veröffentlicht.'],
  cleanCut: ['Ruhige Hand', 'Beim Feinschliff alle drei Schnitte getroffen.'],
  exterminator: ['Kammerjäger', '25 Bugs auf dem Schreibtisch erwischt.'],
  fortune: ['Ein Vermögen', '100.000 $ in der Kasse.'],
  firstHire: ['Nicht mehr allein', 'Jemanden eingestellt.'],
  fullTeam: ['Mannschaftsfoto', 'Fünf Leute im Team.'],
  bugFree: ['Null Bugs', 'Ein Spiel mit mindestens 18 Punkten ganz ohne Bugs veröffentlicht.'],
  engine: ['Eigenbau', 'Zehn Stufen in die eigene Engine gesteckt.'],
  bigGame: ['Großes Kino', 'Eine Großproduktion veröffentlicht.'],
  gala: ['Danke an alle', 'Die Preisverleihung gewonnen.'],
};

export const t = {
  locale: 'de',
  title: 'Vibe Dev Tycoon',
  ideas, genres, tiers, updates, regressions, broken, buyers, promises, topics, trophies,

  fashion: {
    paper: 'Branchenblatt', title: (g) => `${g} ist angesagt`,
    text: (bonus) => `Wer jetzt so etwas veröffentlicht, startet mit +${bonus}\u00a0% Spielern.`,
    tag: (bonus) => `Angesagt: +${bonus}\u00a0% zum Start`, project: (bonus, d) => `Trifft den Trend: +${bonus}\u00a0% Spieler beim Release, noch ${fmt.days(d)}.`,
  },

  nav: { label: 'Direkt zu', market: (n) => `Marktplatz (${n})`, marketClosed: 'Marktplatz', challenge: 'Tages-Challenge', studio: 'Zurück zum Studio' },

  sequel: {
    plan: (part) => `Teil ${part} planen`, title: (name) => `Fortsetzung zu „${name}“`, stamp: (part) => `Teil ${part}`,
    intro: 'Die Fans sind vom ersten Tag an dabei. Und sie vergleichen.',
    fans: 'Fans zum Start', fansValue: (w) => `+${w}\u00a0% Spieler`, fansNote: (max) => `Die Fans werden mehr mit guten Reviews und mit jedem Tag am Markt, bis Tag ${max}. Beim Projektstart wird gezählt.`,
    moves: 'Wandern beim Release mit', movesValue: (share, n) => `${fmt.percent(share)} der Spieler, jetzt ${fmt.int(n)}`,
    expected: 'Fans erwarten', expectedValue: (q, p) => `Qualität ${q}, also etwa ${fmt.pts(p)}`,
    missed: (max) => `Wird Teil 2 schlechter, kostet das bis zu ${max} Reviews. Wird er besser, gibt es welche dazu.`,
    rights: 'Verkaufst du vorher einen Teil der Reihe, ist das Recht auf Fortsetzungen weg.',
    status: (of, fans, q) => `Fortsetzung zu „${of}“: +${fans}\u00a0% Spieler, erwartet wird Qualität ${q}.`,
    sale: 'Mit dem Spiel verkaufst du auch das Recht auf weitere Fortsetzungen.', saleProject: (name) => `„${name}“ in Arbeit verliert dann seine Fans und wird ein ganz normales Spiel.`,
  },

  rival: {
    paper: 'Konkurrenz', title: (name) => `${name} kommt`, titleOut: (name) => `${name} ist da`,
    text: (studio, genre, flop) => `${studio} kündigt an: ${genre}. Floppt zu ${fmt.percent(flop)}.`,
    effect: (genre, [a, b], cut, days) => `Wenn nicht: Deine Spiele im Genre ${genre} verlieren ${a} bis ${b}\u00a0% Spieler. Neue starten ${days} Tage lang mit −${cut}\u00a0%.`,
    safe: (d) => `Verschont bleibt, was in den letzten ${d} Tagen davor neu war oder ein heiles Update bekam.`,
    affected: (names) => `Bei dir: ${names}.`, none: 'Du hast gerade nichts in diesem Genre.',
    textOut: (genre, cut) => `Alle spielen das. Neue Spiele im Genre ${genre} starten mit −${cut}\u00a0% Spielern.`,
    tag: (d) => `Konkurrenz in ${fmt.inDays(d)}`, tagOut: (cut) => `Überlaufen: −${cut}\u00a0% zum Start`,
    project: (d) => `Konkurrenz im selben Genre in ${fmt.inDays(d)}.`, projectOut: (cut, d) => `Genre überlaufen: −${cut}\u00a0% Spieler beim Release, noch ${fmt.days(d)}.`,
  },

  challenge: {
    title: 'Tages-Challenge', date: (iso) => iso.split('-').reverse().join('.'),
    card: (days) => `Heute für alle derselbe Start. Du hast ${days} Tage.`,
    open: 'Zur Challenge', first: (v) => `Dein erster Versuch heute: ${fmt.money(v)}`, best: (v) => `Dein bester heute: ${fmt.money(v)}`,
    intro: (n) => `Du startest mit ${fmt.money(n.cash)}, vollen KI-Punkten und Tarif ${tiers[n.tier]}. Wer nach ${n.days} Spieltagen am meisten in der Kasse hat, gewinnt. Bei normaler Geschwindigkeit dauert das etwa ${n.minutes} Minuten.`,
    same: 'Trends, Konkurrenz-Releases und Bugs kommen heute bei allen am selben Tag. Alles andere hängt davon ab, was du tust.',
    safe: 'Dein Studio ist davon getrennt. Es verdient so lange weiter, als wärst du kurz weg.',
    clock: 'Die Challenge selbst steht still, solange du nicht hinschaust.',
    start: 'Challenge starten', again: (n) => `Versuch ${n} starten`, resume: (d, days) => `Weiterspielen (Tag ${d} von ${days})`, abandon: 'Ein neuer Versuch bricht den laufenden ab.',
    attempts: 'Versuche', firstLabel: 'Erster Versuch', bestLabel: 'Bester Versuch', unfinished: 'abgebrochen', running: 'läuft noch',
    banner: (date, left) => `Challenge vom ${date}: ${left === 1 ? 'letzter Tag' : `noch ${left} Tage`}`, bannerNote: 'Es zählt nur die Kasse am Ende.',
    day: (d, days) => `Tag ${d}/${days}`,
    done: (v) => `${fmt.money(v)} nach dem letzten Tag`, broke: 'Pleite vor dem Ziel',
    doneText: ['Die Miete hätte ein paar Wochen gereicht.', 'Solide. Das Finanzamt nickt.', 'Stark. Zeig das jemandem.'],
    attempt: 'Versuch', share: 'Zum Verschicken', copy: 'Ergebnis kopieren', copied: 'Kopiert.', copyFailed: 'Kopieren geht hier nicht. Der Text ist markiert, kopiere ihn von Hand.',
    text: (n) => `Vibe Dev Tycoon, Tages-Challenge vom ${n.date}\n${n.bankrupt ? 'Pleite' : fmt.money(n.score)} nach ${n.day === 1 ? '1 Tag' : `${n.day} Tagen`} (Versuch ${n.attempt})\n${n.released === 1 ? '1 Spiel' : `${n.released} Spiele`} veröffentlicht, ${n.sold} verkauft\n${n.url}`,
  },

  promise: {
    make: 'Im Devlog versprechen', title: (name) => `Devlog zu „${name}“`,
    intro: 'Ein Versprechen bringt Wunschlisten, also mehr Spieler zum Start. Den Aufwand kennt man erst, wenn es fertig ist.',
    cost: 'Aufwand', costValue: ([a, b]) => `${a} bis ${b} Punkte`, wish: 'Wunschlisten', wishValue: (w) => `+${w}\u00a0% Spieler`,
    cut: 'Falls gestrichen', cutValue: (r) => `−${r} Reviews`, choose: (n) => `${n} versprechen`,
    trust: (v) => `Vertrauen der Community: ${fmt.int(v)}/100. Gehaltene Versprechen bringen mehr Wunschlisten, gestrichene weniger.`,
    status: (n) => `Versprochen: ${n}`, spent: (n, [a, b]) => `${fmt.pts(n)} investiert, Schätzung ${a} bis ${b}`,
    chance: (c) => (c > 0 ? `Nächster Punkt macht es fertig: ${fmt.percent(c)}` : 'Mit dem nächsten Punkt ist es sicher noch nicht fertig.'),
    work: '+1 Punkt ins Feature', ready: (w) => `Fertig! +${w}\u00a0% Spieler zum Start.`,
    cutTitle: (n) => `${n} streichen?`, cutText: (name, r, tr, w) => `„${name}“ kommt dann ohne das versprochene Feature raus: −${r} Reviews, −${tr} Vertrauen und keine +${w}\u00a0% Spieler.`,
    cutYes: 'Streichen und veröffentlichen', cutNo: 'Weiterbauen', discard: (tr) => `Im Devlog steht noch ein Versprechen. Verwerfen kostet ${tr} Vertrauen.`,
  },

  dilemma: {
    title: (topic, name) => `${topic}: Streit um „${name}“`, open: 'Beide anhören', card: (a, b) => `${a} gegen ${b}`,
    intro: 'Beides geht nicht. Jedenfalls nicht umsonst.', reviews: 'Reviews', players: 'Spieler',
    side: (who) => `Auf ${who} hören`, both: 'Kompromiss versuchen', bothCost: (p, c) => `${fmt.pts(p)}, klappt zu ${fmt.percent(c)}`,
    good: 'Klappt', bad: 'Klappt nicht', ignore: 'Aussitzen', ignoreText: 'Passiert auch, wenn du die Frist verstreichen lässt.',
    trend: 'Reviews wirken jeden Tag auf den Trend, Spieler sofort auf die Einnahmen.', later: 'Später entscheiden',
  },

  polish: {
    open: 'Feinschliff', resume: (b) => `Feinschliff (+${b} sicher)`, title: (name) => `Feinschliff für „${name}“`, rung: (n) => `Schnitt ${n}`,
    intro: 'Schneide, wenn die Klinge auf der gestrichelten Linie ist. Der helle Streifen zählt noch als Treffer.',
    risk: (b) => `Schmaler und schneller. Daneben heißt: Auch die +${b} sind weg.`, cut: 'Schneiden',
    hitTitle: 'Getroffen', hit: (b) => `+${b} Qualität sind sicher. Hör auf, oder leg nach und riskier sie.`,
    missTitle: 'Daneben', miss: 'Der Bonus ist weg, sonst ist nichts passiert. Einen zweiten Versuch gibt es für dieses Projekt nicht.',
    perfectTitle: 'Drei saubere Schnitte', perfect: (b) => `+${b} Qualität. Mehr geht nicht, auch nicht mit Lineal.`,
    keep: (b) => `+${b} behalten`, more: (b) => `Riskieren für +${b}`, done: 'Weiter',
    status: (b) => (b ? `Feinschliff: +${b} Qualität kommen beim Release dazu.` : 'Feinschliff: danebengeschnitten.'),
  },

  launch: {
    title: (name) => `„${name}“ ist draußen`, players: 'Spieler zum Start', quality: (q) => `Qualität ${fmt.int(q)}`, ok: 'Weiter',
    wish: (v) => `Wunschlisten: +${v}\u00a0% Spieler`, fashion: (v) => `Trifft den Trend: +${v}\u00a0% Spieler`, fans: (v) => `Fans der Reihe: +${v}\u00a0% Spieler`,
    moved: (n) => `${fmt.int(n)} Spieler ziehen um`, crowd: (v) => `Genre überlaufen: −${v}\u00a0% Spieler`, polish: (v) => `Feinschliff: +${v} Qualität`, cut: 'Versprechen gestrichen, das haben alle gemerkt',
    bugs: (n, r) => `${n === 1 ? '1 Bug' : `${n} Bugs`} übersehen: −${fmt.int(r)} Reviews`, standards: (v) => `Die Ansprüche steigen: −${v} Reviews`, craft: (v) => `Design-Arbeit: +${v} Qualität`, buzz: (v) => `Marketing: +${v}\u00a0% Spieler`, engine: (v) => `Eigene Engine: +${fmt.dec(v)} Qualität`, direction: (n) => `Richtung: ${n}`,
    trophy: (n) => `Erfolg: ${n}.`, verdict: { great: 'Stark', okay: 'Ordentlich', poor: 'Mutig' },
    names: ['Knopfdrücker88', 'Tante Inge', 'xX_Pixel_Xx', 'Studienrat Lohse', 'Gast_4711', 'NurKurzGucken'],
    quotes: {
      great: ['Ich wollte nur kurz reinschauen. Das war gestern.', 'Meine Katze hat zugesehen und nicht geblinzelt.', 'Endlich ein Grund, die Steuer zu verschieben.', 'Neun von zehn. Der Punkt Abzug ist für mich.', 'Ich habe Urlaub genommen. Es weiß noch keiner.'],
      okay: ['Hält, was der Trailer andeutet.', 'Gut. Nicht anrufen-und-erzählen-gut, aber gut.', 'Läuft. Ich auch, zwischendurch zum Kühlschrank.', 'Für den Preis kann man nicht laut meckern.', 'Meine Schwester findet es besser als ich.'],
      poor: ['Das Hauptmenü ist wirklich gelungen.', 'Ich glaube, ich spiele den Ladebildschirm.', 'Hat Potenzial. Das hat mein Keller auch.', 'Das Beenden funktioniert einwandfrei.', 'Ich mag, dass es kurz ist.'],
    },
  },

  critter: {
    label: { bug: 'Bug: draufhauen', feature: 'Feature: laufen lassen', gold: 'Goldener Bug: draufhauen' },
    points: (n) => `+${fmt.pts(n)}`, cash: (v) => fmt.signedMoney(v), wasFeature: (v) => `Das war ein Feature! −${v} Vertrauen`,
  },

  dev: {
    phases: { concept: 'Konzept', production: 'Produktion', test: 'Test' }, steps: 'Stand der Entwicklung',
    conceptLeft: (d) => `Noch ${fmt.days(d)} am Konzept.`, conceptWaits: 'Das Konzept wartet auf deine Entscheidung.', choose: 'Richtung wählen',
    big: 'Großproduktion', noPoints: 'Der Bau steht still. Es fehlen KI-Punkte.', tooFew: (min) => `Für ein fertiges Spiel braucht es mindestens ${fmt.pts(min)}.`,
    testDay: (n, min) => (n < min ? `Testtag ${n} von mindestens ${min}` : `${fmt.days(n)} getestet`),
    bugs: (n) => (n === 0 ? 'Keine Bugs mehr gefunden' : n === 1 ? '1 bekannter Bug' : `${n} bekannte Bugs`), rate: (made, fixed) => `Beim Bau entstehen ${fmt.dec(made)} Bugs je Punkt, im Test verschwinden ${fmt.dec(fixed)} pro Tag.`,
    fixRate: (n) => `${fmt.dec(n)} Bugs pro Tag werden behoben.`,
    bugCost: (r, p) => `Jetzt veröffentlichen kostet ${fmt.int(r)} Reviews und ${fmt.int(p)}\u00a0% Spieler zum Start.`,
    left: (soon, clean) => (clean <= 0 ? 'Bereit für den Release.' : soon <= 0 ? `Fertig getestet. Ohne Bugs in etwa ${fmt.inDays(clean)}.` : `Release frühestens in ${fmt.inDays(soon)}${clean > soon ? `, ohne Bugs in etwa ${clean}` : ''}.`),
    startTest: 'Bau beenden, ab in den Test', back: (n) => `Zurück in den Bau: +${fmt.pts(n)}`, hunt: 'Bugs jagen', huntDone: 'Heute schon gejagt', team: 'Team einteilen', with: (names) => `Im Team: ${names}.`,
    direction: (name) => `Richtung: ${name}`,
  },
  directions: {
    title: (name) => `Wohin mit „${name}“?`, intro: 'Eine Entscheidung für das ganze Projekt. Danach wird gebaut.', later: 'Noch überlegen', choose: (n) => `${n} nehmen`,
    scope: { name: 'Mehr Inhalt', blurb: 'Drei Welten statt einer. Auch dreimal so viele Ecken, in denen etwas klemmt.' },
    polish: { name: 'Weniger, aber sauber', blurb: 'Kleines Spiel, jeder Knopf sitzt. Dauert länger, weil jemand die Knöpfe zählt.' },
    ideas: { name: 'Verrückte Idee', blurb: 'Versteht am Anfang keiner. Hält sich dafür ewig.' },
    players: 'Spieler zum Start', bugs: 'Bugs beim Bau', build: 'Bautempo', quality: 'Qualität', ageing: 'Alterung', percent: (f) => { const v = Math.round((f - 1) * 100); return v ? `${v > 0 ? '+' : ''}${fmt.int(v)}\u00a0%` : 'normal'; }, plus: (v, unit) => (v ? `${v > 0 ? '+' : ''}${fmt.int(v)}${unit}` : 'normal'),
  },
  hunt: {
    title: (name) => `Bugjagd in „${name}“`, intro: (n, max) => `${n} Bugs tauchen nacheinander auf. Klick sie weg oder drück die Zahl des Feldes. Die ersten ${max} zählen, morgen darfst du wieder.`,
    start: 'Los', caught: (n, max) => `${n} von ${max} erwischt`, done: (n) => (n === 0 ? 'Kein einziger. Die Bugs feiern.' : `${n === 1 ? 'Ein Bug weniger' : `${n} Bugs weniger`} im Spiel.`), ok: 'Weiter', field: (n) => `Feld ${n}`,
  },
  roles: {
    dev: { ...roles.dev, does: (v) => `baut ${fmt.dec(v)} Punkte pro Tag`, phase: 'hilft in der Produktion' },
    design: { ...roles.design, does: (v) => `+${fmt.factor(Math.round(v * 100) / 100)} Qualität pro Tag`, phase: 'hilft in Produktion und Test' },
    test: { ...roles.test, does: (v) => `behebt ${fmt.dec(v)} Bugs pro Tag`, phase: 'hilft im Test' },
    market: { ...roles.market, does: (v) => `+${fmt.dec(v)}\u00a0% Spieler zum Start pro Tag`, phase: 'hilft in jeder Phase' },
  },
  traits: {
    owl: ['Nachteule', 'schafft ein Viertel mehr, ist aber schneller müde'], calm: ['Ruhepol', 'etwas langsamer, wird kaum müde'],
    teacher: ['Erklärt gern', 'alle anderen am selben Projekt werden 10\u00a0% besser'], thrifty: ['Genügsam', '20\u00a0% weniger Lohn, lernt aber halb so schnell'],
  },
  offices,
  team: {
    title: 'Team', desks: (n, max) => `${n} von ${max} Schreibtischen besetzt`, none: 'Noch arbeitest du allein. Mit dem ersten Release kommen Bewerbungen.', nobody: 'Noch niemand eingestellt.',
    level: (n) => `Stufe ${n}`, wage: (v) => `${fmt.money(v)} pro Tag`, mood: 'Laune', moods: (v) => (v >= 70 ? 'gut drauf' : v >= 45 ? 'geht so' : v >= 25 ? 'müde' : 'schafft nur die Hälfte'),
    tasks: { rest: 'hat frei', engine: 'baut an der Engine', project: (n) => `arbeitet an „${n}“`, game: (n) => `betreut „${n}“` }, assign: 'Einteilen', fire: 'Entlassen',
    raise: (w) => `Will ${fmt.money(w)} pro Tag`, raiseLeft: (d) => `Antwort in ${fmt.inDays(d)}, sonst gilt es als Nein.`, yes: 'Gehalt erhöhen', no: 'Ablehnen', leaving: (d) => `Hat gekündigt, noch ${fmt.days(d)} da.`, change: (w) => `Doch auf ${fmt.money(w)} erhöhen`,
    applicants: 'Bewerbungen', noApplicants: 'Gerade keine. Es kommen laufend neue.', hire: (fee) => `Einstellen für ${fmt.money(fee)}`, blocked: { desks: 'Kein Schreibtisch frei. Du brauchst mehr Platz.', cash: 'Dafür reicht die Kasse nicht.' },
    pizza: (cost) => `Pizza für alle, ${fmt.money(cost)}`, pizzaNote: (v) => `+${v} Laune`, pizzaWait: (d) => `Nächste Pizza in ${fmt.inDays(d)}`,
    care: (v) => `Betreuung: +${fmt.int(v)}\u00a0% Einnahmen`, neglect: (v, n) => `Niemand kümmert sich: ${fmt.int(v)}\u00a0% Einnahmen. Allein schaffst du ${n} Spiele.`,
    assignTitle: (n) => `Was macht ${n}?`, assignIntro: (r, p) => `${r} ${p}. An laufenden Spielen bringt jede Betreuung mehr Einnahmen.`, rest: 'Frei geben', restNote: (v) => `+${v} Laune pro Tag`, workNote: (v) => `Arbeit kostet etwa ${fmt.dec(v)} Laune pro Tag.`, now: 'Gerade hier',
    engineNote: (v) => `+${fmt.dec(v)} Punkte pro Tag`, careNote: (v) => `+${fmt.int(v)}\u00a0% Einnahmen`, engineLocked: 'Die Engine braucht mindestens das Hinterhofbüro.',
    fireTitle: (n) => `${n} entlassen?`, fireText: (v) => (v ? `Kostet ${fmt.money(v)} Abfindung. Der Schreibtisch ist sofort frei.` : 'Die Kündigung läuft schon. Eine Abfindung fällt nicht an.'),
  },
  office: {
    title: 'Räume', now: (name, rent) => `${name}, ${rent ? `${fmt.money(rent)} Miete pro Tag` : 'mietfrei'}`, next: (n) => `Als Nächstes: ${n}`, staff: (n) => (n === 1 ? '1 Schreibtisch' : `${n} Schreibtische`), projects: (n) => `${n} Projekte gleichzeitig`, rent: (r) => `${fmt.money(r)} Miete pro Tag`,
    move: (fee) => `Umziehen für ${fmt.money(fee)}`, missing: (m) => `Dir fehlen ${fmt.money(m)}.`, top: 'Größer wird es nicht. Es sei denn, du kaufst die Straße.', unlocks: { yard: 'Platz für eine eigene Engine', loft: 'Großproduktionen möglich', house: 'Platz für ein ganzes Team' },
  },
  engine: {
    title: 'Eigene Engine', intro: 'Punkte, die bleiben: Jede Stufe hilft allen künftigen Spielen.', locked: 'Dafür ist dein Zimmer zu klein. Mit dem Hinterhofbüro geht es los.', level: (n, max) => `Stufe ${n} von ${max}`, start: (p) => `Ausbauen, ${fmt.pts(p)}`, full: 'Fertig ausgebaut',
    busy: (n, l) => `In Arbeit: ${n}, Stufe ${l}`, progress: (d, c) => `${fmt.points(Math.floor(d * 10) / 10)} von ${c} Punkten verbaut`, planned: (n) => `${fmt.pts(n)} eingeplant`, rate: (r) => `${fmt.dec(r)} pro Tag`, invest: (n) => `+${fmt.pts(n)}`,
    parts: { tempo: [engineParts.tempo, (n) => `+${fmt.int(n * 8)}\u00a0% schneller bauen`], tests: [engineParts.tests, (n) => `−${fmt.int(n * 10)}\u00a0% Bugs beim Bau`], graphics: [engineParts.graphics, (n) => `+${fmt.dec(n * 1.5)} Qualität`], live: [engineParts.live, (n) => `−${fmt.int(n * 5)}\u00a0% Alterung`] },
  },
  gala: {
    title: 'Goldener Joystick', season: (n) => `Saison ${n}`, inDays: (d) => `Verleihung in ${fmt.inDays(d)}`, intro: 'Es zählt das beste eigene Spiel, das in dieser Saison erschienen ist und am Abend noch live ist: der Schnitt aus Qualität und Reviews.', big: (v) => `Großproduktionen bekommen +${v}.`,
    mine: (n) => `Dein Kandidat: „${n}“`, none: 'Noch kein eigenes Spiel aus dieser Saison.', prize: (l) => `Preisgeld: ${l.map((v) => fmt.money(v)).join(', ')}`, points: (s) => `${s} Punkte`,
    place: ['', 'Gewonnen!', 'Platz 2', 'Platz 3', 'Leider kein Preis'], absent: 'Ohne dich gefeiert', won: (n, v) => `„${n}“ holt ${fmt.money(v)} Preisgeld.`, lost: 'Der Saal war sehr nett. Das Buffet auch.', absentText: 'Du hattest in dieser Saison kein eigenes Spiel am Start. Der Stuhl blieb leer.', next: 'Die nächste Saison läuft schon, und die Konkurrenz legt zu.', ok: 'Weiter',
  },

  board: { title: 'Pinnwand', trust: 'Vertrauen', trophies: 'Erfolge', count: (n, max) => `${n} von ${max}`, open: 'Erfolge ansehen', locked: 'Noch offen', day: (d) => `Tag ${fmt.int(d)}`, latest: (n) => `Zuletzt: ${n}` },

  assistant: (a) => `Baut ${a.buildSpeed === 1 ? 'in Ruhe' : `${fmt.factor(a.buildSpeed)}-mal so schnell`}, Bug-Risiko ${a.risk < 1 ? '−' : '+'}${fmt.int(Math.abs(1 - a.risk) * 100)} %`,

  header: {
    cash: 'Kasse', income: 'Einnahmen/Tag', costs: 'Kosten/Tag', net: 'Netto/Tag',
    day: (d) => `Tag ${fmt.int(d)}`, pause: 'Pause', play: 'Weiter', speed: (n) => `${n}×`,
    controls: 'Zeit steuern', speedLabel: (n) => `Geschwindigkeit ${n}-fach`, dayProgress: 'Fortschritt des Tages',
    sound: 'Ton', soundLabel: 'Musik und Effekte',
    waiting: 'Uhr wartet', running: 'Uhr läuft', paused: 'Pausiert',
  },

  debt: {
    title: (d) => `Kasse im Minus. Noch ${fmt.days(d)} bis zur Pleite.`,
    text: (cash) => `Dir fehlen ${fmt.money(-cash)}. Freelance-Job annehmen, Tarif senken oder ein Spiel verkaufen.`,
  },

  hints: {
    start: (n) => `Leg dein erstes Projekt an. ${n} KI-Punkte liegen bereit, das reicht für ein ehrliches Mittelmaß.`,
    critter: 'Heute krabbelt etwas über den Schreibtisch. Bugs: draufhauen, das bringt Punkte. Trägt es eine Fahne mit Stern, ist es ein Feature. Lass es laufen.',
    polish: 'Während des Tests kannst du feilen. Mit einem Feinschliff vorher wird es noch etwas besser, wenn deine Hand ruhig ist.',
    concept: 'Erst das Konzept, dann der Bau, dann der Test. Die Richtung kannst du gleich festlegen.',
    building: 'Die Punkte werden Tag für Tag verbaut. Dabei entstehen Bugs, die im Test wieder verschwinden. Mehr Punkte heißt bessere Qualität und mehr Zeit.',
    testing: 'Das Spiel wird getestet. Einmal am Tag kannst du selbst auf Bugjagd gehen, dann geht es schneller.',
    ready: 'Du kannst jetzt veröffentlichen. Bugs, die noch drin sind, kosten Reviews. Weiter testen kostet Tage.',
    hire: 'Es hat sich jemand beworben. Mitarbeiter bauen, testen oder betreuen laufende Spiele, wollen aber jeden Tag Geld.',
    office: (cost) => `Für ${fmt.money(cost)} gibt es mehr Schreibtische und Platz für eine eigene Engine.`,
    raise: (n) => `${n} will mehr Geld. Antworte, bevor die Konkurrenz es tut.`,
    neglect: 'Mehr Spiele, als du allein schaffst: Um die kleinsten kümmert sich niemand, sie bringen nur die Hälfte. Teil jemanden dafür ein.',
    bigGame: 'Du hast Leute und Platz für eine Großproduktion: viermal so viel Arbeit, viermal so viel Publikum.',
    update: 'Jedes Spiel altert: Trend und Qualität sinken täglich. Ein Major-Update setzt das zurück, wenn es heil ankommt.',
    offer: 'Ein Kaufangebot! Es verfällt nach 3 Tagen. Beim Öffnen hält die Uhr an.',
    dilemma: 'Zwei Spielergruppen wollen das Gegenteil voneinander. Antworte, bevor sie es im Forum klären.',
    promise: 'Neu im Kopf: Du kannst im Devlog ein Feature versprechen. Bringt Spieler, kostet Punkte und vielleicht deinen Ruf.',
    sequel: (name) => `„${name}“ hat genug Fans für eine Fortsetzung. Mehr Tage am Markt bringen mehr Fans, ein Verkauf beendet die Reihe.`,
    beta: 'Eine Beta ist fertig. Schau nach, was sie gefunden hat.',
    fullPoints: 'Deine KI-Karte ist voll, neue Punkte verfallen. Ausgeben: bauen, updaten oder ein Freelance-Job.',
    plus: (cost) => `Plus ist jetzt drin. Es kostet dann aber jeden Tag ${fmt.money(cost)}, auch an schlechten.`,
    deadGame: (name) => `„${name}“ macht Verlust. Vom Markt nehmen macht den Platz frei.`,
  },

  projects: {
    title: 'In Arbeit', create: 'Neues Projekt', none: 'Kein Projekt in Arbeit.',
    limit: (n) => `Mehr als ${n} Projekte gleichzeitig passen nicht in diese Räume.`,
    by: (name) => `mit ${name}`,
    progress: (done, planned) => `${fmt.points(done)} von ${fmt.points(planned)} Punkten verbaut`,
    rate: (r) => `${fmt.pts(r)} pro Tag`,
    qualityNow: 'Qualität jetzt', qualityDone: 'wenn fertig', notYet: 'noch nichts',
    invest: (n) => `+${fmt.pts(n)}`, investLabel: (n, name) => `${fmt.pts(n)} in ${name} stecken`,
    release: 'Veröffentlichen',
    blocked: {
      slots: 'Alle Plätze belegt. Erst verkaufen, vom Markt nehmen oder Tarif erhöhen.',
    },
    discard: 'Verwerfen',
    discardTitle: (name) => `„${name}“ verwerfen?`, discardText: 'Die eingeplanten Punkte sind weg, das Team hat wieder frei. Die Idee war eh aus der Dusche.',
  },

  games: {
    title: 'Live', slots: (n, max) => `${n} von ${max} Plätzen belegt`, free: 'Freier Platz',
    freeText: 'Hier könnte dein nächstes Spiel liegen.', build: (n) => `Build ${n}`,
    profit: 'Gewinn/Tag', players: 'Spieler', reviews: 'Reviews', quality: 'Qualität', trend: 'Trend',
    of100: (v) => `${fmt.int(v)}/100`,
    direction: (v) => (v > 0.5 ? 'wächst' : v < -0.5 ? 'schrumpft' : 'stabil'),
    history: (n) => `Gewinn der letzten ${fmt.days(n)}`, historyEmpty: 'Noch keine Verkaufstage.',
    historyBar: (day, net) => `Tag ${day}: ${fmt.signedMoney(net)}`,
    historySummary: (list) => `Gewinn je Tag: ${list.map((h) => `Tag ${h.day} ${fmt.money(h.net)}`).join(', ')}`,
    why: 'Woraus besteht der Trend?',
    parts: { quality: 'Qualität', reviews: 'Reviews', ageing: 'Alterung', mood: 'Marktlaune', market: 'Markt gesättigt', total: 'Trend' },
    clamped: (min, max) => `begrenzt auf ${min} bis +${max}`,
    ageingNote: (days, rate) => `${fmt.days(days)} seit dem letzten Major, je −${fmt.dec(rate)}`,
    marketNote: (s) => `${fmt.percent(s)} des Genre-Publikums erreicht`,
    best: 'Bestseller', update: 'Update planen',
    cooldown: (d) => `Nächstes Update in ${fmt.inDays(d)}`,
    betaRunning: 'Beta läuft. Ergebnis morgen.', betaReady: 'Beta-Ergebnis ansehen',
    broken: (r) => `Kaputt: ${r}`, rollback: 'Rollback', rollbackLeft: (d) => `Rollback noch ${fmt.days(d)} möglich`,
    rollbackGone: 'Rollback-Frist abgelaufen. Das nächste heile Update hebt die Qualität wieder.',
    retire: 'Vom Markt nehmen', retireTitle: (name) => `„${name}“ vom Markt nehmen?`,
    retireText: (net) => `Es bringt gerade ${fmt.money(net)} pro Tag. Danach: nichts mehr, dafür ist der Platz frei. Das lässt sich nicht rückgängig machen.`,
    offerOpen: 'Angebot offen',
  },

  ai: {
    title: 'KI-Karte', points: (p, max) => `${fmt.points(p)} von ${max} Punkten`, perDay: (n) => `+${n} pro Tag`,
    tier: (name) => `Tarif ${name}`, change: 'Tarif ändern',
    pending: (name) => `Ab morgen: ${name}`,
    freelance: 'Freelance-Job', freelanceTerms: (points, pay) => `${fmt.pts(points)} gegen ${fmt.money(pay)}`,
    freelanceNote: 'Der erste Job am Tag zahlt am besten.', notEnough: (n) => `Dafür brauchst du ${fmt.pts(n)}.`,
    overSlots: 'Mehr Spiele live als der Tarif erlaubt. Neue Releases sind gesperrt.',
  },

  receipt: {
    title: 'Kassenbon', perDay: 'pro Tag, Stand jetzt', upkeep: 'Strom und Kaffee', wages: (n) => `Löhne (${n})`, rent: 'Miete', tier: (n) => `KI-Tarif ${n}`,
    servers: 'Server', sum: 'Netto', goal: 'Nächstes Ziel', goalsDone: 'Alle Ziele erreicht. Du darfst jetzt schlafen.',
    footer: 'Vielen Dank für Ihren Einsatz',
  },

  offers: {
    title: 'Angebot', from: (b) => `Von ${b}`, forGame: (g) => `für „${g}“`, open: 'Angebot öffnen',
    left: (d) => (d < 1 ? `noch ${fmt.dec(Math.max(0.1, d))} Tage` : `noch ${fmt.dec(d)} Tage`),
  },

  haggle: {
    title: 'Verhandeln', more: (p, amount) => `${p}\u00a0% mehr: ${fmt.money(amount)}`, less: (p, amount) => `${p}\u00a0% weniger: ${fmt.money(amount)}`,
    odds: (works, leaves) => `klappt zu ${fmt.percent(works)}, springt ab zu ${fmt.percent(leaves)}`,
    sell: 'Ein Versuch pro Angebot. Sagt der Käufer nur Nein, gilt der alte Preis weiter. Springt er ab, behältst du das Spiel.',
    buy: 'Ein Versuch pro Anzeige. Bei einem einfachen Nein bleibt der volle Preis.',
    deal: 'Der Käufer hat geschluckt und zugestimmt. Das ist der neue Preis.', stays: 'Der Käufer bleibt bei seinem Preis. Letztes Wort.',
    refused: 'Dein Gebot wurde abgelehnt. Jetzt zählt nur noch der volle Preis.',
    goneBuyer: 'Der Käufer ist aufgestanden und gegangen.', goneSeller: 'Anzeige gelöscht. Das war wohl zu wenig.',
  },

  market: {
    title: 'Marktplatz', closed: 'Öffnet nach deinem ersten Release.', empty: 'Gerade nichts im Angebot. Morgen vielleicht.',
    intro: 'Spiele anderer Studios. Kaufen kostet Geld statt Punkte.', seller: (s) => `von ${s}`, open: 'Ansehen und bieten', perDay: 'Gewinn/Tag', trend: 'Trend', ask: 'Preis',
    dialog: (name) => `„${name}“ kaufen?`, from: (s) => `${s} schreibt:`, letter: 'Privatverkauf, keine Rücknahme, keine Garantie. Bugs sind Charakter.',
    price: 'Verlangt werden', projection: 'Schätzung: Gewinn, solange du es behältst', facts: 'Das bekommst du', age: 'Seit dem letzten großen Update', assistant: 'Gebaut mit',
    resale: (d) => `Kaufangebote für ein gekauftes Spiel kommen frühestens nach ${fmt.inDays(d)}.`,
    buy: (amount) => `Für ${fmt.money(amount)} kaufen`, blocked: { slots: 'Kein Live-Platz frei. Verkaufe ein Spiel, stell eins ein oder wechsle den Tarif.', cash: 'Dafür reicht die Kasse nicht.' },
    tag: 'Gekauft', later: 'Schließen',
  },

  sound: { title: 'Ton', music: 'Musik', effects: 'Effekte', state: (on) => (on ? 'an' : 'aus') },

  log: { title: 'Logbuch', empty: 'Noch ist nichts passiert. Genieß es.', day: (d) => `Tag ${fmt.int(d)}` },

  tour: {
    progress: (n, max) => `Einarbeitung, ${n} von ${max}`,
    next: 'Weiter', back: 'Zurück', skip: 'Überspringen', done: 'Alles klar', first: 'Erstes Projekt anlegen', replay: 'Tutorial ansehen',
    steps: {
      welcome: { title: 'Willkommen im Studio', text: (n) => `Das Studio bist du, ein Schreibtisch und ${fmt.money(n.cash)}. Zwei KI-Assistenten bauen deine Spiele, du triffst die Entscheidungen. Ziel: aus dem Kleingeld ein Vermögen machen.` },
      studio: { title: (n) => (n.flat ? 'Alles auf einer Seite' : 'Alles zum Anfassen'), text: (n) => (n.flat ? 'Links deine Projekte, dein Team und deine Spiele, rechts KI-Karte, Kasse und Pinnwand. Lieber ein Zimmer zum Anfassen? Oben rechts schaltest du auf 3D um.' : 'Klick auf die Dinge im Raum. Ziehen dreht die Kamera, das Mausrad zoomt. Gelbe Energiezellen sind deine KI-Punkte: Zieh sie auf einen Monitor. Lieber ohne 3D? Oben rechts schaltest du auf 2D um.') },
      money: { title: 'Deine Zahlen', text: (n) => `Kasse, Einnahmen, Kosten und was pro Tag übrig bleibt. Ein Tag dauert ${n.seconds} Sekunden. Ist die Kasse ${fmt.days(n.grace)} lang im Minus, ist das Studio pleite.` },
      points: { title: 'KI-Punkte', text: (n) => `Damit baust du Spiele und Updates. Jeden Tag kommen ${n.perDay} dazu, bis die Karte voll ist. Geht das Geld aus, bringt ein Freelance-Job immer ein paar Dollar.` },
      patch: { title: 'Veröffentlichen oder testen?', text: () => 'Spiele altern. Updates halten sie am Leben, können aber etwas kaputt machen. Du siehst vorher, was, und wie wahrscheinlich.',
        options: (n) => [['Direkt veröffentlichen', 'Voller Hype, volles Risiko.'], ['Erst eine Beta', `Kostet ${fmt.pts(n.betaPoints)}, ${fmt.days(n.betaDays)} und Hype. Findet die meisten Fehler, nicht alle.`]] },
      sell: { title: 'Verkaufen oder behalten?', text: () => 'Ab und zu will jemand eines deiner Spiele kaufen. Dann zählen der Trend und deine Nerven. Verhandeln geht auch, und auf dem Marktplatz verkaufen andere Studios ihre Spiele.',
        options: () => [['Verkaufen', 'Geld sofort, Platz frei. Spiel und Recht auf Teil 2 sind weg.'], ['Behalten', 'Vielleicht mehr Geld, vielleicht eine Fortsetzung.']] },
      phases: { title: 'Ein Spiel braucht Zeit', text: () => 'Jedes Spiel geht durch Konzept, Produktion und Test. Du legst die Richtung fest, jagst Bugs und entscheidest, wann es gut genug ist.' },
      team: { title: 'Allein geht nur der Anfang', text: () => 'Nach dem ersten Release kommen Bewerbungen. Mitarbeiter bauen schneller, finden Bugs und betreuen laufende Spiele. Sie wollen Lohn, Pausen und ab und zu Pizza.' },
      start: { title: 'Hier geht es los', text: (n) => `Plane mindestens ${n.minPoints} Punkte ein und wähl eine Richtung. Wenn du etwas liest oder entscheidest, hält die Uhr an.` },
    },
  },

  newProject: {
    title: 'Neues Projekt', name: 'Name', suggest: 'Andere Idee', genre: 'Genre', assistant: 'Assistent',
    points: 'KI-Punkte jetzt einplanen', pointsLeft: (n) => `Danach übrig: ${fmt.pts(n)}`,
    noPoints: 'Gerade keine Punkte frei. Du kannst später welche nachlegen.',
    quality: 'Erwartete Qualität', duration: (soon, clean) => `Fertig frühestens in ${fmt.inDays(soon)}, ohne Bugs in etwa ${clean}. Konzept, Bau und Test zusammen.`,
    size: 'Umfang', normal: ['Normales Spiel', 'Bis 60 Punkte.'], big: ['Großproduktion', (b) => `Vierfaches Publikum, viermal so viele Punkte für dieselbe Qualität (${b.minPoints} bis ${b.maxPoints}). Kostet ${fmt.money(b.fee)}, Updates kosten doppelt.`], bigBlocked: { office: 'Braucht das Loft.', staff: (n) => `Braucht mindestens ${n} Leute im Team.`, cash: 'Dafür reicht die Kasse nicht.' }, bigFailed: 'Die Großproduktion geht gerade nicht.', tooFew: (min) => `Für einen Release braucht es mindestens ${min}.`,
    submit: 'Projekt starten', nameMissing: 'Ein Name muss sein. „Unbenannt 3“ gibt es schon.',
    facts: { audience: 'Publikum', income: 'Geld/Spieler', decline: 'Alterung' },
  },

  patch: {
    title: (name) => `Update für „${name}“`, form: 'Freigabeformular', type: 'Welches Update?',
    points: (n) => fmt.pts(n),
    upside: 'Das bringt es wahrscheinlich', quality: 'Qualität', reviews: 'Reviews', players: 'Spieler sofort',
    ageingReset: (d) => `Alterung zurück auf null (gerade ${fmt.days(d)}). Danach altert das Spiel etwas schneller.`,
    noAgeingReset: 'Die Alterung läuft weiter.',
    hypeLow: (v) => `Das letzte Update ist noch frisch: Hype nur bei ${fmt.percent(v)}.`,
    risk: 'Das könnte kaputtgehen', couldBreak: (r) => r, probability: 'Wahrscheinlichkeit',
    damage: 'Falls es passiert, statt des Gewinns', income: 'Einnahmen', incomeAbs: ([a, b]) => `etwa ${fmt.money(-a)} bis ${fmt.money(-b)} pro Tag`,
    rollbackNote: (d) => `Rollback geht ${fmt.days(d)} lang. Er holt den alten Build zurück, aber weder Punkte noch Reviews noch Spieler.`,
    offerNote: (amount) => `Für dieses Spiel liegt ein Angebot über ${fmt.money(amount)} vor. Geht das Update schief, zieht der Käufer es zurück.`,
    replaceNote: 'Der aktuelle Build ist kaputt. Mit dem neuen Update entfällt der Rollback dorthin.',
    direct: 'Direkt veröffentlichen', directText: 'Voller Hype, sofort live. Ob alles hält, steht dann in den Reviews.',
    beta: 'Beta starten', betaText: (kept, det) => `Findet einen Bug in ${fmt.percent(det)} der Fälle. Vom Hype (Spieler und Reviews) bleiben ${fmt.percent(kept)}.`,
    cost: (p, d) => `${fmt.pts(p)}, ${d === 0 ? 'sofort' : fmt.days(d)}`, betaFix: (p) => `Beheben kostet danach ${fmt.pts(p)}.`,
    short: (n) => `Dir fehlen ${fmt.pts(n)}.`,
  },

  beta: {
    title: (name) => `Beta-Ergebnis für „${name}“`,
    clear: 'Kein Fehler gefunden', clearText: (r) => `Das heißt nicht, dass keiner da ist. Restrisiko etwa ${r}.`,
    found: (r) => `Fehler gefunden: ${r}`, foundText: 'Die Beta-Tester sind höflich, aber bestimmt.',
    release: 'Veröffentlichen', releaseAnyway: 'Trotzdem veröffentlichen', releaseAnywayText: 'Der Fehler geht dann mit live: Statt des Gewinns kommt der Schaden.',
    fix: (p) => `Für ${fmt.pts(p)} beheben und veröffentlichen`, cancel: 'Update einstampfen',
    cancelText: (p) => `Die ${fmt.pts(p)} sind so oder so weg.`, gain: 'Was das Update bringt',
  },

  report: {
    title: (name) => `${name}: Prognose und Wirklichkeit`, good: 'Heil angekommen', bad: (r) => `Kaputt: ${r}`,
    goodText: { none: 'Direkt veröffentlicht, gut gegangen. Bitte nicht zur Gewohnheit machen. Oder doch.', clear: 'Die Beta fand nichts, und es war auch nichts.', fixed: 'Der Fehler blieb in der Beta. Niemand wird je davon erfahren.' },
    missed: 'Die Beta hat den Fehler übersehen.', known: 'Der Fehler war bekannt. Immerhin keine Überraschung.',
    value: 'Wert', predicted: 'Prognose', actual: 'Tatsächlich', bug: 'Bug-Risiko',
    bugYes: 'eingetreten', bugNo: 'nicht eingetreten', profit: 'Gewinn/Tag', trend: 'Trend', before: (v) => `vorher ${v}`,
    predictedBroken: 'mit Bug', rollback: 'Rollback machen', later: 'Erst mal so lassen', ok: 'Weiter',
    rollbackText: (d) => `Rollback ist noch ${fmt.days(d)} möglich: alte Qualität zurück, Punkte, Reviews und Spieler nicht.`,
  },

  sell: {
    title: (name) => `Kaufangebot für „${name}“`, from: (b) => `${b} schreibt:`,
    letter: 'Wir möchten Ihr Spiel übernehmen. Vollständig, sofort und ohne Rückfragen.',
    cash: 'Bargeld, sofort', left: 'Gültig', actual: 'Tatsächlicher Gewinn, letzte 3 Tage', trend: 'Trend heute',
    projection: 'Schätzung: Gewinn, wenn du behältst', projectionText: (a, b) => `Über die nächsten ${a === b ? a : `${a} bis ${b}`} Tage, ohne weitere Updates. Eine Hochrechnung, kein Versprechen.`,
    accept: 'Verkaufen', reject: 'Ablehnen', later: 'Später entscheiden',
    confirmTitle: 'Wirklich verkaufen?',
    confirmText: (name, amount) => `Du bekommst ${fmt.money(amount)}. „${name}“ und alle künftigen Einnahmen gehören dann dem Käufer. Endgültig.`,
    betaNote: 'Das laufende Update geht mit über den Tisch.',
    confirm: (amount) => `Ja, für ${fmt.money(amount)} verkaufen`, back: 'Zurück',
    gone: 'Dieses Angebot gibt es nicht mehr.',
  },

  tier: {
    title: 'KI-Tarif', intro: 'Wechsel gelten ab dem nächsten Tag. Runter geht immer.', current: 'Aktuell', pending: 'Ab morgen',
    points: (n, max) => `${n} Punkte pro Tag, höchstens ${max}`, slots: (n) => `${n} Live-Plätze`, build: (r) => `Bautempo ${fmt.pts(r)} pro Tag`,
    cost: (c) => (c ? `${fmt.money(c)} pro Tag` : 'kostenlos'), fee: (f) => `Einrichtung einmalig ${fmt.money(f)}`, feePaid: 'Einrichtung schon bezahlt',
    choose: (n) => `Zu ${n} wechseln`, keep: 'Beim jetzigen bleiben', missing: (m) => `Dir fehlen ${fmt.money(m)}.`,
    netAfter: (n) => `Netto dann etwa ${fmt.signedMoney(n)} pro Tag`,
    slotNote: 'Bestehende Spiele bleiben beim Wechsel nach unten live. Neue Releases gehen erst wieder, wenn ein Platz frei ist.',
    close: 'Schließen',
  },

  away: {
    title: 'Du warst weg', days: 'Vergangene Tage', income: 'Einnahmen', costs: 'Kosten', net: 'Netto', ok: 'Weiterarbeiten',
    note: 'Es wurde nichts veröffentlicht und nichts verkauft. Angebote, Bewerbungen und Fristen haben gewartet.',
    stopped: {
      cap: (max) => `Nach ${max} Tagen hat das Studio Feierabend gemacht.`,
      cash: 'Die Kasse war fast leer, darum blieb die Zeit vorher stehen.',
      debt: 'Die Kasse ist im Minus. Die Zeit blieb stehen, der Countdown auch.',
    },
  },

  over: {
    title: 'Pleite', text: 'Drei Tage im Minus. Der Vermieter hat den Kaffee gepfändet.', days: 'Tage durchgehalten', released: 'Spiele veröffentlicht',
    sold: 'Spiele verkauft', saleCash: 'Erlös aus Verkäufen', earned: 'Einnahmen aus Spielen', peak: 'Höchster Kassenstand', best: 'Bestes Spiel', restart: 'Neues Studio gründen',
  },

  system: {
    damagedTitle: 'Spielstand beschädigt', damagedText: 'Der gespeicherte Stand lässt sich nicht lesen. Er bleibt unangetastet, bis du neu startest.', damagedOk: 'Neu starten',
    otherTabTitle: 'Woanders geöffnet', otherTabText: 'Das Studio läuft in einem anderen Tab. Hier ist deshalb Pause.', otherTabOk: 'Hier weiterspielen',
    noStorage: 'Dein Browser erlaubt kein Speichern. Beim Schließen ist der Fortschritt weg.',
    restart: 'Neu anfangen', restartTitle: 'Studio aufgeben und neu anfangen?', restartText: 'Der aktuelle Spielstand wird gelöscht. Endgültig.', restartOk: 'Ja, neu anfangen',
    cancel: 'Abbrechen', close: 'Schließen',
  },

  look: {
    title: 'Wie willst du spielen?', text: 'Dasselbe Spiel, derselbe Spielstand, nur anders gezeigt.', later: 'Umschalten geht jederzeit oben rechts.', label: 'Ansicht',
    '3d': { short: '3D', name: '3D-Studio', note: 'Ein Zimmer zum Anklicken, mit Robotern und Mitarbeitern.' },
    '2d': { short: '2D', name: '2D-Ansicht', note: 'Alles auf einer Seite. Übersichtlich und leicht für alte Rechner.' },
  },

  // the 3D studio
  studio: {
    loading: 'Das Studio wird aufgeschlossen …', closed: 'Noch zu', broken: 'KAPUTT', flyer: 'Flugblatt',
    canvas: 'Dein Studio in 3D. Alles darin geht auch über die Knöpfe unten.', dock: 'Im Studio umsehen', closePanel: 'Schließen',
    failed: 'Dein Browser mag gerade kein 3D. Hier ist alles in 2D.',
    views: { overview: 'Überblick', projects: 'In Arbeit', team: 'Team', games: 'Spieleregal', market: 'Marktplatz', ai: 'KI-Karte', money: 'Kasse', board: 'Pinnwand', arcade: 'Automat', challenge: 'Challenge', log: 'Logbuch' },
    signToggle: 'Schilder',
    // anchor: [text, action, id]
    signs: {
      shelf: ['Spieleregal', 'view', 'games'], stall: ['Marktplatz', 'view', 'market'], board: ['Pinnwand', 'view', 'board'], servers: ['KI-Tarif', 'open-tier', ''],
      arcade: ['Automat', 'open-arcade', ''], calendar: ['Challenge', 'open-challenge', ''], till: ['Kasse', 'view', 'money'], charger: ['KI-Punkte', 'view', 'ai'],
      staff: ['Team', 'view', 'team'], engine: ['Engine', 'view', 'team'],
      phone: ['Freelance', 'freelance', ''], notepad: ['Neues Projekt', 'new-project', ''],
    },
    marks: { offer: (a) => `Angebot: ${a}`, release: 'Fertig. Veröffentlichen?', direction: 'Richtung wählen', hunt: (n) => `${n === 1 ? '1 Bug' : `${n} Bugs`}: jagen`, bugs: (n) => `Bereit, noch ${n === 1 ? '1 Bug' : `${n} Bugs`}`, applied: (n, r) => `Bewerbung: ${n}, ${r}`, raise: (n) => `${n} will mehr Geld`, idle: (n) => `${n} hat nichts zu tun`, points: 'Braucht Punkte', start: 'Hier anfangen', beta: 'Beta-Ergebnis', broken: 'Kaputt!', dilemma: 'Streit unter Spielern', bug: 'Da krabbelt was' },
    desk: 'Freier Schreibtisch', engine: 'Eigene Engine', staff: (n, r, task) => `${n}, ${r}: ${task}`, gala: 'Preisverleihung',
    figures: { happy: ['Läuft.', 'Schönes Büro. Besonders der Teil mit dem Stuhl.', 'Ich sag nur: Unterordner.'], tired: ['Kaffee. Bitte. Sofort.', 'Ich blinzle nur etwas länger.', 'Gibt es Pizza?'], idle: ['Ich räume den Desktop auf.', 'Gibt es was zu tun?', 'Pause ist auch Arbeit.'] },
    phases: { concept: 'Konzept', test: 'Test', bugs: (n) => (n === 1 ? '1 Bug' : `${n} Bugs`), choose: 'Richtung?' },
    locked: 'Gehört zum nächsten KI-Tarif', clock: 'Uhr anhalten oder weiterlaufen lassen', charger: 'KI-Punkte ansehen',
    cell: 'KI-Punkte: auf einen Monitor oder das Telefon ziehen', cellWorth: (n) => `1 Zelle = ${fmt.pts(n)}`,
    dropHint: 'Auf einen Monitor oder das Telefon damit', dropNo: 'Passt hier nicht', dropInvest: (n, name) => `${fmt.pts(n)} in „${name}“ stecken`,
    phone: 'Freelance-Job annehmen', stamp: (name) => `„${name}“ veröffentlichen`, stampIdle: 'Release-Stempel',
    stampEmpty: 'Noch nichts fertig, was man abstempeln könnte.', stampBoth: 'Zwei fertige Spiele. Welches, sagst du am Monitor.',
    radio: (on) => (on ? 'Musik aus' : 'Musik an'), lamp: 'Lampe', window: 'Jalousie', mug: 'Schluck Kaffee', duck: 'Quietscheente fragen', chair: 'Eine Runde drehen', plant: 'Pflanze gießen, sagen wir mal', vacuum: 'Staubsauger anfeuern',
    paper: 'Papierball: nach hinten ziehen und loslassen', basket: (best) => (best ? `Papierkorb, Rekord: ${best} am Stück` : 'Papierkorb'),
    paperHint: 'Den Papierball auf dem Tisch nach hinten ziehen, zielen, loslassen.', throwHint: 'Loslassen zum Werfen',
    streak: (n, best) => (n === 1 ? 'Drin!' : `${n} am Stück${n === best ? ', Rekord!' : '!'}`), streakOver: (n) => `Serie vorbei bei ${n}.`,
    robots: {
      careful: { idle: ['Ich habe nichts zu tun und fühle mich gründlich.', 'Soll ich etwas testen? Irgendwas?', 'Ich habe deinen Code gelesen. Wir reden später.', 'Bereit. Ohne Eile.'], busy: ['Moment, ich prüfe noch das Prüfen.', 'Das wird gut. Langsam, aber gut.', 'Ich habe drei Rückfragen und eine Fußnote.'] },
      fast: { idle: ['Fertig! Womit? Egal!', 'Gib mir Punkte, ich baue sofort los.', 'Ich könnte in fünf Minuten ein MMO bauen. Vielleicht.', 'Langweilig. Sehr schnell langweilig.'], busy: ['Kompiliert! Glaube ich!', 'Tests? Die spielen das doch alle.', 'Schon fast fertig, seit eben!'] },
    },
    wisdom: ['Quak. Hast du es schon aus- und wieder eingeschaltet?', 'Quak. Erklär mir die Zeile noch mal. Langsam.', 'Quak. Es liegt nie am Compiler.', 'Quak. Das ist kein Bug, das ist eine Preiserhöhung.', 'Quak. Freitags veröffentlicht man nicht.', 'Quak. Eine Beta kostet Punkte. Keine Beta auch.'],
    sips: ['Kalt. Aber es zählt.', 'Schmeckt nach Abgabetermin.', 'Koffein ist auch ein Framework.'],
    plants: ['Raschelt. Lebt also.', 'Sie wächst schneller als deine Reviews.', 'Aus Plastik. Trotzdem durstig.'],
    vacuums: ['Findet auch keine Bugs, gibt sich aber Mühe.', 'Brumm. Neue Bestzeit.', 'Hat mehr Kilometer als du Zeilen.'],
    arcade: {
      sign: 'SPIEL MICH', label: 'Automat: deine Spiele selbst spielen', empty: 'Noch kein Spiel', emptyNote: 'Erst eins veröffentlichen', insert: 'Münze gespart. Los.',
      title: 'Spielautomat', intro: 'Hier laufen deine eigenen Spiele. Die Uhr im Studio wartet so lange.', none: 'Der Automat ist leer. Veröffentliche ein Spiel, dann steht es hier zum Spielen.',
      best: (n) => `Rekord ${fmt.int(n)}`, noBest: 'Noch kein Rekord', play: 'Spielen', back: 'Anderes Spiel', record: (n) => `Neuer Rekord: ${fmt.int(n)}`, failed: 'Das Spiel startet nicht. Bug oder Feature, schwer zu sagen.',
    },
  },

  events: {
    released: (p) => `„${p.name}“ ist live: ${fmt.int(p.players)} Spieler zum Start, Qualität ${fmt.int(p.quality)}.`,
    polished: (p) => `Feinschliff an „${p.name}“ sitzt: +${p.bonus} Qualität.`,
    polishMissed: (p) => `Beim Feinschliff an „${p.name}“ danebengeschnitten. Der Bonus ist weg.`,
    goldBug: (p) => `Goldenen Bug erwischt: ${fmt.signedMoney(p.cash)}.`,
    featureSquashed: (p) => `Das war kein Bug, das war ein Feature: −${p.trust} Vertrauen.`,
    featureSafe: (p) => `Ein Feature hat es über den Schreibtisch geschafft: +${p.trust} Vertrauen.`,
    retired: (p) => `„${p.name}“ vom Markt genommen. Es hat dir insgesamt ${fmt.money(p.earned)} gebracht.`,
    projectReady: (p) => `„${p.name}“ ist durch den Pflichttest. ${p.bugs ? `Noch ${p.bugs === 1 ? '1 Bug' : `${p.bugs} Bugs`} bekannt.` : 'Keine Bugs mehr bekannt.'}`,
    conceptReady: (p) => `Das Konzept für „${p.name}“ steht. Jetzt fehlt die Richtung.`,
    testStarted: (p) => `„${p.name}“ ist gebaut und geht in den Test: ${p.bugs === 1 ? '1 Bug' : `${p.bugs} Bugs`}.`,
    office: (p) => `Umgezogen: ${offices[p.office]}. Die Kartons sind beschriftet, leider alle mit „Diverses“.`,
    hired: (p) => `${p.name} fängt an: ${roles[p.role].name}.`,
    dismissed: (p) => `${p.name} hat den Schreibtisch geräumt.`,
    applied: (p) => `${p.name} bewirbt sich: ${roles[p.role].name}.`,
    pizza: () => 'Pizza für alle. Die mit Ananas blieb übrig.',
    raised: (p) => `${p.name} bekommt jetzt ${fmt.money(p.wage)} pro Tag.`,
    raiseRefused: (p) => `${p.name} hat gekündigt und geht in ${fmt.inDays(p.days)}.`,
    levelUp: (p) => `${p.name} ist jetzt Stufe ${p.level} und will ${fmt.money(p.wage)} pro Tag.`,
    tired: (p) => `${p.name} ist völlig müde und schafft nur noch die Hälfte.`,
    quit: (p) => `${p.name} hat hingeschmissen. Es gab wohl zu wenig Pausen.`,
    poached: (p) => `${p.name} arbeitet jetzt bei der Konkurrenz.`,
    engineDone: (p) => `Engine: ${engineParts[p.part]} ist jetzt Stufe ${p.level}.`,
    gala: (p) => (p.place && p.place <= 3 ? `Goldener Joystick: Platz ${p.place} für „${p.name}“, ${fmt.money(p.prize)}.` : 'Der Goldene Joystick ging an andere.'),
    patchGood: (p) => `${updates[p.type].name} für „${p.name}“ ist heil angekommen.`,
    patchBroken: (p) => `„${p.name}“: ${broken[p.regression]}`,
    rolledBack: (p) => `Rollback für „${p.name}“. Die Reviews erinnern sich trotzdem.`,
    rollbackClosed: (p) => `Rollback-Frist für „${p.name}“ ist abgelaufen. Der Bug heißt jetzt Feature.`,
    betaFound: (p) => `Beta von „${p.name}“ fand einen Fehler: ${regressions[p.regression]}.`,
    betaClear: (p) => `Beta von „${p.name}“: kein Fehler gefunden.`,
    betaCancelled: (p) => `Update für „${p.name}“ eingestampft.`,
    offer: (p) => `${buyers[p.buyer]} bietet ${fmt.money(p.amount)} für „${p.name}“.`,
    offerRejected: (p) => `${fmt.money(p.amount)} für „${p.name}“ abgelehnt.`,
    offerExpired: (p) => `Das Angebot über ${fmt.money(p.amount)} für „${p.name}“ ist verfallen.`,
    offerWithdrawn: (p) => `Der Käufer hat die neuen Reviews zu „${p.name}“ gelesen und zieht sein Angebot zurück.`,
    sold: (p) => `„${p.name}“ für ${fmt.money(p.amount)} an ${buyers[p.buyer]} verkauft.`,
    soldReport: (p) => `${p.days} Tage nach dem Verkauf: „${p.name}“ hat ${fmt.int(p.players)} Spieler und brachte ${buyers[p.buyer]} bisher ${fmt.money(p.earned)}. Du bekamst ${fmt.money(p.price)}.`,
    soldClosed: (p) => `${buyers[p.buyer]} hat „${p.name}“ eingestellt. Dort brachte es ${fmt.money(p.earned)}, dir ${fmt.money(p.price)}.`,
    tierChanged: (p) => `Neuer KI-Tarif: ${tiers[p.tier]}.`,
    debt: (p) => `Kasse im Minus. ${fmt.days(p.days)} Zeit.`,
    debtCleared: () => 'Kasse wieder im Plus. Die Bank tut, als wäre nichts gewesen.',
    bankrupt: () => 'Das Studio ist pleite.',
    trophy: (p) => `Erfolg: ${trophies[p.id][0]}. ${trophies[p.id][1]}`,
    haggled: (p) => ({ deal: `${buyers[p.buyer]} zahlt jetzt ${fmt.money(p.amount)} für „${p.name}“.`, stays: `${buyers[p.buyer]} zahlt für „${p.name}“ keinen Cent mehr.`, gone: `${buyers[p.buyer]} will „${p.name}“ nicht mehr. Zu teuer.` })[p.outcome],
    bought: (p) => `„${p.name}“ für ${fmt.money(p.price)} von ${p.seller} gekauft.`,
    bidRefused: (p) => `${p.seller} lehnt dein Gebot für „${p.name}“ ab.`,
    bidGone: (p) => `${p.seller} verkauft „${p.name}“ lieber jemand anderem.`,
    promised: (p) => `Devlog: „${p.name}“ bekommt „${promises[p.size].name}“. Steht jetzt im Internet.`,
    promiseReady: (p) => `„${promises[p.size].name}“ für „${p.name}“ ist fertig, nach ${fmt.pts(p.spent)}.`,
    promiseKept: (p) => `Versprechen gehalten: +${p.wish}\u00a0% Spieler für „${p.name}“. Vertrauen jetzt ${fmt.int(p.trust)}.`,
    promiseCut: (p) => `„${promises[p.size].name}“ für „${p.name}“ gestrichen. Vertrauen jetzt ${fmt.int(p.trust)}.`,
    sequelVerdict: (p) => `${p.reviews < -0.5 ? `Fans von „${p.of}“ hatten mehr erwartet` : `Fans von „${p.of}“ sind zufrieden`}: ${fmt.signed(p.reviews)} Reviews für „${p.name}“.${p.moved ? ` ${fmt.int(p.moved)} Spieler sind umgezogen.` : ''}`,
    sequelLost: (p) => `Der Name „${p.of}“ gehört jetzt ${buyers[p.buyer]}. Mit „${p.name}“ endet die Reihe.`,
    rival: (p) => `${p.studio} kündigt „${p.name}“ an: ${genres[p.genre].name}, in ${fmt.inDays(p.days)}.`,
    rivalFlop: (p) => `„${p.name}“ von ${p.studio} ist gefloppt. Du hast natürlich nie gezittert.`,
    rivalOut: (p) => `„${p.name}“ schlägt ein. ${p.hit ? `${p.hit === 1 ? 'Eines deiner Spiele verliert' : `${p.hit} deiner Spiele verlieren`} ${fmt.int(p.loss)}\u00a0% Spieler.` : p.held ? 'Deine Spieler bleiben, du hast gerade etwas Neues.' : 'Dich trifft es nicht.'}`,
    rivalOver: (p) => `Der Rummel um das Genre ${genres[p.genre].name} ist vorbei.`,
    challengeDone: (p) => `Challenge beendet: ${fmt.money(p.score)}.`,
    fashion: (p) => `${genres[p.genre].name} ist ${fmt.days(p.days)} lang angesagt: +${p.bonus}\u00a0% Spieler zum Start.`,
    fashionOver: (p) => `${genres[p.genre].name} ist wieder so angesagt wie Faxgeräte.`,
    dilemma: (p) => `Streit um „${p.name}“: ${topics[p.topic].core[0]} gegen ${topics[p.topic].casual[0]}.`,
    dilemmaDone(p) {
      const who = topics[p.topic];
      const text = { core: `${who.core[0]} jubeln über „${p.name}“.`, casual: `${who.casual[0]} jubeln über „${p.name}“.`, bothGood: `Kompromiss für „${p.name}“ hält. Alle leicht unzufrieden, also perfekt.`, bothBad: `Der Kompromiss für „${p.name}“ ärgert beide Seiten.`, ignore: `Streit um „${p.name}“ ausgesessen.` }[p.outcome];
      return `${text} Reviews ${fmt.signed(p.reviews)}, Spieler ${fmt.signed(p.players)}\u00a0%.`;
    },
    goal: (p) => `Ziel erreicht: ${fmt.money(p.amount)}. ${['Die Miete steht.', 'Vierstellig. Mama ist beruhigt.', 'Das ist jetzt offiziell ein Studio.', 'Jemand hat „Imperium“ gesagt.', 'Ein Vermögen. Das war der Plan.', 'Eine halbe Million. Der Steuerberater schickt Blumen.', 'Zwei Millionen. Es gibt jetzt einen Obstkorb.'][p.index] ?? ''}`,
  },
};
