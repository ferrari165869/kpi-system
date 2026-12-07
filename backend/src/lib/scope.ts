import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { forbidden, notFound } from "./httpError";
import type { AuthUser } from "../middleware/auth";

// Хэрэглэгч харж болох ажилтнуудын нөхцөл
export function visibleEmployeeWhere(user: AuthUser): Prisma.EmployeeWhereInput {
  if (user.role === "ADMIN") return {};
  if (user.role === "MANAGER") return { OR: [{ id: user.employeeId }, { managerId: user.employeeId }] };
  return { id: user.employeeId };
}

// Ажилтны өгөгдлийг харах эрхтэй эсэх
export async function assertEmployeeAccess(user: AuthUser, employeeId: number) {
  const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!emp) throw notFound("Ажилтан олдсонгүй");
  if (user.role === "ADMIN" || emp.id === user.employeeId) return emp;
  if (user.role === "MANAGER" && emp.managerId === user.employeeId) return emp;
  throw forbidden();
}

// Зорилт, бодит утга оруулах эрх: ADMIN аль ч ажилтан, MANAGER зөвхөн өөрийн ажилтан
export async function assertCanManage(user: AuthUser, employeeId: number) {
  const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!emp) throw notFound("Ажилтан олдсонгүй");
  if (user.role === "ADMIN") return emp;
  if (user.role === "MANAGER" && emp.managerId === user.employeeId) return emp;
  throw forbidden("Зөвхөн өөрийн ажилтны өгөгдлийг өөрчилнө");
}
