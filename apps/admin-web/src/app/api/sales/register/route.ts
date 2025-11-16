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

const Body = z.object({
  store_id: z.string().uuid(),
  items: z.array(z.object({
    product_id: z.string().uuid(),
    qty: z.number().int().positive(),
    unit_price: z.number().nonnegative()
  })).min(1),
  payment_method: z.string()
})

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin') || ''
  return new NextResponse(null, { status: 200, headers: cors(origin) })
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') || ''
  try {
    const payload: unknown = await req.json()
    const { store_id, items, payment_method } = Body.parse(payload)

    // Exemplo usando simples transação via Supabase RPC (se tiver) — senão, faça inserts em sequência.
    // Aqui vou fazer a sequência simples (ajuste para sua RPC register_sale_tx):
    const total = items.reduce((s,i)=> s + i.qty * i.unit_price, 0)

    const { data: sale, error: sErr } = await supabaseAdmin
      .from('sales')
      .insert({ store_id, total, payment_method })
      .select('id')
      .single()
    if (sErr) throw sErr

    const sale_id = sale.id
    const toInsert = items.map(i => ({ sale_id, product_id: i.product_id, qty: i.qty, unit_price: i.unit_price }))
    const { error: siErr } = await supabaseAdmin.from('sale_items').insert(toInsert)
    if (siErr) throw siErr

    // (Opcional) baixar estoque aqui ou numa RPC transacional
    return NextResponse.json({ sale_id }, { headers: cors(origin) })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno'
    return NextResponse.json({ error: message }, { status: 500, headers: cors(origin) })
  }
}
