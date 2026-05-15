import { prisma } from '@/lib/prisma';

export async function GET() {
  const start = Date.now();
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  return Response.json({
    status: dbOk ? 'ok' : 'degraded',
    db: dbOk ? 'connected' : 'down',
    uptime: process.uptime(),
    latency_ms: Date.now() - start,
    timestamp: new Date().toISOString(),
  }, { status: dbOk ? 200 : 503 });
}
