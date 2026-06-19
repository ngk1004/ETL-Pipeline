import type { RawCustomer, TransformedCustomer } from "../types.js";

/** Normalize US phone numbers to E.164 (+1XXXXXXXXXX). */
export function formatPhone(raw: string | null): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (digits.length > 0) return `+${digits}`;
  return "";
}

/** Parse common date formats and return ISO 8601 (YYYY-MM-DD). */
export function standardizeDate(raw: string | null): string {
  if (!raw?.trim()) return "";

  const trimmed = raw.trim();

  // Already ISO: 2024-06-01 or 2024-06-01T12:00:00
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  // US format: MM/DD/YYYY
  const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    const [, m, d, y] = usMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  return "";
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function cleanString(value: string | null, fallback = ""): string {
  return (value ?? fallback).trim();
}

export function transformCustomer(raw: RawCustomer): TransformedCustomer | null {
  const email = normalizeEmail(raw.email);
  if (!email || !email.includes("@")) return null;

  return {
    sourceId: raw.id,
    email,
    firstName: cleanString(raw.first_name),
    lastName: cleanString(raw.last_name),
    phone: formatPhone(raw.phone),
    company: cleanString(raw.company),
    createdAt: standardizeDate(raw.created_at),
    updatedAt: standardizeDate(raw.updated_at),
  };
}

export function transformBatch(rows: RawCustomer[]): {
  valid: TransformedCustomer[];
  skipped: number;
  skippedIds: number[];
} {
  const valid: TransformedCustomer[] = [];
  const skippedIds: number[] = [];

  for (const row of rows) {
    const transformed = transformCustomer(row);
    if (transformed) {
      valid.push(transformed);
    } else {
      skippedIds.push(row.id);
    }
  }

  return { valid, skipped: skippedIds.length, skippedIds };
}
