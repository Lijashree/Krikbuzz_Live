"""Fan chat router."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.chat import ChatCreateRequest, ChatListResponse, ChatMessageOut
from app.services.chat_service import list_approved_messages, post_chat_message
from app.websocket.redis_bus import event_bus

router = APIRouter(prefix="/api/matches", tags=["chat"])


@router.get("/{match_id}/chat", response_model=ChatListResponse)
def get_chat_messages(
    match_id: str,
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    return ChatListResponse(
        match_id=match_id,
        messages=list_approved_messages(db, match_id, limit=limit),
    )


@router.post(
    "/{match_id}/chat",
    response_model=ChatMessageOut,
    status_code=status.HTTP_201_CREATED,
)
async def send_chat_message(
    match_id: str,
    payload: ChatCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = await post_chat_message(db=db, user=current_user, match_id=match_id, raw_text=payload.text)
    await event_bus.publish(
        match_id,
        {
            "type": "chat",
            "match_id": match_id,
            "message": msg.model_dump(),
        },
    )
    return msg
