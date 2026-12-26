import json
from datetime import date, datetime, time
from enum import Enum
from typing import Any, Optional

from sqlalchemy.orm import Session

from . import models


def _to_jsonable(value: Any) -> Any:
    if value is None:
        return None

    if isinstance(value, (str, int, float, bool)):
        return value

    if isinstance(value, (datetime, date, time)):
        return value.isoformat()

    if isinstance(value, Enum):
        return value.value

    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for k, v in value.items():
            out[str(k)] = _to_jsonable(v)
        return out

    if isinstance(value, (list, tuple)):

        return [_to_jsonable(v) for v in value]

    return str(value)


def serialize_snapshot(payload: Any) -> Optional[dict[str, Any]]:
    if payload is None:
        return None
    return _to_jsonable(payload)



def make_audit_record(
    db: Session,
    user: Optional[models.User],
    operacao: str,
    registro_afetado: Optional[str],
    anterior: Any,
    novo: Any,
) -> models.AuditLog:
    anterior_json = json.dumps(serialize_snapshot(anterior) or {}, ensure_ascii=False)
    novo_json = json.dumps(serialize_snapshot(novo) or {}, ensure_ascii=False)

    log = models.AuditLog(
        operacao=operacao,
        usuario=(user.username if user else None),
        registro_afetado=registro_afetado,
        anterior_json=anterior_json,
        novo_json=novo_json,
    )
    db.add(log)
    return log

