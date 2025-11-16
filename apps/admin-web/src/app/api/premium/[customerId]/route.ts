import { NextResponse } from 'next/server';

const response = NextResponse.json(
  {
    error: 'Endpoint descontinuado. Utilize /api/licenses/{id} com PATCH para atualizar funcionalidades.',
  },
  { status: 410 }
);

export function GET() {
  return response;
}

export function PUT() {
  return response;
}