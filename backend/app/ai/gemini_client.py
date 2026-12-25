"""Backend-only Google Gemini API client wrapper using the official google-genai SDK."""

import asyncio
import logging
from typing import Optional

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _sync_generate(prompt: str, system_instruction: Optional[str] = None) -> Optional[str]:
    settings = get_settings()
    if not settings.gemini_api_key:
        return None

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.gemini_api_key)
        config = types.GenerateContentConfig(
            temperature=0.2,
            max_output_tokens=200,
            system_instruction=system_instruction,
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=config,
        )
        text = getattr(response, "text", None)
        if text:
            return text.strip()
        return None
    except Exception as exc:
        logger.warning("Gemini API call failed: %s", exc)
        return None


async def generate_text(
    prompt: str,
    system_instruction: Optional[str] = None,
    timeout_seconds: float = 8.0,
) -> Optional[str]:
    """Asynchronously invoke Gemini without blocking the event loop."""
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_sync_generate, prompt, system_instruction),
            timeout=timeout_seconds,
        )
    except asyncio.TimeoutError:
        logger.warning("Gemini API call timed out after %.1fs", timeout_seconds)
        return None
    except Exception as exc:
        logger.warning("Gemini async invocation failed: %s", exc)
        return None


def is_gemini_configured() -> bool:
    return bool(get_settings().gemini_api_key)
