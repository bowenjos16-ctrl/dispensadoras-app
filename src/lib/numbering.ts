/**
 * Generadores de número correlativo.
 *  C20260514-0001 → Compras
 *  A20260514-0001 → Asignaciones
 *  V20260514-0001 → Ventas
 */
import { prisma } from './prisma';

function fechaSlug(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

async function siguienteSecuencia(
  modelCount: () => Promise<number>,
  prefix: string,
): Promise<string> {
  const count = await modelCount();
  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}${fechaSlug()}-${seq}`;
}

export async function nuevoNumeroCompra(): Promise<string> {
  return siguienteSecuencia(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return prisma.compra.count({ where: { createdAt: { gte: start } } });
  }, 'C');
}

export async function nuevoNumeroAsignacion(): Promise<string> {
  return siguienteSecuencia(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return prisma.asignacion.count({ where: { createdAt: { gte: start } } });
  }, 'A');
}

export async function nuevoNumeroVenta(): Promise<string> {
  return siguienteSecuencia(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return prisma.venta.count({ where: { createdAt: { gte: start } } });
  }, 'V');
}

export async function nuevoSkuAuto(): Promise<string> {
  const count = await prisma.producto.count({ where: { sku: { startsWith: 'AUTO-' } } });
  return `AUTO-${String(count + 1).padStart(4, '0')}`;
}
