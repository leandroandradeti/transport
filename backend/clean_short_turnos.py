"""
Limpeza adicional de turnos curtos:
- Mapeia 'A' -> '2ºA', 'B' -> '2ºB', '2' or '2T' -> '2ºA'
- Atualiza campos string em TrocaTurno, TrocaEndereco, Inclusao, Exclusao
"""
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import TrocaTurno, TrocaEndereco, Inclusao, Exclusao

MAPPINGS = {
    'A': '2ºA',
    'B': '2ºB',
    '2': '2ºA',
    '2T': '2ºA',
    '2T B': '2ºB',
    '2TB': '2ºB',
}


def normalize_short(s):
    if s is None:
        return None
    ss = str(s).strip().upper().replace('º','').replace('°','').replace(' ','')
    if ss in MAPPINGS:
        return MAPPINGS[ss]
    # if already in canonical form like '2ºA', return original cleaned
    return s


def apply_updates(db: Session):
    def upd(model, field):
        rows = db.query(model).filter(getattr(model, field) != None).all()
        changed = 0
        for r in rows:
            orig = getattr(r, field)
            new = normalize_short(orig)
            if new and new != orig:
                setattr(r, field, new)
                changed += 1
        db.flush()
        return changed

    total = 0
    total += upd(TrocaTurno, 'turno_atual')
    total += upd(TrocaTurno, 'turno_novo')
    total += upd(TrocaEndereco, 'turno_atual')
    total += upd(TrocaEndereco, 'turno_novo')
    total += upd(Inclusao, 'turno')
    total += upd(Exclusao, 'turno')
    db.commit()
    return total


if __name__ == '__main__':
    db = SessionLocal()
    try:
        n = apply_updates(db)
        print(f'Applied {n} updates for short turno values')
    finally:
        db.close()
