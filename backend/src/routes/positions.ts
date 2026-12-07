import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { idParam } from "../lib/params";
import { audit } from "../lib/audit";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const positionsRouter = Router();
positionsRouter.use(authenticate);

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().nullable().optional(),
});

// Жингийн багц: нийлбэр яг 100% (NFR-05)
const weightsSchema = z.object({
  items: z
    .array(
      z.object({
        kpiId: z.number().int().positive(),
        weightPercent: z.number().gt(0, "Жин 0-ээс их байна").max(100),
      }),
    )
    .min(1, "Дор хаяж нэг KPI сонгоно"),
});

positionsRouter.get("/", h(async (_req, res) => {
  const rows = await prisma.position.findMany({
    orderBy: { id: "asc" },
    include: { _count: { select: { employees: true } }, positionKpis: { select: { weightPercent: true } } },
  });
  res.json(
    rows.map(({ positionKpis, ...p }) => ({
      ...p,
      kpiCount: positionKpis.length,
      totalWeight: Math.round(positionKpis.reduce((s, k) => s + Number(k.weightPercent), 0) * 100) / 100,
    })),
  );
}));

positionsRouter.post("/", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  const created = await prisma.position.create({ data: req.body });
  await audit(req.user!.userId, "CREATE", "Position", created.id, null, created);
  res.status(201).json(created);
}));

positionsRouter.put("/:id", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.position.findUniqueOrThrow({ where: { id } });
  const updated = await prisma.position.update({ where: { id }, data: req.body });
  await audit(req.user!.userId, "UPDATE", "Position", id, old, updated);
  res.json(updated);
}));

positionsRouter.delete("/:id", requireRole("ADMIN"), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.position.findUniqueOrThrow({ where: { id } });
  await prisma.position.delete({ where: { id } });
  await audit(req.user!.userId, "DELETE", "Position", id, old);
  res.status(204).end();
}));

// Албан тушаалын KPI ба жин
positionsRouter.get("/:id/kpis", h(async (req, res) => {
  const positionId = idParam(req);
  await prisma.position.findUniqueOrThrow({ where: { id: positionId } });
  const items = await prisma.positionKpi.findMany({
    where: { positionId },
    include: { kpi: true },
    orderBy: { id: "asc" },
  });
  res.json({
    positionId,
    totalWeight: Math.round(items.reduce((s, k) => s + Number(k.weightPercent), 0) * 100) / 100,
    items,
  });
}));

// Жингийн багцыг бүтнээр нь солино (нэг транзакцад). Нийлбэр 100 биш бол татгалзана
positionsRouter.put("/:id/kpis", requireRole("ADMIN"), validateBody(weightsSchema), h(async (req, res) => {
  const positionId = idParam(req);
  const items = (req.body as z.infer<typeof weightsSchema>).items;

  const ids = items.map((i) => i.kpiId);
  if (new Set(ids).size !== ids.length) throw badRequest("Нэг KPI-г хоёр удаа оруулсан байна");
  const total = Math.round(items.reduce((s, i) => s + i.weightPercent, 0) * 100) / 100;
  if (total !== 100) throw badRequest(`Жингийн нийлбэр 100% байх ёстой (одоо ${total}%)`);

  await prisma.position.findUniqueOrThrow({ where: { id: positionId } });
  const existing = await prisma.kpiDefinition.count({ where: { id: { in: ids } } });
  if (existing !== ids.length) throw badRequest("Байхгүй KPI сонгосон байна");

  const old = await prisma.positionKpi.findMany({ where: { positionId } });
  await prisma.$transaction([
    prisma.positionKpi.deleteMany({ where: { positionId } }),
    prisma.positionKpi.createMany({ data: items.map((i) => ({ positionId, ...i })) }),
  ]);
  await audit(req.user!.userId, "UPDATE", "PositionKpi", positionId, old, items);
  res.json({ positionId, totalWeight: total, items });
}));
