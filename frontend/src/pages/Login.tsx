import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { errorText } from "../lib/api";
import { ErrorBox } from "../ui";

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form onSubmit={submit} className="login-card">
        <h1>Гүйцэтгэлийн үнэлгээ</h1>
        <p className="note">Борлуулалтын багийн KPI, оноо, чиг хандлагыг нэг дороос харна.</p>
        <label className="field">
          <span>Нэвтрэх нэр</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" required />
        </label>
        <label className="field">
          <span>Нууц үг</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error ? <ErrorBox message={error} /> : null}
        <button className="btn primary" disabled={busy}>{busy ? "Нэвтэрч байна…" : "Нэвтрэх"}</button>
      </form>
    </div>
  );
}
