"""all-MiniLM-L6-v2 in plain numpy.

onnxruntime and tokenizers would run the same model, but they take over 100 MB, and Vercel refused the function for its size.
The weights come from scripts/minilm.py.
"""
import math
import os
import unicodedata
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")  # sums this small only get slower when split over many cores
import numpy as np  # noqa: E402

MODEL = Path(__file__).resolve().parent / "model"
LAYERS, HEADS, MAX = 6, 12, 256


def softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)


def gelu(x: np.ndarray) -> np.ndarray:
    """x times the normal distribution function, with the Abramowitz and Stegun erf (error under 2e-7)."""
    z = np.abs(x) / math.sqrt(2)  # math, not np: a numpy scalar would turn everything into float64
    t = 1 / (1 + 0.3275911 * z)
    tail = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * np.exp(-z * z)
    return x * (0.5 + 0.5 * np.sign(x) * (1 - tail))


class MiniLM:
    def __init__(self) -> None:
        self.vocab = {w: i for i, w in enumerate((MODEL / "vocab.txt").read_text("utf-8").split("\n")) if w}
        with np.load(MODEL / "minilm.npz") as f:
            self.w = {k: f[k].astype(np.float32) * f[k + ":scale"] if k + ":scale" in f else f[k] for k in f if not k.endswith(":scale")}

    def words(self, text: str) -> list[str]:
        """Lower case, no accents, punctuation and Chinese characters on their own."""
        out = [""]
        for c in unicodedata.normalize("NFD", text.lower()):
            kind, n = unicodedata.category(c), ord(c)
            if c.isspace():
                out.append("")
            elif kind == "Mn" or kind[0] == "C":
                continue
            elif kind[0] == "P" or (n < 128 and not c.isalnum()) or 0x4E00 <= n <= 0x9FFF or 0x3400 <= n <= 0x4DBF:
                out += [c, ""]
            else:
                out[-1] += c
        return [w for w in out if w]

    def tokens(self, text: str) -> list[int]:
        ids = []
        for word in self.words(text):
            start, pieces = 0, []
            while start < len(word) <= 100:
                for end in range(len(word), start, -1):
                    if (i := self.vocab.get(("##" if start else "") + word[start:end])) is not None:
                        pieces.append(i)
                        start = end
                        break
                else:
                    pieces = []
                    break
            ids += pieces or [self.vocab["[UNK]"]]
        return [self.vocab["[CLS]"], *ids[: MAX - 2], self.vocab["[SEP]"]]

    def _linear(self, x: np.ndarray, name: str) -> np.ndarray:
        return x @ self.w[name + ".weight"].T + self.w[name + ".bias"]

    def _norm(self, x: np.ndarray, name: str) -> np.ndarray:
        x = x - x.mean(-1, keepdims=True)
        return x / np.sqrt((x * x).mean(-1, keepdims=True) + 1e-12) * self.w[name + ".weight"] + self.w[name + ".bias"]

    def _one(self, text: str) -> np.ndarray:
        ids = self.tokens(text)
        e = "embeddings."
        x = self._norm(self.w[e + "word_embeddings.weight"][ids] + self.w[e + "position_embeddings.weight"][: len(ids)] + self.w[e + "token_type_embeddings.weight"][0], e + "LayerNorm")
        for i in range(LAYERS):
            at = f"encoder.layer.{i}."
            q, k, v = (self._linear(x, f"{at}attention.self.{n}").reshape(len(ids), HEADS, -1).transpose(1, 0, 2) for n in ("query", "key", "value"))
            mixed = softmax(q @ k.transpose(0, 2, 1) / math.sqrt(q.shape[-1])) @ v
            x = self._norm(x + self._linear(mixed.transpose(1, 0, 2).reshape(len(ids), -1), at + "attention.output.dense"), at + "attention.output.LayerNorm")
            x = self._norm(x + self._linear(gelu(self._linear(x, at + "intermediate.dense")), at + "output.dense"), at + "output.LayerNorm")
        x = x.mean(0)
        return x / np.linalg.norm(x)

    def __call__(self, texts: list[str]) -> np.ndarray:
        return np.stack([self._one(t) for t in texts])
