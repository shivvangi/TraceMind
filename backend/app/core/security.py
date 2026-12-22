import secrets
from typing import Optional

from fastapi import Header, HTTPException, Query, WebSocket, status

from app.core.config import get_settings


def require_api_key(
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
    api_key: Optional[str] = Query(default=None),
) -> None:
    """Enforce API key authentication on backend routes when TRACEMIND_API_KEY is configured."""
    settings = get_settings()
    expected = settings.TRACEMIND_API_KEY.strip()
    if not expected:
        return

    provided = (x_api_key or api_key or "").strip()
    if not provided or not secrets.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key.",
        )


def verify_ws_api_key(websocket: WebSocket) -> bool:
    """Verify API key from query param or header for WebSocket connections."""
    settings = get_settings()
    expected = settings.TRACEMIND_API_KEY.strip()
    if not expected:
        return True

    provided = (
        websocket.query_params.get("api_key")
        or websocket.headers.get("x-api-key")
        or ""
    ).strip()
    return bool(provided and secrets.compare_digest(provided, expected))
