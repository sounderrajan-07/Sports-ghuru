import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Interactive transactions default to a 5s timeout, which is too aggressive for
// a hosted Postgres (Neon) under load: a legitimate scoring write could abort
// mid-transaction. Raising the ceiling keeps writes reliable while still
// bounding how long a lock can be held.
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    transactionOptions: {
      maxWait: 10_000,
      timeout: 20_000,
    },
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function withPrismaRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (err: any) {
    const msg = String(err?.message || '');
    const code = String(err?.code || '');
    const isTransient =
      code === 'P1001' ||
      code === 'P1017' ||
      code === 'P2028' ||
      msg.includes("Can't reach database server") ||
      msg.includes('Server has closed the connection') ||
      msg.includes('ConnectionReset') ||
      msg.includes('Transaction already closed');
    if (!isTransient) throw err;
    await prisma.$connect().catch(() => {});
    return await operation();
  }
}

