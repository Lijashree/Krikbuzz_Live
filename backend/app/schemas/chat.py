"""Fan chat schemas."""

from typing import List, Optional

from pydantic import BaseModel, Field


class ChatCreateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)


class ChatMessageOut(BaseModel):
    id: int
    match_id: str
    user_id: int
    username: str
    text: str
    moderation_status: str
    created_at: Optional[str] = None


class ChatListResponse(BaseModel):
    match_id: str
    messages: List[ChatMessageOut]
