import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { Sidebar } from '@/components/Sidebar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <div className="flex min-h-full bg-zinc-50 dark:bg-zinc-950">
      <Sidebar user={{ firstName: user.firstName, email: user.email, role: user.role }} />
      <main className="flex-1 p-6 overflow-auto">{children}</main>
    </div>
  );
}
