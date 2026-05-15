import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';

const createSchema = z.object({
  sku: z.string().min(1).max(50),
  nombre: z.string().min(1).max(200),
  categoria: z.string().optional().nullable(),
  unidad: z.string().default('unidad'),
  precioCompra: z.coerce.number().nonnegative(),
  precioVenta: z.coerce.number().nonnegative(),
  stockMinimo: z.coerce.number().int().nonnegative().default(5),
  vidaUtilDias: z.coerce.number().int().positive().optional().nullable(),
  activo: z.coerce.boolean().default(true),
});

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q')?.trim();
    const productos = await prisma.producto.findMany({
      where: {
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { nombre: { contains: q, mode: 'insensitive' } },
                { sku: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { bodegaStock: true },
      orderBy: { nombre: 'asc' },
    });
    return ok(productos);
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const data = createSchema.parse(await req.json());
    const producto = await prisma.producto.create({ data });
    return ok(producto, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
