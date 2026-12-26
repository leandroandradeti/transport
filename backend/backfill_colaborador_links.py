#!/usr/bin/env python3
"""Backfill collaborator_id in operational tables using matrícula or normalized name."""
import os
import sys
from sqlalchemy.orm import Session

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal
from app.models import Colaborador, TrocaEndereco, TrocaTurno, Inclusao, Exclusao, Desligado
from app.linking import resolve_colaborador


def backfill_model(model, field_name='nome'):
    db = SessionLocal()
    try:
        rows = db.query(model).filter(getattr(model, 'colaborador_id') == None).all()
        updated = 0
        for row in rows:
            matricula = getattr(row, 'matricula_raw', None)
            nome = getattr(row, field_name, None)
            colab = resolve_colaborador(db, matricula, nome)
            if colab:
                setattr(row, 'colaborador_id', colab.id)
                updated += 1
        db.commit()
        print(f"{model.__tablename__}: updated={updated} rows")
    finally:
        db.close()


if __name__ == '__main__':
    backfill_model(TrocaEndereco)
    backfill_model(TrocaTurno)
    backfill_model(Inclusao)
    backfill_model(Exclusao)
    backfill_model(Desligado)
