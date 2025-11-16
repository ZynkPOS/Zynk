'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Key, 
  Building, 
  Download,
  Loader2
} from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const createLicenseSchema = z.object({
  customerType: z.enum(['existing', 'new']),
  existingCustomerId: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().optional(),
  customerDocument: z.string().optional(),
  // Suporte a plano legado 'basic' + novo 'lite'. UI usará 'lite'; 'basic' continua aceito para não quebrar licenças existentes.
  plan: z.enum(['lite', 'basic', 'pro', 'premium', 'enterprise']),
  validTo: z.string().min(1, 'Data de validade é obrigatória'),
  seats: z.coerce.number().min(1, 'Mínimo 1 assento').max(100, 'Máximo 100 assentos'),
  devicesLimit: z.coerce.number().min(1, 'Mínimo 1 dispositivo').max(10, 'Máximo 10 dispositivos'),
}).refine((data) => {
  if (data.customerType === 'new') {
    return data.customerName && data.customerName.length >= 2 && 
           data.customerEmail && data.customerEmail.includes('@');
  } else {
    return data.existingCustomerId && data.existingCustomerId.length > 0;
  }
}, {
  message: "Selecione um cliente existente ou preencha os dados para novo cliente",
  path: ["existingCustomerId"]
});

type CreateLicenseForm = z.infer<typeof createLicenseSchema>;

const planOptions = [
  { value: 'lite', label: 'Lite', price: 'R$ 99,90/ano' },
  { value: 'pro', label: 'Pro', price: 'R$ 299,90/ano' },
  { value: 'premium', label: 'Premium', price: 'R$ 299,90/ano' },
  { value: 'enterprise', label: 'Enterprise', price: 'R$ 999,90/ano' },
];

function getPlanPrice(plan: string): number {
  const prices = {
    lite: 99.90,
    basic: 99.90, // legado
    pro: 299.90,
    premium: 299.90,
    enterprise: 999.90,
  };
  return prices[plan as keyof typeof prices] || 0;
}

function getPlanFeatures(plan: string): Record<string, boolean> {
  const features: Record<string, string[]> = {
    lite: ['pos', 'inventory'],
    basic: ['pos', 'inventory'], // legado
    pro: ['pos', 'inventory', 'reports', 'analytics'],
    premium: ['pos', 'inventory', 'reports', 'analytics'],
    enterprise: ['pos', 'inventory', 'reports', 'analytics', 'multi-store', 'api'],
  };

  const planFeatures = features[plan as keyof typeof features] || ['pos'];

  return planFeatures.reduce<Record<string, boolean>>((acc, feature) => {
    acc[feature] = true;
    return acc;
  }, {});
}

interface CreateLicenseModalProps {
  children: React.ReactNode;
  onLicenseCreated?: () => void;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  document?: string;
}

export function CreateLicenseModal({ children, onLicenseCreated }: CreateLicenseModalProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const { toast } = useToast();

  const form = useForm<CreateLicenseForm>({
    resolver: zodResolver(createLicenseSchema),
    defaultValues: {
      customerType: 'existing',
  plan: 'lite',
      seats: 1,
      devicesLimit: 1,
      validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 1 ano
    },
  });

  // Carregar clientes quando o modal abrir
  const loadCustomers = async () => {
    if (customers.length > 0) return; // Já carregados
    
    setLoadingCustomers(true);
    try {
      const response = await fetch('/api/customers');
      if (response.ok) {
        const data = await response.json();
        setCustomers(data.customers || []);
      }
    } catch (error) {
      console.error('Erro ao carregar clientes:', error);
    } finally {
      setLoadingCustomers(false);
    }
  };

  // Carregar clientes quando abrir o modal
  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      loadCustomers();
    }
  };

  const onSubmit = async (data: CreateLicenseForm) => {
    setIsLoading(true);
    
    try {
      let customer: Customer;

      if (data.customerType === 'existing') {
        // Usar cliente existente
        const existingCustomer = customers.find(c => c.id === data.existingCustomerId);
        if (!existingCustomer) {
          throw new Error('Cliente selecionado não encontrado');
        }
        customer = existingCustomer;
      } else {
        // Criar novo cliente
        const customerResponse = await fetch('/api/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: data.customerName,
            email: data.customerEmail,
            document: data.customerDocument,
          }),
        });

        if (!customerResponse.ok) {
          const errorData = await customerResponse.json();
          throw new Error(errorData.error || 'Erro ao criar cliente');
        }

        const customerResult = await customerResponse.json();
        customer = customerResult.customer;
      }

      // 2. Criar licença
      const licenseResponse = await fetch('/api/licenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customer.id,
          // Backend: mapear 'pro' para 'premium' para manter compatibilidade
          // Mapeamentos de compatibilidade:
          // 'pro' continua sendo enviado como 'premium' para backend atual
          // 'lite' e 'basic' (legado) enviados como 'basic'
          plan: data.plan === 'pro' ? 'premium' : (data.plan === 'lite' || data.plan === 'basic' ? 'basic' : data.plan),
          maxDevices: data.devicesLimit,
          validFrom: new Date().toISOString(),
          validUntil: data.validTo + 'T23:59:59Z',
          price: getPlanPrice(data.plan),
          discount: 0,
          features: getPlanFeatures(data.plan),
          notes: `Licença ${data.plan} para ${data.seats} usuários`,
        }),
      });

      if (!licenseResponse.ok) {
        const errorData = await licenseResponse.json();
        throw new Error(errorData.error || 'Erro ao criar licença');
      }

      const licenseResult = await licenseResponse.json();

      // 3. Gerar arquivo .lic assinado através da API
      const generateResponse = await fetch('/api/license/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseId: licenseResult.id,
        }),
      });

      if (!generateResponse.ok) {
        throw new Error('Erro ao gerar arquivo de licença');
      }

      // A API agora retorna o arquivo diretamente como texto
      const licenseFileContent = await generateResponse.text();

      // 4. Download do arquivo .lic assinado
      const blob = new Blob([licenseFileContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const customerName = customer.name || 'cliente';
      a.download = `${customerName.replace(/\s+/g, '_')}_${data.plan}.lic`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: 'Licença criada com sucesso!',
        description: `Licença ${data.plan} para ${customer.name} criada e baixada.`,
      });

      form.reset();
      setOpen(false);
      
      // Chamar callback para atualizar a lista
      if (onLicenseCreated) {
        onLicenseCreated();
      }
      
    } catch (error) {
      console.error('Erro ao criar licença:', error);
      toast({
        title: 'Erro ao criar licença',
        description: error instanceof Error ? error.message : 'Erro desconhecido',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5 text-primary" />
            Nova Licença
          </DialogTitle>
          <DialogDescription>
            Crie uma nova licença para um cliente. O arquivo .lic será gerado automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Informações do Cliente */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Building className="h-4 w-4" />
              Informações do Cliente
            </div>
            
            {/* Tipo de Cliente */}
            <div className="space-y-2">
              <Label>Tipo de Cliente</Label>
              <Select
                value={form.watch('customerType')}
                onValueChange={(value) =>
                  form.setValue('customerType', value as CreateLicenseForm['customerType'])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="existing">Cliente Existente</SelectItem>
                  <SelectItem value="new">Novo Cliente</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Cliente Existente */}
            {form.watch('customerType') === 'existing' && (
              <div className="space-y-2">
                <Label>Selecionar Cliente *</Label>
                {loadingCustomers ? (
                  <div className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Carregando clientes...
                  </div>
                ) : (
                  <Select
                    value={form.watch('existingCustomerId') || ''}
                    onValueChange={(value) => form.setValue('existingCustomerId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Escolha um cliente" />
                    </SelectTrigger>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">{customer.name}</span>
                            <span className="text-xs text-muted-foreground">{customer.email}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {form.formState.errors.existingCustomerId && (
                  <p className="text-sm text-danger">
                    {form.formState.errors.existingCustomerId.message}
                  </p>
                )}
              </div>
            )}

            {/* Novo Cliente */}
            {form.watch('customerType') === 'new' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="customerName">Nome *</Label>
                    <Input
                      id="customerName"
                      placeholder="Nome do cliente"
                      {...form.register('customerName')}
                    />
                    {form.formState.errors.customerName && (
                      <p className="text-sm text-danger">
                        {form.formState.errors.customerName.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="customerEmail">Email *</Label>
                    <Input
                      id="customerEmail"
                      type="email"
                      placeholder="email@exemplo.com"
                      {...form.register('customerEmail')}
                    />
                    {form.formState.errors.customerEmail && (
                      <p className="text-sm text-danger">
                        {form.formState.errors.customerEmail.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="customerDocument">CPF/CNPJ (opcional)</Label>
                  <Input
                    id="customerDocument"
                    placeholder="000.000.000-00"
                    {...form.register('customerDocument')}
                  />
                </div>
              </>
            )}
          </div>

          {/* Configurações da Licença */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Key className="h-4 w-4" />
              Configurações da Licença
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plan">Plano *</Label>
                <Select
                  value={form.watch('plan')}
                  onValueChange={(value) =>
                    form.setValue('plan', value as CreateLicenseForm['plan'])
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um plano" />
                  </SelectTrigger>
                  <SelectContent>
                    {planOptions.map((plan) => (
                      <SelectItem key={plan.value} value={plan.value}>
                        <div className="flex flex-col">
                          <span>{plan.label}</span>
                          <span className="text-xs text-muted-foreground">{plan.price}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="validTo">Válido até *</Label>
                <Input
                  id="validTo"
                  type="date"
                  {...form.register('validTo')}
                />
                {form.formState.errors.validTo && (
                  <p className="text-sm text-danger">
                    {form.formState.errors.validTo.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="seats">Usuários Simultâneos *</Label>
                <Input
                  id="seats"
                  type="number"
                  min="1"
                  max="100"
                  {...form.register('seats')}
                />
                {form.formState.errors.seats && (
                  <p className="text-sm text-danger">
                    {form.formState.errors.seats.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="devicesLimit">Limite de Dispositivos *</Label>
                <Input
                  id="devicesLimit"
                  type="number"
                  min="1"
                  max="10"
                  {...form.register('devicesLimit')}
                />
                {form.formState.errors.devicesLimit && (
                  <p className="text-sm text-danger">
                    {form.formState.errors.devicesLimit.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Resumo */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="subtle-card rounded-2xl p-4"
          >
            <h4 className="font-medium text-foreground mb-2">Resumo da Licença</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Plano:</span>
                <span className="ml-2 text-foreground font-medium">
                  {planOptions.find(p => p.value === form.watch('plan'))?.label}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Usuários:</span>
                <span className="ml-2 text-foreground font-medium">{form.watch('seats')}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Dispositivos:</span>
                <span className="ml-2 text-foreground font-medium">{form.watch('devicesLimit')}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Validade:</span>
                <span className="ml-2 text-foreground font-medium">
                  {form.watch('validTo') && new Date(form.watch('validTo')).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>
          </motion.div>

          {/* Botões */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Criando...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Criar e Baixar Licença
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
