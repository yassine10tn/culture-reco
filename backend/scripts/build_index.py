"""
Indexation des films dans ChromaDB.
Entree : data/movies_clean.csv
Sortie : chroma_db/
"""
import ast
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

import chromadb
import pandas as pd
from sentence_transformers import SentenceTransformer

from app.config import CHROMA_DIR, COLLECTION_NAME, EMBEDDING_MODEL, MOVIES_CSV

BATCH_SIZE = 256


def to_list(value):
    try:
        return ast.literal_eval(value)
    except (ValueError, SyntaxError):
        return []


def build_document(row):
    """Texte sur lequel on calcule l'embedding."""
    return (
        f"Title: {row['title']}. "
        f"Genres: {', '.join(row['genres'])}. "
        f"Keywords: {', '.join(row['keywords'])}. "
        f"Director: {row['director']}. "
        f"Cast: {', '.join(row['cast'])}. "
        f"Overview: {row['overview']}"
    )


def main():
    df = pd.read_csv(MOVIES_CSV)
    for col in ["genres", "keywords", "countries", "cast"]:
        df[col] = df[col].apply(to_list)
    df["director"] = df["director"].fillna("")

    print(f"{len(df)} films charges")

    model = SentenceTransformer(EMBEDDING_MODEL)
    client = chromadb.PersistentClient(path=str(CHROMA_DIR))

    try:
        client.delete_collection(COLLECTION_NAME)
    except Exception:
        pass
    collection = client.create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )

    for start in range(0, len(df), BATCH_SIZE):
        batch = df.iloc[start:start + BATCH_SIZE]
        documents = [build_document(r) for _, r in batch.iterrows()]
        embeddings = model.encode(documents, normalize_embeddings=True).tolist()

        metadatas = [
            {
                "title": r["title"],
                "year": int(r["year"]),
                "genres": "|" + "|".join(r["genres"]) + "|",
                "countries": "|" + "|".join(r["countries"]) + "|",
                "language": r["original_language"],
                "director": r["director"],
                "vote_average": float(r["vote_average"]),
                "popularity": float(r["popularity"]),
            }
            for _, r in batch.iterrows()
        ]
        ids = [str(i) for i in batch["id"]]

        collection.add(ids=ids, embeddings=embeddings,
                       documents=documents, metadatas=metadatas)
        print(f"  {min(start + BATCH_SIZE, len(df))}/{len(df)}")

    print(f"OK Index cree : {collection.count()} films dans ChromaDB")


if __name__ == "__main__":
    main()