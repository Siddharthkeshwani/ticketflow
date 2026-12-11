from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, field_validator, model_validator

from .common import Body, ListParams, PersonName
from .subtask import Subtask, SubtaskTitle

Status = Literal["todo", "in_progress", "qa", "released"]
Priority = Literal["low", "medium", "high", "critical"]
Title = Annotated[str, Field(min_length=3, max_length=200)]
Description = Annotated[str, Field(max_length=4000)]


class TaskListParams(ListParams):
    status: Status | None = None
    priority: Priority | None = None
    assignee_id: UUID | None = None
    sort: Literal["created_at", "updated_at", "due_date", "priority", "number"] = "created_at"


class TaskFields(Body):
    title: Title
    description: Description = ""
    priority: Priority = "medium"
    assignee_id: UUID | None = None
    due_date: date | None = None
    status: Status = "todo"


class TaskCreate(TaskFields):
    subtasks: list[SubtaskTitle] = Field(default_factory=list, max_length=20)
    ai_draft_id: UUID | None = None

    @field_validator("subtasks", mode="before")
    @classmethod
    def strip_subtasks(cls, values):
        if not isinstance(values, list):
            return values
        return [value.strip() if isinstance(value, str) else value for value in values]


class TaskUpdate(Body):
    title: Title | None = None
    description: Description | None = None
    priority: Priority | None = None
    assignee_id: UUID | None = None
    due_date: date | None = None

    @model_validator(mode="after")
    def validate_fields(self):
        required = {"title", "description", "priority"} & self.model_fields_set
        if not self.model_fields_set or any(getattr(self, key) is None for key in required):
            raise ValueError("Provide at least one valid field.")
        return self


class TaskStatus(Body):
    status: Status


class Task(TaskFields):
    id: UUID
    project_id: UUID
    number: int
    key: str
    reporter_id: UUID | None
    assignee: PersonName | None
    reporter: PersonName | None
    ai_generated: bool
    ai_draft_id: UUID | None
    subtasks: list[Subtask]
    created_at: datetime
    updated_at: datetime
