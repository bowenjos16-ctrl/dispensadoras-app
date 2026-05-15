'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Producto = {
  id: string;
  sku: string;
  nombre: string;
  categoria: string | null;
  unidad: string;
  precioCompra: string;
  precioVenta: string;
  stockMinimo: number;
  vidaUtilDias: number | null;
  activo: boolean;
  bodegaStock: { cantidad: number } | null;
};

const empty = {
  sku: '',
  nombre: '',
  categoria: '',
  unidad: 'unidad',
  precioCompra: '',
  precioVenta: '',
  stockMinimo: '5',
  vidaUtilDias: '',
  activo: true,
};

export default function ProductosPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch(`/api/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    const json = await r.json();
    if (json.success) setProductos(json.data);
    setLoading(false);
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditingId(null);
    setForm(empty);
    setError(null);
    setOpen(true);
  }

  function openEdit(p: Producto) {
    setEditingId(p.id);
    setForm({
      sku: p.sku,
      nombre: p.nombre,
      categoria: p.categoria ?? '',
      unidad: p.unidad,
      precioCompra: String(p.precioCompra),
      precioVenta: String(p.precioVenta),
      stockMinimo: String(p.stockMinimo),
      vidaUtilDias: p.vidaUtilDias ? String(p.vidaUtilDias) : '',
      activo: p.activo,
    });
    setError(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const url = editingId ? `/api/productos/${editingId}` : '/api/productos';
    const method = editingId ? 'PATCH' : 'POST';
    const payload = {
      ...(editingId ? {} : { sku: form.sku }),
      nombre: form.nombre,
      categoria: form.categoria || null,
      unidad: form.unidad,
      precioCompra: form.precioCompra,
      precioVenta: form.precioVenta,
      stockMinimo: form.stockMinimo,
      vidaUtilDias: form.vidaUtilDias || null,
      activo: form.activo,
    };
    const r = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await r.json();
    setSaving(false);
    if (!json.success) {
      setError(json.error?.message ?? 'Error al guardar');
      return;
    }
    setOpen(false);
    await load();
  }

  async function del(p: Producto) {
    if (!confirm(`¿Eliminar ${p.nombre}?`)) return;
    await fetch(`/api/productos/${p.id}`, { method: 'DELETE' });
    await load();
  }

  const cols: Column<Producto>[] = [
    { header: 'SKU', accessor: (p) => <code className="font-mono">{p.sku}</code> },
    { header: 'Nombre', accessor: (p) => p.nombre },
    { header: 'Categoría', accessor: (p) => p.categoria ?? '—' },
    {
      header: 'P. Compra',
      align: 'right',
      accessor: (p) => `$${Number(p.precioCompra).toFixed(2)}`,
    },
    {
      header: 'P. Venta',
      align: 'right',
      accessor: (p) => `$${Number(p.precioVenta).toFixed(2)}`,
    },
    {
      header: 'Stock Bodega',
      align: 'right',
      accessor: (p) => (
        <span
          className={
            (p.bodegaStock?.cantidad ?? 0) <= p.stockMinimo
              ? 'text-rose-600 font-medium'
              : 'text-zinc-700 dark:text-zinc-300'
          }
        >
          {p.bodegaStock?.cantidad ?? 0}
        </span>
      ),
    },
    {
      header: '',
      align: 'right',
      accessor: (p) => (
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => openEdit(p)}
            className="text-blue-600 hover:underline text-xs"
          >
            Editar
          </button>
          <button
            onClick={() => del(p)}
            className="text-rose-600 hover:underline text-xs"
          >
            Eliminar
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">🛒 Productos</h1>
          <p className="text-sm text-zinc-500 mt-1">{productos.length} en catálogo</p>
        </div>
        <button
          onClick={openNew}
          className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
        >
          + Nuevo producto
        </button>
      </header>

      <div className="flex">
        <input
          type="search"
          placeholder="Buscar por SKU o nombre..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm w-72"
        />
      </div>

      {loading ? (
        <div className="text-center py-8 text-zinc-500 text-sm">Cargando...</div>
      ) : (
        <DataTable columns={cols} rows={productos} empty="Sin productos. Crea el primero." />
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'Editar producto' : 'Nuevo producto'}
      >
        <form onSubmit={save} className="space-y-3">
          {!editingId && (
            <Field label="SKU">
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className={inputCls}
              />
            </Field>
          )}
          <Field label="Nombre">
            <input
              required
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría">
              <input
                value={form.categoria}
                onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Unidad">
              <input
                value={form.unidad}
                onChange={(e) => setForm({ ...form, unidad: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio compra">
              <input
                type="number"
                step="0.01"
                value={form.precioCompra}
                onChange={(e) => setForm({ ...form, precioCompra: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Precio venta">
              <input
                type="number"
                step="0.01"
                value={form.precioVenta}
                onChange={(e) => setForm({ ...form, precioVenta: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stock mínimo">
              <input
                type="number"
                value={form.stockMinimo}
                onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Vida útil (días)">
              <input
                type="number"
                value={form.vidaUtilDias}
                onChange={(e) => setForm({ ...form, vidaUtilDias: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(e) => setForm({ ...form, activo: e.target.checked })}
            />
            Activo
          </label>

          {error && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 text-sm text-zinc-700 dark:text-zinc-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-1.5 text-sm font-medium"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const inputCls =
  'w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}
