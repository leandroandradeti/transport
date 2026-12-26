#!/usr/bin/env python3
"""Export remaining operational records without collaborator_id to JSON."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal
from app.models import TrocaEndereco, TrocaTurno, Inclusao, Exclusao, Desligado

MODELS = [
    ("trocas_endereco", TrocaEndereco),
    ("trocas_turno", TrocaTurno),
    ("inclusoes", Inclusao),
    ("exclusoes", Exclusao),
    ("desligados", Desligado),
]


def serialize_row(row):
    return {
        "id": row.id,
        "matricula_raw": getattr(row, "matricula_raw", None),
        "nome": getattr(row, "nome", None),
        "created_at": str(getattr(row, "created_at", None)),
    }


if __name__ == "__main__":
    db = SessionLocal()
    try:
        report = {}
        for table_name, model in MODELS:
            rows = db.query(model).filter(getattr(model, "colaborador_id") == None).all()
            report[table_name] = [serialize_row(row) for row in rows]
        output_path = os.path.join(os.path.dirname(__file__), "unlinked_records_report.json")
        with open(output_path, "w", encoding="utf-8") as fh:
            json.dump(report, fh, ensure_ascii=False, indent=2)
        print(f"Relatório salvo em {output_path}")
        for table_name, rows in report.items():
            print(f"{table_name}: {len(rows)} sem vínculo")
    finally:
        db.close()
