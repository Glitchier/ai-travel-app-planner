from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import select

from app.api.deps import DB, ProfiledUser, User
from app.core.config import Settings, get_settings
from app.core.errors import not_found
from app.integrations.ai import AIError, AIProvider, get_ai
from app.models import ChatMessage, Conversation
from app.schemas import AssistantMessageIn, AssistantReply, ConversationOut, MessageOut
from app.services import generation, rate_limit

router = APIRouter(prefix="/assistant", tags=["assistant"])


async def _own(db: DB, user_id: UUID, conversation_id: UUID) -> Conversation:
    conv = await db.get(Conversation, conversation_id)
    if not conv or conv.user_id != user_id:
        raise not_found("Conversation")
    return conv


@router.get("/conversations", response_model=list[ConversationOut])
async def conversations(user: User, db: DB, limit: Annotated[int, Query(ge=1, le=200)] = 100):
    return list(
        await db.scalars(
            select(Conversation)
            .where(Conversation.user_id == user.id)
            .order_by(Conversation.updated_at.desc())
            .limit(limit)
        )
    )


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageOut])
async def messages(conversation_id: UUID, user: User, db: DB):
    await _own(db, user.id, conversation_id)
    return list(
        await db.scalars(
            select(ChatMessage).where(ChatMessage.conversation_id == conversation_id).order_by(ChatMessage.created_at)
        )
    )


@router.post("/messages", response_model=AssistantReply, status_code=201)
async def send(
    body: AssistantMessageIn,
    user: ProfiledUser,
    db: DB,
    ai: Annotated[AIProvider, Depends(get_ai)],
    conf: Annotated[Settings, Depends(get_settings)],
):
    await rate_limit.consume(db, user.id, "chat", conf.rate_chat_per_hour)
    await db.commit()
    if body.conversation_id:
        conv = await _own(db, user.id, body.conversation_id)
    else:
        # Title from the first message; only committed with the reply, so failed sends leave nothing behind.
        title = " ".join(body.content.split())
        conv = Conversation(user_id=user.id, title=title if len(title) <= 60 else title[:57].rstrip() + "…")
        db.add(conv)
        await db.flush()
    try:
        u, a = await generation.chat(db, ai, user.id, None, body.content, conv)
    except AIError as e:
        raise generation.ai_error_to_http(e) from None
    await db.refresh(conv)
    return {"user": u, "assistant": a, "conversation": conv}


@router.delete("/conversations/{conversation_id}", status_code=204, response_class=Response)
async def delete_conversation(conversation_id: UUID, user: User, db: DB):
    await db.delete(await _own(db, user.id, conversation_id))
    await db.commit()
