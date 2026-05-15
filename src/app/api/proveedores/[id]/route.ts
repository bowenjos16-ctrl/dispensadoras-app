import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const schema = z.object({
  nombre: z.string().min(1).max(200).optional(),
  ruc: z.string().optional().nullable(),
  telefono: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  direccion: z.string().optional().nullable(),
  notas: z.string().optional().nullable(),
  activo: z.coerce.boolean().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const data = schema.parse(await req.json());
    const out = await prisma.proveedor.update({
      where: { id },
      data: { ...data, email: data.email || null },
    });
    return ok(out);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    await prisma.proveedor.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
