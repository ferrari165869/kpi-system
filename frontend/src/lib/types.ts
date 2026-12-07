export type Role = "ADMIN" | "MANAGER" | "EMPLOYEE";
export type Perspective = "FINANCIAL" | "CUSTOMER" | "PROCESS" | "LEARNING";

export interface User {
  id: number;
  username: string;
  role: Role;
  employeeId: number;
  fullName: string;
  position: string;
  department: string;
}

export interface Level { id: number; name: string; minScore: number; maxScore?: number; recommendedAction?: string | null }

export interface RankRow {
  employeeId: number;
  fullName: string;
  department: string;
  position: string;
  totalScore: number;
  level: string | null;
  parts: { perspective: Perspective; value: number }[];
}

export interface Dashboard {
  period: string | null;
  periods: string[];
  summary: { rated: number; average: number | null; highest?: number | null; lowest?: number | null; activeEmployees: number; unrated: number };
  levels: Level[];
  distribution: { levelId: number; level: string; count: number }[];
  departments: { department: string; average: number; count: number }[];
  ranking: RankRow[];
  bsc: { perspective: Perspective; average: number }[];
  trend: { period: string; average: number | null; count: number }[];
}

export interface Kpi {
  id: number;
  code: string;
  name: string;
  unit: string;
  formulaType: "RATIO" | "SUM" | "AVG" | "MANUAL";
  direction: "HIGHER_BETTER" | "LOWER_BETTER";
  bscPerspective: Perspective;
  kpiType: "LAGGING" | "LEADING";
  frequency: "MONTHLY" | "QUARTERLY";
  capPercent: string;
}

export interface Employee {
  id: number;
  fullName: string;
  email: string;
  hireDate: string;
  isActive: boolean;
  department: { id: number; name: string };
  position: { id: number; name: string };
  manager: { id: number; fullName: string } | null;
  user: { id: number; username: string; role: Role } | null;
}

export interface ScoreDetail {
  id: number;
  targetValue: string;
  actualValue: string;
  achievementPct: string;
  weightPercent: string;
  weightedScore: string;
  kpi: { code: string; name: string; unit: string; direction?: string; bscPerspective: Perspective };
}

export interface ScoreFull {
  id: number;
  period: string;
  totalScore: string;
  employee: { id: number; fullName: string; department: { name: string }; position: { name: string } };
  level: { id: number; name: string; recommendedAction: string | null } | null;
  details: ScoreDetail[];
}
