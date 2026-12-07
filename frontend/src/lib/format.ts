import type { Level, Perspective } from "./types";

export const fmt = (n: number | string | null | undefined, digits = 1) => {
  if (n === null || n === undefined || n === "") return "–";
  const v = Number(n);
  if (!Number.isFinite(v)) return "–";
  return v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
};

export const periodLabel = (p: string) => {
  const [y, m] = p.split("-");
  return `${y} оны ${Number(m)}-р сар`;
};

export const PERSPECTIVE: Record<Perspective, { name: string; color: string }> = {
  FINANCIAL: { name: "Санхүү", color: "#1F5F8B" },
  CUSTOMER: { name: "Харилцагч", color: "#2E8B6E" },
  PROCESS: { name: "Дотоод процесс", color: "#C28A1E" },
  LEARNING: { name: "Суралцахуй ба хөгжил", color: "#7B4B94" },
};
export const PERSPECTIVE_ORDER: Perspective[] = ["FINANCIAL", "CUSTOMER", "PROCESS", "LEARNING"];

// Түвшин өндрөөс доош: ногоон, цэнхэр, шар, улаан
const LEVEL_COLORS = ["#2E7D5B", "#3A7CA5", "#B7791F", "#B8473F"];
export function levelColor(name: string | null, levels: Level[]): string {
  if (!name) return "#8A9299";
  const sorted = [...levels].sort((a, b) => b.minScore - a.minScore);
  const i = sorted.findIndex((l) => l.name === name);
  if (i < 0) return "#8A9299";
  if (sorted.length <= LEVEL_COLORS.length) return LEVEL_COLORS[Math.round((i / Math.max(1, sorted.length - 1)) * (LEVEL_COLORS.length - 1))];
  return LEVEL_COLORS[Math.min(i, LEVEL_COLORS.length - 1)];
}

export const FORMULA_LABEL: Record<string, string> = { RATIO: "Харьцаа", SUM: "Нийлбэр", AVG: "Дундаж", MANUAL: "Гараар (чанарын үнэлгээ)" };
export const DIRECTION_LABEL: Record<string, string> = { HIGHER_BETTER: "Өсөх нь сайн", LOWER_BETTER: "Буурах нь сайн" };
export const KPI_TYPE_LABEL: Record<string, string> = { LAGGING: "Үр дүнгийн", LEADING: "Тэргүүлэх" };
export const FREQ_LABEL: Record<string, string> = { MONTHLY: "Сар", QUARTERLY: "Улирал" };
export const ROLE_LABEL: Record<string, string> = { ADMIN: "Админ", MANAGER: "Менежер", EMPLOYEE: "Ажилтан" };
