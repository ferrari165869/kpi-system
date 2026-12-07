import { Link, useParams, useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../auth";
import { api } from "../lib/api";
import { DIRECTION_LABEL, fmt, PERSPECTIVE, PERSPECTIVE_ORDER, periodLabel } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Employee, Level, ScoreFull } from "../lib/types";
import { Bar, Empty, ErrorBox, LevelChip, Loading, PageHead, PeriodSelect, Ribbon, RibbonLegend } from "../ui";

type ScoreRow = Omit<ScoreFull, "details">;

export default function EmployeeDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const emp = useAsync(() => api<Employee>(`/employees/${id}`), [id]);
  const scores = useAsync(() => api<ScoreRow[]>(`/scores?employeeId=${id}`), [id]);
  const levels = useAsync(() => api<Level[]>("/rating-levels"), []);

  const periods = scores.data?.map((s) => s.period) ?? [];
  const period = sp.get("period") && periods.includes(sp.get("period")!) ? sp.get("period")! : periods[periods.length - 1] ?? null;
  const detail = useAsync(() => (period ? api<ScoreFull>(`/scores/${id}/${period}`) : Promise.resolve(null)), [id, period]);

  if (emp.error) return <ErrorBox message={emp.error} />;
  if (!emp.data || !levels.data || !scores.data) return <Loading />;
  const lv = levels.data;
  const marks = lv.filter((l) => l.minScore > 0).map((l) => ({ value: Number(l.minScore), label: l.name }));
  const levelsNum = lv.map((l) => ({ ...l, minScore: Number(l.minScore) }));
  const d = detail.data;

  // KPI-үүдийг BSC-ийн өнцгөөр эрэмбэлж туузанд хэсэг болгоно
  const details = d ? [...d.details].sort((a, b) => PERSPECTIVE_ORDER.indexOf(a.kpi.bscPerspective) - PERSPECTIVE_ORDER.indexOf(b.kpi.bscPerspective)) : [];

  return (
    <>
      <PageHead title={emp.data.fullName} note={`${emp.data.position.name}, ${emp.data.department.name}${emp.data.manager ? `. Удирдлага: ${emp.data.manager.fullName}` : ""}`}>
        <PeriodSelect periods={periods} value={period} onChange={(p) => setSp({ period: p })} />
        {user && user.role !== "EMPLOYEE" ? <Link className="btn" to="/employees">Жагсаалт руу</Link> : null}
      </PageHead>

      {!d ? (
        <Empty>
          {emp.data.fullName}-ийн оноо хараахан тооцоолоогүй байна. Менежер зорилт, бодит утгыг оруулж оноог тооцоолсны дараа энд харагдана.
        </Empty>
      ) : (
        <>
          <section className="card hero">
            <div className="hero-top">
              <div className="big-score">
                <span className="num">{fmt(d.totalScore)}</span>
                <small>{periodLabel(d.period)}</small>
              </div>
              <div>
                <LevelChip name={d.level?.name ?? null} levels={levelsNum} />
                {d.level?.recommendedAction ? <p className="advice">{d.level.recommendedAction}</p> : null}
              </div>
            </div>
            <Ribbon
              height={34}
              showLabels
              marks={marks}
              parts={details.map((x) => ({ label: x.kpi.name, value: Number(x.weightedScore), color: PERSPECTIVE[x.kpi.bscPerspective].color }))}
            />
            <div className="ribbon-scale">
              {marks.map((m) => (
                <span key={m.value} style={{ left: `${(m.value / 120) * 100}%` }}><em>{m.label}, </em>{m.value}</span>
              ))}
            </div>
            <RibbonLegend />
            <p className="note">Нийт оноо = Σ (биелэлт × жин). Туузны хэсэг бүр нэг KPI-ийн жигнэсэн оноо.</p>
          </section>

          <section className="card">
            <h2>Оноо яаж бүрдсэн бэ</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>KPI</th>
                    <th className="num">Зорилт</th>
                    <th className="num">Бодит</th>
                    <th className="bar-col">Биелэлт</th>
                    <th className="num">Жин</th>
                    <th className="num">Оноо</th>
                  </tr>
                </thead>
                <tbody>
                  {details.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <span className="dot" style={{ background: PERSPECTIVE[x.kpi.bscPerspective].color }} />
                        {x.kpi.name}
                        <small className="muted block">{PERSPECTIVE[x.kpi.bscPerspective].name}, {DIRECTION_LABEL[x.kpi.direction ?? "HIGHER_BETTER"].toLowerCase()}</small>
                      </td>
                      <td className="num">{fmt(x.targetValue, 2)} <small>{x.kpi.unit}</small></td>
                      <td className="num">{fmt(x.actualValue, 2)} <small>{x.kpi.unit}</small></td>
                      <td className="bar-col">
                        <div className="bar-cell">
                          <Bar value={Number(x.achievementPct)} color={PERSPECTIVE[x.kpi.bscPerspective].color} />
                          <span className="num">{fmt(x.achievementPct)}%</span>
                        </div>
                      </td>
                      <td className="num">{fmt(x.weightPercent)}%</td>
                      <td className="num strong">{fmt(x.weightedScore, 2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>Нийт</td>
                    <td className="num">{fmt(details.reduce((s, x) => s + Number(x.weightPercent), 0))}%</td>
                    <td className="num strong">{fmt(d.totalScore, 2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      {scores.data.length >= 2 ? (
        <section className="card">
          <h2>Түүхэн чиг хандлага</h2>
          <div className="chart" role="img" aria-label={"Нийт оноо: " + scores.data.map((s) => `${s.period} ${fmt(s.totalScore)}`).join(", ")}>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={scores.data.map((s) => ({ period: s.period, score: Number(s.totalScore) }))} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="#DCE0D8" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} stroke="#8A9299" />
                <YAxis domain={[0, 120]} ticks={[0, 60, 75, 90, 120]} tick={{ fontSize: 12 }} stroke="#8A9299" />
                {marks.map((m) => (
                  <ReferenceLine key={m.value} y={m.value} stroke="#B9C0B8" strokeDasharray="4 4" />
                ))}
                <Tooltip formatter={(v: number) => [fmt(v, 2), "Нийт оноо"]} />
                <Line type="monotone" dataKey="score" stroke="#0E5A6B" strokeWidth={2.5} dot={{ r: 4, fill: "#0E5A6B" }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="note">Тасархай шугамууд нь үнэлгээний түвшний доод оноо.</p>
        </section>
      ) : null}
    </>
  );
}
