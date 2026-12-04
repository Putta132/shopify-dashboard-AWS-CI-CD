import { NextRequest } from 'next/server';
import { proxy } from '@/lib/auth/proxy-logic';

export async function middleware(req: NextRequest) {
  return proxy(req);
}

export const config = {
  matcher: ['/dashboard/:path*', '/api/:path*'],
};
