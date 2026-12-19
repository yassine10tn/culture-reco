"""Schemas Pydantic de l'espace administrateur."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, field_serializer


def _iso_utc(value: datetime | None) -> str | None:
    """Les dates sont stockees en UTC sans fuseau : on ajoute 'Z' pour que le navigateur convertisse."""
    return None if value is None else value.isoformat() + "Z"


class UserAdminOut(BaseModel):
    id: int
    username: str
    role: Literal["admin", "user"]
    is_active: bool
    created_at: datetime | None = None
    last_login_at: datetime | None = None
    likes: int = 0
    dislikes: int = 0
    recos: int = 0

    @field_serializer("created_at", "last_login_at")
    def _serialize_dates(self, value: datetime | None) -> str | None:
        return _iso_utc(value)


class UserPage(BaseModel):
    items: list[UserAdminOut]
    total: int
    page: int
    page_size: int


class UserPatch(BaseModel):
    role: Literal["admin", "user"] | None = None
    is_active: bool | None = None


class PasswordResetOut(BaseModel):
    username: str
    temporary_password: str


class TopFilm(BaseModel):
    movie_id: int
    title: str
    year: int
    likes: int


class GenreCount(BaseModel):
    genre: str
    count: int


class DayCount(BaseModel):
    date: str
    count: int


class RecentQuery(BaseModel):
    id: int
    username: str | None
    query: str
    filters: str
    source: str
    latency_ms: int
    n_results: int
    created_at: datetime

    @field_serializer("created_at")
    def _serialize_date(self, value: datetime) -> str | None:
        return _iso_utc(value)


class AdminStats(BaseModel):
    users_total: int
    users_active: int
    admins: int
    new_users_7d: int
    films_total: int
    likes_total: int
    dislikes_total: int
    recos_total: int
    recos_7d: int
    llm_rate: float | None
    avg_latency_ms: float | None
    recos_per_day: list[DayCount]
    top_liked: list[TopFilm]
    genres_liked: list[GenreCount]
    recent_queries: list[RecentQuery]


class AuditOut(BaseModel):
    id: int
    admin_username: str
    action: str
    target: str
    created_at: datetime

    @field_serializer("created_at")
    def _serialize_date(self, value: datetime) -> str | None:
        return _iso_utc(value)
