import { Router } from "express";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { optionalInt } from "../lib/params";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";

export const auditLogsRouter = Router();
auditLogsRouter.use(authenticate, requireRole("ADMIN"));

const parseDate = (v: unknown, endOfDay = false) => {
  if (typeof v !== "string" || v === "") return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw badRequest("Огноо YYYY-MM-DD хэлбэртэй байх ёстой");
  return new Date(`${v}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
};

// FR-16: үйлдлийн бүртгэл
auditLogsRouter.get("/", h(async (req, res) => {
  const page = Math.max(1, optionalInt(req.query.page) ?? 1);
  const pageSize = Math.min(100, Math.max(1, optionalInt(req.query.pageSize) ?? 25));
  const where = {
    entityName: typeof req.query.entity === "string" && req.query.entity ? req.query.entity : undefined,
    action: typeof req.query.action === "string" && req.query.action ? req.query.action : undefined,
    userId: optionalInt(req.query.userId),
    createdAt: { gte: parseDate(req.query.from), lte: parseDate(req.query.to, true) },
  };
  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { username: true } } },
    }),
  ]);
  res.json({ total, page, pageSize, items });
}));
