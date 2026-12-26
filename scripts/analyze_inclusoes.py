#!/usr/bin/env python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal
from app.models import Inclusao, Colaborador

db = SessionLocal()

print("=== ANÁLISE DE INCLUSÕES SEM COLABORADOR ===\n")

# Total
total = db.query(Inclusao).count()
print(f"Total de Inclusões: {total}")

# Com colaborador
com_colab = db.query(Inclusao).filter(Inclusao.colaborador_id != None).count()
print(f"Com colaborador_id: {com_colab}")

# Sem colaborador
sem_colab = db.query(Inclusao).filter(Inclusao.colaborador_id == None).count()
print(f"SEM colaborador_id: {sem_colab}")
print()

if sem_colab > 0:
    print(f"=== PRIMEIROS 10 REGISTROS SEM COLABORADOR ===\n")
    
    registros = db.query(Inclusao).filter(Inclusao.colaborador_id == None).limit(10).all()
    
    for i, rec in enumerate(registros, 1):
        print(f"{i}. Matricula: {rec.matricula_raw} | Nome: {rec.nome}")
        
        # Tentar encontrar colaborador com essa matrícula
        if rec.matricula_raw:
            colab = db.query(Colaborador).filter(Colaborador.matricula == rec.matricula_raw).first()
            if colab:
                print(f"   ✓ ENCONTRADO no banco: {colab.nome} (ID: {colab.id})")
            else:
                print(f"   ✗ NÃO ENCONTRADO no banco de colaboradores")
        else:
            print(f"   ⚠ Matrícula vazia (matricula_raw)")
        print()

db.close()
