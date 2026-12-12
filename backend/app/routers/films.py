from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.db_models import Feedback
from app.models.schemas import FilmIn, FilmOut, FilmPage
from app.routers.deps import get_catalog, require_admin
from app.services.catalog import Catalog

router = APIRouter(prefix="/films", tags=["films"])


@router.get("", response_model=FilmPage)
def list_films(q: str = "", genre: str = "",
               year_min: int | None = None, year_max: int | None = None,
               page: int = Query(1, ge=1), page_size: int = Query(12, ge=1, le=100),
               catalog: Catalog = Depends(get_catalog)):
    return catalog.list(q, genre, year_min, year_max, page, page_size)


# /genres AVANT /{film_id} sinon "genres" serait interprete comme un id
@router.get("/genres", response_model=list[str])
def list_genres(catalog: Catalog = Depends(get_catalog)):
    return catalog.genres()


@router.get("/{film_id}", response_model=FilmOut)
def get_film(film_id: int, catalog: Catalog = Depends(get_catalog)):
    film = catalog.get(film_id)
    if film is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Film introuvable")
    return film


@router.post("", response_model=FilmOut, status_code=status.HTTP_201_CREATED)
def create_film(data: FilmIn, catalog: Catalog = Depends(get_catalog),
                _admin=Depends(require_admin)):
    return catalog.create(data.model_dump())


@router.put("/{film_id}", response_model=FilmOut)
def update_film(film_id: int, data: FilmIn, catalog: Catalog = Depends(get_catalog),
                _admin=Depends(require_admin)):
    film = catalog.update(film_id, data.model_dump())
    if film is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Film introuvable")
    return film


@router.delete("/{film_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_film(film_id: int, catalog: Catalog = Depends(get_catalog),
                db: Session = Depends(get_db), _admin=Depends(require_admin)):
    if not catalog.delete(film_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Film introuvable")
    # On supprime aussi les feedbacks lies a ce film
    db.query(Feedback).filter(Feedback.movie_id == film_id).delete()
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)