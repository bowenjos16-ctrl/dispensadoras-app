import { prisma } from '@/lib/prisma';

async function getKPIs() {
  const startDay = new Date();
  startDay.setHours(0, 0, 0, 0);
  const startMonth = new Date();
  startMonth.setDate(1);
  startMonth.setHours(0, 0, 0, 0);

  const [
    ventasHoy,
    ventasMes,
    gananciaMes,
    comprasMes,
    productos,
    maquinas,
    alertas,
    bodegaTotal,
  ] = await Promise.all([
    prisma.venta.aggregate({
      where: { fecha: { gte: startDay } },
      _sum: { total: true },
    }),
    prisma.venta.aggregate({
      where: { fecha: { gte: startMonth } },
      _sum: { total: true, ganancia: true },
    }),
    prisma.venta.aggregate({
      where: { fecha: { gte: startMonth } },
      _sum: { ganancia: true },
    }),
    prisma.compra.aggregate({
      where: { fecha: { gte: startMonth } },
      _sum: { total: true },
    }),
    prisma.producto.count({ where: { deletedAt: null, activo: true } }),
    prisma.maquina.count({ where: { deletedAt: null, activa: true } }),
    prisma.alerta.count({ where: { estado: 'ACTIVA' } }),
    prisma.bodegaStock.aggregate({ _sum: { cantidad: true } }),
  ]);

  return {
    ventasHoy: Number(ventasHoy._sum.total ?? 0),
    ventasMes: Number(ventasMes._sum.total ?? 0),
    gananciaMes: Number(gananciaMes._sum.ganancia ?? 0),
    comprasMes: Number(comprasMes._sum.total ?? 0),
    productos,
    maquinas,
    alertas,
    bodegaTotal: Number(bodegaTotal._sum.cantidad ?? 0),
  };
}

async function getStockBajo() {
  const items = await prisma.bodegaStock.findMany({
    include: { producto: true },
    take: 50,
  });
  return items.filter((b) => b.cantidad <= b.producto.stockMinimo).slice(0, 10);
}

async function getStockMaquinas() {
  return prisma.maquina.findMany({
    where: { deletedAt: null, activa: true },
    include: {
      stockMaquinas: { include: { producto: true } },
    },
    orderBy: { codigo: 'asc' },
  });
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n);
}

export default async function DashboardPage() {
  const [kpis, stockBajo, maquinas] = await Promise.all([
    getKPIs(),
    getStockBajo(),
    getStockMaquinas(),
  ]);

  const cards = [
    { label: 'Ventas Hoy', value: fmtMoney(kpis.ventasHoy), color: 'bg-blue-600' },
    { label: 'Ventas Mes', value: fmtMoney(kpis.ventasMes), color: 'bg-emerald-600' },
    { label: 'Ganancia Mes', value: fmtMoney(kpis.gananciaMes), color: 'bg-purple-600' },
    { label: 'Compras Mes', value: fmtMoney(kpis.comprasMes), color: 'bg-amber-600' },
    { label: 'Productos', value: kpis.productos, color: 'bg-zinc-600' },
    { label: 'Máquinas', value: kpis.maquinas, color: 'bg-zinc-600' },
    { label: 'Stock Bodega', value: kpis.bodegaTotal, color: 'bg-cyan-600' },
    { label: 'Alertas Activas', value: kpis.alertas, color: 'bg-rose-600' },
  ];

  return (
    <div className="space-y-6 max-w-7xl">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">📊 Dashboard</h1>
        <p className="text-sm text-zinc-500 mt-1">Resumen del estado del sistema</p>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 shadow-sm"
          >
            <div className={`inline-block w-2 h-2 rounded-full ${c.color}`}></div>
            <div className="text-xs text-zinc-500 mt-1 uppercase tracking-wider">{c.label}</div>
            <div className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">{c.value}</div>
          </div>
        ))}
      </section>

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
          <h2 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-50">
            ⚠️ Stock bajo en bodega
          </h2>
          {stockBajo.length === 0 ? (
            <p className="text-sm text-zinc-500">Sin alertas de stock</p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {stockBajo.map((b) => (
                <li key={b.id} className="py-2 flex justify-between text-sm">
                  <span className="text-zinc-700 dark:text-zinc-300">{b.producto.nombre}</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">
                    {b.cantidad} / mín {b.producto.stockMinimo}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
          <h2 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-50">
            🤖 Stock por máquina
          </h2>
          <ul className="space-y-3">
            {maquinas.map((m) => {
              const total = m.stockMaquinas.reduce((s, sm) => s + sm.cantidad, 0);
              return (
                <li key={m.id} className="text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {m.codigo} — {m.empresa}
                    </span>
                    <span className="font-mono text-zinc-600 dark:text-zinc-400">{total} ud</span>
                  </div>
                  <div className="text-xs text-zinc-500">{m.nombre}</div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
