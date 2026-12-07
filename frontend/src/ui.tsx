import type { CSSProperties, ReactNode } from "react";
import { fmt, levelColor, PERSPECTIVE, PERSPECTIVE_ORDER, periodLabel } from "./lib/format";
import type { Level } from "./lib/types";

export interface RibbonPart { label: string; value: number; color: string }
export interface RibbonMark { value: number; label: string }

// Оноон тууз: нийт оноо нь хэсгүүдийн (өнцөг эсвэл KPI) жигнэсэн оноогоор бүрдэнэ.
// Босго шугамууд нь үнэлгээний түвшний доод оноо. Масштаб 0..max (анхдагч 120)
export function Ribbon({ parts, marks = [], max = 120, height = 16, showLabels = false }: { parts: RibbonPart[]; marks?: RibbonMark[]; max?: number; height?: number; showLabels?: boolean }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const desc = `Нийт ${fmt(total)} оноо: ` + parts.map((p) => `${p.label} ${fmt(p.value)}`).join(", ");
  return (
    <div className="ribbon" style={{ height }} role="img" aria-label={desc}>
      {parts.map((p, i) => (
        <div key={i} className="ribbon-seg" style={{ width: `${(Math.max(0, p.value) / max) * 100}%`, background: p.color }} title={`${p.label}: ${fmt(p.value, 2)}`}>
          {showLabels && p.value / max > 0.07 ? <span>{fmt(p.value)}</span> : null}
        </div>
      ))}
      {marks.map((m, i) => (
        <i key={i} className="ribbon-mark" style={{ left: `${(m.value / max) * 100}%` }} title={`${m.label}: ${m.value}-аас дээш`} />
      ))}
    </div>
  );
}

export function RibbonLegend() {
  return (
    <div className="legend">
      {PERSPECTIVE_ORDER.map((p) => (
        <span key={p}><i style={{ background: PERSPECTIVE[p].color }} />{PERSPECTIVE[p].name}</span>
      ))}
    </div>
  );
}

export function LevelChip({ name, levels }: { name: string | null; levels: Level[] }) {
  const c = levelColor(name, levels);
  return (
    <span className="chip" style={{ "--c": c } as CSSProperties}>
      <i />
      {name ?? "Үнэлгээгүй"}
    </span>
  );
}

export function PeriodSelect({ periods, value, onChange }: { periods: string[]; value: string | null; onChange: (p: string) => void }) {
  if (periods.length === 0) return null;
  return (
    <label className="field inline">
      <span>Сар</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {[...periods].reverse().map((p) => (
          <option key={p} value={p}>{periodLabel(p)}</option>
        ))}
      </select>
    </label>
  );
}

export function PageHead({ title, children, note }: { title: string; children?: ReactNode; note?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note ? <p className="note">{note}</p> : null}
      </div>
      <div className="actions">{children}</div>
    </header>
  );
}

export const Loading = () => <p className="muted pad">Ачаалж байна…</p>;
export const ErrorBox = ({ message }: { message: string }) => <p className="error-box" role="alert">{message}</p>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export function Bar({ value, max = 120, color = "var(--primary)", mark = 100 }: { value: number; max?: number; color?: string; mark?: number | null }) {
  return (
    <div className="bar" aria-hidden="true">
      <div className="bar-fill" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
      {mark !== null ? <i style={{ left: `${(mark / max) * 100}%` }} /> : null}
    </div>
  );
}
