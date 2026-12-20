"""Counters and saved answers. Upstash Redis when its variables are set, so every server instance shares them; memory otherwise."""
import os
import threading
import time

import httpx


class Store:
    def __init__(self) -> None:
        self.url = (os.environ.get("KV_REST_API_URL") or os.environ.get("UPSTASH_REDIS_REST_URL") or "").rstrip("/")
        self.token = os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN") or ""
        self.memory: dict[str, tuple[float, object]] = {}
        self.lock = threading.Lock()

    def _redis(self, *commands: list) -> list | None:
        if not (self.url and self.token):
            return None
        try:
            res = httpx.post(f"{self.url}/pipeline", json=commands, headers={"Authorization": f"Bearer {self.token}"}, timeout=3)
            res.raise_for_status()
            return [r["result"] for r in res.json()]
        except (httpx.HTTPError, KeyError, ValueError) as e:
            print("store", type(e).__name__, flush=True)
            return None  # this instance keeps counting in memory

    def count(self, key: str, seconds: int) -> int:
        """Adds one and returns the total for this time window."""
        if r := self._redis(["INCR", key], ["EXPIRE", key, seconds, "NX"]):
            return int(r[0])
        with self.lock:
            now = time.time()
            if len(self.memory) > 5000:
                self.memory = {k: v for k, v in self.memory.items() if v[0] > now}
            end, n = self.memory.get(key, (0, 0))
            end, n = (end, n) if end > now else (now + seconds, 0)
            self.memory[key] = (end, n + 1)
            return n + 1

    def get(self, key: str) -> str | None:
        if r := self._redis(["GET", key]):
            return r[0]
        end, value = self.memory.get(key, (0, None))
        return value if end > time.time() else None

    def set(self, key: str, value: str, seconds: int) -> None:
        if self._redis(["SET", key, value, "EX", seconds]) is None:
            with self.lock:
                self.memory[key] = (time.time() + seconds, value)
