import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.services.recommender import recommend_with_explanation
from app.services.retriever import Retriever

r = Retriever()

# 27205 = Inception, 157336 = Interstellar
result = recommend_with_explanation(
    r, "a mind-bending movie with a great twist",
    liked_ids=[27205, 157336], disliked_ids=[], top_k=5,
)

print("=== Films recommandes ===")
for m in result["recommendations"]:
    print(f"- {m['title']} ({m['year']}) score={m['score']}")

print(f"\n=== Explication (source : {result['source']}) ===")
print(result["explanation"])