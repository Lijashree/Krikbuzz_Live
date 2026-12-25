"""WebSocket route: /ws?matchId=demo&since=100."""

from fastapi import APIRouter, Query, WebSocket

from app.websocket.handler import handle_match_websocket

router = APIRouter(tags=["websocket"])


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    matchId: str = Query(default="demo"),
    since: int = Query(default=0, ge=0),
):
    await handle_match_websocket(websocket, match_id=matchId, since=since)
