import { getCurrentUser } from '@/lib/auth';
import { ok, fail } from '@/lib/api';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail('UNAUTHORIZED', 'No autenticado', 401);
  return ok({
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
  });
}
