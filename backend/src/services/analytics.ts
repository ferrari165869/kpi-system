// Dashboard-ын цэвэр тооцооллууд (тестлэхэд хялбар)

export const avg = (xs: number[]) =>
  xs.length === 0 ? null : Math.round((xs.reduce((s, x) => s + x, 0) / xs.length + Number.EPSILON) * 100) / 100;

// Түвшин бүрт хэдэн ажилтан орсныг тоолно (түвшингүй бол "Үнэлгээгүй")
export function distribution(
  scores: { levelId: number | null }[],
  levels: { id: number; name: string; minScore: number }[],
) {
  const sorted = [...levels].sort((a, b) => b.minScore - a.minScore);
  const rows = sorted.map((l) => ({ levelId: l.id, level: l.name, count: scores.filter((s) => s.levelId === l.id).length }));
  const none = scores.filter((s) => s.levelId == null).length;
  if (none > 0) rows.push({ levelId: 0, level: "Үнэлгээгүй", count: none });
  return rows;
}

// Түлхүүрээр бүлэглэж дундажлана
export function groupAverage<T>(items: T[], key: (t: T) => string, value: (t: T) => number) {
  const map = new Map<string, number[]>();
  for (const i of items) {
    const k = key(i);
    map.set(k, [...(map.get(k) ?? []), value(i)]);
  }
  return [...map.entries()].map(([k, vs]) => ({ key: k, average: avg(vs)!, count: vs.length }));
}
