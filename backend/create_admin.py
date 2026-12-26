import os
from backend.app.database import SessionLocal
from backend.app.models import User, UserRole
from backend.app.auth import _hash_password


def main() -> None:
    username = os.getenv("ADMIN_USERNAME", "").strip()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not username or not password:
        raise SystemExit(
            "Set ADMIN_USERNAME and ADMIN_PASSWORD before creating the admin user."
        )

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == username).first()
        if user:
            print(f"Usuário '{username}' já existe.")
        else:
            admin = User(
                username=username,
                password_hash=_hash_password(password),
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print("Usuário admin criado com sucesso.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
