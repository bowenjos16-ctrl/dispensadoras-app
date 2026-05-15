import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { transferirBodegaAMaquina } from '@/lib/stock';
import { nuevoNumeroAsignacion } from '@/lib/numbering';

const schema = z.object({
  fecha: z.string().datetime().optional(),
  maquinaId: z.string().uuid(),
  productoId: z.string().uuid(),
  cantidad: z.coerce.number().int().positive(),
  notas: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await requireUser();
    const data = await prisma.asignacion.findMany({
      where: { deletedAt: null },
      include: { maquina: true, producto: true, responsable: true },
      orderBy: { fecha: 'desc' },
      take: 200,
    });
    return ok(data);
  } catch (e) { return handleError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = schema.parse(await req.json());
    const numero = await nuevoNumeroAsignacion();

    const asig = await prisma.$transaction(async (tx) => {
      const a = await tx.asignacion.create({
        data: {
          numero,
          fecha: body.fecha ? new Date(body.fecha) : new Date(),
          maquinaId: body.maquinaId,
          productoId: body.productoId,
          cantidad: body.cantidad,
          notas: body.notas ?? null,
          responsableId: user.id,
        },
      });

      await transferirBodegaAMaquina(
        tx,
        body.productoId,
        body.maquinaId,
        body.cantidad,
        { tipo: 'asignacion', id: a.id },
        user.id,
        `Asignación ${numero}`,
      );
      return a;
    });

    return ok(asig, { status: 201 });
  } catch (e) { return handleError(e); }
}
