#!/usr/bin/env python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal, engine
from sqlalchemy import text

db = SessionLocal()

print("Limpando tabela de INCLUSÕES...")

with engine.begin() as conn:
    conn.execute(text("DELETE FROM inclusoes"))
    
print("✓ Tabela limpa!")
print()
print("Agora execute: python backend/import_data.py")
