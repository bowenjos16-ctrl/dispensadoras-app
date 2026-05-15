import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const schema = z.object({
  codigo: z.string().min(1).max(50),
  nombre: z.string().min(1).max(200),
  empresa: z.string().min(1).max(200),
  direccion: z.string().optional().nullable(),
  referencia: z.string().optional().nullable(),
  activa: z.coerce.boolean().default(true),
});

export async function GET() {
  try {
    await requireUser();
    const data = await prisma.maquina.findMany({
      where: { deletedAt: null },
      include: { stockMaquinas: true },
      orderBy: { codigo: 'asc' },
    });
    return ok(data);
  } catch (e) { return handleError(e); }
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const body = schema.parse(await req.json());
    const data = await prisma.maquina.create({ data: body });
    return ok(data, { status: 201 });
  } catch (e) { return handleError(e); }
}
