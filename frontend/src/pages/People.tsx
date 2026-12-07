import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { api, errorText } from "../lib/api";
import { ROLE_LABEL } from "../lib/format";
import { useAsync } from "../lib/hooks";
import type { Employee, Role } from "../lib/types";
import { Empty, ErrorBox, Loading, PageHead } from "../ui";

interface Named { id: number; name: string }

export default function People() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [q, setQ] = useState("");
  const list = useAsync(() => api<Employee[]>(`/employees${q ? `?q=${encodeURIComponent(q)}` : ""}`), [q]);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const deactivate = async (e: Employee) => {
    if (!window.confirm(`${e.fullName}-г идэвхгүй болгох уу? Түүхэн оноо хадгалагдана.`)) return;
    try {
      await api(`/employees/${e.id}`, { method: "DELETE" });
      setMsg({ ok: true, text: `${e.fullName} идэвхгүй боллоо.` });
      list.reload();
    } catch (err) {
      setMsg({ ok: false, text: errorText(err) });
    }
  };

  return (
    <>
      <PageHead title="Ажилтнууд" note={isAdmin ? "Бүх ажилтан. Идэвхгүй болгоход түүхэн оноо устахгүй." : "Таны багийн ажилтнууд."}>
        <label className="field inline">
          <span>Хайх</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Нэрээр" />
        </label>
        {isAdmin ? <button className="btn primary" onClick={() => setAdding((v) => !v)}>{adding ? "Хаах" : "Ажилтан нэмэх"}</button> : null}
      </PageHead>

      {msg ? <p className={msg.ok ? "ok-box" : "error-box"} role="status">{msg.text}</p> : null}
      {adding && isAdmin ? <AddEmployee onDone={(t) => { setMsg({ ok: true, text: t }); setAdding(false); list.reload(); }} /> : null}

      {list.error ? <ErrorBox message={list.error} /> : null}
      {!list.data ? <Loading /> : list.data.length === 0 ? <Empty>Ажилтан олдсонгүй.</Empty> : (
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ажилтан</th><th>Албан тушаал</th><th>Хэлтэс</th><th>Удирдлага</th><th>Эрх</th><th></th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((e) => (
                  <tr key={e.id} className={e.isActive ? "" : "dim"}>
                    <td>
                      <Link to={`/employees/${e.id}`}><b>{e.fullName}</b></Link>
                      <small className="muted block">{e.email}{e.isActive ? "" : ", идэвхгүй"}</small>
                    </td>
                    <td>{e.position.name}</td>
                    <td>{e.department.name}</td>
                    <td>{e.manager?.fullName ?? "–"}</td>
                    <td>{e.user ? ROLE_LABEL[e.user.role] : "Нэвтрэх эрхгүй"}</td>
                    <td className="right">{isAdmin && e.isActive && e.id !== user?.employeeId ? <button className="link danger" onClick={() => deactivate(e)}>Идэвхгүй болгох</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

function AddEmployee({ onDone }: { onDone: (msg: string) => void }) {
  const depts = useAsync(() => api<Named[]>("/departments"), []);
  const poss = useAsync(() => api<Named[]>("/positions"), []);
  const emps = useAsync(() => api<Employee[]>("/employees"), []);
  const [f, setF] = useState({ fullName: "", email: "", departmentId: "", positionId: "", managerId: "", hireDate: new Date().toISOString().slice(0, 10), username: "", password: "", role: "EMPLOYEE" as Role });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/employees", {
        method: "POST",
        body: {
          fullName: f.fullName,
          email: f.email,
          departmentId: Number(f.departmentId),
          positionId: Number(f.positionId),
          managerId: f.managerId ? Number(f.managerId) : null,
          hireDate: f.hireDate,
          ...(f.username ? { account: { username: f.username, password: f.password, role: f.role } } : {}),
        },
      });
      onDone(`${f.fullName} бүртгэгдлээ.`);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h2>Шинэ ажилтан</h2>
      <label className="field"><span>Овог нэр</span><input value={f.fullName} onChange={set("fullName")} required /></label>
      <label className="field"><span>Имэйл</span><input type="email" value={f.email} onChange={set("email")} required /></label>
      <label className="field"><span>Хэлтэс</span>
        <select value={f.departmentId} onChange={set("departmentId")} required><option value="">Сонгох</option>{depts.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="field"><span>Албан тушаал</span>
        <select value={f.positionId} onChange={set("positionId")} required><option value="">Сонгох</option>{poss.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="field"><span>Удирдлага</span>
        <select value={f.managerId} onChange={set("managerId")}><option value="">Байхгүй</option>{emps.data?.filter((x) => x.isActive).map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}</select></label>
      <label className="field"><span>Ажилд орсон огноо</span><input type="date" value={f.hireDate} onChange={set("hireDate")} required /></label>
      <label className="field"><span>Нэвтрэх нэр (заавал биш)</span><input value={f.username} onChange={set("username")} minLength={3} /></label>
      <label className="field"><span>Нууц үг (8+, үсэг ба тоотой)</span><input type="password" value={f.password} onChange={set("password")} required={!!f.username} disabled={!f.username} /></label>
      <label className="field"><span>Эрх</span>
        <select value={f.role} onChange={set("role")} disabled={!f.username}>{(["EMPLOYEE", "MANAGER", "ADMIN"] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
      {error ? <ErrorBox message={error} /> : null}
      <div className="form-actions"><button className="btn primary">Хадгалах</button></div>
    </form>
  );
}
