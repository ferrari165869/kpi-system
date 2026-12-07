import { prisma } from "../lib/prisma";
import { computeScore, ratingFor, type ScoreInput } from "./scoring";

export type CalcStatus = "CALCULATED" | "INCOMPLETE" | "INVALID_WEIGHTS" | "NO_KPI";

export interface CalcResult {
  employeeId: number;
  fullName: string;
  period: string;
  status: CalcStatus;
  totalScore?: number;
  level?: string | null;
  missing?: { code: string; target: boolean; actual: boolean }[];
  message?: string;
}

// Нэг ажилтны нэг сарын оноог тооцоолж хадгална (дахин тооцвол дарж бичнэ)
export async function calculateEmployeeScore(employeeId: number, periodDate: Date): Promise<CalcResult> {
  const period = periodDate.toISOString().slice(0, 7);
  const employee = await prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
  const base = { employeeId, fullName: employee.fullName, period };

  const positionKpis = await prisma.positionKpi.findMany({
    where: { positionId: employee.positionId },
    include: { kpi: true },
    orderBy: { id: "asc" },
  });
  if (positionKpis.length === 0) {
    return { ...base, status: "NO_KPI", message: "Энэ албан тушаалд KPI оноогоогүй байна" };
  }

  const kpiIds = positionKpis.map((p) => p.kpiId);
  const [targets, actuals, levels] = await Promise.all([
    prisma.target.findMany({ where: { employeeId, period: periodDate, kpiId: { in: kpiIds } } }),
    prisma.kpiActual.findMany({ where: { employeeId, period: periodDate, kpiId: { in: kpiIds } } }),
    prisma.ratingLevel.findMany(),
  ]);
  const targetBy = new Map(targets.map((t) => [t.kpiId, Number(t.targetValue)]));
  const actualBy = new Map(actuals.map((a) => [a.kpiId, Number(a.actualValue)]));

  // Зорилт эсвэл бодит утга дутуу бол тооцохгүй, юу дутууг буцаана
  const missing = positionKpis
    .map((p) => ({ code: p.kpi.code, target: !targetBy.has(p.kpiId), actual: !actualBy.has(p.kpiId) }))
    .filter((m) => m.target || m.actual);
  if (missing.length > 0) {
    return { ...base, status: "INCOMPLETE", missing, message: "Зорилт эсвэл бодит утга дутуу байна" };
  }

  const inputs: ScoreInput[] = positionKpis.map((p) => ({
    kpiId: p.kpiId,
    direction: p.kpi.direction,
    targetValue: targetBy.get(p.kpiId)!,
    actualValue: actualBy.get(p.kpiId)!,
    weightPercent: Number(p.weightPercent),
    capPercent: Number(p.kpi.capPercent),
  }));

  let result;
  try {
    result = computeScore(inputs);
  } catch (e) {
    return { ...base, status: "INVALID_WEIGHTS", message: (e as Error).message };
  }

  const level = ratingFor(
    result.totalScore,
    levels.map((l) => ({ ...l, minScore: Number(l.minScore) })),
  );

  // Тухайн үеийн зорилт, бодит, жинг хуулбарлаж хадгална (NFR-07)
  await prisma.$transaction(async (tx) => {
    const score = await tx.performanceScore.upsert({
      where: { employeeId_period: { employeeId, period: periodDate } },
      update: { totalScore: result.totalScore, levelId: level?.id ?? null, calculatedAt: new Date() },
      create: { employeeId, period: periodDate, totalScore: result.totalScore, levelId: level?.id ?? null },
    });
    await tx.scoreDetail.deleteMany({ where: { scoreId: score.id } });
    await tx.scoreDetail.createMany({
      data: result.items.map((i) => ({
        scoreId: score.id,
        kpiId: i.kpiId,
        targetValue: i.targetValue,
        actualValue: i.actualValue,
        achievementPct: i.achievementPct,
        weightPercent: i.weightPercent,
        weightedScore: i.weightedScore,
      })),
    });
  });

  return { ...base, status: "CALCULATED", totalScore: result.totalScore, level: level?.name ?? null };
}
