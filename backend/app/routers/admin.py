"""Espace administrateur : tableau de bord (statistiques)."""
from collections import Counter
from datetime import datetime, time, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.admin_schemas import AdminStats, DayCount, GenreCount, RecentQuery, TopFilm
from app.models.db_models import Feedback, RecoLog, User, utcnow
from app.routers.deps import get_catalog, require_admin
from app.services.catalog import Catalog

router = APIRouter(prefix="/admin", tags=["admin"])


def _film_meta(catalog: Catalog, ids: list[int]) -> dict[int, dict]:
    """Metadonnees ChromaDB des films donnes."""
    unique = sorted(set(ids))
    if not unique:
        return {}
    res = catalog.col.get(ids=[str(i) for i in unique], include=["metadatas"])
    return {int(i): m for i, m in zip(res["ids"], res["metadatas"])}


# ---------------------------------------------------------------- statistiques
@router.get("/stats", response_model=AdminStats)
def stats(db: Session = Depends(get_db), catalog: Catalog = Depends(get_catalog),
          _admin: User = Depends(require_admin)):
    now = utcnow()
    week_ago = now - timedelta(days=7)

    users_total = db.query(func.count(User.id)).scalar() or 0
    users_active = db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar() or 0
    admins = db.query(func.count(User.id)).filter(User.role == "admin").scalar() or 0
    new_users_7d = db.query(func.count(User.id)).filter(User.created_at >= week_ago).scalar() or 0

    likes_total = db.query(func.count(Feedback.id)).filter(Feedback.value == 1).scalar() or 0
    dislikes_total = db.query(func.count(Feedback.id)).filter(Feedback.value == -1).scalar() or 0

    recos_total = db.query(func.count(RecoLog.id)).scalar() or 0
    recos_7d = db.query(func.count(RecoLog.id)).filter(RecoLog.created_at >= week_ago).scalar() or 0
    gemini_count = db.query(func.count(RecoLog.id)).filter(RecoLog.source == "gemini").scalar() or 0
    avg_latency = db.query(func.avg(RecoLog.latency_ms)).scalar()
    llm_rate = (gemini_count / recos_total) if recos_total else None

    # Demandes par jour (14 derniers jours, jours vides inclus)
    today = now.date()
    first_day = today - timedelta(days=13)
    created = (
        db.query(RecoLog.created_at)
        .filter(RecoLog.created_at >= datetime.combine(first_day, time.min))
        .all()
    )
    per_day = Counter(row[0].date() for row in created)
    recos_per_day = [
        DayCount(date=(first_day + timedelta(days=i)).isoformat(),
                 count=per_day.get(first_day + timedelta(days=i), 0))
        for i in range(14)
    ]

    # Films les plus aimes
    top_rows = (
        db.query(Feedback.movie_id, func.count(Feedback.id))
        .filter(Feedback.value == 1)
        .group_by(Feedback.movie_id)
        .order_by(func.count(Feedback.id).desc())
        .limit(5)
        .all()
    )
    top_meta = _film_meta(catalog, [mid for mid, _ in top_rows])
    top_liked = [
        TopFilm(movie_id=mid, title=top_meta[mid]["title"], year=top_meta[mid]["year"], likes=n)
        for mid, n in top_rows if mid in top_meta
    ]

    # Genres des films aimes
    liked_ids = [r[0] for r in db.query(Feedback.movie_id).filter(Feedback.value == 1).all()]
    liked_meta = _film_meta(catalog, liked_ids)
    genre_counter: Counter[str] = Counter()
    for mid in liked_ids:
        meta = liked_meta.get(mid)
        if meta:
            genre_counter.update(g for g in meta["genres"].split("|") if g)
    genres_liked = [GenreCount(genre=g, count=n) for g, n in genre_counter.most_common(8)]

    # Dernieres demandes
    recent_rows = (
        db.query(RecoLog, User.username)
        .outerjoin(User, User.id == RecoLog.user_id)
        .order_by(RecoLog.id.desc())
        .limit(8)
        .all()
    )
    recent_queries = [
        RecentQuery(id=log.id, username=username, query=log.query, filters=log.filters,
                    source=log.source, latency_ms=log.latency_ms, n_results=log.n_results,
                    created_at=log.created_at)
        for log, username in recent_rows
    ]

    return AdminStats(
        users_total=users_total, users_active=users_active, admins=admins,
        new_users_7d=new_users_7d, films_total=catalog.col.count(),
        likes_total=likes_total, dislikes_total=dislikes_total,
        recos_total=recos_total, recos_7d=recos_7d, llm_rate=llm_rate,
        avg_latency_ms=float(avg_latency) if avg_latency is not None else None,
        recos_per_day=recos_per_day, top_liked=top_liked,
        genres_liked=genres_liked, recent_queries=recent_queries,
    )