"""
Retriever : recherche semantique + filtres sur ChromaDB.
"""
from dataclasses import dataclass, field

import chromadb
from sentence_transformers import SentenceTransformer

from app.config import CHROMA_DIR, COLLECTION_NAME, EMBEDDING_MODEL


@dataclass
class Filters:
    """Filtres optionnels fournis par l'utilisateur."""
    genres: list[str] = field(default_factory=list)
    countries: list[str] = field(default_factory=list)
    year_min: int | None = None
    year_max: int | None = None


@dataclass
class Movie:
    """Resultat de recherche."""
    id: int
    title: str
    year: int
    genres: list[str]
    countries: list[str]
    director: str
    vote_average: float
    overview: str
    similarity: float  # entre 0 et 1 (1 = tres proche)
    embedding: list[float] | None = None


class Retriever:
    def __init__(self):
        # Charge une seule fois (couteux)
        self.model = SentenceTransformer(EMBEDDING_MODEL)
        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        self.collection = client.get_collection(COLLECTION_NAME)

    @staticmethod
    def _split(value: str) -> list[str]:
        """'|Action|Drama|' -> ['Action', 'Drama']"""
        return [x for x in value.split("|") if x]

    @staticmethod
    def _build_where(f: Filters) -> dict | None:
        """Filtre Chroma (uniquement l'annee ici)."""
        conditions = []
        if f.year_min is not None:
            conditions.append({"year": {"$gte": f.year_min}})
        if f.year_max is not None:
            conditions.append({"year": {"$lte": f.year_max}})
        if not conditions:
            return None
        return conditions[0] if len(conditions) == 1 else {"$and": conditions}

    def get_embeddings(self, movie_ids: list[int]):
        """Retourne les embeddings des films donnes (pour le profil)."""
        res = self.collection.get(
            ids=[str(i) for i in movie_ids],
            include=["embeddings"],
        )
        return res["embeddings"]

    def search(self, query: str, filters: Filters | None = None,
               top_k: int = 10, overfetch: int = 5, query_emb=None) -> list[Movie]:
        filters = filters or Filters()

        # 1. Embedding de la requete (meme modele que pour l'indexation)
        query_emb = query_emb if query_emb is not None else self.model.encode(query, normalize_embeddings=True).tolist()

        # 2. Recherche (plus de resultats si post-filtrage)
        n_results = top_k * overfetch if (filters.genres or filters.countries) else top_k
        res = self.collection.query(
            query_embeddings=[query_emb],
            n_results=n_results,
            where=self._build_where(filters),
            include=["metadatas", "documents", "distances", "embeddings"],
        )

        # 3. Post-filtrage genres / pays + conversion en objets Movie
        movies: list[Movie] = []
        for i in range(len(res["ids"][0])):
            meta = res["metadatas"][0][i]
            genres = self._split(meta["genres"])
            countries = self._split(meta["countries"])

            if filters.genres and not all(g in genres for g in filters.genres):
                continue
            if filters.countries and not any(c in countries for c in filters.countries):
                continue

            movies.append(Movie(
                id=int(res["ids"][0][i]),
                title=meta["title"],
                year=meta["year"],
                genres=genres,
                countries=countries,
                director=meta["director"],
                vote_average=meta["vote_average"],
                overview=res["documents"][0][i].split("Overview: ", 1)[-1],
                similarity=round(1 - res["distances"][0][i], 4),
                embedding=[float(x) for x in res["embeddings"][0][i]],
            ))
            if len(movies) == top_k:
                break
        return movies