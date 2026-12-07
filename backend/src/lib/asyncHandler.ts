import type { NextFunction, Request, RequestHandler, Response } from "express";

// Express 4 async алдааг errorHandler руу дамжуулна
export const h =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
