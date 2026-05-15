/**
 * Servicios de stock — siempre dentro de una transacción.
 * Reglas:
 *   - Compra:        +bodega
 *   - Asignación:    -bodega +máquina
 *   - Venta:         -máquina
 *   - Ajuste:        +/- según cantidad
 *
 * Si un movimiento dejaría el stock negativo, lanza Error('STOCK_INSUFICIENTE').
 */
import { Prisma, TipoMovimiento } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export async function ingresarABodega(
  tx: Tx,
  productoId: string,
  cantidad: number,
  ref: { tipo: string; id: string },
  usuarioId?: string,
  notas?: string,
): Promise<void> {
  if (cantidad <= 0) throw new Error('CANTIDAD_INVALIDA');

  await tx.bodegaStock.upsert({
    where: { productoId },
    create: { productoId, cantidad, ultimaEntrada: new Date() },
    update: { cantidad: { increment: cantidad }, ultimaEntrada: new Date() },
  });

  await tx.movimiento.create({
    data: {
      tipo: TipoMovimiento.COMPRA,
      productoId,
      cantidad,
      referenciaTipo: ref.tipo,
      referenciaId: ref.id,
      usuarioId,
      notas,
    },
  });
}

export async function transferirBodegaAMaquina(
  tx: Tx,
  productoId: string,
  maquinaId: string,
  cantidad: number,
  ref: { tipo: string; id: string },
  usuarioId?: string,
  notas?: string,
): Promise<void> {
  if (cantidad <= 0) throw new Error('CANTIDAD_INVALIDA');

  const bodega = await tx.bodegaStock.findUnique({ where: { productoId } });
  if (!bodega || bodega.cantidad < cantidad) throw new Error('STOCK_INSUFICIENTE');

  await tx.bodegaStock.update({
    where: { productoId },
    data: { cantidad: { decrement: cantidad }, ultimaSalida: new Date() },
  });

  await tx.stockMaquina.upsert({
    where: { maquinaId_productoId: { maquinaId, productoId } },
    create: {
      maquinaId,
      productoId,
      cantidad,
      ultimaEntrada: new Date(),
    },
    update: {
      cantidad: { increment: cantidad },
      ultimaEntrada: new Date(),
    },
  });

  await tx.movimiento.createMany({
    data: [
      {
        tipo: TipoMovimiento.ASIGNACION_OUT,
        productoId,
        cantidad: -cantidad,
        referenciaTipo: ref.tipo,
        referenciaId: ref.id,
        usuarioId,
        notas,
      },
      {
        tipo: TipoMovimiento.ASIGNACION_IN,
        productoId,
        cantidad,
        maquinaId,
        referenciaTipo: ref.tipo,
        referenciaId: ref.id,
        usuarioId,
        notas,
      },
    ],
  });
}

export async function descontarVenta(
  tx: Tx,
  productoId: string,
  maquinaId: string,
  cantidad: number,
  ref: { tipo: string; id: string },
  usuarioId?: string,
  notas?: string,
): Promise<void> {
  if (cantidad <= 0) throw new Error('CANTIDAD_INVALIDA');

  const stock = await tx.stockMaquina.findUnique({
    where: { maquinaId_productoId: { maquinaId, productoId } },
  });
  if (!stock || stock.cantidad < cantidad) throw new Error('STOCK_INSUFICIENTE');

  await tx.stockMaquina.update({
    where: { maquinaId_productoId: { maquinaId, productoId } },
    data: { cantidad: { decrement: cantidad }, ultimaSalida: new Date() },
  });

  await tx.movimiento.create({
    data: {
      tipo: TipoMovimiento.VENTA,
      productoId,
      cantidad: -cantidad,
      maquinaId,
      referenciaTipo: ref.tipo,
      referenciaId: ref.id,
      usuarioId,
      notas,
    },
  });
}

export async function ajustarStock(
  tx: Tx,
  productoId: string,
  cantidad: number,
  maquinaId: string | null,
  motivo: string,
  usuarioId?: string,
): Promise<void> {
  if (cantidad === 0) return;

  if (maquinaId) {
    const cur = await tx.stockMaquina.findUnique({
      where: { maquinaId_productoId: { maquinaId, productoId } },
    });
    const nuevo = (cur?.cantidad ?? 0) + cantidad;
    if (nuevo < 0) throw new Error('STOCK_INSUFICIENTE');
    await tx.stockMaquina.upsert({
      where: { maquinaId_productoId: { maquinaId, productoId } },
      create: { maquinaId, productoId, cantidad: nuevo },
      update: { cantidad: nuevo },
    });
  } else {
    const cur = await tx.bodegaStock.findUnique({ where: { productoId } });
    const nuevo = (cur?.cantidad ?? 0) + cantidad;
    if (nuevo < 0) throw new Error('STOCK_INSUFICIENTE');
    await tx.bodegaStock.upsert({
      where: { productoId },
      create: { productoId, cantidad: nuevo },
      update: { cantidad: nuevo },
    });
  }

  await tx.movimiento.create({
    data: {
      tipo: TipoMovimiento.AJUSTE,
      productoId,
      cantidad,
      maquinaId,
      usuarioId,
      notas: motivo,
    },
  });
}
