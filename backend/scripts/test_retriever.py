import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.services.retriever import Filters, Retriever

r = Retriever()

print("=== Test 1 : sans filtre ===")
for m in r.search("a thrilling space adventure with aliens", top_k=5):
    print(f"{m.title} ({m.year}) - {m.genres} - sim={m.similarity}")

print("\n=== Test 2 : genre + annee ===")
f = Filters(genres=["Science Fiction"], year_min=2010)
for m in r.search("a thrilling space adventure with aliens", f, top_k=5):
    print(f"{m.title} ({m.year}) - {m.genres} - sim={m.similarity}")

print("\n=== Test 3 : par realisateur ===")
for m in r.search("movies by Christopher Nolan", top_k=5):
    print(f"{m.title} ({m.year}) - {m.director} - sim={m.similarity}")