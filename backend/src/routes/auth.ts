import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { badRequest, notFound, unauthorized } from "../lib/httpError";
import { authenticate } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const authRouter = Router();

// Хэрэглэгч олдоогүй үед ч хугацаа ижил байлгах (username таамаглахаас сэргийлэх)
const DUMMY_HASH = bcrypt.hashSync("dummy-password", 10);

const loginSchema = z.object({
  username: z.string().trim().min(1, "Нэвтрэх нэр хоосон байна"),
  password: z.string().min(1, "Нууц үг хоосон байна"),
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, "Шинэ нууц үг хамгийн багадаа 8 тэмдэгт байна")
    .regex(/[A-Za-z]/, "Шинэ нууц үг үсэг агуулсан байх ёстой")
    .regex(/[0-9]/, "Шинэ нууц үг тоо агуулсан байх ёстой"),
});

// FR-01: нэвтрэх
authRouter.post("/login", validateBody(loginSchema), async (req, res, next) => {
  try {
    const { username, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({
      where: { username },
      include: { employee: { include: { position: true, department: true } } },
    });

    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok || !user.employee.isActive) throw unauthorized("Нэвтрэх нэр эсвэл нууц үг буруу");

    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

    const token = jwt.sign({ employeeId: user.employeeId, role: user.role }, config.jwtSecret, {
      subject: String(user.id),
      expiresIn: config.jwtExpiresIn as SignOptions["expiresIn"],
    });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        employeeId: user.employeeId,
        fullName: user.employee.fullName,
        position: user.employee.position.name,
        department: user.employee.department.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Одоогийн хэрэглэгчийн мэдээлэл
authRouter.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: { employee: { include: { position: true, department: true } } },
    });
    if (!user) throw notFound("Хэрэглэгч олдсонгүй");
    res.json({
      id: user.id,
      username: user.username,
      role: user.role,
      employeeId: user.employeeId,
      fullName: user.employee.fullName,
      email: user.employee.email,
      position: user.employee.position.name,
      department: user.employee.department.name,
      lastLogin: user.lastLogin,
    });
  } catch (err) {
    next(err);
  }
});

// Нууц үг солих
authRouter.post("/change-password", authenticate, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user) throw notFound("Хэрэглэгч олдсонгүй");
    if (!(await bcrypt.compare(oldPassword, user.passwordHash))) throw badRequest("Хуучин нууц үг буруу байна");
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    res.json({ message: "Нууц үг амжилттай солигдлоо" });
  } catch (err) {
    next(err);
  }
});
