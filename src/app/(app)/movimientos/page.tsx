import { prisma } from '@/lib/prisma';

const TIPO_LABEL: Record<string, string> = {
  COMPRA: '📥 Compra',
  ASIGNACION_OUT: '📤 Sale bodega',
  ASIGNACION_IN: '📦 Llega máquina',
  VENTA: '💰 Venta',
  AJUSTE: '🔧 Ajuste',
  DEVOLUCION: '↩️ Devolución',
};

export default async function MovimientosPage() {
  const movs = await prisma.movimiento.findMany({
    include: { producto: true, maquina: true, usuario: true },
    orderBy: { fecha: 'desc' },
    take: 200,
  });

  return (
    <div className="space-y-4 max-w-7xl">
      <header>
        <h1 className="text-2xl font-bold">🔄 Movimientos</h1>
        <p className="text-sm text-zinc-500 mt-1">Últimos 200 movimientos de inventario</p>
      </header>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Fecha</th>
              <th className="px-4 py-2 text-left font-medium">Tipo</th>
              <th className="px-4 py-2 text-left font-medium">Producto</th>
              <th className="px-4 py-2 text-left font-medium">Máquina</th>
              <th className="px-4 py-2 text-right font-medium">Cantidad</th>
              <th className="px-4 py-2 text-left font-medium">Usuario</th>
              <th className="px-4 py-2 text-left font-medium">Notas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {movs.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2 text-xs text-zinc-500">{new Date(m.fecha).toLocaleString('es-EC')}</td>
                <td className="px-4 py-2">{TIPO_LABEL[m.tipo] ?? m.tipo}</td>
                <td className="px-4 py-2">{m.producto.nombre}</td>
                <td className="px-4 py-2 text-zinc-600">{m.maquina?.codigo ?? '—'}</td>
                <td className={`px-4 py-2 text-right font-mono ${m.cantidad < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                </td>
                <td className="px-4 py-2 text-zinc-600">{m.usuario?.firstName ?? '—'}</td>
                <td className="px-4 py-2 text-xs text-zinc-500">{m.notas ?? ''}</td>
              </tr>
            ))}
            {movs.length === 0 && (
              <tr><td colSpan={7} className="text-center py-4 text-zinc-500">Sin movimientos todavía</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
