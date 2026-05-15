import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const schema = z.object({
  nombre: z.string().min(1).max(200).optional(),
  empresa: z.string().min(1).max(200).optional(),
  direccion: z.string().optional().nullable(),
  referencia: z.string().optional().nullable(),
  activa: z.coerce.boolean().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const data = schema.parse(await req.json());
    const out = await prisma.maquina.update({ where: { id }, data });
    return ok(out);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    await prisma.maquina.update({ where: { id }, data: { deletedAt: new Date(), activa: false } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
