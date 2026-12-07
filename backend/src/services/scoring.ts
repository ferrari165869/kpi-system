// Гүйцэтгэлийн оноо тооцоолох цэвэр функцүүд (мэдээллийн сангаас хамааралгүй, тестлэхэд хялбар).
// Тайлангийн 3.4: биелэлт = бодит ÷ зорилт (урвуу KPI-д зорилт ÷ бодит), 0..cap% (анхдагч 120%),
// жингийн нийлбэр 100%, нийт оноо = Σ(биелэлт × жин).

export type KpiDirection = "HIGHER_BETTER" | "LOWER_BETTER";

export interface ScoreInput {
  kpiId: number;
  direction: KpiDirection;
  targetValue: number;
  actualValue: number;
  weightPercent: number;
  capPercent?: number; // анхдагч 120
}

export interface ScoreItemResult extends ScoreInput {
  achievementPct: number; // 0..cap, 2 орон
  weightedScore: number; // биелэлт × жин ÷ 100, 2 орон
}

export interface ScoreResult {
  totalScore: number; // 2 орон
  items: ScoreItemResult[];
}

export interface LevelDef {
  id: number;
  name: string;
  minScore: number;
  recommendedAction?: string | null;
}

export const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

// Нэг KPI-ийн биелэлтийн хувь
export function achievement(
  direction: KpiDirection,
  targetValue: number,
  actualValue: number,
  capPercent = 120,
): number {
  if (!(targetValue > 0)) throw new Error("Зорилт 0-ээс их байх ёстой");
  if (actualValue < 0) throw new Error("Бодит утга сөрөг байж болохгүй");

  let pct: number;
  if (direction === "HIGHER_BETTER") {
    pct = (actualValue / targetValue) * 100;
  } else {
    // Урвуу KPI: бодит нь 0 бол хамгийн сайн гүйцэтгэл гэж үзээд дээд хязгаарт хүргэнэ
    pct = actualValue === 0 ? capPercent : (targetValue / actualValue) * 100;
  }
  return round2(Math.min(Math.max(pct, 0), capPercent));
}

// Нийт оноо: жингийн нийлбэр 100 байх ёстой (NFR-05)
export function computeScore(inputs: ScoreInput[]): ScoreResult {
  if (inputs.length === 0) throw new Error("Тооцоолох KPI алга");
  const weightSum = round2(inputs.reduce((s, i) => s + i.weightPercent, 0));
  if (weightSum !== 100) throw new Error(`Жингийн нийлбэр 100% байх ёстой (одоо ${weightSum}%)`);

  let total = 0;
  const items = inputs.map((i) => {
    const achievementPct = achievement(i.direction, i.targetValue, i.actualValue, i.capPercent ?? 120);
    const weighted = (achievementPct * i.weightPercent) / 100;
    total += weighted;
    return { ...i, achievementPct, weightedScore: round2(weighted) };
  });
  return { totalScore: round2(total), items };
}

// Оноонд тохирох түвшин: onoo >= minScore байх хамгийн өндөр түвшин
export function ratingFor<T extends { minScore: number }>(totalScore: number, levels: T[]): T | null {
  const sorted = [...levels].sort((a, b) => b.minScore - a.minScore);
  return sorted.find((l) => totalScore >= l.minScore) ?? null;
}
