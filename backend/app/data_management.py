"""
Endpoints de gerenciamento de dados: exportação (CSV/XLSX), importação (CSV/XLSX), limpeza.
Exporta/importa com fidelidade ao formato original do model.xlsx.
"""

import io
import os
import re
import csv
import shutil
import sqlite3
from datetime import date, time, datetime
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File, Query, HTTPException
from fastapi.responses import StreamingResponse, FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import inspect, text

from .database import get_db, Base, engine
from . import models

router = APIRouter(prefix="/data", tags=["data"])

_BASE_DIR = Path(__file__).resolve().parents[2]
_BACKUPS_DIR = _BASE_DIR / "backups"
_BACKUP_FILENAME_PATTERN = re.compile(r"^transport_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.db$")

# ============ Constantes ============

TABLE_MAP = {
    "colaboradores": models.Colaborador,
    "departamentos": models.Departamento,
    "turnos": models.Turno,
    "linhas": models.Linha,
    "itinerarios": models.Itinerario,
    "trocas_endereco": models.TrocaEndereco,
    "trocas_turno": models.TrocaTurno,
    "inclusoes": models.Inclusao,
    "exclusoes": models.Exclusao,
    "desligados": models.Desligado,
    "cancelamentos_fretado": models.CancelamentoFretado,
}

DELETE_ORDER = [
    "itinerarios", "trocas_endereco", "trocas_turno",
    "inclusoes", "exclusoes", "desligados", "cancelamentos_fretado",
    "colaboradores", "departamentos", "turnos", "linhas",
]

TABLE_LABELS = {
    "colaboradores": "Colaboradores",
    "departamentos": "Departamentos",
    "turnos": "Turnos",
    "linhas": "Linhas",
    "itinerarios": "Itinerários",
    "trocas_endereco": "Trocas de Endereço",
    "trocas_turno": "Trocas de Turno",
    "inclusoes": "Inclusões",
    "exclusoes": "Exclusões",
    "desligados": "Desligados",
    "cancelamentos_fretado": "Cancelamentos Fretado",
}

# Headers originais do model.xlsx por aba
ORIGINAL_HEADERS = {
    "ITINERARIO": [
        "C.C", "MATRÍCULA", "FUNCIONÁRIOS", "DEPARTAMENTO", "ENDEREÇO",
        "LOCAL DE EMBARQUE", "REFERÊNCIA E:G", "HORÁRIO", "LINHA", "TURNO",
        "TROCA DE TURNO", "USER TROCA TURNO", "INCLUSÃO", "USER INCLUSÃO",
        "ALTERAÇÃO ENDEREÇO", "USER ALT. ENDEREÇO",
        "EMBARQUE", "USER EMBARQUE", "OUTROS", "USER OUTROS",
    ],
    "TROCAS DE ENDEREÇO": [
        "MATRÍCULA", "FUNCIONÁRIOS", "DEPARTAMENTO", "ENDEREÇO",
        "LOCAL DE EMBARQUE", "REFERÊNCIA", "HORÁRIO", "LINHA", "TURNO",
        "NOVO TURNO", "A PARTIR DE", "USER",
    ],
    "TROCAS DE TURNO": [
        "MATRÍCULA", "FUNCIONÁRIOS", "DEPARTAMENTO", "ENDEREÇO",
        "LOCAL DE EMBARQUE", "REFERÊNCIA", "HORÁRIO", "LINHA", "TURNO",
        "NOVO TURNO", "A PARTIR DE", "USER",
    ],
    "INCLUSOES": [
        "MATRÍCULA", "NOME", "SETOR", "ENDEREÇO", "TURNO", "À PARTIR DE", "USER",
    ],
    "EXCLUSOES": [
        "MATRÍCULA", "FUNCIONÁRIOS", "LOCAL DE EMBARQUE", "REFERÊNCIA",
        "HORÁRIO", "LINHA", "TURNO", "DT EXCLUSÃO", "USER",
    ],
    "DESLIGADOS": [
        "MATRICULA", "NOME", "DATA", "USER",
    ],
    "CANCELARAM FRETADO": [
        "MATRÍCULA", "FUNCIONARIOS", "DEPARTAMENTO", "ENDEREÇO",
        "LOCAL DE EMBARQUE", "REFERÊNCIA", "HORÁRIO", "LINHA", "TURNO",
        "DATA EXCLUSÃO", "USER",
    ],
}

SHEET_LABELS = {
    "ITINERARIO": "Itinerário",
    "TROCAS DE ENDEREÇO": "Trocas de Endereço",
    "TROCAS DE TURNO": "Trocas de Turno",
    "INCLUSOES": "Inclusões",
    "EXCLUSOES": "Exclusões",
    "DESLIGADOS": "Desligados",
    "CANCELARAM FRETADO": "Cancelaram Fretado",
}


# ============ Helpers ============

def _serialize_value(val):
    if val is None:
        return ""
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, time):
        return val.strftime("%H:%M:%S")
    if isinstance(val, bool):
        return "1" if val else "0"
    return str(val)


def _get_columns(model_class):
    mapper = inspect(model_class)
    return [c.key for c in mapper.column_attrs]


def _table_to_rows(db: Session, model_class):
    columns = _get_columns(model_class)
    records = db.query(model_class).all()
    rows = []
    for r in records:
        rows.append({col: _serialize_value(getattr(r, col)) for col in columns})
    return columns, rows


def _format_time(val):
    if isinstance(val, time):
        return val.strftime("%H:%M:%S")
    if val is None:
        return ""
    return str(val)


def _format_date(val):
    if isinstance(val, date):
        return val.strftime("%d/%m/%Y")
    if val is None:
        return ""
    return str(val)


def _resolve_departamento(db, dept_id):
    if dept_id is None:
        return ""
    d = db.query(models.Departamento).get(dept_id)
    return d.nome if d else ""


def _resolve_turno(db, turno_id):
    if turno_id is None:
        return ""
    t = db.query(models.Turno).get(turno_id)
    return t.codigo if t else ""


def _resolve_linha(db, linha_id):
    if linha_id is None:
        return ""
    l = db.query(models.Linha).get(linha_id)
    return str(l.numero) if l else ""


def _resolve_colaborador(db, colab_id):
    if colab_id is None:
        return None
    return db.query(models.Colaborador).get(colab_id)


def _resolve_database_path() -> Optional[str]:
    from sqlalchemy.engine import make_url

    db_url = os.getenv("DATABASE_URL", "") or str(engine.url)
    if not db_url:
        return None
    parsed = make_url(db_url)
    if parsed.get_backend_name() != "sqlite":
        return None
    db_path = parsed.database
    if not db_path:
        return None
    if not os.path.isabs(db_path):
        db_path = os.path.abspath(os.path.join(_BASE_DIR, db_path))
    return db_path


def create_database_backup(trigger: str = "manual") -> dict:
    db_path = _resolve_database_path()
    if not db_path or not os.path.exists(db_path):
        raise FileNotFoundError("Banco de dados não encontrado")

    _BACKUPS_DIR.mkdir(exist_ok=True)
    timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    backup_path = _BACKUPS_DIR / f"transport_{timestamp}.db"

    src_conn = sqlite3.connect(db_path)
    dst_conn = sqlite3.connect(str(backup_path))
    try:
        src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    return {
        "filename": backup_path.name,
        "path": backup_path.relative_to(_BASE_DIR).as_posix(),
        "size": backup_path.stat().st_size,
        "created_at": datetime.now().isoformat(),
        "trigger": trigger,
    }


def restore_database_backup(upload_file: UploadFile) -> dict:
    db_path = _resolve_database_path()
    if not db_path:
        raise FileNotFoundError("Banco de dados não encontrado")

    _BACKUPS_DIR.mkdir(exist_ok=True)
    timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    temp_path = _BACKUPS_DIR / f"restore_{timestamp}.db"

    with temp_path.open("wb") as fp:
        shutil.copyfileobj(upload_file.file, fp)

    conn = sqlite3.connect(str(temp_path))
    try:
        conn.execute("PRAGMA integrity_check")
    finally:
        conn.close()

    pre_restore_path = _BACKUPS_DIR / f"before_restore_{timestamp}.db"
    shutil.copy2(db_path, pre_restore_path)
    shutil.copy2(temp_path, db_path)
    engine.dispose()

    return {
        "restored": os.path.basename(db_path),
        "backup_created": pre_restore_path.name,
        "restored_at": datetime.now().isoformat(),
    }


# ============ Builders: DB → formato original ============

def _build_itinerario_rows(db):
    itins = db.query(models.Itinerario).all()
    rows = []
    for it in itins:
        c = _resolve_colaborador(db, it.colaborador_id)
        rows.append([
            c.centro_custo_rel.codigo if c and c.centro_custo_rel else (c.centro_custo if c else ""),
            c.matricula if c else "",
            c.nome if c else "",
            _resolve_departamento(db, c.departamento_id) if c else "",
            c.endereco if c else "",
            it.local_embarque or "",
            it.referencia or "",
            _format_time(it.horario),
            _resolve_linha(db, it.linha_id),
            _resolve_turno(db, c.turno_id) if c else "",
            it.troca_turno_info or "",
            it.troca_turno_user or "",
            it.inclusao_info or "",
            it.inclusao_user or "",
            it.alteracao_endereco_info or "",
            it.alteracao_endereco_user or "",
            it.embarque or "",
            it.embarque_user or "",
            it.outros or "",
            it.outros_user or "",
        ])
    return rows


def _build_trocas_endereco_rows(db):
    recs = db.query(models.TrocaEndereco).all()
    rows = []
    for r in recs:
        c = _resolve_colaborador(db, r.colaborador_id)
        rows.append([
            c.matricula if c else "",
            c.nome if c else "",
            _resolve_departamento(db, c.departamento_id) if c else "",
            r.endereco_novo or "",
            r.local_embarque_novo or "",
            r.referencia_nova or "",
            _format_time(r.horario_novo),
            str(r.linha_nova) if r.linha_nova else "",
            r.turno_atual or "",
            r.turno_novo or "",
            _format_date(r.a_partir_de),
            r.user or "",
        ])
    return rows


def _build_trocas_turno_rows(db):
    recs = db.query(models.TrocaTurno).all()
    rows = []
    for r in recs:
        c = _resolve_colaborador(db, r.colaborador_id)
        rows.append([
            c.matricula if c else "",
            c.nome if c else "",
            _resolve_departamento(db, c.departamento_id) if c else "",
            r.endereco or "",
            r.local_embarque or "",
            r.referencia or "",
            _format_time(r.horario),
            str(r.linha) if r.linha else "",
            r.turno_atual or "",
            r.turno_novo or "",
            _format_date(r.a_partir_de),
            r.user or "",
        ])
    return rows


def _build_inclusoes_rows(db):
    recs = db.query(models.Inclusao).all()
    rows = []
    for r in recs:
        rows.append([
            r.matricula_raw or "",
            r.nome or "",
            r.setor or "",
            r.endereco or "",
            r.turno or "",
            _format_date(r.a_partir_de),
            r.user or "",
        ])
    return rows


def _build_exclusoes_rows(db):
    recs = db.query(models.Exclusao).all()
    rows = []
    for r in recs:
        rows.append([
            r.matricula_raw or "",
            r.nome or "",
            r.local_embarque or "",
            r.referencia or "",
            _format_time(r.horario),
            str(r.linha) if r.linha else "",
            r.turno or "",
            _format_date(r.data_exclusao),
            r.user or "",
        ])
    return rows


def _build_desligados_rows(db):
    recs = db.query(models.Desligado).all()
    rows = []
    for r in recs:
        rows.append([
            r.matricula_raw or "",
            r.nome or "",
            r.data_info or "",
            r.user or "",
        ])
    return rows


def _build_cancelamentos_rows(db):
    recs = db.query(models.CancelamentoFretado).all()
    rows = []
    for r in recs:
        rows.append([
            r.matricula_raw or "",
            r.nome or "",
            r.departamento or "",
            r.endereco or "",
            r.local_embarque or "",
            r.referencia or "",
            _format_time(r.horario),
            str(r.linha) if r.linha else "",
            r.turno or "",
            r.data_exclusao_info or "",
            r.user or "",
        ])
    return rows


SHEET_BUILDERS = {
    "ITINERARIO": _build_itinerario_rows,
    "TROCAS DE ENDEREÇO": _build_trocas_endereco_rows,
    "TROCAS DE TURNO": _build_trocas_turno_rows,
    "INCLUSOES": _build_inclusoes_rows,
    "EXCLUSOES": _build_exclusoes_rows,
    "DESLIGADOS": _build_desligados_rows,
    "CANCELARAM FRETADO": _build_cancelamentos_rows,
}


# ============ INFO ============

@router.get("/tables")
def list_tables(db: Session = Depends(get_db)):
    result = []
    for name, model_class in TABLE_MAP.items():
        count = db.query(model_class).count()
        result.append({"name": name, "count": count, "label": TABLE_LABELS.get(name, name)})
    return result


@router.get("/sheets")
def list_sheets(db: Session = Depends(get_db)):
    result = []
    for sheet_name, builder in SHEET_BUILDERS.items():
        rows = builder(db)
        result.append({
            "name": sheet_name,
            "label": SHEET_LABELS.get(sheet_name, sheet_name),
            "count": len(rows),
        })
    return result


@router.get("/database/capabilities")
def database_capabilities():
    return {"file_backup_supported": engine.dialect.name == "sqlite"}


# ============ BACKUP / RESTORE DO BANCO ============

@router.get("/database/backups")
def list_database_backups():
    if engine.dialect.name != "sqlite":
        return {"backups": []}
    backups = []
    for path in sorted(_BACKUPS_DIR.glob("transport_*.db"), key=lambda p: p.stat().st_mtime, reverse=True):
        stat = path.stat()
        backups.append({
            "filename": path.name,
            "size": stat.st_size,
            "created_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
        })
    return {"backups": backups}


@router.post("/database/backup")
def create_database_backup_endpoint():
    if engine.dialect.name != "sqlite":
        raise HTTPException(
            status_code=501,
            detail="Backup de arquivo está disponível somente para SQLite; use os backups do provedor do banco.",
        )
    try:
        result = create_database_backup(trigger="manual")
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/database/backup/download/{filename}")
def download_database_backup(filename: str):
    if engine.dialect.name != "sqlite":
        raise HTTPException(
            status_code=501,
            detail="Download de backup de arquivo está disponível somente para SQLite.",
        )
    if not _BACKUP_FILENAME_PATTERN.match(filename):
        raise HTTPException(400, "Nome de arquivo inválido")
    backup_path = _BACKUPS_DIR / filename
    if not backup_path.exists():
        raise HTTPException(404, "Backup não encontrado")
    return FileResponse(str(backup_path), media_type="application/octet-stream", filename=backup_path.name)


@router.post("/database/restore")
async def restore_database_backup_endpoint(file: UploadFile = File(...)):
    if engine.dialect.name != "sqlite":
        raise HTTPException(
            status_code=501,
            detail="Restauração de arquivo está disponível somente para SQLite.",
        )
    if not file.filename or not file.filename.lower().endswith(".db"):
        raise HTTPException(400, "Envie um arquivo .db válido")
    try:
        result = restore_database_backup(file)
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ============ EXPORT XLSX - FORMATO ORIGINAL ============

@router.get("/export/model-xlsx")
def export_model_xlsx(db: Session = Depends(get_db)):
    """Exporta XLSX completo no formato idêntico ao model.xlsx original."""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(bold=True, size=10, color="FFFFFF")
    thin_border = Border(
        left=Side(style="thin"), right=Side(style="thin"),
        top=Side(style="thin"), bottom=Side(style="thin"),
    )

    for sheet_name, builder in SHEET_BUILDERS.items():
        headers = ORIGINAL_HEADERS[sheet_name]
        rows = builder(db)

        if sheet_name == "INCLUSOES":
            ws = wb.create_sheet(title=sheet_name)
            ws.cell(row=1, column=1, value=(
                "Por gentileza, solicitamos a inclusão do(a) colaborador(a) "
                "no itinerário, conforme informações abaixo."
            ))
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
            ws.cell(row=1, column=1).font = Font(italic=True, size=9)
            header_row = 2
            data_start = 3
        elif sheet_name == "EXCLUSOES":
            ws = wb.create_sheet(title=sheet_name)
            header_row = 2
            data_start = 3
        else:
            ws = wb.create_sheet(title=sheet_name[:31])
            header_row = 1
            data_start = 2

        for col_idx, h in enumerate(headers, 1):
            cell = ws.cell(row=header_row, column=col_idx, value=h)
            cell.font = header_font
            cell.fill = header_fill
            cell.border = thin_border
            cell.alignment = Alignment(horizontal="center", wrap_text=True)

        for row_idx, row_data in enumerate(rows, data_start):
            for col_idx, val in enumerate(row_data, 1):
                cell = ws.cell(row=row_idx, column=col_idx, value=val)
                cell.border = thin_border

        for col_idx in range(1, len(headers) + 1):
            max_len = len(str(headers[col_idx - 1] if col_idx <= len(headers) else ""))
            for row in ws.iter_rows(min_row=1, max_row=min(ws.max_row, 50), min_col=col_idx, max_col=col_idx):
                for cell in row:
                    if cell.value:
                        max_len = max(max_len, min(len(str(cell.value)), 50))
            ws.column_dimensions[openpyxl.utils.get_column_letter(col_idx)].width = max_len + 3

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="model.xlsx"'},
    )


# ============ EXPORT CSV - FORMATO ORIGINAL ============

@router.get("/export/model-csv")
def export_model_csv(db: Session = Depends(get_db)):
    """Exporta CSV com todas as abas no formato original."""
    output = io.StringIO()
    for sheet_name, builder in SHEET_BUILDERS.items():
        headers = ORIGINAL_HEADERS[sheet_name]
        rows = builder(db)
        output.write(f"### {sheet_name} ###\n")
        writer = csv.writer(output, delimiter=";", quoting=csv.QUOTE_MINIMAL)
        writer.writerow(headers)
        for row_data in rows:
            writer.writerow(row_data)
        output.write("\n")

    content = output.getvalue().encode("utf-8-sig")
    return StreamingResponse(
        io.BytesIO(content),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="model.csv"'},
    )


@router.get("/export/model-csv/{sheet_name}")
def export_model_csv_sheet(sheet_name: str, db: Session = Depends(get_db)):
    """Exporta uma aba específica como CSV."""
    if sheet_name not in SHEET_BUILDERS:
        raise HTTPException(404, f"Aba '{sheet_name}' não encontrada")
    headers = ORIGINAL_HEADERS[sheet_name]
    rows = SHEET_BUILDERS[sheet_name](db)
    output = io.StringIO()
    writer = csv.writer(output, delimiter=";", quoting=csv.QUOTE_MINIMAL)
    writer.writerow(headers)
    for row_data in rows:
        writer.writerow(row_data)
    safe_name = sheet_name.replace(" ", "_").lower()
    content = output.getvalue().encode("utf-8-sig")
    return StreamingResponse(
        io.BytesIO(content),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.csv"'},
    )


# ============ IMPORT - FORMATO model.xlsx ============

def _clean_str(val):
    if val is None:
        return None
    s = str(val).strip().replace("\xa0", " ")
    s = re.sub(r"\s+", " ", s)
    return s if s else None


def _mat_str(val):
    """Extract matrícula from cell value, handling Excel datetime→serial conversion."""
    if val is None:
        return None
    if isinstance(val, datetime):
        serial = (val.date() - date(1899, 12, 30)).days
        return str(serial)
    if isinstance(val, date):
        serial = (val - date(1899, 12, 30)).days
        return str(serial)
    s = str(val).strip()
    try:
        f = float(s)
        if f == int(f):
            return str(int(f))
    except (ValueError, TypeError):
        pass
    return s if s else None


def _parse_date(val):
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
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _safe_time(val):
    if isinstance(val, time):
        return val
    if isinstance(val, datetime):
        return val.time()
    if val is None:
        return None
    s = str(val).strip()
    parts = s.split(":")
    if len(parts) >= 2:
        try:
            return time(int(parts[0]), int(parts[1]), int(parts[2]) if len(parts) > 2 else 0)
        except (ValueError, TypeError):
            return None
    return None


def _safe_int(val):
    if val is None:
        return None
    try:
        return int(float(str(val)))
    except (ValueError, TypeError):
        return None


def _get_or_create_centro_custo(db, codigo, cache):
    codigo = _clean_str(codigo)
    if not codigo:
        return None
    if codigo in cache:
        return cache[codigo]
    obj = db.query(models.CentroCusto).filter(models.CentroCusto.codigo == codigo).first()
    if not obj:
        obj = models.CentroCusto(codigo=codigo)
        db.add(obj)
        db.flush()
    cache[codigo] = obj
    return obj


def _get_or_create_departamento(db, nome, cache):
    nome = _clean_str(nome)
    if not nome:
        return None
    if nome in cache:
        return cache[nome]
    obj = db.query(models.Departamento).filter(models.Departamento.nome == nome).first()
    if not obj:
        obj = models.Departamento(nome=nome)
        db.add(obj)
        db.flush()
    cache[nome] = obj
    return obj


def _get_or_create_turno(db, codigo, cache):
    codigo = _clean_str(codigo)
    if not codigo:
        return None
    if codigo in cache:
        return cache[codigo]
    obj = db.query(models.Turno).filter(models.Turno.codigo == codigo).first()
    if not obj:
        obj = models.Turno(codigo=codigo)
        db.add(obj)
        db.flush()
    cache[codigo] = obj
    return obj


def _get_or_create_linha(db, numero, cache):
    if numero is None:
        return None
    if numero in cache:
        return cache[numero]
    obj = db.query(models.Linha).filter(models.Linha.numero == numero).first()
    if not obj:
        obj = models.Linha(numero=numero)
        db.add(obj)
        db.flush()
    cache[numero] = obj
    return obj


def _find_colaborador(db, matricula, cache):
    mat_str = str(matricula).strip() if matricula else None
    if not mat_str:
        return None
    if mat_str in cache:
        return cache[mat_str]
    obj = db.query(models.Colaborador).filter(models.Colaborador.matricula == mat_str).first()
    if obj:
        cache[mat_str] = obj
    return obj


def _import_itinerario(db, rows, dept_cache, turno_cache, linha_cache, colab_cache, cc_cache=None):
    if cc_cache is None:
        cc_cache = {}
    count = 0
    for row in rows:
        row = list(row) + [""] * 22  # pad
        nome = _clean_str(row[2])
        mat_str = _mat_str(row[1])
        if not nome or not mat_str:
            continue
        dept = _get_or_create_departamento(db, row[3], dept_cache)
        turno = _get_or_create_turno(db, row[9], turno_cache)
        linha_obj = _get_or_create_linha(db, _safe_int(row[8]), linha_cache)
        cc = _get_or_create_centro_custo(db, row[0], cc_cache)

        colab = _find_colaborador(db, mat_str, colab_cache)
        if not colab:
            colab = models.Colaborador(
                matricula=mat_str, nome=nome,
                centro_custo=_clean_str(row[0]),
                centro_custo_id=cc.id if cc else None,
                departamento_id=dept.id if dept else None,
                turno_id=turno.id if turno else None,
                endereco=_clean_str(row[4]),
                ativo=True, usa_fretado=True,
            )
            db.add(colab)
            db.flush()
            colab_cache[mat_str] = colab

        # Indices with USER columns interleaved:
        # [10]=TROCA DE TURNO, [11]=USER, [12]=INCLUSÃO, [13]=USER,
        # [14]=ALTERAÇÃO ENDEREÇO, [15]=USER, [16]=EMBARQUE, [17]=USER,
        # [18]=OUTROS, [19]=USER
        existing_itin = db.query(models.Itinerario).filter(models.Itinerario.colaborador_id == colab.id).first()
        if existing_itin:
            existing_itin.linha_id = linha_obj.id if linha_obj else None
            existing_itin.local_embarque = _clean_str(row[5])
            existing_itin.referencia = _clean_str(row[6])
            existing_itin.horario = _safe_time(row[7])
            existing_itin.troca_turno_info = _clean_str(row[10])
            existing_itin.troca_turno_user = _clean_str(row[11])
            existing_itin.inclusao_info = _clean_str(row[12])
            existing_itin.inclusao_user = _clean_str(row[13])
            existing_itin.alteracao_endereco_info = _clean_str(row[14])
            existing_itin.alteracao_endereco_user = _clean_str(row[15])
            existing_itin.embarque = _clean_str(row[16])
            existing_itin.embarque_user = _clean_str(row[17])
            existing_itin.outros = _clean_str(row[18])
            existing_itin.outros_user = _clean_str(row[19])
        else:
            db.add(models.Itinerario(
                colaborador_id=colab.id,
                linha_id=linha_obj.id if linha_obj else None,
                local_embarque=_clean_str(row[5]),
                referencia=_clean_str(row[6]),
                horario=_safe_time(row[7]),
                troca_turno_info=_clean_str(row[10]),
                troca_turno_user=_clean_str(row[11]),
                inclusao_info=_clean_str(row[12]),
                inclusao_user=_clean_str(row[13]),
                alteracao_endereco_info=_clean_str(row[14]),
                alteracao_endereco_user=_clean_str(row[15]),
                embarque=_clean_str(row[16]),
                embarque_user=_clean_str(row[17]),
                outros=_clean_str(row[18]),
                outros_user=_clean_str(row[19]),
            ))
        count += 1
    db.flush()
    return count


def _import_trocas_endereco(db, rows, colab_cache):
    count = 0
    today = date.today()
    for row in rows:
        row = list(row) + [""] * 12
        nome = _clean_str(row[1])
        if not nome:
            continue
        colab = _find_colaborador(db, _mat_str(row[0]), colab_cache)
        dt = _parse_date(row[10])
        status = models.StatusEvento.PENDENTE if (dt and dt >= today) else models.StatusEvento.PROCESSADO
        db.add(models.TrocaEndereco(
            colaborador_id=colab.id if colab else None,
            endereco_novo=_clean_str(row[3]),
            local_embarque_novo=_clean_str(row[4]),
            referencia_nova=_clean_str(row[5]),
            horario_novo=_safe_time(row[6]),
            linha_nova=_safe_int(row[7]),
            turno_atual=_clean_str(row[8]),
            turno_novo=_clean_str(row[9]),
            a_partir_de=dt, status=status,
            user=_clean_str(row[11]),
        ))
        count += 1
    db.flush()
    return count


def _import_trocas_turno(db, rows, colab_cache):
    count = 0
    today = date.today()
    for row in rows:
        row = list(row) + [""] * 12
        nome = _clean_str(row[1])
        if not nome:
            continue
        colab = _find_colaborador(db, _mat_str(row[0]), colab_cache)
        dt = _parse_date(row[10])
        status = models.StatusEvento.PENDENTE if (dt and dt >= today) else models.StatusEvento.PROCESSADO
        db.add(models.TrocaTurno(
            colaborador_id=colab.id if colab else None,
            endereco=_clean_str(row[3]),
            local_embarque=_clean_str(row[4]),
            referencia=_clean_str(row[5]),
            horario=_safe_time(row[6]),
            linha=_safe_int(row[7]),
            turno_atual=_clean_str(row[8]),
            turno_novo=_clean_str(row[9]),
            a_partir_de=dt, status=status,
            user=_clean_str(row[11]),
        ))
        count += 1
    db.flush()
    return count


def _import_inclusoes(db, rows, colab_cache):
    count = 0
    today = date.today()
    for row in rows:
        row = list(row) + [""] * 7
        nome = _clean_str(row[1])
        if not nome:
            continue
        mat_str = _mat_str(row[0])
        colab = _find_colaborador(db, mat_str, colab_cache) if mat_str else None
        dt = _parse_date(row[5])
        status = models.StatusEvento.PENDENTE if (dt and dt >= today) else models.StatusEvento.PROCESSADO
        db.add(models.Inclusao(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str, nome=nome,
            setor=_clean_str(row[2]),
            endereco=_clean_str(row[3]),
            turno=_clean_str(row[4]),
            a_partir_de=dt, status=status,
            user=_clean_str(row[6]),
        ))
        count += 1
    db.flush()
    return count


def _import_exclusoes(db, rows, colab_cache):
    count = 0
    today = date.today()
    for row in rows:
        row = list(row) + [""] * 9
        nome = _clean_str(row[1])
        if not nome:
            continue
        mat_str = _mat_str(row[0])
        colab = _find_colaborador(db, mat_str, colab_cache)
        dt = _parse_date(row[7])
        status = models.StatusEvento.PENDENTE if (dt and dt >= today) else models.StatusEvento.PROCESSADO
        db.add(models.Exclusao(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str, nome=nome,
            local_embarque=_clean_str(row[2]),
            referencia=_clean_str(row[3]),
            horario=_safe_time(row[4]),
            linha=_safe_int(row[5]),
            turno=_clean_str(row[6]),
            data_exclusao=dt, status=status,
            user=_clean_str(row[8]),
        ))
        count += 1
    db.flush()
    return count


def _import_desligados(db, rows, colab_cache):
    count = 0
    for row in rows:
        row = list(row) + [""] * 4
        nome = _clean_str(row[1])
        if not nome:
            continue
        mat_str = _mat_str(row[0])
        colab = _find_colaborador(db, mat_str, colab_cache)
        dt = _parse_date(row[2])
        if colab:
            colab.ativo = False
            colab.usa_fretado = False
        db.add(models.Desligado(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str, nome=nome,
            data_info=_format_date(dt) if dt else _clean_str(row[2]),
            data_desligamento=dt,
            user=_clean_str(row[3]),
        ))
        count += 1
    db.flush()
    return count


def _import_cancelamentos(db, rows, colab_cache):
    count = 0
    for row in rows:
        row = list(row) + [""] * 12
        nome = _clean_str(row[1])
        if not nome:
            continue
        mat_str = _mat_str(row[0])
        colab = _find_colaborador(db, mat_str, colab_cache)
        data_info = _format_date(_parse_date(row[9])) if _parse_date(row[9]) else _clean_str(row[9])
        dt = _parse_date(data_info)
        if colab:
            colab.usa_fretado = False
        db.add(models.CancelamentoFretado(
            colaborador_id=colab.id if colab else None,
            matricula_raw=mat_str, nome=nome,
            departamento=_clean_str(row[2]),
            endereco=_clean_str(row[3]),
            local_embarque=_clean_str(row[4]),
            referencia=_clean_str(row[5]),
            horario=_safe_time(row[6]),
            linha=_safe_int(row[7]),
            turno=_clean_str(row[8]),
            data_exclusao_info=data_info,
            data_exclusao=dt,
            user=_clean_str(row[10]),
        ))
        count += 1
    db.flush()
    return count


SHEET_IMPORTERS = {
    "ITINERARIO": _import_itinerario,
    "TROCAS DE ENDEREÇO": _import_trocas_endereco,
    "TROCAS DE TURNO": _import_trocas_turno,
    "INCLUSOES": _import_inclusoes,
    "EXCLUSOES": _import_exclusoes,
    "DESLIGADOS": _import_desligados,
    "CANCELARAM FRETADO": _import_cancelamentos,
}

SHEETS_SKIP_ROW1 = set()  # model2.xlsx has headers at row 1; exported files may differ


def _find_data_start(ws, canonical):
    """Auto-detect where data starts by finding the header row."""
    expected_headers = ORIGINAL_HEADERS.get(canonical, [])
    if not expected_headers:
        return 2
    first_expected = expected_headers[0].upper().strip() if expected_headers[0] else ""
    for ri, row in enumerate(ws.iter_rows(min_row=1, max_row=5, values_only=True), 1):
        first_cell = str(row[0]).strip().upper() if row[0] else ""
        if first_cell == first_expected or any(
            str(c).strip().upper() == h.upper()
            for c, h in zip(row[:3], expected_headers[:3])
            if c and h
        ):
            return ri + 1  # data starts after header
    return 2


def _normalize_sheet_name(name):
    n = name.strip().upper()
    if n.startswith("ITINERARIO") or n.startswith("ITINERÁRIO"):
        return "ITINERARIO"
    if "TROCA" in n and "ENDERE" in n:
        return "TROCAS DE ENDEREÇO"
    if "TROCA" in n and "TURNO" in n:
        return "TROCAS DE TURNO"
    if "INCLUS" in n:
        return "INCLUSOES"
    if "EXCLUS" in n or "EXCLUSÕ" in n:
        return "EXCLUSOES"
    if "DESLIGAD" in n:
        return "DESLIGADOS"
    if "CANCEL" in n:
        return "CANCELARAM FRETADO"
    return None


IMPORT_ORDER = [
    "ITINERARIO", "TROCAS DE ENDEREÇO", "TROCAS DE TURNO",
    "INCLUSOES", "EXCLUSOES", "DESLIGADOS", "CANCELARAM FRETADO",
]


@router.post("/import/model-xlsx")
async def import_model_xlsx(
    file: UploadFile = File(...),
    clear_before: bool = Query(True),
    db: Session = Depends(get_db),
):
    """Importa XLSX no formato original do model.xlsx."""
    import openpyxl

    content = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)

    recognized = {}
    for ws_name in wb.sheetnames:
        canonical = _normalize_sheet_name(ws_name)
        if canonical and canonical in SHEET_IMPORTERS:
            recognized[canonical] = ws_name

    if not recognized:
        raise HTTPException(400,
            "Nenhuma aba reconhecida. Esperadas: ITINERARIO, TROCAS DE ENDEREÇO, "
            "TROCAS DE TURNO, INCLUSOES, EXCLUSOES, DESLIGADOS, CANCELARAM FRETADO.")

    if clear_before:
        for tname in DELETE_ORDER:
            db.query(TABLE_MAP[tname]).delete()
        db.flush()

    dept_cache, turno_cache, linha_cache, colab_cache, cc_cache = {}, {}, {}, {}, {}

    if not clear_before:
        for d in db.query(models.Departamento).all():
            dept_cache[d.nome] = d
        for t in db.query(models.Turno).all():
            turno_cache[t.codigo] = t
        for l in db.query(models.Linha).all():
            linha_cache[l.numero] = l
        for c in db.query(models.Colaborador).all():
            colab_cache[c.matricula] = c
        for cc in db.query(models.CentroCusto).all():
            cc_cache[cc.codigo] = cc

    results = {}
    errors = []

    for canonical in IMPORT_ORDER:
        if canonical not in recognized:
            continue
        ws = wb[recognized[canonical]]
        importer = SHEET_IMPORTERS[canonical]
        data_start = _find_data_start(ws, canonical)

        data_rows = []
        for row in ws.iter_rows(min_row=data_start, max_row=ws.max_row, values_only=True):
            if all(v is None or str(v).strip() == "" for v in row):
                continue
            data_rows.append(list(row))

        try:
            if canonical == "ITINERARIO":
                count = importer(db, data_rows, dept_cache, turno_cache, linha_cache, colab_cache, cc_cache)
            else:
                count = importer(db, data_rows, colab_cache)
            results[canonical] = count
        except Exception as e:
            errors.append(f"{canonical}: {str(e)}")

    db.commit()
    wb.close()
    return {
        "imported": results,
        "total": sum(results.values()),
        "sheets_found": list(recognized.keys()),
        "errors": errors,
    }


@router.post("/import/model-csv")
async def import_model_csv(
    file: UploadFile = File(...),
    clear_before: bool = Query(True),
    db: Session = Depends(get_db),
):
    """Importa CSV no formato gerado pelo export model-csv."""
    content = await file.read()
    text = content.decode("utf-8-sig")

    if clear_before:
        for tname in DELETE_ORDER:
            db.query(TABLE_MAP[tname]).delete()
        db.flush()

    dept_cache, turno_cache, linha_cache, colab_cache, cc_cache = {}, {}, {}, {}, {}
    if not clear_before:
        for d in db.query(models.Departamento).all():
            dept_cache[d.nome] = d
        for t in db.query(models.Turno).all():
            turno_cache[t.codigo] = t
        for l in db.query(models.Linha).all():
            linha_cache[l.numero] = l
        for c in db.query(models.Colaborador).all():
            colab_cache[c.matricula] = c
        for cc in db.query(models.CentroCusto).all():
            cc_cache[cc.codigo] = cc

    sections = {}
    current_section = None
    current_rows = []
    for line in text.split("\n"):
        line = line.rstrip("\r")
        m = re.match(r"^### (.+?) ###$", line)
        if m:
            if current_section and current_rows:
                sections[current_section] = current_rows
            current_section = m.group(1)
            current_rows = []
            continue
        if current_section and line.strip():
            parsed = list(csv.reader([line], delimiter=";"))[0]
            current_rows.append(parsed)
    if current_section and current_rows:
        sections[current_section] = current_rows

    results = {}
    errors = []
    for canonical in IMPORT_ORDER:
        if canonical not in sections:
            continue
        rows = sections[canonical]
        data_rows = rows[1:] if rows else []  # skip header row
        if not data_rows:
            continue
        importer = SHEET_IMPORTERS[canonical]
        try:
            if canonical == "ITINERARIO":
                count = importer(db, data_rows, dept_cache, turno_cache, linha_cache, colab_cache, cc_cache)
            else:
                count = importer(db, data_rows, colab_cache)
            results[canonical] = count
        except Exception as e:
            errors.append(f"{canonical}: {str(e)}")

    db.commit()
    return {
        "imported": results,
        "total": sum(results.values()),
        "sheets_found": list(sections.keys()),
        "errors": errors,
    }


# ============ LEGACY: Export por tabela interna ============

@router.get("/export/csv/{table_name}")
def export_csv(table_name: str, db: Session = Depends(get_db)):
    if table_name not in TABLE_MAP:
        raise HTTPException(404, f"Tabela '{table_name}' não encontrada")
    model_class = TABLE_MAP[table_name]
    columns, rows = _table_to_rows(db, model_class)
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=columns, delimiter=";")
    writer.writeheader()
    writer.writerows(rows)
    content = output.getvalue().encode("utf-8-sig")
    return StreamingResponse(
        io.BytesIO(content),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{table_name}.csv"'},
    )


@router.get("/export/xlsx/{table_name}")
def export_xlsx(table_name: str, db: Session = Depends(get_db)):
    if table_name not in TABLE_MAP:
        raise HTTPException(404, f"Tabela '{table_name}' não encontrada")
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = table_name
    model_class = TABLE_MAP[table_name]
    columns, rows = _table_to_rows(db, model_class)
    ws.append(columns)
    for row in rows:
        ws.append([row[c] for c in columns])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{table_name}.xlsx"'},
    )


# ============ CLEAR ============

@router.delete("/clear/{table_name}")
def clear_table(table_name: str, db: Session = Depends(get_db)):
    if table_name not in TABLE_MAP:
        raise HTTPException(404, f"Tabela '{table_name}' não encontrada")
    model_class = TABLE_MAP[table_name]
    count = db.query(model_class).count()
    db.query(model_class).delete()
    db.commit()
    return {"deleted": count, "table": table_name}


@router.delete("/clear-all")
def clear_all_tables(db: Session = Depends(get_db)):
    results = {}
    for tname in DELETE_ORDER:
        model_class = TABLE_MAP[tname]
        count = db.query(model_class).count()
        db.query(model_class).delete()
        results[tname] = count
    db.commit()
    return {"deleted": results, "total": sum(results.values())}
