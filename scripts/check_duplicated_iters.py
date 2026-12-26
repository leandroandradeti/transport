#!/usr/bin/env python
import sys
from pathlib import Path
from collections import defaultdict

sys.path.insert(0, str(Path(__file__).parent / "backend"))

from app.database import SessionLocal, engine
from app.models import Itinerario, Colaborador
from sqlalchemy import text
import argparse

def parse_args():
    parser = argparse.ArgumentParser(description="Detect and optionally clean duplicate itinerários")
    parser.add_argument("--fix", action="store_true", help="Delete duplicate itinerários, keeping only the most recent entry for each colaborador")
    return parser.parse_args()

args = parse_args()

db = SessionLocal()

print("=== ANÁLISE DE ITINERÁRIOS DUPLICADOS ===\n")

# Contar itinerários por colaborador
colab_iter_ids: dict[int, list[int]] = defaultdict(list)
total_iters = db.query(Itinerario).count()
total_colabs = db.query(Colaborador).count()

for it in db.query(Itinerario).order_by(Itinerario.colaborador_id, Itinerario.id).all():
    colab_iter_ids[it.colaborador_id].append(it.id)

duplicados = {cid: ids for cid, ids in colab_iter_ids.items() if len(ids) > 1}

print(f"Total de Itinerários: {total_iters}")
print(f"Total de Colaboradores: {total_colabs}")
print(f"Colaboradores com múltiplos itinerários: {len(duplicados)}")
print()

if duplicados:
    print(f"Primeiros 10 colaboradores com duplicatas:")
    for i, (cid, ids) in enumerate(sorted(duplicados.items(), key=lambda x: -len(x[1]))[:10], 1):
        colab = db.query(Colaborador).filter(Colaborador.id == cid).first()
        print(f"  {i}. {cid}: {colab.nome if colab else 'N/A'} ({len(ids)} itinerários)")
    
    print("\n⚠ Isso causa o aviso: 'Multiple rows returned with uselist=False'")
    print("Solução: Manter apenas 1 itinerário por colaborador (o mais recente)")

    if args.fix:
        delete_count = 0
        for cid, ids in duplicados.items():
            keep_id = ids[-1]
            remove_ids = ids[:-1]
            if remove_ids:
                delete_count += len(remove_ids)
                db.query(Itinerario).filter(Itinerario.id.in_(remove_ids)).delete(synchronize_session=False)
        db.commit()
        print(f"\n✓ Removidos {delete_count} itinerários duplicados, mantendo apenas o mais recente por colaborador.")
else:
    print("✓ Sem problemas de duplicatas")

db.close()
