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

export const targetsRouter = Router();
targetsRouter.use(authenticate);

const schema = z.object({
  employeeId: z.number().int().positive(),
  kpiId: z.number().int().positive(),
  period: periodSchema,
  targetValue: z.number().positive("Зорилт 0-ээс их байна"),
});

const fmt = <T extends { period: Date }>(r: T) => ({ ...r, period: r.period.toISOString().slice(0, 7) });

targetsRouter.get("/", h(async (req, res) => {
  const employeeId = optionalInt(req.query.employeeId);
  const period = typeof req.query.period === "string" ? periodSchema.parse(req.query.period) : undefined;
  if (employeeId) await assertEmployeeAccess(req.user!, employeeId);
  const rows = await prisma.target.findMany({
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

// Үүсгэх эсвэл шинэчлэх (ажилтан + KPI + сар давхардахгүй)
targetsRouter.put("/", validateBody(schema), h(async (req, res) => {
  const { employeeId, kpiId, period, targetValue } = req.body as z.infer<typeof schema>;
  await assertCanManage(req.user!, employeeId);
  if (!(await prisma.kpiDefinition.findUnique({ where: { id: kpiId } }))) throw badRequest("KPI олдсонгүй");
  const key = { employeeId_kpiId_period: { employeeId, kpiId, period: periodToDate(period) } };
  const old = await prisma.target.findUnique({ where: key });
  const saved = await prisma.target.upsert({
    where: key,
    update: { targetValue },
    create: { employeeId, kpiId, period: periodToDate(period), targetValue },
  });
  await audit(req.user!.userId, old ? "UPDATE" : "CREATE", "Target", saved.id, old, saved);
  res.status(old ? 200 : 201).json(fmt(saved));
}));

targetsRouter.delete("/:id", h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.target.findUniqueOrThrow({ where: { id } });
  await assertCanManage(req.user!, old.employeeId);
  await prisma.target.delete({ where: { id } });
  await audit(req.user!.userId, "DELETE", "Target", id, old);
  res.status(204).end();
}));
