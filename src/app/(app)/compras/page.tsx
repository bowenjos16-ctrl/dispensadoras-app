'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Producto = { id: string; sku: string; nombre: string; precioCompra: string };
type Proveedor = { id: string; nombre: string };
type Compra = {
  id: string;
  numero: string;
  fecha: string;
  proveedor: { nombre: string } | null;
  numeroFactura: string | null;
  total: string;
  origen: string;
  detalles: Array<{ id: string; producto: { nombre: string }; cantidad: number; subtotal: string }>;
};

type Linea = { productoId: string; cantidad: string; costoUnitario: string };

export default function ComprasPage() {
  const [items, setItems] = useState<Compra[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [provs, setProvs] = useState<Proveedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ proveedorId: '', numeroFactura: '', notas: '' });
  const [lineas, setLineas] = useState<Linea[]>([{ productoId: '', cantidad: '1', costoUnitario: '0' }]);

  const load = useCallback(async () => {
    setLoading(true);
    const [r1, r2, r3] = await Promise.all([
      fetch('/api/compras').then((r) => r.json()),
      fetch('/api/productos').then((r) => r.json()),
      fetch('/api/proveedores').then((r) => r.json()),
    ]);
    if (r1.success) setItems(r1.data);
    if (r2.success) setProductos(r2.data);
    if (r3.success) setProvs(r3.data);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() {
    setForm({ proveedorId: '', numeroFactura: '', notas: '' });
    setLineas([{ productoId: '', cantidad: '1', costoUnitario: '0' }]);
    setError(null);
    setOpen(true);
  }

  function setLineaValue(idx: number, key: keyof Linea, val: string) {
    setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, [key]: val } : l)));
    if (key === 'productoId') {
      const p = productos.find((x) => x.id === val);
      if (p) setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, costoUnitario: String(p.precioCompra) } : l)));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      proveedorId: form.proveedorId || null,
      numeroFactura: form.numeroFactura || null,
      notas: form.notas || null,
      origen: 'MANUAL' as const,
      lineas: lineas
        .filter((l) => l.productoId && Number(l.cantidad) > 0)
        .map((l) => ({
          productoId: l.productoId,
          cantidad: Number(l.cantidad),
          costoUnitario: Number(l.costoUnitario),
        })),
    };
    if (payload.lineas.length === 0) {
      setError('Agrega al menos una línea');
      setSaving(false);
      return;
    }
    const r = await fetch('/api/compras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const j = await r.json();
    setSaving(false);
    if (!j.success) { setError(j.error?.message ?? 'Error'); return; }
    setOpen(false);
    await load();
  }

  const totalForm = lineas.reduce((s, l) => s + Number(l.cantidad || 0) * Number(l.costoUnitario || 0), 0);

  const cols: Column<Compra>[] = [
    { header: 'Nº', accessor: (c) => <code className="font-mono text-xs">{c.numero}</code> },
    { header: 'Fecha', accessor: (c) => new Date(c.fecha).toLocaleDateString('es-EC') },
    { header: 'Proveedor', accessor: (c) => c.proveedor?.nombre ?? '—' },
    { header: 'Factura', accessor: (c) => c.numeroFactura ?? '—' },
    { header: 'Items', align: 'right', accessor: (c) => c.detalles.length },
    { header: 'Total', align: 'right', accessor: (c) => `$${Number(c.total).toFixed(2)}` },
    { header: 'Origen', accessor: (c) => <span className="text-xs">{c.origen}</span> },
  ];

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">📥 Compras</h1>
        <button onClick={openNew} className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium">
          + Nueva compra
        </button>
      </header>
      {loading ? <p className="text-zinc-500">Cargando...</p> : <DataTable columns={cols} rows={items} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Nueva compra">
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Proveedor</label>
              <select
                value={form.proveedorId}
                onChange={(e) => setForm({ ...form, proveedorId: e.target.value })}
                className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
              >
                <option value="">— Sin proveedor —</option>
                {provs.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nº factura</label>
              <input
                value={form.numeroFactura}
                onChange={(e) => setForm({ ...form, numeroFactura: e.target.value })}
                className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-medium">Productos</label>
              <button
                type="button"
                onClick={() => setLineas([...lineas, { productoId: '', cantidad: '1', costoUnitario: '0' }])}
                className="text-xs text-blue-600 hover:underline"
              >
                + Agregar línea
              </button>
            </div>
            <div className="space-y-2">
              {lineas.map((l, i) => (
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
                    type="number"
                    min="1"
                    placeholder="Cant"
                    value={l.cantidad}
                    onChange={(e) => setLineaValue(i, 'cantidad', e.target.value)}
                    className="col-span-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Costo"
                    value={l.costoUnitario}
                    onChange={(e) => setLineaValue(i, 'costoUnitario', e.target.value)}
                    className="col-span-3 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setLineas(lineas.filter((_, ix) => ix !== i))}
                    className="col-span-1 text-rose-600 text-sm"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="text-right text-sm font-medium mt-2">Total: ${totalForm.toFixed(2)}</div>
          </div>

          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm">Cancelar</button>
            <button disabled={saving} className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-1.5 text-sm font-medium">
              {saving ? 'Guardando...' : 'Registrar compra'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
