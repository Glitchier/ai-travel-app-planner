from uuid import UUID

import httpx

from app.core.config import get_settings
from app.core.errors import AppError


async def delete_auth_user(user_id: UUID) -> None:
    """Deletes the Supabase auth user; the FK cascade removes all app data with it."""
    s = get_settings()
    if not (s.supabase_url and s.supabase_secret_key):
        raise AppError(503, "not_configured", "Account deletion isn't configured on the server.")
    key = s.supabase_secret_key.get_secret_value()
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.delete(
                f"{s.supabase_url}/auth/v1/admin/users/{user_id}",
                headers={"apikey": key, "Authorization": f"Bearer {key}"},
            )
    except httpx.HTTPError:
        raise AppError(502, "upstream_error", "Couldn't reach the auth service. Try again.") from None
    if r.status_code not in (200, 204, 404):
        raise AppError(502, "upstream_error", "Couldn't delete the account. Try again.")
