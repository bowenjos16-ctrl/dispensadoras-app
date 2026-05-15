import { prisma } from '@/lib/prisma';

export default async function InventarioPage() {
  const [bodega, maquinas] = await Promise.all([
    prisma.bodegaStock.findMany({
      include: { producto: true },
      orderBy: { producto: { nombre: 'asc' } },
    }),
    prisma.maquina.findMany({
      where: { deletedAt: null, activa: true },
      include: { stockMaquinas: { include: { producto: true } } },
      orderBy: { codigo: 'asc' },
    }),
  ]);

  return (
    <div className="space-y-6 max-w-7xl">
      <header>
        <h1 className="text-2xl font-bold">📦 Inventario</h1>
        <p className="text-sm text-zinc-500 mt-1">Stock actual en bodega y por máquina</p>
      </header>

      <section>
        <h2 className="text-lg font-semibold mb-2">🏬 Bodega central</h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50">
              <tr>
                <th className="px-4 py-2 text-left font-medium">SKU</th>
                <th className="px-4 py-2 text-left font-medium">Producto</th>
                <th className="px-4 py-2 text-right font-medium">Stock</th>
                <th className="px-4 py-2 text-right font-medium">Mínimo</th>
                <th className="px-4 py-2 text-right font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {bodega.map((b) => {
                const bajo = b.cantidad <= b.producto.stockMinimo;
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-2 font-mono text-xs">{b.producto.sku}</td>
                    <td className="px-4 py-2">{b.producto.nombre}</td>
                    <td className="px-4 py-2 text-right font-medium">{b.cantidad}</td>
                    <td className="px-4 py-2 text-right text-zinc-500">{b.producto.stockMinimo}</td>
                    <td className="px-4 py-2 text-right">
                      {bajo ? (
                        <span className="text-xs px-2 py-0.5 rounded bg-rose-100 text-rose-700">Bajo</span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {bodega.length === 0 && (
                <tr><td colSpan={5} className="text-center py-4 text-zinc-500">Sin productos en bodega</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">🤖 Por máquina</h2>
        <div className="grid lg:grid-cols-2 gap-4">
          {maquinas.map((m) => (
            <div key={m.id} className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
              <div className="font-semibold">{m.codigo} — {m.empresa}</div>
              <div className="text-xs text-zinc-500 mb-2">{m.nombre}</div>
              {m.stockMaquinas.length === 0 ? (
                <p className="text-xs text-zinc-500">Sin stock asignado</p>
              ) : (
                <ul className="text-sm divide-y divide-zinc-100 dark:divide-zinc-800">
                  {m.stockMaquinas.map((s) => (
                    <li key={s.id} className="py-1.5 flex justify-between">
                      <span>{s.producto.nombre}</span>
                      <span className="font-mono">{s.cantidad}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
