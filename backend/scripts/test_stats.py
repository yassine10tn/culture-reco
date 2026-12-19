import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app.main import app

with TestClient(app) as c:
    r = c.post("/auth/login", data={"username": "demo", "password": "demo123"})
    demo = {"Authorization": f"Bearer {r.json()['access_token']}"}
    print("demo  -> /admin/stats :", c.get("/admin/stats", headers=demo).status_code, "(attendu 403)")

    r = c.post("/auth/login", data={"username": "admin", "password": "admin123"})
    admin = {"Authorization": f"Bearer {r.json()['access_token']}"}
    r = c.get("/admin/stats", headers=admin)
    print("admin -> /admin/stats :", r.status_code, "(attendu 200)")
    st = r.json()
    for key in ("users_total", "users_active", "admins", "films_total", "likes_total", "dislikes_total", "recos_total", "llm_rate"):
        print(f"   {key:<16} {st[key]}")
    print("   top_liked        ", [f["title"] for f in st["top_liked"]])
    print("   recos_per_day    ", len(st["recos_per_day"]), "jours")