import express from "express";
import cors from "cors";
import { config } from "./config";
import { prisma } from "./lib/prisma";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { departmentsRouter } from "./routes/departments";
import { positionsRouter } from "./routes/positions";
import { kpisRouter } from "./routes/kpis";
import { employeesRouter } from "./routes/employees";
import { targetsRouter } from "./routes/targets";
import { actualsRouter } from "./routes/actuals";
import { scoresRouter } from "./routes/scores";
import { importsRouter } from "./routes/imports";
import { integrationsRouter } from "./routes/integrations";
import { levelsRouter } from "./routes/levels";
import { qualityRouter } from "./routes/quality";
import { auditLogsRouter } from "./routes/auditLogs";
import { analyticsRouter } from "./routes/analytics";
import { exportsRouter } from "./routes/exports";
import { errorHandler, notFoundHandler } from "./middleware/error";

const app = express();
app.use(cors());
app.use(express.json());

// Серверийн болон мэдээллийн сангийн холболтыг шалгах
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [employees, kpis] = await Promise.all([prisma.employee.count(), prisma.kpiDefinition.count()]);
    res.json({ status: "ok", database: "connected", employees, kpis });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", database: "disconnected" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/positions", positionsRouter);
app.use("/api/kpis", kpisRouter);
app.use("/api/employees", employeesRouter);
app.use("/api/targets", targetsRouter);
app.use("/api/actuals", actualsRouter);
app.use("/api/scores", scoresRouter);
app.use("/api/imports", importsRouter);
app.use("/api/integrations", integrationsRouter);
app.use("/api/rating-levels", levelsRouter);
app.use("/api/quality-ratings", qualityRouter);
app.use("/api/audit-logs", auditLogsRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/export", exportsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`KPI backend ажиллаж байна: http://localhost:${config.port}/api/health`);
});
