"""Schemas Pydantic (equivalent des interfaces TypeScript cote Angular)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=72)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["admin", "user"]
    username: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    role: Literal["admin", "user"]


class FilmIn(BaseModel):
    title: str = Field(min_length=1)
    overview: str = Field(min_length=10)
    year: int = Field(ge=1888, le=2100)
    genres: list[str] = []
    keywords: list[str] = []
    countries: list[str] = []
    cast: list[str] = []
    director: str = ""
    language: str = "en"
    vote_average: float = Field(default=0.0, ge=0, le=10)


class FilmOut(BaseModel):
    id: int
    title: str
    year: int
    genres: list[str]
    countries: list[str]
    director: str
    language: str
    vote_average: float
    popularity: float
    overview: str
    keywords: list[str]
    cast: list[str]


class FilmPage(BaseModel):
    items: list[FilmOut]
    total: int
    page: int
    page_size: int


class FeedbackIn(BaseModel):
    movie_id: int
    value: Literal["like", "dislike"]


class FeedbackOut(BaseModel):
    movie_id: int
    value: Literal["like", "dislike"]
    title: str
    year: int


class RecoIn(BaseModel):
    query: str = Field(min_length=3)
    genres: list[str] = []
    countries: list[str] = []
    year_min: int | None = None
    year_max: int | None = None
    top_k: int = Field(default=5, ge=1, le=10)


class RecoFilm(BaseModel):
    id: int
    title: str
    year: int
    genres: list[str]
    director: str
    vote_average: float
    overview: str
    score: float


class RecoOut(BaseModel):
    recommendations: list[RecoFilm]
    explanation: str
    source: str