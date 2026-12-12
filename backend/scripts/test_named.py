import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.services.recommender import recommend_with_explanation
from app.services.retriever import Retriever

r = Retriever()
# 157336 = Interstellar, 293660 = Deadpool
for query in ["i want to watch interstellar", "movies like inception", "a thrilling space adventure with aliens"]:
    out = recommend_with_explanation(r, query, [157336, 293660], [], top_k=5)
    print(f"\n=== {query}  (source : {out['source']}) ===")
    print(out["explanation"])