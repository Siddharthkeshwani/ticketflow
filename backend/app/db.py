import re
from functools import lru_cache

from postgrest.exceptions import APIError
from supabase import Client, ClientOptions, create_client

from .config import get_settings
from .errors import missing
from .schemas.common import ListParams


def _client(key: str) -> Client:
    return create_client(
        get_settings().SUPABASE_URL,
        key,
        options=ClientOptions(auto_refresh_token=False, persist_session=False),
    )


@lru_cache
def anon_client() -> Client:
    return _client(get_settings().SUPABASE_ANON_KEY)


@lru_cache
def service_client() -> Client:
    return _client(get_settings().SUPABASE_SERVICE_ROLE_KEY)


def find_row(table: str, row_id, columns: str = "*") -> dict:
    result = service_client().table(table).select(columns).eq("id", str(row_id)).limit(1).execute()
    if not result.data:
        raise missing()
    return result.data[0]


def page_data(query, params: ListParams) -> dict:
    try:
        result = query.range(params.offset, params.offset + params.limit - 1).execute()
        items = result.data
    except APIError as exc:
        if exc.code != "PGRST103" or params.offset == 0:
            raise
        # PostgREST can reject a valid range whose starting row no longer exists.
        result = query.range(0, 0).execute()
        items = []
    total = result.count or 0
    return {"items": items, "total": total, "limit": params.limit,
            "offset": params.offset, "has_more": params.offset + params.limit < total}


def ilike_pattern(value: str) -> str:
    escaped = re.sub(r"([\\%_,()])", r"\\\1", value.strip())
    return f"%{escaped}%"
