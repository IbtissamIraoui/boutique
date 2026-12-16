import { PrismaClient } from "@prisma/client";

/** Un seul client Prisma par processus (évite d'ouvrir trop de connexions en développement). */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
