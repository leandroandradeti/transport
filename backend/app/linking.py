import re
import unicodedata
from difflib import SequenceMatcher
from typing import Optional

from .models import Colaborador


def normalize_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()
    return text or None


def normalize_key(value: Optional[str]) -> Optional[str]:
    text = normalize_text(value)
    if text is None:
        return None
    return re.sub(r"\s+", "", text)


def normalize_matricula(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    upper = text.upper()
    if "CLT" in upper or "TEMPOR" in upper:
        return None
    digits = re.sub(r"\D", "", text)
    if not digits:
        return None
    try:
        return str(int(digits))
    except (ValueError, TypeError):
        return None


def name_similarity(left: Optional[str], right: Optional[str]) -> float:
    if not left or not right:
        return 0.0
    left_tokens = [token for token in left.split() if token]
    right_tokens = [token for token in right.split() if token]
    if not left_tokens or not right_tokens:
        return 0.0
    if left == right:
        return 1.0

    left_set = set(left_tokens)
    right_set = set(right_tokens)
    token_overlap = len(left_set & right_set) / max(len(left_set), len(right_set))

    if left_tokens[-1] and right_tokens[-1] and left_tokens[-1] == right_tokens[-1]:
        token_overlap = max(token_overlap, 0.8)

    ratio = SequenceMatcher(None, left, right).ratio()
    return max(token_overlap, ratio * 0.7 + token_overlap * 0.3)


def resolve_colaborador(db, matricula_raw: Optional[str], nome: Optional[str]) -> Optional[Colaborador]:
    matricula = normalize_matricula(matricula_raw)
    if matricula:
        for colab in db.query(Colaborador).all():
            if normalize_matricula(colab.matricula) == matricula:
                return colab

    normalized_name = normalize_text(nome)
    if normalized_name:
        best_match = None
        best_score = 0.0
        for colab in db.query(Colaborador).all():
            candidate_name = normalize_text(colab.nome)
            if not candidate_name:
                continue
            score = name_similarity(normalized_name, candidate_name)
            if score > best_score:
                best_score = score
                best_match = colab
        if best_match and best_score >= 0.8:
            return best_match

    return None
