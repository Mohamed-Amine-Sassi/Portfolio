"""Makes agent/model/ from the published all-MiniLM-L6-v2 weights (Apache 2.0), stored as 8-bit numbers. Only needed to change the model."""
import json
import urllib.request
from pathlib import Path

import numpy as np

HUB = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/"
OUT = Path(__file__).resolve().parent.parent / "agent/model"

raw = urllib.request.urlopen(HUB + "model.safetensors").read()
size = int.from_bytes(raw[:8], "little")
small = {}
for name, t in json.loads(raw[8 : 8 + size]).items():
    if name == "__metadata__" or t["dtype"] != "F32" or name.startswith("pooler"):
        continue
    a, b = t["data_offsets"]
    w = np.frombuffer(raw[8 + size + a : 8 + size + b], "<f4").reshape(t["shape"])
    if w.ndim == 2:  # one scale per row
        scale = np.maximum(np.abs(w).max(1, keepdims=True) / 127, 1e-12)
        small[name], small[name + ":scale"] = np.round(w / scale).astype(np.int8), scale.astype(np.float32)
    else:
        small[name] = w
OUT.mkdir(exist_ok=True)
np.savez_compressed(OUT / "minilm.npz", **small)
(OUT / "vocab.txt").write_bytes(urllib.request.urlopen(HUB + "vocab.txt").read())
