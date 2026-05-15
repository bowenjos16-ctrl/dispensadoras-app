import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/telegram/webhook', '/api/health'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  const session = req.cookies.get('session')?.value;

  // Páginas
  if (!pathname.startsWith('/api/')) {
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // API
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'No autenticado' } },
      { status: 401 },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Excluir assets, _next y favicon
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};
