import os
from pathlib import Path


def _load_dotenv_file(dotenv_path: Path):
    if not dotenv_path.exists():
        return
    for raw_line in dotenv_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def load_env():
    # backend/app/config.py -> backend -> repo root
    backend_dir = Path(__file__).resolve().parent.parent
    repo_root = backend_dir.parent
    _load_dotenv_file(repo_root / ".env")
    _load_dotenv_file(backend_dir / ".env")


load_env()


def get_env(name: str, default: str) -> str:
    return os.getenv(name, default)


def get_int_env(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default
    try:
        return int(value)
    except ValueError:
        return default
