import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { periodSchema, periodToDate } from "../lib/params";
import { audit } from "../lib/audit";
import { assertCanManage } from "../lib/scope";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const qualityRouter = Router();
qualityRouter.use(authenticate, requireRole("ADMIN", "MANAGER"));

const schema = z.object({
  employeeId: z.number().int().positive(),
  period: periodSchema,
  kpiCode: z.string().trim().toUpperCase().default("ATTENDANCE"),
  score: z.number().min(0, "Оноо 0–100 хооронд").max(100, "Оноо 0–100 хооронд"),
});

// FR-09: менежер ирц, сахилга бат зэрэг чанарын үнэлгээг оноогоор оруулна (гараар оруулах төрлийн KPI)
qualityRouter.put("/", validateBody(schema), h(async (req, res) => {
  const { employeeId, period, kpiCode, score } = req.body as z.infer<typeof schema>;
  await assertCanManage(req.user!, employeeId);
  const kpi = await prisma.kpiDefinition.findUnique({ where: { code: kpiCode } });
  if (!kpi) throw badRequest(`KPI код олдсонгүй: ${kpiCode}`);
  if (kpi.formulaType !== "MANUAL") throw badRequest("Энэ KPI чанарын (гараар оруулах) төрлийнх биш");

  const key = { employeeId_kpiId_period: { employeeId, kpiId: kpi.id, period: periodToDate(period) } };
  const old = await prisma.kpiActual.findUnique({ where: key });
  const saved = await prisma.kpiActual.upsert({
    where: key,
    update: { actualValue: score, source: "MANUAL", batchId: null },
    create: { employeeId, kpiId: kpi.id, period: periodToDate(period), actualValue: score, source: "MANUAL" },
  });
  await audit(req.user!.userId, old ? "UPDATE" : "CREATE", "KpiActual", saved.id, old, saved);
  res.status(old ? 200 : 201).json({ ...saved, period });
}));
