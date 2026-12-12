"""
LLM : genere l'explication des recommandations a partir des films retrouves (RAG).
Le LLM ne choisit pas les films : il les explique, en s'appuyant uniquement
sur les donnees et les "liens" calcules par le systeme (anti-hallucination).
"""
from app.config import GEMINI_API_KEY, GEMINI_MODEL

SYSTEM_PROMPT = (
    "Tu es un assistant de recommandation de films. "
    "Tu recois une demande utilisateur, ses films aimes/non aimes, et une liste de films "
    "DEJA selectionnes par le systeme, avec des 'liens' factuels calcules. "
    "Regles strictes : "
    "1) Parle UNIQUEMENT des films de la liste fournie, dans le meme ordre. "
    "2) Utilise UNIQUEMENT les informations fournies (genres, realisateur, synopsis, annee, liens). "
    "N'invente aucun acteur, intrigue, fait ou ressemblance. "
    "3) Pour chaque film, ecris 2 phrases maximum : pourquoi il correspond a la demande. "
    "Appuie-toi sur les liens fournis ; s'il n'y en a pas, parle seulement du theme et du synopsis, "
    "et ne pretends pas qu'il ressemble aux films aimes. "
    "4) Un film marque 'FILM DEMANDE' : dis en une phrase qu'il est dans le catalogue, puis passe aux suivants. "
    "5) Reponds dans la langue de la demande de l'utilisateur. "
    "6) Format : une ligne par film commencant par le titre en gras (**Titre (annee)**)."
)


def links_text(reasons: dict) -> str:
    """Liens factuels (calcules, jamais inventes) entre un film et le profil / la demande."""
    parts = []
    if reasons.get("same_director_as"):
        parts.append(f"m\u00eame r\u00e9alisateur que {reasons['same_director_as']}")
    if reasons.get("shared_genres"):
        parts.append(
            f"partage les genres {', '.join(reasons['shared_genres'][:3])} "
            f"avec {reasons['shared_with']}, que tu as aim\u00e9"
        )
    if reasons.get("similar_to") and reasons["similar_to"] != reasons.get("shared_with"):
        parts.append(f"proche de {reasons['similar_to']}")
    if not parts:
        return ""
    text = "; ".join(parts)
    return text[0].upper() + text[1:] + "."


def build_prompt(query, liked_titles, disliked_titles, items, anchor_title):
    lines = []
    for i, it in enumerate(items, 1):
        tag = " [FILM DEMANDE]" if it.get("requested") else ""
        links = links_text(it.get("reasons", {})) or "aucun lien avec les films aimes"
        lines.append(
            f"{i}. {it['title']} ({it['year']}){tag} | Genres: {', '.join(it['genres'])} | "
            f"Realisateur: {it['director'] or 'inconnu'} | Liens: {links} | "
            f"Synopsis: {it['overview'][:300]}"
        )
    return (
        f"Demande de l'utilisateur : {query}\n"
        f"Films aimes : {', '.join(liked_titles) or 'aucun'}\n"
        f"Films non aimes : {', '.join(disliked_titles) or 'aucun'}\n\n"
        "Films selectionnes :\n" + "\n".join(lines) + "\n\nEcris les recommandations."
    )


def fallback_explanation(items):
    """Explication sans LLM : uniquement des faits calcules, aucune ressemblance inventee."""
    lines = []
    for it in items:
        head = f"**{it['title']} ({it['year']})**"
        genres = ", ".join(it["genres"][:3])
        if it.get("requested"):
            lines.append(f"{head} : le film demand\u00e9 est dans le catalogue ({genres}).")
            continue
        base = f"{head} : {genres}"
        if it["director"]:
            base += f", r\u00e9alis\u00e9 par {it['director']}"
        links = links_text(it.get("reasons", {}))
        lines.append(f"{base}. {links or 'Correspond \u00e0 ta demande.'}")
    return "\n".join(lines)


def explain(query, liked_titles, disliked_titles, items, anchor_title=None):
    """Retourne (texte, source) avec source = 'gemini' ou 'fallback ...'."""
    if not items:
        return "Aucun film ne correspond \u00e0 ta demande.", "fallback"

    if not GEMINI_API_KEY:
        return fallback_explanation(items), "fallback (pas de cle API)"

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=build_prompt(query, liked_titles, disliked_titles, items, anchor_title),
            config=types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT, temperature=0.4),
        )
        return response.text, "gemini"
    except Exception as e:
        msg = str(e)[:120].replace("\n", " ")
        return fallback_explanation(items), f"fallback (erreur LLM : {msg})"