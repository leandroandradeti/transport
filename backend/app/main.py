from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
import os
from sqlalchemy import text, func

from .database import engine, Base, SessionLocal
from .routes import router
from .data_management import router as data_router
from .auth import ensure_default_admin, get_current_user, router as auth_router, require_admin
from .config import get_env
from .logging_config import RequestLoggingMiddleware, configure_application_logger

application_logger = configure_application_logger()


def _ensure_column(table: str, column: str, ddl: str):
    with engine.begin() as conn:
        cols = [row[1] for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()]
        if column not in cols:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {ddl}"))


def _deduplicate_itinerarios():
    from . import models

    db = SessionLocal()
    try:
        duplicate_groups = (
            db.query(models.Itinerario.colaborador_id)
            .group_by(models.Itinerario.colaborador_id)
            .having(func.count(models.Itinerario.id) > 1)
            .all()
        )
        for (colaborador_id,) in duplicate_groups:
            rows = (
                db.query(models.Itinerario)
                .filter(models.Itinerario.colaborador_id == colaborador_id)
                .order_by(models.Itinerario.id.desc())
                .all()
            )
            for row in rows[1:]:
                db.delete(row)
        db.commit()
    finally:
        db.close()


def _ensure_unique_itinerario_per_colaborador():
    _deduplicate_itinerarios()
    with engine.begin() as conn:
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_itinerarios_colaborador_id ON itinerarios (colaborador_id)"))


def run_startup_migrations():
    # Colaboradores: dados para autenticação do colaborador
    _ensure_column("colaboradores", "cpf", "cpf VARCHAR(11)")
    _ensure_column("colaboradores", "data_nascimento", "data_nascimento DATE")
    for column, ddl in (
        ("endereco_cep", "endereco_cep VARCHAR(20)"),
        ("endereco_logradouro", "endereco_logradouro VARCHAR(200)"),
        ("endereco_numero", "endereco_numero VARCHAR(30)"),
        ("endereco_complemento", "endereco_complemento VARCHAR(100)"),
        ("endereco_bairro", "endereco_bairro VARCHAR(100)"),
        ("endereco_cidade", "endereco_cidade VARCHAR(100)"),
        ("endereco_estado", "endereco_estado VARCHAR(2)"),
        ("latitude", "latitude FLOAT"),
        ("longitude", "longitude FLOAT"),
        ("geocodificado_em", "geocodificado_em DATETIME"),
    ):
        _ensure_column("colaboradores", column, ddl)
    for column, ddl in (
        ("local_embarque_cep", "local_embarque_cep VARCHAR(20)"),
        ("local_embarque_logradouro", "local_embarque_logradouro VARCHAR(200)"),
        ("local_embarque_numero", "local_embarque_numero VARCHAR(30)"),
        ("local_embarque_complemento", "local_embarque_complemento VARCHAR(100)"),
        ("local_embarque_bairro", "local_embarque_bairro VARCHAR(100)"),
        ("local_embarque_cidade", "local_embarque_cidade VARCHAR(100)"),
        ("local_embarque_estado", "local_embarque_estado VARCHAR(2)"),
        ("latitude", "latitude FLOAT"),
        ("longitude", "longitude FLOAT"),
        ("geocodificado_em", "geocodificado_em DATETIME"),
    ):
        _ensure_column("itinerarios", column, ddl)

    # Prioridade nos chamados
    _ensure_column("trocas_endereco", "prioridade", "prioridade VARCHAR(20)")
    _ensure_column("trocas_endereco", "turno_atual", "turno_atual VARCHAR(20)")
    _ensure_column("trocas_endereco", "turno_novo", "turno_novo VARCHAR(20)")
    _ensure_column("trocas_turno", "prioridade", "prioridade VARCHAR(20)")
    _ensure_column("trocas_turno", "turno_atual", "turno_atual VARCHAR(20)")
    _ensure_column("trocas_turno", "turno_novo", "turno_novo VARCHAR(20)")
    _ensure_column("trocas_turno", "endereco", "endereco VARCHAR(500)")
    _ensure_column("trocas_turno", "local_embarque", "local_embarque VARCHAR(500)")
    _ensure_column("trocas_turno", "referencia", "referencia VARCHAR(500)")
    _ensure_column("trocas_turno", "horario", "horario TIME")
    _ensure_column("trocas_turno", "linha", "linha INTEGER")
    _ensure_column("inclusoes", "prioridade", "prioridade VARCHAR(20)")
    _ensure_column("cancelamentos_fretado", "prioridade", "prioridade VARCHAR(20)")

    # Timestamps para acompanhamento/alertas em tempo real
    _ensure_column("trocas_endereco", "updated_at", "updated_at DATETIME")
    _ensure_column("trocas_turno", "updated_at", "updated_at DATETIME")
    _ensure_column("inclusoes", "updated_at", "updated_at DATETIME")
    _ensure_column("cancelamentos_fretado", "updated_at", "updated_at DATETIME")
    _ensure_column("cancelamentos_fretado", "status", "status VARCHAR(20)")

    # Auditoria
    _ensure_column("audit_log", "operacao", "operacao VARCHAR(100)")
    _ensure_column("audit_log", "usuario", "usuario VARCHAR(100)")
    _ensure_column("audit_log", "registro_afetado", "registro_afetado VARCHAR(200)")
    _ensure_column("audit_log", "anterior_json", "anterior_json TEXT")
    _ensure_column("audit_log", "novo_json", "novo_json TEXT")

    # Desligados status
    _ensure_column("desligados", "status", "status VARCHAR(20)")
    # Linhas - transport type and capacity
    _ensure_column("linhas", "tipo", "tipo VARCHAR(50)")
    _ensure_column("linhas", "capacidade", "capacidade INTEGER")
    with engine.begin() as conn:
        conn.execute(text("UPDATE desligados SET status = 'processado' WHERE status IS NULL"))
        conn.execute(text("UPDATE cancelamentos_fretado SET status = 'pendente' WHERE status IS NULL"))

    _ensure_unique_itinerario_per_colaborador()

    # Normalização de perfil legado


_auto_create_schema = os.getenv("AUTO_CREATE_SCHEMA")
if _auto_create_schema is None:
    _auto_create_schema = engine.dialect.name == "sqlite"
else:
    _auto_create_schema = _auto_create_schema.strip().lower() in {"1", "true", "yes", "on"}

if _auto_create_schema:
    Base.metadata.create_all(bind=engine)
if engine.dialect.name == "sqlite" and _auto_create_schema:
    run_startup_migrations()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    application_logger.info(
        "application_startup",
        extra={"event_name": "application_startup"},
    )
    try:
        if get_env("ADMIN_USERNAME", "").strip() and get_env("ADMIN_PASSWORD", ""):
            ensure_default_admin()
        yield
    finally:
        application_logger.info(
            "application_shutdown",
            extra={"event_name": "application_shutdown"},
        )


app = FastAPI(title="Gestão de Fretado", version="1.0.0", lifespan=lifespan)

_default_origins = (
    "http://localhost:5173,http://127.0.0.1:5173"
)
_allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", _default_origins).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RequestLoggingMiddleware, logger=application_logger)

from .auth import require_admin

# All application routes require a valid session; route-level dependencies enforce role access.
app.include_router(auth_router, prefix="/api")
app.include_router(router, prefix="/api", dependencies=[Depends(get_current_user)])
app.include_router(data_router, prefix="/api", dependencies=[Depends(require_admin)])


@app.get("/")
def root():
    return {"message": "Gestão de Fretado - API"}
