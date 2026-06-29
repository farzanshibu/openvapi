"""Password hashing and JWT issuance/validation for the control plane."""

from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
import jwt
from openvapi_db.models import User

from .config import get_settings

_ALGORITHM = "HS256"


# ---------- Passwords ----------


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ---------- Tokens ----------


def _encode(claims: dict[str, Any], ttl_seconds: int, token_type: str) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        **claims,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=ttl_seconds)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=_ALGORITHM)


def _base_claims(user: User) -> dict[str, Any]:
    return {
        "sub": str(user.id),
        "org_id": str(user.organization_id),
        "role": str(user.role),
    }


def create_access_token(user: User) -> str:
    settings = get_settings()
    return _encode(_base_claims(user), settings.jwt_access_ttl_seconds, "access")


def create_refresh_token(user: User) -> str:
    settings = get_settings()
    return _encode(_base_claims(user), settings.jwt_refresh_ttl_seconds, "refresh")


def decode_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    return jwt.decode(token, settings.jwt_secret, algorithms=[_ALGORITHM])
