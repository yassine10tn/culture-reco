import time

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.db_models import Feedback, RecoLog, User
from app.models.schemas import RecoIn, RecoOut
from app.routers.deps import get_current_user, get_retriever
from app.services.recommender import recommend_with_explanation
from app.services.retriever import Filters, Retriever

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


def _filters_label(body: RecoIn) -> str:
    parts: list[str] = []
    if body.genres:
        parts.append("/".join(body.genres))
    if body.countries:
        parts.append("/".join(body.countries))
    if body.year_min is not None or body.year_max is not None:
        parts.append(f"{body.year_min or '...'}-{body.year_max or '...'}")
    return " | ".join(parts)[:255]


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

    started = time.perf_counter()
    result = recommend_with_explanation(retriever, body.query, liked, disliked,
                                        filters, body.top_k)
    latency_ms = int((time.perf_counter() - started) * 1000)

    # Journal pour le tableau de bord (ne doit jamais faire echouer la reponse)
    try:
        db.add(RecoLog(
            user_id=user.id,
            query=body.query[:500],
            filters=_filters_label(body),
            top_k=body.top_k,
            n_results=len(result["recommendations"]),
            source="gemini" if result["source"].startswith("gemini") else "fallback",
            latency_ms=latency_ms,
        ))
        db.commit()
    except Exception:
        db.rollback()

    return result