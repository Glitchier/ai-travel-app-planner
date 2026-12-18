"""Gemini implementation of AIProvider (official google-genai SDK). Works on the free AI Studio tier."""

import logging

from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.core.config import Settings
from app.integrations.ai.base import AIError, ChatTurn
from app.integrations.ai.prompts import (
    CHAT_SYSTEM,
    DAY_SYSTEM,
    ITINERARY_SYSTEM,
    PACKING_SYSTEM,
    ROADMAP_SYSTEM,
)
from app.integrations.ai.schemas import GeneratedDay, GeneratedItinerary, GeneratedPacking, GeneratedRoadmap

log = logging.getLogger("app.ai")


def _api_error(e: errors.APIError) -> AIError:
    if e.code in (429, 503, 504):  # quota, overloaded ("high demand"), deadline
        return AIError(
            "ai_rate_limited", "The AI service is busy or the free quota is used up. Try again later."
        )
    log.warning("gemini status error %s", e.code)
    return AIError("ai_error", "The AI service returned an error.")


class GeminiProvider:
    def __init__(self, settings: Settings):
        assert settings.gemini_api_key
        self.s = settings
        self.client = genai.Client(
            api_key=settings.gemini_api_key.get_secret_value(),
            http_options=types.HttpOptions(
                timeout=int(settings.ai_timeout_seconds * 1000),  # milliseconds
                retry_options=types.HttpRetryOptions(attempts=3),  # retries 429/5xx with backoff
            ),
        )

    async def _generate(self, system: str, contents, max_tokens: int, schema: type[BaseModel] | None = None):
        config = types.GenerateContentConfig(system_instruction=system, max_output_tokens=max_tokens)
        if schema:
            config.response_mime_type = "application/json"
            config.response_json_schema = schema.model_json_schema()
        try:
            res = await self.client.aio.models.generate_content(
                model=self.s.gemini_model, contents=contents, config=config
            )
        except errors.APIError as e:
            raise _api_error(e) from e
        except Exception as e:  # network errors surface as httpx/aiohttp exceptions
            raise AIError("ai_unavailable", "Couldn't reach the AI service.") from e

        reason = res.candidates[0].finish_reason if res.candidates else None
        if not res.candidates or reason in (types.FinishReason.SAFETY, types.FinishReason.PROHIBITED_CONTENT):
            raise AIError("ai_refused", "The AI declined this request.")
        if reason == types.FinishReason.MAX_TOKENS:
            raise AIError("ai_invalid_output", "The plan was too long to finish.")
        return res.text or ""

    async def _structured[T: BaseModel](self, system: str, user: str, schema: type[T], max_tokens: int) -> T:
        text = await self._generate(system, user, max_tokens, schema)
        try:
            return schema.model_validate_json(text)
        except ValidationError as e:
            raise AIError("ai_invalid_output", f"Model output failed schema validation: {e}") from e

    async def generate_roadmap(self, brief: str, feedback: str | None = None) -> GeneratedRoadmap:
        user = (
            brief if not feedback else f"{brief}\n\nYour previous answer had problems; fix them:\n{feedback}"
        )
        return await self._structured(ROADMAP_SYSTEM, user, GeneratedRoadmap, max_tokens=8_000)

    async def generate_itinerary(self, brief: str, feedback: str | None = None) -> GeneratedItinerary:
        user = (
            brief if not feedback else f"{brief}\n\nYour previous answer had problems; fix them:\n{feedback}"
        )
        return await self._structured(ITINERARY_SYSTEM, user, GeneratedItinerary, max_tokens=48_000)

    async def regenerate_day(self, brief: str, day_context: str, feedback: str | None = None) -> GeneratedDay:
        user = f"{brief}\n\n{day_context}" + (f"\n\nFix these problems: {feedback}" if feedback else "")
        return await self._structured(DAY_SYSTEM, user, GeneratedDay, max_tokens=12_000)

    async def generate_packing(self, brief: str) -> GeneratedPacking:
        return await self._structured(PACKING_SYSTEM, brief, GeneratedPacking, max_tokens=8_000)

    async def chat(self, context: str | None, history: list[ChatTurn]) -> str:
        system = CHAT_SYSTEM + (f"\n\n<trip>\n{context}\n</trip>" if context else "")
        contents = [
            types.Content(
                role="model" if t.role == "assistant" else "user", parts=[types.Part(text=t.content)]
            )
            for t in history
        ]
        try:
            # max_output_tokens includes Gemini's thinking tokens, hence the headroom.
            text = (await self._generate(system, contents, 8_000)).strip()
        except AIError as e:
            if e.code == "ai_refused":
                return "Sorry, I can't help with that request."
            raise
        return text or "Sorry, I couldn't come up with an answer. Try rephrasing?"
