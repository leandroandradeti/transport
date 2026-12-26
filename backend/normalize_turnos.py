"""
Script de migração: normaliza códigos de turnos existentes e campos relacionados.

- Canonical codes: '1º', '2ºA', '2ºB', '3º', 'ADM'
- Atualiza `turnos.codigo` e reatribui `colaboradores.turno_id` para turnos consolidados.
- Atualiza colunas string: `trocas_endereco.turno_atual`, `trocas_endereco.turno_novo`,
  `trocas_turno.turno_atual`, `trocas_turno.turno_novo`, `inclusoes.turno`, `exclusoes.turno`.

Use com cuidado — faça backup do DB antes de rodar.
"""
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Turno, Colaborador, TrocaEndereco, TrocaTurno, Inclusao, Exclusao
from import_data import clean_str


def normalize_turno_code(c):
    if not c:
        return None
    s = str(c).upper()
    s = s.replace('º', '').replace('°', '').replace('ª', '')
    s = s.replace(' ', '').replace('\t', '')
    if 'ADM' in s:
        return 'ADM'
    if s.startswith('1'):
        return '1º'
    if s.startswith('3'):
        return '3º'
    if s.startswith('2'):
        if 'TB' in s or s.endswith('2TB') or '2TB' in s:
            return '2ºB'
        if 'TA' in s or s.endswith('2TA') or '2TA' in s:
            return '2ºA'
        if '2T' in s and 'B' in s:
            return '2ºB'
        if '2T' in s and 'A' in s:
            return '2ºA'
        return '2ºA'
    return clean_str(c)


def consolidate_turnos(db: Session):
    print('Carregando turnos existentes...')
    turnos = db.query(Turno).all()
    mapping = {}
    # map old id -> canonical code
    for t in turnos:
        new_code = normalize_turno_code(t.codigo)
        if new_code != t.codigo:
            mapping[t.id] = new_code
    if not mapping:
        print('Nenhuma alteração necessária nos códigos de turno.')
        return

    # ensure canonical Turno rows exist
    canonical_map = {}
    for new_code in set(mapping.values()):
        existing = db.query(Turno).filter(Turno.codigo == new_code).first()
        if existing:
            canonical_map[new_code] = existing
        else:
            created = Turno(codigo=new_code, descricao=new_code)
            db.add(created)
            db.flush()
            canonical_map[new_code] = created

    # Reassign colaboradores.turno_id from old to canonical
    for old_id, new_code in mapping.items():
        canon = canonical_map[new_code]
        print(f'Reatribuindo colaboradores de turno_id {old_id} -> {canon.id} ({new_code})')
        db.query(Colaborador).filter(Colaborador.turno_id == old_id).update({Colaborador.turno_id: canon.id})

    db.flush()

    # Delete old Turno rows that were mapped (if not referenced anymore)
    for old_id in mapping.keys():
        t = db.query(Turno).get(old_id)
        if t:
            # check if any colaboradores still reference
            cnt = db.query(Colaborador).filter(Colaborador.turno_id == old_id).count()
            if cnt == 0:
                print(f'Deletando turno antigo id={old_id} codigo={t.codigo}')
                db.delete(t)

    db.flush()

    # Normalize string fields in other tables
    def norm_and_update(model, field_name):
        print(f'Atualizando {model.__tablename__}.{field_name}...')
        rows = db.query(model).filter(getattr(model, field_name) != None).all()
        for r in rows:
            orig = getattr(r, field_name)
            cleaned = normalize_turno_code(orig)
            if cleaned and cleaned != orig:
                setattr(r, field_name, cleaned)
        db.flush()

    norm_and_update(TrocaEndereco, 'turno_atual')
    norm_and_update(TrocaEndereco, 'turno_novo')
    norm_and_update(TrocaTurno, 'turno_atual')
    norm_and_update(TrocaTurno, 'turno_novo')
    norm_and_update(Inclusao, 'turno')
    norm_and_update(Exclusao, 'turno')

    db.commit()
    print('Normalização de turnos concluída.')


if __name__ == '__main__':
    print('Iniciando normalização de turnos...')
    db = SessionLocal()
    try:
        consolidate_turnos(db)
    finally:
        db.close()
