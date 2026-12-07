import { Router } from "express";
import { z } from "zod";
import { BscPerspective, Direction, Frequency, KpiType } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { idParam } from "../lib/params";
import { audit } from "../lib/audit";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const kpisRouter = Router();
kpisRouter.use(authenticate);

const schema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9_]*$/, "Код том латин үсэг, тоо, _ -ээс бүрдэнэ").max(30),
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().min(1).max(20),
  formulaType: z.enum(["RATIO", "SUM", "AVG", "MANUAL"]),
  direction: z.nativeEnum(Direction),
  bscPerspective: z.nativeEnum(BscPerspective),
  kpiType: z.nativeEnum(KpiType),
  frequency: z.nativeEnum(Frequency),
  capPercent: z.number().min(100).max(200).default(120),
});

kpisRouter.get("/", h(async (_req, res) => {
  res.json(await prisma.kpiDefinition.findMany({ orderBy: { id: "asc" } }));
}));

kpisRouter.get("/:id", h(async (req, res) => {
  res.json(await prisma.kpiDefinition.findUniqueOrThrow({ where: { id: idParam(req) } }));
}));

kpisRouter.post("/", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  const created = await prisma.kpiDefinition.create({ data: req.body });
  await audit(req.user!.userId, "CREATE", "KpiDefinition", created.id, null, created);
  res.status(201).json(created);
}));

kpisRouter.put("/:id", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.kpiDefinition.findUniqueOrThrow({ where: { id } });
  const updated = await prisma.kpiDefinition.update({ where: { id }, data: req.body });
  await audit(req.user!.userId, "UPDATE", "KpiDefinition", id, old, updated);
  res.json(updated);
}));

// Албан тушаал, зорилт, бодит утгатай холбогдсон бол FK-ийн улмаас 409 буцна
kpisRouter.delete("/:id", requireRole("ADMIN"), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.kpiDefinition.findUniqueOrThrow({ where: { id } });
  await prisma.kpiDefinition.delete({ where: { id } });
  await audit(req.user!.userId, "DELETE", "KpiDefinition", id, old);
  res.status(204).end();
}));
