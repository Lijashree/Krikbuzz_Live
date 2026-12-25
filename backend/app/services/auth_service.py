"""Authentication service."""

from typing import Tuple

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User


def signup_user(db: Session, name: str, email: str, password: str) -> Tuple[str, User]:
    """Register a new fan user. Public signup ALWAYS assigns role='fan'."""
    normalized_email = email.lower().strip()
    cleaned_name = name.strip()
    if len(cleaned_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name must be at least 2 characters long",
        )

    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        name=cleaned_name,
        email=normalized_email,
        hashed_password=hash_password(password),
        role="fan",
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return token, user


def login_user(db: Session, email: str, password: str) -> Tuple[str, User]:
    """Authenticate an existing user by email and password."""
    normalized_email = email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return token, user
