"""
Catalog : CRUD des films dans ChromaDB (utilise par l'admin).
Chaque creation / modification recalcule l'embedding du film.
"""
from app.services.retriever import Retriever


def _between(text: str, start: str, end: str) -> str:
    try:
        return text.split(start, 1)[1].split(end, 1)[0]
    except IndexError:
        return ""


def _split_pipe(value: str) -> list[str]:
    return [x for x in value.split("|") if x]


def _split_csv(value: str) -> list[str]:
    return [x.strip() for x in value.split(", ") if x.strip()]


def build_document(f: dict) -> str:
    """Meme format que scripts/build_index.py."""
    return (
        f"Title: {f['title']}. "
        f"Genres: {', '.join(f['genres'])}. "
        f"Keywords: {', '.join(f['keywords'])}. "
        f"Director: {f['director']}. "
        f"Cast: {', '.join(f['cast'])}. "
        f"Overview: {f['overview']}"
    )


def build_metadata(f: dict) -> dict:
    return {
        "title": f["title"],
        "year": int(f["year"]),
        "genres": "|" + "|".join(f["genres"]) + "|",
        "countries": "|" + "|".join(f["countries"]) + "|",
        "language": f["language"],
        "director": f["director"],
        "vote_average": float(f["vote_average"]),
        "popularity": float(f.get("popularity", 0.0)),
    }


class Catalog:
    def __init__(self, retriever: Retriever):
        self.retriever = retriever
        self.col = retriever.collection

    @staticmethod
    def _to_film(film_id, meta, doc) -> dict:
        return {
            "id": int(film_id),
            "title": meta["title"],
            "year": meta["year"],
            "genres": _split_pipe(meta["genres"]),
            "countries": _split_pipe(meta["countries"]),
            "director": meta.get("director", ""),
            "language": meta.get("language", "en"),
            "vote_average": meta.get("vote_average", 0.0),
            "popularity": meta.get("popularity", 0.0),
            "overview": doc.split("Overview: ", 1)[-1],
            "keywords": _split_csv(_between(doc, "Keywords: ", ". Director: ")),
            "cast": _split_csv(_between(doc, "Cast: ", ". Overview: ")),
        }

    def _all(self) -> list[dict]:
        res = self.col.get(include=["metadatas", "documents"])
        return [self._to_film(i, m, d)
                for i, m, d in zip(res["ids"], res["metadatas"], res["documents"])]

    def genres(self) -> list[str]:
        return sorted({g for f in self._all() for g in f["genres"]})

    def list(self, q="", genre="", year_min=None, year_max=None,
             page=1, page_size=12) -> dict:
        films = self._all()
        if q:
            ql = q.lower()
            films = [f for f in films if ql in f["title"].lower()]
        if genre:
            films = [f for f in films if genre.lower() in [g.lower() for g in f["genres"]]]
        if year_min is not None:
            films = [f for f in films if f["year"] >= year_min]
        if year_max is not None:
            films = [f for f in films if f["year"] <= year_max]

        films.sort(key=lambda f: f["popularity"], reverse=True)
        start = (page - 1) * page_size
        return {"items": films[start:start + page_size], "total": len(films),
                "page": page, "page_size": page_size}

    def get(self, film_id: int) -> dict | None:
        res = self.col.get(ids=[str(film_id)], include=["metadatas", "documents"])
        if not res["ids"]:
            return None
        return self._to_film(res["ids"][0], res["metadatas"][0], res["documents"][0])

    def _upsert(self, film_id: int, data: dict) -> dict:
        doc = build_document(data)
        emb = self.retriever.model.encode(doc, normalize_embeddings=True).tolist()
        self.col.upsert(ids=[str(film_id)], embeddings=[emb],
                        documents=[doc], metadatas=[build_metadata(data)])
        return self.get(film_id)

    def create(self, data: dict) -> dict:
        ids = self.col.get(include=["metadatas"])["ids"]
        new_id = max((int(i) for i in ids), default=0) + 1
        return self._upsert(new_id, data)

    def update(self, film_id: int, data: dict) -> dict | None:
        existing = self.get(film_id)
        if existing is None:
            return None
        data["popularity"] = existing["popularity"]  # on garde la popularite
        return self._upsert(film_id, data)

    def delete(self, film_id: int) -> bool:
        if self.get(film_id) is None:
            return False
        self.col.delete(ids=[str(film_id)])
        return True