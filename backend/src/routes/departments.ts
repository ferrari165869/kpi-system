import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { idParam } from "../lib/params";
import { audit } from "../lib/audit";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const departmentsRouter = Router();
departmentsRouter.use(authenticate);

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  parentId: z.number().int().positive().nullable().optional(),
});

departmentsRouter.get(
  "/",
  h(async (_req, res) => {
    res.json(await prisma.department.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { employees: true } } } }));
  }),
);

departmentsRouter.post(
  "/",
  requireRole("ADMIN"),
  validateBody(schema),
  h(async (req, res) => {
    const created = await prisma.department.create({ data: req.body });
    await audit(req.user!.userId, "CREATE", "Department", created.id, null, created);
    res.status(201).json(created);
  }),
);

departmentsRouter.put(
  "/:id",
  requireRole("ADMIN"),
  validateBody(schema),
  h(async (req, res) => {
    const id = idParam(req);
    if (req.body.parentId === id) throw badRequest("Хэлтэс өөрийнхөө дэд хэлтэс байж болохгүй");
    const old = await prisma.department.findUniqueOrThrow({ where: { id } });
    const updated = await prisma.department.update({ where: { id }, data: req.body });
    await audit(req.user!.userId, "UPDATE", "Department", id, old, updated);
    res.json(updated);
  }),
);

departmentsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  h(async (req, res) => {
    const id = idParam(req);
    const old = await prisma.department.findUniqueOrThrow({ where: { id } });
    await prisma.department.delete({ where: { id } });
    await audit(req.user!.userId, "DELETE", "Department", id, old);
    res.status(204).end();
  }),
);
