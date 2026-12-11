from uuid import UUID

from postgrest.exceptions import APIError

from ..db import find_row, service_client
from ..errors import error, missing
from ..schemas.common import Profile
from ..schemas.subtask import SubtaskCreate, SubtaskUpdate
from .tasks import writable_task


def add_subtask(task_id: UUID, body: SubtaskCreate, user: Profile):
    writable_task(task_id, user)
    try:
        result = service_client().table("subtasks").insert(
            {"task_id": str(task_id), "title": body.title}
        ).execute()
    except APIError as exc:
        if exc.message == "subtask_limit":
            raise error(409, "subtask_limit", "A task can have up to 50 subtasks.") from None
        if exc.code == "23503":
            raise missing() from None
        raise
    return result.data[0]


def update_subtask(subtask_id: UUID, body: SubtaskUpdate, user: Profile):
    subtask = find_row("subtasks", subtask_id, "task_id")
    writable_task(UUID(subtask["task_id"]), user)
    result = service_client().table("subtasks").update(body.model_dump(exclude_unset=True)).eq(
        "id", str(subtask_id)
    ).execute()
    if not result.data:
        raise missing()
    return result.data[0]


def delete_subtask(subtask_id: UUID, user: Profile):
    subtask = find_row("subtasks", subtask_id, "task_id")
    writable_task(UUID(subtask["task_id"]), user)
    service_client().table("subtasks").delete().eq("id", str(subtask_id)).execute()
