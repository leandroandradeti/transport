from pydantic import BaseModel, Field
from datetime import time, date, datetime
from typing import Optional, Literal, Any
from enum import Enum





class StatusEvento(str, Enum):
    PENDENTE = "pendente"
    PROCESSADO = "processado"
    CANCELADO = "cancelado"


class PrioridadeChamado(str, Enum):
    BAIXA = "baixa"
    MEDIA = "media"
    ALTA = "alta"
    CRITICA = "critica"


# --- CentroCusto ---
class CentroCustoBase(BaseModel):
    codigo: str

class CentroCustoOut(CentroCustoBase):
    id: int
    model_config = {"from_attributes": True}


# --- Departamento ---
class DepartamentoBase(BaseModel):
    nome: str

class DepartamentoOut(DepartamentoBase):
    id: int
    model_config = {"from_attributes": True}


# --- Turno ---
class TurnoBase(BaseModel):
    codigo: str
    descricao: Optional[str] = None

class TurnoOut(TurnoBase):
    id: int
    model_config = {"from_attributes": True}


# --- Linha ---
class LinhaBase(BaseModel):
    numero: int
    descricao: Optional[str] = None
    tipo: Optional[str] = None
    capacidade: Optional[int] = None

class LinhaOut(LinhaBase):
    id: int
    model_config = {"from_attributes": True}


# --- Colaborador ---
class ColaboradorBase(BaseModel):
    matricula: str
    nome: str
    centro_custo: Optional[str] = None
    centro_custo_id: Optional[int] = None
    departamento_id: Optional[int] = None
    turno_id: Optional[int] = None
    endereco: Optional[str] = None
    endereco_cep: Optional[str] = None
    endereco_logradouro: Optional[str] = None
    endereco_numero: Optional[str] = None
    endereco_complemento: Optional[str] = None
    endereco_bairro: Optional[str] = None
    endereco_cidade: Optional[str] = None
    endereco_estado: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    cpf: Optional[str] = None
    data_nascimento: Optional[date] = None
    telefone: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    ativo: bool = True
    usa_fretado: bool = True

class ColaboradorCreate(ColaboradorBase):
    local_embarque_cep: Optional[str] = None
    local_embarque_logradouro: Optional[str] = None
    local_embarque_numero: Optional[str] = None
    local_embarque_complemento: Optional[str] = None
    local_embarque_bairro: Optional[str] = None
    local_embarque_cidade: Optional[str] = None
    local_embarque_estado: Optional[str] = None
    local_embarque_latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    local_embarque_longitude: Optional[float] = Field(default=None, ge=-180, le=180)

class ColaboradorUpdate(BaseModel):
    matricula: Optional[str] = None
    nome: Optional[str] = None
    centro_custo: Optional[str] = None
    centro_custo_id: Optional[int] = None
    departamento_id: Optional[int] = None
    turno_id: Optional[int] = None
    endereco: Optional[str] = None
    endereco_cep: Optional[str] = None
    endereco_logradouro: Optional[str] = None
    endereco_numero: Optional[str] = None
    endereco_complemento: Optional[str] = None
    endereco_bairro: Optional[str] = None
    endereco_cidade: Optional[str] = None
    endereco_estado: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    cpf: Optional[str] = None
    data_nascimento: Optional[date] = None
    telefone: Optional[str] = None
    local_embarque: Optional[str] = None
    local_embarque_cep: Optional[str] = None
    local_embarque_logradouro: Optional[str] = None
    local_embarque_numero: Optional[str] = None
    local_embarque_complemento: Optional[str] = None
    local_embarque_bairro: Optional[str] = None
    local_embarque_cidade: Optional[str] = None
    local_embarque_estado: Optional[str] = None
    local_embarque_latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    local_embarque_longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    referencia: Optional[str] = None
    ativo: Optional[bool] = None
    usa_fretado: Optional[bool] = None
    offboarding_type: Optional[str] = None

class ColaboradorOut(ColaboradorBase):
    id: int
    geocodificado_em: Optional[datetime] = None
    centro_custo_rel: Optional[CentroCustoOut] = None
    departamento: Optional[DepartamentoOut] = None
    turno: Optional[TurnoOut] = None
    itinerario: Optional["ItinerarioOut"] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


# --- Itinerario ---
class ItinerarioOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    linha_id: Optional[int] = None
    linha: Optional[LinhaOut] = None
    local_embarque: Optional[str] = None
    local_embarque_cep: Optional[str] = None
    local_embarque_logradouro: Optional[str] = None
    local_embarque_numero: Optional[str] = None
    local_embarque_complemento: Optional[str] = None
    local_embarque_bairro: Optional[str] = None
    local_embarque_cidade: Optional[str] = None
    local_embarque_estado: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    geocodificado_em: Optional[datetime] = None
    referencia: Optional[str] = None
    horario: Optional[time] = None
    embarque: Optional[str] = None
    outros: Optional[str] = None
    model_config = {"from_attributes": True}


# --- TrocaEndereco ---
class TrocaEnderecoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco_novo: Optional[str] = None
    local_embarque_novo: Optional[str] = None
    referencia_nova: Optional[str] = None
    horario_novo: Optional[str] = None
    linha_nova: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: PrioridadeChamado = PrioridadeChamado.MEDIA
    status: StatusEvento = StatusEvento.PENDENTE

class TrocaEnderecoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco_novo: Optional[str] = None
    local_embarque_novo: Optional[str] = None
    referencia_nova: Optional[str] = None
    horario_novo: Optional[str] = None
    linha_nova: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = None
    status: Optional[StatusEvento] = None

class TrocaEnderecoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco_novo: Optional[str] = None
    local_embarque_novo: Optional[str] = None
    referencia_nova: Optional[str] = None
    horario_novo: Optional[time] = None
    linha_nova: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = PrioridadeChamado.MEDIA
    status: StatusEvento
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    colaborador: Optional[ColaboradorOut] = None
    model_config = {"from_attributes": True}


# --- TrocaTurno ---
class TrocaTurnoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: PrioridadeChamado = PrioridadeChamado.MEDIA
    status: StatusEvento = StatusEvento.PENDENTE

class TrocaTurnoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = None
    status: Optional[StatusEvento] = None

class TrocaTurnoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[time] = None
    linha: Optional[int] = None
    turno_atual: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = PrioridadeChamado.MEDIA
    status: StatusEvento
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    colaborador: Optional[ColaboradorOut] = None
    model_config = {"from_attributes": True}


# --- Inclusao ---
class InclusaoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    setor: Optional[str] = None
    endereco: Optional[str] = None
    turno: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: PrioridadeChamado = PrioridadeChamado.MEDIA
    status: StatusEvento = StatusEvento.PENDENTE

class InclusaoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    setor: Optional[str] = None
    endereco: Optional[str] = None
    turno: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = None
    status: Optional[StatusEvento] = None

class InclusaoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    setor: Optional[str] = None
    endereco: Optional[str] = None
    turno: Optional[str] = None
    a_partir_de: Optional[date] = None
    user: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = PrioridadeChamado.MEDIA
    status: StatusEvento
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    colaborador: Optional[ColaboradorOut] = None
    model_config = {"from_attributes": True}


# --- Exclusao ---
class ExclusaoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: StatusEvento = StatusEvento.PENDENTE

class ExclusaoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: Optional[StatusEvento] = None

class ExclusaoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[time] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: StatusEvento
    created_at: Optional[datetime] = None
    colaborador: Optional[ColaboradorOut] = None
    model_config = {"from_attributes": True}


# --- Desligado ---
class DesligadoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    data_info: Optional[str] = None
    data_desligamento: Optional[date] = None
    user: Optional[str] = None
    status: StatusEvento = StatusEvento.PENDENTE

class DesligadoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    data_info: Optional[str] = None
    data_desligamento: Optional[date] = None
    user: Optional[str] = None
    status: Optional[StatusEvento] = None

class DesligadoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    data_info: Optional[str] = None
    data_desligamento: Optional[date] = None
    user: Optional[str] = None
    status: StatusEvento
    created_at: Optional[datetime] = None
    colaborador: Optional[ColaboradorOut] = None
    model_config = {"from_attributes": True}


# --- CancelamentoFretado ---
class CancelamentoFretadoCreate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    departamento: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao_info: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: StatusEvento = StatusEvento.PENDENTE
    prioridade: PrioridadeChamado = PrioridadeChamado.MEDIA

class CancelamentoFretadoUpdate(BaseModel):
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: Optional[str] = None
    departamento: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[str] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao_info: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: Optional[StatusEvento] = None
    prioridade: Optional[PrioridadeChamado] = None

class CancelamentoFretadoOut(BaseModel):
    id: int
    colaborador_id: Optional[int] = None
    matricula_raw: Optional[str] = None
    nome: str
    departamento: Optional[str] = None
    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    horario: Optional[time] = None
    linha: Optional[int] = None
    turno: Optional[str] = None
    data_exclusao_info: Optional[str] = None
    data_exclusao: Optional[date] = None
    user: Optional[str] = None
    status: Optional[StatusEvento] = None
    prioridade: Optional[PrioridadeChamado] = PrioridadeChamado.MEDIA
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


# --- Dashboard ---
class DashboardStats(BaseModel):
    total_colaboradores: int
    colaboradores_ativos: int
    usando_fretado: int
    trocas_endereco_total: int
    trocas_endereco_pendentes: int
    trocas_turno_total: int
    trocas_turno_pendentes: int
    inclusoes_total: int
    inclusoes_pendentes: int
    exclusoes_total: int
    exclusoes_pendentes: int
    desligados_total: int
    cancelamentos_fretado: int
    total_pendencias: int


class PendenciaItem(BaseModel):
    tipo: str
    id: int
    matricula: Optional[str] = None
    nome: str
    descricao: str
    data_limite: Optional[date] = None
    status: str


class ChamadoCreate(BaseModel):
    tipo: Literal["troca_endereco", "troca_turno", "inclusao", "cancelamento_fretado"]
    prioridade: PrioridadeChamado = PrioridadeChamado.MEDIA

    endereco_novo: Optional[str] = None
    local_embarque_novo: Optional[str] = None
    referencia_nova: Optional[str] = None
    turno_novo: Optional[str] = None
    a_partir_de: Optional[date] = None

    endereco: Optional[str] = None
    local_embarque: Optional[str] = None
    referencia: Optional[str] = None
    turno: Optional[str] = None

    setor: Optional[str] = None
    observacao: Optional[str] = None


class ChamadoOut(BaseModel):
    id: int
    tipo: str
    prioridade: Optional[PrioridadeChamado] = None
    status: str
    descricao: str
    data_referencia: Optional[date] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class RelatorioGestorItem(BaseModel):
    tipo: str
    id: int
    colaborador_nome: Optional[str] = None
    matricula: Optional[str] = None
    cpf: Optional[str] = None
    departamento: Optional[str] = None
    prioridade: Optional[PrioridadeChamado] = None
    status: str
    data_referencia: Optional[date] = None


class RelatorioGestorOut(BaseModel):
    total: int
    pendentes: int
    processados: int
    cancelados: int
    por_tipo: dict[str, int]
    por_prioridade: dict[str, int]
    itens: list[RelatorioGestorItem]


# --- Auditoria ---
class AuditLogOut(BaseModel):
    id: int
    operacao: str
    usuario: str | None = None
    registro_afetado: str | None = None
    anterior: dict[str, Any] | None = None
    novo: dict[str, Any] | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class AuditLogListOut(BaseModel):
    total: int
    items: list[AuditLogOut]
    por_fluxo: dict[str, int] = {}

