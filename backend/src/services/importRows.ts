import { badRequest } from "../lib/httpError";
import type { ParsedTable } from "./fileParser";

export interface ImportRow {
  rowNumber: number;
  email: string;
  kpiCode: string;
  period: string; // YYYY-MM
  value: number;
}
export interface RowError {
  row: number;
  message: string;
}

// Багануудын нэр: албан ёсны болон түгээмэл өөр нэрс
const ALIASES: Record<keyof Omit<ImportRow, "rowNumber">, string[]> = {
  email: ["employee_email", "email", "имэйл", "и-мэйл"],
  kpiCode: ["kpi_code", "kpi", "код", "kpi_код"],
  period: ["period", "сар", "хугацаа"],
  value: ["actual_value", "actual", "value", "бодит", "бодит_утга"],
};

export function findColumns(headers: string[]) {
  const found: Partial<Record<keyof typeof ALIASES, string>> = {};
  const missing: string[] = [];
  for (const [key, names] of Object.entries(ALIASES) as [keyof typeof ALIASES, string[]][]) {
    const h = headers.find((x) => names.includes(x));
    if (h) found[key] = h;
    else missing.push(names[0]);
  }
  return { found, missing };
}

// "2026-10", "2026-10-01", "2026/10", "2026.10" -> "2026-10"
export function normalizePeriod(raw: string): string | null {
  const m = raw.trim().match(/^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return `${m[1]}-${String(month).padStart(2, "0")}`;
}

// Цэвэр шалгалт: бүтцийн алдааг мөр бүрээр цуглуулна (мэдээллийн сан хэрэггүй)
export function normalizeRows(table: ParsedTable): { rows: ImportRow[]; errors: RowError[] } {
  const { found, missing } = findColumns(table.headers);
  if (missing.length > 0) {
    throw badRequest(`Дутуу багана: ${missing.join(", ")}. Загвар файлыг татаж ашиглана уу`);
  }

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();

  for (const r of table.rows) {
    const email = (r.data[found.email!] ?? "").trim().toLowerCase();
    const kpiCode = (r.data[found.kpiCode!] ?? "").trim().toUpperCase();
    const periodRaw = r.data[found.period!] ?? "";
    const valueRaw = (r.data[found.value!] ?? "").replace(/\s/g, "").replace(",", ".");

    if (!email) { errors.push({ row: r.rowNumber, message: "Имэйл хоосон байна" }); continue; }
    if (!kpiCode) { errors.push({ row: r.rowNumber, message: "KPI код хоосон байна" }); continue; }
    const period = normalizePeriod(periodRaw);
    if (!period) { errors.push({ row: r.rowNumber, message: `Сар буруу: '${periodRaw}' (YYYY-MM байх ёстой)` }); continue; }
    const value = Number(valueRaw);
    if (valueRaw === "" || !Number.isFinite(value)) { errors.push({ row: r.rowNumber, message: `Бодит утга тоо биш: '${valueRaw}'` }); continue; }
    if (value < 0) { errors.push({ row: r.rowNumber, message: "Бодит утга сөрөг байж болохгүй" }); continue; }

    const key = `${email}|${kpiCode}|${period}`;
    const prev = seen.get(key);
    if (prev) { errors.push({ row: r.rowNumber, message: `Давхардсан мөр (${prev}-р мөртэй адил)` }); continue; }
    seen.set(key, r.rowNumber);
    rows.push({ rowNumber: r.rowNumber, email, kpiCode, period, value });
  }
  return { rows, errors };
}

