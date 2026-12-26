#!/usr/bin/env python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal
from app.models import TrocaTurno

db = SessionLocal()

print("=== VERIFICAR CAMPOS PREENCHIDOS ===\n")

# Total de registros
total = db.query(TrocaTurno).count()
print(f"Total de registros: {total}")

# Com colaborador
com_colab = db.query(TrocaTurno).filter(TrocaTurno.colaborador_id != None).count()
print(f"Com colaborador associado: {com_colab}")

# Sem colaborador
sem_colab = db.query(TrocaTurno).filter(TrocaTurno.colaborador_id == None).count()
print(f"Sem colaborador associado: {sem_colab}")

print()
print("=== REGISTROS COM 'CLT' NA MATRÍCULA ===\n")

# Buscar registros com CLT
clt_records = db.query(TrocaTurno).filter(TrocaTurno.matricula_raw == 'CLT').all()
print(f"Registros com matricula_raw='CLT': {len(clt_records)}")

for rec in clt_records:
    print(f"  ID: {rec.id} | Matricula: {rec.matricula_raw} | Nome: {rec.nome}")

print()
print("=== PRIMEIROS 5 REGISTROS SEM COLABORADOR ===\n")

# Buscar primeiros 5 sem colaborador
sem_colab_records = db.query(TrocaTurno).filter(TrocaTurno.colaborador_id == None).limit(5).all()

for rec in sem_colab_records:
    print(f"  ID: {rec.id} | Matricula: {rec.matricula_raw} | Nome: {rec.nome} | Turno: {rec.turno_atual} → {rec.turno_novo}")

db.close()
