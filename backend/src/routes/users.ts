import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, requireRole } from "../middleware/auth";

export const usersRouter = Router();

// Зөвхөн ADMIN: хэрэглэгчдийн жагсаалт (FR-01 хэрэглэгчийн удирдлагын эхлэл)
usersRouter.get("/", authenticate, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        role: true,
        lastLogin: true,
        employee: { select: { id: true, fullName: true, position: { select: { name: true } } } },
      },
      orderBy: { id: "asc" },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});
