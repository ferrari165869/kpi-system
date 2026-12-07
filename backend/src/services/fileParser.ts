import { Readable } from "stream";
import ExcelJS from "exceljs";
import { badRequest } from "../lib/httpError";

export interface ParsedTable {
  headers: string[]; // жижиг үсэгт, зайг _ болгосон
  rows: { rowNumber: number; data: Record<string, string> }[];
}

export const MAX_ROWS = 5000;

const normHeader = (s: string) => s.trim().toLowerCase().replace(/\s+/g, "_");

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v && v.result != null) return cellText(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("").trim();
    if ("text" in v) return String(v.text).trim();
    return "";
  }
  return String(v).trim();
}

// CSV (, эсвэл ; тусгаарлагчтай, UTF-8 BOM-той ч болно) болон XLSX файлыг хүснэгт болгоно
export async function parseTable(buffer: Buffer, fileName: string): Promise<ParsedTable> {
  const lower = fileName.toLowerCase();
  const workbook = new ExcelJS.Workbook();
  let sheet: ExcelJS.Worksheet | undefined;

  try {
    if (lower.endsWith(".xlsx")) {
      await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
      sheet = workbook.worksheets[0];
    } else if (lower.endsWith(".csv")) {
      let buf = buffer;
      if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) buf = buf.subarray(3);
      const firstLine = buf.toString("utf8").split(/\r?\n/, 1)[0] ?? "";
      const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
      sheet = await workbook.csv.read(Readable.from(buf), { parserOptions: { delimiter } });
    } else {
      throw badRequest("Зөвхөн .csv эсвэл .xlsx файл дэмжинэ");
    }
  } catch (e) {
    if (e instanceof Error && "status" in e) throw e;
    throw badRequest("Файлыг уншиж чадсангүй. Формат буруу эсвэл эвдэрсэн байж магадгүй");
  }

  if (!sheet || sheet.rowCount < 1) throw badRequest("Файл хоосон байна");

  const headers: string[] = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col - 1] = normHeader(cellText(cell.value));
  });

  const rows: ParsedTable["rows"] = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const data: Record<string, string> = {};
    let any = false;
    headers.forEach((h, i) => {
      if (!h) return;
      const text = cellText(row.getCell(i + 1).value);
      if (text !== "") any = true;
      data[h] = text;
    });
    if (any) rows.push({ rowNumber: r, data });
    if (rows.length > MAX_ROWS) throw badRequest(`Нэг файлд хамгийн ихдээ ${MAX_ROWS} мөр оруулна`);
  }
  return { headers, rows };
}
