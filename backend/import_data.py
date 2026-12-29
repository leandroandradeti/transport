"""
ETL Script: Import data from XLSX spreadsheet into the normalized SQLite database.
"""
import os
import sys
import re
from datetime import datetime, time, date

import openpyxl
from sqlalchemy.orm import Session

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import engine, SessionLocal, Base
from app.models import (
    Departamento, Turno, Linha, Colaborador, Itinerario,
    TrocaEndereco, TrocaTurno, Inclusao, Exclusao, Desligado,
    CancelamentoFretado, StatusEvento,
)

XLSX_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "planilha-operacional.xlsx",
)


def clean_str(val):
    if val is None:
        return None
    s = str(val).strip().replace("\xa0", " ")
    s = re.sub(r"\s+", " ", s)
    return s if s else None


def parse_date_from_string(val):
    """Try to extract a date from strings like '07/01/2026 - Ayumi'."""
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    if val is None:
        return None
    s = str(val).strip()
    m = re.match(r"(\d{2}/\d{2}/\d{4})", s)
    if m:
        try:
            return datetime.strptime(m.group(1), "%d/%m/%Y").date()
        except ValueError:
            pass
    return None


def safe_time(val):
    if isinstance(val, time):
        return val
    if isinstance(val, datetime):
        return val.time()
    return None


def safe_int(val):
    if val is None:
        return None
    try:
        return int(val)
    except (ValueError, TypeError):
        return None


def get_or_create_departamento(db: Session, nome: str, cache: dict):
    nome = clean_str(nome)
    if not nome:
        return None
    if nome in cache:
        return cache[nome]
    obj = db.query(Departamento).filter(Departamento.nome == nome).first()
    if not obj:
        obj = Departamento(nome=nome)
        db.add(obj)
        db.flush()
    cache[nome] = obj
    return obj


def get_or_create_turno(db: Session, codigo: str, cache: dict):
    codigo = clean_str(codigo)
    if not codigo:
        return None
    # normalize common variants (1º, 1°T, 2ºTA, 2ºTB, 3º, ADM, etc.)
    def normalize_turno_code(c):
        if not c:
            return None
        s = str(c).upper()
        s = s.replace('º', '').replace('°', '').replace('ª', '')
        s = s.replace(' ', '').replace('\t', '')
        # common normalize
        if 'ADM' in s:
            return 'ADM'
        # startswith checks for numeric leading
        if s.startswith('1'):
            return '1º'
        if s.startswith('3'):
            return '3º'
        if s.startswith('2'):
            # prefer explicit TA/TB
            if 'TB' in s or s.endswith('2TB') or '2TB' in s:
                return '2ºB'
            if 'TA' in s or s.endswith('2TA') or '2TA' in s:
                return '2ºA'
            # contains T plus letter
            if '2T' in s and 'B' in s:
                return '2ºB'
            if '2T' in s and 'A' in s:
                return '2ºA'
            # generic 2 maps to 2ºA by default
            return '2ºA'
        # fallback: return cleaned original
        return clean_str(c)

    codigo = normalize_turno_code(codigo)
    if codigo in cache:
        return cache[codigo]
    obj = db.query(Turno).filter(Turno.codigo == codigo).first()
    if not obj:
        obj = Turno(codigo=codigo)
        db.add(obj)
        db.flush()
    cache[codigo] = obj
    return obj


def get_or_create_linha(db: Session, numero: int, cache: dict):
    if numero is None:
        return None
    if numero in cache:
        return cache[numero]
    obj = db.query(Linha).filter(Linha.numero == numero).first()
    if not obj:
        obj = Linha(numero=numero)
        db.add(obj)
        db.flush()
    cache[numero] = obj
    return obj


def find_colaborador(db: Session, matricula, colab_cache: dict):
    mat_str = str(matricula).strip() if matricula else None
    if not mat_str:
        return None
    if mat_str in colab_cache:
        return colab_cache[mat_str]
    obj = db.query(Colaborador).filter(Colaborador.matricula == mat_str).first()
    if obj:
        colab_cache[mat_str] = obj
    return obj


def import_itinerario(db: Session, wb, dept_cache, turno_cache, linha_cache, colab_cache):
    # Encontrar sheet de ITINERARIO com a data mais recente
    itineario_sheets = [s for s in wb.sheetnames if s.startswith("ITINERARIO")]
    if not itineario_sheets:
        print("  ✗ Nenhuma sheet ITINERARIO encontrada!")
        return
    ws = wb[itineario_sheets[-1]]  # Usar a última (presumivelmente a mais recente)
    print(f"  Importing ITINERARIO ({ws.max_row - 1} rows)...")

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        cc, matricula, nome, departamento, endereco, local_embarque, referencia, horario, linha, turno_code = (
            row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9]
        )
        troca_turno_info = row[10] if len(row) > 10 else None
        inclusao_info = row[11] if len(row) > 11 else None
        alteracao_endereco = row[12] if len(row) > 12 else None
        embarque = row[13] if len(row) > 13 else None
        outros = row[14] if len(row) > 14 else None

        nome = clean_str(nome)
        if not nome:
            continue

        mat_str = str(matricula).strip() if matricula else None
        if not mat_str:
            continue

        dept = get_or_create_departamento(db, departamento, dept_cache)
        turno = get_or_create_turno(db, turno_code, turno_cache)
        linha_obj = get_or_create_linha(db, safe_int(linha), linha_cache)

        # Create or update colaborador
        colab = find_colaborador(db, mat_str, colab_cache)
        if not colab:
            colab = Colaborador(
                matricula=mat_str,
                nome=nome,
                centro_custo=clean_str(cc),
                departamento_id=dept.id if dept else None,
                turno_id=turno.id if turno else None,
                endereco=clean_str(endereco),
                ativo=True,
                usa_fretado=True,
            )
            db.add(colab)
            db.flush()
            colab_cache[mat_str] = colab

        # Create or update itinerario
        existing_itin = db.query(Itinerario).filter(Itinerario.colaborador_id == colab.id).first()
        if existing_itin:
            existing_itin.linha_id = linha_obj.id if linha_obj else None
            existing_itin.local_embarque = clean_str(local_embarque)
            existing_itin.referencia = clean_str(referencia)
            existing_itin.horario = safe_time(horario)
            existing_itin.embarque = clean_str(embarque)
            existing_itin.outros = clean_str(outros)
            existing_itin.troca_turno_info = clean_str(troca_turno_info)
            existing_itin.inclusao_info = clean_str(inclusao_info)
            existing_itin.alteracao_endereco_info = clean_str(alteracao_endereco)
        else:
            itin = Itinerario(
                colaborador_id=colab.id,
                linha_id=linha_obj.id if linha_obj else None,
                local_embarque=clean_str(local_embarque),
                referencia=clean_str(referencia),
                horario=safe_time(horario),
                embarque=clean_str(embarque),
                outros=clean_str(outros),
                troca_turno_info=clean_str(troca_turno_info),
                inclusao_info=clean_str(inclusao_info),
                alteracao_endereco_info=clean_str(alteracao_endereco),
            )
            db.add(itin)

    db.flush()
    print(f"    -> {len(colab_cache)} colaboradores, itinerários criados")


def import_trocas_endereco(db: Session, wb, colab_cache):
    ws = wb["TROCAS DE ENDEREÇO"]
    count = 0
    print(f"  Importing TROCAS DE ENDEREÇO ({ws.max_row - 1} rows)...")

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        matricula, nome_func, departamento, endereco, local_embarque, referencia, horario, linha, turno, turno_novo, a_partir = (
            row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9], row[10]
        )
        if not clean_str(nome_func):
            continue

        colab = find_colaborador(db, matricula, colab_cache)

        # Determine if this should start as pending based on date
        a_partir_date = parse_date_from_string(a_partir)
        today = date.today()
        status = StatusEvento.PENDENTE if (a_partir_date and a_partir_date >= today) else StatusEvento.PROCESSADO

        mat_str = str(matricula).strip() if matricula else None
        obj = TrocaEndereco(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=clean_str(nome_func),
            endereco_novo=clean_str(endereco),
            local_embarque_novo=clean_str(local_embarque),
            referencia_nova=clean_str(referencia),
            horario_novo=safe_time(horario),
            linha_nova=safe_int(linha),
            turno_atual=clean_str(turno),
            turno_novo=clean_str(turno_novo),
            a_partir_de=a_partir_date,
            status=status,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} trocas de endereço importadas")


def import_trocas_turno(db: Session, wb, colab_cache):
    ws = wb["TROCAS DE TURNO"]
    count = 0
    print(f"  Importing TROCAS DE TURNO ({ws.max_row - 1} rows)...")

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        matricula, nome_func, departamento, endereco, local_embarque, referencia, horario, linha, turno, turno_novo, a_partir = (
            row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9], row[10]
        )
        if not clean_str(nome_func):
            continue

        colab = find_colaborador(db, matricula, colab_cache)
        a_partir_date = parse_date_from_string(a_partir)
        today = date.today()
        status = StatusEvento.PENDENTE if (a_partir_date and a_partir_date >= today) else StatusEvento.PROCESSADO

        mat_str = str(matricula).strip() if matricula else None
        obj = TrocaTurno(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=clean_str(nome_func),
            endereco=clean_str(endereco),
            local_embarque=clean_str(local_embarque),
            referencia=clean_str(referencia),
            horario=safe_time(horario),
            linha=safe_int(linha),
            turno_atual=clean_str(turno),
            turno_novo=clean_str(turno_novo),
            a_partir_de=a_partir_date,
            status=status,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} trocas de turno importadas")


def import_inclusoes(db: Session, wb, colab_cache):
    ws = wb["INCLUSOES"]
    count = 0
    print(f"  Importing INCLUSOES ({ws.max_row - 2} rows)...")

    for row in ws.iter_rows(min_row=3, max_row=ws.max_row, values_only=True):
        matricula, nome, setor, endereco, turno, a_partir = (
            row[0], row[1], row[2], row[3], row[4], row[5]
        )
        nome = clean_str(nome)
        if not nome:
            continue

        mat_str = clean_str(matricula)
        colab = find_colaborador(db, mat_str, colab_cache) if mat_str else None
        a_partir_date = parse_date_from_string(a_partir)
        today = date.today()
        status = StatusEvento.PENDENTE if (a_partir_date and a_partir_date >= today) else StatusEvento.PROCESSADO

        obj = Inclusao(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=nome,
            setor=clean_str(setor),
            endereco=clean_str(endereco),
            turno=clean_str(turno),
            a_partir_de=a_partir_date,
            status=status,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} inclusões importadas")


def import_exclusoes(db: Session, wb, colab_cache):
    ws = wb["EXCLUSOES"]
    count = 0
    print(f"  Importing EXCLUSOES ({ws.max_row - 2} rows)...")

    for row in ws.iter_rows(min_row=3, max_row=ws.max_row, values_only=True):
        matricula, nome, local_embarque, referencia, horario, linha, turno, dt_exclusao = (
            row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7]
        )
        nome = clean_str(nome)
        if not nome:
            continue

        mat_str = str(matricula).strip() if matricula else None
        colab = find_colaborador(db, mat_str, colab_cache)
        dt = parse_date_from_string(dt_exclusao)
        today = date.today()
        status = StatusEvento.PENDENTE if (dt and dt >= today) else StatusEvento.PROCESSADO

        obj = Exclusao(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=nome,
            local_embarque=clean_str(local_embarque),
            referencia=clean_str(referencia),
            horario=safe_time(horario),
            linha=safe_int(linha),
            turno=clean_str(turno),
            data_exclusao=dt,
            status=status,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} exclusões importadas")


def import_desligados(db: Session, wb, colab_cache):
    ws = wb["DESLIGADOS"]
    count = 0
    print(f"  Importing DESLIGADOS ({ws.max_row - 1} rows)...")

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        matricula, nome, data_info = row[0], row[1], row[2]
        nome = clean_str(nome)
        if not nome:
            continue

        mat_str = str(matricula).strip() if matricula else None
        colab = find_colaborador(db, mat_str, colab_cache)
        dt = parse_date_from_string(data_info)

        # Mark colaborador as inactive
        if colab:
            colab.ativo = False
            colab.usa_fretado = False

        obj = Desligado(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=nome,
            data_info=clean_str(data_info),
            data_desligamento=dt,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} desligados importados")


def import_cancelamentos_fretado(db: Session, wb, colab_cache):
    ws = wb["CANCELARAM FRETADO"]
    count = 0
    print(f"  Importing CANCELARAM FRETADO ({ws.max_row - 1} rows)...")

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, values_only=True):
        matricula = row[0]
        nome = row[1]
        departamento = row[2]
        endereco = row[3]
        local_embarque = row[4]
        referencia = row[5]
        horario = row[6]
        linha = row[7]
        turno = row[8]
        data_exclusao_info = row[10] if len(row) > 10 else None

        nome = clean_str(nome)
        if not nome:
            continue

        mat_str = str(matricula).strip() if matricula else None
        colab = find_colaborador(db, mat_str, colab_cache)
        dt = parse_date_from_string(data_exclusao_info)

        # Mark colaborador as not using fretado
        if colab:
            colab.usa_fretado = False

        obj = CancelamentoFretado(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str,
            nome=nome,
            departamento=clean_str(departamento),
            endereco=clean_str(endereco),
            local_embarque=clean_str(local_embarque),
            referencia=clean_str(referencia),
            horario=safe_time(horario),
            linha=safe_int(linha),
            turno=clean_str(turno),
            data_exclusao_info=clean_str(data_exclusao_info),
            data_exclusao=dt,
        )
        db.add(obj)
        count += 1

    db.flush()
    print(f"    -> {count} cancelamentos importados")


def main():
    print("=" * 60)
    print("ETL: Importing XLSX data into normalized database")
    print("=" * 60)

    if not os.path.exists(XLSX_PATH):
        print(f"ERROR: File not found: {XLSX_PATH}")
        sys.exit(1)

    # Recreate tables
    print("\n[1/8] Creating database tables...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
    db = SessionLocal()

    dept_cache = {}
    turno_cache = {}
    linha_cache = {}
    colab_cache = {}

    try:
        print("\n[2/8] Importing itinerário (main route)...")
        import_itinerario(db, wb, dept_cache, turno_cache, linha_cache, colab_cache)

        print("\n[3/8] Importing trocas de endereço...")
        import_trocas_endereco(db, wb, colab_cache)

        print("\n[4/8] Importing trocas de turno...")
        import_trocas_turno(db, wb, colab_cache)

        print("\n[5/8] Importing inclusões...")
        import_inclusoes(db, wb, colab_cache)

        print("\n[6/8] Importing exclusões...")
        import_exclusoes(db, wb, colab_cache)

        print("\n[7/8] Importing desligados...")
        import_desligados(db, wb, colab_cache)

        print("\n[8/8] Importing cancelamentos de fretado...")
        import_cancelamentos_fretado(db, wb, colab_cache)

        db.commit()
        print("\n" + "=" * 60)
        print("IMPORT COMPLETE!")
        print(f"  Departamentos: {len(dept_cache)}")
        print(f"  Turnos: {len(turno_cache)}")
        print(f"  Linhas: {len(linha_cache)}")
        print(f"  Colaboradores: {len(colab_cache)}")
        print("=" * 60)

    except Exception as e:
        db.rollback()
        print(f"\nERROR: {e}")
        raise
    finally:
        db.close()
        wb.close()


if __name__ == "__main__":
    main()
