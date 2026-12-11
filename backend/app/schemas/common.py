from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

T = TypeVar("T")
Role = Literal["admin", "member"]
Order = Literal["asc", "desc"]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int
    has_more: bool


class ListParams(BaseModel):
    q: str = Field(default="", max_length=200)
    limit: int = Field(default=20, ge=1, le=100)
    offset: int = Field(default=0, ge=0, le=2_147_483_547)
    order: Order = "desc"


class PersonName(BaseModel):
    id: UUID
    full_name: str


class Person(PersonName):
    email: EmailStr


class Profile(Person):
    role: Role


Name = Annotated[str, Field(min_length=2, max_length=80)]
