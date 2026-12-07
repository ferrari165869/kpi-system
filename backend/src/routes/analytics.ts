import { Router } from "express";
import { prisma } from "../lib/prisma";
import { h } from "../lib/asyncHandler";
import { periodSchema, periodToDate } from "../lib/params";
import { visibleEmployeeWhere } from "../lib/scope";
import { authenticate } from "../middleware/auth";
import { avg, distribution, groupAverage } from "../services/analytics";

const PERSPECTIVES = ["FINANCIAL", "CUSTOMER", "PROCESS", "LEARNING"] as const;

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

const ym = (d: Date) => d.toISOString().slice(0, 7);

// FR-11, FR-12: dashboard. Эрхийн хүрээнд харагдах ажилтнуудын нэгдсэн үзүүлэлт
analyticsRouter.get("/dashboard", h(async (req, res) => {
  const visible = visibleEmployeeWhere(req.user!);
  const [levels, allScores, activeCount] = await Promise.all([
    prisma.ratingLevel.findMany(),
    prisma.performanceScore.findMany({
      where: { employee: visible },
      include: {
        employee: { select: { id: true, fullName: true, department: { select: { name: true } }, position: { select: { name: true } } } },
        level: { select: { name: true } },
      },
      orderBy: { period: "asc" },
    }),
    prisma.employee.count({ where: { AND: [visible, { isActive: true }] } }),
  ]);

  const periods = [...new Set(allScores.map((s) => ym(s.period)))];
  const period = typeof req.query.period === "string" ? periodSchema.parse(req.query.period) : periods[periods.length - 1];

  const trend = periods.map((p) => ({
    period: p,
    average: avg(allScores.filter((s) => ym(s.period) === p).map((s) => Number(s.totalScore))),
    count: allScores.filter((s) => ym(s.period) === p).length,
  }));

  if (!period) {
    return res.json({ period: null, periods, summary: { rated: 0, average: null, activeEmployees: activeCount, unrated: activeCount }, levels: [], distribution: [], departments: [], ranking: [], bsc: [], trend });
  }

  const scores = allScores.filter((s) => ym(s.period) === period);
  const totals = scores.map((s) => Number(s.totalScore));

  const details = await prisma.scoreDetail.findMany({
    where: { score: { id: { in: scores.map((s) => s.id) } } },
    include: { kpi: { select: { bscPerspective: true } } },
  });
  // Ажилтан бүрийн оноо BSC-ийн өнцөг тус бүрээс хэд бүрдсэн (оноон туузанд)
  const partsOf = (scoreId: number) =>
    PERSPECTIVES.map((p) => ({
      perspective: p,
      value: Math.round(details.filter((d) => d.scoreId === scoreId && d.kpi.bscPerspective === p).reduce((s, d) => s + Number(d.weightedScore), 0) * 100) / 100,
    }));
  const bsc = groupAverage(details, (d) => d.kpi.bscPerspective, (d) => Number(d.achievementPct)).map((g) => ({
    perspective: g.key,
    average: g.average,
  }));

  res.json({
    period,
    periods,
    summary: {
      rated: scores.length,
      average: avg(totals),
      highest: totals.length ? Math.max(...totals) : null,
      lowest: totals.length ? Math.min(...totals) : null,
      activeEmployees: activeCount,
      unrated: Math.max(0, activeCount - scores.length),
    },
    levels: levels
      .map((l) => ({ id: l.id, name: l.name, minScore: Number(l.minScore) }))
      .sort((a, b) => b.minScore - a.minScore),
    distribution: distribution(scores, levels.map((l) => ({ id: l.id, name: l.name, minScore: Number(l.minScore) }))),
    departments: groupAverage(scores, (s) => s.employee.department.name, (s) => Number(s.totalScore)).map((g) => ({
      department: g.key,
      average: g.average,
      count: g.count,
    })),
    ranking: scores
      .map((s) => ({
        employeeId: s.employeeId,
        fullName: s.employee.fullName,
        department: s.employee.department.name,
        position: s.employee.position.name,
        totalScore: Number(s.totalScore),
        level: s.level?.name ?? null,
        parts: partsOf(s.id),
      }))
      .sort((a, b) => b.totalScore - a.totalScore),
    bsc,
    trend,
  });
}));

// FR-15: анхааруулга. Босгоос доош биелэлттэй KPI, нийт оноо нам ажилтнууд
analyticsRouter.get("/alerts", h(async (req, res) => {
  const period = periodSchema.parse(req.query.period);
  const threshold = Math.min(120, Math.max(1, Number(req.query.threshold ?? 70) || 70));
  const lowTotal = Math.min(120, Math.max(1, Number(req.query.lowTotal ?? 60) || 60));
  const visible = visibleEmployeeWhere(req.user!);

  const scores = await prisma.performanceScore.findMany({
    where: { employee: visible, period: periodToDate(period) },
    include: {
      employee: { select: { id: true, fullName: true } },
      details: { include: { kpi: { select: { code: true, name: true } } } },
    },
  });

  const kpiAlerts = scores
    .flatMap((s) =>
      s.details
        .filter((d) => Number(d.achievementPct) < threshold)
        .map((d) => ({
          employeeId: s.employeeId,
          fullName: s.employee.fullName,
          kpiCode: d.kpi.code,
          kpiName: d.kpi.name,
          achievementPct: Number(d.achievementPct),
          targetValue: Number(d.targetValue),
          actualValue: Number(d.actualValue),
        })),
    )
    .sort((a, b) => a.achievementPct - b.achievementPct);

  const lowScores = scores
    .filter((s) => Number(s.totalScore) < lowTotal)
    .map((s) => ({ employeeId: s.employeeId, fullName: s.employee.fullName, totalScore: Number(s.totalScore) }))
    .sort((a, b) => a.totalScore - b.totalScore);

  res.json({ period, threshold, lowTotal, kpiAlerts, lowScores });
}));
