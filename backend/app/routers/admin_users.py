"""Espace administrateur : gestion des utilisateurs et journal d'audit."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.admin_schemas import AuditOut, PasswordResetOut, UserAdminOut, UserPage, UserPatch
from app.models.db_models import AuditLog, Feedback, RecoLog, User
from app.routers.deps import require_admin
from app.services.security import hash_password

router = APIRouter(prefix="/admin", tags=["admin"])


def _audit(db: Session, admin: User, action: str, target: str) -> None:
    """Ajoute une ligne au journal (committee avec l'operation en cours)."""
    db.add(AuditLog(admin_id=admin.id, admin_username=admin.username,
                    action=action, target=target[:255]))


def _get_user(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Utilisateur introuvable")
    return user


def _forbid_self(admin: User, target: User, message: str) -> None:
    if admin.id == target.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _user_rows(db: Session, users: list[User]) -> list[UserAdminOut]:
    """Transforme des utilisateurs en lignes enrichies (likes, dislikes, nombre de demandes)."""
    ids = [u.id for u in users]
    likes: dict[int, int] = {}
    dislikes: dict[int, int] = {}
    recos: dict[int, int] = {}
    if ids:
        feedback_rows = (
            db.query(Feedback.user_id, Feedback.value, func.count(Feedback.id))
            .filter(Feedback.user_id.in_(ids))
            .group_by(Feedback.user_id, Feedback.value)
            .all()
        )
        for uid, value, n in feedback_rows:
            (likes if value == 1 else dislikes)[uid] = n
        reco_rows = (
            db.query(RecoLog.user_id, func.count(RecoLog.id))
            .filter(RecoLog.user_id.in_(ids))
            .group_by(RecoLog.user_id)
            .all()
        )
        for uid, n in reco_rows:
            recos[uid] = n
    return [
        UserAdminOut(
            id=u.id, username=u.username, role=u.role, is_active=u.is_active,
            created_at=u.created_at, last_login_at=u.last_login_at,
            likes=likes.get(u.id, 0), dislikes=dislikes.get(u.id, 0), recos=recos.get(u.id, 0),
        )
        for u in users
    ]


# ---------------------------------------------------------------- utilisateurs
@router.get("/users", response_model=UserPage)
def list_users(q: str = "", role: str = "",
               account_status: str = Query("", alias="status"),
               page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100),
               db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    query = db.query(User)
    if q:
        query = query.filter(User.username.ilike(f"%{q}%"))
    if role in ("admin", "user"):
        query = query.filter(User.role == role)
    if account_status == "active":
        query = query.filter(User.is_active.is_(True))
    elif account_status == "inactive":
        query = query.filter(User.is_active.is_(False))

    total = query.count()
    users = query.order_by(User.id).offset((page - 1) * page_size).limit(page_size).all()
    return UserPage(items=_user_rows(db, users), total=total, page=page, page_size=page_size)


@router.patch("/users/{user_id}", response_model=UserAdminOut)
def update_user(user_id: int, patch: UserPatch, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    if patch.role is None and patch.is_active is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Rien \u00e0 modifier")
    target = _get_user(db, user_id)
    # Garde-fou : un admin ne peut pas se retrograder ni se desactiver
    # (cela garantit aussi qu'il reste toujours au moins un administrateur actif).
    _forbid_self(admin, target, "Tu ne peux pas modifier ton propre compte")

    changes: list[str] = []
    if patch.role is not None and patch.role != target.role:
        changes.append(f"r\u00f4le {target.role} -> {patch.role}")
        target.role = patch.role
    if patch.is_active is not None and patch.is_active != target.is_active:
        changes.append("compte r\u00e9activ\u00e9" if patch.is_active else "compte d\u00e9sactiv\u00e9")
        target.is_active = patch.is_active

    if changes:
        _audit(db, admin, "user.update", f"{target.username} (#{target.id}) : {', '.join(changes)}")
        db.commit()
        db.refresh(target)
    return _user_rows(db, [target])[0]


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    target = _get_user(db, user_id)
    _forbid_self(admin, target, "Tu ne peux pas supprimer ton propre compte")

    db.query(Feedback).filter(Feedback.user_id == target.id).delete()
    _audit(db, admin, "user.delete", f"{target.username} (#{target.id})")
    db.delete(target)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/users/{user_id}/reset-password", response_model=PasswordResetOut)
def reset_password(user_id: int, db: Session = Depends(get_db),
                   admin: User = Depends(require_admin)):
    target = _get_user(db, user_id)
    _forbid_self(admin, target, "Utilise ton profil pour changer ton propre mot de passe")

    temporary = secrets.token_urlsafe(9)  # 12 caracteres, affiche une seule fois
    target.hashed_password = hash_password(temporary)
    _audit(db, admin, "user.reset_password", f"{target.username} (#{target.id})")
    db.commit()
    return PasswordResetOut(username=target.username, temporary_password=temporary)


# ---------------------------------------------------------------- audit
@router.get("/audit", response_model=list[AuditOut])
def audit_log(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db),
              _admin: User = Depends(require_admin)):
    return db.query(AuditLog).order_by(AuditLog.id.desc()).limit(limit).all()
