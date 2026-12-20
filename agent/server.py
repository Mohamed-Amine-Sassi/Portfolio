"""POST /api/ask: runs the graph and streams each step, then the answer."""
import hashlib
import json
import os
import time
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints, ValidationError
from starlette.applications import Starlette
from starlette.concurrency import iterate_in_threadpool
from starlette.requests import Request
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

from .graph import build, run
from .knowledge import Knowledge, fingerprint
from .llm import Busy
from .store import Store

PER_MINUTE, PER_DAY, EVERYONE = 6, 25, 90  # questions. Groq's free plan allows about 100 a day in all.
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=300)]


class Ask(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: Text
    earlier: list[Text] = []


knowledge, version, store = Knowledge(), fingerprint(), Store()
graph = build(knowledge)
HEADERS = {"cache-control": "no-store, no-transform", "x-robots-tag": "noindex", "x-content-type-options": "nosniff"}


def fail(status: int, reason: str) -> JSONResponse:
    return JSONResponse({"error": reason}, status, HEADERS)


def visitor(request: Request) -> str:
    """A one-way code for the address, so no IP is stored."""
    ip = request.headers.get("x-forwarded-for", "local").split(",")[0].strip()
    return hashlib.sha256(f"{os.environ.get('GROQ_API_KEY', '')}{time.strftime('%Y-%m-%d')}{ip}".encode()).hexdigest()[:16]


async def endpoint(request: Request):
    # Browsers only send this header from our own pages.
    if request.headers.get("x-portfolio") != "1" or request.headers.get("sec-fetch-site", "same-origin") != "same-origin":
        return fail(403, "refused")
    raw = b""
    async for part in request.stream():
        raw += part
        if len(raw) > 8000:
            return fail(413, "too long")
    try:
        body = Ask.model_validate_json(raw)
    except ValidationError:
        return fail(422, "invalid")
    earlier = body.earlier[-2:]
    key = "answer:" + hashlib.sha256(json.dumps([version, body.question.lower(), [e.lower() for e in earlier]]).encode()).hexdigest()

    def events():
        try:
            who = visitor(request)
            if store.count(f"min:{who}", 60) > PER_MINUTE:
                yield {"error": "slow"}
                return
            if saved := store.get(key):
                yield from json.loads(saved)
                return
            if store.count(f"day:{who}", 86400) > PER_DAY:
                yield {"error": "enough"}
                return
            if store.count(f"all:{time.strftime('%Y-%m-%d')}", 90000) > EVERYONE:
                yield {"error": "busy"}
                return
            seen = []
            for event in run(graph, body.question, earlier):
                seen.append(event)
                yield event
            store.set(key, json.dumps(seen), 7 * 86400)
        except Busy:
            yield {"error": "busy"}
        except Exception as e:  # never show the visitor what broke
            print("ask", type(e).__name__, flush=True)
            yield {"error": "broken"}

    lines = (f"data: {json.dumps(e, ensure_ascii=False)}\n\n" for e in events())
    return StreamingResponse(iterate_in_threadpool(lines), media_type="text/event-stream", headers=HEADERS)


app = Starlette(routes=[Route("/api/ask", endpoint, methods=["POST"])])
