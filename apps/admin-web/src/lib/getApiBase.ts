/**
 * Retorna a base da API (lado Admin) com fallback para "/api".
 * - Usa NEXT_PUBLIC_API_BASE_URL quando definido
 * - Permite override por window.__API_BASE__ em runtime (client-side)
 * - Remove barra final
 */
export function getApiBase(): string {
  try {
    // SSR-safe: acessar window somente no client
    const win: any = typeof window !== 'undefined' ? window : {}
    const fromWindow = typeof win.__API_BASE__ === 'string' && win.__API_BASE__
    const fromEnv = process.env.NEXT_PUBLIC_API_BASE_URL
    const raw = (fromWindow || fromEnv || '/api') as string
    return raw.replace(/\/+$/, '') || '/api'
  } catch {
    return '/api'
  }
}

export default getApiBase
