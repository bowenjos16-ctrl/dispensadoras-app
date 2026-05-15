import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const schema = z.object({
  nombre: z.string().min(1).max(200),
  ruc: z.string().optional().nullable(),
  telefono: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  direccion: z.string().optional().nullable(),
  notas: z.string().optional().nullable(),
  activo: z.coerce.boolean().default(true),
});

export async function GET() {
  try {
    await requireUser();
    const data = await prisma.proveedor.findMany({
      where: { deletedAt: null },
      orderBy: { nombre: 'asc' },
    });
    return ok(data);
  } catch (e) { return handleError(e); }
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const body = schema.parse(await req.json());
    const data = await prisma.proveedor.create({ data: { ...body, email: body.email || null } });
    return ok(data, { status: 201 });
  } catch (e) { return handleError(e); }
}
