// Системийн бүрэн сценарийн шалгалт (Өдөр 7). Ажиллуулах: npm run smoke  (сервер асаалттай байх ёстой)
// АНХААР: өгөгдөл өөрчилнө. Дууссаны дараа `npm run db:seed`-ээр анхны төлөвт буцаана.
import ExcelJS from "exceljs";

const BASE = process.env.API_URL ?? "http://localhost:3000/api";
const API_KEY = process.env.INTEGRATION_API_KEY ?? "dev-integration-key-change-me";
let passed = 0;
const failures = [];

async function api(method, path, { token, body, form, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { h["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  const type = res.headers.get("content-type") ?? "";
  let data = null;
  if (type.includes("application/json")) data = await res.json();
  else data = Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, type, res };
}

function check(name, cond, extra = "") {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failures.push(name); console.log(`  ✗ ${name} ${extra}`); }
}
const section = (t) => console.log(`\n${t}`);
const login = async (username, password) => (await api("POST", "/auth/login", { body: { username, password } })).data;
const csvForm = (text, name = "t.csv") => { const f = new FormData(); f.append("file", new Blob([text], { type: "text/csv" }), name); return f; };

async function main() {
  section("1. Эрүүл мэнд, нэвтрэлт, эрх");
  const health = await api("GET", "/health");
  check("health: холбогдсон, 7 ажилтан, 7 KPI", health.data.status === "ok" && health.data.employees === 7 && health.data.kpis === 7, JSON.stringify(health.data));

  const admin = await login("admin", "Admin123!");
  const mgr = await login("manager", "Manager123!");
  const bold = await login("bold", "Employee123!");
  check("admin, manager, bold нэвтэрнэ", admin.token && mgr.token && bold.token);
  check("буруу нууц үг -> 401", (await api("POST", "/auth/login", { body: { username: "admin", password: "x" } })).status === 401);
  check("токенгүй -> 401", (await api("GET", "/employees")).status === 401);
  check("EMPLOYEE /users -> 403", (await api("GET", "/users", { token: bold.token })).status === 403);
  check("ADMIN /users -> 200", (await api("GET", "/users", { token: admin.token })).status === 200);
  check("/auth/me ажиллана", (await api("GET", "/auth/me", { token: bold.token })).data.username === "bold");

  section("2. Эрхийн хүрээ (scope)");
  const empA = (await api("GET", "/employees", { token: admin.token })).data;
  const empM = (await api("GET", "/employees", { token: mgr.token })).data;
  const empB = (await api("GET", "/employees", { token: bold.token })).data;
  check("ADMIN 7 ажилтан харна", empA.length === 7);
  check("MANAGER өөрийн баг + өөрийгөө (6) харна", empM.length === 6, String(empM.length));
  check("EMPLOYEE зөвхөн өөрийгөө харна", empB.length === 1 && empB[0].user.username === "bold");
  const boldId = empB[0].id;
  const saraaId = empA.find((e) => e.user?.username === "saraa").id;
  const adminEmpId = empA.find((e) => e.user?.username === "admin").id;
  check("EMPLOYEE бусдын мэдээлэл -> 403", (await api("GET", `/employees/${saraaId}`, { token: bold.token })).status === 403);

  section("3. Албан тушаал, жин, KPI");
  const positions = (await api("GET", "/positions", { token: admin.token })).data;
  const rep = positions.find((p) => p.name === "Борлуулалтын ажилтан");
  check("ажилтны жингийн нийлбэр 100", rep.totalWeight === 100 && rep.kpiCount === 6);
  const repKpis = (await api("GET", `/positions/${rep.id}/kpis`, { token: admin.token })).data;
  const badW = await api("PUT", `/positions/${rep.id}/kpis`, { token: admin.token, body: { items: repKpis.items.slice(0, 2).map((i) => ({ kpiId: i.kpiId, weightPercent: 30 })) } });
  check("жингийн нийлбэр 100 биш -> 400", badW.status === 400 && /100/.test(badW.data.error), JSON.stringify(badW.data));
  const goodW = await api("PUT", `/positions/${rep.id}/kpis`, { token: admin.token, body: { items: repKpis.items.map((i) => ({ kpiId: i.kpiId, weightPercent: Number(i.weightPercent) })) } });
  check("зөв жин хадгална", goodW.status === 200 && goodW.data.totalWeight === 100);
  const kpiBody = { code: "TEST_KPI", name: "Тест", unit: "тоо", formulaType: "SUM", direction: "HIGHER_BETTER", bscPerspective: "PROCESS", kpiType: "LEADING", frequency: "MONTHLY" };
  const k1 = await api("POST", "/kpis", { token: admin.token, body: kpiBody });
  check("KPI үүснэ", k1.status === 201);
  check("давхар код -> 409", (await api("POST", "/kpis", { token: admin.token, body: kpiBody })).status === 409);
  check("EMPLOYEE KPI үүсгэж чадахгүй -> 403", (await api("POST", "/kpis", { token: bold.token, body: { ...kpiBody, code: "X1" } })).status === 403);
  check("KPI устгана", (await api("DELETE", `/kpis/${k1.data.id}`, { token: admin.token })).status === 204);
  check("хэт урт/буруу код -> 400", (await api("POST", "/kpis", { token: admin.token, body: { ...kpiBody, code: "bad code" } })).status === 400);

  section("4. Оноо тооцоолол (тайлангийн жишээ 87.9)");
  const calc = await api("POST", "/scores/calculate", { token: admin.token, body: { period: "2026-10" } });
  check("10-р сар: 5 ажилтан тооцогдоно, 2 алгасагдана", calc.data.calculated === 5 && calc.data.skipped === 2, JSON.stringify(calc.data.results?.map((r) => r.status)));
  const calcAug = await api("POST", "/scores/calculate", { token: admin.token, body: { period: "2026-08" } });
  const ganaaAug = calcAug.data.results.find((r) => r.fullName.startsWith("Ганаа"));
  check("шинэ ажилтан ганаа 8-р сард INCOMPLETE", ganaaAug.status === "INCOMPLETE" && ganaaAug.missing.length === 6);
  let det = (await api("GET", `/scores/${boldId}/2026-10`, { token: bold.token })).data;
  check("болд 2026-10 = 87.9, түвшин Сайн", Number(det.totalScore) === 87.9 && det.level.name === "Сайн", `${det.totalScore} ${det.level?.name}`);
  check("задаргаа 6 KPI, жигнэсэн нийлбэр 87.9", det.details.length === 6 && Math.round(det.details.reduce((s, d) => s + Number(d.weightedScore), 0) * 100) / 100 === 87.9);
  check("бусдын оноог харах -> 403", (await api("GET", `/scores/${saraaId}/2026-10`, { token: bold.token })).status === 403);
  check("ажилтан оноо тооцоолж чадахгүй -> 403", (await api("POST", "/scores/calculate", { token: bold.token, body: { period: "2026-10" } })).status === 403);

  section("5. Зорилт, бодит утга, чанарын үнэлгээ");
  const quota = repKpis.items.find((i) => i.kpi.code === "SALES_QUOTA").kpiId;
  const actPut = await api("PUT", "/actuals", { token: mgr.token, body: { employeeId: boldId, kpiId: quota, period: "2026-10", actualValue: 20000000 } });
  check("менежер өөрийн ажилтны бодит утга засна", actPut.status === 200);
  check("менежер багийн бус хүнд -> 403", (await api("PUT", "/actuals", { token: mgr.token, body: { employeeId: adminEmpId, kpiId: quota, period: "2026-10", actualValue: 1 } })).status === 403);
  check("ажилтан бодит утга оруулж чадахгүй -> 403", (await api("PUT", "/actuals", { token: bold.token, body: { employeeId: boldId, kpiId: quota, period: "2026-10", actualValue: 1 } })).status === 403);
  check("сөрөг утга -> 400", (await api("PUT", "/actuals", { token: mgr.token, body: { employeeId: boldId, kpiId: quota, period: "2026-10", actualValue: -1 } })).status === 400);
  check("буруу сар -> 400", (await api("PUT", "/actuals", { token: mgr.token, body: { employeeId: boldId, kpiId: quota, period: "2026-13", actualValue: 1 } })).status === 400);
  await api("POST", "/scores/calculate", { token: mgr.token, body: { period: "2026-10", employeeId: boldId } });
  det = (await api("GET", `/scores/${boldId}/2026-10`, { token: bold.token })).data;
  check("квот 100% болоход нийт 90.7, Маш сайн", Number(det.totalScore) === 90.7 && det.level.name === "Маш сайн", `${det.totalScore} ${det.level?.name}`);

  const q = await api("PUT", "/quality-ratings", { token: mgr.token, body: { employeeId: boldId, period: "2026-10", score: 100 } });
  check("чанарын үнэлгээ (ATTENDANCE) хадгална", q.status === 200 || q.status === 201);
  check("MANUAL биш KPI-д чанарын үнэлгээ -> 400", (await api("PUT", "/quality-ratings", { token: mgr.token, body: { employeeId: boldId, period: "2026-10", kpiCode: "SALES_QUOTA", score: 50 } })).status === 400);
  check("100-аас их оноо -> 400", (await api("PUT", "/quality-ratings", { token: mgr.token, body: { employeeId: boldId, period: "2026-10", score: 101 } })).status === 400);
  await api("POST", "/scores/calculate", { token: mgr.token, body: { period: "2026-10", employeeId: boldId } });
  det = (await api("GET", `/scores/${boldId}/2026-10`, { token: bold.token })).data;
  check("чанарын үнэлгээ 100 болоход нийт 91.2", Number(det.totalScore) === 91.2, String(det.totalScore));

  section("6. CSV/XLSX импорт (FR-06)");
  const tpl = await api("GET", "/imports/template", { token: mgr.token });
  check("загвар файл татагдана (BOM-той CSV)", tpl.status === 200 && tpl.data.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])));
  const csv =
    "employee_email,kpi_code,period,actual_value\n" +
    "bold@example.mn,NEW_CUSTOMERS,2026-10,10\n" +
    "nobody@example.mn,NEW_CUSTOMERS,2026-10,5\n" +
    "bold@example.mn,NEW_CUSTOMERS,2026-1x,5\n" +
    "bold@example.mn,NO_SUCH_KPI,2026-10,5\n" +
    "admin@example.mn,ATTENDANCE,2026-10,90\n";
  const imp = await api("POST", "/imports", { token: mgr.token, form: csvForm(csv) });
  check("1 мөр орно, 4 алдаа (201)", imp.status === 201 && imp.data.imported === 1 && imp.data.errorRows === 4, JSON.stringify(imp.data));
  check("алдаа мөрийн дугаартай", imp.data.errors?.map((e) => e.row).join() === "3,4,5,6");
  check("менежер багийн бус хүний мөр -> алдаа", /багийн ажилтан биш/.test(imp.data.errors?.find((e) => e.row === 6)?.message ?? ""));
  await api("POST", "/scores/calculate", { token: mgr.token, body: { period: "2026-10", employeeId: boldId } });
  det = (await api("GET", `/scores/${boldId}/2026-10`, { token: bold.token })).data;
  check("импортын дараа нийт 94.2", Number(det.totalScore) === 94.2, String(det.totalScore));

  const allBad = await api("POST", "/imports", { token: admin.token, form: csvForm("employee_email,kpi_code,period,actual_value\nx@y.mn,Z,2026-10,1\n") });
  check("бүх мөр алдаатай -> 422 FAILED", allBad.status === 422 && allBad.data.status === "FAILED");
  check("багана дутуу -> 400", (await api("POST", "/imports", { token: admin.token, form: csvForm("email,kpi\na,b\n") })).status === 400);
  check(".txt файл -> 400", (await api("POST", "/imports", { token: admin.token, form: csvForm("a", "x.txt") })).status === 400);
  check("файлгүй -> 400", (await api("POST", "/imports", { token: admin.token, form: new FormData() })).status === 400);
  check("ажилтан импортлож чадахгүй -> 403", (await api("POST", "/imports", { token: bold.token, form: csvForm(csv) })).status === 403);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("data");
  ws.addRow(["employee_email", "kpi_code", "period", "actual_value"]);
  ws.addRow(["saraa@example.mn", "ACTIVITY", new Date(Date.UTC(2026, 9, 1)), 199]);
  const xl = new FormData();
  xl.append("file", new Blob([await wb.xlsx.writeBuffer()]), "data.xlsx");
  const impX = await api("POST", "/imports", { token: admin.token, form: xl });
  check("XLSX импорт (огноотой сар) орно", impX.status === 201 && impX.data.imported === 1, JSON.stringify(impX.data));
  const hist = (await api("GET", "/imports", { token: admin.token })).data;
  check("импортын түүх бүртгэгдсэн", hist.length >= 3 && hist.some((b) => b.source === "XLSX"));

  section("7. Гадаад системийн API (FR-07)");
  const row = { employeeEmail: "tulga@example.mn", kpiCode: "ACTIVITY", period: "2026-10", actualValue: 150 };
  check("түлхүүргүй -> 401", (await api("POST", "/integrations/actuals", { body: { rows: [row] } })).status === 401);
  check("буруу түлхүүр -> 401", (await api("POST", "/integrations/actuals", { headers: { "x-api-key": "nope" }, body: { rows: [row] } })).status === 401);
  const ext = await api("POST", "/integrations/actuals", { headers: { "x-api-key": API_KEY }, body: { rows: [row] } });
  check("зөв түлхүүрээр орно", ext.status === 201 && ext.data.imported === 1, JSON.stringify(ext.data));

  section("8. Үнэлгээний түвшин (FR-10)");
  const levels = (await api("GET", "/rating-levels", { token: admin.token })).data;
  check("4 түвшин", levels.length === 4);
  check("ижил доод оноотой -> 409", (await api("POST", "/rating-levels", { token: admin.token, body: { name: "X", minScore: 75, maxScore: 80 } })).status === 409);
  check("max < min -> 400", (await api("POST", "/rating-levels", { token: admin.token, body: { name: "X", minScore: 50, maxScore: 40 } })).status === 400);
  const newLevel = await api("POST", "/rating-levels", { token: admin.token, body: { name: "Тест", minScore: 65, maxScore: 69.99 } });
  check("шинэ түвшин нэмнэ", newLevel.status === 201);
  check("устгана", (await api("DELETE", `/rating-levels/${newLevel.data.id}`, { token: admin.token })).status === 204);
  check("оноотой түвшин устгахгүй -> 409", (await api("DELETE", `/rating-levels/${levels[0].id}`, { token: admin.token })).status === 409);
  check("ажилтан түвшин өөрчилж чадахгүй -> 403", (await api("POST", "/rating-levels", { token: bold.token, body: { name: "X", minScore: 1, maxScore: 2 } })).status === 403);

  section("9. Dashboard, анхааруулга, чиг хандлага (FR-11, 12, 15)");
  const dash = (await api("GET", "/analytics/dashboard?period=2026-10", { token: admin.token })).data;
  check("dashboard: 5 ажилтан үнэлэгдсэн", dash.summary.rated === 5 && dash.summary.activeEmployees === 7);
  check("түвшний тархалтын нийлбэр 5", dash.distribution.reduce((s, d) => s + d.count, 0) === 5);
  check("жагсаалт буурах эрэмбэтэй, нэгдүгээрт Номин", dash.ranking[0].fullName.startsWith("Номин") && dash.ranking.every((r, i, a) => i === 0 || a[i - 1].totalScore >= r.totalScore));
  check("чиг хандлага 3 сар", dash.trend.length === 3);
  check("BSC 4 өнцөг", dash.bsc.length === 4);
  const dashB = (await api("GET", "/analytics/dashboard", { token: bold.token })).data;
  check("ажилтан зөвхөн өөрийнхийг харна", dashB.summary.rated === 1 && dashB.ranking.length === 1);
  const alerts = (await api("GET", "/analytics/alerts?period=2026-10&threshold=90", { token: admin.token })).data;
  check("анхааруулга: 90%-иас доош KPI жагсаалт, эрэмбэтэй", alerts.kpiAlerts.length > 0 && alerts.kpiAlerts.every((a, i, arr) => a.achievementPct < 90 && (i === 0 || arr[i - 1].achievementPct <= a.achievementPct)));
  const trend = (await api("GET", `/scores?employeeId=${boldId}`, { token: bold.token })).data;
  check("болдын түүхэн оноо 3 сар, огноогоор эрэмбэтэй", trend.length === 3 && trend[0].period === "2026-08");

  section("10. Excel экспорт (FR-14)");
  const ex = await api("GET", "/export/scores.xlsx?period=2026-10", { token: admin.token });
  check("xlsx татагдана", ex.status === 200 && ex.type.includes("spreadsheetml"));
  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.load(ex.data);
  check("'Оноо' хуудсанд 5 ажилтан, 'Задаргаа'-д 30 мөр", wb2.getWorksheet("Оноо").rowCount === 6 && wb2.getWorksheet("Задаргаа").rowCount === 31, `${wb2.getWorksheet("Оноо")?.rowCount}/${wb2.getWorksheet("Задаргаа")?.rowCount}`);
  check("ажилтан зөвхөн өөрийнхөө тайланг авна", (await (async () => { const w = new ExcelJS.Workbook(); await w.xlsx.load((await api("GET", "/export/scores.xlsx?period=2026-10", { token: bold.token })).data); return w.getWorksheet("Оноо").rowCount; })()) === 2);

  section("11. Ажилтан бүртгэх, идэвхгүй болгох");
  const deptId = empA[0].department.id;
  const newEmp = await api("POST", "/employees", { token: admin.token, body: { fullName: "Шинэ Хүн", email: "new@example.mn", departmentId: deptId, positionId: rep.id, managerId: empA.find((e) => e.user?.username === "manager").id, hireDate: "2026-11-01", account: { username: "newbie", password: "Newbie123", role: "EMPLOYEE" } } });
  check("ажилтан + нэвтрэх эрхтэй үүснэ", newEmp.status === 201 && newEmp.data.user.username === "newbie");
  check("шинэ хэрэглэгч нэвтэрнэ", !!(await login("newbie", "Newbie123")).token);
  check("давхар имэйл -> 409", (await api("POST", "/employees", { token: admin.token, body: { fullName: "Давхар", email: "new@example.mn", departmentId: deptId, positionId: rep.id, hireDate: "2026-11-01" } })).status === 409);
  check("идэвхгүй болгоно (устгахгүй)", (await api("DELETE", `/employees/${newEmp.data.id}`, { token: admin.token })).data.isActive === false);
  check("идэвхгүй ажилтан нэвтэрч чадахгүй", (await api("POST", "/auth/login", { body: { username: "newbie", password: "Newbie123" } })).status === 401);
  const chg = await api("POST", "/auth/change-password", { token: bold.token, body: { oldPassword: "Employee123!", newPassword: "Employee123!2" } });
  check("нууц үг солино", chg.status === 200 && !!(await login("bold", "Employee123!2")).token);
  await api("POST", "/auth/change-password", { token: (await login("bold", "Employee123!2")).token, body: { oldPassword: "Employee123!2", newPassword: "Employee123!" } });
  check("сул шинэ нууц үг -> 400", (await api("POST", "/auth/change-password", { token: bold.token, body: { oldPassword: "Employee123!", newPassword: "abc" } })).status === 400);

  section("12. Аудитын лог (FR-16)");
  const logs = (await api("GET", "/audit-logs?pageSize=100", { token: admin.token })).data;
  check("лог бүртгэгдсэн", logs.total > 10);
  check("IMPORT үйлдэл бий", logs.items.some((l) => l.action === "IMPORT"));
  const f = (await api("GET", "/audit-logs?entity=KpiActual&action=UPDATE", { token: admin.token })).data;
  check("шүүлтүүр ажиллана", f.total > 0 && f.items.every((l) => l.entityName === "KpiActual" && l.action === "UPDATE"));
  const upd = logs.items.find((l) => l.entityName === "KpiActual" && l.action === "UPDATE" && l.oldValue && l.newValue);
  check("хуучин/шинэ утга хадгалагдсан", !!upd);
  check("ажилтан/менежер аудит харж чадахгүй -> 403", (await api("GET", "/audit-logs", { token: bold.token })).status === 403 && (await api("GET", "/audit-logs", { token: mgr.token })).status === 403);

  console.log(`\n${"=".repeat(50)}\nТэнцсэн: ${passed}, унасан: ${failures.length}`);
  if (failures.length) { console.log("Унасан:\n - " + failures.join("\n - ")); process.exit(1); }
  console.log("Бүх шалгалт тэнцлээ. Анхны төлөвт буцаахын тулд: npm run db:seed");
}

main().catch((e) => { console.error(e); process.exit(1); });
