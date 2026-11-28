#!/usr/bin/env python3
"""Checks recorded phrases with speech recognition (faster-whisper).

usage: python3 tools/voice/verify.py phrases.json [model] [slug,slug,...] > report.json

The recognizer is primed with spelled-out examples of all speech modes, so it
writes words instead of digits. A phrase passes only if the heard words match
the phrase word by word, in the same order: "dreißig sieben" must not come out
as "siebenunddreißig". That is the point of the app, so the order is what the
check is about.
Spaces, hyphens, case and punctuation are ignored ("Dreißigsieben." passes).

Failures are not necessarily bad recordings: the recognizer misspells words
("dreizig", "Achzehn") and the examples can steer it ("vierzehn" heard as
"vierzig"). Check failures again with the medium model and, for the remaining
ones, transcribe without the prompt (digits allowed) before recording again.
Needs `pip install faster-whisper`.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy
from faster_whisper import WhisperModel

REPO = Path(__file__).resolve().parents[2]
VOICE_DIR = REPO / "voice" / "tarvi-4"


def load_audio(file):
    """Decodes with ffmpeg to 16 kHz mono float samples, padded with some silence."""
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(file), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    samples = numpy.frombuffer(pcm, numpy.int16).astype(numpy.float32) / 32768
    silence = numpy.zeros(8000, numpy.float32)
    return numpy.concatenate([silence, samples, silence])


def squeeze(text):
    """'Dreißig-sieben.' -> 'dreißigsieben'"""
    return re.sub(r"[^a-zäöüß]", "", text.lower())


# spelled-out examples in all speech modes, the recognizer continues in this style
PROMPT = ("Dreißig sieben. Siebenunddreißig. Zehn eins. Elf. Achtzig neun. Hundert zehn null. "
          "Fünfhundert siebzig fünf. Zweihundert vierundvierzig. Neunzig null. Plus. Minus. Mal. Durch.")


def main():
    phrases = json.loads(Path(sys.argv[1]).read_text())
    model = WhisperModel(sys.argv[2] if len(sys.argv) > 2 else "small", device="cpu", compute_type="int8")
    if len(sys.argv) > 3:
        only = set(sys.argv[3].split(","))
        phrases = [p for p in phrases if p["slug"] in only]
    report = []
    for phrase in phrases:
        file = VOICE_DIR / f"{phrase['slug']}.mp3"
        segments, _ = model.transcribe(load_audio(file), language="de", beam_size=5, vad_filter=False,
                                       condition_on_previous_text=False, initial_prompt=PROMPT,
                                       without_timestamps=True)
        heard = " ".join(s.text.strip() for s in segments).strip()
        ok = squeeze(heard) == squeeze(phrase["text"])
        report.append({"slug": phrase["slug"], "text": phrase["text"], "heard": heard, "ok": ok})
        print(("ok  " if ok else "FAIL"), phrase["text"], "->", heard, file=sys.stderr, flush=True)
    print(json.dumps(report, ensure_ascii=False, indent=1))
    failed = [r for r in report if not r["ok"]]
    print(f"{len(report) - len(failed)}/{len(report)} ok", file=sys.stderr)


if __name__ == "__main__":
    main()
