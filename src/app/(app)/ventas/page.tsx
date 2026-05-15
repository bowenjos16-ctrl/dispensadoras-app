'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Producto = { id: string; sku: string; nombre: string; precioVenta: string };
type Maquina = { id: string; codigo: string; empresa: string; stockMaquinas: { productoId: string; cantidad: number }[] };
type Venta = {
  id: string;
  numero: string;
  fecha: string;
  maquina: { codigo: string; empresa: string };
  total: string;
  ganancia: string;
  detalles: { producto: { nombre: string }; cantidad: number }[];
};

type Linea = { productoId: string; cantidad: string; precioUnitario: string };

export default function VentasPage() {
  const [items, setItems] = useState<Venta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [maquinaId, setMaquinaId] = useState('');
  const [lineas, setLineas] = useState<Linea[]>([{ productoId: '', cantidad: '1', precioUnitario: '' }]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [r1, r2, r3] = await Promise.all([
      fetch('/api/ventas').then((r) => r.json()),
      fetch('/api/productos').then((r) => r.json()),
      fetch('/api/maquinas').then((r) => r.json()),
    ]);
    if (r1.success) setItems(r1.data);
    if (r2.success) setProductos(r2.data);
    if (r3.success) setMaquinas(r3.data);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() {
    setMaquinaId('');
    setLineas([{ productoId: '', cantidad: '1', precioUnitario: '' }]);
    setError(null);
    setOpen(true);
  }

  function setLineaValue(idx: number, key: keyof Linea, val: string) {
    setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, [key]: val } : l)));
    if (key === 'productoId') {
      const p = productos.find((x) => x.id === val);
      if (p) setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, precioUnitario: String(p.precioVenta) } : l)));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      maquinaId,
      lineas: lineas
        .filter((l) => l.productoId && Number(l.cantidad) > 0)
        .map((l) => ({
          productoId: l.productoId,
          cantidad: Number(l.cantidad),
          precioUnitario: Number(l.precioUnitario),
        })),
    };
    if (payload.lineas.length === 0) { setError('Agrega al menos una línea'); return; }
    const r = await fetch('/api/ventas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const j = await r.json();
    if (!j.success) {
      setError(j.error?.message === 'STOCK_INSUFICIENTE' ? 'Stock insuficiente en máquina' : (j.error?.message ?? 'Error'));
      return;
    }
    setOpen(false);
    await load();
  }

  const maqSel = maquinas.find((m) => m.id === maquinaId);
  const totalForm = lineas.reduce((s, l) => s + Number(l.cantidad || 0) * Number(l.precioUnitario || 0), 0);

  const cols: Column<Venta>[] = [
    { header: 'Nº', accessor: (v) => <code className="font-mono text-xs">{v.numero}</code> },
    { header: 'Fecha', accessor: (v) => new Date(v.fecha).toLocaleDateString('es-EC') },
    { header: 'Máquina', accessor: (v) => `${v.maquina.codigo} · ${v.maquina.empresa}` },
    { header: 'Items', align: 'right', accessor: (v) => v.detalles.length },
    { header: 'Total', align: 'right', accessor: (v) => `$${Number(v.total).toFixed(2)}` },
    { header: 'Ganancia', align: 'right', accessor: (v) => <span className="text-emerald-600">${Number(v.ganancia).toFixed(2)}</span> },
  ];

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">💰 Ventas</h1>
        <button onClick={openNew} className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium">
          + Nueva venta
        </button>
      </header>
      {loading ? <p className="text-zinc-500">Cargando...</p> : <DataTable columns={cols} rows={items} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Registrar venta">
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Máquina</label>
            <select
              required
              value={maquinaId}
              onChange={(e) => setMaquinaId(e.target.value)}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
            >
              <option value="">— Seleccionar —</option>
              {maquinas.map((m) => (
                <option key={m.id} value={m.id}>{m.codigo} — {m.empresa}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-medium">Productos vendidos</label>
              <button
                type="button"
                onClick={() => setLineas([...lineas, { productoId: '', cantidad: '1', precioUnitario: '' }])}
                className="text-xs text-blue-600 hover:underline"
              >
                + Agregar
              </button>
            </div>
            <div className="space-y-2">
              {lineas.map((l, i) => {
                const stockEnMaq = maqSel?.stockMaquinas.find((s) => s.productoId === l.productoId)?.cantidad ?? 0;
                return (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={l.productoId}
                      onChange={(e) => setLineaValue(i, 'productoId', e.target.value)}
                      className="col-span-6 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                    >
                      <option value="">— Producto —</option>
                      {productos.map((p) => (
                        <option key={p.id} value={p.id}>{p.sku} · {p.nombre}</option>
                      ))}
                    </select>
                    <input
                      type="number" min="1"
                      placeholder="Cant"
                      value={l.cantidad}
                      onChange={(e) => setLineaValue(i, 'cantidad', e.target.value)}
                      className="col-span-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                    />
                    <input
                      type="number" step="0.01"
                      placeholder="Precio"
                      value={l.precioUnitario}
                      onChange={(e) => setLineaValue(i, 'precioUnitario', e.target.value)}
                      className="col-span-3 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                    />
                    <button type="button" onClick={() => setLineas(lineas.filter((_, ix) => ix !== i))} className="col-span-1 text-rose-600 text-sm">×</button>
                    {l.productoId && maqSel && (
                      <div className="col-span-12 text-[10px] text-zinc-500 -mt-1 ml-1">
                        Stock en {maqSel.codigo}: {stockEnMaq}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="text-right text-sm font-medium mt-2">Total: ${totalForm.toFixed(2)}</div>
          </div>

          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm">Cancelar</button>
            <button className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-sm font-medium">Registrar venta</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
