import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.services.profile import recommend
from app.services.retriever import Retriever

r = Retriever()
query = "a great movie to watch tonight"

print("=== Sans profil (cold start) ===")
for m, s in recommend(r, query, [], [], top_k=5):
    print(f"{m.title} ({m.year}) {m.genres} score={s}")

# 27205 = Inception, 157336 = Interstellar (ids TMDB)
print("\n=== Profil : aime Inception + Interstellar ===")
for m, s in recommend(r, query, [27205, 157336], [], top_k=5):
    print(f"{m.title} ({m.year}) {m.genres} score={s}")

# 10681 = WALL-E, 862 = Toy Story
print("\n=== Profil : aime WALL-E + Toy Story ===")
for m, s in recommend(r, query, [10681, 862], [], top_k=5):
    print(f"{m.title} ({m.year}) {m.genres} score={s}")