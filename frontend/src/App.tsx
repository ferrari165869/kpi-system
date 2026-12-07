import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import { ROLE_LABEL } from "./lib/format";
import type { Role } from "./lib/types";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import EmployeeDetail from "./pages/EmployeeDetail";
import People from "./pages/People";
import DataEntry from "./pages/DataEntry";
import ImportPage from "./pages/Import";
import Settings from "./pages/Settings";
import Audit from "./pages/Audit";
import Report from "./pages/Report";

const NAV: { to: string; label: string; roles: Role[]; end?: boolean }[] = [
  { to: "/", label: "Тойм", roles: ["ADMIN", "MANAGER"], end: true },
  { to: "/me", label: "Миний оноо", roles: ["EMPLOYEE"] },
  { to: "/employees", label: "Ажилтнууд", roles: ["ADMIN", "MANAGER"] },
  { to: "/data", label: "Өгөгдөл оруулах", roles: ["ADMIN", "MANAGER"] },
  { to: "/import", label: "Импорт", roles: ["ADMIN", "MANAGER"] },
  { to: "/report", label: "Тайлан", roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { to: "/settings", label: "Тохиргоо", roles: ["ADMIN"] },
  { to: "/audit", label: "Үйлдлийн бүртгэл", roles: ["ADMIN"] },
];

export default function App() {
  const { user, ready, logout } = useAuth();
  if (!ready) return <p className="muted pad">Ачаалж байна…</p>;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }
  const isStaff = user.role !== "EMPLOYEE";
  return (
    <div className="shell">
      <nav className="rail" aria-label="Үндсэн цэс">
        <div className="brand"><b>Гүйцэтгэлийн<br />үнэлгээ</b></div>
        <ul>
          {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end} className={({ isActive }) => (isActive ? "active" : "")}>{n.label}</NavLink>
            </li>
          ))}
        </ul>
        <div className="who">
          <strong>{user.fullName}</strong>
          <span>{ROLE_LABEL[user.role]}, {user.position}</span>
          <button className="link" onClick={logout}>Гарах</button>
        </div>
      </nav>
      <main className="content">
        <Routes>
          <Route path="/" element={isStaff ? <Dashboard /> : <Navigate to="/me" replace />} />
          <Route path="/me" element={<Navigate to={`/employees/${user.employeeId}`} replace />} />
          <Route path="/employees" element={isStaff ? <People /> : <Navigate to="/me" replace />} />
          <Route path="/employees/:id" element={<EmployeeDetail />} />
          <Route path="/data" element={isStaff ? <DataEntry /> : <Navigate to="/me" replace />} />
          <Route path="/import" element={isStaff ? <ImportPage /> : <Navigate to="/me" replace />} />
          <Route path="/report" element={<Report />} />
          <Route path="/settings" element={user.role === "ADMIN" ? <Settings /> : <Navigate to="/" replace />} />
          <Route path="/audit" element={user.role === "ADMIN" ? <Audit /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
