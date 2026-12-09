"""Encode the TTS WAVs (tools/gen_voices.ps1) into assets/audio/es/<key>.ogg and .mp3.

Usage: python tools/encode_voices.py [--src build_cache/voices_wav] [--script assets/audio/guion_voces.json] [--dst assets/audio/es]
- reads the script grouped by activity ({"section": {"key": "text"}}), skipping "_..." entries
- keys in "_grabaciones_humanas" are never overwritten (human recordings)
- trims leading/trailing silence (keeps 60 ms), normalises peak to -1 dBFS, mono 24 kHz
- removes .ogg/.mp3 files whose key no longer exists in the script
Requires: numpy, soundfile (libsndfile with Vorbis + MP3).
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import soundfile as sf

RATE = 24000


def script_keys(path: Path) -> tuple[list[str], set[str]]:
    doc = json.loads(path.read_text(encoding="utf-8"))
    human = set(doc.get("_grabaciones_humanas", []))
    keys: list[str] = []
    for sec, entries in doc.items():
        if sec.startswith("_"):
            continue
        for k in entries:
            if k in keys:
                raise SystemExit(f"duplicate key in script: {k}")
            keys.append(k)
    return keys, human


def resample(x: np.ndarray, src: int, dst: int) -> np.ndarray:
    if src == dst:
        return x
    n = int(round(len(x) * dst / src))
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def trim(x: np.ndarray, rate: int, thr: float = 0.01, keep_ms: int = 60) -> np.ndarray:
    idx = np.flatnonzero(np.abs(x) > thr)
    if idx.size == 0:
        return x
    pad = int(rate * keep_ms / 1000)
    return x[max(idx[0] - pad, 0): min(idx[-1] + pad, len(x))]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="build_cache/voices_wav")
    ap.add_argument("--script", default="assets/audio/guion_voces.json")
    ap.add_argument("--dst", default="assets/audio/es")
    a = ap.parse_args()
    src, dst = Path(a.src), Path(a.dst)
    keys, human = script_keys(Path(a.script))
    dst.mkdir(parents=True, exist_ok=True)
    missing, total = [], 0
    for k in keys:
        if k in human:
            continue
        w = src / f"{k}.wav"
        if not w.exists():
            missing.append(k)
            continue
        ogg = dst / f"{k}.ogg"
        if ogg.exists() and ogg.stat().st_mtime >= w.stat().st_mtime and (dst / f"{k}.mp3").exists():
            continue  # up to date
        x, rate = sf.read(w, dtype="float32", always_2d=True)
        x = x.mean(axis=1)
        x = trim(resample(x, rate, RATE), RATE)
        peak = float(np.abs(x).max()) or 1.0
        x = (x / peak * 10 ** (-1 / 20)).astype(np.float32)
        sf.write(ogg, x, RATE, format="OGG", subtype="VORBIS")
        sf.write(dst / f"{k}.mp3", x, RATE, format="MP3", subtype="MPEG_LAYER_III")
        total += 1
    valid = set(keys)
    removed = 0
    for p in list(dst.glob("*.ogg")) + list(dst.glob("*.mp3")):
        if p.stem not in valid:
            p.unlink()
            removed += 1
    size = sum(p.stat().st_size for p in dst.glob("*.*") if p.suffix in (".ogg", ".mp3"))
    print(f"encoded {total} clips, removed {removed} orphan files -> {dst} ({size/1024:.0f} KiB ogg+mp3); missing: {missing}")


if __name__ == "__main__":
    main()
