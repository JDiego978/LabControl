'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Location { id: string; name: string }

interface Props {
  locations: Location[]
  onCreated: () => void
}

const emptyForm = {
  code: '', name: '', category: '', unit: '',
  stock_current: '', stock_minimum: '', location_id: '', description: '',
  formula: '', cas_number: '', concentration: '', expiration_date: '',
  brand: '', model: '', serial_number: '', equipment_status: 'disponible',
  capacity_ml: '', material: '', glass_condition: 'bueno',
}

export function AgregarItemDialog({ locations, onCreated }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()

    const { data: item, error: itemErr } = await supabase
      .from('items')
      .insert({
        code: form.code,
        name: form.name,
        category: form.category,
        unit: form.unit,
        stock_current: parseFloat(form.stock_current) || 0,
        stock_minimum: parseFloat(form.stock_minimum) || 0,
        location_id: form.location_id || null,
        description: form.description || null,
      })
      .select('id')
      .single()

    if (itemErr) { setError(itemErr.message); setLoading(false); return }

    if (form.category === 'reactivo') {
      await supabase.from('chemical_details').insert({
        item_id: item.id,
        formula: form.formula || null,
        cas_number: form.cas_number || null,
        concentration: form.concentration || null,
        expiration_date: form.expiration_date || null,
      })
    } else if (form.category === 'equipo') {
      await supabase.from('equipment_details').insert({
        item_id: item.id,
        brand: form.brand || null,
        model: form.model || null,
        serial_number: form.serial_number || null,
        status: form.equipment_status,
      })
    } else if (form.category === 'vidrio') {
      await supabase.from('glassware_details').insert({
        item_id: item.id,
        capacity_ml: form.capacity_ml ? parseFloat(form.capacity_ml) : null,
        material: form.material || null,
        condition: form.glass_condition,
      })
    }

    setLoading(false)
    setOpen(false)
    setForm(emptyForm)
    onCreated()
  }

  return (
    <>
      <Button size="sm" className="h-9 gap-2 text-xs font-medium" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" />
        Agregar ítem
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>Agregar ítem</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Fila código + unidad */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Código *</Label>
              <Input className="h-9 text-sm" value={form.code} onChange={e => set('code', e.target.value)} required placeholder="REA-001" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Unidad *</Label>
              <Input className="h-9 text-sm" value={form.unit} onChange={e => set('unit', e.target.value)} required placeholder="g, mL, unidad" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Nombre *</Label>
            <Input className="h-9 text-sm" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Ej: Hidróxido de Sodio" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Categoría *</Label>
              <Select value={form.category} onValueChange={v => set('category', v ?? '')} required>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="reactivo">Reactivo</SelectItem>
                  <SelectItem value="equipo">Equipo</SelectItem>
                  <SelectItem value="vidrio">Vidrio</SelectItem>
                  <SelectItem value="consumible">Consumible</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Ubicación</Label>
              <Select value={form.location_id} onValueChange={v => set('location_id', v ?? '')}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Stock actual *</Label>
              <Input className="h-9 text-sm" type="number" min="0" step="any" value={form.stock_current} onChange={e => set('stock_current', e.target.value)} required placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Stock mínimo *</Label>
              <Input className="h-9 text-sm" type="number" min="0" step="any" value={form.stock_minimum} onChange={e => set('stock_minimum', e.target.value)} required placeholder="0" />
            </div>
          </div>

          {/* Detalles condicionales por categoría */}
          {form.category === 'reactivo' && (
            <div className="space-y-3 rounded-lg p-3" style={{ background: 'oklch(0.97 0.008 253)' }}>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Datos de reactivo</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Fórmula</Label>
                  <Input className="h-9 text-sm font-mono" value={form.formula} onChange={e => set('formula', e.target.value)} placeholder="NaOH" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">N° CAS</Label>
                  <Input className="h-9 text-sm" value={form.cas_number} onChange={e => set('cas_number', e.target.value)} placeholder="1310-73-2" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Concentración</Label>
                  <Input className="h-9 text-sm" value={form.concentration} onChange={e => set('concentration', e.target.value)} placeholder="98%" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Fecha vencimiento</Label>
                  <Input className="h-9 text-sm" type="date" value={form.expiration_date} onChange={e => set('expiration_date', e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {form.category === 'equipo' && (
            <div className="space-y-3 rounded-lg p-3" style={{ background: 'oklch(0.97 0.008 253)' }}>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Datos de equipo</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Marca</Label>
                  <Input className="h-9 text-sm" value={form.brand} onChange={e => set('brand', e.target.value)} placeholder="Mettler" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Modelo</Label>
                  <Input className="h-9 text-sm" value={form.model} onChange={e => set('model', e.target.value)} placeholder="ME204" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">N° de serie</Label>
                  <Input className="h-9 text-sm" value={form.serial_number} onChange={e => set('serial_number', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Estado</Label>
                  <Select value={form.equipment_status} onValueChange={v => set('equipment_status', v ?? 'disponible')}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="disponible">Disponible</SelectItem>
                      <SelectItem value="en_uso">En uso</SelectItem>
                      <SelectItem value="en_reparacion">En reparación</SelectItem>
                      <SelectItem value="dado_de_baja">Dado de baja</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {form.category === 'vidrio' && (
            <div className="space-y-3 rounded-lg p-3" style={{ background: 'oklch(0.97 0.008 253)' }}>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Datos de vidrio</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Capacidad (mL)</Label>
                  <Input className="h-9 text-sm" type="number" min="0" value={form.capacity_ml} onChange={e => set('capacity_ml', e.target.value)} placeholder="250" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Material</Label>
                  <Input className="h-9 text-sm" value={form.material} onChange={e => set('material', e.target.value)} placeholder="Borosilicato" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Condición</Label>
                  <Select value={form.glass_condition} onValueChange={v => set('glass_condition', v ?? 'bueno')}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bueno">Bueno</SelectItem>
                      <SelectItem value="danado">Dañado</SelectItem>
                      <SelectItem value="dado_de_baja">Dado de baja</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Descripción</Label>
            <Textarea className="text-sm resize-none" rows={2} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Descripción opcional..." />
          </div>

          {error && (
            <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>
          )}

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1 h-9 text-xs" disabled={loading || !form.category}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Agregar ítem'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    </>
  )
}
