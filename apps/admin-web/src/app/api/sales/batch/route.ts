import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabase'

const ORIGINS = [process.env.NEXT_PUBLIC_ADMIN_ORIGIN ?? '', 'tauri://localhost', 'app://.'].filter(Boolean)
const cors = (o: string) => ({
  'Access-Control-Allow-Origin': ORIGINS.some(x => o?.startsWith(x)) ? o : ORIGINS[0] ?? '*',
  Vary: 'Origin',
  'Access-Control-Allow-Methods': 'POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
})

const Sale = z.object({
  idempotencyKey: z.string().min(16),
  store_id: z.string().uuid(),
  items: z.array(z.object({
    product_id: z.string().uuid(),
    qty: z.number().int().positive(),
    unit_price: z.number().nonnegative()
  })).min(1),
  payment_method: z.string()
})

const Body = z.object({
  licenseId: z.string().uuid(),
  clientId: z.string().min(1),
  sales: z.array(Sale).min(1)
})

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin') || ''
  return new NextResponse(null, { status: 200, headers: cors(origin) })
}

type SaleResult =
  | { idempotencyKey: string; status: 'duplicate'; sale_id: string }
  | { idempotencyKey: string; status: 'ok'; sale_id: string }
  | { idempotencyKey: string; status: 'error'; error: string }

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') || ''
  try {
    const payload: unknown = await req.json()
    const { sales } = Body.parse(payload)
    const results: SaleResult[] = []

    for (const s of sales) {
      // checa idempotência
      const { data: existing } = await supabaseAdmin
        .from('sales')
        .select('id')
        .eq('idempotency_key', s.idempotencyKey)
        .maybeSingle?.() ?? { data: null }

      if (existing?.id) {
        results.push({ idempotencyKey: s.idempotencyKey, status: 'duplicate', sale_id: existing.id })
        continue
      }

      const total = s.items.reduce((acc,i)=>acc + i.qty*i.unit_price, 0)
      const { data: sale, error: sErr } = await supabaseAdmin
        .from('sales')
        .insert({ store_id: s.store_id, total, payment_method: s.payment_method, idempotency_key: s.idempotencyKey })
        .select('id')
        .single()
      if (sErr) {
        results.push({ idempotencyKey: s.idempotencyKey, status: 'error', error: sErr.message })
        continue
      }
      const sale_id = sale.id
      const toInsert = s.items.map(i => ({ sale_id, product_id: i.product_id, qty: i.qty, unit_price: i.unit_price }))
      const { error: siErr } = await supabaseAdmin.from('sale_items').insert(toInsert)
      if (siErr) {
        results.push({ idempotencyKey: s.idempotencyKey, status: 'error', error: siErr.message })
        continue
      }
      results.push({ idempotencyKey: s.idempotencyKey, status: 'ok', sale_id })
    }

    return NextResponse.json({ results }, { headers: cors(origin) })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno'
    return NextResponse.json({ error: message }, { status: 500, headers: cors(origin) })
  }
}
