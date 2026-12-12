from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.db_models import Feedback, User
from app.models.schemas import FeedbackIn, FeedbackOut
from app.routers.deps import get_catalog, get_current_user
from app.services.catalog import Catalog

router = APIRouter(prefix="/feedback", tags=["feedback"])


@router.post("", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def set_feedback(data: FeedbackIn, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db), catalog: Catalog = Depends(get_catalog)):
    film = catalog.get(data.movie_id)
    if film is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Film introuvable")

    value = 1 if data.value == "like" else -1
    fb = db.query(Feedback).filter(Feedback.user_id == user.id,
                                   Feedback.movie_id == data.movie_id).first()
    if fb is None:
        fb = Feedback(user_id=user.id, movie_id=data.movie_id, value=value)
        db.add(fb)
    else:
        fb.value = value  # l'utilisateur change d'avis
    db.commit()
    return FeedbackOut(movie_id=film["id"], value=data.value,
                       title=film["title"], year=film["year"])


@router.get("", response_model=list[FeedbackOut])
def my_feedback(user: User = Depends(get_current_user),
                db: Session = Depends(get_db), catalog: Catalog = Depends(get_catalog)):
    rows = db.query(Feedback).filter(Feedback.user_id == user.id).all()
    if not rows:
        return []
    res = catalog.col.get(ids=[str(r.movie_id) for r in rows], include=["metadatas"])
    meta_by_id = {int(i): m for i, m in zip(res["ids"], res["metadatas"])}
    return [
        FeedbackOut(movie_id=r.movie_id,
                    value="like" if r.value == 1 else "dislike",
                    title=meta_by_id[r.movie_id]["title"],
                    year=meta_by_id[r.movie_id]["year"])
        for r in rows if r.movie_id in meta_by_id
    ]


@router.delete("/{movie_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_feedback(movie_id: int, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    db.query(Feedback).filter(Feedback.user_id == user.id,
                              Feedback.movie_id == movie_id).delete()
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)