import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const raw = await req.text().catch(() => '');
  return NextResponse.json({ raw, length: raw.length, headers: Object.fromEntries(req.headers) });
}
