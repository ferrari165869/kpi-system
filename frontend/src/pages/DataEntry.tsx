import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { api, errorText } from "../lib/api";
import { DIRECTION_LABEL, fmt, PERSPECTIVE } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Employee, Kpi } from "../lib/types";
import { Empty, ErrorBox, Loading, PageHead } from "../ui";

interface PosKpis { items: { kpiId: number; weightPercent: string; kpi: Kpi }[] }
interface Row { id: number; kpiId: number; targetValue?: string; actualValue?: string }
interface CalcResult { status: string; totalScore?: number; level?: string | null; message?: string; missing?: { code: string }[] }

const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function DataEntry() {
  const { user } = useAuth();
  const [period, setPeriod] = useState(thisMonth());
  const [empId, setEmpId] = useState<number | null>(null);
  const emps = useAsync(() => api<Employee[]>("/employees?active=true"), []);
  const positions = useAsync(() => api<{ id: number; kpiCount: number }[]>("/positions"), []);

  // Админ бүх ажилтны, менежер зөвхөн багийнхаа өгөгдлийг оруулна. KPI-гүй албан тушаалынхыг оноохгүй тул оруулахгүй
  const editable = useMemo(() => {
    const scored = new Set((positions.data ?? []).filter((p) => p.kpiCount > 0).map((p) => p.id));
    return (emps.data ?? []).filter((e) => scored.has(e.position.id) && (user?.role === "ADMIN" || e.id !== user?.employeeId));
  }, [emps.data, positions.data, user]);
  useEffect(() => { if (empId === null && editable.length > 0) setEmpId(editable[0].id); }, [editable, empId]);

  const emp = editable.find((e) => e.id === empId) ?? null;
  const kpis = useAsync(() => (emp ? api<PosKpis>(`/positions/${emp.position.id}/kpis`) : Promise.resolve(null)), [emp?.position.id]);
  const targets = useAsync(() => (emp ? api<Row[]>(`/targets?employeeId=${emp.id}&period=${period}`) : Promise.resolve([])), [emp?.id, period]);
  const actuals = useAsync(() => (emp ? api<Row[]>(`/actuals?employeeId=${emp.id}&period=${period}`) : Promise.resolve([])), [emp?.id, period]);

  const [vals, setVals] = useState<Record<number, { target: string; actual: string }>>({});
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!kpis.data || !targets.data || !actuals.data) return;
    const next: Record<number, { target: string; actual: string }> = {};
    for (const it of kpis.data.items) {
      next[it.kpiId] = {
        target: targets.data.find((t) => t.kpiId === it.kpiId)?.targetValue ?? "",
        actual: actuals.data.find((a) => a.kpiId === it.kpiId)?.actualValue ?? "",
      };
    }
    setVals(next);
  }, [kpis.data, targets.data, actuals.data]);

  const save = async (alsoCalculate: boolean) => {
    if (!emp || !kpis.data) return;
    setBusy(true);
    setStatus(null);
    setResult(null);
    try {
      let saved = 0;
      for (const it of kpis.data.items) {
        const v = vals[it.kpiId];
        const oldT = targets.data?.find((t) => t.kpiId === it.kpiId)?.targetValue ?? "";
        const oldA = actuals.data?.find((a) => a.kpiId === it.kpiId)?.actualValue ?? "";
        if (v.target !== "" && Number(v.target) !== Number(oldT || NaN)) {
          await api("/targets", { method: "PUT", body: { employeeId: emp.id, kpiId: it.kpiId, period, targetValue: Number(v.target) } });
          saved++;
        }
        if (v.actual !== "" && Number(v.actual) !== Number(oldA || NaN)) {
          if (it.kpi.formulaType === "MANUAL") await api("/quality-ratings", { method: "PUT", body: { employeeId: emp.id, period, kpiCode: it.kpi.code, score: Number(v.actual) } });
          else await api("/actuals", { method: "PUT", body: { employeeId: emp.id, kpiId: it.kpiId, period, actualValue: Number(v.actual) } });
          saved++;
        }
      }
      if (alsoCalculate) {
        const r = await api<{ results: CalcResult[] }>("/scores/calculate", { method: "POST", body: { period, employeeId: emp.id } });
        setResult(r.results[0]);
      }
      setStatus({ ok: true, text: saved > 0 ? `${saved} утга хадгалагдлаа.` : "Өөрчлөлт байхгүй." });
      targets.reload();
      actuals.reload();
    } catch (e) {
      setStatus({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const setVal = (kpiId: number, k: "target" | "actual", v: string) => setVals({ ...vals, [kpiId]: { ...vals[kpiId], [k]: v } });

  return (
    <>
      <PageHead title="Өгөгдөл оруулах" note="Сар бүрийн зорилт, бодит гүйцэтгэлийг ажилтнаар нь оруулж, оноог тооцоолно." />
      <section className="card form-row">
        <label className="field"><span>Сар</span><input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} /></label>
        <label className="field"><span>Ажилтан</span>
          <select value={empId ?? ""} onChange={(e) => { setEmpId(Number(e.target.value)); setResult(null); setStatus(null); }}>
            {editable.map((e) => <option key={e.id} value={e.id}>{e.fullName}, {e.position.name}</option>)}
          </select>
        </label>
        <p className="note grow">Файлаар олон мөр оруулах бол <Link to="/import">Импорт</Link> хэсгийг ашиглана.</p>
      </section>

      {emps.error ? <ErrorBox message={emps.error} /> : null}
      {!emp ? (emps.loading ? <Loading /> : <Empty>Өгөгдөл оруулах ажилтан алга.</Empty>) : kpis.error ? <ErrorBox message={kpis.error} /> : !kpis.data ? <Loading /> : kpis.data.items.length === 0 ? (
        <Empty>{emp.position.name} албан тушаалд KPI оноогоогүй байна. Тохиргоо хэсгээс жин оноо.</Empty>
      ) : (
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>KPI</th><th className="num">Жин</th><th className="num">Зорилт</th><th className="num">Бодит</th></tr>
              </thead>
              <tbody>
                {kpis.data.items.map((it) => (
                  <tr key={it.kpiId}>
                    <td>
                      <span className="dot" style={{ background: PERSPECTIVE[it.kpi.bscPerspective].color }} />
                      {it.kpi.name}
                      <small className="muted block">
                        {it.kpi.unit}, {DIRECTION_LABEL[it.kpi.direction].toLowerCase()}
                        {it.kpi.formulaType === "MANUAL" ? ". Менежерийн үнэлгээ, 0–100 оноо" : ""}
                      </small>
                    </td>
                    <td className="num">{fmt(it.weightPercent)}%</td>
                    <td className="num"><input className="cell-input" type="number" min="0" step="any" value={vals[it.kpiId]?.target ?? ""} onChange={(e) => setVal(it.kpiId, "target", e.target.value)} aria-label={`${it.kpi.name} зорилт`} /></td>
                    <td className="num"><input className="cell-input" type="number" min="0" max={it.kpi.formulaType === "MANUAL" ? 100 : undefined} step="any" value={vals[it.kpiId]?.actual ?? ""} onChange={(e) => setVal(it.kpiId, "actual", e.target.value)} aria-label={`${it.kpi.name} бодит`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button className="btn" disabled={busy} onClick={() => save(false)}>Хадгалах</button>
            <button className="btn primary" disabled={busy} onClick={() => save(true)}>Хадгалаад оноо тооцоолох</button>
          </div>
          {status ? <p className={status.ok ? "ok-box" : "error-box"} role="status">{status.text}</p> : null}
          {result ? (
            result.status === "CALCULATED" ? (
              <p className="ok-box" role="status">
                {emp.fullName}: {fmt(result.totalScore)} оноо, {result.level}. <Link to={`/employees/${emp.id}?period=${period}`}>Задаргааг харах</Link>
              </p>
            ) : (
              <p className="error-box" role="status">
                Оноо тооцоологдсонгүй: {result.message}
                {result.missing ? `. Дутуу KPI: ${result.missing.map((m) => m.code).join(", ")}` : ""}
              </p>
            )
          ) : null}
        </section>
      )}
    </>
  );
}
