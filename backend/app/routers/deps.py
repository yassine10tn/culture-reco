"""Dependances partagees : utilisateur courant, admin, services."""
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.db_models import User
from app.services.catalog import Catalog
from app.services.retriever import Retriever
from app.services.security import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_retriever(request: Request) -> Retriever:
    return request.app.state.retriever


def get_catalog(request: Request) -> Catalog:
    return request.app.state.catalog


def get_current_user(token: str = Depends(oauth2_scheme),
                     db: Session = Depends(get_db)) -> User:
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Jeton invalide ou expire",
                            headers={"WWW-Authenticate": "Bearer"})
    user = db.query(User).filter(User.username == payload["sub"]).first()
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Utilisateur introuvable",
                            headers={"WWW-Authenticate": "Bearer"})
    if not user.is_active:
        # 401 : le frontend deconnecte alors l'utilisateur automatiquement
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Compte d\u00e9sactiv\u00e9",
                            headers={"WWW-Authenticate": "Bearer"})
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    # Le role est reverifie en base (on ne se fie pas au jeton seul)
    if user.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Acces reserve aux administrateurs")
    return user
