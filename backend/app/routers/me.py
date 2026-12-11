from fastapi import APIRouter

from ..deps import User
from ..schemas.common import Profile

router = APIRouter()


@router.get("/me", response_model=Profile)
def me(user: User):
    return user
