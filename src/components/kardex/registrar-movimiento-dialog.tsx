'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Item {
  id: string
  name: string
  code: string
  stock_current: number
  unit: string
}

interface Supplier {
  id: string
  name: string
}

interface Props {
  items: Item[]
  onCreated: () => void
  trigger?: React.ReactNode
  defaultItemId?: string
}

export function RegistrarMovimientoDialog({ items, onCreated, trigger, defaultItemId }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [form, setForm] = useState({
    item_id: defaultItemId ?? '',
    movement_type: 'entrada',
    quantity: '',
    reason: '',
    supplier_id: '',
    invoice_ref: '',
  })

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  useEffect(() => {
    if (!open) return
    const supabase = createClient()
    supabase.from('suppliers').select('id, name').order('name').then(({ data }) => setSuppliers(data ?? []))
  }, [open])

  const selectedItem = items.find(i => i.id === form.item_id)
  const qty = parseFloat(form.quantity) || 0
  const stockBefore = selectedItem?.stock_current ?? 0
  const stockAfter = form.movement_type === 'entrada'
    ? stockBefore + qty
    : stockBefore - qty

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItem || qty <= 0) return
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('No hay sesión activa'); setLoading(false); return }

    const { error: kardexErr } = await supabase.from('kardex').insert({
      item_id: form.item_id,
      movement_type: form.movement_type,
      quantity: qty,
      stock_before: stockBefore,
      stock_after: stockAfter,
      reason: form.reason,
      user_id: user.id,
      supplier_id: form.movement_type === 'entrada' && form.supplier_id ? form.supplier_id : null,
      invoice_ref: form.movement_type === 'entrada' && form.invoice_ref ? form.invoice_ref : null,
    })

    if (kardexErr) { setError(kardexErr.message); setLoading(false); return }

    await supabase.from('items').update({ stock_current: stockAfter }).eq('id', form.item_id)

    setLoading(false)
    setOpen(false)
    setForm({ item_id: defaultItemId ?? '', movement_type: 'entrada', quantity: '', reason: '', supplier_id: '', invoice_ref: '' })
    onCreated()
  }

  const defaultTrigger = (
    <Button size="sm" variant="outline" className="h-9 gap-2 text-xs font-medium" onClick={() => setOpen(true)}>
      <Plus className="h-3.5 w-3.5" />
      Movimiento
    </Button>
  )

  return (
    <>
      {trigger
        ? <span onClick={() => setOpen(true)}>{trigger}</span>
        : defaultTrigger}
      <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>Registrar movimiento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Ítem *</Label>
            <Select value={form.item_id} onValueChange={v => set('item_id', v ?? '')}>
              <SelectTrigger className="h-9 text-sm">
                {selectedItem
                  ? <span className="flex items-center gap-2 truncate">
                      <span className="font-mono text-xs text-muted-foreground">{selectedItem.code}</span>
                      <span className="text-sm">{selectedItem.name}</span>
                    </span>
                  : <SelectValue placeholder="Seleccionar ítem..." />
                }
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {items.map(item => (
                  <SelectItem key={item.id} value={item.id} className="text-sm">
                    <span className="font-mono text-xs text-muted-foreground mr-2">{item.code}</span>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo *</Label>
              <Select value={form.movement_type} onValueChange={v => set('movement_type', v ?? 'entrada')}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="salida">Salida</SelectItem>
                  <SelectItem value="ajuste">Ajuste</SelectItem>
                  <SelectItem value="baja">Baja</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cantidad *</Label>
              <Input className="h-9 text-sm" type="number" min="0.01" step="any"
                value={form.quantity} onChange={e => set('quantity', e.target.value)} required placeholder="0" />
            </div>
          </div>

          {selectedItem && qty > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg px-3 py-2.5 text-center" style={{ background: 'oklch(0.97 0.008 253)' }}>
                <p className="text-[11px] text-muted-foreground mb-0.5">Stock antes</p>
                <p className="text-sm font-bold tabular" style={{ fontFamily: 'var(--font-display)' }}>
                  {stockBefore} <span className="text-xs font-normal text-muted-foreground">{selectedItem.unit}</span>
                </p>
              </div>
              <div className="rounded-lg px-3 py-2.5 text-center"
                style={{ background: stockAfter < 0 ? 'oklch(0.97 0.025 27)' : 'oklch(0.96 0.03 145)' }}>
                <p className="text-[11px] text-muted-foreground mb-0.5">Stock después</p>
                <p className="text-sm font-bold tabular" style={{
                  fontFamily: 'var(--font-display)',
                  color: stockAfter < 0 ? 'oklch(0.51 0.22 27)' : 'oklch(0.38 0.15 145)',
                }}>
                  {stockAfter} <span className="text-xs font-normal text-muted-foreground">{selectedItem.unit}</span>
                </p>
              </div>
            </div>
          )}

          {form.movement_type === 'entrada' && (
            <div className="rounded-lg border p-3 space-y-3" style={{ borderColor: 'oklch(0.80 0.06 253)', background: 'oklch(0.97 0.008 253)' }}>
              <p className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'oklch(0.44 0.12 253)' }}>
                Datos de compra (opcional)
              </p>
              <div className="space-y-1.5">
                <Label className="text-xs">Proveedor</Label>
                <Select value={form.supplier_id} onValueChange={v => set('supplier_id', v ?? '')}>
                  <SelectTrigger className="h-9 text-sm bg-white">
                    {form.supplier_id
                      ? <span>{suppliers.find(s => s.id === form.supplier_id)?.name}</span>
                      : <SelectValue placeholder="Seleccionar proveedor..." />
                    }
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-sm">{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">N° Factura / Referencia</Label>
                <Input className="h-9 text-sm bg-white" value={form.invoice_ref}
                  onChange={e => set('invoice_ref', e.target.value)}
                  placeholder="Ej: FAC-2024-001" />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Motivo *</Label>
            <Textarea className="text-sm resize-none" rows={2} value={form.reason}
              onChange={e => set('reason', e.target.value)} required
              placeholder="Ej: Práctica Clase 3A, Compra proveedor..." />
          </div>

          {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1 h-9 text-xs" disabled={loading || !form.item_id || !form.quantity}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Registrar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    </>
  )
}
