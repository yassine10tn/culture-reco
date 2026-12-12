"""Test de bout en bout de l'API (sans lancer uvicorn)."""
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app.main import app


def login(c, username, password):
    r = c.post("/auth/login", data={"username": username, "password": password})
    print(f"login {username:<6} -> {r.status_code}")
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


with TestClient(app) as c:
    print("health ->", c.get("/health").json())

    user = login(c, "demo", "demo123")
    admin = login(c, "admin", "admin123")

    print("login mauvais mdp ->",
          c.post("/auth/login", data={"username": "demo", "password": "x"}).status_code, "(attendu 401)")
    print("films sans filtre ->", c.get("/films?page_size=3").json()["total"], "films")
    print("films genre=Animation ->", c.get("/films?genre=Animation&page_size=1").json()["total"], "films")

    # Feedback (27205 = Inception, 157336 = Interstellar)
    for fid in (27205, 157336):
        r = c.post("/feedback", json={"movie_id": fid, "value": "like"}, headers=user)
        print("like", fid, "->", r.status_code)
    print("mes feedbacks ->", [f["title"] for f in c.get("/feedback", headers=user).json()])

    # Recommandations personnalisees
    r = c.post("/recommendations",
               json={"query": "a mind-bending movie with a great twist", "top_k": 3},
               headers=user)
    body = r.json()
    print("recommandations ->", r.status_code, [m["title"] for m in body["recommendations"]])
    print("source explication ->", body["source"])

    # Roles
    new_film = {"title": "Test Film", "overview": "A test film about a robot learning to paint.",
                "year": 2024, "genres": ["Drama"], "director": "Test Dir"}
    print("user cree un film ->", c.post("/films", json=new_film, headers=user).status_code, "(attendu 403)")
    r = c.post("/films", json=new_film, headers=admin)
    print("admin cree un film ->", r.status_code, "(attendu 201)")
    fid = r.json()["id"]
    print("detail ->", c.get(f"/films/{fid}").json()["title"])
    new_film["title"] = "Test Film (modifie)"
    print("admin modifie ->", c.put(f"/films/{fid}", json=new_film, headers=admin).status_code, "(attendu 200)")
    print("admin supprime ->", c.delete(f"/films/{fid}", headers=admin).status_code, "(attendu 204)")
    print("detail apres suppression ->", c.get(f"/films/{fid}").status_code, "(attendu 404)")