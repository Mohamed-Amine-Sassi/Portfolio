"""Groq calls. Each role has its own model, so the free daily limits add up, and the others step in when one is used up."""
import json
import os
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

SMALL, LARGE, CHECK = "openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"
T = TypeVar("T", bound=BaseModel)
client = httpx.Client(base_url="https://api.groq.com/openai/v1", timeout=httpx.Timeout(20, connect=5))


class Busy(Exception):
    """No model could answer: every limit is used up, or Groq is down."""


def ask(shape: type[T], system: str, user: str, models: list[str], max_tokens: int = 900) -> T:
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        raise Busy("no key")
    reason = ""
    for model in models:
        body = {
            "model": model,
            "temperature": 0,
            "max_completion_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": f"{system}\nReply with only a JSON object that fits this schema: {json.dumps(shape.model_json_schema())}"},
                {"role": "user", "content": user},
            ],
            "response_format": {"type": "json_object"},
            "reasoning_effort": "low" if "gpt-oss" in model else "none",
        }
        try:
            res = client.post("/chat/completions", json=body, headers={"Authorization": f"Bearer {key}"})
            res.raise_for_status()
            return shape.model_validate_json(res.json()["choices"][0]["message"]["content"])
        except httpx.HTTPStatusError as e:
            reason = f"{model}: {e.response.status_code}"
            if e.response.status_code == 401:
                break
        except (httpx.HTTPError, ValidationError, KeyError, IndexError, TypeError, ValueError) as e:
            reason = f"{model}: {type(e).__name__}"
        print("llm", reason, flush=True)
    raise Busy(reason)
