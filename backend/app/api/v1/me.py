from fastapi import APIRouter, Response
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from app.api.deps import DB, ProfiledUser, User
from app.core.config import get_settings
from app.core.errors import AppError, not_found
from app.integrations.supabase_admin import delete_auth_user
from app.models import Profile, SavedDestination
from app.schemas import ProfileOut, ProfileUpdate
from app.services import destinations
from app.services.profiles import ensure_profile

router = APIRouter(prefix="/me", tags=["me"])


@router.get("", response_model=ProfileOut)
async def get_me(user: User, db: DB):
    return await ensure_profile(db, user)


@router.patch("", response_model=ProfileOut)
async def update_me(body: ProfileUpdate, user: ProfiledUser, db: DB):
    profile = await db.get(Profile, user.id)
    assert profile
    patch = body.model_dump(exclude_unset=True)
    if "preferences" in patch:
        patch["preferences"] = body.preferences.model_dump(exclude_none=True) if body.preferences else {}
    for k, v in patch.items():
        setattr(profile, k, v)
    await db.commit()
    await db.refresh(profile)
    return profile


@router.delete("", status_code=204, response_class=Response)
async def delete_me(user: User, db: DB):
    if get_settings().is_demo(user.email):
        raise AppError(403, "forbidden", "The demo account can't be deleted.")
    await delete_auth_user(user.id)  # cascades through the auth.users FK
    await db.execute(delete(Profile).where(Profile.id == user.id))  # idempotent belt-and-braces
    await db.commit()


@router.get("/saved-destinations")
async def saved(user: User, db: DB) -> list[dict]:
    slugs = await db.scalars(
        select(SavedDestination.slug)
        .where(SavedDestination.user_id == user.id)
        .order_by(SavedDestination.created_at.desc())
    )
    cat = destinations.catalogue()
    return [destinations.summary(cat[s]) for s in slugs if s in cat]


@router.put("/saved-destinations/{slug}", status_code=204, response_class=Response)
async def save(slug: str, user: ProfiledUser, db: DB):
    if slug not in destinations.catalogue():
        raise not_found("Destination")
    await db.execute(insert(SavedDestination).values(user_id=user.id, slug=slug).on_conflict_do_nothing())
    await db.commit()


@router.delete("/saved-destinations/{slug}", status_code=204, response_class=Response)
async def unsave(slug: str, user: User, db: DB):
    await db.execute(
        delete(SavedDestination).where(SavedDestination.user_id == user.id, SavedDestination.slug == slug)
    )
    await db.commit()
