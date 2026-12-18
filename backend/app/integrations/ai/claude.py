"""Claude implementation of AIProvider (official anthropic SDK)."""

import logging

import anthropic
from pydantic import ValidationError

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
# Server-side refusal fallback: if the model declines for policy reasons, the API retries on its default
# fallback model inside the same call.
FALLBACK_BETA = "server-side-fallback-2026-07-01"


class ClaudeProvider:
    def __init__(self, settings: Settings):
        assert settings.anthropic_api_key
        self.s = settings
        self.client = anthropic.AsyncAnthropic(
            api_key=settings.anthropic_api_key.get_secret_value(),
            max_retries=2,  # SDK retries 429/5xx/connection errors with backoff
            timeout=settings.ai_timeout_seconds,
        )

    async def _structured[T](self, system: str, user: str, schema: type[T], max_tokens: int) -> T:
        try:
            # Streaming: long itineraries can exceed the SDK's non-streaming time budget.
            async with self.client.beta.messages.stream(
                model=self.s.ai_model,
                max_tokens=max_tokens,
                system=system,
                messages=[{"role": "user", "content": user}],
                output_format=schema,
                output_config={"effort": self.s.ai_effort_generate},
                betas=[FALLBACK_BETA],
                fallbacks="default",
            ) as stream:
                msg = await stream.get_final_message()
        except (ValidationError, ValueError) as e:
            raise AIError("ai_invalid_output", f"Model output failed schema validation: {e}") from e
        except anthropic.RateLimitError as e:
            raise AIError("ai_rate_limited", "The AI service is busy. Try again in a minute.") from e
        except anthropic.APIStatusError as e:
            log.warning("anthropic status error %s", e.status_code)
            raise AIError("ai_error", "The AI service returned an error.") from e
        except anthropic.APIConnectionError as e:
            raise AIError("ai_unavailable", "Couldn't reach the AI service.") from e

        if msg.stop_reason == "refusal":
            raise AIError("ai_refused", "The AI declined this request.")
        if msg.stop_reason == "max_tokens":
            raise AIError("ai_invalid_output", "The plan was too long to finish.")
        if msg.parsed_output is None:
            raise AIError("ai_invalid_output", "The AI returned no structured plan.")
        return msg.parsed_output  # type: ignore[return-value]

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
        try:
            msg = await self.client.beta.messages.create(
                model=self.s.ai_model,
                max_tokens=4_000,
                system=system,
                messages=[{"role": t.role, "content": t.content} for t in history],  # type: ignore[misc]
                output_config={"effort": self.s.ai_effort_chat},
                betas=[FALLBACK_BETA],
                fallbacks="default",
            )
        except anthropic.RateLimitError as e:
            raise AIError("ai_rate_limited", "The AI service is busy. Try again in a minute.") from e
        except anthropic.APIStatusError as e:
            log.warning("anthropic status error %s", e.status_code)
            raise AIError("ai_error", "The AI service returned an error.") from e
        except anthropic.APIConnectionError as e:
            raise AIError("ai_unavailable", "Couldn't reach the AI service.") from e
        if msg.stop_reason == "refusal":
            return "Sorry, I can't help with that request."
        text = "".join(b.text for b in msg.content if b.type == "text").strip()
        return text or "Sorry, I couldn't come up with an answer. Try rephrasing?"
