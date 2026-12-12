"""
Orchestrateur : retriever + profil + LLM  ->  recommandations expliquees.
"""
import re

from app.services.llm import explain
from app.services.profile import recommend
from app.services.retriever import Filters, Retriever

# Mots d'une phrase de demande qui ne font pas partie d'un titre de film
_FILLER = {
    "i", "want", "wanna", "to", "watch", "see", "would", "like", "love", "movie", "movies",
    "film", "films", "similar", "show", "me", "recommend", "something", "a", "an", "the",
    "please", "find", "give", "some", "of", "about", "for", "tonight", "today", "can", "you",
    "suggest", "any", "that", "is", "are",
}


def _normalize(text: str) -> str:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return " ".join(w for w in words if w not in _FILLER)


def find_named_film(retriever: Retriever, query: str) -> int | None:
    """Si la demande se reduit au titre d'un film du catalogue ("i want to watch interstellar")."""
    target = _normalize(query)
    if len(target) < 5:  # evite les faux positifs (Big, Her, Up...)
        return None
    data = retriever.collection.get(include=["metadatas"])
    best: tuple[int, float] | None = None
    for fid, meta in zip(data["ids"], data["metadatas"]):
        if _normalize(meta["title"]) == target:
            if best is None or meta["popularity"] > best[1]:
                best = (int(fid), meta["popularity"])
    return best[0] if best else None


def _row(retriever: Retriever, film_id: int) -> tuple[dict | None, str | None]:
    """Fiche d'un film + son document d'indexation."""
    res = retriever.collection.get(ids=[str(film_id)], include=["metadatas", "documents"])
    if not res["ids"]:
        return None, None
    meta, doc = res["metadatas"][0], res["documents"][0]
    row = {
        "id": film_id,
        "title": meta["title"],
        "year": meta["year"],
        "genres": [g for g in meta["genres"].split("|") if g],
        "director": meta.get("director", ""),
        "vote_average": meta["vote_average"],
        "overview": doc.split("Overview: ", 1)[-1],
    }
    return row, doc


def titles_of(retriever: Retriever, ids: list[int]) -> list[str]:
    if not ids:
        return []
    res = retriever.collection.get(ids=[str(i) for i in ids], include=["metadatas"])
    return [m["title"] for m in res["metadatas"]]


def _reasons(item: dict, liked_rows: list[dict], anchor: dict | None) -> dict:
    """Liens factuels entre un film recommande et le profil (calcules, pas inventes)."""
    reasons: dict = {}

    best_title, best_shared = None, []
    for liked in liked_rows:
        shared = [g for g in item["genres"] if g in liked["genres"]]
        if len(shared) > len(best_shared):
            best_title, best_shared = liked["title"], shared
    if best_shared:
        reasons["shared_genres"] = best_shared
        reasons["shared_with"] = best_title

    if item["director"]:
        for liked in liked_rows:
            if liked["director"] == item["director"]:
                reasons["same_director_as"] = liked["title"]
                break

    if anchor and item["id"] != anchor["id"]:
        reasons["similar_to"] = anchor["title"]
    return reasons


def recommend_with_explanation(retriever: Retriever,
                               query: str,
                               liked_ids: list[int],
                               disliked_ids: list[int],
                               filters: Filters | None = None,
                               top_k: int = 5) -> dict:
    # 1. La demande nomme-t-elle un film precis ? Si oui il sert d'ancre de recherche.
    anchor, anchor_doc = None, None
    anchor_id = find_named_film(retriever, query)
    if anchor_id is not None:
        anchor, anchor_doc = _row(retriever, anchor_id)
    similar_only = bool(re.search(r"\b(like|similar)\b", query.lower()))

    # 2. Recommandation (profil inclus). Avec une ancre, on cherche ses voisins.
    scored = recommend(retriever, anchor_doc or query, liked_ids, disliked_ids, filters, top_k + 1)
    items = [
        {
            "id": m.id, "title": m.title, "year": m.year, "genres": m.genres,
            "director": m.director, "vote_average": m.vote_average,
            "overview": m.overview, "score": score,
        }
        for m, score in scored
    ]

    # 3. Le film demande passe en tete (meme s'il est deja dans les films aimes)
    if anchor:
        items = [i for i in items if i["id"] != anchor["id"]]
        if not similar_only:
            top = items[0]["score"] if items else 1.0
            items.insert(0, {**anchor, "score": top, "requested": True})
    items = items[:top_k]

    # 4. Liens factuels + explication
    liked_rows = [row for row in (_row(retriever, i)[0] for i in liked_ids) if row]
    for it in items:
        it["reasons"] = {} if it.get("requested") else _reasons(it, liked_rows, anchor)

    text, source = explain(
        query,
        [r["title"] for r in liked_rows],
        titles_of(retriever, disliked_ids),
        items,
        anchor["title"] if anchor else None,
    )

    keys = ("id", "title", "year", "genres", "director", "vote_average", "overview", "score")
    return {
        "recommendations": [{k: it[k] for k in keys} for it in items],
        "explanation": text,
        "source": source,
    }