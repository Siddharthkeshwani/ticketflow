from datetime import datetime
from uuid import UUID

from pydantic import Field, model_validator

from .common import Body, ListParams, Name

from typing import Literal


class ProjectListParams(ListParams):
    sort: Literal["created_at", "name"] = "created_at"


class ProjectCreate(Body):
    key: str = Field(pattern=r"^[A-Z][A-Z0-9]{1,5}$")
    name: Name
    description: str = Field(default="", max_length=500)


class ProjectUpdate(Body):
    name: Name | None = None
    description: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_fields(self):
        if not self.model_fields_set or any(getattr(self, key) is None for key in self.model_fields_set):
            raise ValueError("Provide a name or description.")
        return self


class Project(ProjectCreate):
    id: UUID
    owner_id: UUID | None
    task_counter: int
    created_at: datetime
    updated_at: datetime


class ProjectSummary(Project):
    owner_name: str | None
    total_count: int
    todo_count: int
    in_progress_count: int
    qa_count: int
    released_count: int
