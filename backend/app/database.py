from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker, DeclarativeBase
import os

from .config import load_env

load_env()

_base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_default_db = f"sqlite:///{os.path.join(_base_dir, 'transport_demo.db')}"
_database_url = os.getenv("DATABASE_URL", _default_db)
if _database_url.startswith("postgres://"):
    _database_url = _database_url.replace("postgres://", "postgresql+psycopg://", 1)
elif _database_url.startswith("postgresql://"):
    _database_url = _database_url.replace("postgresql://", "postgresql+psycopg://", 1)

_database_url = make_url(_database_url)
if _database_url.get_backend_name() == "sqlite":
    _sqlite_path = _database_url.database
    if _sqlite_path and _sqlite_path != ":memory:" and not os.path.isabs(_sqlite_path):
        _database_url = _database_url.set(
            database=os.path.join(_base_dir, _sqlite_path)
        )

DATABASE_URL = _database_url
_connect_args = (
    {"check_same_thread": False}
    if DATABASE_URL.get_backend_name() == "sqlite"
    else {}
)
engine = create_engine(DATABASE_URL, connect_args=_connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
