import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { idParam } from "../lib/params";
import { audit } from "../lib/audit";
import { conflict } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const levelsRouter = Router();
levelsRouter.use(authenticate);

const schema = z
  .object({
    name: z.string().trim().min(1).max(50),
    minScore: z.number().min(0).max(120),
    maxScore: z.number().min(0).max(120),
    recommendedAction: z.string().trim().nullable().optional(),
  })
  .refine((v) => v.maxScore >= v.minScore, { message: "Дээд оноо доод оноогоос бага байж болохгүй", path: ["maxScore"] });

// FR-10: үнэлгээний түвшин тохируулах
levelsRouter.get("/", h(async (_req, res) => {
  res.json(await prisma.ratingLevel.findMany({ orderBy: { minScore: "desc" } }));
}));

levelsRouter.post("/", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  if (await prisma.ratingLevel.findFirst({ where: { minScore: req.body.minScore } })) throw conflict("Ижил доод оноотой түвшин байна");
  const created = await prisma.ratingLevel.create({ data: req.body });
  await audit(req.user!.userId, "CREATE", "RatingLevel", created.id, null, created);
  res.status(201).json(created);
}));

levelsRouter.put("/:id", requireRole("ADMIN"), validateBody(schema), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.ratingLevel.findUniqueOrThrow({ where: { id } });
  if (await prisma.ratingLevel.findFirst({ where: { minScore: req.body.minScore, NOT: { id } } })) throw conflict("Ижил доод оноотой түвшин байна");
  const updated = await prisma.ratingLevel.update({ where: { id }, data: req.body });
  await audit(req.user!.userId, "UPDATE", "RatingLevel", id, old, updated);
  res.json(updated);
}));

levelsRouter.delete("/:id", requireRole("ADMIN"), h(async (req, res) => {
  const id = idParam(req);
  const old = await prisma.ratingLevel.findUniqueOrThrow({ where: { id } });
  if ((await prisma.performanceScore.count({ where: { levelId: id } })) > 0) throw conflict("Энэ түвшинд хамаарах оноо байгаа тул устгах боломжгүй");
  await prisma.ratingLevel.delete({ where: { id } });
  await audit(req.user!.userId, "DELETE", "RatingLevel", id, old);
  res.status(204).end();
}));
