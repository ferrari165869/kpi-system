import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { idParam, optionalInt, periodSchema, periodToDate } from "../lib/params";
import { audit } from "../lib/audit";
import { assertCanManage, assertEmployeeAccess, visibleEmployeeWhere } from "../lib/scope";
import { badRequest } from "../lib/httpError";
import { authenticate } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const actualsRouter = Router();
actualsRouter.use(authenticate);

const schema = z.object({
  employeeId: z.number().int().positive(),
  kpiId: z.number().int().positive(),
  period: periodSchema,
  actualValue: z.number().min(0, "Бодит утга сөрөг байж болохгүй"),
});

const fmt = <T extends { period: Date }>(r: T) => ({ ...r, period: r.period.toISOString().slice(0, 7) });

actualsRouter.get("/", h(async (req, res) => {
  const employeeId = optionalInt(req.query.employeeId);
  const period = typeof req.query.period === "string" ? periodSchema.parse(req.query.period) : undefined;
  if (employeeId) await assertEmployeeAccess(req.user!, employeeId);
  const rows = await prisma.kpiActual.findMany({
    where: {
      employee: employeeId ? undefined : visibleEmployeeWhere(req.user!),
      employeeId,
      period: period ? periodToDate(period) : undefined,
    },
    include: { kpi: { select: { code: true, name: true, unit: true } } },
    orderBy: [{ period: "asc" }, { employeeId: "asc" }, { kpiId: "asc" }],
  });
  res.json(rows.map(fmt));
}));

// Гараар оруулах (FR: бодит гүйцэтгэл оруулах). Импортыг Өдөр 5-д нэмнэ
actualsRouter.put("/", validateBody(schema), h(async (req, res) => {
  const { employeeId, kpiId, period, actualValue } = req.body as z.infer<typeof schema>;
  await assertCanManage(req.user!, employeeId);
  if (!(await prisma.kpiDefinition.findUnique({ where: { id: kpiId } }))) throw badRequest("KPI олдсонгүй");
  const key = { employeeId_kpiId_period: { employeeId, kpiId, period: periodToDate(period) } };
  const old = await prisma.kpiActual.findUnique({ where: key });
  const saved = await prisma.kpiActual.upsert({
    where: key,
    update: { actualValue, source: "MANUAL", batchId: null },
    create: { employeeId, kpiId, period: periodToDate(period), actualValue, source: "MANUAL" },
  });
  await audit(req.user!.userId, old ? "UPDATE" : "CREATE", "KpiActual", saved.id, old, saved);
  res.status(old ? 200 : 201).json(fmt(saved));
}));

actualsRouter.delete("/:id", h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.kpiActual.findUniqueOrThrow({ where: { id } });
  await assertCanManage(req.user!, old.employeeId);
  await prisma.kpiActual.delete({ where: { id } });
  await audit(req.user!.userId, "DELETE", "KpiActual", id, old);
  res.status(204).end();
}));
