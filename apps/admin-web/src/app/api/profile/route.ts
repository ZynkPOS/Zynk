import { NextRequest, NextResponse } from 'next/server';

// Interface para dados do perfil
interface ProfileUpdateData {
  name: string;
  email: string;
  avatar?: string;
}

// Mock de dados de usuário (em produção seria um banco de dados)
let mockUser = {
  id: '1',
  name: 'Administrador',
  email: 'admin@zynkpos.com',
  role: 'administrator' as const,
  avatar: null as string | null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: new Date().toISOString(),
};

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      user: mockUser,
    });
  } catch (error) {
    console.error('Erro ao buscar perfil:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const data: ProfileUpdateData = await request.json();

    // Validação básica
    if (!data.name || !data.email) {
      return NextResponse.json(
        { error: 'Nome e email são obrigatórios' },
        { status: 400 }
      );
    }

    // Validar formato do email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email)) {
      return NextResponse.json(
        { error: 'Formato de email inválido' },
        { status: 400 }
      );
    }

    // Simular atualização no banco de dados
    mockUser = {
      ...mockUser,
      name: data.name,
      email: data.email,
      avatar: data.avatar || mockUser.avatar,
      updated_at: new Date().toISOString(),
    };

    // Em um ambiente real, aqui você faria:
    // 1. Validar autenticação
    // 2. Atualizar no banco de dados
    // 3. Invalidar cache se necessário
    // 4. Enviar notificação se email mudou

    return NextResponse.json({
      success: true,
      message: 'Perfil atualizado com sucesso',
      user: mockUser,
    });

  } catch (error) {
    console.error('Erro ao atualizar perfil:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const data = await request.json();

    // Para atualizações parciais do perfil
    if (data.avatar !== undefined) {
      mockUser.avatar = data.avatar;
      mockUser.updated_at = new Date().toISOString();
    }

    return NextResponse.json({
      success: true,
      message: 'Avatar atualizado com sucesso',
      user: mockUser,
    });

  } catch (error) {
    console.error('Erro ao atualizar avatar:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}