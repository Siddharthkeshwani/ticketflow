from uuid import UUID

from postgrest.exceptions import APIError

from ..db import find_row, ilike_pattern, page_data, service_client
from ..deps import can_delete_task, can_modify_task
from ..errors import forbidden, missing, validation
from ..schemas.common import Profile
from ..schemas.task import TaskCreate, TaskStatus, TaskUpdate, TaskListParams

TASK_SELECT = (
    "id,project_id,number,title,description,status,priority,reporter_id,assignee_id,"
    "due_date,ai_generated,ai_draft_id,created_at,updated_at,project:projects(key),"
    "assignee:profiles!tasks_assignee_id_fkey(id,full_name),"
    "reporter:profiles!tasks_reporter_id_fkey(id,full_name),"
    "subtasks(id,task_id,title,is_done,position,created_at,updated_at)"
)


def task_result(row: dict):
    task = row.copy()
    project = task.pop("project")
    task["key"] = f"{project['key']}-{task['number']}"
    task["subtasks"] = sorted(task["subtasks"], key=lambda step: (step["position"], step["id"]))
    return task


def get_task(task_id: UUID):
    return task_result(find_row("tasks", task_id, TASK_SELECT))


def list_tasks(project_id: UUID, params: TaskListParams):
    find_row("projects", project_id, "id")
    query = service_client().table("tasks").select(TASK_SELECT, count="exact").eq(
        "project_id", str(project_id)
    )
    for param in ("status", "priority", "assignee_id"):
        if value := getattr(params, param):
            query = query.eq(param, str(value))
    if params.q.strip():
        query = query.ilike("title", ilike_pattern(params.q))
    column = "priority_rank" if params.sort == "priority" else params.sort
    page = page_data(query.order(column, desc=params.order == "desc").order("number").order("id"), params)
    page["items"] = [task_result(row) for row in page["items"]]
    return page


def create_task(project_id: UUID, body: TaskCreate, user: Profile):
    find_row("projects", project_id, "id")
    try:
        result = service_client().rpc("create_ticket", {
            "p_project": str(project_id), "p_reporter": str(user.id), "p_data": body.model_dump(mode="json")
        }).execute()
    except APIError as exc:
        if exc.message == "invalid_draft_owner":
            raise forbidden() from None
        if exc.message == "invalid_draft_state":
            raise validation("This draft cannot be used to create a task.") from None
        if exc.code == "23503":
            raise validation("The selected project or assignee is unavailable.") from None
        raise
    return get_task(UUID(result.data))


def writable_task(task_id: UUID, user: Profile) -> dict:
    row = find_row("tasks", task_id, "id,reporter_id,assignee_id,project:projects(owner_id)")
    if not can_modify_task(user, row, row["project"]):
        raise forbidden()
    return row


def update_task(task_id: UUID, body: TaskUpdate | TaskStatus, user: Profile):
    original = writable_task(task_id, user)
    query = service_client().table("tasks").update(body.model_dump(mode="json", exclude_unset=True)).eq(
        "id", str(task_id)
    )
    # An assignee may have been replaced since the permission check above.
    if not can_delete_task(user, original, original["project"]):
        query = query.eq("assignee_id", str(user.id))
    try:
        result = query.execute()
    except APIError as exc:
        if exc.code == "23503":
            raise validation("The selected assignee is unavailable.") from None
        raise
    if not result.data:
        writable_task(task_id, user)
        raise missing()
    return get_task(task_id)


def delete_task(task_id: UUID, user: Profile):
    row = find_row("tasks", task_id, "id,reporter_id,assignee_id,project:projects(owner_id)")
    if not can_delete_task(user, row, row["project"]):
        raise forbidden()
    service_client().table("tasks").delete().eq("id", str(task_id)).execute()
