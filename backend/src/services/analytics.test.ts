import { avg, distribution, groupAverage } from "./analytics";
import { normalizePeriod, normalizeRows } from "./importRows";
import { parseTable } from "./fileParser";
import ExcelJS from "exceljs";

describe("analytics", () => {
  it("avg", () => {
    expect(avg([])).toBeNull();
    expect(avg([87.9, 72.1])).toBe(80);
  });

  it("distribution: бүх түвшинг, 0 тоотой нь ч гаргана", () => {
    const levels = [
      { id: 2, name: "Сайн", minScore: 75 },
      { id: 1, name: "Маш сайн", minScore: 90 },
    ];
    const d = distribution([{ levelId: 2 }, { levelId: 2 }, { levelId: null }], levels);
    expect(d).toEqual([
      { levelId: 1, level: "Маш сайн", count: 0 },
      { levelId: 2, level: "Сайн", count: 2 },
      { levelId: 0, level: "Үнэлгээгүй", count: 1 },
    ]);
  });

  it("groupAverage", () => {
    const r = groupAverage([{ d: "A", s: 80 }, { d: "A", s: 90 }, { d: "B", s: 70 }], (x) => x.d, (x) => x.s);
    expect(r).toEqual([
      { key: "A", average: 85, count: 2 },
      { key: "B", average: 70, count: 1 },
    ]);
  });
});

describe("import: сар", () => {
  it.each([
    ["2026-10", "2026-10"],
    ["2026-10-01", "2026-10"],
    ["2026/9", "2026-09"],
    ["2026.09", "2026-09"],
  ])("%s -> %s", (raw, out) => expect(normalizePeriod(raw)).toBe(out));

  it.each([["2026-13"], ["10-2026"], ["abc"], [""]])("%s буруу", (raw) => expect(normalizePeriod(raw)).toBeNull());
});

describe("import: мөр шалгах", () => {
  const table = (rows: Record<string, string>[]) => ({
    headers: ["employee_email", "kpi_code", "period", "actual_value"],
    rows: rows.map((data, i) => ({ rowNumber: i + 2, data })),
  });

  it("зөв мөрийг хүлээн авч, алдаатайг мөрийн дугаартай нь буцаана", () => {
    const { rows, errors } = normalizeRows(
      table([
        { employee_email: "Bold@Example.mn", kpi_code: "sales_quota", period: "2026-10", actual_value: "18 400 000" },
        { employee_email: "", kpi_code: "X", period: "2026-10", actual_value: "1" },
        { employee_email: "a@b.mn", kpi_code: "X", period: "2026-1x", actual_value: "1" },
        { employee_email: "a@b.mn", kpi_code: "X", period: "2026-10", actual_value: "abc" },
        { employee_email: "a@b.mn", kpi_code: "X", period: "2026-10", actual_value: "-5" },
        { employee_email: "bold@example.mn", kpi_code: "SALES_QUOTA", period: "2026-10", actual_value: "1" },
      ]),
    );
    expect(rows).toEqual([{ rowNumber: 2, email: "bold@example.mn", kpiCode: "SALES_QUOTA", period: "2026-10", value: 18400000 }]);
    expect(errors.map((e) => e.row)).toEqual([3, 4, 5, 6, 7]);
    expect(errors[4].message).toMatch(/Давхардсан/);
  });

  it("таслалтай аравтын тоог хүлээн авна", () => {
    const { rows } = normalizeRows(table([{ employee_email: "a@b.mn", kpi_code: "K", period: "2026-10", actual_value: "92,5" }]));
    expect(rows[0].value).toBe(92.5);
  });

  it("дутуу багана бол алдаа", () => {
    expect(() => normalizeRows({ headers: ["email", "kpi"], rows: [] })).toThrow(/Дутуу багана/);
  });
});

describe("файл унших", () => {
  it("CSV: BOM ба кирилл", async () => {
    const csv = "﻿employee_email,kpi_code,period,actual_value\nbold@example.mn,ATTENDANCE,2026-10,95\n";
    const t = await parseTable(Buffer.from(csv, "utf8"), "x.csv");
    expect(t.headers).toEqual(["employee_email", "kpi_code", "period", "actual_value"]);
    expect(t.rows).toHaveLength(1);
    expect(t.rows[0].data.kpi_code).toBe("ATTENDANCE");
  });

  it("CSV: ; тусгаарлагч", async () => {
    const t = await parseTable(Buffer.from("Имэйл;KPI код;Сар;Бодит утга\na@b.mn;K;2026-10;5\n"), "x.csv");
    expect(t.headers).toEqual(["имэйл", "kpi_код", "сар", "бодит_утга"]);
    expect(t.rows[0].data["бодит_утга"]).toBe("5");
  });

  it("XLSX: огноо ба тоон нүд", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("s");
    ws.addRow(["employee_email", "kpi_code", "period", "actual_value"]);
    ws.addRow(["a@b.mn", "K", new Date(Date.UTC(2026, 9, 1)), 42]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const t = await parseTable(buf, "x.xlsx");
    expect(normalizeRows(t).rows[0]).toMatchObject({ period: "2026-10", value: 42 });
  });

  it("дэмжигдээгүй өргөтгөл", async () => {
    await expect(parseTable(Buffer.from("x"), "x.txt")).rejects.toThrow(/csv/);
  });
});
