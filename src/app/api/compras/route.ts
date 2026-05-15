import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, handleError } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { ingresarABodega } from '@/lib/stock';
import { nuevoNumeroCompra, nuevoSkuAuto } from '@/lib/numbering';

const lineaSchema = z.object({
  productoId: z.string().uuid().optional(),
  // Cuando viene de OCR, puede no haber productoId. Se crea producto AUTO.
  productoNombre: z.string().optional(),
  cantidad: z.coerce.number().int().positive(),
  costoUnitario: z.coerce.number().nonnegative(),
  fechaCaducidad: z.string().datetime().optional().nullable(),
  notas: z.string().optional().nullable(),
});

const schema = z.object({
  fecha: z.string().datetime().optional(),
  proveedorId: z.string().uuid().optional().nullable(),
  proveedorNombre: z.string().optional().nullable(),
  numeroFactura: z.string().optional().nullable(),
  notas: z.string().optional().nullable(),
  facturaUrl: z.string().url().optional().nullable(),
  origen: z.enum(['MANUAL', 'OCR', 'API']).default('MANUAL'),
  lineas: z.array(lineaSchema).min(1),
});

export async function GET() {
  try {
    await requireUser();
    const data = await prisma.compra.findMany({
      where: { deletedAt: null },
      include: {
        proveedor: true,
        detalles: { include: { producto: true } },
      },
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

    // Resolver proveedor por nombre si solo vino el nombre
    let proveedorId = body.proveedorId ?? null;
    if (!proveedorId && body.proveedorNombre) {
      const nombre = body.proveedorNombre.trim();
      const existing = await prisma.proveedor.findFirst({
        where: { nombre, deletedAt: null },
      });
      const prov = existing ?? (await prisma.proveedor.create({ data: { nombre } }));
      proveedorId = prov.id;
    }

    // Resolver/crear productos para cada línea
    const lineasResueltas: Array<{
      productoId: string;
      cantidad: number;
      costoUnitario: number;
      fechaCaducidad: Date | null;
      notas: string | null;
    }> = [];

    for (const l of body.lineas) {
      let pid = l.productoId;
      if (!pid && l.productoNombre) {
        // Buscar por nombre primero
        const found = await prisma.producto.findFirst({
          where: { nombre: { equals: l.productoNombre.trim(), mode: 'insensitive' }, deletedAt: null },
        });
        if (found) {
          pid = found.id;
        } else {
          const sku = await nuevoSkuAuto();
          const created = await prisma.producto.create({
            data: {
              sku,
              nombre: l.productoNombre.trim(),
              categoria: 'Auto',
              precioCompra: l.costoUnitario,
              precioVenta: Math.round(l.costoUnitario * 1.5 * 100) / 100,
            },
          });
          pid = created.id;
        }
      }
      if (!pid) throw new Error('CADA_LINEA_REQUIERE_PRODUCTO');
      lineasResueltas.push({
        productoId: pid,
        cantidad: l.cantidad,
        costoUnitario: l.costoUnitario,
        fechaCaducidad: l.fechaCaducidad ? new Date(l.fechaCaducidad) : null,
        notas: l.notas ?? null,
      });
    }

    const numero = await nuevoNumeroCompra();
    const subtotal = lineasResueltas.reduce((s, l) => s + l.cantidad * l.costoUnitario, 0);

    const compra = await prisma.$transaction(async (tx) => {
      const c = await tx.compra.create({
        data: {
          numero,
          fecha: body.fecha ? new Date(body.fecha) : new Date(),
          proveedorId,
          numeroFactura: body.numeroFactura ?? null,
          notas: body.notas ?? null,
          facturaUrl: body.facturaUrl ?? null,
          origen: body.origen,
          subtotal,
          total: subtotal,
          creadorId: user.id,
          detalles: {
            create: lineasResueltas.map((l) => ({
              productoId: l.productoId,
              cantidad: l.cantidad,
              costoUnitario: l.costoUnitario,
              subtotal: l.cantidad * l.costoUnitario,
              fechaCaducidad: l.fechaCaducidad,
              notas: l.notas,
            })),
          },
        },
        include: { detalles: true },
      });

      for (const l of lineasResueltas) {
        await ingresarABodega(
          tx,
          l.productoId,
          l.cantidad,
          { tipo: 'compra', id: c.id },
          user.id,
          `Compra ${numero}`,
        );
      }
      return c;
    });

    return ok(compra, { status: 201 });
  } catch (e) { return handleError(e); }
}
