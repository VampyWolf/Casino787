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

## Arbeiten an der Bar

Hinter die Theke stellen und E drücken. Über den Gästen steht, was sie wollen: E an der Theke mixt,
E beim Gast bedient. Jedes Getränk wird sofort bezahlt (10, dazu 2 fürs Shaken und 3 Trinkgeld).
Q beendet die Schicht jederzeit. Nicht rennen (Umschalt), sonst ist das Glas leer.
Gratis neu anfangen gibt es nicht. Werte stehen in `shared/bar.ts`.

## Veröffentlichen (GitHub Pages)

Code in ein öffentliches Repo hochladen, dort unter Settings → Pages als Source
"GitHub Actions" wählen.

## Modelle

Figuren und Möbel: Mini Characters und Furniture Kit von Kenney (www.kenney.nl), CC0.
Teppich und Tapete sind selbst gezeichnet (`client/src/textures.ts`).

## Aufbau

- `client/src/net/lobby.ts`    Regeln, laufen beim Gastgeber
- `client/src/net/session.ts`  Verbindung über PeerJS (öffentlicher Vermittlungsdienst)
- `shared/`                    Raummaße und Kollision
