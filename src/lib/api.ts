import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function fail(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
) {
  return NextResponse.json(
    {
      success: false,
      error: { code, message, ...(details ? { details } : {}) },
    },
    { status },
  );
}

export function handleError(err: unknown) {
  if (err instanceof ZodError) {
    return fail('VALIDATION_ERROR', 'Datos inválidos', 400, err.flatten());
  }
  if (err instanceof Error) {
    if (err.message === 'UNAUTHORIZED') return fail('UNAUTHORIZED', 'No autenticado', 401);
    if (err.message === 'FORBIDDEN') return fail('FORBIDDEN', 'Sin permisos', 403);
    if (err.message === 'NOT_FOUND') return fail('NOT_FOUND', 'Recurso no encontrado', 404);
    return fail('INTERNAL_ERROR', err.message, 500);
  }
  return fail('INTERNAL_ERROR', 'Error inesperado', 500);
}
