#!/usr/bin/env python3
"""Generate five original 28-second PCM WAV alarm tunes for Android res/raw."""
import math
import os
import struct
import wave

RATE = 22050
DURATION = 28.0
OUT = "android/app/src/main/res/raw"
os.makedirs(OUT, exist_ok=True)

MELODIES = {
    "sunrise": ([523.25, 659.25, 783.99, 1046.50, 783.99, 659.25], 0.42, "sine"),
    "soft_chime": ([659.25, 830.61, 987.77, 830.61, 659.25, 523.25], 0.62, "sine"),
    "lofi_beep": ([392.00, 493.88, 587.33, 493.88, 440.00, 587.33], 0.34, "triangle"),
    "morning_birds": ([1174.66, 1396.91, 1567.98, 1396.91, 1318.51, 1567.98], 0.30, "sine"),
    "digital_pulse": ([880.00, 659.25, 880.00, 1046.50, 880.00, 1318.51], 0.24, "square"),
}

def sample_wave(name, freqs, step, shape):
    count = int(RATE * DURATION)
    data = bytearray()
    for n in range(count):
        t = n / RATE
        slot = int(t / step)
        local = t % step
        freq = freqs[slot % len(freqs)]
        attack = min(1.0, local / 0.025)
        release = min(1.0, max(0.0, (step - local) / 0.12))
        pulse = min(1.0, max(0.0, (0.25 + 0.75 * (0.5 + 0.5 * math.sin(2 * math.pi * 0.18 * t)))))
        env = attack * release * pulse
        phase = 2 * math.pi * freq * t
        if shape == "triangle":
            raw = (2 / math.pi) * math.asin(math.sin(phase))
        elif shape == "square":
            raw = 1.0 if math.sin(phase) >= 0 else -1.0
        else:
            raw = math.sin(phase) + 0.16 * math.sin(phase * 2.0)
        fade = min(1.0, (DURATION - t) / 0.35)
        value = int(max(-1.0, min(1.0, raw * env * fade * 0.28)) * 32767)
        data.extend(struct.pack("<h", value))
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        wav.writeframes(data)
    print(path, os.path.getsize(path), "bytes")

for filename, (notes, step, shape) in MELODIES.items():
    sample_wave(filename, notes, step, shape)
