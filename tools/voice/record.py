#!/usr/bin/env python3
"""Records every phrase of the app's voice with a Fish Audio voice and writes
voice/<voice-name>/<slug>.mp3.

The Fish key never leaves the speech server: phrases are sent over SSH to a
container that provides `audio.api.fish_speech`, the MP3 bytes come back.

usage:
    node tools/voice/phrases.mjs > /tmp/phrases.json
    VOICE_SSH_TARGET=user@host python3 tools/voice/record.py /tmp/phrases.json /tmp/voice-raw

Options via environment:
    VOICE_SSH_TARGET   ssh target of the speech server (required)
    VOICE_COMPOSE_DIR  compose directory on the server (default /opt/jarvis/compose/core)
    VOICE_SERVICE      compose service with audio.api (default jarvis-core)
    VOICE_ID           Fish voice id (default kyra-fish-8, "Tarvi 4")
    VOICE_ONLY         comma-separated slugs to record again (ignores the cache)

Raw downloads are cached in the given raw directory, finished files are written
to voice/tarvi-4 relative to the repository.
"""
import base64
import concurrent.futures
import json
import os
import shlex
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "voice" / "tarvi-4"

TARGET = os.environ.get("VOICE_SSH_TARGET")
COMPOSE_DIR = os.environ.get("VOICE_COMPOSE_DIR", "/opt/jarvis/compose/core")
SERVICE = os.environ.get("VOICE_SERVICE", "jarvis-core")
VOICE_ID = os.environ.get("VOICE_ID", "kyra-fish-8")
BATCH_SIZE = 25
PARALLEL = 3

# runs inside the speech container: reads [{slug, text}], prints one JSON line per phrase
REMOTE = f"""
import sys, json, base64
from audio.api import fish_speech
for item in json.load(sys.stdin):
    try:
        data = fish_speech(item['text'], 'read', {VOICE_ID!r})
        print(json.dumps({{'slug': item['slug'], 'mp3': base64.b64encode(data).decode()}}), flush=True)
    except Exception as e:
        print(json.dumps({{'slug': item['slug'], 'error': str(e)[:300]}}), flush=True)
"""


# how the operators are written for the voice, chosen by listening (the punctuation changes the intonation)
OPERATOR_TEXTS = {"plus": "… plus", "minus": "Minus.", "mal": "Mal,", "durch": "Durch."}

# phrases set back against the numbers, in dB (plus sounded too stressed)
GAIN_OFFSETS = {"plus": -3.0}


def spoken_text(text):
    """Numbers are spoken as a complete utterance, the connecting words as plain words."""
    if text in OPERATOR_TEXTS:
        return OPERATOR_TEXTS[text]
    if text == "tausend":
        return text
    return text[0].upper() + text[1:] + "."


def record_batch(batch):
    command = f"cd {shlex.quote(COMPOSE_DIR)} && docker compose exec -T {shlex.quote(SERVICE)} python -c {shlex.quote(REMOTE)}"
    payload = json.dumps([{"slug": p["slug"], "text": spoken_text(p["text"])} for p in batch]).encode()
    result = subprocess.run(
        ["ssh", "-F", "/dev/null", "-o", "BatchMode=yes", "-o", "ConnectTimeout=15", TARGET, command],
        input=payload, capture_output=True, timeout=900)
    lines = [json.loads(line) for line in result.stdout.decode().splitlines() if line.startswith("{")]
    if not lines:
        raise RuntimeError(result.stderr.decode()[-500:])
    return lines


TARGET_LOUDNESS = -17.0  # LUFS
MAX_TRUE_PEAK = -1.5     # dBTP


def measure(raw_file):
    """Integrated loudness and true peak of a file."""
    output = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(raw_file), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True, check=True).stderr.decode()
    stats = json.loads(output[output.rindex("{"):output.rindex("}") + 1])
    return float(stats["input_i"]), float(stats["input_tp"])


def finish(raw_file, out_file):
    """Trims silence, one constant gain, soft fades, mono MP3.

    The gain is the same for the whole file: loudnorm's dynamic mode (which it
    uses for clips this short) pumps by several dB within a word and makes the
    voice sound choppy. The fades start in the kept silence and end in the
    natural decay, so neither edge clicks, also when the app joins phrases.
    """
    loudness, true_peak = measure(raw_file)
    gain = min(TARGET_LOUDNESS - loudness, MAX_TRUE_PEAK - true_peak) + GAIN_OFFSETS.get(Path(out_file).stem, 0)
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-y", "-i", str(raw_file), "-af",
        "silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.04,"
        "areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.12,areverse,"
        f"volume={gain:.2f}dB,"
        "afade=t=in:d=0.03:curve=qsin,areverse,afade=t=in:d=0.09:curve=qsin,areverse,aresample=44100",
        "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "64k", str(out_file)], check=True)


def main():
    if not TARGET:
        sys.exit("VOICE_SSH_TARGET is not set")

    phrases = json.loads(Path(sys.argv[1]).read_text())
    raw_dir = Path(sys.argv[2])
    raw_dir.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    only = {s for s in os.environ.get("VOICE_ONLY", "").split(",") if s}
    if only:
        for slug in only:
            (raw_dir / f"{slug}.mp3").unlink(missing_ok=True)

    todo = [p for p in phrases if not (raw_dir / f"{p['slug']}.mp3").exists()]
    print(f"{len(phrases)} phrases, {len(todo)} to record", flush=True)

    batches = [todo[i:i + BATCH_SIZE] for i in range(0, len(todo), BATCH_SIZE)]
    failed = []
    done = 0

    with concurrent.futures.ThreadPoolExecutor(PARALLEL) as pool:
        for future in concurrent.futures.as_completed([pool.submit(record_batch, b) for b in batches]):
            try:
                lines = future.result()
            except Exception as e:
                print("batch failed:", e, flush=True)
                continue
            for line in lines:
                if "mp3" in line and len(line["mp3"]) > 1000:
                    (raw_dir / f"{line['slug']}.mp3").write_bytes(base64.b64decode(line["mp3"]))
                    done += 1
                else:
                    failed.append(line)
            print(f"recorded {done}/{len(todo)}", flush=True)

    for line in failed:
        print("failed:", line.get("slug"), line.get("error"), flush=True)

    for phrase in phrases:
        raw_file = raw_dir / f"{phrase['slug']}.mp3"
        out_file = OUT / f"{phrase['slug']}.mp3"
        if raw_file.exists() and (only and phrase["slug"] in only or not out_file.exists()
                                  or out_file.stat().st_mtime < raw_file.stat().st_mtime):
            finish(raw_file, out_file)

    print("finished:", len(list(OUT.glob("*.mp3"))), "files in", OUT, flush=True)


if __name__ == "__main__":
    main()
