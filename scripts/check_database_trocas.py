#!/usr/bin/env python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal
from app.models import TrocaTurno, Colaborador
from sqlalchemy.orm import joinedload

db = SessionLocal()

print("=== TROCAS DE TURNO COM COLABORADOR_ID = NULL ===\n")

# Query trocas de turno without colaborador
trocas_sem_colab = db.query(TrocaTurno).filter(TrocaTurno.colaborador_id == None).all()

print(f"Total: {len(trocas_sem_colab)} registros sem colaborador\n")

print("Primeiros 20 registros:")
for idx, troca in enumerate(trocas_sem_colab[:20], 1):
    print(f"{idx}. Turno: {troca.turno_atual} → {troca.turno_novo} | Horário: {troca.horario} | Data: {troca.a_partir_de}")

print("\n=== VERIFICAR SE HÁ COLABORADORES COM MATRÍCULA 'CLT' OU 'TEMPORARIO' ===\n")

clt_colabs = db.query(Colaborador).filter(Colaborador.matricula.in_(["CLT", "TEMPORARIO"])).all()
print(f"Colaboradores com matrícula 'CLT' ou 'TEMPORARIO': {len(clt_colabs)}")

for colab in clt_colabs:
    print(f"  - {colab.matricula}: {colab.nome}")

db.close()
