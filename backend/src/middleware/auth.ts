import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { config } from "../config";
import { forbidden, unauthorized } from "../lib/httpError";

export interface AuthUser {
  userId: number;
  employeeId: number;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Authorization: Bearer <token> толгойг шалгана
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(unauthorized());
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as jwt.JwtPayload;
    req.user = {
      userId: Number(payload.sub),
      employeeId: Number(payload.employeeId),
      role: payload.role as Role,
    };
    next();
  } catch {
    next(unauthorized("Токен буруу эсвэл хугацаа дууссан"));
  }
}

// Зөвхөн заасан эрхтэй хэрэглэгчийг нэвтрүүлнэ (RBAC)
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
