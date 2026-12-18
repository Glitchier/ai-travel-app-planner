from dataclasses import dataclass
from typing import Protocol

from app.integrations.ai.schemas import GeneratedDay, GeneratedItinerary, GeneratedPacking, GeneratedRoadmap


class AIError(Exception):
    """Provider failure. `code` is stored on the trip and mapped to user-facing copy by the frontend."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


@dataclass
class ChatTurn:
    role: str  # "user" | "assistant"
    content: str


class AIProvider(Protocol):
    async def generate_roadmap(self, brief: str, feedback: str | None = None) -> GeneratedRoadmap: ...

    async def generate_itinerary(self, brief: str, feedback: str | None = None) -> GeneratedItinerary: ...

    async def regenerate_day(
        self, brief: str, day_context: str, feedback: str | None = None
    ) -> GeneratedDay: ...

    async def generate_packing(self, brief: str) -> GeneratedPacking: ...

    async def chat(self, context: str | None, history: list[ChatTurn]) -> str: ...
