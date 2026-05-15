import { prisma } from '@/lib/prisma';

async function getData() {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);

  const [topProductos, ventasPorMaquina, ventasPorEmpresa] = await Promise.all([
    prisma.detalleVenta.groupBy({
      by: ['productoId'],
      where: { venta: { fecha: { gte: start } } },
      _sum: { cantidad: true, subtotal: true, ganancia: true },
      orderBy: { _sum: { cantidad: 'desc' } },
      take: 10,
    }),
    prisma.venta.groupBy({
      by: ['maquinaId'],
      where: { fecha: { gte: start } },
      _sum: { total: true, ganancia: true },
      _count: true,
      orderBy: { _sum: { total: 'desc' } },
    }),
    prisma.venta.findMany({
      where: { fecha: { gte: start } },
      include: { maquina: true },
    }),
  ]);

  const productos = await prisma.producto.findMany({
    where: { id: { in: topProductos.map((t) => t.productoId) } },
  });
  const productoMap = new Map(productos.map((p) => [p.id, p]));

  const maquinas = await prisma.maquina.findMany({
    where: { id: { in: ventasPorMaquina.map((v) => v.maquinaId) } },
  });
  const maquinaMap = new Map(maquinas.map((m) => [m.id, m]));

  // Ventas por empresa
  const empresaTotals = new Map<string, { total: number; ganancia: number; count: number }>();
  for (const v of ventasPorEmpresa) {
    const cur = empresaTotals.get(v.maquina.empresa) ?? { total: 0, ganancia: 0, count: 0 };
    cur.total += Number(v.total);
    cur.ganancia += Number(v.ganancia);
    cur.count += 1;
    empresaTotals.set(v.maquina.empresa, cur);
  }

  return {
    topProductos: topProductos.map((t) => ({ producto: productoMap.get(t.productoId), ...t })),
    ventasPorMaquina: ventasPorMaquina.map((v) => ({ maquina: maquinaMap.get(v.maquinaId), ...v })),
    ventasPorEmpresa: Array.from(empresaTotals.entries()).map(([empresa, v]) => ({ empresa, ...v })),
  };
}

export default async function ReportesPage() {
  const { topProductos, ventasPorMaquina, ventasPorEmpresa } = await getData();

  return (
    <div className="space-y-6 max-w-7xl">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">📈 Reportes</h1>
          <p className="text-sm text-zinc-500 mt-1">Resumen del mes en curso</p>
        </div>
      </header>

      <section>
        <h2 className="text-lg font-semibold mb-2">🏆 Top 10 productos del mes</h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Producto</th>
                <th className="px-4 py-2 text-right font-medium">Unidades</th>
                <th className="px-4 py-2 text-right font-medium">Ventas</th>
                <th className="px-4 py-2 text-right font-medium">Ganancia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {topProductos.map((t, i) => (
                <tr key={t.productoId}>
                  <td className="px-4 py-2">{i + 1}. {t.producto?.nombre ?? '—'}</td>
                  <td className="px-4 py-2 text-right font-medium">{t._sum.cantidad ?? 0}</td>
                  <td className="px-4 py-2 text-right">${Number(t._sum.subtotal ?? 0).toFixed(2)}</td>
                  <td className="px-4 py-2 text-right text-emerald-600">${Number(t._sum.ganancia ?? 0).toFixed(2)}</td>
                </tr>
              ))}
              {topProductos.length === 0 && (
                <tr><td colSpan={4} className="text-center py-4 text-zinc-500">Sin ventas este mes</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-lg font-semibold mb-2">🤖 Ventas por máquina</h2>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="min-w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Máquina</th>
                  <th className="px-4 py-2 text-right font-medium">Ventas</th>
                  <th className="px-4 py-2 text-right font-medium">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {ventasPorMaquina.map((v) => (
                  <tr key={v.maquinaId}>
                    <td className="px-4 py-2">{v.maquina?.codigo} — {v.maquina?.empresa}</td>
                    <td className="px-4 py-2 text-right">${Number(v._sum.total ?? 0).toFixed(2)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600">${Number(v._sum.ganancia ?? 0).toFixed(2)}</td>
                  </tr>
                ))}
                {ventasPorMaquina.length === 0 && (
                  <tr><td colSpan={3} className="text-center py-4 text-zinc-500">Sin datos</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-2">🏢 Ventas por empresa</h2>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="min-w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Empresa</th>
                  <th className="px-4 py-2 text-right font-medium">Ventas</th>
                  <th className="px-4 py-2 text-right font-medium">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {ventasPorEmpresa.map((e) => (
                  <tr key={e.empresa}>
                    <td className="px-4 py-2">{e.empresa}</td>
                    <td className="px-4 py-2 text-right">${e.total.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600">${e.ganancia.toFixed(2)}</td>
                  </tr>
                ))}
                {ventasPorEmpresa.length === 0 && (
                  <tr><td colSpan={3} className="text-center py-4 text-zinc-500">Sin datos</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <h2 className="text-lg font-semibold mb-2">📧 Enviar reporte por email</h2>
        <p className="text-sm text-zinc-500 mb-3">Próximamente: configura SMTP en el .env y usa el bot Telegram /reporte para envío manual.</p>
        <button disabled className="rounded-lg bg-zinc-300 dark:bg-zinc-700 text-zinc-600 px-4 py-2 text-sm cursor-not-allowed">
          Enviar reporte ahora (próximamente)
        </button>
      </section>
    </div>
  );
}
