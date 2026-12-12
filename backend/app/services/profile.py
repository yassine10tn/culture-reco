"""
Profil utilisateur : vecteur de gout + scoring des recommandations.
"""
import numpy as np

from app.services.retriever import Filters, Movie, Retriever

# Poids du scoring (a justifier / ajuster dans le rapport)
W_QUERY = 0.5
W_TASTE = 0.4
W_POP = 0.1
DISLIKE_WEIGHT = 0.5


def build_taste_vector(retriever: Retriever,
                       liked_ids: list[int],
                       disliked_ids: list[int]) -> np.ndarray | None:
    """Vecteur de gout = moyenne(likes) - 0.5 * moyenne(dislikes)."""
    if not liked_ids and not disliked_ids:
        return None  # cold start

    taste = None
    if liked_ids:
        taste = np.mean(np.array(retriever.get_embeddings(liked_ids)), axis=0)
    if disliked_ids:
        dis = DISLIKE_WEIGHT * np.mean(np.array(retriever.get_embeddings(disliked_ids)), axis=0)
        taste = -dis if taste is None else taste - dis

    norm = np.linalg.norm(taste)
    return taste / norm if norm > 0 else None


def recommend(retriever: Retriever,
              query: str,
              liked_ids: list[int],
              disliked_ids: list[int],
              filters: Filters | None = None,
              top_k: int = 5) -> list[tuple[Movie, float]]:
    """Retourne une liste de (film, score) triee par score decroissant."""
    q_emb = np.array(retriever.model.encode(query, normalize_embeddings=True))
    taste = build_taste_vector(retriever, liked_ids, disliked_ids)

    # 1. Candidats issus de la requete
    pool = {m.id: m for m in retriever.search(query, filters, top_k=top_k * 6)}

    # 2. Candidats issus du profil (films proches du gout de l'utilisateur)
    if taste is not None:
        for m in retriever.search(query, filters, top_k=top_k * 6, query_emb=taste.tolist()):
            pool.setdefault(m.id, m)

    # 3. On retire les films deja vus
    seen = set(liked_ids) | set(disliked_ids)
    candidates = [m for m in pool.values() if m.id not in seen]

    max_pop = max((m.vote_average for m in candidates), default=1) or 1

    # 4. Score combine
    scored = []
    for m in candidates:
        emb = np.array(m.embedding)
        sim_query = float(np.dot(q_emb, emb))
        pop = m.vote_average / max_pop
        if taste is None:
            score = 0.9 * sim_query + W_POP * pop
        else:
            sim_taste = float(np.dot(taste, emb))
            score = W_QUERY * sim_query + W_TASTE * sim_taste + W_POP * pop
        scored.append((m, round(score, 4)))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]