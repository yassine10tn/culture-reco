"""
Pretraitement du dataset TMDB 5000.
Entree : data/tmdb_5000_movies.csv + tmdb_5000_credits.csv
Sortie : data/movies_clean.csv
"""
import ast
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def parse_names(value, limit=None):
    """Transforme '[{"id":28,"name":"Action"}]' en ['Action']."""
    try:
        items = ast.literal_eval(value)
    except (ValueError, SyntaxError):
        return []
    names = [i["name"] for i in items]
    return names[:limit] if limit else names


def get_director(value):
    """Cherche le realisateur dans la liste 'crew'."""
    try:
        crew = ast.literal_eval(value)
    except (ValueError, SyntaxError):
        return ""
    for member in crew:
        if member.get("job") == "Director":
            return member["name"]
    return ""


def main():
    movies = pd.read_csv(DATA_DIR / "tmdb_5000_movies.csv")
    credits = pd.read_csv(DATA_DIR / "tmdb_5000_credits.csv")

    credits = credits.rename(columns={"movie_id": "id"})
    df = movies.merge(credits[["id", "cast", "crew"]], on="id")

    df = df.dropna(subset=["overview", "release_date"])
    df = df[df["overview"].str.strip() != ""]

    df["genres"] = df["genres"].apply(parse_names)
    df["keywords"] = df["keywords"].apply(lambda v: parse_names(v, limit=10))
    df["countries"] = df["production_countries"].apply(parse_names)
    df["cast"] = df["cast"].apply(lambda v: parse_names(v, limit=5))
    df["director"] = df["crew"].apply(get_director)

    df["year"] = pd.to_datetime(df["release_date"], errors="coerce").dt.year
    df = df.dropna(subset=["year"])
    df["year"] = df["year"].astype(int)

    cols = ["id", "title", "overview", "genres", "keywords", "year",
            "countries", "original_language", "cast", "director",
            "vote_average", "vote_count", "popularity"]
    df = df[cols].reset_index(drop=True)

    df.to_csv(DATA_DIR / "movies_clean.csv", index=False)
    print(f"OK {len(df)} films sauvegardes dans movies_clean.csv")


if __name__ == "__main__":
    main()