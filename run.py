"""
Entrypoint to run the Asset Allocation Calculator server.
Defaults to 127.0.0.1:8000 for local safety.
For LAN / mini-PC deployment, set HOST=0.0.0.0 (or place behind Nginx/Tailscale).
"""

from __future__ import annotations

import os
import uvicorn


def main() -> None:
    # Default to loopback so local testing never exposes the server to external interfaces.
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("app.main:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    main()
