import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

// Rate limiting simples em memória (60 req/min por IP)
const RATE_PATHS = [/^\/api\/license\//, /^\/api\/sales\//]
const BUCKET = new Map<string, { count: number; ts: number }>()
const WINDOW_MS = 60_000
const LIMIT = 60

// Rotas que precisam de autenticação
const PROTECTED_ROUTES = [
  '/',
  '/customers',
  '/licenses',
  '/reports',
  '/logs',
  '/settings',
  '/profile',
  '/api/customers',
  '/api/licenses',
  '/api/logs',
  '/api/analytics',
  '/api/auth/2fa'
];

// Rotas públicas
const PUBLIC_ROUTES = [
  '/login',
  '/api/auth/login',
  '/api/auth/logout', 
  '/api/auth/refresh',
  '/api/health',
  '/api/license/validate',
  '/api/license/activate',
  '/api/license/generate',
  '/api/sales/register',
  '/api/sales/batch'
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rate limiting para rotas de licença e vendas
  const shouldRateLimit = RATE_PATHS.some(rx => rx.test(pathname))
  if (shouldRateLimit) {
    const ip = request.headers.get('x-forwarded-for') || request.ip || 'local'
    const now = Date.now()
    const key = `${ip}:${pathname}`

    const entry = BUCKET.get(key) ?? { count: 0, ts: now }
    if (now - entry.ts > WINDOW_MS) {
      entry.count = 0
      entry.ts = now
    }
    entry.count++
    BUCKET.set(key, entry)

    if (entry.count > LIMIT) {
      return new NextResponse(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      })
    }
  }

  // Configurações CORS para APIs
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
  };

  // Se for uma requisição OPTIONS (preflight), responder imediatamente
  if (request.method === 'OPTIONS' && pathname.startsWith('/api/')) {
    return new NextResponse(null, { status: 200, headers: corsHeaders });
  }

  // Permitir assets estáticos
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Verificar se é rota pública
  if (PUBLIC_ROUTES.some(route => pathname.startsWith(route))) {
    const response = NextResponse.next();
    // Adicionar headers CORS para APIs públicas
    if (pathname.startsWith('/api/')) {
      Object.entries(corsHeaders).forEach(([key, value]) => {
        response.headers.set(key, value);
      });
    }
    return response;
  }

  // Verificar se é rota protegida
  if (PROTECTED_ROUTES.some(route => pathname.startsWith(route))) {
    const accessToken = request.cookies.get('auth-token')?.value;
    const refreshToken = request.cookies.get('refresh-token')?.value;

    if (!accessToken) {
      // Tentar usar refresh token se access token não existir
      if (refreshToken) {
        try {
          const refreshUrl = new URL('/api/auth/refresh', request.url);
          const refreshResponse = await fetch(refreshUrl, {
            method: 'POST',
            headers: {
              'Cookie': `refresh-token=${refreshToken}`,
            },
          });

          if (refreshResponse.ok) {
            // Refresh bem-sucedido, continuar com novo token
            const newToken = refreshResponse.headers.get('set-cookie');
            if (newToken) {
              const response = NextResponse.next();
              response.headers.set('set-cookie', newToken);
              return response;
            }
          }
        } catch (error) {
          // Falha no refresh, redirecionar para login
        }
      }

      // Redirecionar para login se não tiver token
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Token de autenticação necessário' },
          { status: 401 }
        );
      }
      
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }

    try {
      // Verificar se access token é válido
      const payload = await verifyToken(accessToken);
      if (!payload) {
        throw new Error('Access token inválido');
      }

      // Adicionar informações do usuário no header para APIs
      if (pathname.startsWith('/api/')) {
        const requestHeaders = new Headers(request.headers);
        requestHeaders.set('x-user-id', payload.userId);
        requestHeaders.set('x-user-email', payload.email);
        requestHeaders.set('x-user-role', payload.role);
        if (payload.sessionId) {
          requestHeaders.set('x-session-id', payload.sessionId);
        }

        const response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });

        // Adicionar headers CORS para APIs protegidas
        Object.entries(corsHeaders).forEach(([key, value]) => {
          response.headers.set(key, value);
        });

        return response;
      }

      return NextResponse.next();
    } catch (error) {
      // Access token inválido, tentar refresh
      if (refreshToken) {
        try {
          const refreshUrl = new URL('/api/auth/refresh', request.url);
          const refreshResponse = await fetch(refreshUrl, {
            method: 'POST',
            headers: {
              'Cookie': `refresh-token=${refreshToken}`,
            },
          });

          if (refreshResponse.ok) {
            // Refresh bem-sucedido
            const response = NextResponse.next();
            const cookies = refreshResponse.headers.get('set-cookie');
            if (cookies) {
              response.headers.set('set-cookie', cookies);
            }
            return response;
          }
        } catch (refreshError) {
          // Falha no refresh
        }
      }

      // Token inválido e refresh falhou
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Token inválido' },
          { status: 401 }
        );
      }
      
      const loginUrl = new URL('/login', request.url);
      const response = NextResponse.redirect(loginUrl);
      
      // Limpar cookies inválidos
      response.cookies.set('auth-token', '', { maxAge: 0 });
      response.cookies.set('refresh-token', '', { maxAge: 0 });
      
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * 1. /api/auth/* (authentication routes)
     * 2. /_next/* (Next.js internals)
     * 3. /favicon.ico, /sitemap.xml, etc. (static files)
     */
    // Importante: excluir rotas de API que recebem corpo (POST) para evitar problemas de streaming do body no Next + middleware
    // Aqui excluímos explicitamente /api/license/* e /api/sales/* além dos assets e arquivos estáticos
    // Excluir TODAS as rotas /api/* do middleware para evitar problemas de body em POST
    '/((?!api/|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};