import { Router } from "express";
import ExcelJS from "exceljs";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { periodSchema, periodToDate } from "../lib/params";
import { visibleEmployeeWhere } from "../lib/scope";
import { authenticate } from "../middleware/auth";

export const exportsRouter = Router();
exportsRouter.use(authenticate);

// FR-14: Excel тайлан. PDF-ийг frontend-ийн "Тайлан" хуудаснаас хэвлэж (Save as PDF) гаргана
exportsRouter.get("/scores.xlsx", h(async (req, res) => {
  const period = periodSchema.parse(req.query.period);
  const scores = await prisma.performanceScore.findMany({
    where: { employee: visibleEmployeeWhere(req.user!), period: periodToDate(period) },
    include: {
      employee: { select: { fullName: true, department: { select: { name: true } }, position: { select: { name: true } } } },
      level: { select: { name: true } },
      details: { include: { kpi: { select: { name: true, unit: true } } }, orderBy: { id: "asc" } },
    },
    orderBy: { totalScore: "desc" },
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "KPI систем";

  const s1 = wb.addWorksheet("Оноо");
  s1.columns = [
    { header: "№", key: "n", width: 5 },
    { header: "Ажилтан", key: "name", width: 28 },
    { header: "Хэлтэс", key: "dept", width: 26 },
    { header: "Албан тушаал", key: "pos", width: 26 },
    { header: "Нийт оноо", key: "score", width: 12 },
    { header: "Түвшин", key: "level", width: 24 },
  ];
  scores.forEach((s, i) =>
    s1.addRow({ n: i + 1, name: s.employee.fullName, dept: s.employee.department.name, pos: s.employee.position.name, score: Number(s.totalScore), level: s.level?.name ?? "" }),
  );

  const s2 = wb.addWorksheet("Задаргаа");
  s2.columns = [
    { header: "Ажилтан", key: "name", width: 28 },
    { header: "KPI", key: "kpi", width: 42 },
    { header: "Нэгж", key: "unit", width: 8 },
    { header: "Зорилт", key: "target", width: 16 },
    { header: "Бодит", key: "actual", width: 16 },
    { header: "Биелэлт %", key: "ach", width: 12 },
    { header: "Жин %", key: "w", width: 9 },
    { header: "Жигнэсэн оноо", key: "ws", width: 15 },
  ];
  for (const s of scores)
    for (const d of s.details)
      s2.addRow({ name: s.employee.fullName, kpi: d.kpi.name, unit: d.kpi.unit, target: Number(d.targetValue), actual: Number(d.actualValue), ach: Number(d.achievementPct), w: Number(d.weightPercent), ws: Number(d.weightedScore) });

  for (const ws of [s1, s2]) {
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6DBC3" } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  }

  const buf = await wb.xlsx.writeBuffer();
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="kpi_report_${period}.xlsx"`);
  res.send(Buffer.from(buf));
}));
