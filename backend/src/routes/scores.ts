import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { optionalInt, periodSchema, periodToDate } from "../lib/params";
import { audit } from "../lib/audit";
import { assertCanManage, assertEmployeeAccess, visibleEmployeeWhere } from "../lib/scope";
import { calculateEmployeeScore } from "../services/scoreService";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const scoresRouter = Router();
scoresRouter.use(authenticate);

const calcSchema = z.object({
  period: periodSchema,
  employeeId: z.number().int().positive().optional(),
});

const fmt = <T extends { period: Date }>(r: T) => ({ ...r, period: r.period.toISOString().slice(0, 7) });

// Оноо тооцоолох: ADMIN (бүгд эсвэл нэг ажилтан), MANAGER (өөрийн баг)
scoresRouter.post("/calculate", requireRole("ADMIN", "MANAGER"), validateBody(calcSchema), h(async (req, res) => {
  const { period, employeeId } = req.body as z.infer<typeof calcSchema>;
  const periodDate = periodToDate(period);

  let ids: number[];
  if (employeeId) {
    await assertCanManage(req.user!, employeeId);
    ids = [employeeId];
  } else {
    const emps = await prisma.employee.findMany({
      where: { isActive: true, ...(req.user!.role === "MANAGER" ? { managerId: req.user!.employeeId } : {}) },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    ids = emps.map((e) => e.id);
  }

  const results = [];
  for (const id of ids) results.push(await calculateEmployeeScore(id, periodDate));

  await audit(req.user!.userId, "CREATE", "PerformanceScore", undefined, null, {
    period,
    calculated: results.filter((r) => r.status === "CALCULATED").length,
    total: results.length,
  });
  res.json({
    period,
    calculated: results.filter((r) => r.status === "CALCULATED").length,
    skipped: results.filter((r) => r.status !== "CALCULATED").length,
    results,
  });
}));

// Оноонуудын жагсаалт (эрхийн хүрээнд)
scoresRouter.get("/", h(async (req, res) => {
  const employeeId = optionalInt(req.query.employeeId);
  const period = typeof req.query.period === "string" ? periodSchema.parse(req.query.period) : undefined;
  if (employeeId) await assertEmployeeAccess(req.user!, employeeId);
  const rows = await prisma.performanceScore.findMany({
    where: {
      employee: employeeId ? undefined : visibleEmployeeWhere(req.user!),
      employeeId,
      period: period ? periodToDate(period) : undefined,
    },
    include: {
      employee: { select: { id: true, fullName: true, department: { select: { name: true } }, position: { select: { name: true } } } },
      level: { select: { id: true, name: true } },
    },
    orderBy: [{ period: "asc" }, { totalScore: "desc" }],
  });
  res.json(rows.map(fmt));
}));

// Тайлан: сарын бүх оноо, задаргаатай нь нэг дор (эрхийн хүрээнд)
scoresRouter.get("/report", h(async (req, res) => {
  const period = periodSchema.parse(req.query.period);
  const rows = await prisma.performanceScore.findMany({
    where: { employee: visibleEmployeeWhere(req.user!), period: periodToDate(period) },
    include: {
      employee: { select: { id: true, fullName: true, department: { select: { name: true } }, position: { select: { name: true } } } },
      level: { select: { name: true, recommendedAction: true } },
      details: { include: { kpi: { select: { code: true, name: true, unit: true, bscPerspective: true } } }, orderBy: { id: "asc" } },
    },
    orderBy: { totalScore: "desc" },
  });
  res.json({ period, items: rows.map(fmt) });
}));

// Нэг ажилтны нэг сарын дэлгэрэнгүй: KPI тус бүрийн биелэлт, жин, түвшин, зөвлөмж
scoresRouter.get("/:employeeId/:period", h(async (req, res) => {
  const employeeId = Number(req.params.employeeId);
  const period = periodSchema.parse(req.params.period);
  await assertEmployeeAccess(req.user!, employeeId);
  const score = await prisma.performanceScore.findUnique({
    where: { employeeId_period: { employeeId, period: periodToDate(period) } },
    include: {
      employee: { select: { id: true, fullName: true, department: { select: { name: true } }, position: { select: { name: true } } } },
      level: true,
      details: { include: { kpi: { select: { code: true, name: true, unit: true, direction: true, bscPerspective: true } } }, orderBy: { id: "asc" } },
    },
  });
  if (!score) return res.status(404).json({ error: "Энэ сарын оноо тооцоологдоогүй байна" });
  res.json(fmt(score));
}));
