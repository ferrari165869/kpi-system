import { Router } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { audit } from "../lib/audit";
import { badRequest } from "../lib/httpError";
import { authenticate, requireRole } from "../middleware/auth";
import { parseTable } from "../services/fileParser";
import { applyRows, normalizeRows } from "../services/importService";

export const importsRouter = Router();
importsRouter.use(authenticate, requireRole("ADMIN", "MANAGER"));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Загвар файл (Excel дээр кирилл зөв харагдахын тулд UTF-8 BOM-той)
importsRouter.get("/template", (_req, res) => {
  const csv =
    "﻿employee_email,kpi_code,period,actual_value\r\n" +
    "bold@example.mn,SALES_QUOTA,2026-10,18400000\r\n" +
    "bold@example.mn,ATTENDANCE,2026-10,95\r\n";
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="import_template.csv"');
  res.send(csv);
});

// Импортын түүх
importsRouter.get("/", h(async (req, res) => {
  const where = req.user!.role === "ADMIN" ? {} : { uploadedBy: req.user!.userId };
  const rows = await prisma.importBatch.findMany({
    where,
    orderBy: { id: "desc" },
    take: 50,
    include: { user: { select: { username: true, employee: { select: { fullName: true } } } } },
  });
  res.json(rows);
}));

// FR-06: CSV/XLSX-ээс бодит гүйцэтгэл импортлох
importsRouter.post("/", upload.single("file"), h(async (req, res) => {
  if (!req.file) throw badRequest("Файл сонгоогүй байна ('file' талбар)");
  const originalName = Buffer.from(req.file.originalname, "latin1").toString("utf8");
  const fileName = originalName.includes("�") ? req.file.originalname : originalName;
  const source = fileName.toLowerCase().endsWith(".xlsx") ? "XLSX" : "CSV";

  const table = await parseTable(req.file.buffer, fileName);
  const { rows, errors: formatErrors } = normalizeRows(table);

  const batch = await prisma.importBatch.create({
    data: { uploadedBy: req.user!.userId, fileName: fileName.slice(0, 200), source, totalRows: table.rows.length, status: "PENDING" },
  });

  const applied = await applyRows(rows, { user: req.user!, batchId: batch.id, source: "IMPORT" });
  const errors = [...formatErrors, ...applied.errors].sort((a, b) => a.row - b.row);

  const status = table.rows.length > 0 && applied.imported === 0 ? "FAILED" : "DONE";
  await prisma.importBatch.update({ where: { id: batch.id }, data: { errorRows: errors.length, status } });
  await audit(req.user!.userId, "IMPORT", "ImportBatch", batch.id, null, {
    fileName,
    totalRows: table.rows.length,
    imported: applied.imported,
    errorRows: errors.length,
  });

  res.status(status === "FAILED" ? 422 : 201).json({
    batchId: batch.id,
    fileName,
    status,
    totalRows: table.rows.length,
    imported: applied.imported,
    errorRows: errors.length,
    errors: errors.slice(0, 200),
  });
}));
