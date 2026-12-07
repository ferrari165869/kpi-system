import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { HttpError } from "../lib/httpError";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Хаяг олдсонгүй" });
}

// Бүх алдааг нэг форматаар буцаана: { error, details? }
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Оруулсан өгөгдөл буруу байна",
      details: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }
  if (err instanceof Error && err.name === "MulterError") {
    const code = (err as Error & { code?: string }).code;
    return res.status(400).json({ error: code === "LIMIT_FILE_SIZE" ? "Файл 5MB-аас их байна" : "Файл хүлээн авахад алдаа гарлаа" });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ error: "Ийм утга аль хэдийн бүртгэгдсэн байна" });
    if (err.code === "P2003" || err.code === "P2014")
      return res.status(409).json({ error: "Холбогдсон өгөгдөл байгаа тул үйлдлийг гүйцэтгэх боломжгүй" });
    if (err.code === "P2025") return res.status(404).json({ error: "Олдсонгүй" });
  }
  console.error(err);
  res.status(500).json({ error: "Серверийн дотоод алдаа" });
}
