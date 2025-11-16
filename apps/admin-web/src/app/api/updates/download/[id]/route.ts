import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

// GET /api/updates/download/[id] - Download do arquivo de update
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Buscar informações do update
    const { data: update, error } = await supabaseAdmin
      .from('updates')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !update) {
      // Se não encontrar no banco, servir um arquivo mock para desenvolvimento
      if (id === 'latest') {
        // Criar um arquivo ZIP mock para desenvolvimento
        const mockContent = Buffer.from('Mock update file content for development purposes');
        const filename = `zynkpos-1.2.3-update.zip`;

        return new NextResponse(mockContent, {
          status: 200,
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET',
            'Access-Control-Allow-Headers': 'Content-Type',
          },
        });
      }

      return NextResponse.json(
        { error: 'Update não encontrado' },
        { status: 404 }
      );
    }

    // Verificar se o arquivo existe no sistema de arquivos
    const updatesDir = path.join(process.cwd(), 'updates');
    const filename = `zynkpos-${update.version}-update.zip`;
    const filePath = path.join(updatesDir, filename);

    if (!fs.existsSync(filePath)) {
      // Se o arquivo não existir, criar um mock
      const mockContent = Buffer.from(`Mock update file for version ${update.version}`);
      return new NextResponse(mockContent, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    // Ler e servir o arquivo real
    const fileContent = fs.readFileSync(filePath);

    return new NextResponse(fileContent, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });

  } catch (error) {
    console.error('Erro ao fazer download do update:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}