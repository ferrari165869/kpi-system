/**
 * Туршилтын өгөгдөл (seed).
 * Ажиллуулах: npm run db:seed   (эсвэл npx prisma migrate reset: сан дахин үүсгээд seed хийнэ)
 *
 * Агуулга:
 *  - 3 хэлтэс, 4 албан тушаал, 7 KPI, жин (албан тушаал тус бүрт нийлбэр 100%)
 *  - 4 үнэлгээний түвшин
 *  - 1 админ, 1 менежер, 5 борлуулалтын ажилтан (бүгд нэвтрэх эрхтэй)
 *  - 2026-08, 09, 10 саруудын зорилт, бодит утга
 *  - Болдын 2026-10 сар: тайлангийн 3.4 хэсгийн жишээ (биелэлт 92/80/88/75/90/95 → нийт 87.9)
 *  - 3 сарын оноог урьдчилан тооцоолно (dashboard эхнээс нь өгөгдөлтэй байхын тулд)
 */
import { Role, Direction, BscPerspective, KpiType, Frequency, ActualSource } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { calculateEmployeeScore } from "../src/services/scoreService";

const d = (iso: string) => new Date(iso + "T00:00:00.000Z");
const hash = (pw: string) => bcrypt.hashSync(pw, 10);

async function clearAll() {
  // Хамаарлын дарааллаар (хүүхэд хүснэгтээс эхлээд)
  await prisma.scoreDetail.deleteMany();
  await prisma.performanceScore.deleteMany();
  await prisma.kpiActual.deleteMany();
  await prisma.importBatch.deleteMany();
  await prisma.target.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.positionKpi.deleteMany();
  await prisma.user.deleteMany();
  await prisma.employee.updateMany({ data: { managerId: null } });
  await prisma.employee.deleteMany();
  await prisma.kpiDefinition.deleteMany();
  await prisma.ratingLevel.deleteMany();
  await prisma.position.deleteMany();
  await prisma.department.updateMany({ data: { parentId: null } });
  await prisma.department.deleteMany();
}

async function main() {
  await clearAll();

  // ---------- Хэлтэс ----------
  const admDept = await prisma.department.create({ data: { name: "Захиргаа" } });
  const salesDept = await prisma.department.create({ data: { name: "Борлуулалтын хэлтэс" } });
  const retailDept = await prisma.department.create({ data: { name: "Жижиглэн борлуулалт", parentId: salesDept.id } });

  // ---------- Албан тушаал ----------
  const posAdmin = await prisma.position.create({ data: { name: "Системийн админ", description: "Тохиргоо, хэрэглэгч, эрхийн удирдлага" } });
  const posManager = await prisma.position.create({ data: { name: "Борлуулалтын менежер", description: "Борлуулалтын багийг удирдана" } });
  const posRep = await prisma.position.create({ data: { name: "Борлуулалтын ажилтан", description: "Харилцагчтай ажиллаж борлуулалт хийнэ" } });
  await prisma.position.create({ data: { name: "Борлуулалтын туслах", description: "Дуудлага, бүртгэл, дэмжлэг" } });

  // ---------- KPI лавлах ----------
  const kpi = {
    quota: await prisma.kpiDefinition.create({ data: { code: "SALES_QUOTA", name: "Борлуулалтын төлөвлөгөөний биелэлт", unit: "₮", formulaType: "RATIO", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.FINANCIAL, kpiType: KpiType.LAGGING, frequency: Frequency.MONTHLY } }),
    newCust: await prisma.kpiDefinition.create({ data: { code: "NEW_CUSTOMERS", name: "Шинэ харилцагч татсан тоо", unit: "тоо", formulaType: "SUM", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.CUSTOMER, kpiType: KpiType.LAGGING, frequency: Frequency.MONTHLY } }),
    retention: await prisma.kpiDefinition.create({ data: { code: "RETENTION", name: "Харилцагч хадгалалт, сэтгэл ханамж", unit: "%", formulaType: "RATIO", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.CUSTOMER, kpiType: KpiType.LAGGING, frequency: Frequency.MONTHLY } }),
    winRate: await prisma.kpiDefinition.create({ data: { code: "WIN_RATE", name: "Хөрвүүлэлтийн хувь (win rate)", unit: "%", formulaType: "RATIO", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.PROCESS, kpiType: KpiType.LEADING, frequency: Frequency.MONTHLY } }),
    activity: await prisma.kpiDefinition.create({ data: { code: "ACTIVITY", name: "Идэвх (дуудлага, уулзалт, CRM ашиглалт)", unit: "тоо", formulaType: "SUM", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.PROCESS, kpiType: KpiType.LEADING, frequency: Frequency.MONTHLY } }),
    attendance: await prisma.kpiDefinition.create({ data: { code: "ATTENDANCE", name: "Ирц, сахилга бат (менежерийн үнэлгээ)", unit: "оноо", formulaType: "MANUAL", direction: Direction.HIGHER_BETTER, bscPerspective: BscPerspective.LEARNING, kpiType: KpiType.LEADING, frequency: Frequency.MONTHLY } }),
    cycle: await prisma.kpiDefinition.create({ data: { code: "SALES_CYCLE", name: "Борлуулалтын мөчлөгийн урт", unit: "хоног", formulaType: "AVG", direction: Direction.LOWER_BETTER, bscPerspective: BscPerspective.PROCESS, kpiType: KpiType.LEADING, frequency: Frequency.MONTHLY } }),
  };

  // ---------- Албан тушаал тус бүрийн KPI ба жин (нийлбэр 100) ----------
  const repWeights: [number, number][] = [
    [kpi.quota.id, 35], [kpi.newCust.id, 15], [kpi.retention.id, 15],
    [kpi.winRate.id, 10], [kpi.activity.id, 15], [kpi.attendance.id, 10],
  ];
  for (const [kpiId, w] of repWeights) {
    await prisma.positionKpi.create({ data: { positionId: posRep.id, kpiId, weightPercent: w } });
  }
  const mgrWeights: [number, number][] = [
    [kpi.quota.id, 40], [kpi.winRate.id, 20], [kpi.retention.id, 15], [kpi.cycle.id, 15], [kpi.activity.id, 10],
  ];
  for (const [kpiId, w] of mgrWeights) {
    await prisma.positionKpi.create({ data: { positionId: posManager.id, kpiId, weightPercent: w } });
  }

  // ---------- Үнэлгээний түвшин ----------
  // Дээд түвшний max 120: cap 120% үед нийт оноо 100-аас давж болно
  const levels = [
    { name: "Маш сайн", minScore: 90, maxScore: 120, recommendedAction: "Урамшуулал, нөөц удирдлагын жагсаалтад нэр дэвшүүлэх" },
    { name: "Сайн", minScore: 75, maxScore: 89.99, recommendedAction: "Тогтвортой гүйцэтгэлийг дэмжих, хөгжлийн зорилт тодорхойлох" },
    { name: "Хангалттай", minScore: 60, maxScore: 74.99, recommendedAction: "Сул талыг тодорхойлж, менежертэй 1:1 уулзалт хийх" },
    { name: "Сайжруулах шаардлагатай", minScore: 0, maxScore: 59.99, recommendedAction: "Сургалтын хэрэгцээний шинжилгээ, сайжруулах төлөвлөгөө" },
  ];
  for (const l of levels) await prisma.ratingLevel.create({ data: l });

  // ---------- Ажилтан ба хэрэглэгч ----------
  const adminEmp = await prisma.employee.create({
    data: { departmentId: admDept.id, positionId: posAdmin.id, fullName: "Системийн админ", email: "admin@example.mn", hireDate: d("2023-01-10") },
  });
  const mgrEmp = await prisma.employee.create({
    data: { departmentId: salesDept.id, positionId: posManager.id, fullName: "Бат-Эрдэнэ Дорж", email: "manager@example.mn", hireDate: d("2022-03-01") },
  });
  await prisma.user.create({ data: { employeeId: adminEmp.id, username: "admin", passwordHash: hash("Admin123!"), role: Role.ADMIN } });
  await prisma.user.create({ data: { employeeId: mgrEmp.id, username: "manager", passwordHash: hash("Manager123!"), role: Role.MANAGER } });

  const reps = [
    { username: "bold", name: "Болд Ганбаатар", email: "bold@example.mn", hire: "2023-05-15" },
    { username: "saraa", name: "Сараа Түвшин", email: "saraa@example.mn", hire: "2023-09-01" },
    { username: "tulga", name: "Тулга Эрдэнэ", email: "tulga@example.mn", hire: "2024-02-12" },
    { username: "nomin", name: "Номин Баяр", email: "nomin@example.mn", hire: "2024-07-01" },
    { username: "ganaa", name: "Ганаа Сүх", email: "ganaa@example.mn", hire: "2026-08-03" }, // шинэ ажилтан (ramp-up)
  ];
  const repEmps: { id: number; username: string }[] = [];
  for (const r of reps) {
    const e = await prisma.employee.create({
      data: { departmentId: retailDept.id, positionId: posRep.id, managerId: mgrEmp.id, fullName: r.name, email: r.email, hireDate: d(r.hire) },
    });
    await prisma.user.create({ data: { employeeId: e.id, username: r.username, passwordHash: hash("Employee123!"), role: Role.EMPLOYEE } });
    repEmps.push({ id: e.id, username: r.username });
  }

  // ---------- Зорилт ба бодит утга ----------
  const periods = ["2026-08-01", "2026-09-01", "2026-10-01"];
  const targets = { quota: 20_000_000, newCust: 10, retention: 100, winRate: 40, activity: 200, attendance: 100 };
  // Ажилтан бүрийн суурь биелэлт (сар бүр бага зэрэг өснө)
  const base: Record<string, number> = { bold: 0.86, saraa: 0.95, tulga: 0.78, nomin: 1.02, ganaa: 0.65 };

  for (const e of repEmps) {
    for (let i = 0; i < periods.length; i++) {
      const period = d(periods[i]);
      if (e.username === "ganaa" && i === 0) continue; // 8-р сард ажилд ороогүй
      for (const [key, kpiDef] of [
        ["quota", kpi.quota], ["newCust", kpi.newCust], ["retention", kpi.retention],
        ["winRate", kpi.winRate], ["activity", kpi.activity], ["attendance", kpi.attendance],
      ] as const) {
        const target = targets[key];
        await prisma.target.create({ data: { employeeId: e.id, kpiId: kpiDef.id, period, targetValue: target } });
      }
    }
  }

  const actualRow = (employeeId: number, kpiId: number, period: Date, value: number, source: ActualSource = ActualSource.MANUAL) =>
    prisma.kpiActual.create({ data: { employeeId, kpiId, period, actualValue: value, source } });

  for (const e of repEmps) {
    for (let i = 0; i < periods.length; i++) {
      if (e.username === "ganaa" && i === 0) continue;
      const period = d(periods[i]);

      if (e.username === "bold" && i === 2) {
        // Тайлангийн 3.4 жишээ: биелэлт 92 / 80 / 88 / 75 / 90 / 95
        await actualRow(e.id, kpi.quota.id, period, 18_400_000);
        await actualRow(e.id, kpi.newCust.id, period, 8);
        await actualRow(e.id, kpi.retention.id, period, 88);
        await actualRow(e.id, kpi.winRate.id, period, 30);
        await actualRow(e.id, kpi.activity.id, period, 180);
        await actualRow(e.id, kpi.attendance.id, period, 95);
        continue;
      }

      const f = base[e.username] + i * 0.03; // сар бүр 3%-иар сайжирна
      const att = Math.min(100, Math.round(90 + (base[e.username] - 0.65) * 15 + i));
      await actualRow(e.id, kpi.quota.id, period, Math.round(targets.quota * f));
      await actualRow(e.id, kpi.newCust.id, period, Math.round(targets.newCust * f));
      await actualRow(e.id, kpi.retention.id, period, Math.min(100, Math.round(targets.retention * (0.8 + (f - 0.65) * 0.5))));
      await actualRow(e.id, kpi.winRate.id, period, Math.round(targets.winRate * f));
      await actualRow(e.id, kpi.activity.id, period, Math.round(targets.activity * f));
      await actualRow(e.id, kpi.attendance.id, period, att);
    }
  }

  // Оноог урьдчилан тооцоолно (зорилт/бодит дутуу ажилтан алгасагдана)
  const all = await prisma.employee.findMany({ where: { isActive: true }, orderBy: { id: "asc" } });
  let calculated = 0;
  for (const p of periods) {
    for (const emp of all) {
      const r = await calculateEmployeeScore(emp.id, d(p));
      if (r.status === "CALCULATED") calculated++;
    }
  }

  const counts = {
    scores: calculated,
    departments: await prisma.department.count(),
    positions: await prisma.position.count(),
    employees: await prisma.employee.count(),
    users: await prisma.user.count(),
    kpiDefinitions: await prisma.kpiDefinition.count(),
    positionKpis: await prisma.positionKpi.count(),
    targets: await prisma.target.count(),
    kpiActuals: await prisma.kpiActual.count(),
    ratingLevels: await prisma.ratingLevel.count(),
  };
  console.log("Seed дууслаа:", counts);
  console.log("Нэвтрэх: admin/Admin123!, manager/Manager123!, bold/Employee123! (болон saraa, tulga, nomin, ganaa)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
