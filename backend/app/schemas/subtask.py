from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import Field, model_validator

from .common import Body

SubtaskTitle = Annotated[str, Field(min_length=1, max_length=200)]


class SubtaskCreate(Body):
    title: SubtaskTitle


class SubtaskUpdate(Body):
    title: SubtaskTitle | None = None
    is_done: bool | None = None

    @model_validator(mode="after")
    def validate_fields(self):
        if not self.model_fields_set or any(getattr(self, key) is None for key in self.model_fields_set):
            raise ValueError("Provide a title or completion state.")
        return self


class Subtask(SubtaskCreate):
    id: UUID
    task_id: UUID
    is_done: bool
    position: int
    created_at: datetime
    updated_at: datetime
