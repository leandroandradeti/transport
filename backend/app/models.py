import json
from sqlalchemy import Column, Integer, String, Time, Date, ForeignKey, Boolean, DateTime, Float, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.types import TypeDecorator
from datetime import datetime
import enum

from .database import Base


class StatusEvento(str, enum.Enum):
    PENDENTE = "pendente"
    PROCESSADO = "processado"
    CANCELADO = "cancelado"


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    GESTOR = "gestor"
    OPERACAO = "operacao"
    ADMINISTRATIVO = "administrativo"
    USUARIO = "usuario"
    COLABORADOR = "colaborador"


class EnumType(TypeDecorator):
    impl = String(50)
    cache_ok = True

    def __init__(self, enum_class, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.enum_class = enum_class

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, enum.Enum):
            return value.value
        return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, self.enum_class):
            return value
        if isinstance(value, str):
            for member in self.enum_class:
                if value == member.value or value == member.name or value.endswith(f".{member.name}"):
                    return member
        return value


class PrioridadeChamado(str, enum.Enum):
    BAIXA = "baixa"
    MEDIA = "media"
    ALTA = "alta"
    CRITICA = "critica"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(300), nullable=False)
    role = Column(
        EnumType(UserRole),
        default=UserRole.ADMIN,
        nullable=False,
        index=True,
    )
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class CentroCusto(Base):
    __tablename__ = "centros_custo"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(20), unique=True, nullable=False, index=True)

    colaboradores = relationship("Colaborador", back_populates="centro_custo_rel")


class Departamento(Base):
    __tablename__ = "departamentos"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(100), unique=True, nullable=False, index=True)

    colaboradores = relationship("Colaborador", back_populates="departamento")


class Turno(Base):
    __tablename__ = "turnos"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(20), unique=True, nullable=False, index=True)
    descricao = Column(String(100))

    colaboradores = relationship("Colaborador", back_populates="turno")


class Linha(Base):
    __tablename__ = "linhas"

    id = Column(Integer, primary_key=True, index=True)
    numero = Column(Integer, unique=True, nullable=False, index=True)
    descricao = Column(String(200))
    tipo = Column(String(50))
    capacidade = Column(Integer)

    itinerarios = relationship("Itinerario", back_populates="linha")


class Colaborador(Base):
    __tablename__ = "colaboradores"

    id = Column(Integer, primary_key=True, index=True)
    matricula = Column(String(20), unique=True, nullable=True, index=True)
    nome = Column(String(200), nullable=False, index=True)
    centro_custo = Column(String(20))
    centro_custo_id = Column(Integer, ForeignKey("centros_custo.id"))
    departamento_id = Column(Integer, ForeignKey("departamentos.id"))
    turno_id = Column(Integer, ForeignKey("turnos.id"))
    endereco = Column(String(500))
    endereco_cep = Column(String(20))
    endereco_logradouro = Column(String(200))
    endereco_numero = Column(String(30))
    endereco_complemento = Column(String(100))
    endereco_bairro = Column(String(100))
    endereco_cidade = Column(String(100))
    endereco_estado = Column(String(2))
    latitude = Column(Float)
    longitude = Column(Float)
    geocodificado_em = Column(DateTime)
    cpf = Column(String(11), unique=True, index=True)
    data_nascimento = Column(Date)
    telefone = Column(String(20))
    ativo = Column(Boolean, default=True, index=True)
    usa_fretado = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    centro_custo_rel = relationship("CentroCusto", back_populates="colaboradores")
    departamento = relationship("Departamento", back_populates="colaboradores")
    turno = relationship("Turno", back_populates="colaboradores")
    itinerario = relationship("Itinerario", back_populates="colaborador", uselist=False)
    trocas_endereco = relationship("TrocaEndereco", back_populates="colaborador")
    trocas_turno = relationship("TrocaTurno", back_populates="colaborador")
    inclusoes = relationship("Inclusao", back_populates="colaborador")
    exclusoes = relationship("Exclusao", back_populates="colaborador")
    desligamento = relationship("Desligado", back_populates="colaborador", uselist=False)
    cancelamento_fretado = relationship("CancelamentoFretado", back_populates="colaborador", uselist=False)


class Itinerario(Base):
    __tablename__ = "itinerarios"
    __table_args__ = (UniqueConstraint("colaborador_id", name="uq_itinerarios_colaborador_id"),)

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), nullable=False, index=True)
    linha_id = Column(Integer, ForeignKey("linhas.id"))
    local_embarque = Column(String(500))
    local_embarque_cep = Column(String(20))
    local_embarque_logradouro = Column(String(200))
    local_embarque_numero = Column(String(30))
    local_embarque_complemento = Column(String(100))
    local_embarque_bairro = Column(String(100))
    local_embarque_cidade = Column(String(100))
    local_embarque_estado = Column(String(2))
    latitude = Column(Float)
    longitude = Column(Float)
    geocodificado_em = Column(DateTime)
    referencia = Column(String(500))
    horario = Column(Time)
    embarque = Column(String(200))
    embarque_user = Column(String(100))
    outros = Column(String(500))
    outros_user = Column(String(100))
    troca_turno_info = Column(String(200))
    troca_turno_user = Column(String(100))
    inclusao_info = Column(String(200))
    inclusao_user = Column(String(100))
    alteracao_endereco_info = Column(String(200))
    alteracao_endereco_user = Column(String(100))

    colaborador = relationship("Colaborador", back_populates="itinerario")
    linha = relationship("Linha", back_populates="itinerarios")


class TrocaEndereco(Base):
    __tablename__ = "trocas_endereco"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), nullable=True, index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200))
    endereco_novo = Column(String(500))
    local_embarque_novo = Column(String(500))
    referencia_nova = Column(String(500))
    horario_novo = Column(Time)
    linha_nova = Column(Integer)
    turno_atual = Column(String(20))
    turno_novo = Column(String(20))
    a_partir_de = Column(Date)
    user = Column(String(100))
    prioridade = Column(
        EnumType(PrioridadeChamado, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=PrioridadeChamado.MEDIA,
        index=True,
    )
    status = Column(
        EnumType(StatusEvento, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="trocas_endereco")


class TrocaTurno(Base):
    __tablename__ = "trocas_turno"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), nullable=True, index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200))
    endereco = Column(String(500))
    local_embarque = Column(String(500))
    referencia = Column(String(500))
    horario = Column(Time)
    linha = Column(Integer)
    turno_atual = Column(String(20))
    turno_novo = Column(String(20))
    a_partir_de = Column(Date)
    user = Column(String(100))
    prioridade = Column(
        EnumType(PrioridadeChamado, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=PrioridadeChamado.MEDIA,
        index=True,
    )
    status = Column(
        EnumType(StatusEvento, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="trocas_turno")


class Inclusao(Base):
    __tablename__ = "inclusoes"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200), nullable=False)
    setor = Column(String(100))
    endereco = Column(String(500))
    turno = Column(String(20))
    a_partir_de = Column(Date)
    user = Column(String(100))
    prioridade = Column(
        EnumType(PrioridadeChamado, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=PrioridadeChamado.MEDIA,
        index=True,
    )
    status = Column(
        EnumType(StatusEvento, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="inclusoes")


class Exclusao(Base):
    __tablename__ = "exclusoes"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200), nullable=False)
    local_embarque = Column(String(500))
    referencia = Column(String(500))
    horario = Column(Time)
    linha = Column(Integer)
    turno = Column(String(20))
    data_exclusao = Column(Date)
    user = Column(String(100))
    status = Column(
        EnumType(StatusEvento, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="exclusoes")


class Desligado(Base):
    __tablename__ = "desligados"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200), nullable=False)
    data_info = Column(String(200))
    data_desligamento = Column(Date)
    user = Column(String(100))
    status = Column(
        EnumType(StatusEvento, values_callable=lambda x: [e.value for e in x], native_enum=False),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="desligamento")


class CancelamentoFretado(Base):
    __tablename__ = "cancelamentos_fretado"

    id = Column(Integer, primary_key=True, index=True)
    colaborador_id = Column(Integer, ForeignKey("colaboradores.id"), index=True)
    matricula_raw = Column(String(20))
    nome = Column(String(200), nullable=False)
    departamento = Column(String(100))
    endereco = Column(String(500))
    local_embarque = Column(String(500))
    referencia = Column(String(500))
    horario = Column(Time)
    linha = Column(Integer)
    turno = Column(String(20))
    data_exclusao_info = Column(String(200))
    data_exclusao = Column(Date)
    user = Column(String(100))
    status = Column(
        EnumType(
            StatusEvento,
            values_callable=lambda x: [e.value for e in x],
            native_enum=False,
            validate_strings=False,
        ),
        default=StatusEvento.PENDENTE,
        index=True,
    )
    prioridade = Column(
        EnumType(
            PrioridadeChamado,
            values_callable=lambda x: [e.value for e in x],
            native_enum=False,
            validate_strings=False,
        ),
        default=PrioridadeChamado.MEDIA,
        index=True,
    )
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    colaborador = relationship("Colaborador", back_populates="cancelamento_fretado")


class AuditLog(Base):
    __tablename__ = "audit_log"

    id = Column(Integer, primary_key=True, index=True)

    operacao = Column(String(100), index=True, nullable=False)  # create/update/delete/status_*
    usuario = Column(String(100), index=True, nullable=True)
    registro_afetado = Column(String(200), index=True, nullable=True)  # ex: colaboradores:12

    # JSON serializado (SQLite string)
    anterior_json = Column(String, nullable=True)
    novo_json = Column(String, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    @property
    def anterior(self):
        if self.anterior_json:
            try:
                return json.loads(self.anterior_json)
            except Exception:
                return {"raw": self.anterior_json}
        return None

    @property
    def novo(self):
        if self.novo_json:
            try:
                return json.loads(self.novo_json)
            except Exception:
                return {"raw": self.novo_json}
        return None

