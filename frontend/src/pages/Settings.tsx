import { useEffect, useState, type FormEvent } from "react";
import { api, errorText } from "../lib/api";
import { DIRECTION_LABEL, FORMULA_LABEL, fmt, FREQ_LABEL, KPI_TYPE_LABEL, PERSPECTIVE, PERSPECTIVE_ORDER } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Kpi, Level } from "../lib/types";
import { Empty, ErrorBox, Loading, PageHead } from "../ui";

type Tab = "kpi" | "weights" | "levels";
const TABS: { id: Tab; label: string }[] = [
  { id: "kpi", label: "KPI-ийн жагсаалт" },
  { id: "weights", label: "Албан тушаалын жин" },
  { id: "levels", label: "Үнэлгээний түвшин" },
];

export default function Settings() {
  const [tab, setTab] = useState<Tab>("weights");
  return (
    <>
      <PageHead title="Тохиргоо" note="KPI, албан тушаал бүрийн жин, үнэлгээний түвшинг өөрчилнө. Өөрчлөлт бүр үйлдлийн бүртгэлд хадгалагдана." />
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === "kpi" ? <KpiTab /> : tab === "weights" ? <WeightsTab /> : <LevelsTab />}
    </>
  );
}

/* ---------------- KPI ---------------- */
const emptyKpi = { code: "", name: "", unit: "", formulaType: "RATIO", direction: "HIGHER_BETTER", bscPerspective: "FINANCIAL", kpiType: "LAGGING", frequency: "MONTHLY", capPercent: "120" };

function KpiTab() {
  const list = useAsync(() => api<Kpi[]>("/kpis"), []);
  const [editing, setEditing] = useState<Kpi | "new" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const remove = async (k: Kpi) => {
    if (!window.confirm(`«${k.name}» KPI-г устгах уу?`)) return;
    try {
      await api(`/kpis/${k.id}`, { method: "DELETE" });
      setMsg({ ok: true, text: "KPI устгагдлаа." });
      list.reload();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    }
  };

  if (list.error) return <ErrorBox message={list.error} />;
  if (!list.data) return <Loading />;
  return (
    <>
      {msg ? <p className={msg.ok ? "ok-box" : "error-box"} role="status">{msg.text}</p> : null}
      {editing ? (
        <KpiForm initial={editing === "new" ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); setMsg({ ok: true, text: "KPI хадгалагдлаа." }); list.reload(); }} />
      ) : (
        <div className="form-actions top"><button className="btn primary" onClick={() => setEditing("new")}>Шинэ KPI</button></div>
      )}
      <section className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>KPI</th><th>Өнцөг</th><th>Төрөл</th><th>Чиглэл</th><th>Давтамж</th><th></th></tr></thead>
            <tbody>
              {list.data.map((k) => (
                <tr key={k.id}>
                  <td><b>{k.name}</b><small className="muted block">{k.code}, {k.unit}, {FORMULA_LABEL[k.formulaType].toLowerCase()}</small></td>
                  <td><span className="dot" style={{ background: PERSPECTIVE[k.bscPerspective].color }} />{PERSPECTIVE[k.bscPerspective].name}</td>
                  <td>{KPI_TYPE_LABEL[k.kpiType]}</td>
                  <td>{DIRECTION_LABEL[k.direction]}</td>
                  <td>{FREQ_LABEL[k.frequency]}</td>
                  <td className="right"><button className="link" onClick={() => setEditing(k)}>Засах</button> <button className="link danger" onClick={() => remove(k)}>Устгах</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function KpiForm({ initial, onSaved, onCancel }: { initial: Kpi | null; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = useState(initial ? { ...initial, capPercent: String(Number(initial.capPercent)) } : emptyKpi);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const body = { code: f.code.trim().toUpperCase(), name: f.name, unit: f.unit, formulaType: f.formulaType, direction: f.direction, bscPerspective: f.bscPerspective, kpiType: f.kpiType, frequency: f.frequency, capPercent: Number(f.capPercent) };
    try {
      await api(initial ? `/kpis/${initial.id}` : "/kpis", { method: initial ? "PUT" : "POST", body });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h2>{initial ? "KPI засах" : "Шинэ KPI"}</h2>
      <label className="field"><span>Код (латин том үсэг)</span><input value={f.code} onChange={set("code")} required pattern="[A-Za-z][A-Za-z0-9_]*" /></label>
      <label className="field"><span>Нэр</span><input value={f.name} onChange={set("name")} required /></label>
      <label className="field"><span>Нэгж</span><input value={f.unit} onChange={set("unit")} required /></label>
      <label className="field"><span>Тооцох арга</span><select value={f.formulaType} onChange={set("formulaType")}>{Object.entries(FORMULA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field"><span>Чиглэл</span><select value={f.direction} onChange={set("direction")}>{Object.entries(DIRECTION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field"><span>Балансжуулсан үзүүлэлтийн өнцөг</span><select value={f.bscPerspective} onChange={set("bscPerspective")}>{PERSPECTIVE_ORDER.map((p) => <option key={p} value={p}>{PERSPECTIVE[p].name}</option>)}</select></label>
      <label className="field"><span>Төрөл</span><select value={f.kpiType} onChange={set("kpiType")}>{Object.entries(KPI_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field"><span>Давтамж</span><select value={f.frequency} onChange={set("frequency")}>{Object.entries(FREQ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field"><span>Биелэлтийн дээд хязгаар, %</span><input type="number" min="100" max="200" value={f.capPercent} onChange={set("capPercent")} required /></label>
      {error ? <ErrorBox message={error} /> : null}
      <div className="form-actions"><button className="btn primary">Хадгалах</button><button type="button" className="btn" onClick={onCancel}>Болих</button></div>
    </form>
  );
}

/* ---------------- Жин ---------------- */
interface PosKpi { kpiId: number; weightPercent: string }

function WeightsTab() {
  const positions = useAsync(() => api<{ id: number; name: string; totalWeight: number; kpiCount: number }[]>("/positions"), []);
  const kpis = useAsync(() => api<Kpi[]>("/kpis"), []);
  const [posId, setPosId] = useState<number | null>(null);
  useEffect(() => { if (posId === null && positions.data?.length) setPosId(positions.data[0].id); }, [positions.data, posId]);
  const current = useAsync(() => (posId ? api<{ items: PosKpi[] }>(`/positions/${posId}/kpis`) : Promise.resolve(null)), [posId]);

  const [rows, setRows] = useState<{ kpiId: number; w: string }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (current.data) setRows(current.data.items.map((i) => ({ kpiId: i.kpiId, w: String(Number(i.weightPercent)) }))); setMsg(null); }, [current.data]);

  if (positions.error) return <ErrorBox message={positions.error} />;
  if (!positions.data || !kpis.data) return <Loading />;

  const sum = Math.round(rows.reduce((s, r) => s + (Number(r.w) || 0), 0) * 100) / 100;
  const ok = rows.length > 0 && sum === 100 && rows.every((r) => Number(r.w) > 0);
  const unused = kpis.data.filter((k) => !rows.some((r) => r.kpiId === k.id));
  const kpiOf = (id: number) => kpis.data!.find((k) => k.id === id)!;

  const save = async () => {
    try {
      await api(`/positions/${posId}/kpis`, { method: "PUT", body: { items: rows.map((r) => ({ kpiId: r.kpiId, weightPercent: Number(r.w) })) } });
      setMsg({ ok: true, text: "Жин хадгалагдлаа. Шинэ жин нь дараа тооцоолох оноонд үйлчилнэ." });
      positions.reload();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    }
  };

  return (
    <section className="card">
      <label className="field inline"><span>Албан тушаал</span>
        <select value={posId ?? ""} onChange={(e) => setPosId(Number(e.target.value))}>
          {positions.data.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.kpiCount} KPI)</option>)}
        </select>
      </label>
      {!current.data ? <Loading /> : (
        <>
          {rows.length === 0 ? <Empty>Энэ албан тушаалд KPI оноогоогүй байна. Доороос нэмнэ үү.</Empty> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>KPI</th><th className="num">Жин, %</th><th></th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.kpiId}>
                      <td><span className="dot" style={{ background: PERSPECTIVE[kpiOf(r.kpiId).bscPerspective].color }} />{kpiOf(r.kpiId).name}</td>
                      <td className="num"><input className="cell-input" type="number" min="0" max="100" step="any" value={r.w} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, w: e.target.value } : x)))} aria-label={`${kpiOf(r.kpiId).name} жин`} /></td>
                      <td className="right"><button className="link danger" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Хасах</button></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Нийлбэр</td>
                    <td className={`num strong ${sum === 100 ? "good" : "bad"}`}>{fmt(sum, 2)}%</td>
                    <td className="note">{sum === 100 ? "Зөв" : sum < 100 ? `${fmt(100 - sum, 2)}% дутуу` : `${fmt(sum - 100, 2)}% илүү`}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <div className="form-row">
            <label className="field"><span>KPI нэмэх</span>
              <select value="" onChange={(e) => e.target.value && setRows([...rows, { kpiId: Number(e.target.value), w: "" }])}>
                <option value="">Сонгох</option>
                {unused.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </select>
            </label>
            <button className="btn primary" disabled={!ok} onClick={save}>Жин хадгалах</button>
          </div>
          <p className="note">Жингийн нийлбэр яг 100% байж байж хадгална.</p>
          {msg ? <p className={msg.ok ? "ok-box" : "error-box"} role="status">{msg.text}</p> : null}
        </>
      )}
    </section>
  );
}

/* ---------------- Түвшин ---------------- */
function LevelsTab() {
  const list = useAsync(() => api<Level[]>("/rating-levels"), []);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState({ name: "", minScore: "", maxScore: "", recommendedAction: "" });

  const run = async (fn: () => Promise<unknown>, okText: string) => {
    try { await fn(); setMsg({ ok: true, text: okText }); list.reload(); } catch (e) { setMsg({ ok: false, text: errorText(e) }); }
  };
  const body = (l: { name: string; minScore: string | number; maxScore?: string | number; recommendedAction?: string | null }) => ({ name: l.name, minScore: Number(l.minScore), maxScore: Number(l.maxScore), recommendedAction: l.recommendedAction || null });

  if (list.error) return <ErrorBox message={list.error} />;
  if (!list.data) return <Loading />;
  return (
    <>
      {msg ? <p className={msg.ok ? "ok-box" : "error-box"} role="status">{msg.text}</p> : null}
      <section className="card">
        <p className="note">Оноо аль түвшинд хамаарахыг «доод оноо»-гоор тодорхойлно: оноо ≥ доод оноотой хамгийн өндөр түвшин. Өөрчилсний дараа оноог дахин тооцоолж шинэчилнэ.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Нэр</th><th className="num">Доод оноо</th><th className="num">Дээд оноо</th><th>Зөвлөмж</th><th></th></tr></thead>
            <tbody>
              {list.data.map((l) => <LevelRow key={l.id} l={l} onSave={(v) => run(() => api(`/rating-levels/${l.id}`, { method: "PUT", body: body(v) }), "Түвшин хадгалагдлаа.")} onDelete={() => window.confirm(`«${l.name}» түвшинг устгах уу?`) && run(() => api(`/rating-levels/${l.id}`, { method: "DELETE" }), "Түвшин устгагдлаа.")} />)}
              <tr>
                <td><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Шинэ түвшин" aria-label="Шинэ түвшний нэр" /></td>
                <td className="num"><input className="cell-input" type="number" value={draft.minScore} onChange={(e) => setDraft({ ...draft, minScore: e.target.value })} aria-label="Доод оноо" /></td>
                <td className="num"><input className="cell-input" type="number" value={draft.maxScore} onChange={(e) => setDraft({ ...draft, maxScore: e.target.value })} aria-label="Дээд оноо" /></td>
                <td><input value={draft.recommendedAction} onChange={(e) => setDraft({ ...draft, recommendedAction: e.target.value })} placeholder="Зөвлөмж" aria-label="Зөвлөмж" /></td>
                <td className="right"><button className="btn" disabled={!draft.name || draft.minScore === "" || draft.maxScore === ""} onClick={() => run(async () => { await api("/rating-levels", { method: "POST", body: body(draft) }); setDraft({ name: "", minScore: "", maxScore: "", recommendedAction: "" }); }, "Түвшин нэмэгдлээ.")}>Нэмэх</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function LevelRow({ l, onSave, onDelete }: { l: Level; onSave: (v: { name: string; minScore: string; maxScore: string; recommendedAction: string }) => void; onDelete: () => void }) {
  const [v, setV] = useState({ name: l.name, minScore: String(Number(l.minScore)), maxScore: String(Number(l.maxScore ?? 0)), recommendedAction: l.recommendedAction ?? "" });
  return (
    <tr>
      <td><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-label="Нэр" /></td>
      <td className="num"><input className="cell-input" type="number" value={v.minScore} onChange={(e) => setV({ ...v, minScore: e.target.value })} aria-label="Доод оноо" /></td>
      <td className="num"><input className="cell-input" type="number" value={v.maxScore} onChange={(e) => setV({ ...v, maxScore: e.target.value })} aria-label="Дээд оноо" /></td>
      <td><input value={v.recommendedAction} onChange={(e) => setV({ ...v, recommendedAction: e.target.value })} aria-label="Зөвлөмж" /></td>
      <td className="right"><button className="link" onClick={() => onSave(v)}>Хадгалах</button> <button className="link danger" onClick={onDelete}>Устгах</button></td>
    </tr>
  );
}
