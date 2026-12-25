"""Ask the Match AI service: deterministic DB query results formatted by Gemini."""

import json
import re
from typing import Any, Dict

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.gemini_client import generate_text
from app.models.match import Match
from app.services.match_stats_service import resolve_question_from_db

INSUFFICIENT_DATA_MESSAGE = "I don't have enough verified match data to answer that question."

ASK_SYSTEM_INSTRUCTION = (
    "You are Krikbuzz Live's verified cricket statistician. "
    "Answer the user's question in 1-2 crisp sentences using ONLY the exact numbers and facts "
    "in the supplied verified database JSON. Never invent, alter, estimate, or extrapolate any number."
)


def _numbers_in_text(text: str) -> set:
    return set(re.findall(r"\d+(?:\.\d+)?", text))


def _verified_numbers(data: Any) -> set:
    text = json.dumps(data)
    nums = set(re.findall(r"\d+(?:\.\d+)?", text))
    # Allow rounded versions of floats (e.g., 8.0 -> 8, 8.50 -> 8.5)
    expanded = set(nums)
    for n in nums:
        if "." in n:
            try:
                f = float(n)
                expanded.add(f"{f:.2f}")
                expanded.add(f"{f:.1f}")
                if f.is_integer():
                    expanded.add(str(int(f)))
            except ValueError:
                pass
    return expanded


async def ask_the_match(db: Session, match_id: str, question: str) -> Dict[str, Any]:
    """Answer match questions strictly from verified SQL/database calculations."""
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    resolved = resolve_question_from_db(db, match, question)
    if resolved is None:
        return {
            "answer": INSUFFICIENT_DATA_MESSAGE,
            "verified": False,
            "source": "database",
            "verified_data": None,
        }

    verified_facts = resolved["facts"]
    fallback_answer = resolved["fallback_answer"]

    prompt = (
        f"User question: {question}\n"
        f"Verified database facts (JSON): {json.dumps(verified_facts)}\n"
        "Respond concisely using only these verified numbers."
    )
    ai_answer = await generate_text(
        prompt,
        system_instruction=ASK_SYSTEM_INSTRUCTION,
        timeout_seconds=6.0,
    )

    if ai_answer:
        # Guardrail: verify Gemini did not hallucinate any numbers not present in verified facts
        allowed_nums = _verified_numbers(verified_facts)
        output_nums = _numbers_in_text(ai_answer)
        if output_nums.issubset(allowed_nums):
            return {
                "answer": ai_answer,
                "verified": True,
                "source": "database+gemini",
                "verified_data": verified_facts,
            }

    return {
        "answer": fallback_answer,
        "verified": True,
        "source": "database",
        "verified_data": verified_facts,
    }
