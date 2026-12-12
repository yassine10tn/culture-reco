"""
Evaluation du systeme de recommandation (Etape 9).

Usage (depuis backend, venv actif) :
    python scripts/evaluate.py
    python scripts/evaluate.py --skip-multi    (sans le modele multilingue)
    python scripts/evaluate.py --skip-tsne     (sans la visualisation des clusters)
"""
import argparse
import json
import sys
import time
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

import chromadb
import numpy as np
from sentence_transformers import SentenceTransformer

from app.config import BASE_DIR, CHROMA_DIR
from app.services import profile as profile_module
from app.services.profile import recommend
from app.services.retriever import Retriever

MULTI_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
MULTI_COLLECTION = "movies_multi"
OUT_DIR = BASE_DIR.parent / "docs"
FIG_DIR = OUT_DIR / "figures"
K = 5

# ---------------------------------------------------------------------------
# Jeu de requetes : la pertinence est jugee automatiquement sur les metadonnees
#   genres   : le film doit avoir au moins un de ces genres
#   director : le realisateur doit correspondre exactement
#   text_any : le document (synopsis + mots-cles) doit contenir un de ces mots
# ---------------------------------------------------------------------------
QUERIES = [
    {"id": "Q01", "en": "a mind-bending sci-fi movie with a twist ending",
     "fr": "un film de science-fiction qui retourne le cerveau avec une fin surprenante",
     "genres": ["Science Fiction"]},
    {"id": "Q02", "en": "a feel-good comedy to watch with friends",
     "fr": "une com\u00e9die l\u00e9g\u00e8re \u00e0 regarder entre amis",
     "genres": ["Comedy"]},
    {"id": "Q03", "en": "movies by Christopher Nolan",
     "fr": "les films de Christopher Nolan",
     "director": "Christopher Nolan"},
    {"id": "Q04", "en": "a dark psychological thriller",
     "fr": "un thriller psychologique sombre",
     "genres": ["Thriller"]},
    {"id": "Q05", "en": "an animated adventure for the whole family",
     "fr": "une aventure anim\u00e9e pour toute la famille",
     "genres": ["Animation"]},
    {"id": "Q06", "en": "a war movie about World War II",
     "fr": "un film de guerre sur la Seconde Guerre mondiale",
     "genres": ["War"]},
    {"id": "Q07", "en": "a romantic love story",
     "fr": "une belle histoire d'amour romantique",
     "genres": ["Romance"]},
    {"id": "Q08", "en": "zombie apocalypse survival",
     "fr": "survie dans une apocalypse de zombies",
     "text_any": ["zombie"]},
    {"id": "Q09", "en": "a heist movie with a clever crew of thieves",
     "fr": "un film de braquage avec une \u00e9quipe de voleurs astucieux",
     "text_any": ["heist", "robbery", "robber", "thief", "thieves"]},
    {"id": "Q10", "en": "space exploration and astronauts",
     "fr": "exploration spatiale et astronautes",
     "text_any": ["space", "astronaut", "spacecraft"]},
    {"id": "Q11", "en": "a western with gunfighters in the old west",
     "fr": "un western avec des pistoleros dans l'ouest sauvage",
     "genres": ["Western"]},
    {"id": "Q12", "en": "a horror movie with ghosts and a haunted house",
     "fr": "un film d'horreur avec des fant\u00f4mes et une maison hant\u00e9e",
     "genres": ["Horror"]},
    {"id": "Q13", "en": "a superhero team saves the world",
     "fr": "une \u00e9quipe de super-h\u00e9ros sauve le monde",
     "text_any": ["superhero", "super hero", "comic"]},
    {"id": "Q14", "en": "a documentary about music",
     "fr": "un documentaire sur la musique",
     "genres": ["Documentary"]},
    {"id": "Q15", "en": "a historical drama about a king",
     "fr": "un drame historique sur un roi",
     "genres": ["History"]},
    {"id": "Q16", "en": "a musical with singing and dancing",
     "fr": "une com\u00e9die musicale avec chants et danse",
     "genres": ["Music"]},
    {"id": "Q17", "en": "a crime story about the mafia",
     "fr": "une histoire criminelle sur la mafia",
     "text_any": ["mafia", "mobster", "gangster"]},
    {"id": "Q18", "en": "movies directed by Quentin Tarantino",
     "fr": "films r\u00e9alis\u00e9s par Quentin Tarantino",
     "director": "Quentin Tarantino"},
    {"id": "Q19", "en": "movies directed by Steven Spielberg",
     "fr": "films r\u00e9alis\u00e9s par Steven Spielberg",
     "director": "Steven Spielberg"},
]

PERSONAS = ["Animation", "Science Fiction", "Horror", "Romance", "Comedy", "War"]
NEUTRAL = [
    "a great movie to watch tonight",
    "something exciting and memorable",
    "a story that will stay with me",
]
CLUSTER_GENRES = ["Drama", "Comedy", "Action", "Thriller", "Horror",
                  "Animation", "Science Fiction", "Romance"]
COLORS = ["#60a5fa", "#fbbf24", "#f87171", "#a78bfa", "#34d399",
          "#f472b6", "#22d3ee", "#fb923c"]


# ---------------------------------------------------------------------------
# Utilitaires
# ---------------------------------------------------------------------------
def mean(values):
    return float(np.mean(values)) if len(values) > 0 else 0.0


def split_genres(value):
    return [g for g in value.split("|") if g]


def check(q, genres, director, text):
    """Le film (genres, realisateur, texte) satisfait-il le critere de la requete ?"""
    if q.get("genres") and not any(g in genres for g in q["genres"]):
        return False
    if q.get("director") and director != q["director"]:
        return False
    if q.get("text_any") and not any(w in text.lower() for w in q["text_any"]):
        return False
    return True


def describe(q):
    if q.get("genres"):
        return "genre " + "/".join(q["genres"])
    if q.get("director"):
        return "realisateur " + q["director"]
    return "texte contient " + "/".join(q["text_any"][:2])


def alignment(movies, genre):
    return mean([1.0 if genre in m.genres else 0.0 for m in movies])


def ild(movies):
    """Intra-list distance : diversite = distance cosinus moyenne entre les films recommandes."""
    if len(movies) < 2:
        return 0.0
    E = np.array([m.embedding for m in movies])
    S = E @ E.T
    iu = np.triu_indices(len(movies), k=1)
    return float(np.mean(1.0 - S[iu]))


def table(headers, rows):
    out = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for row in rows:
        out.append("| " + " | ".join(str(c) for c in row) + " |")
    return "\n".join(out)


class Engine:
    """Un modele d'embedding + sa collection Chroma."""

    def __init__(self, name, model, collection):
        self.name = name
        self.model = model
        self.collection = collection

    def search(self, text, k=K):
        emb = self.model.encode(text, normalize_embeddings=True).tolist()
        res = self.collection.query(
            query_embeddings=[emb], n_results=k, include=["metadatas", "documents"]
        )
        return res["metadatas"][0], res["documents"][0]


def ensure_multi_collection(client, base_col, model):
    """Construit (une seule fois) l'index multilingue a partir des documents existants."""
    try:
        col = client.get_collection(MULTI_COLLECTION)
        if col.count() == base_col.count():
            print("  index multilingue deja present")
            return col
        client.delete_collection(MULTI_COLLECTION)
    except Exception:
        pass

    print("  construction de l'index multilingue (3 a 8 min)...")
    col = client.create_collection(MULTI_COLLECTION, metadata={"hnsw:space": "cosine"})
    data = base_col.get(include=["metadatas", "documents"])
    ids, docs, metas = data["ids"], data["documents"], data["metadatas"]
    for s in range(0, len(ids), 128):
        emb = model.encode(docs[s:s + 128], normalize_embeddings=True).tolist()
        col.add(ids=ids[s:s + 128], embeddings=emb,
                documents=docs[s:s + 128], metadatas=metas[s:s + 128])
        print(f"    {min(s + 128, len(ids))}/{len(ids)}")
    return col


# ---------------------------------------------------------------------------
# Experience 1 : comparaison des modeles d'embedding
# ---------------------------------------------------------------------------
def eval_models(engines):
    summary, per_query = [], {}
    for eng in engines:
        eng.search("warm up")
        for lang in ("en", "fr"):
            p5s, hits, times = [], [], []
            for q in QUERIES:
                t0 = time.perf_counter()
                metas, docs = eng.search(q[lang])
                times.append((time.perf_counter() - t0) * 1000)
                rel = [check(q, split_genres(m["genres"]), m["director"], d)
                       for m, d in zip(metas, docs)]
                p5s.append(sum(rel) / len(rel))
                hits.append(1.0 if rel and rel[0] else 0.0)
                per_query[(eng.name, lang, q["id"])] = p5s[-1]
            summary.append({"engine": eng.name, "lang": lang, "p5": mean(p5s),
                            "hit1": mean(hits), "ms": mean(times)})

    md = ["## 1. Comparaison des modeles d'embedding", "",
          f"{len(QUERIES)} requetes, pertinence jugee automatiquement sur les metadonnees. "
          f"Precision@{K} = part des {K} premiers resultats pertinents ; Hit@1 = le premier resultat est pertinent.",
          "",
          table(["Modele", "Langue", f"Precision@{K}", "Hit@1", "Latence (ms)"],
                [[s["engine"], s["lang"].upper(), f"{s['p5']:.3f}", f"{s['hit1']:.3f}", f"{s['ms']:.0f}"]
                 for s in summary]),
          "", "### Detail par requete (Precision@5)", ""]
    cols = [(e.name, lang) for e in engines for lang in ("en", "fr")]
    md.append(table(
        ["Id", "Requete (EN)", "Critere"] + [f"{n} {l.upper()}" for n, l in cols],
        [[q["id"], q["en"], describe(q)] + [f"{per_query[(n, l, q['id'])]:.1f}" for n, l in cols]
         for q in QUERIES],
    ))
    return summary, "\n".join(md)


# ---------------------------------------------------------------------------
# Experience 2 : effet du profil utilisateur
# ---------------------------------------------------------------------------
def build_liked(col):
    data = col.get(include=["metadatas"])
    liked_map, titles = {}, {}
    for persona in PERSONAS:
        cands = [(int(i), m) for i, m in zip(data["ids"], data["metadatas"])
                 if f"|{persona}|" in m["genres"]]
        cands.sort(key=lambda x: x[1]["popularity"], reverse=True)
        liked_map[persona] = [i for i, _ in cands[:5]]
        titles[persona] = [m["title"] for _, m in cands[:5]]
    return liked_map, titles


def profile_effect(r, liked_map, titles):
    rows, plot = [], []
    for persona, liked in liked_map.items():
        b_al, p_al, b_d, p_d = [], [], [], []
        for nq in NEUTRAL:
            base = [m for m, _ in recommend(r, nq, [], [], top_k=30) if m.id not in liked][:10]
            prof = [m for m, _ in recommend(r, nq, liked, [], top_k=10)]
            b_al.append(alignment(base, persona))
            p_al.append(alignment(prof, persona))
            b_d.append(ild(base))
            p_d.append(ild(prof))
        plot.append({"persona": persona, "base": mean(b_al), "prof": mean(p_al)})
        rows.append([persona, ", ".join(titles[persona][:3]) + "...",
                     f"{mean(b_al):.2f}", f"{mean(p_al):.2f}",
                     f"{mean(p_al) - mean(b_al):+.2f}",
                     f"{mean(b_d):.2f}", f"{mean(p_d):.2f}"])
    avg_gain = mean([p["prof"] - p["base"] for p in plot])
    md = ["## 2. Effet du profil utilisateur", "",
          "Persona = 5 films les plus populaires d'un genre, simules comme 'aimes'. "
          f"Requetes volontairement neutres : {NEUTRAL}. "
          "Alignement = part des 10 recommandations ayant le genre du persona. "
          "ILD = diversite (distance cosinus moyenne entre recommandations).", "",
          table(["Persona", "Films aimes", "Alignement sans profil", "Alignement avec profil",
                 "Gain", "ILD sans", "ILD avec"], rows),
          "", f"**Gain moyen d'alignement : {avg_gain:+.2f}**"]
    return plot, "\n".join(md)


# ---------------------------------------------------------------------------
# Experience 3 : poids du scoring
# ---------------------------------------------------------------------------
def weight_sweep(r, liked_map):
    specific = [q for q in QUERIES if not q.get("text_any")]
    orig = (profile_module.W_QUERY, profile_module.W_TASTE)
    rows = []
    try:
        for wq, wt in [(0.9, 0.0), (0.7, 0.2), (0.6, 0.3), (0.5, 0.4), (0.3, 0.6)]:
            profile_module.W_QUERY, profile_module.W_TASTE = wq, wt
            aligns, precs = [], []
            for persona, liked in liked_map.items():
                for nq in NEUTRAL:
                    res = [m for m, _ in recommend(r, nq, liked, [], top_k=10)]
                    aligns.append(alignment(res, persona))
                for q in specific:
                    if persona in (q.get("genres") or []):
                        continue  # on ne teste pas une requete qui coincide avec le persona
                    res = [m for m, _ in recommend(r, q["en"], liked, [], top_k=K)]
                    if res:
                        precs.append(sum(check(q, m.genres, m.director, "") for m in res) / len(res))
            rows.append([wq, wt, f"{mean(aligns):.2f}", f"{mean(precs):.2f}"])
    finally:
        profile_module.W_QUERY, profile_module.W_TASTE = orig

    md = ["## 3. Choix des poids du scoring", "",
          "Score = W_QUERY x sim(requete) + W_TASTE x sim(gout) + 0.1 x popularite. "
          "Alignement au gout (requetes neutres) contre fidelite a la requete "
          f"(Precision@{K} sur des requetes specifiques, avec un profil d'un autre genre).", "",
          table(["W_QUERY", "W_TASTE", "Alignement au gout", "Fidelite a la requete"], rows),
          "", "Choix retenu : W_QUERY = 0.5, W_TASTE = 0.4 (compromis)."]
    return rows, "\n".join(md)


# ---------------------------------------------------------------------------
# Figures
# ---------------------------------------------------------------------------
def fig_models(summary):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.style.use("dark_background")
    labels = [f"{s['engine']}\n{s['lang'].upper()}" for s in summary]
    vals = [s["p5"] for s in summary]
    fig, ax = plt.subplots(figsize=(8, 4.5))
    bars = ax.bar(labels, vals, color=["#8b5cf6", "#d946ef", "#f59e0b", "#34d399"][:len(vals)])
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v + 0.01, f"{v:.2f}", ha="center", fontsize=10)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel(f"Precision@{K}")
    ax.set_title("Comparaison des modeles d'embedding (EN / FR)")
    fig.savefig(FIG_DIR / "eval_models.png", dpi=160, bbox_inches="tight")
    plt.close(fig)


def fig_profile(plot):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.style.use("dark_background")
    x = np.arange(len(plot))
    fig, ax = plt.subplots(figsize=(9, 4.5))
    ax.bar(x - 0.2, [p["base"] for p in plot], 0.4, label="Sans profil", color="#64748b")
    ax.bar(x + 0.2, [p["prof"] for p in plot], 0.4, label="Avec profil", color="#d946ef")
    ax.set_xticks(x)
    ax.set_xticklabels([p["persona"] for p in plot], rotation=15)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Alignement au genre prefere")
    ax.set_title("Effet du profil utilisateur sur les recommandations")
    ax.legend()
    fig.savefig(FIG_DIR / "eval_profile.png", dpi=160, bbox_inches="tight")
    plt.close(fig)


def fig_clusters(col):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from sklearn.decomposition import PCA
    from sklearn.manifold import TSNE

    data = col.get(include=["metadatas", "embeddings"])
    X = np.array(data["embeddings"])
    labels = []
    for m in data["metadatas"]:
        gs = split_genres(m["genres"])
        labels.append(next((g for g in gs if g in CLUSTER_GENRES), "Other"))
    arr = np.array(labels)

    print(f"  PCA(50) puis t-SNE sur {len(X)} films (1 a 3 min)...")
    X50 = PCA(n_components=50, random_state=42).fit_transform(X)
    XY = TSNE(n_components=2, perplexity=40, init="pca", random_state=42).fit_transform(X50)

    plt.style.use("dark_background")
    fig, ax = plt.subplots(figsize=(10, 7.5))
    other = arr == "Other"
    ax.scatter(XY[other, 0], XY[other, 1], s=6, c="#475569", alpha=0.35, label="Autres")
    for g, c in zip(CLUSTER_GENRES, COLORS):
        mask = arr == g
        ax.scatter(XY[mask, 0], XY[mask, 1], s=9, c=c, alpha=0.8, label=g)
    ax.legend(loc="upper left", bbox_to_anchor=(1.01, 1.0), markerscale=2.5, frameon=False)
    ax.set_xticks([])
    ax.set_yticks([])
    ax.set_title("Espace des embeddings (t-SNE) : 4798 films colores par genre")
    fig.savefig(FIG_DIR / "clusters_tsne.png", dpi=160, bbox_inches="tight")
    plt.close(fig)


# ---------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-multi", action="store_true")
    ap.add_argument("--skip-tsne", action="store_true")
    args = ap.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    FIG_DIR.mkdir(parents=True, exist_ok=True)

    print("Chargement du retriever...")
    r = Retriever()
    engines = [Engine("MiniLM-L6 (EN)", r.model, r.collection)]
    if not args.skip_multi:
        print("Chargement du modele multilingue...")
        multi_model = SentenceTransformer(MULTI_MODEL)
        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        multi_col = ensure_multi_collection(client, r.collection, multi_model)
        engines.append(Engine("MiniLM-L12 (multilingue)", multi_model, multi_col))

    sections = ["# Resultats d'evaluation", "",
                f"Genere le {time.strftime('%Y-%m-%d %H:%M')}", ""]
    results = {}

    print("\n[1/4] Comparaison des modeles...")
    summary, md = eval_models(engines)
    sections += [md, ""]
    results["models"] = summary
    print(md.split("### Detail")[0])
    fig_models(summary)

    print("\n[2/4] Effet du profil...")
    liked_map, titles = build_liked(r.collection)
    plot, md = profile_effect(r, liked_map, titles)
    sections += [md, ""]
    results["profile"] = plot
    print(md)
    fig_profile(plot)

    print("\n[3/4] Poids du scoring...")
    rows, md = weight_sweep(r, liked_map)
    sections += [md, ""]
    results["weights"] = rows
    print(md)

    if not args.skip_tsne:
        print("\n[4/4] Visualisation des clusters...")
        fig_clusters(r.collection)
    else:
        print("\n[4/4] t-SNE ignore")

    (OUT_DIR / "evaluation_results.md").write_text("\n".join(sections), encoding="utf-8")
    (OUT_DIR / "evaluation_results.json").write_text(
        json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\nTermine. Fichiers generes :")
    print("  docs/evaluation_results.md")
    print("  docs/evaluation_results.json")
    print("  docs/figures/eval_models.png, eval_profile.png, clusters_tsne.png")


if __name__ == "__main__":
    main()

