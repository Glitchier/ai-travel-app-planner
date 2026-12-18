from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user
from app.db import get_db
from app.services.profiles import ensure_profile

DB = Annotated[AsyncSession, Depends(get_db)]
User = Annotated[CurrentUser, Depends(get_current_user)]


async def _with_profile(user: User, db: DB) -> CurrentUser:
    """For endpoints that insert user-owned rows: guarantees the profile row (FK target) exists."""
    await ensure_profile(db, user)
    return user


ProfiledUser = Annotated[CurrentUser, Depends(_with_profile)]
