import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { descontarVenta } from '@/lib/stock';
import { nuevoNumeroVenta } from '@/lib/numbering';

const lineaSchema = z.object({
  productoId: z.string().uuid(),
  cantidad: z.coerce.number().int().positive(),
  precioUnitario: z.coerce.number().nonnegative().optional(),
});

const schema = z.object({
  fecha: z.string().datetime().optional(),
  maquinaId: z.string().uuid(),
  notas: z.string().optional().nullable(),
  lineas: z.array(lineaSchema).min(1),
});

export async function GET() {
  try {
    await requireUser();
    const data = await prisma.venta.findMany({
      where: { deletedAt: null },
      include: { maquina: true, detalles: { include: { producto: true } } },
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
    const numero = await nuevoNumeroVenta();

    // Buscar productos para precios y costos
    const productos = await prisma.producto.findMany({
      where: { id: { in: body.lineas.map((l) => l.productoId) } },
    });
    const map = new Map(productos.map((p) => [p.id, p]));

    let total = 0;
    let ganancia = 0;
    const detalles = body.lineas.map((l) => {
      const p = map.get(l.productoId);
      if (!p) throw new Error('PRODUCTO_NO_ENCONTRADO');
      const precio = l.precioUnitario ?? Number(p.precioVenta);
      const costo = Number(p.precioCompra);
      const subtotal = precio * l.cantidad;
      const gan = (precio - costo) * l.cantidad;
      total += subtotal;
      ganancia += gan;
      return {
        productoId: p.id,
        cantidad: l.cantidad,
        precioUnitario: precio,
        costoUnitario: costo,
        subtotal,
        ganancia: gan,
      };
    });

    const venta = await prisma.$transaction(async (tx) => {
      const v = await tx.venta.create({
        data: {
          numero,
          fecha: body.fecha ? new Date(body.fecha) : new Date(),
          maquinaId: body.maquinaId,
          total,
          ganancia,
          notas: body.notas ?? null,
          registradorId: user.id,
          detalles: { create: detalles },
        },
      });

      for (const l of detalles) {
        await descontarVenta(
          tx,
          l.productoId,
          body.maquinaId,
          l.cantidad,
          { tipo: 'venta', id: v.id },
          user.id,
          `Venta ${numero}`,
        );
      }
      return v;
    });

    return ok(venta, { status: 201 });
  } catch (e) { return handleError(e); }
}
