#!/usr/bin/env python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal, engine
from app.models import TrocaEndereco, TrocaTurno
from sqlalchemy import text

db = SessionLocal()

print("Deletando registros antigos de TROCAS DE ENDEREÇO e TROCAS DE TURNO...")
print()

# Delete existing records
with engine.begin() as conn:
    conn.execute(text("DELETE FROM trocas_endereco"))
    conn.execute(text("DELETE FROM trocas_turno"))
    
print("✓ Tabelas limpas com sucesso!")
print()
print("Agora execute: python backend/import_data.py")
