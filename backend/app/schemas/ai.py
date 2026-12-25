"""AI Ask-the-Match schemas."""

from typing import Any, Dict, Optional

from pydantic import BaseModel, Field


class AskMatchRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=300)


class AskMatchResponse(BaseModel):
    answer: str
    verified: bool = True
    source: str = "database"
    verified_data: Optional[Dict[str, Any]] = None
