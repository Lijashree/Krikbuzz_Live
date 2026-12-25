"""AI chat moderation service using Gemini with deterministic safety fallback."""

import logging
import re
from typing import Any, Dict

from app.ai.gemini_client import generate_text

logger = logging.getLogger(__name__)

# Fast deterministic guardrail catching clear threats, slurs, harassment, and spam abuse
_BLOCK_PATTERNS = [
    re.compile(r"\b(kill\s+you|murder\s+you|i\s+will\s+hurt\s+you|die\s+you|death\s+threat)\b", re.I),
    re.compile(r"\b(f+u+c+k+|s+h+i+t+|b+i+t+c+h+|a+s+s+h+o+l+e+|b+a+s+t+a+r+d+|c+u+n+t+|n+i+g+g+e+r+|f+a+g+g+o+t+|r+e+t+a+r+d+)\b", re.I),
    re.compile(r"\b(idiot|moron|stupid\s+loser|shut\s+up\s+you\s+trash)\b", re.I),
]

MODERATION_SYSTEM_INSTRUCTION = (
    "You are a live sports chat moderator. Classify whether the fan message is safe to post. "
    "Block abusive, hateful, harassing, sexually explicit, or threatening content. "
    "Allow normal cricket banter, excitement, cheering, and polite disagreement. "
    "Respond with EXACTLY one of:\n"
    "ALLOW\n"
    "BLOCK: <short reason>"
)


def _local_rule_check(text: str) -> Dict[str, Any]:
    for pattern in _BLOCK_PATTERNS:
        if pattern.search(text):
            return {
                "allowed": False,
                "reason": "Message contains abusive or threatening language.",
                "provider": "rules",
            }
    return {"allowed": True, "reason": "ok", "provider": "rules"}


async def moderate_chat_message(text: str) -> Dict[str, Any]:
    """Check chat message safety with fast local rules + Gemini moderation when configured."""
    local_result = _local_rule_check(text)
    if not local_result["allowed"]:
        return local_result

    prompt = f'Classify this live cricket fan chat message:\n"""{text}"""'
    verdict = await generate_text(
        prompt,
        system_instruction=MODERATION_SYSTEM_INSTRUCTION,
        timeout_seconds=5.0,
    )
    if verdict:
        upper = verdict.upper().strip()
        if upper.startswith("BLOCK"):
            reason = verdict.split(":", 1)[1].strip() if ":" in verdict else "Abusive or unsafe content detected."
            return {"allowed": False, "reason": reason, "provider": "gemini"}
        if upper.startswith("ALLOW"):
            return {"allowed": True, "reason": "ok", "provider": "gemini"}

    return local_result
