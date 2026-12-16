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

## Veröffentlichen (GitHub Pages)

Code in ein öffentliches Repo hochladen, dort unter Settings → Pages als Source
"GitHub Actions" wählen.

## Aufbau

- `client/src/net/lobby.ts`    Regeln, laufen beim Gastgeber
- `client/src/net/session.ts`  Verbindung über PeerJS (öffentlicher Vermittlungsdienst)
- `shared/`                    Raummaße und Kollision
