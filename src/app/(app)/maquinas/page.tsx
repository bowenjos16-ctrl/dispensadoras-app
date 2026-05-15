'use client';

import { useEffect, useState, useCallback } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Modal } from '@/components/Modal';

type Maq = {
  id: string;
  codigo: string;
  nombre: string;
  empresa: string;
  direccion: string | null;
  referencia: string | null;
  activa: boolean;
  stockMaquinas: { cantidad: number }[];
};

export default function MaquinasPage() {
  const [items, setItems] = useState<Maq[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Maq | null>(null);
  const [form, setForm] = useState({ codigo: '', nombre: '', empresa: '', direccion: '', referencia: '' });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch('/api/maquinas');
    const j = await r.json();
    if (j.success) setItems(j.data);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() {
    setEdit(null);
    setForm({ codigo: '', nombre: '', empresa: '', direccion: '', referencia: '' });
    setError(null);
    setOpen(true);
  }
  function openEdit(m: Maq) {
    setEdit(m);
    setForm({
      codigo: m.codigo,
      nombre: m.nombre,
      empresa: m.empresa,
      direccion: m.direccion ?? '',
      referencia: m.referencia ?? '',
    });
    setError(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const url = edit ? `/api/maquinas/${edit.id}` : '/api/maquinas';
    const r = await fetch(url, {
      method: edit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(edit ? { ...form, codigo: undefined } : form),
    });
    const j = await r.json();
    if (!j.success) { setError(j.error?.message ?? 'Error'); return; }
    setOpen(false);
    await load();
  }

  async function del(m: Maq) {
    if (!confirm(`¿Eliminar máquina ${m.codigo}?`)) return;
    await fetch(`/api/maquinas/${m.id}`, { method: 'DELETE' });
    await load();
  }

  const cols: Column<Maq>[] = [
    { header: 'Código', accessor: (m) => <code className="font-mono">{m.codigo}</code> },
    { header: 'Nombre', accessor: (m) => m.nombre },
    { header: 'Empresa', accessor: (m) => m.empresa },
    { header: 'Dirección', accessor: (m) => m.direccion ?? '—' },
    {
      header: 'Stock total',
      align: 'right',
      accessor: (m) => m.stockMaquinas.reduce((s, x) => s + x.cantidad, 0),
    },
    {
      header: '',
      align: 'right',
      accessor: (m) => (
        <div className="flex gap-2 justify-end">
          <button onClick={() => openEdit(m)} className="text-blue-600 hover:underline text-xs">Editar</button>
          <button onClick={() => del(m)} className="text-rose-600 hover:underline text-xs">Eliminar</button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 max-w-7xl">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">🤖 Máquinas</h1>
        <button onClick={openNew} className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium">
          + Nueva máquina
        </button>
      </header>
      {loading ? <p className="text-zinc-500">Cargando...</p> : <DataTable columns={cols} rows={items} />}

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? 'Editar máquina' : 'Nueva máquina'}>
        <form onSubmit={save} className="space-y-3">
          {!edit && <Input label="Código (M01, M02...)" required value={form.codigo} onChange={(v) => setForm({ ...form, codigo: v })} />}
          <Input label="Nombre" required value={form.nombre} onChange={(v) => setForm({ ...form, nombre: v })} />
          <Input label="Empresa" required value={form.empresa} onChange={(v) => setForm({ ...form, empresa: v })} />
          <Input label="Dirección" value={form.direccion} onChange={(v) => setForm({ ...form, direccion: v })} />
          <Input label="Referencia" value={form.referencia} onChange={(v) => setForm({ ...form, referencia: v })} />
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

function Input({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">{label}</label>
      <input
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm"
      />
    </div>
  );
}
