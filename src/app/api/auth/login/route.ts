import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword, setSessionCookie } from '@/lib/auth';
import { ok, fail, handleError } from '@/lib/api';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !user.isActive || user.deletedAt) {
      return fail('INVALID_CREDENTIALS', 'Credenciales inválidas', 401);
    }
    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      return fail('INVALID_CREDENTIALS', 'Credenciales inválidas', 401);
    }

    await setSessionCookie({ userId: user.id, email: user.email, role: user.role });
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return ok({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    });
  } catch (err) {
    return handleError(err);
  }
}
