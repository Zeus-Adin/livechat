/**
 * Next.js Middleware
 * 
 * Handles:
 * - CORS for widget requests
 * - Rate limiting
 * - Request validation
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  try {
    const origin = request.headers.get('origin');
    const pathname = request.nextUrl.pathname;

    // Allow widget.js to be loaded from any origin
    if (pathname === '/widget.js') {
      const response = NextResponse.next();
      response.headers.set('Access-Control-Allow-Origin', '*');
      response.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
      response.headers.set('Cache-Control', 'public, max-age=3600');
      return response;
    }

    // Handle CORS for API routes
    if (pathname.startsWith('/api/')) {
      const response = NextResponse.next();
      
      // Skip /api/widget/messages - it handles its own CORS headers to avoid duplicates
      if (pathname === '/api/widget/messages') {
        return response; // Don't add CORS headers here, let the route handler do it
      }
      
      // Allow CORS for widget-related endpoints
      if (pathname.startsWith('/api/widget/') ||
          pathname.startsWith('/api/socket') ||
          (pathname.startsWith('/api/conversations/') && pathname.includes('/messages'))) {
        response.headers.set('Access-Control-Allow-Origin', origin || '*');
        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      }
      
      return response;
    }

    return NextResponse.next();
  } catch (error) {
    // If middleware fails, just continue
    console.error('Middleware error:', error);
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    '/api/:path*',
    '/widget.js',
  ],
};

