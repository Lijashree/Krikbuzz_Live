"""Fan chat service with rate limiting, persistence, and AI moderation."""

from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.moderation_service import moderate_chat_message
from app.core.config import get_settings
from app.models.chat import ChatMessage
from app.models.match import Match
from app.models.user import User
from app.schemas.chat import ChatMessageOut
from app.services.rate_limiter import rate_limiter


def list_approved_messages(
    db: Session,
    match_id: str,
    limit: int = 100,
) -> List[ChatMessageOut]:
    """Return recent approved chat messages for a match ordered chronologically."""
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    rows = (
        db.query(ChatMessage, User.name)
        .join(User, User.id == ChatMessage.user_id)
        .filter(
            ChatMessage.match_id == match_id,
            ChatMessage.moderation_status == "approved",
        )
        .order_by(ChatMessage.id.desc())
        .limit(limit)
        .all()
    )
    rows.reverse()

    return [
        ChatMessageOut(
            id=msg.id,
            match_id=msg.match_id,
            user_id=msg.user_id,
            username=username,
            text=msg.text,
            moderation_status=msg.moderation_status,
            created_at=msg.created_at.isoformat() if msg.created_at else None,
        )
        for msg, username in rows
    ]


async def post_chat_message(
    db: Session,
    user: User,
    match_id: str,
    raw_text: str,
) -> ChatMessageOut:
    """Validate, rate-limit, moderate asynchronously, and persist a chat message."""
    settings = get_settings()

    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    text = raw_text.strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty.",
        )
    if len(text) > settings.chat_max_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Message exceeds maximum length of {settings.chat_max_length} characters.",
        )

    # Server-side rate limit: 5 messages per user per 10 seconds
    rl_key = f"chat:{match_id}:user:{user.id}"
    allowed, retry_after = rate_limiter.check_and_record(
        key=rl_key,
        max_requests=settings.chat_rate_limit_max,
        window_seconds=settings.chat_rate_limit_window_seconds,
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Rate limit exceeded: max {settings.chat_rate_limit_max} messages per "
                f"{settings.chat_rate_limit_window_seconds} seconds."
            ),
            headers={"Retry-After": str(retry_after)},
        )

    # Async AI moderation (runs off the event loop via thread executor inside service)
    moderation = await moderate_chat_message(text)
    if not moderation["allowed"]:
        rejected = ChatMessage(
            user_id=user.id,
            match_id=match_id,
            text=text,
            moderation_status="rejected",
        )
        db.add(rejected)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Message rejected by moderation: {moderation['reason']}",
        )

    msg = ChatMessage(
        user_id=user.id,
        match_id=match_id,
        text=text,
        moderation_status="approved",
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return ChatMessageOut(
        id=msg.id,
        match_id=msg.match_id,
        user_id=msg.user_id,
        username=user.name,
        text=msg.text,
        moderation_status=msg.moderation_status,
        created_at=msg.created_at.isoformat() if msg.created_at else None,
    )
