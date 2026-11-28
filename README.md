# Zwanzigeins-App

*Web-App zum Erproben der unverdrehten Zahlensprechweise.*

Da die Zielgruppe auf absehbare Zeit aus dem deutschen Sprachraum stammt,
wählen wir **Deutsch** als Sprache für Projekt-Management, *Issues* und
Dokumentation.

Im Quellcode (Bezeichner und Kommentare) verwenden wir hingegen **Englisch**.

Die App wird unter [https://zwanzigeins.jetzt/app](https://zwanzigeins.jetzt/app/) bereitgestellt.

## Über das Projekt

Die App ist eine statische Web-Anwendung in JavaScript (ES6). Der technische
Ansatz ist bewusst minimalistisch: kein JS-Framework und kein echtes
CSS-Framework. Mit etwas Erfahrung in der Web-Entwicklung verschaffst du dir
schnell einen Überblick über den gesamten Quellcode.

## Design

Die Oberfläche orientiert sich an einem karierten Rechenheft: Papier, ein
feines Raster und Ziffern in eigenen Kästchen, dazu der grüne Pfeil aus dem
Logo als Markenfarbe. Jedes Spiel hat einen eigenen Ton (grün, violett,
bernstein), der über `data-tone` an der Seite gesetzt wird.

- `css/framework.css` enthält die Design-Tokens und Formular-Elemente.
- `css/zwanzigeins-app.css` enthält die einzelnen Bildschirme.
- `js/ui.js` enthält gemeinsame Dialoge, Toasts, Haptik und Konfetti.

Hell- und Dunkelmodus sowie `prefers-reduced-motion` werden unterstützt.

## Stimme

Standardmäßig spricht eine aufgenommene Stimme („Tarvi 4“, Fish Audio) die
Zahlen. Die Sprachsynthese des Geräts bleibt in den Einstellungen wählbar und
springt ein, wenn eine Aufnahme nicht geladen werden kann.

- `voice/tarvi-4/<slug>.mp3` enthält eine Datei pro Phrase: jede Zahl von 0
  bis 1000 in allen fünf Sprechweisen sowie die Wörter *null, ein, tausend,
  plus, minus, mal, durch* (1917 Dateien, Mono-MP3). Größere Zahlen und
  Rechenaufgaben werden als Folge dieser Phrasen abgespielt.
- `js/voice-catalog.js` legt die Phrasen und ihre Dateinamen fest und
  bestimmt, wie ein Text in Phrasen zerlegt wird. App und Aufnahme-Werkzeuge
  nutzen diese Datei gemeinsam.
- `js/voice-cache.js` speichert abgespielte Dateien und lädt im Hintergrund
  alle Dateien der gewählten Sprechweise in den Cache des Service Workers,
  damit die Stimme auch offline funktioniert. Ist der Datensparmodus aktiv,
  werden nur abgespielte Dateien gespeichert.
- Die Einstellung für das Sprechtempo ändert die Abspielgeschwindigkeit, die
  Tonhöhe bleibt dabei erhalten.

Die CSV-Spalte `Experiment-Modus` steht auf `ja`, wenn ein Spiel mit der
aufgenommenen Stimme gespielt wurde. Bis November 2026 bezeichnete sie die
früheren Chrome-Aufnahmen der Zahlen 1 bis 100.

So werden die Dateien neu aufgenommen (dafür ist SSH-Zugang zu einem Server
nötig, der den Fish-Schlüssel bereitstellt):

```
node tools/voice/phrases.mjs > /tmp/phrases.json
VOICE_SSH_TARGET=user@host python3 tools/voice/record.py /tmp/phrases.json /tmp/voice-raw
python3 tools/voice/verify.py /tmp/phrases.json > /tmp/voice-report.json   # benötigt faster-whisper
```

## Voraussetzungen

Folgende Programme müssen installiert sein:

* Git (aktuelle Version)
* NodeJS (Version 8 oder neuer)
* NPM (Node Package Manager, Version 4 oder neuer)

Hinweise zur Installation findest du über eine Suchmaschine.

Danach sollten diese Befehle im Terminal funktionieren:

```
git --version
node --version
npm --version
```

Jetzt klonst du das Repository, installierst die nötigen
*NodeJS*-Abhängigkeiten und startest den lokalen Webserver:

```
git clone https://github.com/zwanzigeins/zwanzigeins-app.git
cd zwanzigeins-app
npm install
npx ws
```

Öffne im Browser <http://localhost:8000/zwanzigeins-app.html>. Dort läuft die
Zwanzigeins-App im Entwicklungsmodus. Änderungen an den Quelldateien siehst du
direkt nach dem Neuladen der Seite.
