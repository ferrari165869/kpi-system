import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

const clean = (v: unknown) => (v == null ? undefined : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue));

// NFR: өгөгдөл өөрчлөлт бүрийг аудитын лог руу бичнэ
export async function audit(
  userId: number | undefined,
  action: "CREATE" | "UPDATE" | "DELETE" | "IMPORT",
  entityName: string,
  entityId: number | undefined,
  oldValue?: unknown,
  newValue?: unknown,
) {
  await prisma.auditLog.create({
    data: { userId, action, entityName, entityId, oldValue: clean(oldValue), newValue: clean(newValue) },
  });
}
