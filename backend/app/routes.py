from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_
from typing import Any, Optional
from datetime import date, datetime, time as dt_time
import re

from .database import get_db
from . import models, schemas
from .auth import get_current_user, require_admin, require_operations, require_reporting_access
from .linking import normalize_matricula
from .audit import make_audit_record


router = APIRouter()


def _digits_only(value: str | None) -> str | None:
    if value is None:
        return None
    digits = re.sub(r"\D", "", str(value))
    return digits or None


def _normalize_matricula(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = normalize_matricula(value)
    return normalized


def parse_time(val: str | None) -> dt_time | None:
    """Parse time string HH:MM or HH:MM:SS to time object."""
    if val is None:
        return None
    if isinstance(val, dt_time):
        return val
    parts = val.strip().split(":")
    if len(parts) >= 2:
        return dt_time(int(parts[0]), int(parts[1]), int(parts[2]) if len(parts) > 2 else 0)
    return None


def _snapshot_model(value: Any) -> Any:
    if value is None:
        return None
    if hasattr(value, "__table__"):
        return {col.name: getattr(value, col.name) for col in value.__table__.columns}
    if isinstance(value, dict):
        return {k: _snapshot_model(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_snapshot_model(v) for v in value]
    return value


def _audit_operation(db: Session, user: models.User, operacao: str, registro_afetado: Optional[str], anterior: Any, novo: Any):
    make_audit_record(
        db,
        user,
        operacao,
        registro_afetado,
        _snapshot_model(anterior),
        _snapshot_model(novo),
    )


def _auto_create_exclusao(colab: models.Colaborador, db: Session):
    """Create an Exclusão record from colaborador + itinerário data."""
    it = colab.itinerario
    exc = models.Exclusao(
        colaborador_id=colab.id,
        matricula_raw=colab.matricula,
        nome=colab.nome,
        local_embarque=it.local_embarque if it else None,
        referencia=it.referencia if it else None,
        horario=it.horario if it else None,
        linha=it.linha.numero if it and it.linha else None,
        turno=colab.turno.codigo if colab.turno else None,
        data_exclusao=date.today(),
        status=models.StatusEvento.PENDENTE,
    )
    db.add(exc)
    db.flush()
    return exc


def _auto_create_desligado(colab: models.Colaborador, db: Session):

    """Create a Desligado record from colaborador data."""
    existing = db.query(models.Desligado).filter(models.Desligado.colaborador_id == colab.id).first()
    if existing:
        return existing
    desl = models.Desligado(
        colaborador_id=colab.id,
        matricula_raw=colab.matricula,
        nome=colab.nome,
        data_desligamento=date.today(),
    )
    db.add(desl)
    db.flush()
    return desl


# ============ DASHBOARD ============

@router.get("/dashboard/stats", response_model=schemas.DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db), _: models.User = Depends(require_reporting_access)):
    total = db.query(func.count(models.Colaborador.id)).scalar()
    ativos = db.query(func.count(models.Colaborador.id)).filter(models.Colaborador.ativo == True).scalar()
    fretado = db.query(func.count(models.Colaborador.id)).filter(
        models.Colaborador.usa_fretado == True, models.Colaborador.ativo == True
    ).scalar()
    trocas_end_total = db.query(func.count(models.TrocaEndereco.id)).scalar()
    trocas_end_pend = db.query(func.count(models.TrocaEndereco.id)).filter(
        models.TrocaEndereco.status == models.StatusEvento.PENDENTE
    ).scalar()
    trocas_turno_total = db.query(func.count(models.TrocaTurno.id)).scalar()
    trocas_turno_pend = db.query(func.count(models.TrocaTurno.id)).filter(
        models.TrocaTurno.status == models.StatusEvento.PENDENTE
    ).scalar()
    inclusoes_total = db.query(func.count(models.Inclusao.id)).scalar()
    inclusoes_pend = db.query(func.count(models.Inclusao.id)).filter(
        models.Inclusao.status == models.StatusEvento.PENDENTE
    ).scalar()
    exclusoes_total = db.query(func.count(models.Exclusao.id)).scalar()
    exclusoes_pend = db.query(func.count(models.Exclusao.id)).filter(
        models.Exclusao.status == models.StatusEvento.PENDENTE
    ).scalar()
    desligados = db.query(func.count(models.Desligado.id)).scalar()
    cancelamentos = db.query(func.count(models.CancelamentoFretado.id)).scalar()

    return schemas.DashboardStats(
        total_colaboradores=total,
        colaboradores_ativos=ativos,
        usando_fretado=fretado,
        trocas_endereco_total=trocas_end_total,
        trocas_endereco_pendentes=trocas_end_pend,
        trocas_turno_total=trocas_turno_total,
        trocas_turno_pendentes=trocas_turno_pend,
        inclusoes_total=inclusoes_total,
        inclusoes_pendentes=inclusoes_pend,
        exclusoes_total=exclusoes_total,
        exclusoes_pendentes=exclusoes_pend,
        desligados_total=desligados,
        cancelamentos_fretado=cancelamentos,
        total_pendencias=trocas_end_pend + trocas_turno_pend + inclusoes_pend + exclusoes_pend,
    )


@router.get("/dashboard/pendencias", response_model=list[schemas.PendenciaItem])
def get_pendencias(db: Session = Depends(get_db), _: models.User = Depends(require_reporting_access)):
    pendencias = []

    # Trocas de endereço pendentes
    trocas_end = (
        db.query(models.TrocaEndereco)
        .options(joinedload(models.TrocaEndereco.colaborador))
        .filter(models.TrocaEndereco.status == models.StatusEvento.PENDENTE)
        .all()
    )
    for t in trocas_end:
        mat = str(t.colaborador.matricula) if t.colaborador and t.colaborador.matricula is not None else None
        nome = str(t.colaborador.nome) if t.colaborador and t.colaborador.nome is not None else "N/A"
        pendencias.append(schemas.PendenciaItem(
            tipo="troca_endereco",
            id=int(t.id),
            matricula=mat,
            nome=nome,
            descricao=f"Novo endereço: {t.endereco_novo or 'N/A'}",
            data_limite=t.a_partir_de if not hasattr(t.a_partir_de, 'expr') else None,
            status=str(t.status.value) if hasattr(t.status, 'value') else str(t.status),
        ))

    # Trocas de turno pendentes
    trocas_turno = (
        db.query(models.TrocaTurno)
        .options(joinedload(models.TrocaTurno.colaborador))
        .filter(models.TrocaTurno.status == models.StatusEvento.PENDENTE)
        .all()
    )
    for t in trocas_turno:
        mat = str(t.colaborador.matricula) if t.colaborador and t.colaborador.matricula is not None else None
        nome = str(t.colaborador.nome) if t.colaborador and t.colaborador.nome is not None else "N/A"
        pendencias.append(schemas.PendenciaItem(
            tipo="troca_turno",
            id=int(t.id),
            matricula=mat,
            nome=nome,
            descricao=f"De {t.turno_atual or '?'} para {t.turno_novo or '?'}",
            data_limite=t.a_partir_de if not hasattr(t.a_partir_de, 'expr') else None,
            status=str(t.status.value) if hasattr(t.status, 'value') else str(t.status),
        ))

    # Inclusões pendentes
    inclusoes = db.query(models.Inclusao).filter(
        models.Inclusao.status == models.StatusEvento.PENDENTE
    ).all()
    for i in inclusoes:
        pendencias.append(schemas.PendenciaItem(
            tipo="inclusao",
            id=int(i.id),
            matricula=str(i.matricula_raw) if i.matricula_raw is not None else None,
            nome=str(i.nome),
            descricao=f"Inclusão no fretado - Turno: {i.turno or '?'}",
            data_limite=i.a_partir_de if not hasattr(i.a_partir_de, 'expr') else None,
            status=str(i.status.value) if hasattr(i.status, 'value') else str(i.status),
        ))

    # Exclusões pendentes
    exclusoes = db.query(models.Exclusao).filter(
        models.Exclusao.status == models.StatusEvento.PENDENTE
    ).all()
    for e in exclusoes:
        pendencias.append(schemas.PendenciaItem(
            tipo="exclusao",
            id=int(e.id),
            matricula=str(e.matricula_raw) if e.matricula_raw is not None else None,
            nome=str(e.nome),
            descricao=f"Exclusão do fretado - Linha {e.linha or '?'}",
            data_limite=e.data_exclusao if not hasattr(e.data_exclusao, 'expr') else None,
            status=str(e.status.value) if hasattr(e.status, 'value') else str(e.status),
        ))

    # Ordenar por data limite (mais urgentes primeiro)
    pendencias.sort(key=lambda x: x.data_limite or date.max)
    return pendencias


@router.get("/auditoria", response_model=schemas.AuditLogListOut)
def list_auditoria(
    search: Optional[str] = None,
    operacao: Optional[str] = None,
    created_after: Optional[datetime] = Query(default=None),
    created_before: Optional[datetime] = Query(default=None),
    skip: int = 0,
    limit: int = Query(default=100, le=1000),
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    q = db.query(models.AuditLog)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.AuditLog.operacao.ilike(term),
            models.AuditLog.usuario.ilike(term),
            models.AuditLog.registro_afetado.ilike(term),
        ))
    if operacao:
        q = q.filter(models.AuditLog.operacao.ilike(f"%{operacao}%"))
    if created_after:
        q = q.filter(models.AuditLog.created_at >= created_after)
    if created_before:
        q = q.filter(models.AuditLog.created_at <= created_before)

    total = q.count()
    items = q.order_by(models.AuditLog.created_at.desc()).offset(skip).limit(limit).all()

    count_query = db.query(models.AuditLog.operacao, func.count(models.AuditLog.id))
    if search:
        term = f"%{search}%"
        count_query = count_query.filter(or_(
            models.AuditLog.operacao.ilike(term),
            models.AuditLog.usuario.ilike(term),
            models.AuditLog.registro_afetado.ilike(term),
        ))
    if operacao:
        count_query = count_query.filter(models.AuditLog.operacao.ilike(f"%{operacao}%"))
    if created_after:
        count_query = count_query.filter(models.AuditLog.created_at >= created_after)
    if created_before:
        count_query = count_query.filter(models.AuditLog.created_at <= created_before)
    count_query = count_query.group_by(models.AuditLog.operacao)

    fluxo_counts: dict[str, int] = {}
    for operacao_value, count in count_query.all():
        if operacao_value is None:
            continue
        chave = operacao_value
        if 'inclusao' in operacao_value:
            chave = 'inclusao'
        elif 'troca_endereco' in operacao_value:
            chave = 'troca_endereco'
        elif 'troca_turno' in operacao_value:
            chave = 'troca_turno'
        elif 'exclusao' in operacao_value:
            chave = 'exclusao'
        elif 'desligado' in operacao_value:
            chave = 'desligado'
        elif 'cancelamento_fretado' in operacao_value:
            chave = 'cancelamento_fretado'
        elif 'colaborador' in operacao_value:
            chave = 'colaborador'
        else:
            chave = 'outro'
        fluxo_counts[chave] = fluxo_counts.get(chave, 0) + count

    return schemas.AuditLogListOut(total=total, items=items, por_fluxo=fluxo_counts)


@router.get("/relatorios/gestor", response_model=schemas.RelatorioGestorOut)
def relatorio_gestor(
    tipo: Optional[str] = Query(default=None),
    prioridade: Optional[schemas.PrioridadeChamado] = Query(default=None),
    departamento_id: Optional[int] = Query(default=None),
    matricula: Optional[str] = Query(default=None),
    cpf: Optional[str] = Query(default=None),
    data_inicio: Optional[date] = Query(default=None),
    data_fim: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    _: models.User = Depends(require_reporting_access),
):
    itens: list[schemas.RelatorioGestorItem] = []

    def _match_data(dt: Optional[date]) -> bool:
        if dt is None:
            return data_inicio is None and data_fim is None
        if data_inicio and dt < data_inicio:
            return False
        if data_fim and dt > data_fim:
            return False
        return True

    def _match_depto(colab) -> bool:
        if not departamento_id:
            return True
        return bool(colab and colab.departamento_id == departamento_id)

    def _match_matricula(raw_matricula: Optional[str]) -> bool:
        if not matricula:
            return True
        return (raw_matricula or "").strip() == matricula.strip()

    cpf_digits_filter = _digits_only(cpf) if cpf else None

    def _match_cpf(colab) -> bool:
        if not cpf_digits_filter:
            return True
        return bool(colab and colab.cpf == cpf_digits_filter)

    if tipo in (None, "troca_endereco"):
        recs = db.query(models.TrocaEndereco).options(joinedload(models.TrocaEndereco.colaborador)).all()
        for r in recs:
            if prioridade and r.prioridade != prioridade:
                continue
            if not _match_data(r.a_partir_de):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.colaborador.matricula if r.colaborador else None):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="troca_endereco",
                id=r.id,
                colaborador_nome=r.colaborador.nome if r.colaborador else None,
                matricula=r.colaborador.matricula if r.colaborador else None,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.colaborador.departamento.nome if r.colaborador and r.colaborador.departamento else None,
                prioridade=r.prioridade,
                status=r.status.value,
                data_referencia=r.a_partir_de,
            ))

    if tipo in (None, "troca_turno"):
        recs = db.query(models.TrocaTurno).options(joinedload(models.TrocaTurno.colaborador)).all()
        for r in recs:
            if prioridade and r.prioridade != prioridade:
                continue
            if not _match_data(r.a_partir_de):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.colaborador.matricula if r.colaborador else None):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="troca_turno",
                id=r.id,
                colaborador_nome=r.colaborador.nome if r.colaborador else None,
                matricula=r.colaborador.matricula if r.colaborador else None,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.colaborador.departamento.nome if r.colaborador and r.colaborador.departamento else None,
                prioridade=r.prioridade,
                status=r.status.value,
                data_referencia=r.a_partir_de,
            ))

    if tipo in (None, "inclusao"):
        recs = db.query(models.Inclusao).options(joinedload(models.Inclusao.colaborador)).all()
        for r in recs:
            if prioridade and r.prioridade != prioridade:
                continue
            if not _match_data(r.a_partir_de):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.matricula_raw):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="inclusao",
                id=r.id,
                colaborador_nome=r.nome,
                matricula=r.matricula_raw,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.colaborador.departamento.nome if r.colaborador and r.colaborador.departamento else None,
                prioridade=r.prioridade,
                status=r.status.value,
                data_referencia=r.a_partir_de,
            ))

    if tipo in (None, "exclusao"):
        recs = db.query(models.Exclusao).options(joinedload(models.Exclusao.colaborador)).all()
        for r in recs:
            if not _match_data(r.data_exclusao):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.matricula_raw):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="exclusao",
                id=r.id,
                colaborador_nome=r.nome,
                matricula=r.matricula_raw,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.colaborador.departamento.nome if r.colaborador and r.colaborador.departamento else None,
                prioridade=None,
                status=r.status.value,
                data_referencia=r.data_exclusao,
            ))

    if tipo in (None, "desligado"):
        recs = db.query(models.Desligado).options(joinedload(models.Desligado.colaborador)).all()
        for r in recs:
            if not _match_data(r.data_desligamento):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.matricula_raw):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="desligado",
                id=r.id,
                colaborador_nome=r.nome,
                matricula=r.matricula_raw,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.colaborador.departamento.nome if r.colaborador and r.colaborador.departamento else None,
                prioridade=None,
                status=r.status.value,
                data_referencia=r.data_desligamento,
            ))

    if tipo in (None, "cancelamento_fretado"):
        recs = db.query(models.CancelamentoFretado).options(joinedload(models.CancelamentoFretado.colaborador)).all()
        for r in recs:
            if prioridade and r.prioridade != prioridade:
                continue
            if not _match_data(r.data_exclusao):
                continue
            if not _match_depto(r.colaborador):
                continue
            if not _match_matricula(r.matricula_raw):
                continue
            if not _match_cpf(r.colaborador):
                continue
            itens.append(schemas.RelatorioGestorItem(
                tipo="cancelamento_fretado",
                id=r.id,
                colaborador_nome=r.nome,
                matricula=r.matricula_raw,
                cpf=r.colaborador.cpf if r.colaborador else None,
                departamento=r.departamento,
                prioridade=r.prioridade,
                status=r.status.value if hasattr(r.status, 'value') else str(r.status),
                data_referencia=r.data_exclusao,
            ))

    itens.sort(key=lambda i: i.data_referencia or date.min, reverse=True)

    total = len(itens)
    pendentes = len([i for i in itens if i.status == models.StatusEvento.PENDENTE.value])
    processados = len([i for i in itens if i.status == models.StatusEvento.PROCESSADO.value])
    cancelados = len([i for i in itens if i.status == models.StatusEvento.CANCELADO.value])

    por_tipo: dict[str, int] = {}
    por_prioridade: dict[str, int] = {}
    for i in itens:
        por_tipo[i.tipo] = por_tipo.get(i.tipo, 0) + 1
        p = i.prioridade.value if i.prioridade else "media"
        por_prioridade[p] = por_prioridade.get(p, 0) + 1

    return schemas.RelatorioGestorOut(
        total=total,
        pendentes=pendentes,
        processados=processados,
        cancelados=cancelados,
        por_tipo=por_tipo,
        por_prioridade=por_prioridade,
        itens=itens,
    )


# ============ COLABORADORES ============

@router.get("/colaboradores", response_model=list[schemas.ColaboradorOut])
def list_colaboradores(
    search: Optional[str] = None,
    ativo: Optional[bool] = None,
    usa_fretado: Optional[bool] = None,
    departamento_id: Optional[int] = None,
    turno_id: Optional[int] = None,
    skip: int = 0,
    limit: int = Query(default=1000, le=10000),
    db: Session = Depends(get_db),
    _: models.User = Depends(require_operations),
):
    q = db.query(models.Colaborador).options(
        joinedload(models.Colaborador.centro_custo_rel),
        joinedload(models.Colaborador.departamento),
        joinedload(models.Colaborador.turno),
        joinedload(models.Colaborador.itinerario).joinedload(models.Itinerario.linha),
    )
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Colaborador.nome.ilike(term),
            models.Colaborador.matricula.ilike(term),
        ))
    if ativo is not None:
        q = q.filter(models.Colaborador.ativo == ativo)
    if usa_fretado is not None:
        q = q.filter(models.Colaborador.usa_fretado == usa_fretado)
    if departamento_id:
        q = q.filter(models.Colaborador.departamento_id == departamento_id)
    if turno_id:
        q = q.filter(models.Colaborador.turno_id == turno_id)
    return q.order_by(models.Colaborador.nome).offset(skip).limit(limit).all()


@router.get("/colaboradores/{colaborador_id}", response_model=schemas.ColaboradorOut)
def get_colaborador(colaborador_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    item = (
        db.query(models.Colaborador)
        .options(
            joinedload(models.Colaborador.centro_custo_rel),
            joinedload(models.Colaborador.departamento),
            joinedload(models.Colaborador.turno),
            joinedload(models.Colaborador.itinerario).joinedload(models.Itinerario.linha),
        )
        .filter(models.Colaborador.id == colaborador_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    return item


@router.post("/colaboradores", response_model=schemas.ColaboradorOut, status_code=201)
def create_colaborador(data: schemas.ColaboradorCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    payload = data.model_dump()
    itinerary_fields = {
        "local_embarque": "local_embarque",
        "referencia": "referencia",
        "local_embarque_cep": "local_embarque_cep",
        "local_embarque_logradouro": "local_embarque_logradouro",
        "local_embarque_numero": "local_embarque_numero",
        "local_embarque_complemento": "local_embarque_complemento",
        "local_embarque_bairro": "local_embarque_bairro",
        "local_embarque_cidade": "local_embarque_cidade",
        "local_embarque_estado": "local_embarque_estado",
        "local_embarque_latitude": "latitude",
        "local_embarque_longitude": "longitude",
    }
    itinerary_values = {
        model_field: payload.pop(api_field, None)
        for api_field, model_field in itinerary_fields.items()
    }
    payload["cpf"] = _digits_only(payload.get("cpf"))
    payload["matricula"] = _normalize_matricula(payload.get("matricula"))

    item = models.Colaborador(**payload)
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "colaborador_create", f"colaboradores:{item.id}", None, item)

    if any(value is not None and value != "" for value in itinerary_values.values()):
        db.add(models.Itinerario(colaborador_id=item.id, **itinerary_values))

    db.commit()
    db.refresh(item)
    return db.query(models.Colaborador).options(
        joinedload(models.Colaborador.departamento),
        joinedload(models.Colaborador.turno),
        joinedload(models.Colaborador.centro_custo_rel),
        joinedload(models.Colaborador.itinerario),
    ).filter(models.Colaborador.id == item.id).first()


@router.put("/colaboradores/{colaborador_id}", response_model=schemas.ColaboradorOut)
def update_colaborador(colaborador_id: int, data: schemas.ColaboradorUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Colaborador).options(
        joinedload(models.Colaborador.itinerario).joinedload(models.Itinerario.linha),
        joinedload(models.Colaborador.turno),
    ).filter(models.Colaborador.id == colaborador_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    before_snapshot = _snapshot_model(item)
    raw_changes = data.model_dump(exclude_unset=True)
    itinerary_fields = {
        "local_embarque": "local_embarque",
        "referencia": "referencia",
        "local_embarque_cep": "local_embarque_cep",
        "local_embarque_logradouro": "local_embarque_logradouro",
        "local_embarque_numero": "local_embarque_numero",
        "local_embarque_complemento": "local_embarque_complemento",
        "local_embarque_bairro": "local_embarque_bairro",
        "local_embarque_cidade": "local_embarque_cidade",
        "local_embarque_estado": "local_embarque_estado",
        "local_embarque_latitude": "latitude",
        "local_embarque_longitude": "longitude",
    }
    itinerary_changes = {
        model_field: raw_changes[api_field]
        for api_field, model_field in itinerary_fields.items()
        if api_field in raw_changes
    }
    changes = {k: v for k, v in raw_changes.items() if k not in itinerary_fields}
    offboarding_type = changes.pop("offboarding_type", None)
    if "cpf" in changes:
        changes["cpf"] = _digits_only(changes.get("cpf"))
    if "matricula" in changes:
        changes["matricula"] = _normalize_matricula(changes.get("matricula"))
    was_ativo = item.ativo
    was_fretado = item.usa_fretado
    auto_actions = []

    for key, val in changes.items():
        setattr(item, key, val)

    residential_address_fields = {
        "endereco", "endereco_cep", "endereco_logradouro", "endereco_numero",
        "endereco_complemento", "endereco_bairro", "endereco_cidade", "endereco_estado",
    }
    residential_detail_fields = residential_address_fields - {"endereco"}
    if "endereco" in changes and not residential_detail_fields.intersection(changes):
        for key in residential_detail_fields:
            setattr(item, key, None)
    if residential_address_fields.intersection(changes) and not {"latitude", "longitude"}.issubset(changes):
        item.latitude = None
        item.longitude = None
    if {"latitude", "longitude"}.intersection(changes) or residential_address_fields.intersection(changes):
        item.geocodificado_em = None

    # Desligado ou Exclusão: ativo true → false
    if was_ativo and changes.get("ativo") is False:
        if offboarding_type == "exclusao":
            if item.usa_fretado:
                item.usa_fretado = False
                exc = _auto_create_exclusao(item, db)
                _audit_operation(db, current_user, "exclusao_create", f"exclusoes:{exc.id}", None, _snapshot_model(exc))
                auto_actions.append("exclusao_criada")
        else:
            desl = _auto_create_desligado(item, db)
            _audit_operation(db, current_user, "desligado_create", f"desligados:{desl.id}", None, _snapshot_model(desl))
            auto_actions.append("desligado_criado")
            if item.usa_fretado:
                item.usa_fretado = False
                exc = _auto_create_exclusao(item, db)
                _audit_operation(db, current_user, "exclusao_create", f"exclusoes:{exc.id}", None, _snapshot_model(exc))
                auto_actions.append("exclusao_criada")

    # Exclusão: usa_fretado true → false (and not already handled by desligamento)
    elif was_fretado and changes.get("usa_fretado") is False and "exclusao_criada" not in auto_actions:
        exc = _auto_create_exclusao(item, db)
        _audit_operation(db, current_user, "exclusao_create", f"exclusoes:{exc.id}", None, _snapshot_model(exc))
        auto_actions.append("exclusao_criada")

    if itinerary_changes:
        boarding_address_fields = {
            "local_embarque", "local_embarque_cep", "local_embarque_logradouro",
            "local_embarque_numero", "local_embarque_complemento", "local_embarque_bairro",
            "local_embarque_cidade", "local_embarque_estado",
        }
        boarding_detail_fields = boarding_address_fields - {"local_embarque"}
        if "local_embarque" in itinerary_changes and not boarding_detail_fields.intersection(itinerary_changes):
            for key in boarding_detail_fields:
                itinerary_changes[key] = None
        if (
            boarding_address_fields.intersection(itinerary_changes)
            and not {"latitude", "longitude"}.issubset(itinerary_changes)
        ):
            itinerary_changes["latitude"] = None
            itinerary_changes["longitude"] = None
        if {"latitude", "longitude"}.intersection(itinerary_changes) or boarding_address_fields.intersection(itinerary_changes):
            itinerary_changes["geocodificado_em"] = None
        if not item.itinerario:
            itinerary_values = {
                key: value for key, value in itinerary_changes.items()
                if value is not None and value != ""
            }
            if itinerary_values:
                item.itinerario = models.Itinerario(**itinerary_values)
        else:
            for key, value in itinerary_changes.items():
                setattr(item.itinerario, key, value)

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "colaborador_update", f"colaboradores:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    result = db.query(models.Colaborador).options(
        joinedload(models.Colaborador.departamento),
        joinedload(models.Colaborador.turno),
        joinedload(models.Colaborador.centro_custo_rel),
        joinedload(models.Colaborador.itinerario),
    ).filter(models.Colaborador.id == item.id).first()
    return result


@router.delete("/colaboradores/{colaborador_id}")

def delete_colaborador(colaborador_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Colaborador).filter(models.Colaborador.id == colaborador_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "colaborador_delete", f"colaboradores:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ TROCAS DE ENDEREÇO ============


@router.get("/trocas-endereco", response_model=list[schemas.TrocaEnderecoOut])
def list_trocas_endereco(
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_operations),
):
    q = db.query(models.TrocaEndereco).options(joinedload(models.TrocaEndereco.colaborador))
    if status:
        q = q.filter(models.TrocaEndereco.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.TrocaEndereco.colaborador.has(models.Colaborador.nome.ilike(term)),
            models.TrocaEndereco.colaborador.has(models.Colaborador.matricula.ilike(term)),
            models.TrocaEndereco.endereco_novo.ilike(term),
            models.TrocaEndereco.local_embarque_novo.ilike(term),
            models.TrocaEndereco.referencia_nova.ilike(term),
        ))
    return q.order_by(models.TrocaEndereco.a_partir_de.desc()).all()


@router.patch("/trocas-endereco/{id}/status")
def update_troca_endereco_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaEndereco).options(
        joinedload(models.TrocaEndereco.colaborador)
    ).filter(models.TrocaEndereco.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    item.status = status

    # When processed, update the colaborador's data
    if status == models.StatusEvento.PROCESSADO and item.colaborador:
        colab = item.colaborador
        if item.endereco_novo:
            colab.endereco = item.endereco_novo
        # Update itinerário
        it = colab.itinerario
        if it:
            if item.local_embarque_novo:
                it.local_embarque = item.local_embarque_novo
            if item.referencia_nova:
                it.referencia = item.referencia_nova
            if item.horario_novo:
                it.horario = item.horario_novo
            if item.linha_nova:
                it.linha_id = db.query(models.Linha.id).filter(models.Linha.numero == item.linha_nova).scalar()
        # Update turno if changed
        if item.turno_novo and item.turno_novo != (item.turno_atual or ''):
            turno = db.query(models.Turno).filter(models.Turno.codigo == item.turno_novo).first()
            if turno:
                colab.turno_id = turno.id

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "troca_endereco_update", f"trocas_endereco:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    return {"ok": True}


@router.post("/trocas-endereco", response_model=schemas.TrocaEnderecoOut, status_code=201)
def create_troca_endereco(data: schemas.TrocaEnderecoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    d = data.model_dump()
    d.setdefault("status", models.StatusEvento.PENDENTE)
    d["horario_novo"] = parse_time(d.get("horario_novo"))
    item = models.TrocaEndereco(**d)
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "troca_endereco_create", f"trocas_endereco:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return db.query(models.TrocaEndereco).options(joinedload(models.TrocaEndereco.colaborador)).filter(models.TrocaEndereco.id == item.id).first()


@router.put("/trocas-endereco/{id}", response_model=schemas.TrocaEnderecoOut)
def update_troca_endereco(id: int, data: schemas.TrocaEnderecoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaEndereco).filter(models.TrocaEndereco.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        if key == "horario_novo":
            val = parse_time(val)
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "troca_endereco_update", f"trocas_endereco:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return db.query(models.TrocaEndereco).options(joinedload(models.TrocaEndereco.colaborador)).filter(models.TrocaEndereco.id == item.id).first()


@router.delete("/trocas-endereco/{id}")
def delete_troca_endereco(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaEndereco).filter(models.TrocaEndereco.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "troca_endereco_delete", f"trocas_endereco:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ TROCAS DE TURNO ============


@router.get("/trocas-turno", response_model=list[schemas.TrocaTurnoOut])
def list_trocas_turno(
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_operations),
):
    q = db.query(models.TrocaTurno).options(joinedload(models.TrocaTurno.colaborador))
    if status:
        q = q.filter(models.TrocaTurno.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.TrocaTurno.colaborador.has(models.Colaborador.nome.ilike(term)),
            models.TrocaTurno.colaborador.has(models.Colaborador.matricula.ilike(term)),
            models.TrocaTurno.turno_atual.ilike(term),
            models.TrocaTurno.turno_novo.ilike(term),
        ))
    return q.order_by(models.TrocaTurno.a_partir_de.desc()).all()


@router.patch("/trocas-turno/{id}/status")
def update_troca_turno_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaTurno).options(
        joinedload(models.TrocaTurno.colaborador)
    ).filter(models.TrocaTurno.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    item.status = status

    # When processed, update the colaborador's turno
    if status == models.StatusEvento.PROCESSADO and item.colaborador:
        colab = item.colaborador
        if item.turno_novo:
            turno = db.query(models.Turno).filter(models.Turno.codigo == item.turno_novo).first()
            if turno:
                colab.turno_id = turno.id
        if item.endereco:
            colab.endereco = item.endereco
        # Update itinerário
        it = colab.itinerario
        if it:
            if item.local_embarque:
                it.local_embarque = item.local_embarque
            if item.referencia:
                it.referencia = item.referencia
            if item.horario:
                it.horario = item.horario
            if item.linha:
                it.linha_id = db.query(models.Linha.id).filter(models.Linha.numero == item.linha).scalar()

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "troca_turno_update", f"trocas_turno:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    return {"ok": True}


@router.post("/trocas-turno", response_model=schemas.TrocaTurnoOut, status_code=201)
def create_troca_turno(data: schemas.TrocaTurnoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    d = data.model_dump()
    d.setdefault("status", models.StatusEvento.PENDENTE)
    d["horario"] = parse_time(d.get("horario"))
    item = models.TrocaTurno(**d)
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "troca_turno_create", f"trocas_turno:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return db.query(models.TrocaTurno).options(joinedload(models.TrocaTurno.colaborador)).filter(models.TrocaTurno.id == item.id).first()


@router.put("/trocas-turno/{id}", response_model=schemas.TrocaTurnoOut)
def update_troca_turno(id: int, data: schemas.TrocaTurnoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaTurno).filter(models.TrocaTurno.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        if key == "horario":
            val = parse_time(val)
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "troca_turno_update", f"trocas_turno:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return db.query(models.TrocaTurno).options(joinedload(models.TrocaTurno.colaborador)).filter(models.TrocaTurno.id == item.id).first()


@router.delete("/trocas-turno/{id}")
def delete_troca_turno(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.TrocaTurno).filter(models.TrocaTurno.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "troca_turno_delete", f"trocas_turno:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ INCLUSÕES ============

@router.get("/inclusoes", response_model=list[schemas.InclusaoOut])
def list_inclusoes(status: Optional[str] = None, search: Optional[str] = None, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    q = db.query(models.Inclusao).options(joinedload(models.Inclusao.colaborador))
    if status:
        q = q.filter(models.Inclusao.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Inclusao.nome.ilike(term),
            models.Inclusao.matricula_raw.ilike(term),
        ))
    return q.order_by(models.Inclusao.a_partir_de.desc()).all()


@router.patch("/inclusoes/{id}/status")
def update_inclusao_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Inclusao).filter(models.Inclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    item.status = status

    # When processed, update/create colaborador with usa_fretado = true
    if status == models.StatusEvento.PROCESSADO:
        colab = None
        if item.colaborador_id:
            colab = db.query(models.Colaborador).filter(models.Colaborador.id == item.colaborador_id).first()
        elif item.matricula_raw:
            colab = db.query(models.Colaborador).filter(models.Colaborador.matricula == item.matricula_raw).first()
        if colab:
            colab.usa_fretado = True
            colab.ativo = True
            if item.endereco:
                colab.endereco = item.endereco
            if item.turno:
                turno = db.query(models.Turno).filter(models.Turno.codigo == item.turno).first()
                if turno:
                    colab.turno_id = turno.id

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "inclusao_update", f"inclusoes:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    return {"ok": True}


@router.post("/inclusoes", response_model=schemas.InclusaoOut, status_code=201)
def create_inclusao(data: schemas.InclusaoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = models.Inclusao(**data.model_dump())
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "inclusao_create", f"inclusoes:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/inclusoes/{id}", response_model=schemas.InclusaoOut)
def update_inclusao(id: int, data: schemas.InclusaoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Inclusao).filter(models.Inclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "inclusao_update", f"inclusoes:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/inclusoes/{id}")
def delete_inclusao(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Inclusao).filter(models.Inclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "inclusao_delete", f"inclusoes:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ EXCLUSÕES ============

@router.get("/exclusoes", response_model=list[schemas.ExclusaoOut])
def list_exclusoes(status: Optional[str] = None, search: Optional[str] = None, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    q = db.query(models.Exclusao).options(joinedload(models.Exclusao.colaborador))
    if status:
        q = q.filter(models.Exclusao.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Exclusao.nome.ilike(term),
            models.Exclusao.matricula_raw.ilike(term),
        ))
    return q.order_by(models.Exclusao.data_exclusao.desc()).all()


@router.patch("/exclusoes/{id}/status")
def update_exclusao_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Exclusao).filter(models.Exclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    item.status = status

    # When processed, set colaborador usa_fretado = false
    if status == models.StatusEvento.PROCESSADO:
        colab = None
        if item.colaborador_id:
            colab = db.query(models.Colaborador).filter(models.Colaborador.id == item.colaborador_id).first()
        elif item.matricula_raw:
            colab = db.query(models.Colaborador).filter(models.Colaborador.matricula == item.matricula_raw).first()
        if colab:
            colab.usa_fretado = False

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "exclusao_update", f"exclusoes:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    return {"ok": True}


@router.post("/exclusoes", response_model=schemas.ExclusaoOut, status_code=201)
def create_exclusao(data: schemas.ExclusaoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    d = data.model_dump()
    d["horario"] = parse_time(d.get("horario"))
    item = models.Exclusao(**d)
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "exclusao_create", f"exclusoes:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/exclusoes/{id}", response_model=schemas.ExclusaoOut)
def update_exclusao(id: int, data: schemas.ExclusaoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Exclusao).filter(models.Exclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        if key == "horario":
            val = parse_time(val)
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "exclusao_update", f"exclusoes:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/exclusoes/{id}")
def delete_exclusao(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Exclusao).filter(models.Exclusao.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "exclusao_delete", f"exclusoes:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ DESLIGADOS ============

@router.get("/desligados", response_model=list[schemas.DesligadoOut])
def list_desligados(status: Optional[schemas.StatusEvento] = None, search: Optional[str] = None, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    q = db.query(models.Desligado).options(joinedload(models.Desligado.colaborador))
    if status:
        q = q.filter(models.Desligado.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Desligado.nome.ilike(term),
            models.Desligado.matricula_raw.ilike(term),
        ))
    return q.order_by(models.Desligado.data_desligamento.desc()).all()


@router.post("/desligados", response_model=schemas.DesligadoOut, status_code=201)
def create_desligado(data: schemas.DesligadoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = models.Desligado(**data.model_dump())
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "desligado_create", f"desligados:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/desligados/{id}", response_model=schemas.DesligadoOut)
def update_desligado(id: int, data: schemas.DesligadoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Desligado).filter(models.Desligado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "desligado_update", f"desligados:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/desligados/{id}/status")
def update_desligado_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Desligado).options(joinedload(models.Desligado.colaborador)).filter(models.Desligado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")

    before_snapshot = _snapshot_model(item)
    collaborator_before = None
    if status == models.StatusEvento.PROCESSADO and item.colaborador:
        collaborator_before = _snapshot_model(item.colaborador)
        if item.colaborador.ativo:
            item.colaborador.ativo = False
        if item.colaborador.usa_fretado:
            item.colaborador.usa_fretado = False

    item.status = status
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "desligado_update", f"desligados:{item.id}", before_snapshot, after_snapshot)

    if collaborator_before is not None:
        _audit_operation(db, current_user, "colaborador_update", f"colaboradores:{item.colaborador.id}", collaborator_before, _snapshot_model(item.colaborador))

    db.commit()
    db.refresh(item)
    return item


@router.delete("/desligados/{id}")
def delete_desligado(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.Desligado).filter(models.Desligado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "desligado_delete", f"desligados:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ CANCELAMENTOS FRETADO ============

@router.get("/cancelamentos-fretado", response_model=list[schemas.CancelamentoFretadoOut])
def list_cancelamentos_fretado(status: Optional[schemas.StatusEvento] = None, search: Optional[str] = None, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    q = db.query(models.CancelamentoFretado)
    if status:
        if status == schemas.StatusEvento.PENDENTE:
            q = q.filter(or_(
                models.CancelamentoFretado.status == status,
                models.CancelamentoFretado.status.is_(None),
            ))
        else:
            q = q.filter(models.CancelamentoFretado.status == status)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.CancelamentoFretado.nome.ilike(term),
            models.CancelamentoFretado.matricula_raw.ilike(term),
        ))
    return q.order_by(models.CancelamentoFretado.data_exclusao.desc()).all()


@router.patch("/cancelamentos-fretado/{id}/status")
def update_cancelamento_fretado_status(id: int, status: schemas.StatusEvento, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.CancelamentoFretado).options(joinedload(models.CancelamentoFretado.colaborador)).filter(models.CancelamentoFretado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    item.status = status

    if status == models.StatusEvento.PROCESSADO:
        colab = None
        if item.colaborador_id:
            colab = db.query(models.Colaborador).filter(models.Colaborador.id == item.colaborador_id).first()
        elif item.matricula_raw:
            colab = db.query(models.Colaborador).filter(models.Colaborador.matricula == item.matricula_raw).first()
        if colab:
            colab.usa_fretado = False

    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "cancelamento_fretado_update", f"cancelamentos_fretado:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    return {"ok": True}


@router.post("/cancelamentos-fretado", response_model=schemas.CancelamentoFretadoOut, status_code=201)
def create_cancelamento_fretado(data: schemas.CancelamentoFretadoCreate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    d = data.model_dump()
    d["horario"] = parse_time(d.get("horario"))
    item = models.CancelamentoFretado(**d)
    db.add(item)
    db.flush()
    _audit_operation(db, current_user, "cancelamento_fretado_create", f"cancelamentos_fretado:{item.id}", None, item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/cancelamentos-fretado/{id}", response_model=schemas.CancelamentoFretadoOut)
def update_cancelamento_fretado(id: int, data: schemas.CancelamentoFretadoUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.CancelamentoFretado).filter(models.CancelamentoFretado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    for key, val in data.model_dump(exclude_unset=True).items():
        if key == "horario":
            val = parse_time(val)
        setattr(item, key, val)
    after_snapshot = _snapshot_model(item)
    _audit_operation(db, current_user, "cancelamento_fretado_update", f"cancelamentos_fretado:{item.id}", before_snapshot, after_snapshot)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/cancelamentos-fretado/{id}")
def delete_cancelamento_fretado(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(require_operations)):
    item = db.query(models.CancelamentoFretado).filter(models.CancelamentoFretado.id == id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    before_snapshot = _snapshot_model(item)
    db.delete(item)
    _audit_operation(db, current_user, "cancelamento_fretado_delete", f"cancelamentos_fretado:{item.id}", before_snapshot, None)
    db.commit()
    return {"ok": True}


# ============ CHAMADOS COLABORADOR ============

@router.get("/colaborador/chamados", response_model=list[schemas.ChamadoOut])
def list_chamados_colaborador(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    raise HTTPException(status_code=403, detail="Acesso permitido somente para admin")


@router.post("/colaborador/chamados", response_model=schemas.ChamadoOut, status_code=201)
def create_chamado_colaborador(
    data: schemas.ChamadoCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    raise HTTPException(status_code=403, detail="Acesso permitido somente para admin")


# ============ LOOKUP TABLES ============

# ============ CENTROS DE CUSTO ============

@router.get("/centros-custo", response_model=list[schemas.CentroCustoOut])
def list_centros_custo(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    return db.query(models.CentroCusto).order_by(models.CentroCusto.codigo).all()


@router.post("/centros-custo", response_model=schemas.CentroCustoOut, status_code=201)
def create_centro_custo(data: schemas.CentroCustoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    existing = db.query(models.CentroCusto).filter(models.CentroCusto.codigo == data.codigo.strip()).first()
    if existing:
        return existing
    cc = models.CentroCusto(codigo=data.codigo.strip())
    db.add(cc)
    db.commit()
    db.refresh(cc)
    return cc


@router.put("/centros-custo/{cc_id}", response_model=schemas.CentroCustoOut)
def update_centro_custo(cc_id: int, data: schemas.CentroCustoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    cc = db.query(models.CentroCusto).get(cc_id)
    if not cc:
        raise HTTPException(404, "Centro de Custo não encontrado")
    cc.codigo = data.codigo.strip()
    db.commit()
    db.refresh(cc)
    return cc


@router.delete("/centros-custo/{cc_id}", status_code=204)
def delete_centro_custo(cc_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    cc = db.query(models.CentroCusto).get(cc_id)
    if not cc:
        raise HTTPException(404, "Centro de Custo não encontrado")
    if cc.colaboradores:
        raise HTTPException(400, "Centro de Custo em uso por colaboradores")
    db.delete(cc)
    db.commit()


# ============ DEPARTAMENTOS ============

@router.get("/departamentos", response_model=list[schemas.DepartamentoOut])
def list_departamentos(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    return db.query(models.Departamento).order_by(models.Departamento.nome).all()


@router.post("/departamentos", response_model=schemas.DepartamentoOut, status_code=201)
def create_departamento(data: schemas.DepartamentoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    existing = db.query(models.Departamento).filter(models.Departamento.nome == data.nome.strip()).first()
    if existing:
        return existing
    dep = models.Departamento(nome=data.nome.strip())
    db.add(dep)
    db.commit()
    db.refresh(dep)
    return dep


@router.put("/departamentos/{dep_id}", response_model=schemas.DepartamentoOut)
def update_departamento(dep_id: int, data: schemas.DepartamentoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    dep = db.query(models.Departamento).get(dep_id)
    if not dep:
        raise HTTPException(404, "Departamento não encontrado")
    dep.nome = data.nome.strip()
    db.commit()
    db.refresh(dep)
    return dep


@router.delete("/departamentos/{dep_id}", status_code=204)
def delete_departamento(dep_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    dep = db.query(models.Departamento).get(dep_id)
    if not dep:
        raise HTTPException(404, "Departamento não encontrado")
    if dep.colaboradores:
        raise HTTPException(400, "Departamento em uso por colaboradores")
    db.delete(dep)
    db.commit()


# ============ TURNOS ============

@router.get("/turnos", response_model=list[schemas.TurnoOut])
def list_turnos(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    return db.query(models.Turno).order_by(models.Turno.codigo).all()


@router.post("/turnos", response_model=schemas.TurnoOut, status_code=201)
def create_turno(data: schemas.TurnoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    existing = db.query(models.Turno).filter(models.Turno.codigo == data.codigo.strip()).first()
    if existing:
        return existing
    turno = models.Turno(codigo=data.codigo.strip(), descricao=data.descricao)
    db.add(turno)
    db.commit()
    db.refresh(turno)
    return turno


@router.put("/turnos/{turno_id}", response_model=schemas.TurnoOut)
def update_turno(turno_id: int, data: schemas.TurnoBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    turno = db.query(models.Turno).get(turno_id)
    if not turno:
        raise HTTPException(404, "Turno não encontrado")
    turno.codigo = data.codigo.strip()
    turno.descricao = data.descricao
    db.commit()
    db.refresh(turno)
    return turno


@router.delete("/turnos/{turno_id}", status_code=204)
def delete_turno(turno_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    turno = db.query(models.Turno).get(turno_id)
    if not turno:
        raise HTTPException(404, "Turno não encontrado")
    if turno.colaboradores:
        raise HTTPException(400, "Turno em uso por colaboradores")
    db.delete(turno)
    db.commit()


# ============ LINHAS ============

@router.get("/linhas", response_model=list[schemas.LinhaOut])
def list_linhas(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    return db.query(models.Linha).order_by(models.Linha.numero).all()


@router.get("/linhas/ocupacao")
def linhas_ocupacao(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    linhas = db.query(models.Linha).order_by(models.Linha.numero).all()
    result = []
    for l in linhas:
        q = db.query(models.Colaborador).join(models.Itinerario, models.Colaborador.itinerario).filter(
            models.Itinerario.linha_id == l.id,
            models.Colaborador.ativo == True,
            models.Colaborador.usa_fretado == True,
        ).options(joinedload(models.Colaborador.turno))
        colaboradores = q.order_by(models.Colaborador.nome).all()
        count = len(colaboradores)
        preview_records = colaboradores[:10]
        preview_list = [{
            "id": c.id,
            "nome": c.nome,
            "matricula": c.matricula,
            "turno": c.turno.codigo if c.turno else None,
        } for c in preview_records]
        turno_counts = {}
        for c in colaboradores:
            turno_label = c.turno.codigo if c.turno else 'Sem turno'
            turno_counts[turno_label] = turno_counts.get(turno_label, 0) + 1
        result.append({
            "id": l.id,
            "numero": l.numero,
            "descricao": l.descricao,
            "tipo": l.tipo,
            "capacidade": l.capacidade,
            "ocupacao": count,
            "colaboradores": preview_list,
            "turno_counts": [
                {"turno": turno, "count": turno_counts[turno]}
                for turno in sorted(turno_counts)
            ],
        })
    return result


@router.get("/linhas/{linha_id}/colaboradores")
def linha_colaboradores(linha_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    q = db.query(models.Colaborador).join(models.Itinerario, models.Colaborador.itinerario).filter(
        models.Itinerario.linha_id == linha_id,
        models.Colaborador.ativo == True,
        models.Colaborador.usa_fretado == True,
    ).options(
        joinedload(models.Colaborador.turno),
        joinedload(models.Colaborador.departamento),
        joinedload(models.Colaborador.centro_custo_rel),
        joinedload(models.Colaborador.itinerario).joinedload(models.Itinerario.linha),
    )
    colaboradores = q.order_by(models.Colaborador.nome).all()
    return [
        {
            "id": c.id,
            "matricula": c.matricula,
            "nome": c.nome,
            "turno": c.turno.codigo if c.turno else None,
            "departamento": c.departamento.nome if c.departamento else None,
            "centro_custo": c.centro_custo_rel.codigo if c.centro_custo_rel else None,
            "endereco": c.endereco,
            "local_embarque": c.itinerario.local_embarque if c.itinerario else None,
            "referencia": c.itinerario.referencia if c.itinerario else None,
            "horario": c.itinerario.horario.strftime('%H:%M') if c.itinerario and c.itinerario.horario else None,
            "linha": c.itinerario.linha_id if c.itinerario else None,
            "linha_numero": c.itinerario.linha.numero if c.itinerario and c.itinerario.linha else None,
            "ativo": c.ativo,
            "usa_fretado": c.usa_fretado,
        }
        for c in colaboradores
    ]


@router.get("/linhas/{linha_id}", response_model=schemas.LinhaOut)
def get_linha(linha_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    linha = db.query(models.Linha).get(linha_id)
    if not linha:
        raise HTTPException(404, "Linha não encontrada")
    return linha


@router.post("/linhas", response_model=schemas.LinhaOut, status_code=201)
def create_linha(data: schemas.LinhaBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    existing = db.query(models.Linha).filter(models.Linha.numero == data.numero).first()
    if existing:
        return existing
    # apply safe defaults: only set capacidade default when not provided
    DEFAULT_CAP = {'onibus': 46, 'micro': 25, 'van': 15}
    cap = data.capacidade if data.capacidade is not None else DEFAULT_CAP.get((data.tipo or '').lower())
    linha = models.Linha(numero=data.numero, descricao=data.descricao, tipo=data.tipo, capacidade=cap)
    db.add(linha)
    db.commit()
    db.refresh(linha)
    return linha


@router.put("/linhas/{linha_id}", response_model=schemas.LinhaOut)
def update_linha(linha_id: int, data: schemas.LinhaBase, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    linha = db.query(models.Linha).get(linha_id)
    if not linha:
        raise HTTPException(404, "Linha não encontrada")
    linha.numero = data.numero
    linha.descricao = data.descricao
    linha.tipo = data.tipo
    linha.capacidade = data.capacidade
    db.commit()
    db.refresh(linha)
    return linha


@router.delete("/linhas/{linha_id}", status_code=204)
def delete_linha(linha_id: int, db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    linha = db.query(models.Linha).get(linha_id)
    if not linha:
        raise HTTPException(404, "Linha não encontrada")
    if linha.itinerarios:
        raise HTTPException(400, "Linha em uso por itinerários")
    db.delete(linha)
    db.commit()


@router.get("/linhas/sugestoes/capacidade")
def linhas_capacidade_sugestoes(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    """Return suggested capacidade per linha based on tipo (does not apply changes)."""
    DEFAULT_CAP = {'onibus': 46, 'micro': 25, 'van': 15}
    linhas = db.query(models.Linha).all()
    suggestions = []
    for l in linhas:
        tipo_key = (l.tipo or '').lower()
        suggested = DEFAULT_CAP.get(tipo_key)
        if suggested is None:
            continue
        if l.capacidade != suggested:
            suggestions.append({
                'id': l.id,
                'numero': l.numero,
                'tipo': l.tipo,
                'capacidade_atual': l.capacidade,
                'capacidade_sugerida': suggested,
            })
    return suggestions


@router.post("/linhas/sugestoes/apply_capacidade")
def apply_linhas_capacidade_sugestoes(db: Session = Depends(get_db), _: models.User = Depends(require_operations)):
    """Apply suggested capacidade defaults for linhas where tipo matches known defaults."""
    DEFAULT_CAP = {'onibus': 46, 'micro': 25, 'van': 15}
    linhas = db.query(models.Linha).all()
    changed = []
    for l in linhas:
        tipo_key = (l.tipo or '').lower()
        suggested = DEFAULT_CAP.get(tipo_key)
        if suggested is None:
            continue
        if l.capacidade != suggested:
            l.capacidade = suggested
            changed.append({'id': l.id, 'numero': l.numero, 'capacidade': suggested})
    db.commit()
    return {'updated': changed}
