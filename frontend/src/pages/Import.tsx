import { useRef, useState } from "react";
import { ApiError, api, download, errorText } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { ErrorBox, PageHead } from "../ui";

interface Result { batchId: number; fileName: string; status: string; totalRows: number; imported: number; errorRows: number; errors: { row: number; message: string }[] }
interface Batch { id: number; fileName: string; source: string; totalRows: number; errorRows: number; status: string; createdAt: string; user: { employee: { fullName: string } } }

const STATUS: Record<string, string> = { DONE: "Дууссан", FAILED: "Амжилтгүй", PENDING: "Хүлээгдэж байна" };

export default function ImportPage() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const history = useAsync(() => api<Batch[]>("/imports"), []);

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    try {
      setResult(await api<Result>("/imports", { method: "POST", form }));
    } catch (e) {
      // 422: бүх мөр алдаатай. Мөр бүрийн алдааг харуулна
      if (e instanceof ApiError && e.status === 422 && e.body) setResult(e.body as Result);
      else setError(errorText(e));
    } finally {
      setBusy(false);
      history.reload();
    }
  };

  return (
    <>
      <PageHead title="Импорт" note="CSV эсвэл Excel (.xlsx) файлаар бодит гүйцэтгэлийг олноор оруулна. Дараа нь «Өгөгдөл оруулах» хэсгээс оноог тооцоолно.">
        <button className="btn" onClick={() => download("/imports/template", "import_template.csv").catch((e) => setError(errorText(e)))}>Загвар татах</button>
      </PageHead>

      <section className="card">
        <h2>Файл сонгох</h2>
        <p className="note">Багана: employee_email, kpi_code, period (YYYY-MM), actual_value. Хамгийн ихдээ 5000 мөр, 5MB.</p>
        <div className="form-row">
          <input ref={input} type="file" accept=".csv,.xlsx" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); setError(null); }} />
          <button className="btn primary" disabled={!file || busy} onClick={upload}>{busy ? "Оруулж байна…" : "Импортлох"}</button>
        </div>
        {error ? <ErrorBox message={error} /> : null}
        {result ? (
          <div className="result">
            <p className={result.errorRows === 0 ? "ok-box" : result.imported === 0 ? "error-box" : "warn-box"} role="status">
              {result.fileName}: {result.totalRows} мөрөөс {result.imported} нь орлоо
              {result.errorRows > 0 ? `, ${result.errorRows} мөрөнд алдаа гарлаа` : ""}.
            </p>
            {result.errors.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th className="num">Мөр</th><th>Алдаа</th></tr></thead>
                  <tbody>{result.errors.map((e, i) => <tr key={i}><td className="num">{e.row}</td><td>{e.message}</td></tr>)}</tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="card">
        <h2>Импортын түүх</h2>
        {history.data && history.data.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Огноо</th><th>Файл</th><th>Оруулсан</th><th className="num">Мөр</th><th className="num">Алдаа</th><th>Төлөв</th></tr></thead>
              <tbody>
                {history.data.map((b) => (
                  <tr key={b.id}>
                    <td>{new Date(b.createdAt).toLocaleString("sv-SE").slice(0, 16)}</td>
                    <td>{b.fileName}<small className="muted block">{b.source}</small></td>
                    <td>{b.user.employee.fullName}</td>
                    <td className="num">{b.totalRows}</td>
                    <td className="num">{b.errorRows}</td>
                    <td>{STATUS[b.status] ?? b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty">Импорт хийгээгүй байна.</p>}
      </section>
    </>
  );
}
