'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';

const NAV = [
  { href: '/dashboard', label: '📊 Dashboard' },
  { href: '/productos', label: '🛒 Productos' },
  { href: '/proveedores', label: '🏢 Proveedores' },
  { href: '/maquinas', label: '🤖 Máquinas' },
  { href: '/compras', label: '📥 Compras' },
  { href: '/asignaciones', label: '🚚 Asignaciones' },
  { href: '/ventas', label: '💰 Ventas' },
  { href: '/inventario', label: '📦 Inventario' },
  { href: '/movimientos', label: '🔄 Movimientos' },
  { href: '/reportes', label: '📈 Reportes' },
];

export function Sidebar({ user }: { user: { firstName: string; email: string; role: string } }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <aside className="w-60 shrink-0 bg-zinc-900 text-zinc-100 flex flex-col h-screen sticky top-0">
      <div className="px-5 py-5 border-b border-zinc-800">
        <h1 className="text-lg font-bold">🥤 Dispensadoras</h1>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {NAV.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`block px-3 py-2 rounded-md text-sm transition ${
                active
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-zinc-800 text-xs">
        <div className="text-zinc-400 mb-2">
          <div className="font-medium text-zinc-200">{user.firstName}</div>
          <div className="text-[10px]">{user.email}</div>
          <div className="text-[10px] mt-0.5">
            <span className="px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-200">{user.role}</span>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
