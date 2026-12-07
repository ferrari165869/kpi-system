import { useState } from "react";
import { api } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { ErrorBox, Loading, PageHead } from "../ui";

interface Log { id: number; action: string; entityName: string; entityId: number | null; createdAt: string; oldValue: unknown; newValue: unknown; user: { username: string } | null }
interface Page { total: number; page: number; pageSize: number; items: Log[] }

const ACTION: Record<string, string> = { CREATE: "Нэмсэн", UPDATE: "Өөрчилсөн", DELETE: "Устгасан", IMPORT: "Импорт" };
const ENTITY: Record<string, string> = {
  Department: "Хэлтэс", Position: "Албан тушаал", PositionKpi: "KPI-ийн жин", Employee: "Ажилтан", KpiDefinition: "KPI",
  Target: "Зорилт", KpiActual: "Бодит гүйцэтгэл", ImportBatch: "Импорт", RatingLevel: "Үнэлгээний түвшин", PerformanceScore: "Оноо",
};

export default function Audit() {
  const [f, setF] = useState({ entity: "", action: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), pageSize: "25", ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) }).toString();
  const { data, error } = useAsync(() => api<Page>(`/audit-logs?${qs}`), [qs]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHead title="Үйлдлийн бүртгэл" note="Өгөгдөл, жин, оноо өөрчилсөн бүх үйлдэл хэн, хэзээ, юуг өөрчилснөөрөө хадгалагдана." />
      <section className="card form-row">
        <label className="field"><span>Объект</span>
          <select value={f.entity} onChange={set("entity")}><option value="">Бүгд</option>{Object.entries(ENTITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span>Үйлдэл</span>
          <select value={f.action} onChange={set("action")}><option value="">Бүгд</option>{Object.entries(ACTION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span>Эхлэх огноо</span><input type="date" value={f.from} onChange={set("from")} /></label>
        <label className="field"><span>Дуусах огноо</span><input type="date" value={f.to} onChange={set("to")} /></label>
      </section>
      {error ? <ErrorBox message={error} /> : null}
      {!data ? <Loading /> : (
        <section className="card">
          {data.items.length === 0 ? <p className="empty">Энэ шүүлтүүрт тохирох бүртгэл алга. Ажилтан, KPI, жин, оноо өөрчлөгдөхөд энд бүртгэгдэнэ.</p> : null}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Огноо</th><th>Хэрэглэгч</th><th>Үйлдэл</th><th>Объект</th><th>Өөрчлөлт</th></tr></thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.createdAt).toLocaleString("sv-SE")}</td>
                    <td>{l.user?.username ?? "Систем (API)"}</td>
                    <td>{ACTION[l.action] ?? l.action}</td>
                    <td>{ENTITY[l.entityName] ?? l.entityName}{l.entityId ? ` №${l.entityId}` : ""}</td>
                    <td>
                      {l.oldValue || l.newValue ? (
                        <details>
                          <summary>Харах</summary>
                          {l.oldValue ? <pre><b>Өмнө:</b>{"\n"}{JSON.stringify(l.oldValue, null, 1)}</pre> : null}
                          {l.newValue ? <pre><b>Дараа:</b>{"\n"}{JSON.stringify(l.newValue, null, 1)}</pre> : null}
                        </details>
                      ) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Өмнөх</button>
            <span>{page} / {pages}, нийт {data.total}</span>
            <button className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Дараах</button>
          </div>
        </section>
      )}
    </>
  );
}
