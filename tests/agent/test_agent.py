"""The graph, its knowledge and its server, with a fake LLM: no calls, no quota."""
import json
import re
import sys
from pathlib import Path

import pytest
import yaml
from starlette.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from agent import graph as g, llm, server  # noqa: E402
from agent.store import Store  # noqa: E402

K = server.knowledge
GOOD = {"x-portfolio": "1", "sec-fetch-site": "same-origin"}


def fake(grades=((0, 1),), verdicts=(True,), related=True):
    grades, verdicts, calls = iter(grades), iter(verdicts), []

    def ask(shape, system, user, models, max_tokens=0):
        calls.append((shape.__name__, user))
        if shape is g.Grades:
            return shape(unrelated_request=not related, relevant_ids=list(next(grades)))
        if shape is g.Query:
            return shape(query="new words")
        if shape is g.Draft:
            return shape(answer="An answer.", used_ids=[1], found=True)
        ok = next(verdicts)
        return shape(grounded=ok, useful=True, unsupported=[] if ok else ["a lie"])
    return ask, calls


def play(ask, question="What is OCR?", earlier=()):
    events = list(g.run(g.build(K, ask), question, list(earlier)))
    return [e["node"] for e in events if e.get("note") == ""], events[-1]


def test_straight_path():
    nodes, end = play(fake()[0])
    assert nodes == ["Retrieve", "GradeDocuments", "Generate", "GradeAnswer"]
    assert end["answer"] == "An answer." and end["sources"]


def test_rewrites_once_then_admits_it_found_nothing():
    nodes, end = play(fake(grades=((), ()))[0])
    assert nodes == ["Retrieve", "GradeDocuments", "RewriteQuery", "Retrieve", "GradeDocuments", "NoAnswer"]
    assert end == {"answer": g.NOT_FOUND, "sources": []}


def test_unrelated_request_stops_at_once():
    nodes, end = play(fake(grades=((),), related=False)[0])
    assert nodes[-1] == "NoAnswer" and len(nodes) == 3 and end["answer"] == g.OFF_TOPIC


def test_a_question_that_names_him_is_never_off_topic():
    _, end = play(fake(grades=((), ()), related=False)[0], "Who is Mohamed Amine’s favourite singer?")
    assert end["answer"] == g.NOT_FOUND


def test_unsupported_answer_is_never_shown():
    ask, calls = fake(verdicts=(False, False))
    nodes, end = play(ask)
    assert nodes.count("Generate") == 2 and end["answer"] == g.NOT_FOUND
    assert "a lie" in [u for n, u in calls if n == "Draft"][1]


def test_every_project_is_known():
    for p in (yaml.safe_load(f.read_text("utf-8")) for f in (ROOT / "content/projects").glob("*.yaml")):
        assert p["name"] in K.overview.text
        assert K.search([f"What is {p['name']}?"])[0].title.startswith(p["name"])


def test_facts_hold_nothing_private():
    text = " ".join(c.text for c in [K.overview, *K.chunks])
    assert not re.search(r"gsk_|mongodb(\+srv)?://|\+?216[\s\d]{8,}", text)
    env = ROOT / ".env"
    if env.exists() and (m := re.search(r"PHONE_NUMBER=(.*)", env.read_text())):
        assert (re.sub(r"\D", "", m[1])[-8:] or "none") not in re.sub(r"\D", "", text)


def test_links_are_safe():
    assert all(c.link.startswith(("#", "https://")) for c in K.chunks)


def test_next_model_steps_in(monkeypatch):
    import httpx
    used = []

    def post(url, json, headers):
        used.append(json["model"])
        req = httpx.Request("POST", "http://x")
        if len(used) < 3:
            return httpx.Response([429, 500][len(used) - 1], request=req)
        return httpx.Response(200, request=req, json={"choices": [{"message": {"content": '{"query":"ok"}'}}]})
    monkeypatch.setenv("GROQ_API_KEY", "test")
    monkeypatch.setattr(llm.client, "post", post)
    assert llm.ask(g.Query, "", "", ["a", "b", "c"]).query == "ok" and used == ["a", "b", "c"]


@pytest.fixture
def web(monkeypatch):
    for k in ("KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setattr(server, "store", Store())
    ask, calls = fake(grades=((0, 1) for _ in range(99)), verdicts=(True for _ in range(99)))
    monkeypatch.setattr(server, "graph", g.build(K, ask))
    client = TestClient(server.app)
    client.calls = calls
    client.ask = lambda q="What is OCR?", headers=GOOD, **more: client.post("/api/ask", json={"question": q, **more}, headers=headers)
    return client


def last(res):
    return json.loads(res.text.strip().split("\n\n")[-1].removeprefix("data: "))


def test_server_streams_and_remembers(web):
    assert last(web.ask())["answer"] == "An answer."
    n = len(web.calls)
    assert last(web.ask())["answer"] == "An answer." and len(web.calls) == n


def test_server_refuses_bad_requests(web):
    assert web.ask(headers={}).status_code == 403
    assert web.ask(headers={**GOOD, "sec-fetch-site": "cross-site"}).status_code == 403
    assert web.ask("x" * 301).status_code == 422
    assert web.ask(" ").status_code == 422
    assert web.ask(role="system").status_code == 422
    assert web.post("/api/ask", content=b"x" * 9000, headers=GOOD).status_code == 413
    assert web.get("/api/ask").status_code == 405


def test_limits(web, monkeypatch):
    got = [last(web.ask(f"Question {i}")) for i in range(7)]
    assert "answer" in got[5] and got[6] == {"error": "slow"}
    monkeypatch.setattr(server, "EVERYONE", 0)
    other = {**GOOD, "x-forwarded-for": "9.9.9.9"}
    assert last(web.ask("Something new", headers=other)) == {"error": "busy"}


def test_errors_say_nothing_about_the_inside(web, monkeypatch):
    class Broken:
        def stream(self, *a, **k):
            raise RuntimeError("secret detail")
    monkeypatch.setattr(server, "graph", Broken())
    res = web.ask()
    assert last(res) == {"error": "broken"} and "secret" not in res.text


def test_meaning_is_found_without_shared_words():
    assert K.vectors.dtype == "float32"
    assert K.search(["Where is Mohamed Amine at university?"])[0].title == "Studies"
    assert "Languages" in [c.title for c in K.search(["Quelles langues parle Mohamed Amine ?"])]
    assert K.embed.tokens("Café, RAG!") == [101, 7668, 1010, 17768, 999, 102]
