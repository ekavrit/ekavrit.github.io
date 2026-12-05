#!/usr/bin/env python3
"""Create five original, gentle 28-second Taskora alarm WAV tones.

Requires numpy. Writes Android notification sounds to res/raw and browser
preview sounds to www/sounds. All sounds are original synthesized audio.
"""
from pathlib import Path
import wave
import numpy as np

RATE = 22050
SECONDS = 28.0
FADE_IN = 3.0
FADE_OUT = 1.5
RAW_DIR = Path("android/app/src/main/res/raw")
WEB_DIR = Path("www/sounds")

# C-major pentatonic: C, D, E, G, A, C. Gentle tempos and long decay.
SCALE = np.array([261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25])
MELODIES = {
    "sunrise_glow": ([0, 2, 4, 5, 4, 2, 0, 2, 4, 7], 1.05, "bell"),
    "soft_chimes": ([4, 2, 5, 4, 2, 0, 2, 4, 5], 1.25, "chime"),
    "morning_birds": ([7, 6, 7, 5, 7, 6, 4, 5, 7], 1.15, "birds"),
    "gentle_piano": ([0, 2, 4, 5, 4, 2, 0, 4, 5], 1.35, "piano"),
    "calm_harp": ([0, 2, 4, 7, 5, 4, 2, 4, 5, 7], 1.10, "harp"),
}

def add_note(out, start, freq, duration, kind, amplitude=0.22):
    first = max(0, int(start * RATE))
    last = min(len(out), int((start + duration) * RATE))
    if last <= first:
        return
    t = np.arange(last - first, dtype=np.float64) / RATE
    if kind == "birds":
        # Soft, short frequency glides rather than harsh electronic beeps.
        glide = freq * (1.0 + 0.12 * np.sin(np.pi * np.minimum(t / duration, 1.0)))
        phase = 2 * np.pi * np.cumsum(glide) / RATE
        tone = np.sin(phase) + 0.18 * np.sin(2 * phase)
        env = np.sin(np.pi * np.minimum(t / duration, 1.0)) ** 1.4
    elif kind in ("bell", "chime"):
        tone = (np.sin(2*np.pi*freq*t)
                + 0.42*np.sin(2*np.pi*freq*2.01*t)
                + 0.16*np.sin(2*np.pi*freq*3.9*t))
        decay = 2.8 if kind == "bell" else 2.0
        env = np.exp(-decay * t / max(duration, 0.01))
        env *= np.minimum(1.0, t / 0.025)
    elif kind == "piano":
        tone = (np.sin(2*np.pi*freq*t)
                + 0.22*np.sin(2*np.pi*freq*2.0*t)
                + 0.08*np.sin(2*np.pi*freq*3.0*t))
        env = np.exp(-2.2*t) * np.minimum(1.0, t / 0.012)
    else:  # plucked harp
        tone = (np.sin(2*np.pi*freq*t)
                + 0.32*np.sin(2*np.pi*freq*2.0*t)
                + 0.10*np.sin(2*np.pi*freq*3.0*t))
        env = np.exp(-1.8*t) * np.minimum(1.0, t / 0.008)
    out[first:last] += amplitude * tone * env

def render(name, notes, step, kind):
    count = int(RATE * SECONDS)
    audio = np.zeros(count, dtype=np.float64)
    for index, note in enumerate(notes):
        start = 0.35 + index * step
        freq = SCALE[note]
        add_note(audio, start, freq, min(2.2, step * 1.8), kind, 0.16)
        # A quiet octave harmony gives a warm, layered texture.
        if kind in ("bell", "chime", "harp"):
            add_note(audio, start + 0.08, freq * 1.5, min(1.8, step * 1.5), kind, 0.035)
    # Repeat the motif gently across the full 28 seconds.
    motif_length = len(notes) * step
    repeat = 1
    while 0.35 + repeat * motif_length < SECONDS - 1:
        offset = 0.35 + repeat * motif_length
        for index, note in enumerate(notes):
            start = offset + index * step
            add_note(audio, start, SCALE[note], min(2.2, step * 1.8), kind, 0.14)
            if kind in ("bell", "chime", "harp"):
                add_note(audio, start + 0.08, SCALE[note] * 1.5, min(1.8, step * 1.5), kind, 0.03)
        repeat += 1
    # Gentle 3-second fade-in and 1.5-second fade-out.
    t = np.arange(count, dtype=np.float64) / RATE
    fade_in = np.clip(t / FADE_IN, 0.0, 1.0)
    fade_out = np.clip((SECONDS - t) / FADE_OUT, 0.0, 1.0)
    audio *= fade_in * fade_out
    peak = max(float(np.max(np.abs(audio))), 1e-9)
    audio = np.clip(audio / peak * 0.62, -1.0, 1.0)
    pcm = (audio * 32767).astype("<i2").tobytes()
    for folder in (RAW_DIR, WEB_DIR):
        folder.mkdir(parents=True, exist_ok=True)
        target = folder / f"{name}.wav"
        with wave.open(str(target), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(RATE)
            wav.writeframes(pcm)
        print(f"Generated {target} ({target.stat().st_size} bytes)")

if __name__ == "__main__":
    for filename, (notes, step, kind) in MELODIES.items():
        render(filename, notes, step, kind)
