"""Verifies Supabase access tokens. FastAPI never issues tokens itself."""

from dataclasses import dataclass
from functools import lru_cache
from uuid import UUID

import jwt
from fastapi import Depends
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.core.errors import AppError

bearer = HTTPBearer(auto_error=False)


def unauthorized() -> AppError:
    return AppError(401, "unauthorized", "Sign in to continue.", {"WWW-Authenticate": "Bearer"})


@dataclass(frozen=True)
class CurrentUser:
    id: UUID
    email: str | None
    name: str | None
    avatar_url: str | None


@lru_cache
def _jwks_client(url: str) -> jwt.PyJWKClient:
    # Keys are cached in-process; Supabase rotates rarely and PyJWKClient refetches on unknown kid.
    return jwt.PyJWKClient(f"{url}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=3600)


async def decode_token(token: str, settings: Settings) -> dict:
    if not settings.supabase_url:
        raise AppError(503, "auth_not_configured", "Authentication isn't configured on the server.")
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise unauthorized()
            key: object = settings.supabase_jwt_secret.get_secret_value()
            algorithms = ["HS256"]
        else:
            key = (
                await run_in_threadpool(_jwks_client(settings.supabase_url).get_signing_key_from_jwt, token)
            ).key
            algorithms = ["RS256", "ES256"]
        return jwt.decode(
            token,
            key,  # type: ignore[arg-type]
            algorithms=algorithms,
            audience=settings.jwt_audience,
            issuer=f"{settings.supabase_url}/auth/v1",
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except (jwt.PyJWTError, ValueError):
        raise unauthorized() from None


async def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    if creds is None or creds.scheme.lower() != "bearer":
        raise unauthorized()
    claims = await decode_token(creds.credentials, settings)
    meta = claims.get("user_metadata") or {}
    try:
        uid = UUID(claims["sub"])
    except ValueError:
        raise unauthorized() from None
    return CurrentUser(
        id=uid,
        email=claims.get("email"),
        name=meta.get("full_name") or meta.get("name") or meta.get("user_name"),
        avatar_url=meta.get("avatar_url"),
    )
