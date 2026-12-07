import { Router } from "express";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { audit } from "../lib/audit";
import { HttpError, unauthorized } from "../lib/httpError";
import { config } from "../config";
import { validateBody } from "../middleware/validate";
import { applyRows, normalizePeriod, type ImportRow } from "../services/importService";

export const integrationsRouter = Router();

const schema = z.object({
  rows: z
    .array(
      z.object({
        employeeEmail: z.string().trim().toLowerCase().email(),
        kpiCode: z.string().trim().toUpperCase().min(1),
        period: z.string().refine((p) => normalizePeriod(p) !== null, "Сар YYYY-MM хэлбэртэй байх ёстой"),
        actualValue: z.number().min(0),
      }),
    )
    .min(1)
    .max(1000),
});

function keyOk(provided: string | undefined): boolean {
  if (!provided || !config.integrationApiKey) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(config.integrationApiKey);
  return a.length === b.length && timingSafeEqual(a, b);
}

// FR-07: гадаад систем (POS/CRM/ирц) API түлхүүрээр бодит гүйцэтгэл түлхэнэ
integrationsRouter.post("/actuals", validateBody(schema), h(async (req, res) => {
  if (!config.integrationApiKey) throw new HttpError(503, "Интеграци идэвхгүй байна (INTEGRATION_API_KEY тохируулаагүй)");
  if (!keyOk(req.header("x-api-key"))) throw unauthorized("API түлхүүр буруу байна");

  const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" }, orderBy: { id: "asc" } });
  const input = (req.body as z.infer<typeof schema>).rows;
  const rows: ImportRow[] = input.map((r, i) => ({
    rowNumber: i + 1,
    email: r.employeeEmail,
    kpiCode: r.kpiCode,
    period: normalizePeriod(r.period)!,
    value: r.actualValue,
  }));

  const batch = await prisma.importBatch.create({
    data: { uploadedBy: admin.id, fileName: "api", source: "API", totalRows: rows.length, status: "PENDING" },
  });
  const applied = await applyRows(rows, { user: null, batchId: batch.id, source: "API" });
  await prisma.importBatch.update({
    where: { id: batch.id },
    data: { errorRows: applied.errors.length, status: applied.imported === 0 ? "FAILED" : "DONE" },
  });
  await audit(undefined, "IMPORT", "ImportBatch", batch.id, null, { source: "API", imported: applied.imported, errors: applied.errors.length });
  res.status(applied.imported === 0 ? 422 : 201).json({ batchId: batch.id, imported: applied.imported, errors: applied.errors });
}));
