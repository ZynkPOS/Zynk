"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { Settings, Shield, Bell, Loader2 } from 'lucide-react';

const getInitial2FAStatus = async (): Promise<boolean> => {
  try {
    const response = await fetch('/api/auth/2fa/status', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'include',
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    return Boolean(data.isTwoFactorEnabled);
  } catch (error) {
    console.error('Erro ao carregar status do 2FA:', error);
    return false;
  }
};

export default function SecuritySettings() {
  const { toast } = useToast();
  const [isTwoFactorEnabled, setIsTwoFactorEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estado para o processo de habilitação
  const [setupStep, setSetupStep] = useState<'initial' | 'verify'>('initial');
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secretKey, setSecretKey] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');

  // Estado para o diálogo de desabilitação
  const [isDisableDialogOpen, setIsDisableDialogOpen] = useState(false);
  const [password, setPassword] = useState('');

  const resetSetupState = () => {
    setSetupStep('initial');
    setQrCode(null);
    setSecretKey(null);
    setVerificationCode('');
    setIsSubmitting(false);
  };

  useEffect(() => {
    // Carregar o status inicial do 2FA do usuário
    getInitial2FAStatus().then(status => {
      setIsTwoFactorEnabled(status);
      setIsLoading(false);
    });
  }, []);

  const handleEnable2FA = async () => {
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/2fa/setup', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Falha ao iniciar a configuração do 2FA.');
      }

      setQrCode(data.qrCodeDataUrl);
      setSecretKey(data.secret);
      setSetupStep('verify');
      toast({
        title: 'Passo 1: Escaneie o QR Code',
        description: 'Use seu app de autenticação para escanear o código e insira o token gerado.',
      });
    } catch (error) {
      toast({
        title: 'Erro',
        description: error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify2FA = async () => {
    if (!verificationCode) {
      toast({ title: 'Erro', description: 'Por favor, insira o código de verificação.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token: verificationCode }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Falha ao verificar o token.');
      }

      toast({
        title: 'Sucesso!',
        description: 'A autenticação de dois fatores foi ativada com sucesso.',
      });
      setIsTwoFactorEnabled(true);
      resetSetupState();
    } catch (error) {
      toast({
        title: 'Erro de Verificação',
        description: error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!password) {
      toast({ title: 'Erro', description: 'Por favor, insira sua senha para desativar.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Falha ao desativar o 2FA.');
      }

      toast({
        title: 'Sucesso!',
        description: 'A autenticação de dois fatores foi desativada.',
      });
      setIsTwoFactorEnabled(false);
      setIsDisableDialogOpen(false);
      setPassword('');
      resetSetupState();
    } catch (error) {
      toast({
        title: 'Erro ao Desativar',
        description: error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleChange = (checked: boolean) => {
    if (checked) {
      handleEnable2FA();
    } else {
      setIsDisableDialogOpen(true);
    }
  };

  const copyToClipboard = () => {
    if (secretKey) {
      navigator.clipboard.writeText(secretKey);
      toast({ title: 'Copiado!', description: 'A chave secreta foi copiada para a área de transferência.' });
    }
  };

  if (isLoading) {
    return (
      <div className="surface-card rounded-[32px] p-12 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Carregando configurações de segurança...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Segurança</p>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Shield className="h-8 w-8 text-danger" />
            Autenticação em Dois Fatores
          </h1>
          <p className="text-sm text-muted-foreground">
            Adicione uma camada extra de proteção ao painel administrativo.
          </p>
        </div>
        <Link href="/settings">
          <Button variant="outline" className="pill-button flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Voltar para Configurações
          </Button>
        </Link>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-card-foreground">Autenticação de Dois Fatores (2FA)</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Ative o 2FA para impedir acessos não autorizados.
            </p>
          </div>
          <Switch
            id="2fa-switch"
            checked={isTwoFactorEnabled}
            onCheckedChange={handleToggleChange}
            disabled={isSubmitting || setupStep === 'verify'}
          />
        </div>
        <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
          <p className="text-sm text-muted-foreground">
            Status atual: <span className="font-semibold text-foreground">{isTwoFactorEnabled ? 'Ativado' : 'Desativado'}</span>.
            Use um aplicativo compatível com TOTP (Authy, Google Authenticator, 1Password) para concluir o processo.
          </p>
        </div>
      </motion.section>

      {setupStep === 'verify' && qrCode && secretKey && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card rounded-[28px] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-card-foreground">Configure seu aplicativo</h3>
          </div>
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="p-4 bg-white rounded-2xl border border-border/40 shadow-sm">
              <Image src={qrCode} alt="QR Code para 2FA" width={200} height={200} />
            </div>
            <div className="space-y-4 flex-1 w-full">
              <p className="text-sm text-muted-foreground">
                Não consegue escanear? Copie a chave abaixo e insira manualmente no app.
              </p>
              <div className="flex flex-col gap-2">
                <Label className="text-sm font-medium">Chave secreta</Label>
                <div className="flex items-center gap-2">
                  <Input readOnly value={secretKey} className="font-mono input-shell" />
                  <Button variant="outline" className="pill-button" onClick={copyToClipboard}>Copiar</Button>
                </div>
              </div>
              <div>
                <Label htmlFor="verification-code">Código de verificação</Label>
                <Input
                  id="verification-code"
                  placeholder="123456"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  maxLength={6}
                  className="input-shell mt-1"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={handleVerify2FA} disabled={isSubmitting} className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
                  {isSubmitting ? 'Verificando...' : 'Verificar e ativar'}
                </Button>
                <Button variant="outline" className="pill-button" onClick={resetSetupState}>Cancelar</Button>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* Diálogo para confirmar desativação */}
      <Dialog open={isDisableDialogOpen} onOpenChange={setIsDisableDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desativar Autenticação de Dois Fatores?</DialogTitle>
            <DialogDescription>
              Para sua segurança, por favor, insira sua senha para confirmar a desativação do 2FA.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancelar</Button>
            </DialogClose>
            <Button onClick={handleDisable2FA} variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? 'Desativando...' : 'Desativar 2FA'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
