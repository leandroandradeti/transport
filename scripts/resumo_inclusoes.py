#!/usr/bin/env python
import sys
from pathlib import Path
from collections import defaultdict

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal
from app.models import Inclusao, Colaborador

db = SessionLocal()

print("=== RESUMO DE INCLUSÕES SEM COLABORADOR ===\n")

# Agrupar por matrícula
sem_colab = db.query(Inclusao).filter(Inclusao.colaborador_id == None).all()
por_matricula = defaultdict(list)

for inc in sem_colab:
    por_matricula[inc.matricula_raw].append(inc)

print(f"Total de Inclusões sem colaborador_id: {len(sem_colab)}")
print(f"Matrículas distintas: {len(por_matricula)}\n")

print("Distribuição por matrícula:")
for mat in sorted(por_matricula.keys(), key=lambda x: -len(por_matricula[x])):
    count = len(por_matricula[mat])
    print(f"\n{count}x {mat or '(VAZIO)'}")
    
    # Tentar encontrar colaborador
    if mat:
        colab = db.query(Colaborador).filter(Colaborador.matricula == mat).first()
        if colab:
            print(f"   ✓ Existe no banco: {colab.nome} (ID {colab.id})")
        else:
            print(f"   ✗ NÃO existe no banco")
            # Mostrar primeiros 3 exemplos
            exemplos = por_matricula[mat][:3]
            for ex in exemplos:
                print(f"      - {ex.nome} (data: {ex.a_partir_de})")
    else:
        print(f"   ⚠ Matrícula vazia")

db.close()
