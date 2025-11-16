'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Users,
  Plus,
  Search,
  MoreHorizontal,
  Edit2,
  Trash2,
  Building,
  Mail,
  Phone,
  FileText,
  Calendar
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { formatDate } from '@pdv/shared';

interface Customer {
  id: string;
  name: string;
  email: string;
  document?: string;
  phone?: string;
  address?: string;
  created_at: string;
  licenses_count: number;
}

// Os dados dos clientes vêm da API

export function CustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // Carregar clientes da API
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch('/api/customers');
        if (response.ok) {
          const data = await response.json();
          setCustomers(data.customers || []);
        }
      } catch (error) {
        console.error('Erro ao carregar clientes:', error);
        toast({
          title: 'Erro ao carregar clientes',
          description: 'Tente recarregar a página.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchCustomers();
  }, [toast]);

  const handleEditCustomer = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
      // Por simplicidade, vamos mostrar um prompt para editar o nome
      const newName = prompt('Novo nome do cliente:', customer.name);
      if (newName && newName !== customer.name) {
        updateCustomer(customerId, { name: newName });
      }
    }
  };

  const updateCustomer = async (customerId: string, updates: Partial<Customer>) => {
    try {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (response.ok) {
        setCustomers(prev => 
          prev.map(customer => 
            customer.id === customerId 
              ? { ...customer, ...updates }
              : customer
          )
        );
        toast({
          title: 'Cliente atualizado',
          description: 'As informações do cliente foram atualizadas com sucesso.',
        });
      } else {
        throw new Error('Erro ao atualizar cliente');
      }
    } catch (error) {
      toast({
        title: 'Erro ao atualizar cliente',
        description: 'Tente novamente mais tarde.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteCustomer = async (customerId: string, customerName: string) => {
    if (!confirm(`Tem certeza que deseja excluir o cliente "${customerName}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setCustomers(prev => prev.filter(c => c.id !== customerId));
        toast({
          title: 'Cliente excluído',
          description: `O cliente "${customerName}" foi excluído com sucesso.`,
        });
      } else {
        throw new Error('Erro ao excluir cliente');
      }
    } catch (error) {
      toast({
        title: 'Erro ao excluir cliente',
        description: 'Tente novamente mais tarde.',
        variant: 'destructive',
      });
    }
  };

  const handleViewCustomer = (customerId: string) => {
    router.push(`/customers/${customerId}`);
  };

  const handleCreateLicense = (customerId: string) => {
    // Redireciona para a página de detalhes do cliente, onde há ação de criar licença
    router.push(`/customers/${customerId}`);
  };

  const filteredCustomers = customers.filter(customer =>
    (customer.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
    (customer.email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
    (customer.document || '').includes(searchTerm)
  );

  return (
    <div className="space-y-6">
      {/* Header da Página */}
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            Clientes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie seus clientes e acompanhe o status de licenças em um só lugar.
          </p>
        </div>
        <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
          <DialogTrigger asChild>
            <Button className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" />
              Novo Cliente
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Novo Cliente</DialogTitle>
              <DialogDescription>
                Adicione um novo cliente ao sistema.
              </DialogDescription>
            </DialogHeader>
            <CreateCustomerForm
              onSuccess={(newCustomer) => {
                setCustomers(prev => [...prev, newCustomer]);
                setIsCreateModalOpen(false);
              }}
            />
          </DialogContent>
        </Dialog>
      </motion.section>

      {/* Filtros e Busca */}
      <div className="surface-card rounded-[28px] p-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, email ou documento..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-shell w-full pl-12"
              />
            </div>
          </div>
          <Select defaultValue="all">
            <SelectTrigger className="w-[180px] rounded-full">
              <SelectValue placeholder="Todos os clientes" />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="with-licenses">Com licenças</SelectItem>
              <SelectItem value="without-licenses">Sem licenças</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6"
      >
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Carregando clientes...</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-2">Nenhum cliente encontrado</p>
            <p className="text-sm text-muted-foreground">Crie seu primeiro cliente usando o botão acima</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredCustomers.map((customer, index) => (
              <motion.div
                key={customer.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                className="rounded-3xl border border-border/60 p-6 hover:border-border/80 bg-card/90 flex flex-col gap-4"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center text-lg font-semibold">
                      {customer.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-foreground break-words">
                          {customer.name}
                        </h3>
                        {customer.document && (
                          <span className="text-xs text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                            {customer.document}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2 break-words">
                          <Mail className="h-4 w-4" />
                          {customer.email}
                        </p>
                        {customer.phone && (
                          <p className="flex items-center gap-2 break-words">
                            <Phone className="h-4 w-4" />
                            {customer.phone}
                          </p>
                        )}
                        {customer.address && (
                          <p className="flex items-center gap-2 md:col-span-2 break-words">
                            <Building className="h-4 w-4" />
                            {customer.address}
                          </p>
                        )}
                        <p className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          Cliente desde {formatDate(customer.created_at)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-start md:items-end gap-3">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground">Licenças</div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/50 px-3 py-1 text-sm font-semibold">
                      {customer.licenses_count} {customer.licenses_count === 1 ? 'licença' : 'licenças'}
                      <span
                        className={`text-[11px] font-medium ${
                          customer.licenses_count > 0 ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {customer.licenses_count > 0 ? 'Ativo' : 'Sem licenças'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div className="rounded-2xl border border-border/40 bg-muted/40 px-3 py-2">
                    <p className="text-xs text-muted-foreground">ID</p>
                    <p className="font-mono text-foreground truncate">{customer.id}</p>
                  </div>
                  {customer.document && (
                    <div className="rounded-2xl border border-border/40 bg-muted/40 px-3 py-2">
                      <p className="text-xs text-muted-foreground">Documento</p>
                      <p className="text-foreground">{customer.document}</p>
                    </div>
                  )}
                  <div className="rounded-2xl border border-border/40 bg-muted/40 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Última atualização</p>
                    <p className="text-foreground">{formatDate(customer.created_at)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-muted-foreground">
                    {customer.licenses_count > 0 ? 'Cliente com licenças ativas.' : 'Ainda sem licenças atribuídas.'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleViewCustomer(customer.id)}>
                      Ver detalhes
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleCreateLicense(customer.id)}>
                      Nova licença
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" title="Mais ações">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditCustomer(customer.id)}>
                          Editar cliente
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleDeleteCustomer(customer.id, customer.name)}
                          className="text-danger"
                        >
                          Excluir cliente
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.section>
    </div>
  );
}

function CreateCustomerForm({ onSuccess }: { onSuccess: (customer: Customer) => void }) {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get('name') as string,
      email: formData.get('email') as string,
      document: formData.get('document') as string,
      phone: formData.get('phone') as string,
      address: formData.get('address') as string,
    };

    try {
      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('Erro ao criar cliente');
      }

      const result = await response.json();
      const newCustomer = result.customer;

      toast({
        title: 'Cliente criado com sucesso!',
        description: `${data.name} foi adicionado ao sistema.`,
      });

      onSuccess(newCustomer);
    } catch (error) {
      toast({
        title: 'Erro ao criar cliente',
        description: 'Tente novamente mais tarde.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nome *</Label>
          <Input name="name" required placeholder="Nome do cliente" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email *</Label>
          <Input name="email" type="email" required placeholder="email@exemplo.com" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="document">CPF/CNPJ</Label>
          <Input name="document" placeholder="000.000.000-00" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Telefone</Label>
          <Input name="phone" placeholder="(11) 99999-9999" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Endereço</Label>
        <Input name="address" placeholder="Rua, número, cidade - UF" />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={() => window.history.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Criando...' : 'Criar Cliente'}
        </Button>
      </div>
    </form>
  );
}
