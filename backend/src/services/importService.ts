import type { ActualSource } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { periodToDate } from "../lib/params";
import type { AuthUser } from "../middleware/auth";
import type { ImportRow, RowError } from "./importRows";

export { normalizeRows, normalizePeriod } from "./importRows";
export type { ImportRow, RowError } from "./importRows";

// Шалгагдсан мөрүүдийг мэдээллийн санд бичнэ (ажилтан, KPI, эрхийн шалгалттай)
export async function applyRows(
  rows: ImportRow[],
  ctx: { user: AuthUser | null; batchId: number; source: ActualSource },
): Promise<{ imported: number; errors: RowError[] }> {
  const errors: RowError[] = [];
  const [employees, kpis] = await Promise.all([
    prisma.employee.findMany({ where: { email: { in: [...new Set(rows.map((r) => r.email))] } } }),
    prisma.kpiDefinition.findMany({ where: { code: { in: [...new Set(rows.map((r) => r.kpiCode))] } } }),
  ]);
  const empBy = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  const kpiBy = new Map(kpis.map((k) => [k.code, k]));

  const ops = [];
  for (const r of rows) {
    const emp = empBy.get(r.email);
    const kpi = kpiBy.get(r.kpiCode);
    if (!emp) { errors.push({ row: r.rowNumber, message: `Ажилтан олдсонгүй: ${r.email}` }); continue; }
    if (!emp.isActive) { errors.push({ row: r.rowNumber, message: `Ажилтан идэвхгүй: ${r.email}` }); continue; }
    if (!kpi) { errors.push({ row: r.rowNumber, message: `KPI код олдсонгүй: ${r.kpiCode}` }); continue; }
    if (ctx.user && ctx.user.role === "MANAGER" && emp.managerId !== ctx.user.employeeId) {
      errors.push({ row: r.rowNumber, message: `Таны багийн ажилтан биш: ${r.email}` });
      continue;
    }
    const key = { employeeId_kpiId_period: { employeeId: emp.id, kpiId: kpi.id, period: periodToDate(r.period) } };
    ops.push(
      prisma.kpiActual.upsert({
        where: key,
        update: { actualValue: r.value, source: ctx.source, batchId: ctx.batchId },
        create: { employeeId: emp.id, kpiId: kpi.id, period: periodToDate(r.period), actualValue: r.value, source: ctx.source, batchId: ctx.batchId },
      }),
    );
  }
  if (ops.length > 0) await prisma.$transaction(ops);
  return { imported: ops.length, errors };
}
