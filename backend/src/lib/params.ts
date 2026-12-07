import type { Request } from "express";
import { z } from "zod";
import { badRequest } from "./httpError";

export function idParam(req: Request, name = "id"): number {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`'${name}' буруу байна`);
  return n;
}

// "2026-10" хэлбэрийн сар
export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Сар YYYY-MM хэлбэртэй байх ёстой");

// Сарын эхний өдөр (UTC), DATE баганад хадгална
export function periodToDate(period: string): Date {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Огноо YYYY-MM-DD хэлбэртэй байх ёстой");
export const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);

export function optionalInt(value: unknown): number | undefined {
  if (value === undefined || value === "") return undefined;
  const n = Number(value);
  if (!Number.isInteger(n)) throw badRequest("Тоон утга буруу байна");
  return n;
}
