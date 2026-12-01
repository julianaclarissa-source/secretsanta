from __future__ import annotations

import re
import secrets

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
# Brazil-focused phone: optional +55, digits
PHONE_RE = re.compile(r"^\+?55?\s*\d{2}\s*\d{8,9}$|^\d{10,11}$")


def normalize_phone(raw: str) -> str | None:
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 10 or len(digits) == 11:
        return "+55" + digits
    if digits.startswith("55") and len(digits) in (12, 13):
        return "+" + digits
    return None


def parse_invite_line(raw: str) -> dict:
    value = raw.strip()
    if not value:
        return {
            "raw": raw,
            "kind": "invalid",
            "normalized": None,
            "valid": False,
            "error": "vazio",
        }
    if "@" in value:
        email = value.lower()
        if EMAIL_RE.match(email):
            return {
                "raw": raw,
                "kind": "email",
                "normalized": email,
                "valid": True,
                "error": None,
            }
        return {
            "raw": raw,
            "kind": "email",
            "normalized": None,
            "valid": False,
            "error": "e-mail inválido",
        }

    phone = normalize_phone(value)
    if phone:
        return {
            "raw": raw,
            "kind": "phone",
            "normalized": phone,
            "valid": True,
            "error": None,
        }
    return {
        "raw": raw,
        "kind": "invalid",
        "normalized": None,
        "valid": False,
        "error": "nem e-mail nem telefone BR válido",
    }


def parse_invite_blob(raw_text: str) -> list[dict]:
    parts = re.split(r"[\n,;]+", raw_text)
    return [parse_invite_line(p) for p in parts if p.strip()]


def new_invite_token() -> str:
    return secrets.token_urlsafe(24)


def new_invite_code() -> str:
    return secrets.token_hex(4).upper()
