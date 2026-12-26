from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Turno, Colaborador, TrocaTurno, TrocaEndereco, Inclusao, Exclusao


def counts():
    db = SessionLocal()
    try:
        print('Turnos (id, codigo)')
        for t in db.query(Turno).order_by(Turno.id).all():
            print(f'  {t.id}: {t.codigo}')

        print('\nContagem de colaboradores por turno (turno.codigo):')
        rows = db.query(Turno.codigo, func:=None).all()
    finally:
        db.close()


if __name__ == '__main__':
    from sqlalchemy import func
    db = SessionLocal()
    try:
        print('\n=== Turnos existentes ===')
        for t in db.query(Turno).order_by(Turno.id).all():
            print(f'{t.id}\t{t.codigo}')

        print('\n=== Colaboradores por turno ===')
        for codigo, cnt in db.query(Turno.codigo, func.count(Colaborador.id)).join(Colaborador, Colaborador.turno_id == Turno.id).group_by(Turno.codigo).all():
            print(f'{codigo}: {cnt}')

        print('\n=== TrocasTurno turno_atual counts ===')
        for val, cnt in db.query(TrocaTurno.turno_atual, func.count(TrocaTurno.id)).group_by(TrocaTurno.turno_atual).all():
            print(f'{val}: {cnt}')

        print('\n=== TrocasTurno turno_novo counts ===')
        for val, cnt in db.query(TrocaTurno.turno_novo, func.count(TrocaTurno.id)).group_by(TrocaTurno.turno_novo).all():
            print(f'{val}: {cnt}')

        print('\n=== TrocasEndereco turno_atual counts ===')
        for val, cnt in db.query(TrocaEndereco.turno_atual, func.count(TrocaEndereco.id)).group_by(TrocaEndereco.turno_atual).all():
            print(f'{val}: {cnt}')

        print('\n=== Inclusoes.turno counts ===')
        for val, cnt in db.query(Inclusao.turno, func.count(Inclusao.id)).group_by(Inclusao.turno).all():
            print(f'{val}: {cnt}')

        print('\n=== Exclusoes.turno counts ===')
        for val, cnt in db.query(Exclusao.turno, func.count(Exclusao.id)).group_by(Exclusao.turno).all():
            print(f'{val}: {cnt}')

    finally:
        db.close()
