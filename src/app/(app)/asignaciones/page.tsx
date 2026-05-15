'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Producto = { id: string; sku: string; nombre: string; bodegaStock: { cantidad: number } | null };
type Maquina = { id: string; codigo: string; empresa: string };
type Asig = {
  id: string;
  numero: string;
  fecha: string;
  maquina: { codigo: string; empresa: string };
  producto: { nombre: string };
  cantidad: number;
  responsable: { firstName: string } | null;
};

export default function AsignacionesPage() {
  const [items, setItems] = useState<Asig[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ maquinaId: '', productoId: '', cantidad: '1', notas: '' });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [r1, r2, r3] = await Promise.all([
      fetch('/api/asignaciones').then((r) => r.json()),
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
    setForm({ maquinaId: '', productoId: '', cantidad: '1', notas: '' });
    setError(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const r = await fetch('/api/asignaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        maquinaId: form.maquinaId,
        productoId: form.productoId,
        cantidad: Number(form.cantidad),
        notas: form.notas || null,
      }),
    });
    const j = await r.json();
    if (!j.success) {
      setError(j.error?.message === 'STOCK_INSUFICIENTE' ? 'Stock insuficiente en bodega' : (j.error?.message ?? 'Error'));
      return;
    }
    setOpen(false);
    await load();
  }

  const cols: Column<Asig>[] = [
    { header: 'Nº', accessor: (a) => <code className="font-mono text-xs">{a.numero}</code> },
    { header: 'Fecha', accessor: (a) => new Date(a.fecha).toLocaleDateString('es-EC') },
    { header: 'Máquina', accessor: (a) => `${a.maquina.codigo} · ${a.maquina.empresa}` },
    { header: 'Producto', accessor: (a) => a.producto.nombre },
    { header: 'Cantidad', align: 'right', accessor: (a) => a.cantidad },
    { header: 'Responsable', accessor: (a) => a.responsable?.firstName ?? '—' },
  ];

  const productoSel = productos.find((p) => p.id === form.productoId);

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">🚚 Asignaciones (bodega → máquina)</h1>
        <button onClick={openNew} className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium">
          + Nueva asignación
        </button>
      </header>
      {loading ? <p className="text-zinc-500">Cargando...</p> : <DataTable columns={cols} rows={items} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Nueva asignación">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Máquina destino</label>
            <select
              required
              value={form.maquinaId}
              onChange={(e) => setForm({ ...form, maquinaId: e.target.value })}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
            >
              <option value="">— Seleccionar —</option>
              {maquinas.map((m) => (
                <option key={m.id} value={m.id}>{m.codigo} — {m.empresa}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Producto</label>
            <select
              required
              value={form.productoId}
              onChange={(e) => setForm({ ...form, productoId: e.target.value })}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
            >
              <option value="">— Seleccionar —</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.nombre} (bodega: {p.bodegaStock?.cantidad ?? 0})
                </option>
              ))}
            </select>
            {productoSel && (
              <p className="text-xs text-zinc-500 mt-1">
                Stock disponible en bodega: <strong>{productoSel.bodegaStock?.cantidad ?? 0}</strong>
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Cantidad</label>
            <input
              type="number"
              min="1"
              required
              value={form.cantidad}
              onChange={(e) => setForm({ ...form, cantidad: e.target.value })}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notas</label>
            <input
              value={form.notas}
              onChange={(e) => setForm({ ...form, notas: e.target.value })}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
            />
          </div>
          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm">Cancelar</button>
            <button className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-sm font-medium">Asignar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
