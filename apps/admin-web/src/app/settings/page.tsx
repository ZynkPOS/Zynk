'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Settings,
  Shield,
  Bell,
  Database,
  Save,
  Download,
  Upload
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme-toggle';

interface SettingsState {
  notifications: {
    email: boolean;
    desktop: boolean;
    licenseExpiry: boolean;
    newCustomers: boolean;
  };
  security: {
    twoFactor: boolean;
    sessionTimeout: string;
    passwordExpiry: string;
  };
  system: {
    autoBackup: boolean;
    backupInterval: string;
    logLevel: string;
    maxLicenses: string;
  };
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<SettingsState>({
    notifications: {
      email: true,
      desktop: false,
      licenseExpiry: true,
      newCustomers: true,
    },
    security: {
      twoFactor: false,
      sessionTimeout: '30',
      passwordExpiry: '90',
    },
    system: {
      autoBackup: true,
      backupInterval: '24',
      logLevel: 'info',
      maxLicenses: '1000',
    }
  });

  const handleSave = () => {
    toast({
      title: 'Configurações salvas',
      description: 'Todas as configurações foram aplicadas com sucesso.',
    });
  };

  const handleExportSettings = () => {
    const data = JSON.stringify(settings, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zynkpos-settings.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: 'Configurações exportadas',
      description: 'Arquivo de configurações baixado com sucesso.',
    });
  };

  const updateSetting = <K extends keyof SettingsState, P extends keyof SettingsState[K]>(
    category: K,
    key: P,
    value: SettingsState[K][P]
  ) => {
    setSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Preferências do Admin</p>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Settings className="h-8 w-8 text-primary" />
            Configurações
          </h1>
          <p className="text-sm text-muted-foreground">
            Ajuste notificações, segurança e rotinas de backup do painel.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExportSettings} className="pill-button border-border/70">
            <Download className="h-4 w-4 mr-2" />
            Exportar JSON
          </Button>
          <Button onClick={handleSave} className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
            <Save className="h-4 w-4 mr-2" />
            Salvar tudo
          </Button>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-6">
        <motion.section
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[28px] p-6 space-y-6"
        >
          <div className="flex items-center gap-3 mb-2">
            <Bell className="h-6 w-6 text-warning" />
            <h2 className="text-xl font-semibold text-card-foreground">Notificações</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                id: 'email-notif',
                label: 'Notificações por Email',
                desc: 'Receber alertas importantes por email',
                value: settings.notifications.email,
                key: 'email',
              },
              {
                id: 'desktop-notif',
                label: 'Notificações Desktop',
                desc: 'Mostrar notificações na área de trabalho',
                value: settings.notifications.desktop,
                key: 'desktop',
              },
              {
                id: 'license-expiry',
                label: 'Expiração de Licenças',
                desc: 'Alertar sobre licenças próximas do vencimento',
                value: settings.notifications.licenseExpiry,
                key: 'licenseExpiry',
              },
              {
                id: 'new-customers',
                label: 'Novos Clientes',
                desc: 'Notificar sobre cadastro de novos clientes',
                value: settings.notifications.newCustomers,
                key: 'newCustomers',
              },
            ].map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div>
                  <Label htmlFor={item.id} className="text-sm font-medium">{item.label}</Label>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <Switch
                  id={item.id}
                  checked={item.value}
                  onCheckedChange={(checked: boolean) => updateSetting('notifications', item.key as any, checked)}
                />
              </div>
            ))}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[28px] p-6 space-y-6"
        >
          <div className="flex items-center gap-3 mb-2">
            <Shield className="h-6 w-6 text-danger" />
            <h2 className="text-xl font-semibold text-card-foreground">Segurança</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">Autenticação em duas etapas</Label>
                <p className="text-xs text-muted-foreground">Exigir 2FA para login no admin</p>
              </div>
              <Switch
                checked={settings.security.twoFactor}
                onCheckedChange={(checked: boolean) => updateSetting('security', 'twoFactor', checked)}
              />
            </div>
            <div>
              <Label htmlFor="session-timeout" className="text-sm font-medium">Tempo de sessão (min)</Label>
              <Input
                id="session-timeout"
                type="number"
                min="5"
                value={settings.security.sessionTimeout}
                onChange={(e) => updateSetting('security', 'sessionTimeout', e.target.value)}
                className="input-shell mt-1"
              />
            </div>
            <div>
              <Label htmlFor="password-expiry" className="text-sm font-medium">Troca de senha (dias)</Label>
              <Input
                id="password-expiry"
                type="number"
                min="30"
                value={settings.security.passwordExpiry}
                onChange={(e) => updateSetting('security', 'passwordExpiry', e.target.value)}
                className="input-shell mt-1"
              />
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <p className="text-sm font-medium text-foreground">Mais controles</p>
              <p className="text-xs text-muted-foreground mb-3">
                Bloqueio por IP e auditorias fine-grained estarão disponíveis em breve. Enquanto isso, ative a autenticação em dois fatores para todos os usuários do painel.
              </p>
              <Link href="/settings/security" className="text-sm text-primary hover:underline font-semibold">
                Abrir configurações avançadas (2FA)
              </Link>
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card rounded-[28px] p-6 space-y-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Database className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-semibold text-card-foreground">Sistema & Backups</h2>
            </div>
            <ThemeToggle />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-muted/20 p-4">
            <div>
              <Label htmlFor="auto-backup" className="text-sm font-medium">Backup Automático</Label>
              <p className="text-xs text-muted-foreground">Manter backups diários salvos na nuvem</p>
            </div>
            <Switch
              id="auto-backup"
              checked={settings.system.autoBackup}
              onCheckedChange={(checked: boolean) => updateSetting('system', 'autoBackup', checked)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="backup-interval" className="text-sm font-medium">Intervalo (horas)</Label>
              <Input
                id="backup-interval"
                type="number"
                min="1"
                value={settings.system.backupInterval}
                onChange={(e) => updateSetting('system', 'backupInterval', e.target.value)}
                className="input-shell mt-1"
              />
            </div>
            <div>
              <Label htmlFor="log-level" className="text-sm font-medium">Nível de Log</Label>
              <Select value={settings.system.logLevel} onValueChange={(value) => updateSetting('system', 'logLevel', value)}>
                <SelectTrigger className="rounded-full mt-1">
                  <SelectValue placeholder="Selecione o nível de log" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="max-licenses" className="text-sm font-medium">Limite de Licenças</Label>
              <Input
                id="max-licenses"
                type="number"
                min="1"
                value={settings.system.maxLicenses}
                onChange={(e) => updateSetting('system', 'maxLicenses', e.target.value)}
                className="input-shell mt-1"
              />
            </div>
          </div>
        </motion.section>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-5 border border-border/60 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
      >
        <div>
          <p className="text-sm font-medium text-foreground">Exportar / Importar</p>
          <p className="text-xs text-muted-foreground">Faça backup ou restaure configurações rapidamente.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="pill-button flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Importar JSON
          </Button>
          <Button variant="outline" onClick={handleExportSettings} className="pill-button flex items-center gap-2">
            <Download className="h-4 w-4" />
            Exportar JSON
          </Button>
          <Button onClick={handleSave} className="pill-button bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2">
            <Save className="h-4 w-4" />
            Salvar alterações
          </Button>
        </div>
      </motion.section>
    </div>
  );
}
