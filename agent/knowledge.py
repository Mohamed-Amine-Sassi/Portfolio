"""What the chatbot knows: the site's own content files, read and embedded when the server starts.

There is no index to rebuild and nothing to go stale: a deploy with new content is a chatbot with new content.
"""
import hashlib
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import onnxruntime as ort
import yaml
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"


@dataclass(frozen=True)
class Chunk:
    title: str
    text: str
    source: str
    link: str


def fingerprint() -> str:
    """Changes when any content file changes. src/pages/index.astro computes the same value."""
    h = hashlib.sha256()
    for p in sorted(CONTENT.rglob("*.yaml"), key=lambda p: p.relative_to(CONTENT).as_posix()):
        h.update(p.read_bytes().replace(b"\r\n", b"\n"))
    return h.hexdigest()[:16]


def _load(path: str) -> dict:
    return yaml.safe_load((CONTENT / path).read_text("utf-8"))


def _clean(text: str) -> str:
    return " ".join(text.split())


def build_chunks() -> tuple[list[Chunk], Chunk]:
    """The chunks to search, and the overview that every answer gets."""
    me, course, agent = _load("profile/profile.yaml"), _load("teaching/course.yaml"), _load("agent/agent.yaml")
    milestones = _load("timeline/timeline.yaml")["milestones"]
    files = sorted((CONTENT / "projects").glob("*.yaml"))
    projects = sorted((yaml.safe_load(p.read_text("utf-8")) for p in files), key=lambda p: (not p.get("machine"), p.get("order", 99), p["name"]))
    name = me["name"]
    chunks = [
        Chunk("Profile", f"{name}. {me['intro']} {me['status']} " + " ".join(me["about"]).replace("I ", f"{name} ", 1), "About me", "#about"),
        Chunk("Certificates", f"{name} holds these certificates: {'; '.join(me['certificates'])}.", "About me", "#about"),
        Chunk("Contact", f"To get in touch with {name}: email {me['email']}, LinkedIn {me['linkedin']}, GitHub {me['github']}, or the contact section of this site. {me['contactText']}", "Contact", "#contact"),
        Chunk("Course", f"{course['text']} {name} has taught it since {course['since']}. Topics, in order: {', '.join(t['name'] for t in course['topics'])}.", "Teaching", "#teaching"),
        Chunk("Timeline", f"Timeline of {name}. " + ". ".join(f"{m['date']}: {m['text']}" for m in milestones) + ".", "About me", "#about"),
    ]
    for p in projects:
        source, link = (f"{p['name']} repo", p["github"]) if p.get("github") else (p["name"], f"#{p['name'].lower()}")
        about = _clean(p["description"])
        extra = [p.get("details", ""), p.get("stack") and f"Built with {p['stack']}", p.get("tech") and f"Built with {', '.join(p['tech'])}.", p.get("date") and f"Date: {p['date']}."]
        chunks.append(Chunk(p["name"], _clean(f"{p['name']} is a project by {name}. {about}{'' if about.endswith('.') else '.'} " + " ".join(e for e in extra if e)), source, link))
        if s := p.get("scores"):
            chunks.append(Chunk(f"{p['name']} scores", f"{s['label']}, measured for {p['name']}: " + ", ".join(f"{n} {v}" for v, n in s["values"]) + ". These are the scores of the plain baseline, not of the self-correcting version.", source, link))
    chunks += [Chunk(f["title"], _clean(f["text"]), f["source"], f["link"]) for f in agent["facts"]]
    overview = Chunk("Overview", f"{name}: {me['intro']} {me['status']} All {len(projects)} projects: " + "; ".join(f"{p['name']} ({_clean(p['description']).split('. ')[0].rstrip('.')}{'; built with ' + ', '.join(p['tech']) if p.get('tech') else ''})" for p in projects) + ".", "All projects", "#work")
    return chunks, overview


class Knowledge:
    def __init__(self) -> None:
        self.tokenizer = Tokenizer.from_file(str(ROOT / "agent/model/tokenizer.json"))
        self.tokenizer.enable_truncation(256)
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.model = ort.InferenceSession(str(ROOT / "agent/model/model_quantized.onnx"), options, providers=["CPUExecutionProvider"])
        self.chunks, self.overview = build_chunks()
        self.vectors = self.embed([f"{c.title}. {c.text}" for c in self.chunks])

    def embed(self, texts: list[str]) -> np.ndarray:
        enc = self.tokenizer.encode_batch(texts)
        ids = np.array([e.ids for e in enc], dtype=np.int64)
        mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
        out = self.model.run(None, {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)})[0]
        pooled = (out * mask[..., None]).sum(1) / mask.sum(1, keepdims=True)
        return pooled / np.linalg.norm(pooled, axis=1, keepdims=True)

    def search(self, queries: list[str], k: int = 6) -> list[Chunk]:
        scores = (self.embed(queries) @ self.vectors.T).max(0)
        # A project or fact named in the question always makes the list.
        asked = " ".join(queries).lower()
        for i, c in enumerate(self.chunks):
            if c.title.lower() in asked:
                scores[i] += 1
        return [self.chunks[i] for i in np.argsort(-scores)[:k]]
