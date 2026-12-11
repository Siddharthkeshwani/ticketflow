from uuid import UUID

from fastapi import APIRouter, Response

from ..deps import User
from ..schemas.subtask import Subtask, SubtaskCreate, SubtaskUpdate
from ..services import subtasks

router = APIRouter()


@router.post("/tasks/{task_id}/subtasks", response_model=Subtask, status_code=201)
def add_subtask(task_id: UUID, body: SubtaskCreate, user: User):
    return subtasks.add_subtask(task_id, body, user)


@router.patch("/subtasks/{subtask_id}", response_model=Subtask)
def update_subtask(subtask_id: UUID, body: SubtaskUpdate, user: User):
    return subtasks.update_subtask(subtask_id, body, user)


@router.delete("/subtasks/{subtask_id}", response_model=None, status_code=204)
def delete_subtask(subtask_id: UUID, user: User):
    subtasks.delete_subtask(subtask_id, user)
    return Response(status_code=204)
