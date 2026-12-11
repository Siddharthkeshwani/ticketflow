from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response

from ..deps import User
from ..schemas.common import Page
from ..schemas.task import Task, TaskCreate, TaskListParams, TaskStatus, TaskUpdate
from ..services import tasks

router = APIRouter()


@router.get("/projects/{project_id}/tasks", response_model=Page[Task])
def list_tasks(project_id: UUID, _: User, params: Annotated[TaskListParams, Query()]):
    return tasks.list_tasks(project_id, params)


@router.post("/projects/{project_id}/tasks", response_model=Task, status_code=201)
def create_task(project_id: UUID, body: TaskCreate, user: User):
    return tasks.create_task(project_id, body, user)


@router.get("/tasks/{task_id}", response_model=Task)
def get_task(task_id: UUID, _: User):
    return tasks.get_task(task_id)


@router.patch("/tasks/{task_id}", response_model=Task)
def update_task(task_id: UUID, body: TaskUpdate, user: User):
    return tasks.update_task(task_id, body, user)


@router.patch("/tasks/{task_id}/status", response_model=Task)
def move_task(task_id: UUID, body: TaskStatus, user: User):
    return tasks.update_task(task_id, body, user)


@router.delete("/tasks/{task_id}", response_model=None, status_code=204)
def delete_task(task_id: UUID, user: User):
    tasks.delete_task(task_id, user)
    return Response(status_code=204)
