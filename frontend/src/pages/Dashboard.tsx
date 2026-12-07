import { Link, useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, download, errorText } from "../lib/api";
import { fmt, PERSPECTIVE, PERSPECTIVE_ORDER, periodLabel } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Dashboard as Data } from "../lib/types";
import { Bar, Empty, ErrorBox, LevelChip, Loading, PageHead, PeriodSelect, Ribbon, RibbonLegend } from "../ui";
import { useState } from "react";

interface Alerts {
  kpiAlerts: { employeeId: number; fullName: string; kpiName: string; achievementPct: number }[];
  lowScores: { employeeId: number; fullName: string; totalScore: number }[];
  threshold: number;
  lowTotal: number;
}

export default function Dashboard() {
  const [sp, setSp] = useSearchParams();
  const period = sp.get("period");
  const { data, error, loading } = useAsync(() => api<Data>(`/analytics/dashboard${period ? `?period=${period}` : ""}`), [period]);
  const alerts = useAsync(() => (data?.period ? api<Alerts>(`/analytics/alerts?period=${data.period}&threshold=70`) : Promise.resolve(null)), [data?.period]);
  const [exportError, setExportError] = useState<string | null>(null);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;

  const { summary, ranking, levels } = data;
  const marks = levels.filter((l) => l.minScore > 0).map((l) => ({ value: l.minScore, label: l.name }));
  const q = data.period ? `?period=${data.period}` : "";

  return (
    <>
      <PageHead
        title="Багийн гүйцэтгэл"
        note={
          data.period
            ? `${periodLabel(data.period)}: ${summary.rated} ажилтан үнэлэгдсэн, дундаж оноо ${fmt(summary.average)}.` +
              (summary.unrated > 0 ? ` ${summary.unrated} ажилтны оноо тооцоолоогүй.` : "")
            : "Оноо хараахан тооцоолоогүй байна."
        }
      >
        <PeriodSelect periods={data.periods} value={data.period} onChange={(p) => setSp({ period: p })} />
        {data.period ? (
          <button className="btn" onClick={() => download(`/export/scores.xlsx?period=${data.period}`, `kpi_report_${data.period}.xlsx`).catch((e) => setExportError(errorText(e)))}>
            Excel татах
          </button>
        ) : null}
      </PageHead>
      {exportError ? <ErrorBox message={exportError} /> : null}

      {ranking.length === 0 ? (
        <Empty>
          Энэ сарын оноо байхгүй байна. <Link to="/data">Өгөгдөл оруулаад</Link> оноог тооцоолно уу.
        </Empty>
      ) : (
        <section className="card ledger" aria-label="Ажилтнуудын оноо">
          <div className="ledger-head">
            <span>Ажилтан</span>
            <div className="axis">
              <RibbonLegend />
              <div className="ticks">
                {marks.map((m) => (
                  <span key={m.value} style={{ left: `${(m.value / 120) * 100}%` }}>{m.value}</span>
                ))}
              </div>
            </div>
            <span className="num">Оноо</span>
            <span>Түвшин</span>
          </div>
          {ranking.map((r, i) => (
            <Link key={r.employeeId} to={`/employees/${r.employeeId}${q}`} className="ledger-row">
              <span className="who">
                <b>{r.fullName}</b>
                <small>{r.position}, {r.department}</small>
              </span>
              <Ribbon
                parts={r.parts.map((p) => ({ label: PERSPECTIVE[p.perspective].name, value: p.value, color: PERSPECTIVE[p.perspective].color }))}
                marks={marks}
              />
              <span className="num score">{fmt(r.totalScore)}</span>
              <LevelChip name={r.level} levels={levels} />
              <span className="sr-only">{i + 1}-р байр</span>
            </Link>
          ))}
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <h2>Чиг хандлага</h2>
          <p className="note">Багийн дундаж оноо сараар.</p>
          {data.trend.length < 2 ? (
            <Empty>Чиг хандлага харахад дор хаяж 2 сарын оноо хэрэгтэй.</Empty>
          ) : (
            <div className="chart" role="img" aria-label={"Дундаж оноо: " + data.trend.map((t) => `${t.period} ${fmt(t.average)}`).join(", ")}>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={data.trend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="#DCE0D8" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} stroke="#8A9299" />
                  <YAxis domain={[0, 120]} ticks={[0, 60, 75, 90, 120]} tick={{ fontSize: 12 }} stroke="#8A9299" />
                  <Tooltip formatter={(v: number) => [fmt(v, 2), "Дундаж оноо"]} />
                  <Line type="monotone" dataKey="average" stroke="#0E5A6B" strokeWidth={2.5} dot={{ r: 4, fill: "#0E5A6B" }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Түвшнээр</h2>
          <ul className="rows">
            {data.distribution.map((d) => (
              <li key={d.levelId}>
                <LevelChip name={d.level} levels={levels} />
                <Bar value={d.count} max={Math.max(1, summary.rated)} mark={null} color="var(--ink-soft)" />
                <span className="num">{d.count}</span>
              </li>
            ))}
          </ul>
          {data.departments.length > 0 ? (
            <>
              <h2 className="sub">Хэлтсээр, дундаж оноо</h2>
              <ul className="rows">
                {data.departments.map((d) => (
                  <li key={d.department}>
                    <span className="label">{d.department}</span>
                    <Bar value={d.average} />
                    <span className="num">{fmt(d.average)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>Балансжуулсан үзүүлэлтийн өнцгөөр</h2>
          <p className="note">KPI-ийн дундаж биелэлт, 100% нь зорилт.</p>
          <ul className="rows">
            {PERSPECTIVE_ORDER.map((p) => {
              const v = data.bsc.find((b) => b.perspective === p)?.average ?? 0;
              return (
                <li key={p}>
                  <span className="label">{PERSPECTIVE[p].name}</span>
                  <Bar value={v} color={PERSPECTIVE[p].color} />
                  <span className="num">{fmt(v)}%</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card">
          <h2>Анхаарах зүйл</h2>
          {alerts.data ? (
            alerts.data.kpiAlerts.length === 0 && alerts.data.lowScores.length === 0 ? (
              <Empty>Зорилтоос {alerts.data.threshold}%-иас доош хоцорсон KPI алга.</Empty>
            ) : (
              <>
                <p className="note">Биелэлт {alerts.data.threshold}%-иас доош KPI.</p>
                <ul className="alerts">
                  {alerts.data.lowScores.map((s) => (
                    <li key={`t${s.employeeId}`}>
                      <Link to={`/employees/${s.employeeId}?period=${data.period}`}>{s.fullName}</Link>
                      <span>Нийт оноо {fmt(s.totalScore)}, {alerts.data!.lowTotal}-аас доош</span>
                    </li>
                  ))}
                  {alerts.data.kpiAlerts.slice(0, 8).map((a, i) => (
                    <li key={i}>
                      <Link to={`/employees/${a.employeeId}?period=${data.period}`}>{a.fullName}</Link>
                      <span>{a.kpiName}: {fmt(a.achievementPct)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : null}
        </section>
      </div>
    </>
  );
}
