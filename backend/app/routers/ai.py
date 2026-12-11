from uuid import UUID

from fastapi import APIRouter

from ..deps import User
from ..schemas.ai import DraftRequest, DraftResponse, ReviewRequest, ReviewResponse, Usage
from ..services.ai_draft import generate_draft, review_draft
from ..services.ai_rate_limit import get_usage

router = APIRouter(prefix="/ai")


@router.post("/draft", response_model=DraftResponse)
def draft(body: DraftRequest, user: User):
    return generate_draft(body.title, body.existing_description, project_id=body.project_id, user_id=user.id)


@router.post("/drafts/{draft_id}/review", response_model=ReviewResponse)
def review(draft_id: UUID, body: ReviewRequest, user: User):
    return review_draft(draft_id, user.id, body.decision)


@router.get("/usage", response_model=Usage)
def usage(user: User):
    return get_usage(user.id)
