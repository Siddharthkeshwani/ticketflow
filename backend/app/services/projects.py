from uuid import UUID

from postgrest.exceptions import APIError

from ..db import find_row, ilike_pattern, page_data, service_client
from ..deps import can_modify_project
from ..errors import error, forbidden, missing
from ..schemas.common import Profile
from ..schemas.project import ProjectCreate, ProjectListParams, ProjectUpdate


def list_projects(params: ProjectListParams):
    query = service_client().table("v_project_summary").select("*", count="exact")
    if params.q.strip():
        query = query.ilike("name", ilike_pattern(params.q))
    return page_data(query.order(params.sort, desc=params.order == "desc").order("id"), params)


def get_project(project_id: UUID):
    return find_row("v_project_summary", project_id)


def create_project(body: ProjectCreate, user: Profile):
    try:
        response = service_client().table("projects").insert(
            {**body.model_dump(), "owner_id": str(user.id)}
        ).execute()
    except APIError as exc:
        if exc.code == "23505":
            raise error(409, "project_key_taken", "This project key is already in use.") from None
        raise
    return response.data[0]


def update_project(project_id: UUID, body: ProjectUpdate, user: Profile):
    project = find_row("projects", project_id)
    if not can_modify_project(user, project):
        raise forbidden()
    result = service_client().table("projects").update(body.model_dump(exclude_unset=True)).eq(
        "id", str(project_id)
    ).execute()
    if not result.data:
        raise missing()
    return result.data[0]


def delete_project(project_id: UUID, confirm: str, user: Profile):
    project = find_row("projects", project_id)
    if not can_modify_project(user, project):
        raise forbidden()
    if project["key"] != confirm:
        raise error(422, "confirm_mismatch", "Type the exact project key to delete the project.")
    service_client().table("projects").delete().eq("id", str(project_id)).execute()
