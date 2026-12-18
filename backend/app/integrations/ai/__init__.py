from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import AppError
from app.integrations.ai.base import AIError, AIProvider, ChatTurn

__all__ = ["AIError", "AIProvider", "ChatTurn", "get_ai"]


@lru_cache
def _provider() -> AIProvider:
    s = get_settings()
    if s.ai_provider == "claude":
        from app.integrations.ai.claude import ClaudeProvider

        return ClaudeProvider(s)
    if s.ai_provider == "gemini":
        from app.integrations.ai.gemini import GeminiProvider

        return GeminiProvider(s)
    raise RuntimeError(f"Unknown AI_PROVIDER {s.ai_provider!r}")


def get_ai() -> AIProvider:
    """FastAPI dependency. 503 when no key is configured so the rest of the app keeps working."""
    if not get_settings().ai_configured:
        raise AppError(503, "ai_not_configured", "AI planning isn't configured on the server.")
    return _provider()
