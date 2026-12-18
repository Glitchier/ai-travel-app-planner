from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser
from app.models import Profile


async def ensure_profile(db: AsyncSession, user: CurrentUser) -> Profile:
    """Lazily create the profile on first authenticated call (no DB trigger on auth.users needed).
    Email is refreshed from the token; display name/avatar only seed the first time."""
    stmt = (
        insert(Profile)
        .values(id=user.id, email=user.email, display_name=user.name, avatar_url=user.avatar_url)
        .on_conflict_do_update(index_elements=[Profile.id], set_={"email": user.email})
        .returning(Profile)
    )
    profile = (await db.execute(stmt)).scalar_one()
    await db.commit()
    return profile
