import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function hasSession(req: NextRequest): boolean {
  const raw = req.cookies.get('siwe-session')?.value;
  if (!raw) return false;
  try {
    const j = JSON.parse(raw);
    return !!j?.address;
  } catch {
    return false;
  }
}

export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const { pathname } = url;
  const session = hasSession(req);

  const isProtected = pathname.startsWith('/inbox') || pathname.startsWith('/dashboard');

  // If visiting root with an active session, send to Inbox
  if (pathname === '/' && session) {
    url.pathname = '/inbox';
    return NextResponse.redirect(url);
  }

  // If visiting protected area without session, send to Landing (/)
  if (isProtected && !session) {
    url.pathname = '/';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/inbox/:path*', '/dashboard/:path*']
};
