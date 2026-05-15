'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Prov = {
  id: string;
  nombre: string;
  ruc: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  activo: boolean;
};

export default function ProveedoresPage() {
  const [items, setItems] = useState<Prov[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Prov | null>(null);
  const [form, setForm] = useState({ nombre: '', ruc: '', telefono: '', email: '', direccion: '' });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch('/api/proveedores');
    const j = await r.json();
    if (j.success) setItems(j.data);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() {
    setEdit(null);
    setForm({ nombre: '', ruc: '', telefono: '', email: '', direccion: '' });
    setError(null);
    setOpen(true);
  }

  function openEdit(p: Prov) {
    setEdit(p);
    setForm({
      nombre: p.nombre,
      ruc: p.ruc ?? '',
      telefono: p.telefono ?? '',
      email: p.email ?? '',
      direccion: p.direccion ?? '',
    });
    setError(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const url = edit ? `/api/proveedores/${edit.id}` : '/api/proveedores';
    const r = await fetch(url, {
      method: edit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const j = await r.json();
    if (!j.success) { setError(j.error?.message ?? 'Error'); return; }
    setOpen(false);
    await load();
  }

  async function del(p: Prov) {
    if (!confirm(`¿Eliminar ${p.nombre}?`)) return;
    await fetch(`/api/proveedores/${p.id}`, { method: 'DELETE' });
    await load();
  }

  const cols: Column<Prov>[] = [
    { header: 'Nombre', accessor: (p) => p.nombre },
    { header: 'RUC', accessor: (p) => p.ruc ?? '—' },
    { header: 'Teléfono', accessor: (p) => p.telefono ?? '—' },
    { header: 'Email', accessor: (p) => p.email ?? '—' },
    {
      header: '',
      align: 'right',
      accessor: (p) => (
        <div className="flex gap-2 justify-end">
          <button onClick={() => openEdit(p)} className="text-blue-600 hover:underline text-xs">Editar</button>
          <button onClick={() => del(p)} className="text-rose-600 hover:underline text-xs">Eliminar</button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">🏢 Proveedores</h1>
        <button onClick={openNew} className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium">
          + Nuevo proveedor
        </button>
      </header>
      {loading ? <p className="text-zinc-500">Cargando...</p> : <DataTable columns={cols} rows={items} />}

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Editar proveedor' : 'Nuevo proveedor'}>
        <form onSubmit={save} className="space-y-3">
          <Input label="Nombre" required value={form.nombre} onChange={(v) => setForm({ ...form, nombre: v })} />
          <Input label="RUC / NIT" value={form.ruc} onChange={(v) => setForm({ ...form, ruc: v })} />
          <Input label="Teléfono" value={form.telefono} onChange={(v) => setForm({ ...form, telefono: v })} />
          <Input label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Input label="Dirección" value={form.direccion} onChange={(v) => setForm({ ...form, direccion: v })} />
          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm">Cancelar</button>
            <button className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-sm font-medium">Guardar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Input({ label, value, onChange, required, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; type?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
      />
    </div>
  );
}
