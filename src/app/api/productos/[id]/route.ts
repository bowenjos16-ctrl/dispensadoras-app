import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const updateSchema = z.object({
  nombre: z.string().min(1).max(200).optional(),
  categoria: z.string().optional().nullable(),
  unidad: z.string().optional(),
  precioCompra: z.coerce.number().nonnegative().optional(),
  precioVenta: z.coerce.number().nonnegative().optional(),
  stockMinimo: z.coerce.number().int().nonnegative().optional(),
  vidaUtilDias: z.coerce.number().int().positive().optional().nullable(),
  activo: z.coerce.boolean().optional(),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const producto = await prisma.producto.findUnique({
      where: { id },
      include: { bodegaStock: true, stockMaquinas: { include: { maquina: true } } },
    });
    if (!producto || producto.deletedAt) return fail('NOT_FOUND', 'Producto no encontrado', 404);
    return ok(producto);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    const data = updateSchema.parse(await req.json());
    const producto = await prisma.producto.update({ where: { id }, data });
    return ok(producto);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    await prisma.producto.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
