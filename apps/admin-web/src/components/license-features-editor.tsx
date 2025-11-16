"use client";

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { hasFeature, type FeatureFlag, type PlanId, getDefaultFeaturesForPlan } from '@pdv/shared'

export type LicenseMinimal = {
  id: string
  plan?: string | null
  features?: Record<string, boolean> | null
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  license: LicenseMinimal | null
  onSaved?: (features: Record<string, boolean>) => void
}

const featureLabels: Record<FeatureFlag, string> = {
  advancedReports: 'Relatórios Avançados',
  logs: 'Logs para Suporte',
  inventoryPro: 'Estoque Avançado (Inventário/Ajustes)',
  multiRegister: 'Multi-caixa',
  multiStore: 'Multi-loja',
  mlIntegration: 'Integração Mercado Livre',
  backupCloud: 'Backups em Nuvem',
}

export function LicenseFeaturesEditor({ open, onOpenChange, license, onSaved }: Props) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [local, setLocal] = useState<Record<string, boolean>>({})

  // Estado inicial a partir da licença (defensivo)
  useEffect(() => {
    const f = (license?.features || {}) as Record<string, boolean>
    const normalized: Record<string, boolean> = {}
    ;(Object.keys(featureLabels) as FeatureFlag[]).forEach((flag) => {
      normalized[flag] = !!f[flag]
    })
    setLocal(normalized)
  }, [license?.id])

  const canSave = useMemo(() => !!license?.id && !saving, [license?.id, saving])

  const applyPlanDefaults = () => {
    try {
      // Tentar mapear string do plano para PlanId
      const raw = (license?.plan || '').toLowerCase()
      const plan: PlanId =
        raw.includes('enterprise')
          ? 'enterprise'
          : raw.includes('premium') || raw.includes('pro')
          ? 'premium'
          : 'lite'
      const defaults = getDefaultFeaturesForPlan(plan)
      const merged = { ...local }
      Object.keys(defaults).forEach(k => { merged[k] = !!(defaults as any)[k] })
      setLocal(merged)
    } catch {
      // silencioso
    }
  }

  const toggle = (flag: FeatureFlag, value: boolean) => {
    setLocal(prev => ({ ...prev, [flag]: value }))
  }

  const handleSave = async () => {
    if (!license?.id) return
    setSaving(true)
    try {
      // Enviar PATCH com features
      const res = await fetch(`/api/licenses/${license.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features: local }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      toast({ title: 'Recursos atualizados', description: 'As features foram salvas com sucesso.' })
      onSaved?.(local)
      onOpenChange(false)
    } catch (e: any) {
      toast({ title: 'Falha ao salvar', description: e?.message || 'Tente novamente.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Recursos / Plano</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Plano atual:</p>
              <p className="text-sm font-medium">{license?.plan || '—'}</p>
            </div>
            <Button variant="outline" onClick={applyPlanDefaults}>Aplicar padrão do plano</Button>
          </div>
          <div className="space-y-3">
            {(Object.keys(featureLabels) as FeatureFlag[]).map((flag) => (
              <div key={flag} className="flex items-center justify-between border rounded-md p-3">
                <div>
                  <Label className="text-sm font-medium">{featureLabels[flag]}</Label>
                  <p className="text-xs text-muted-foreground">{flag}</p>
                </div>
                <Switch checked={hasFeature(local, flag)} onCheckedChange={(v) => toggle(flag, !!v)} />
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!canSave}>
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default LicenseFeaturesEditor
