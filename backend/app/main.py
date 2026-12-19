from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db.database import Base, SessionLocal, engine
from app.db.migrate import migrate
from app.models import db_models  # noqa: F401  (enregistre les tables)
from app.models.db_models import User
from app.routers import admin, admin_users, auth, feedback, films, reco
from app.services.catalog import Catalog
from app.services.retriever import Retriever
from app.services.security import hash_password


def seed_users() -> None:
    """Comptes de demonstration (crees une seule fois)."""
    with SessionLocal() as db:
        for username, password, role in [("admin", "admin123", "admin"),
                                         ("demo", "demo123", "user")]:
            if not db.query(User).filter(User.username == username).first():
                db.add(User(username=username,
                            hashed_password=hash_password(password), role=role))
        db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Demarrage : tables SQL, migration des colonnes, comptes demo,
    # chargement unique du modele + ChromaDB
    Base.metadata.create_all(bind=engine)
    migrate(engine)
    seed_users()
    app.state.retriever = Retriever()
    app.state.catalog = Catalog(app.state.retriever)
    yield


app = FastAPI(title="Culture Reco API", version="0.3.0", lifespan=lifespan)

# CORS : Angular (localhost:4200) peut appeler FastAPI (localhost:8000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(films.router)
app.include_router(feedback.router)
app.include_router(reco.router)
app.include_router(admin.router)
app.include_router(admin_users.router)


@app.get("/health")
def health():
    return {"status": "ok"}
