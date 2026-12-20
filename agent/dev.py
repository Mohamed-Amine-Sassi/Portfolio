"""Runs the chatbot on your computer. `npm run dev` starts it and it stops with it."""
import os
import sys
import threading

import uvicorn


def stop_with_parent() -> None:
    sys.stdin.read()  # returns when the dev server goes away
    os._exit(0)


threading.Thread(target=stop_with_parent, daemon=True).start()
uvicorn.run("agent.server:app", port=int(sys.argv[1]), log_level="warning")
