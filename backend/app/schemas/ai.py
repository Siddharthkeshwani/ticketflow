from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

from .common import Body
from .task import Priority

ReviewDecision = Literal["accepted", "edited", "rejected"]
DraftStatus = Literal["pending_review", "accepted", "edited", "rejected", "blocked", "failed"]


class DraftRequest(Body):
    project_id: UUID
    title: str
    existing_description: str = ""


class ReviewRequest(Body):
    decision: ReviewDecision


class ReviewResponse(BaseModel):
    status: ReviewDecision


class Usage(BaseModel):
    used_last_minute: int
    used_today: int
    limit_minute: int
    limit_day: int


class Warning(BaseModel):
    code: str
    message: str


class DraftOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    description: str = Field(max_length=1200)
    subtasks: list[Annotated[str, Field(min_length=1, max_length=120)]] = Field(max_length=8)
    suggested_priority: Priority
    needs_clarification: StrictBool
    clarifying_questions: list[Annotated[str, Field(min_length=1, max_length=240)]] = Field(max_length=3)
    refuse: StrictBool
    refuse_reason: str = Field(max_length=240)

    @field_validator("subtasks", mode="before")
    @classmethod
    def no_multiline_steps(cls, values):
        if isinstance(values, list) and any(
            isinstance(value, str) and value.splitlines() != [value] for value in values
        ):
            raise ValueError("Each subtask must be one line.")
        return values

    @model_validator(mode="after")
    def validate_shape(self):
        if self.refuse:
            if self.subtasks:
                raise ValueError("Refused drafts cannot contain subtasks.")
        elif self.needs_clarification:
            if self.description or self.subtasks or not self.clarifying_questions:
                raise ValueError("Clarification drafts contain questions only.")
        elif not self.description or not 3 <= len({step.casefold() for step in self.subtasks}) == len(self.subtasks):
            raise ValueError("Drafts require a description and three to eight unique subtasks.")
        return self


class DraftResponse(BaseModel):
    draft_id: UUID | None
    status: Literal["pending_review"] = "pending_review"
    model_used: str | None
    fallback_used: bool
    description: str
    subtasks: list[str]
    suggested_priority: Priority
    needs_clarification: bool
    clarifying_questions: list[str]
    warnings: list[Warning]
    strict_review: bool
