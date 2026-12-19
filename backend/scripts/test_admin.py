"""Test de bout en bout de l'espace administrateur (utilise la vraie base)."""
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app.main import app

TMP_USER, TMP_PASS = "tmp_test_user", "tmp_pass_123"
results: list[bool] = []


def check(label, got, expected):
    ok = got == expected
    results.append(ok)
    print(f"{'OK ' if ok else 'KO!'} {label}: {got} (attendu {expected})")


def login(c, username, password):
    r = c.post("/auth/login", data={"username": username, "password": password})
    headers = {"Authorization": f"Bearer {r.json()['access_token']}"} if r.status_code == 200 else None
    return r, headers


with TestClient(app) as c:
    r, admin = login(c, "admin", "admin123")
    check("login admin", r.status_code, 200)
    r, demo = login(c, "demo", "demo123")
    check("login demo", r.status_code, 200)

    check("demo -> /admin/stats", c.get("/admin/stats", headers=demo).status_code, 403)

    # Nettoyage d'un eventuel reste d'une execution precedente
    for u in c.get(f"/admin/users?q={TMP_USER}", headers=admin).json()["items"]:
        c.delete(f"/admin/users/{u['id']}", headers=admin)

    s = c.get("/admin/stats", headers=admin)
    check("admin -> /admin/stats", s.status_code, 200)
    st = s.json()
    print("   chiffres :", {k: st[k] for k in ("users_total", "films_total", "likes_total", "recos_total", "llm_rate")})

    check("inscription utilisateur de test", c.post("/auth/register", json={"username": TMP_USER, "password": TMP_PASS}).status_code, 201)
    found = c.get(f"/admin/users?q={TMP_USER}", headers=admin).json()["items"]
    check("recherche utilisateur", len(found), 1)
    tmp_id = found[0]["id"]
    admin_id = c.get("/auth/me", headers=admin).json()["id"]

    check("modifier son propre compte", c.patch(f"/admin/users/{admin_id}", json={"role": "user"}, headers=admin).status_code, 400)
    check("supprimer son propre compte", c.delete(f"/admin/users/{admin_id}", headers=admin).status_code, 400)

    check("desactiver", c.patch(f"/admin/users/{tmp_id}", json={"is_active": False}, headers=admin).json()["is_active"], False)
    r, _ = login(c, TMP_USER, TMP_PASS)
    check("login compte desactive", r.status_code, 403)
    check("reactiver", c.patch(f"/admin/users/{tmp_id}", json={"is_active": True}, headers=admin).json()["is_active"], True)
    r, _ = login(c, TMP_USER, TMP_PASS)
    check("login compte reactive", r.status_code, 200)

    check("promouvoir", c.patch(f"/admin/users/{tmp_id}", json={"role": "admin"}, headers=admin).json()["role"], "admin")
    check("retrograder", c.patch(f"/admin/users/{tmp_id}", json={"role": "user"}, headers=admin).json()["role"], "user")

    r = c.post(f"/admin/users/{tmp_id}/reset-password", headers=admin)
    check("reinitialiser le mot de passe", r.status_code, 200)
    temp = r.json()["temporary_password"]
    r, _ = login(c, TMP_USER, TMP_PASS)
    check("ancien mot de passe refuse", r.status_code, 401)
    r, _ = login(c, TMP_USER, temp)
    check("mot de passe temporaire accepte", r.status_code, 200)

    check("supprimer", c.delete(f"/admin/users/{tmp_id}", headers=admin).status_code, 204)
    check("deja supprime", c.delete(f"/admin/users/{tmp_id}", headers=admin).status_code, 404)

    audit = c.get("/admin/audit?limit=10", headers=admin).json()
    check("journal d'audit alimente", len(audit) >= 5, True)
    print("   derniere action :", audit[0]["action"], "->", audit[0]["target"])

print(f"\nRESULTAT : {sum(results)}/{len(results)} tests OK")
sys.exit(0 if all(results) else 1)
