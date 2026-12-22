import asyncio
from collections import defaultdict
from typing import Any, Dict, Set

from fastapi import WebSocket


class ConnectionManager:
    """Manages active WebSocket connections for global dashboard and per-incident live streams."""

    def __init__(self) -> None:
        self.global_connections: Set[WebSocket] = set()
        self.incident_connections: Dict[str, Set[WebSocket]] = defaultdict(set)

    async def connect_global(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.global_connections.add(websocket)

    def disconnect_global(self, websocket: WebSocket) -> None:
        self.global_connections.discard(websocket)

    async def connect_incident(self, incident_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.incident_connections[incident_id].add(websocket)

    def disconnect_incident(self, incident_id: str, websocket: WebSocket) -> None:
        if incident_id in self.incident_connections:
            self.incident_connections[incident_id].discard(websocket)
            if not self.incident_connections[incident_id]:
                del self.incident_connections[incident_id]

    async def broadcast_global(self, payload: Dict[str, Any]) -> None:
        dead: Set[WebSocket] = set()
        for ws in list(self.global_connections):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.global_connections.discard(ws)

    async def broadcast_incident(self, incident_id: str, payload: Dict[str, Any]) -> None:
        dead: Set[WebSocket] = set()
        for ws in list(self.incident_connections.get(incident_id, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect_incident(incident_id, ws)

        # Also notify global dashboard listeners of activity
        await self.broadcast_global({"type": "incident_activity", "incident_id": incident_id, **payload})


ws_manager = ConnectionManager()
