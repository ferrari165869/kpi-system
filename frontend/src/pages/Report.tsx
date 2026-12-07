import { useSearchParams } from "react-router-dom";
import { api, download } from "../lib/api";
import { useAuth } from "../auth";
import { fmt, periodLabel } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Dashboard, ScoreFull } from "../lib/types";
import { ErrorBox, Loading, PageHead, PeriodSelect } from "../ui";
import { useState } from "react";
import { errorText } from "../lib/api";

export default function Report() {
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const meta = useAsync(() => api<Dashboard>("/analytics/dashboard"), []);
  const period = sp.get("period") ?? meta.data?.period ?? null;
  const report = useAsync(() => (period ? api<{ items: ScoreFull[] }>(`/scores/report?period=${period}`) : Promise.resolve(null)), [period]);
  const [err, setErr] = useState<string | null>(null);

  if (meta.error) return <ErrorBox message={meta.error} />;
  if (!meta.data) return <Loading />;

  return (
    <>
      <PageHead title="Тайлан" note={period ? `${periodLabel(period)}, ${user?.role === "EMPLOYEE" ? "таны оноо" : "ажилтан бүрийн оноо ба задаргаа"}` : "Оноо тооцоолоогүй байна"}>
        <span className="no-print inline-actions">
          <PeriodSelect periods={meta.data.periods} value={period} onChange={(p) => setSp({ period: p })} />
          {period ? <button className="btn" onClick={() => download(`/export/scores.xlsx?period=${period}`, `kpi_report_${period}.xlsx`).catch((e) => setErr(errorText(e)))}>Excel татах</button> : null}
          <button className="btn primary" onClick={() => window.print()} disabled={!report.data}>PDF болгох</button>
        </span>
      </PageHead>
      {err ? <ErrorBox message={err} /> : null}
      <p className="note no-print">«PDF болгох» дарахад хэвлэх цонх нээгдэнэ. Хэвлэгчээр «PDF болгон хадгалах» гэснийг сонгоно.</p>
      {report.error ? <ErrorBox message={report.error} /> : null}
      {report.data?.items.map((s) => (
        <section key={s.id} className="card report-block">
          <h2>{s.employee.fullName}</h2>
          <p className="note">{s.employee.position.name}, {s.employee.department.name}. Нийт оноо <b>{fmt(s.totalScore)}</b>, түвшин <b>{s.level?.name ?? "–"}</b></p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>KPI</th><th className="num">Зорилт</th><th className="num">Бодит</th><th className="num">Биелэлт</th><th className="num">Жин</th><th className="num">Оноо</th></tr></thead>
              <tbody>
                {s.details.map((d) => (
                  <tr key={d.id}>
                    <td>{d.kpi.name}</td>
                    <td className="num">{fmt(d.targetValue, 2)}</td>
                    <td className="num">{fmt(d.actualValue, 2)}</td>
                    <td className="num">{fmt(d.achievementPct)}%</td>
                    <td className="num">{fmt(d.weightPercent)}%</td>
                    <td className="num">{fmt(d.weightedScore, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {s.level?.recommendedAction ? <p className="note">Зөвлөмж: {s.level.recommendedAction}</p> : null}
        </section>
      ))}
    </>
  );
}
