from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.db_models import Feedback, User
from app.models.schemas import RecoIn, RecoOut
from app.routers.deps import get_current_user, get_retriever
from app.services.recommender import recommend_with_explanation
from app.services.retriever import Filters, Retriever

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


# def (et pas async def) : FastAPI l'execute dans un thread, le calcul est bloquant
@router.post("", response_model=RecoOut)
def get_recommendations(body: RecoIn, user: User = Depends(get_current_user),
                        db: Session = Depends(get_db),
                        retriever: Retriever = Depends(get_retriever)):
    rows = db.query(Feedback).filter(Feedback.user_id == user.id).all()
    liked = [r.movie_id for r in rows if r.value == 1]
    disliked = [r.movie_id for r in rows if r.value == -1]

    filters = Filters(genres=body.genres, countries=body.countries,
                      year_min=body.year_min, year_max=body.year_max)
    return recommend_with_explanation(retriever, body.query, liked, disliked,
                                      filters, body.top_k)