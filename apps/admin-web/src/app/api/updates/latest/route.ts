import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// Interface para informações de versão
interface UpdateInfo {
  version: string;
  releaseDate: string;
  changelog: string[];
  downloadUrl: string;
  size: string;
  critical: boolean;
  checksum?: string;
}

// Função para lidar com preflight CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Max-Age': '86400',
    },
  });
}

// GET /api/updates/latest - Obter informações da versão mais recente
export async function GET() {
  try {
    // Buscar a versão mais recente do banco de dados
    const { data: latestUpdate, error } = await supabaseAdmin
      .from('updates')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !latestUpdate) {
      // Se não houver updates no banco, retornar uma versão padrão para desenvolvimento
      const defaultUpdate: UpdateInfo = {
        version: '1.2.3',
        releaseDate: new Date().toISOString().split('T')[0],
        changelog: [
          '✅ Nova interface de vendas otimizada',
          '✅ Suporte a vale-refeição e vale-alimentação',
          '✅ Melhorias na seção de logs para admin',
          '✅ Correções de bugs nos modais',
          '✅ Dashboard com informações da licença',
          '✅ Sistema de atualizações OTA'
        ],
        downloadUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/updates/download/${latestUpdate?.id || 'latest'}`,
        size: '45.2 MB',
        critical: false,
        checksum: latestUpdate?.checksum || 'default-checksum'
      };

      return NextResponse.json(defaultUpdate, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    // Formatar resposta com dados do banco
    const updateInfo: UpdateInfo = {
      version: latestUpdate.version,
      releaseDate: latestUpdate.release_date,
      changelog: latestUpdate.changelog || [],
      downloadUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/updates/download/${latestUpdate.id}`,
      size: latestUpdate.size || 'Unknown',
      critical: latestUpdate.critical || false,
      checksum: latestUpdate.checksum
    };

    return NextResponse.json(updateInfo, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });

  } catch (error) {
    console.error('Erro ao buscar informações de update:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

// POST /api/updates/latest - Criar nova versão (apenas para admin)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { version, releaseDate, changelog, size, critical, checksum } = body;

    // Validar dados obrigatórios
    if (!version || !releaseDate) {
      return NextResponse.json(
        { error: 'Versão e data de lançamento são obrigatórios' },
        { status: 400 }
      );
    }

    // Inserir nova versão no banco
    const { data: newUpdate, error } = await supabaseAdmin
      .from('updates')
      .insert({
        version,
        release_date: releaseDate,
        changelog: changelog || [],
        size: size || 'Unknown',
        critical: critical || false,
        checksum: checksum || null,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Erro ao criar update:', error);
      return NextResponse.json(
        { error: 'Erro ao criar update' },
        { status: 500 }
      );
    }

    // Log do evento
    await supabaseAdmin.from('events').insert({
      type: 'update_created',
      payload: {
        update_id: newUpdate.id,
        version: newUpdate.version,
        created_by: 'admin' // TODO: implementar autenticação
      },
    });

    return NextResponse.json({
      success: true,
      update: newUpdate
    }, { status: 201 });

  } catch (error) {
    console.error('Erro ao criar update:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}