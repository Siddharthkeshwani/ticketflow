from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response

from ..deps import User
from ..schemas.common import Page
from ..schemas.project import Project, ProjectCreate, ProjectListParams, ProjectSummary, ProjectUpdate
from ..services import projects

router = APIRouter()


@router.get("/projects", response_model=Page[ProjectSummary])
def list_projects(_: User, params: Annotated[ProjectListParams, Query()]):
    return projects.list_projects(params)


@router.post("/projects", response_model=Project, status_code=201)
def create_project(body: ProjectCreate, user: User):
    return projects.create_project(body, user)


@router.get("/projects/{project_id}", response_model=ProjectSummary)
def get_project(project_id: UUID, _: User):
    return projects.get_project(project_id)


@router.patch("/projects/{project_id}", response_model=Project)
def update_project(project_id: UUID, body: ProjectUpdate, user: User):
    return projects.update_project(project_id, body, user)


@router.delete("/projects/{project_id}", response_model=None, status_code=204)
def delete_project(project_id: UUID, user: User, confirm: Annotated[str, Query(max_length=30)] = ""):
    projects.delete_project(project_id, confirm, user)
    return Response(status_code=204)
