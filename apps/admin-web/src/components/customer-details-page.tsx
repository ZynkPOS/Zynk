'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { CreateLicenseModal } from '@/components/create-license-modal'
import { formatDate } from '@pdv/shared'
import { ArrowLeft, Building, Calendar, Mail, Phone, FileText, Shield, Loader2, Key, Store, Copy, RefreshCw, Search } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

interface CustomerRow {
  id: string
  name: string
  email: string
  document?: string
  phone?: string | null
  address?: string | null
  created_at: string
}

interface LicenseListItem {
  id: string
  customerId: string
  customerName: string
  plan: string
  status: string
  key: string
  storeId?: string | null
  maxDevices: number
  devicesUsed?: number
  validFrom: string
  validUntil: string
}

export function CustomerDetailsPage({ customerId }: { customerId: string }) {
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [customer, setCustomer] = useState<CustomerRow | null>(null)
  const [licenses, setLicenses] = useState<LicenseListItem[]>([])
  const [loadingLicenses, setLoadingLicenses] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  const fetchCustomer = useCallback(async () => {
    try {
      const res = await fetch(`/api/customers/${customerId}`)
      if (!res.ok) throw new Error('Falha ao carregar cliente')
      const data = await res.json()
      const c = data.customer as any
      const row: CustomerRow = {
        id: c.id,
        name: c.name,
        email: c.email,
        document: c.document,
        phone: c.phone || null,
        address: c.address || null,
        created_at: c.created_at,
      }
      setCustomer(row)
    } finally {
      setLoading(false)
    }
  }, [customerId])

  const fetchLicenses = useCallback(async () => {
    try {
      setLoadingLicenses(true)
      const res = await fetch(`/api/licenses?customerId=${encodeURIComponent(customerId)}&limit=100`)
      if (!res.ok) throw new Error('Falha ao carregar licenças')
      const data = await res.json()
      const list = (data.licenses || []).map((l: any) => ({
        id: l.id,
        customerId: l.customerId,
        storeId: l.storeId,
        customerName: l.customerName,
        plan: l.plan,
        status: l.status,
        key: l.key,
        maxDevices: l.maxDevices,
        devicesUsed: l.devicesUsed,
        validFrom: l.validFrom,
        validUntil: l.validUntil,
      })) as LicenseListItem[]
      setLicenses(list)
    } finally {
      setLoadingLicenses(false)
    }
  }, [customerId])

  useEffect(() => {
    fetchCustomer()
    fetchLicenses()
  }, [fetchCustomer, fetchLicenses])

  const handleBack = () => router.push('/customers')
  const copyStoreId = async (value: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const tempInput = document.createElement('textarea')
        tempInput.value = value
        tempInput.style.position = 'fixed'
        tempInput.style.opacity = '0'
        document.body.appendChild(tempInput)
        tempInput.focus()
        tempInput.select()
        document.execCommand('copy')
        document.body.removeChild(tempInput)
      }
      toast({
        title: 'ID da loja copiado',
        description: 'Cole no PDV em Configurações > Loja.',
      })
    } catch (error) {
      console.error('Erro ao copiar ID da loja', error)
      toast({
        title: 'Falha ao copiar',
        description: 'Copie manualmente: ' + value,
        variant: 'destructive',
      })
    }
  }

  const filteredLicenses = licenses.filter((license) => {
    const query = searchTerm.trim().toLowerCase()
    if (!query) return true
    return (
      license.key.toLowerCase().includes(query) ||
      (license.plan || '').toLowerCase().includes(query) ||
      (license.storeId || '').toLowerCase().includes(query)
    )
  })

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleBack} className="rounded-full">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Cliente</p>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <Building className="h-6 w-6 text-primary" />
              {loading ? 'Carregando...' : (customer?.name || 'Cliente')}
            </h1>
          </div>
        </div>
        <CreateLicenseModal onLicenseCreated={fetchLicenses}>
          <Button className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
            <Shield className="h-4 w-4 mr-2" />
            Nova Licença
          </Button>
        </CreateLicenseModal>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6"
      >
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando dados do cliente...
          </div>
        ) : customer ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4" />
                {customer.email}
              </div>
              {customer.document && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  {customer.document}
                </div>
              )}
              {customer.phone && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  {customer.phone}
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                Cliente desde {formatDate(customer.created_at)}
              </div>
              {customer.address && (
                <div className="text-sm text-muted-foreground">📍 {customer.address}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">Cliente não encontrado.</div>
        )}
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <Key className="h-5 w-5 text-primary" />
              Licenças
            </h2>
            <p className="text-sm text-muted-foreground">
              Visualize e gerencie todas as licenças associadas a este cliente.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar por plano, loja ou chave..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-shell pl-11 w-60"
              />
            </div>
            <Button variant="outline" size="sm" className="pill-button" onClick={fetchLicenses}>
              <RefreshCw className="w-4 h-4 mr-1" />
              Atualizar
            </Button>
          </div>
        </div>
        {loadingLicenses ? (
          <div className="p-6 text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando licenças...
          </div>
        ) : filteredLicenses.length === 0 ? (
          <div className="p-6 text-sm text-muted-foreground">
            Nenhuma licença encontrada com o filtro atual.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLicenses.map((license, index) => (
              <motion.div
                key={license.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className="rounded-3xl border border-border/60 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">Chave</span>
                  <span className="text-xs font-mono bg-muted/60 px-2 py-0.5 rounded-full">{license.key}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Plano</span>
                  <span className="font-semibold">{license.plan?.toUpperCase?.() || license.plan}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <span className={`font-semibold ${license.status === 'active' ? 'text-success' : 'text-muted-foreground'}`}>
                    {license.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Validade</span>
                  <span>
                    {formatDate(license.validFrom)} — {formatDate(license.validUntil)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Dispositivos</span>
                  <span>{(license.devicesUsed ?? 0)}/{license.maxDevices}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Loja vinculada</span>
                  {license.storeId ? (
                    <button
                      type="button"
                      onClick={() => copyStoreId(license.storeId!)}
                      className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-foreground hover:bg-muted/80 transition-colors"
                    >
                      <Store className="h-3.5 w-3.5 text-muted-foreground" />
                      {license.storeId}
                      <Copy className="h-3 w-3 text-muted-foreground" />
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.section>
    </div>
  )
}
