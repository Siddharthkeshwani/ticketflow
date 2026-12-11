from typing import Annotated

from fastapi import APIRouter, Query

from ..db import ilike_pattern, page_data, service_client
from ..deps import User
from ..schemas.common import ListParams, Page, Person

router = APIRouter()


@router.get("/users", response_model=Page[Person])
def users(_: User, params: Annotated[ListParams, Query()]):
    query = service_client().table("profiles").select("id,full_name,email", count="exact")
    if params.q.strip():
        query = query.ilike("full_name", ilike_pattern(params.q))
    return page_data(query.order("full_name", desc=False).order("id"), params)
