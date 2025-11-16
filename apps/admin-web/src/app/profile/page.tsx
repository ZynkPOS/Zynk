'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  User,
  Mail,
  Shield,
  Camera,
  Crown,
  Edit3,
  Check,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

const roleLabels = {
  administrator: 'Administrador',
  manager: 'Gerente',
  user: 'Usuário'
};

const roleColors = {
  administrator: 'text-warning bg-warning/15',
  manager: 'text-primary bg-primary/15',
  user: 'text-muted-foreground bg-muted/50'
};

interface ProfileUpdateResponse {
  success: boolean;
  message?: string;
  user?: {
    name: string;
    email: string;
    avatar?: string | null;
  };
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [avatar, setAvatar] = useState(user?.avatar || null);

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map(word => word.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Verificar se é uma imagem
      if (!file.type.startsWith('image/')) {
        toast({
          title: 'Erro no arquivo',
          description: 'Por favor, selecione apenas arquivos de imagem.',
          variant: 'destructive',
        });
        return;
      }

      // Verificar tamanho (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: 'Arquivo muito grande',
          description: 'A imagem deve ter no máximo 2MB.',
          variant: 'destructive',
        });
        return;
      }

      // Criar preview da imagem
      const reader = new FileReader();
      reader.onload = (e) => {
        setAvatar(e.target?.result as string);
        toast({
          title: 'Foto atualizada',
          description: 'Sua foto de perfil foi alterada. Clique em "Salvar" para confirmar.',
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          avatar: avatar,
        }),
      });

      if (!response.ok) {
        throw new Error('Erro ao atualizar perfil');
      }

      const result = (await response.json()) as ProfileUpdateResponse;

      if (result.success && result.user) {
        updateUser({
          name: result.user.name,
          email: result.user.email,
          avatar: result.user.avatar ?? null,
        });

        setFormData({
          name: result.user.name,
          email: result.user.email,
        });

        setAvatar(result.user.avatar ?? null);
      }

      // Atualizar o contexto de usuário com os novos dados
      // user.name = formData.name;
      // user.email = formData.email;
      // user.avatar = avatar;

      toast({
        title: 'Perfil atualizado',
        description: 'Suas informações foram salvas com sucesso.',
      });
      setIsEditing(false);
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível atualizar o perfil. Tente novamente.',
        variant: 'destructive',
      });
    }
  };

  const handleCancel = () => {
    setFormData({
      name: user.name,
      email: user.email,
    });
    setIsEditing(false);
  };

  return (
    <div className="min-h-full bg-gradient-to-br from-[hsl(var(--muted))] to-[hsl(var(--background))] p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3 mb-2">
            <User className="h-8 w-8 text-primary" />
            Meu Perfil
          </h1>
          <p className="text-muted-foreground">
            Gerencie suas informações pessoais e configurações de conta
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Avatar e Info Básica */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1"
          >
            <div className="bg-card rounded-2xl p-6 shadow-lg border border-border">
              <div className="text-center">
                {/* Avatar */}
                <div className="relative">
                  {avatar ? (
                    <Image
                      src={avatar}
                      alt={user.name}
                      width={96}
                      height={96}
                      className="w-24 h-24 rounded-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gradient-to-r from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center text-primary-foreground text-2xl font-bold">
                      {initials}
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                    id="avatar-upload"
                  />
                  <label
                    htmlFor="avatar-upload"
                    className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </label>
                </div>

                <h2 className="text-xl font-semibold text-card-foreground mb-1">
                  {user.name}
                </h2>
                
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${roleColors[user.role]}`}>
                  {user.role === 'administrator' && <Crown className="w-4 h-4" />}
                  {user.role === 'manager' && <Shield className="w-4 h-4" />}
                  {user.role === 'user' && <User className="w-4 h-4" />}
                  {roleLabels[user.role]}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Formulário de Edição */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2"
          >
            <div className="bg-card rounded-2xl p-6 shadow-lg border border-border">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-card-foreground">
                  Informações Pessoais
                </h3>
                {!isEditing ? (
                  <Button
                    onClick={() => setIsEditing(true)}
                    variant="outline"
                    size="sm"
                  >
                    <Edit3 className="w-4 h-4 mr-2" />
                    Editar
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      onClick={handleSave}
                      size="sm"
                      className="bg-success hover:bg-success/90 text-success-foreground"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Salvar
                    </Button>
                    <Button
                      onClick={handleCancel}
                      variant="outline"
                      size="sm"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                {/* Nome */}
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium">
                    Nome Completo
                  </Label>
                  {isEditing ? (
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Seu nome completo"
                    />
                  ) : (
                    <div className="p-3 bg-muted rounded-lg text-muted-foreground">
                      {user.name}
                    </div>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">
                    Email
                  </Label>
                  {isEditing ? (
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="seu@email.com"
                    />
                  ) : (
                    <div className="p-3 bg-muted rounded-lg text-muted-foreground flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      {user.email}
                    </div>
                  )}
                </div>

                {/* Role (somente leitura) */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Nível de Acesso
                  </Label>
                  <div className="p-3 bg-muted rounded-lg text-muted-foreground flex items-center gap-2">
                    {user.role === 'administrator' && <Crown className="w-4 h-4" />}
                    {user.role === 'manager' && <Shield className="w-4 h-4" />}
                    {user.role === 'user' && <User className="w-4 h-4" />}
                    {roleLabels[user.role]}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Estatísticas de Uso */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-8"
        >
          <div className="bg-card rounded-2xl p-6 shadow-lg border border-border">
            <h3 className="text-xl font-semibold text-card-foreground mb-6">
              Estatísticas de Uso
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold text-primary">42</div>
                <div className="text-sm text-muted-foreground">Licenças Criadas</div>
              </div>
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold text-success">28</div>
                <div className="text-sm text-muted-foreground">Clientes Ativos</div>
              </div>
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold text-accent">15</div>
                <div className="text-sm text-muted-foreground">Dias Ativos</div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}