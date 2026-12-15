import { randomBytes } from "node:crypto";

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return "+55" + digits;
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return "+" + digits;
  }
  return null;
}

export type InvitePasteRow = {
  raw: string;
  kind: "email" | "phone" | "invalid";
  normalized: string | null;
  valid: boolean;
  error: string | null;
};

export function parseInviteLine(raw: string): InvitePasteRow {
  const value = raw.trim();
  if (!value) {
    return { raw, kind: "invalid", normalized: null, valid: false, error: "vazio" };
  }
  if (value.includes("@")) {
    const email = value.toLowerCase();
    if (EMAIL_RE.test(email)) {
      return { raw, kind: "email", normalized: email, valid: true, error: null };
    }
    return {
      raw,
      kind: "email",
      normalized: null,
      valid: false,
      error: "e-mail inválido",
    };
  }
  const phone = normalizePhone(value);
  if (phone) {
    return { raw, kind: "phone", normalized: phone, valid: true, error: null };
  }
  return {
    raw,
    kind: "invalid",
    normalized: null,
    valid: false,
    error: "nem e-mail nem telefone BR válido",
  };
}

export function parseInviteBlob(rawText: string): InvitePasteRow[] {
  return rawText
    .split(/[\n,;]+/)
    .filter((p) => p.trim())
    .map(parseInviteLine);
}

export function newInviteToken(): string {
  return randomBytes(24).toString("base64url");
}

export function newInviteCode(): string {
  return randomBytes(4).toString("hex").toUpperCase();
}
