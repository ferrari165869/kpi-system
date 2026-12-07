import { achievement, computeScore, ratingFor, type ScoreInput } from "./scoring";

// Тайлангийн 3.4 хэсгийн жишээ: жин 35/15/15/10/15/10, зорилт ба бодит утга
const thesisExample: ScoreInput[] = [
  { kpiId: 1, direction: "HIGHER_BETTER", targetValue: 20_000_000, actualValue: 18_400_000, weightPercent: 35 }, // 92
  { kpiId: 2, direction: "HIGHER_BETTER", targetValue: 10, actualValue: 8, weightPercent: 15 }, // 80
  { kpiId: 3, direction: "HIGHER_BETTER", targetValue: 100, actualValue: 88, weightPercent: 15 }, // 88
  { kpiId: 4, direction: "HIGHER_BETTER", targetValue: 40, actualValue: 30, weightPercent: 10 }, // 75
  { kpiId: 5, direction: "HIGHER_BETTER", targetValue: 200, actualValue: 180, weightPercent: 15 }, // 90
  { kpiId: 6, direction: "HIGHER_BETTER", targetValue: 100, actualValue: 95, weightPercent: 10 }, // 95
];

const levels = [
  { id: 1, name: "Маш сайн", minScore: 90 },
  { id: 2, name: "Сайн", minScore: 75 },
  { id: 3, name: "Хангалттай", minScore: 60 },
  { id: 4, name: "Сайжруулах шаардлагатай", minScore: 0 },
];

describe("achievement", () => {
  it("өсөх нь сайн KPI: бодит ÷ зорилт", () => {
    expect(achievement("HIGHER_BETTER", 20, 15)).toBe(75);
  });

  it("дээд хязгаар 120%-иар таслагдана", () => {
    expect(achievement("HIGHER_BETTER", 20_000_000, 30_000_000)).toBe(120);
  });

  it("өөр cap өгч болно", () => {
    expect(achievement("HIGHER_BETTER", 100, 150, 110)).toBe(110);
  });

  it("бодит утга 0 бол биелэлт 0", () => {
    expect(achievement("HIGHER_BETTER", 50, 0)).toBe(0);
  });

  it("урвуу KPI: зорилт ÷ бодит (30 хоногийн зорилтод 45 хоног = 66.67%)", () => {
    expect(achievement("LOWER_BETTER", 30, 45)).toBe(66.67);
  });

  it("урвуу KPI: зорилтоос хурдан бол cap хүртэл өсөнө", () => {
    expect(achievement("LOWER_BETTER", 30, 20)).toBe(120);
  });

  it("урвуу KPI: бодит 0 бол хязгаар утгыг авна", () => {
    expect(achievement("LOWER_BETTER", 30, 0)).toBe(120);
  });

  it("зорилт 0 эсвэл бодит сөрөг бол алдаа", () => {
    expect(() => achievement("HIGHER_BETTER", 0, 5)).toThrow();
    expect(() => achievement("HIGHER_BETTER", 10, -1)).toThrow();
  });
});

describe("computeScore", () => {
  it("тайлангийн жишээ: нийт оноо 87.9", () => {
    const r = computeScore(thesisExample);
    expect(r.items.map((i) => i.achievementPct)).toEqual([92, 80, 88, 75, 90, 95]);
    expect(r.items.map((i) => i.weightedScore)).toEqual([32.2, 12, 13.2, 7.5, 13.5, 9.5]);
    expect(r.totalScore).toBe(87.9);
  });

  it("бүх KPI зорилтдоо яг хүрвэл 100", () => {
    const inputs: ScoreInput[] = thesisExample.map((i) => ({ ...i, actualValue: i.targetValue }));
    expect(computeScore(inputs).totalScore).toBe(100);
  });

  it("бүх KPI cap-д хүрвэл 120", () => {
    const inputs: ScoreInput[] = thesisExample.map((i) => ({ ...i, actualValue: i.targetValue * 3 }));
    expect(computeScore(inputs).totalScore).toBe(120);
  });

  it("менежерийн багц (урвуу KPI-тай) зөв тооцогдоно", () => {
    const manager: ScoreInput[] = [
      { kpiId: 1, direction: "HIGHER_BETTER", targetValue: 100, actualValue: 100, weightPercent: 40 }, // 100
      { kpiId: 4, direction: "HIGHER_BETTER", targetValue: 40, actualValue: 30, weightPercent: 20 }, // 75
      { kpiId: 3, direction: "HIGHER_BETTER", targetValue: 100, actualValue: 90, weightPercent: 15 }, // 90
      { kpiId: 7, direction: "LOWER_BETTER", targetValue: 30, actualValue: 45, weightPercent: 15 }, // 66.67
      { kpiId: 5, direction: "HIGHER_BETTER", targetValue: 200, actualValue: 200, weightPercent: 10 }, // 100
    ];
    // 40 + 15 + 13.5 + 10 + 10 = 88.5
    expect(computeScore(manager).totalScore).toBe(88.5);
  });

  it("жингийн нийлбэр 100 биш бол алдаа", () => {
    expect(() => computeScore(thesisExample.slice(0, 5))).toThrow(/100%/);
  });

  it("KPI байхгүй бол алдаа", () => {
    expect(() => computeScore([])).toThrow();
  });
});

describe("ratingFor", () => {
  it.each([
    [100, "Маш сайн"],
    [90, "Маш сайн"],
    [89.99, "Сайн"],
    [87.9, "Сайн"],
    [75, "Сайн"],
    [74.99, "Хангалттай"],
    [60, "Хангалттай"],
    [59.99, "Сайжруулах шаардлагатай"],
    [0, "Сайжруулах шаардлагатай"],
  ])("%p оноо → %s", (score, name) => {
    expect(ratingFor(score, levels)?.name).toBe(name);
  });

  it("түвшний жагсаалт хоосон бол null", () => {
    expect(ratingFor(80, [])).toBeNull();
  });
});
