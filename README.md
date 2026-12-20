# Casino

Browser-Casino mit Spielgeld, Peer-to-Peer ohne eigenen Server.

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run typecheck

## Spielen

Wer die Seite ohne Einladung öffnet, eröffnet ein Casino und ist Gastgeber.
"Einladungslink kopieren" und an die Freunde schicken (höchstens 8 Spieler).
Schließt der Gastgeber seinen Tab, ist die Runde vorbei.

Steuerung: WASD oder Pfeiltasten. Ins Spiel klicken zum Umsehen, Esc gibt die Maus frei.

## Slotmaschine

Jeder startet mit 100 Spielgeld und zehn Drehs Anfängerglück. An einen roten Automaten gehen, E drücken, Leertaste dreht.
E abseits der Automaten (oder im Automatenfenster) öffnet den Skilltree. Ohne Skills fließen rund 83 %
der Einsätze zurück, mit den ersten beiden rund 103 %, voll ausgebaut fast 200 %.
Werte und Preise stehen in `shared/slots.ts`. Zufall und Kontostände rechnet der Gastgeber.

## Streak

Treffer in Folge zählen mehr (1×, 1,5×, 2×, 2,5×, höchstens 3×), eine Niete beendet die Streak.
Treffer durch Anfängerglück zahlen einfach und ändern die Streak nicht. Werte stehen in `shared/slots.ts`.

## Speichern

Guthaben, Skills und Artefakte merkt sich der Browser des Gastgebers (localStorage). Mitspieler werden an
einem zufälligen Schlüssel in ihrem Browser erkannt. Öffnet jemand anderes das Casino, beginnt man dort neu.

## Treffpunkt

- **Chat:** Enter öffnet die Eingabe, die Ziffern 1 bis 4 sagen einen Schnellsatz. Die Nachricht steht als Sprechblase über der Figur
  und im Verlauf rechts unten. Der Gastgeber begrenzt Länge und Tempo (`shared/chat.ts`).
- **Glücksrad:** G, einmal pro Berliner Kalendertag. Der Gastgeber würfelt, je mehr Tage in Folge, desto größer der Bonus (`shared/daily.ts`).
- **Erfolge:** 23 Ziele mit Belohnung, Liste im Pausenmenü (`shared/achievements.ts`). Die Zähler stehen im Spielstand.
- **Rangliste:** L, alle im Casino nach Guthaben.
- **Einstellungen:** Pausenmenü, Lautstärke, Maus, Kameraabstand, Grafik, weniger Bewegung, Chat, FPS (`client/src/settings.ts`).

## Icons

Die Icons der Artefakte und Truhen stammen von [game-icons.net](https://game-icons.net) (Lorc, Delapouite, Skoll,
Caro Asercion, CC BY 3.0); die Namen stehen in `client/public/icons/LICENSE.txt`.

## Artefakte

Truhen gibt es am Shop-Stand (E). I öffnet überall das Inventar, fünf Plätze lassen sich belegen.
60 Artefakte, von jeder Art zehn: gewöhnlich, episch, riskant, legendär, geheim (nur eines gleichzeitig) und
Bar. Die Sammlung zeigt, wie viele von jeder Art schon gefunden sind, lässt sich nach Art filtern und verrät
bei Unbekanntem, in welchen Truhen es steckt. Neben Glück, Gewinn und der Häufigkeit der Symbole gibt es
Nieten-Rückgabe, Kombo-Zuschläge und an der Bar Shaken-Bonus und längere Serien. Werte in `shared/artifacts.ts`.

## Meilensteine

Goldrausch (15.000) verdoppelt alle Gewinne und den Barlohn, Jackpotfieber (750.000) verdreifacht noch einmal.
Dahinter liegen teure Upgrades. Werte in `shared/slots.ts`.

Zum Testen startet der lokale Entwicklungsserver (`npm run dev`) mit mindestens 300.000; die veröffentlichte
Seite nicht.

## Kombos

Im Hauptbaum hinter den Goldenen Walzen: Die Kombo-Lehre schaltet Symbolpaare frei (Kirsche + Diamant,
Zitrone + Diamant, später Glocke + Stern und Stern + Sieben). Liegen beide irgendwo auf den Walzen, gibt es
einen Zuschlag zum Einsatz, dazu zählen Meilensteine. Er kommt on top, ist kein Treffer und lässt die Streak
in Ruhe. Die Zug-Skills (Kirschen oder Zitronen ziehen Diamanten) machen das zweite Symbol wahrscheinlicher
und die Kombo etwas teurer bezahlt. Werte in `shared/slots.ts`.

## Autospin

Später Skill hinter der Glanzpolitur. **P** schaltet ihn ein: Alle 10 s wird nebenbei mit 25, 100 oder
250 gedreht, egal wo man steht. Er zahlt nur die Hälfte eines Gewinns und kennt weder Streak noch Artefakte,
einzelne Phasen können also Verlust bringen. Ohne Geld für den Einsatz hält er an. Vier Skills bauen ihn aus,
je zwei Stufen: Autotempo (alle 5 s, dann 3 s), Autolohn (75 %, dann 100 % eines Gewinns), Auto-Artefakte
(Artefakte wirken zur Hälfte, dann voll) und Auto-Skills (Streak, Zweite Chance, Magnet, Sog, Zug und Kombos
wirken zur Hälfte, dann voll). Werte in `shared/slots.ts`.

## Skilltree

Die Karte lässt sich mit gedrückter Maustaste verschieben. Das Mausrad zoomt (auch + und −, 0 setzt zurück),
zum Überblick über alle vier Spiele.

## Blackjack

Tisch an der rechten Wand, E drücken. Jeder spielt allein gegen den Geber: Leertaste gibt und zieht,
H hält, V verdoppelt. Blackjack zahlt 3:2, der Geber steht ab 17, Teilen gibt es nicht. Slot-Meilensteine,
Streak und Artefakte wirken hier nicht. Der eigene Skilltree hat 25 Skills in vier Ästen: Karten und Geber
(Blackjack-Bonus bis Kartenlegende), Asse und Zwanziger, Verdoppeln und Serien (bis zum Röntgenblick auf
die verdeckte Karte), Starthände und Farben. Regeln in `shared/blackjack.ts`, Skills in `shared/tableskills.ts`.

## Roulette

Tisch an der rechten Wand, E drücken. Chip wählen, Felder anklicken, Leertaste dreht, Rücktaste räumt ab.
Europäisch mit einer Null; je Feld höchstens der größte freigeschaltete Einsatz. 23 Skills: Nullschutz und
Grünes Licht, Glückszahl mit Heißer Zahl und Zwilling, Chancen-Fans je Farbe, Dutzende und Kolonnen,
Nachbarn mit Verlustbremse, Streuer und „Jede Fünfte“, ein schnellerer Kessel und die Kesselkönige.
Regeln in `shared/roulette.ts`.

## Poker-Raum

Dritter Raum hinter Roulette (2.500.000, Tür in der Roulette-Rückwand). Videopoker: fünf Karten, mit 1–5
halten, Leertaste tauscht. Zahltafel von Paar (Buben oder besser) bis Royal Flush (250×). Gemischt wird
nur beim Gastgeber. 20 Skills: tiefere Paare, Prämien für jede Hand, Joker, Haltehilfe, Glückskarte, zweiter
Tausch, Siegesserie, Trostpreis, die Risikoleiter (Rot oder Schwarz, bis zu dreimal) und Pokerkönige.
Regeln in `shared/poker.ts`, Skills in `shared/pokerskills.ts`.

## Geheimes Hinterzimmer

Ein Stück der Rückwand ist keine Wand. Drinnen: Russisch Roulette um Spielgeld, ab zwei Spielern.
Wer mitspielt, setzt sein ganzes Guthaben; der Letzte bekommt alles, die anderen fangen mit 100 neu an
(Skills und Artefakte bleiben). Nach 20 s wird für Trödler abgedrückt; wer die Seite verlässt, scheidet aus.
Revolver: Quaternius, CC0.

## Skilltree: Symbol-Äste

Je Symbol ein Ast: häufiger, Sog zum Drilling, höhere Auszahlung (Paare oder Drilling). Kirschen und
Zitronen sind von Anfang an offen, Glocken und Sterne ab Jackpotfieber, Diamanten und Siebenen ab
Sternstunde. Gemischte Paare bringen die Artefakte Obstsalat, Sternenläuten und Zuckerdiamant.

## Steuerung

Unter Esc → Controls lassen sich die Tasten der Welt umbelegen (gespeichert im Browser). Die Tasten in den
Spielfenstern sind fest.

## Aufbau

Die Slotmaschinen, das Hauptspiel, stehen als Insel mitten im Raum.

## Spielstand

Jeder behält Guthaben, Skills und Artefakte im eigenen Browser (Local Storage) und bringt sie beim
Beitreten mit, auch bei einem anderen Gastgeber. Wer seine Browserdaten löscht, fängt neu an. Schummeln
ist damit möglich, für eine Runde unter Freunden ist das in Kauf genommen.

## Arbeiten an der Bar

Hinter die Theke stellen und E drücken. Über den Gästen steht, was sie wollen: E an der Theke mixt,
E beim Gast bedient. Jedes Getränk wird sofort bezahlt: Grundlohn je Rezept (10 bis 26), 2 fürs Shaken
(4 bei perfektem Treffer in der Mitte der Zone), bis zu 8 Trinkgeld, das mit der Geduld des Gastes
schmilzt. Gäste gehen nach 50 s. Wer ohne Fehler Getränk um Getränk bedient, baut eine Serie auf (je +10 %,
bis ×2); ein Fehler, ein gehender Gast oder 45 s Pause beenden sie. Der Rang folgt den servierten Getränken
(Lehrling, Mixer, Barkeeper, Meister, Legende) und gibt bis zu +100 % Lohn und neue Rezepte; Cocktails mit
vier Zutaten gibt es ab Barkeeper. Stammgäste mit Stern zahlen das Dreifache, der Cocktail des Tages die
Hälfte mehr, und in der letzten Minute jeder zehnten Minute ist Happy Hour (doppeltes Trinkgeld,
ein Viertel mehr Lohn, Gäste kommen doppelt so schnell). Q beendet die Schicht jederzeit. Nicht rennen
(Umschalt), sonst ist das Glas leer. Gratis neu anfangen gibt es nicht. Werte stehen in `shared/bar.ts`.

## Veröffentlichen (GitHub Pages)

Code in ein öffentliches Repo hochladen, dort unter Settings → Pages als Source
"GitHub Actions" wählen.

## Modelle

Figuren und Möbel: Mini Characters und Furniture Kit von Kenney (www.kenney.nl), CC0.
Slotmaschine: [vinish.dev](https://vinish.dev/free-3d-models/casino), CC BY 4.0.
Töne: Kenney (CC0). Lokal zusätzlich Mixkit-Töne in `client/public/sounds/mixkit/`, wegen ihrer Lizenz nicht im Repo.
Teppich und Tapete sind selbst gezeichnet (`client/src/textures.ts`).

## Aufbau

- `client/src/net/lobby.ts`    Regeln, laufen beim Gastgeber
- `client/src/net/session.ts`  Verbindung über PeerJS (öffentlicher Vermittlungsdienst)
- `shared/`                    Raummaße und Kollision
