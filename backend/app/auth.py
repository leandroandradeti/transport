import base64
import hashlib
import hmac
import logging
import secrets
import time
from datetime import datetime, date
import re

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from . import models
from .config import get_env
from .database import SessionLocal, get_db

router = APIRouter(prefix="/auth", tags=["auth"])
security = HTTPBearer(auto_error=False)
log = logging.getLogger("auth")
_TOKEN_TTL_SECONDS = 12 * 60 * 60


def _load_token_signing_key(secret: str, app_env: str) -> bytes:
    if secret:
        if len(secret.encode("utf-8")) < 32:
            raise RuntimeError("AUTH_TOKEN_SECRET must contain at least 32 bytes.")
        return secret.encode("utf-8")
    if app_env.strip().lower() == "production":
        raise RuntimeError("AUTH_TOKEN_SECRET is required when APP_ENV=production.")
    log.warning("AUTH_TOKEN_SECRET is unset; using an ephemeral key for local operation.")
    return secrets.token_bytes(32)


_TOKEN_SIGNING_KEY = _load_token_signing_key(
    get_env("AUTH_TOKEN_SECRET", ""),
    get_env("APP_ENV", ""),
)


def _hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    rounds = 120000
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), rounds)
    return f"pbkdf2_sha256${rounds}${salt}${base64.b64encode(digest).decode('utf-8')}"


def _verify_password(password: str, password_hash: str) -> bool:
    try:
        algo, rounds_str, salt, digest_b64 = password_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        rounds = int(rounds_str)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), rounds)
        return hmac.compare_digest(base64.b64encode(digest).decode("utf-8"), digest_b64)
    except Exception:
        return False


def _create_token(user: models.User) -> str:
    exp = int(time.time()) + _TOKEN_TTL_SECONDS
    payload = f"{user.id}:{user.username}:{user.role.value}:{exp}"
    sig = hmac.new(_TOKEN_SIGNING_KEY, payload.encode("utf-8"), hashlib.sha256).hexdigest()
    raw = f"{payload}:{sig}".encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("utf-8")


def _digits_only(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"\D", "", value)


def _parse_colaborador_password(password: str) -> date | None:
    """Converte senha ddmmaa em data de nascimento (1900/2000)."""
    pwd = _digits_only(password)
    if len(pwd) != 6:
        return None
    dd = int(pwd[0:2])
    mm = int(pwd[2:4])
    yy = int(pwd[4:6])
    current_yy = int(datetime.utcnow().strftime("%y"))
    year = 1900 + yy if yy > current_yy else 2000 + yy
    try:
        return date(year, mm, dd)
    except ValueError:
        return None


def _decode_token(token: str) -> dict:
    try:
        raw = base64.urlsafe_b64decode(token.encode("utf-8")).decode("utf-8")
        user_id, username, role, exp_str, sig = raw.split(":", 4)
        payload = f"{user_id}:{username}:{role}:{exp_str}"
        expected_sig = hmac.new(_TOKEN_SIGNING_KEY, payload.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            raise ValueError("invalid signature")
        if int(exp_str) < int(time.time()):
            raise ValueError("expired")
        return {
            "user_id": int(user_id),
            "username": username,
            "role": role,
        }
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")


class LoginInput(BaseModel):
    username: str
    password: str


class CreateUserInput(BaseModel):
    username: str
    password: str
    role: models.UserRole = models.UserRole.ADMIN
    is_active: bool = True


class UpdateUserInput(BaseModel):
    password: str | None = None
    role: models.UserRole | None = None
    is_active: bool | None = None


class AuthUserOut(BaseModel):
    id: int
    username: str
    role: models.UserRole
    is_active: bool
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


def ensure_default_admin():
    db = SessionLocal()
    try:
        username = get_env("ADMIN_USERNAME", "").strip()
        password = get_env("ADMIN_PASSWORD", "")
        if not username or not password:
            log.warning("Admin bootstrap ignorado: defina ADMIN_USERNAME e ADMIN_PASSWORD no .env")
            return

        admin = db.query(models.User).filter(models.User.username == username).first()
        if not admin:
            admin = models.User(
                username=username,
                password_hash=_hash_password(password),
                role=models.UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)
            db.commit()
        else:
            updated = False
            if not _verify_password(password, admin.password_hash):
                admin.password_hash = _hash_password(password)
                updated = True
            if admin.role != models.UserRole.ADMIN:
                admin.role = models.UserRole.ADMIN
                updated = True
            if not admin.is_active:
                admin.is_active = True
                updated = True
            if updated:
                db.commit()
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Não autenticado")
    payload = _decode_token(credentials.credentials)
    user = db.query(models.User).filter(models.User.id == payload["user_id"]).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário inválido")
    return user


def require_admin(current_user: models.User = Depends(get_current_user)):
    if current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito ao admin")
    return current_user


def require_operations(current_user: models.User = Depends(get_current_user)):
    allowed_roles = {
        models.UserRole.ADMIN,
        models.UserRole.OPERACAO,
        models.UserRole.ADMINISTRATIVO,
        models.UserRole.USUARIO,
    }
    if current_user.role not in allowed_roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito à equipe de operações")
    return current_user


def require_reporting_access(current_user: models.User = Depends(get_current_user)):
    allowed_roles = {
        models.UserRole.ADMIN,
        models.UserRole.GESTOR,
        models.UserRole.OPERACAO,
        models.UserRole.ADMINISTRATIVO,
        models.UserRole.USUARIO,
    }
    if current_user.role not in allowed_roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito à equipe de gestão")
    return current_user




@router.post("/login")
def login(data: LoginInput, db: Session = Depends(get_db)):
    username_clean = data.username.strip()
    user = db.query(models.User).filter(models.User.username == username_clean).first()

    # Fluxo padrão: usuário/senha (admin, administrativo, operação, gestor...)
    if user and user.is_active and _verify_password(data.password, user.password_hash):
        token = _create_token(user)
        colaborador = None
        # Apenas ADMIN permitido
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": AuthUserOut.model_validate(user).model_dump(),
        }

    # Login colaborador removido: apenas ADMIN
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário ou senha inválidos")


@router.get("/me")
def me(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return AuthUserOut.model_validate(current_user).model_dump()


@router.get("/users")
def list_users(db: Session = Depends(get_db), _: models.User = Depends(require_admin)):
    users = db.query(models.User).order_by(models.User.username).all()
    return [AuthUserOut.model_validate(u).model_dump() for u in users]


@router.post("/users")
def create_user(data: CreateUserInput, db: Session = Depends(get_db), _: models.User = Depends(require_admin)):
    existing = db.query(models.User).filter(models.User.username == data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Usuário já existe")
    user = models.User(
        username=data.username,
        password_hash=_hash_password(data.password),
        role=data.role,
        is_active=data.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthUserOut.model_validate(user)


@router.put("/users/{user_id}")
def update_user(user_id: int, data: UpdateUserInput, db: Session = Depends(get_db), current_admin: models.User = Depends(require_admin)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.password:
        user.password_hash = _hash_password(data.password)

    # evita bloquear o único admin ativo por engano
    if current_admin.id == user.id and (user.role != models.UserRole.ADMIN or not user.is_active):
        raise HTTPException(status_code=400, detail="Admin atual não pode remover o próprio acesso")

    db.commit()
    db.refresh(user)
    return AuthUserOut.model_validate(user)


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), current_admin: models.User = Depends(require_admin)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Não é permitido excluir o próprio usuário")
    db.delete(user)
    db.commit()
    return {"ok": True}
