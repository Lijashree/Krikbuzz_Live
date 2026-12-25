"""Admin and simulator control schemas."""

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel


class SimulateRequest(BaseModel):
    action: Literal["start", "pause", "step", "status", "reset"] = "start"


class SimulateResponse(BaseModel):
    match_id: str
    action: str
    running: bool
    status: str
    latest_seq: int
    message: str
    ball: Optional[Dict[str, Any]] = None


class AdminStatusResponse(BaseModel):
    environment: str
    database_dialect: str
    redis_connected: bool
    gemini_configured: bool
    active_ws_connections: int
    ws_connections_by_match: Dict[str, int]
    matches: List[Dict[str, Any]]
