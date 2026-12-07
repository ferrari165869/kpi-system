import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { dateSchema, idParam, optionalInt, toDate } from "../lib/params";
import { audit } from "../lib/audit";
import { assertEmployeeAccess, visibleEmployeeWhere } from "../lib/scope";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const employeesRouter = Router();
employeesRouter.use(authenticate);

const include = {
  department: { select: { id: true, name: true } },
  position: { select: { id: true, name: true } },
  manager: { select: { id: true, fullName: true } },
  user: { select: { id: true, username: true, role: true } },
} as const;

const baseFields = {
  fullName: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(120),
  departmentId: z.number().int().positive(),
  positionId: z.number().int().positive(),
  managerId: z.number().int().positive().nullable().optional(),
  hireDate: dateSchema,
};

const createSchema = z.object({
  ...baseFields,
  account: z
    .object({
      username: z.string().trim().min(3).max(50),
      password: z.string().min(8).regex(/[A-Za-z]/).regex(/[0-9]/),
      role: z.nativeEnum(Role),
    })
    .optional(),
});

const updateSchema = z.object({ ...baseFields, isActive: z.boolean().default(true) });

// Жагсаалт: ADMIN бүгдийг, MANAGER өөрийн баг + өөрийгөө, EMPLOYEE зөвхөн өөрийгөө харна
employeesRouter.get("/", h(async (req, res) => {
  const departmentId = optionalInt(req.query.departmentId);
  const positionId = optionalInt(req.query.positionId);
  const active = req.query.active === undefined ? undefined : req.query.active === "true";
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const rows = await prisma.employee.findMany({
    where: {
      AND: [
        visibleEmployeeWhere(req.user!),
        { departmentId, positionId, isActive: active },
        q ? { fullName: { contains: q } } : {},
      ],
    },
    include,
    orderBy: { id: "asc" },
  });
  res.json(rows);
}));

employeesRouter.get("/:id", h(async (req, res) => {
  const id = idParam(req);
  await assertEmployeeAccess(req.user!, id);
  res.json(await prisma.employee.findUniqueOrThrow({ where: { id }, include }));
}));

employeesRouter.post("/", requireRole("ADMIN"), validateBody(createSchema), h(async (req, res) => {
  const { account, hireDate, ...data } = req.body as z.infer<typeof createSchema>;
  const created = await prisma.employee.create({
    data: {
      ...data,
      hireDate: toDate(hireDate),
      ...(account && {
        user: {
          create: {
            username: account.username,
            role: account.role,
            passwordHash: await bcrypt.hash(account.password, 10),
          },
        },
      }),
    },
    include,
  });
  await audit(req.user!.userId, "CREATE", "Employee", created.id, null, created);
  res.status(201).json(created);
}));

employeesRouter.put("/:id", requireRole("ADMIN"), validateBody(updateSchema), h(async (req, res) => {
  const id = idParam(req);
  const { hireDate, ...data } = req.body as z.infer<typeof updateSchema>;
  if (data.managerId === id) throw badRequest("Ажилтан өөрийнхөө удирдлага байж болохгүй");
  const old = await prisma.employee.findUniqueOrThrow({ where: { id } });
  const updated = await prisma.employee.update({ where: { id }, data: { ...data, hireDate: toDate(hireDate) }, include });
  await audit(req.user!.userId, "UPDATE", "Employee", id, old, updated);
  res.json(updated);
}));

// Түүхэн оноо, бодит утга хадгалагдахын тулд устгахгүй, идэвхгүй болгоно
employeesRouter.delete("/:id", requireRole("ADMIN"), h(async (req, res) => {
  const id = idParam(req);
  if (id === req.user!.employeeId) throw badRequest("Өөрийгөө идэвхгүй болгох боломжгүй");
  const old = await prisma.employee.findUniqueOrThrow({ where: { id } });
  const updated = await prisma.employee.update({ where: { id }, data: { isActive: false }, include });
  await audit(req.user!.userId, "UPDATE", "Employee", id, old, updated);
  res.json(updated);
}));
