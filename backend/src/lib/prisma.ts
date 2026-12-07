import { PrismaClient } from "@prisma/client";

// Нэг PrismaClient-ийг бүх программд хуваалцана
export const prisma = new PrismaClient();
