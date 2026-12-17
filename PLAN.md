# Plan: Roulette und Blackjack

Zum Einstieg reicht diese Datei, der Rest steht in `README.md`.

## Fertig

- Regeln: `shared/roulette.ts` (europäisch, eine Null) und `shared/blackjack.ts` (ohne Teilen, Geber steht ab 17, Blackjack 3:2)
- Tests: `test/tables.test.ts`
- Kartenbilder: `client/public/cards/`, Name `card{Hearts|Diamonds|Spades|Clubs}{2…10|J|Q|K|A}.png`, Rückseite `cardBack_red1.png`
- Sounds: `client/public/sounds/` (Mischen, Legen, Schieben, Fächern, Chips)
- Alles Kenney, CC0. Noch nichts davon ist im Spiel zu sehen.

## Offen, in dieser Reihenfolge

1. **Platz im Raum** (`shared/world.ts`, `client/src/scene.ts`): je ein Tisch an der rechten Wand, den Automaten gegenüber.
   Tische dürfen nicht im Weg stehen (ausdrücklicher Wunsch).
2. **Blackjack beim Gastgeber** (`client/src/net/lobby.ts`, `session.ts`): Einsatz, Karte, Halten, Verdoppeln.
   Deck und verdeckte Geberkarte bleiben beim Gastgeber und werden nicht mitgeschickt.
3. **Blackjack-Fenster** (`client/src/blackjack/panel.ts`): Karten, Austeil-Animation, Sounds.
4. **Roulette beim Gastgeber:** setzen, drehen, auszahlen.
5. **Roulette-Fenster:** Wettfeld und Kessel (`WHEEL` gibt die Reihenfolge).
6. Gewinn-Animation mitbenutzen: `createCelebration` aus `client/src/slots/celebrate.ts`.

Empfehlung: erst Blackjack ganz fertig, dann Roulette.

## Vor dem Bauen entscheiden

- Spielt jeder allein gegen den Geber (einfacher, Vorschlag) oder gemeinsam an einem Tisch mit Reihenfolge?
- Gilt die Streak nur an der Slotmaschine (Vorschlag) oder auch an den Tischen?
- Einsätze wie bei den Automaten (25/50/100 erst mit Skill) oder frei wählbar?

## Später

Geheimes Hinterzimmer mit Russischem Roulette (Revolver von Quaternius liegt in den Downloads).

## Neue Dateien in den Downloads (16.12.2026), noch nicht eingebaut

- `slot-machine.glb` von vinish.dev/free-3d-models/casino, **CC BY 4.0: vinish.dev muss genannt werden**
  (in der README und sichtbar im Spiel, z. B. eine Zeile im Eintrittsfenster).
- `mixkit-slot-machine-win-alert-1931.wav`, `mixkit-slot-machine-random-wheel-1930.wav`,
  `mixkit-slot-machine-win-1928.wav`: Mixkit-Lizenz. Vor dem Hochladen ins öffentliche Repo die Bedingungen lesen.
- `kenney_interface-sounds.zip`: CC0.

## Neue Ideen (17.12.2026)

### Artefakte
- Aus Truhen im Shop. Verschiedene Truhen bevorzugen verschiedene Arten; die billige gibt vor allem gewöhnliche.
- Inventar, mehrere Kopien möglich, höchstens 5 ausgerüstet.

| Art | Wirkung |
|---|---|
| Gewöhnlich | kleine Stat-Boosts (z. B. Glück), keine Wechselwirkungen |
| Episch | kleine Boosts, verstärkt andere Artefakte (doppelt auslösen, 1:3-Chance auf doppelt, 20 % stärker) |
| Riskant | seltener als gewöhnlich, häufiger als legendär; guter Boost mit Risiko (z. B. 30 % mehr Zitronen, bei zwei Siebenen −500) |
| Legendär | starke Boosts, selten, aus teuren Truhen |
| Geheim | am seltensten, sehr stark, gute Wirkung auf andere; nur eines gleichzeitig ausgerüstet |
| Bar | Vorteile beim Arbeiten an der Bar |

### Skilltree
- Meilensteine mit Wow-Effekt und sprunghaft mehr Einkommen (erster Vorschlag: alles ×2). Teuer, danach werden Upgrades viel teurer.
- Autospin (**erst später**): dreht von selbst, kleinere Einsätze und weniger Ertrag als von Hand; kann auch Verlust bringen.

### Vorgeschlagene Reihenfolge
1. Fortschritt speichern (Guthaben, Skills, Artefakte), sonst sind seltene Funde nach dem Schließen weg.
2. Artefakt-Regeln mit Tests in `shared/artifacts.ts` (Arten, Truhen, Wirkungen, Reihenfolge der Verstärker).
3. Shop, Truhen-Öffnen, Inventar mit 5 Plätzen.
4. Meilensteine im Skilltree, Balance zusammen mit den Artefakten.
5. Slot-Modell (vinish.dev nennen) und Sounds.
6. Blackjack, dann Roulette (oben).
7. Autospin.

### Annahmen, bis etwas anderes gesagt wird
- Kopien desselben Artefakts dürfen mehrere Plätze belegen und addieren sich (außer geheime).
- Guthaben fällt durch riskante Artefakte nie unter 0.

## Stand 17.12.2026

Fertig: Speichern, Artefakte mit Shop und Inventar, Meilensteine, Tausenderpunkte, Slot-Modell und Töne (M schaltet stumm).
Offen: Balance nach dem Testen. Alle Punkte aus der Idee sind gebaut, auch das Hinterzimmer.
Vor dem Hochladen klären: Mixkit-Töne sind per `.gitignore` ausgenommen, online spielt der Kenney-Ersatz.
Testguthaben 300.000 gibt es nur im Entwicklungsserver (`client/src/net/session.ts`).

Ebenfalls fertig (17.12.): Studio-Intro, Pausenmenü (Einstellungen folgen später), Symbol-Äste mit Sternstunde, gemischte Paare als Artefakte, Springen, Kollision der Möbel, Bar-Deko.
Testguthaben im Entwicklungsserver jetzt 100.000.000.
