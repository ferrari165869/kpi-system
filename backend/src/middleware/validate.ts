import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

// Хүсэлтийн body/query-г zod схемээр шалгаад, цэвэрлэсэн утгыг буцааж онооно
export const validateBody =
  (schema: ZodTypeAny) => (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body);
    next();
  };
