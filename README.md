# Zwanzigeins-App

*Web-App zum Erproben der unverdrehten Zahlensprechweise.*

Da die Zielgruppe auf absehbare Zeit aus dem deutschen Sprachraum stammt, 
wählen wir **deutsch** als Sprache für das Projekt-Management und *Issues*.

In Quellcodes und anderen Entwickler-Dokumenten verwenden wir hingegen **englisch**.

Die App wird unter [https://zwanzigeins.jetzt/app](https://zwanzigeins.jetzt/app/) bereitgestellt.

## Project Introduction

This project is a static web-application based on JavaScript in version ES6. The
technological approach is very minimalist, no JS-framework, no real CSS-framework.
If you have some web-developing-experience, you should be able to get a good understanding 
of the entire source code quickly.


## Design

The interface follows the look of a squared maths exercise book ("Rechenheft"):
paper, a faint grid and digits in their own boxes, with the green arrow of the
logo as the brand colour. Every game has its own tone (green, violet, amber),
set with `data-tone` on a page. Design tokens and form controls live in
`css/framework.css`, the screens in `css/zwanzigeins-app.css`, shared dialogs,
toasts, haptics and confetti in `js/ui.js`. Light and dark themes and
`prefers-reduced-motion` are supported.

## Voice

Numbers are spoken by a recorded voice ("Tarvi 4", Fish Audio) by default; the
device's speech synthesis remains available in the settings and takes over
when a recording cannot be loaded.

- `voice/tarvi-4/<slug>.mp3` holds one file per phrase: every number from 0 to
  1000 in all five speech modes plus the words *null, ein, tausend, plus,
  minus, mal, durch* (1917 files, mono MP3). Larger numbers and arithmetic
  tasks are played as a sequence of these phrases.
- `js/voice-catalog.js` defines the phrases, their file names and how a text
  is split into phrases. The app and the recording tools share it.
- `js/voice-cache.js` stores played files and, in the background, all files
  of the selected speech mode in the service worker's cache, so the voice
  works offline. With data saver enabled only played files are stored.
- The speech rate setting changes the playback rate with preserved pitch.

The CSV column `Experiment-Modus` is `ja` when a game was played with the
recorded voice. Until November 2026 it meant the former Chrome recordings of
the numbers 1 to 100.

To record the files again (needs SSH access to a server providing the Fish key):

```
node tools/voice/phrases.mjs > /tmp/phrases.json
VOICE_SSH_TARGET=user@host python3 tools/voice/record.py /tmp/phrases.json /tmp/voice-raw
python3 tools/voice/verify.py /tmp/phrases.json > /tmp/voice-report.json   # needs faster-whisper
```

## Prerequisites

You need to install these programs into your operating system:

* Git (latest)
* NodeJS (version 8 or later)
* NPM (node package manager, version 4 or later)

Use a search-engine for details on installation.

After installation you should be able to call these commands from terminal:

```
git --version
node --version
npm --version
```

Now clone this repository, install the required *NodeJS*-dependencies and start the local webserver:

```
git clone https://github.com/zwanzigeins/zwanzigeins-app.git
cd zwanzigeins-app
npm install
npx ws
```

Point your browser to <http://localhost:8000/zwanzigeins-app.html>. You should see the 
Zwanzigeins-App in development mode. Any changes to source files should become directly visible on page-reload.
