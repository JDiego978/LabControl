'use client'

import { useState, useEffect } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Pencil, Loader2, Save, X, AlertTriangle, ArrowUpCircle, ArrowDownCircle, RefreshCw, AlertCircle, ImagePlus, Trash2, PowerOff, Power, GitMerge } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TransferirMovimientosDialog } from '@/components/inventario/transferir-movimientos-dialog'

// ─── TIPOS ────────────────────────────────────────────────────────────────────

interface ItemDetail {
  id: string
  code: string
  name: string
  category: string
  unit: string
  stock_current: number
  stock_minimum: number
  active?: boolean
  description: string | null
  location_id: string | null
  location: { id: string; name: string } | null
  chemical_details: {
    formula: string | null
    cas_number: string | null
    concentration: string | null
    expiration_date: string | null
  } | null
  equipment_details: {
    brand: string | null
    model: string | null
    serial_number: string | null
    status: string
  } | null
  glassware_details: {
    capacity_ml: number | null
    material: string | null
    condition: string
  } | null
}

interface Location { id: string; name: string }

interface KardexRow {
  id: string
  movement_type: string
  quantity: number
  stock_before: number
  stock_after: number
  reason: string
  created_at: string
  profiles: { full_name: string } | null
}

interface ItemSimple { id: string; code: string; name: string; unit: string }

interface Props {
  itemId: string | null
  userRole: string | null
  locations: Location[]
  allItems: ItemSimple[]
  onClose: () => void
  onUpdated: () => void
}

// ─── ESTILOS ──────────────────────────────────────────────────────────────────

const categoryStyle: Record<string, { label: string; bg: string; text: string; border: string }> = {
  reactivo:   { label: 'Reactivo',   bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.80 0.06 253)' },
  equipo:     { label: 'Equipo',     bg: 'oklch(0.95 0.025 300)', text: 'oklch(0.42 0.20 300)',  border: 'oklch(0.82 0.06 300)' },
  vidrio:     { label: 'Vidrio',     bg: 'oklch(0.95 0.025 210)', text: 'oklch(0.42 0.18 210)',  border: 'oklch(0.82 0.06 210)' },
  consumible: { label: 'Consumible', bg: 'oklch(0.95 0.010 264)', text: 'oklch(0.46 0.04 264)',  border: 'oklch(0.82 0.02 264)' },
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">{label}</p>
      <p className="text-base font-semibold text-foreground">{value ?? <span className="text-muted-foreground italic font-normal">—</span>}</p>
    </div>
  )
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────

export function DetalleItemSheet({ itemId, userRole, locations, allItems, onClose, onUpdated }: Props) {
  const [item, setItem] = useState<ItemDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<KardexRow[]>([])
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [imageLoading, setImageLoading] = useState(false)
  const [imageRef, setImageRef] = useState<HTMLInputElement | null>(null)
  const [showTransfer, setShowTransfer] = useState(false)
  const [form, setForm] = useState<Record<string, string>>({})

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  useEffect(() => {
    if (!itemId) { setItem(null); setEditing(false); return }
    setLoading(true)
    setError(null)
    const supabase = createClient()
    supabase
      .from('items')
      .select(`id, code, name, category, unit, stock_current, stock_minimum, active, description, location_id,
        location:locations(id, name),
        chemical_details(formula, cas_number, concentration, expiration_date),
        equipment_details(brand, model, serial_number, status),
        glassware_details(capacity_ml, material, condition)`)
      .eq('id', itemId)
      .single()
      .then(({ data, error: err }) => {
        if (err) { setError(err.message); setLoading(false); return }
        const d = data as unknown as ItemDetail
        setItem(d)
        setForm({
          code: d.code,
          name: d.name,
          unit: d.unit,
          stock_current: String(d.stock_current),
          stock_minimum: String(d.stock_minimum),
          location_id: d.location_id ?? '',
          description: d.description ?? '',
          formula: d.chemical_details?.formula ?? '',
          cas_number: d.chemical_details?.cas_number ?? '',
          concentration: d.chemical_details?.concentration ?? '',
          expiration_date: d.chemical_details?.expiration_date ?? '',
          brand: d.equipment_details?.brand ?? '',
          model: d.equipment_details?.model ?? '',
          serial_number: d.equipment_details?.serial_number ?? '',
          equipment_status: d.equipment_details?.status ?? 'disponible',
          capacity_ml: d.glassware_details?.capacity_ml != null ? String(d.glassware_details.capacity_ml) : '',
          material: d.glassware_details?.material ?? '',
          glass_condition: d.glassware_details?.condition ?? 'bueno',
        })
        setLoading(false)
      })
    supabase
      .from('kardex')
      .select('id, movement_type, quantity, stock_before, stock_after, reason, created_at, profiles(full_name)')
      .eq('item_id', itemId)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => setHistory((data as unknown as KardexRow[]) ?? []))

    // Detectar si existe imagen con alguna de las extensiones posibles
    setImageUrl(null)
    const baseUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/item-images`
    const tryExt = async (ext: string) => {
      const url = `${baseUrl}/${itemId}.${ext}?t=${Date.now()}`
      const res = await fetch(url, { method: 'HEAD' }).catch(() => null)
      return res?.ok ? url : null
    }
    Promise.any([tryExt('jpg'), tryExt('png'), tryExt('webp')])
      .then(url => setImageUrl(url))
      .catch(() => setImageUrl(null))
  }, [itemId])

  const handleImageUpload = async (file: File) => {
    if (!item) return
    setImageLoading(true)
    const fd = new FormData()
    fd.append('file', file)
    fd.append('itemId', item.id)
    const res = await fetch('/api/item-image', { method: 'POST', body: fd })
    const json = await res.json()
    if (json.url) setImageUrl(json.url)
    setImageLoading(false)
  }

  const handleImageDelete = async () => {
    if (!item) return
    setImageLoading(true)
    await fetch('/api/item-image', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: item.id }),
    })
    setImageUrl(null)
    setImageLoading(false)
  }

  const handleToggleActive = async () => {
    if (!item) return
    setToggling(true)
    const supabase = createClient()
    const newActive = !(item.active ?? true)
    const { error: err } = await supabase.from('items').update({ active: newActive }).eq('id', item.id)
    if (!err) { setItem(prev => prev ? { ...prev, active: newActive } : null); onUpdated() }
    setToggling(false)
  }

  const handleSave = async () => {
    if (!item) return
    setSaving(true)
    setError(null)
    const supabase = createClient()

    const { error: itemErr } = await supabase.from('items').update({
      code: form.code,
      name: form.name,
      unit: form.unit,
      stock_current: parseFloat(form.stock_current) || 0,
      stock_minimum: parseFloat(form.stock_minimum) || 0,
      location_id: form.location_id || null,
      description: form.description || null,
    }).eq('id', item.id)

    if (itemErr) { setError(itemErr.message); setSaving(false); return }

    if (item.category === 'reactivo') {
      await supabase.from('chemical_details').upsert({
        item_id: item.id,
        formula: form.formula || null,
        cas_number: form.cas_number || null,
        concentration: form.concentration || null,
        expiration_date: form.expiration_date || null,
      }, { onConflict: 'item_id' })
    } else if (item.category === 'equipo') {
      await supabase.from('equipment_details').upsert({
        item_id: item.id,
        brand: form.brand || null,
        model: form.model || null,
        serial_number: form.serial_number || null,
        status: form.equipment_status,
      }, { onConflict: 'item_id' })
    } else if (item.category === 'vidrio') {
      await supabase.from('glassware_details').upsert({
        item_id: item.id,
        capacity_ml: form.capacity_ml ? parseFloat(form.capacity_ml) : null,
        material: form.material || null,
        condition: form.glass_condition,
      }, { onConflict: 'item_id' })
    }

    setSaving(false)
    setEditing(false)
    onUpdated()
    // Reload item data
    const { data } = await supabase
      .from('items')
      .select(`id, code, name, category, unit, stock_current, stock_minimum, active, description, location_id,
        location:locations(id, name),
        chemical_details(formula, cas_number, concentration, expiration_date),
        equipment_details(brand, model, serial_number, status),
        glassware_details(capacity_ml, material, condition)`)
      .eq('id', item.id)
      .single()
    if (data) setItem(data as unknown as ItemDetail)
  }

  const cat = item ? (categoryStyle[item.category] ?? categoryStyle.consumible) : null

  return (
    <>
    <Sheet open={!!itemId} onOpenChange={open => { if (!open) { setEditing(false); onClose() } }}>
      <SheetContent className="w-full sm:max-w-[1050px] overflow-y-auto">
        {loading ? (
          <div className="space-y-3 px-6 mt-8">
            {[70, 50, 85, 60, 75, 55].map((w, i) => (
              <div key={i} className="h-4 rounded animate-pulse bg-muted" style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : !item ? null : (
          <div className="px-6 pb-8">
            {/* Header */}
            <SheetHeader className="mb-8">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-muted-foreground">{item.code}</span>
                    {cat && (
                      <Badge variant="outline" className="text-sm font-medium px-3 py-0.5"
                        style={{ background: cat.bg, color: cat.text, borderColor: cat.border }}>
                        {cat.label}
                      </Badge>
                    )}
                    {item.active === false && (
                      <Badge variant="outline" className="text-sm font-medium px-3 py-0.5"
                        style={{ background: 'oklch(0.94 0.01 0)', color: 'oklch(0.50 0.08 0)', borderColor: 'oklch(0.82 0.04 0)' }}>
                        Inactivo
                      </Badge>
                    )}
                  </div>
                  <SheetTitle className="text-3xl leading-tight" style={{
                    fontFamily: 'var(--font-display)',
                    opacity: item.active === false ? 0.5 : 1,
                  }}>
                    {item.name}
                  </SheetTitle>
                </div>
                {(userRole === 'encargado' || userRole === 'auxiliar') && !editing && (
                  <div className="flex gap-2 flex-shrink-0 mt-1 flex-wrap justify-end">
                    <Button variant="outline" size="sm" className="h-9 text-sm gap-2 px-3"
                      onClick={() => setEditing(true)}>
                      <Pencil className="h-3.5 w-3.5" />Editar
                    </Button>
                    {userRole === 'encargado' && (
                      <>
                        <Button variant="outline" size="sm" className="h-9 text-sm gap-2 px-3"
                          onClick={() => setShowTransfer(true)} disabled={history.length === 0}>
                          <GitMerge className="h-3.5 w-3.5" />Transferir
                        </Button>
                        <Button variant="outline" size="sm" className="h-9 text-sm gap-2 px-3"
                          onClick={handleToggleActive} disabled={toggling}
                          style={item.active === false
                            ? { borderColor: 'oklch(0.80 0.08 145)', color: 'oklch(0.38 0.15 145)' }
                            : { borderColor: 'oklch(0.82 0.08 27)', color: 'oklch(0.51 0.22 27)' }}>
                          {toggling
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : item.active === false
                              ? <Power className="h-3.5 w-3.5" />
                              : <PowerOff className="h-3.5 w-3.5" />}
                          {item.active === false ? 'Activar' : 'Desactivar'}
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </SheetHeader>

            {/* Alerta stock bajo */}
            {item.stock_current <= item.stock_minimum && !editing && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-6"
                style={{ background: 'oklch(0.97 0.025 27)', border: '1px solid oklch(0.85 0.08 27)' }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: 'oklch(0.565 0.24 27)' }} />
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'oklch(0.45 0.22 27)' }}>Stock por debajo del mínimo</p>
                  <p className="text-xs mt-0.5" style={{ color: 'oklch(0.565 0.24 27)' }}>
                    Actual: <strong>{item.stock_current} {item.unit}</strong> — Mínimo requerido: <strong>{item.stock_minimum} {item.unit}</strong>
                  </p>
                </div>
              </div>
            )}

            {editing ? (
              // ── MODO EDICIÓN ──────────────────────────────────────────
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Código *</Label>
                    <Input className="h-11 text-base" value={form.code} onChange={e => set('code', e.target.value)} required />
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label className="text-sm font-medium">Nombre *</Label>
                    <Input className="h-11 text-base" value={form.name} onChange={e => set('name', e.target.value)} required />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Unidad *</Label>
                    <Input className="h-11 text-base" value={form.unit} onChange={e => set('unit', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Stock actual *</Label>
                    <Input className="h-11 text-base" type="number" min="0" step="any" value={form.stock_current} onChange={e => set('stock_current', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Stock mínimo *</Label>
                    <Input className="h-11 text-base" type="number" min="0" step="any" value={form.stock_minimum} onChange={e => set('stock_minimum', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Ubicación</Label>
                    <Select
                      value={form.location_id || '__none__'}
                      onValueChange={(v: string | null) => set('location_id', !v || v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger className="h-11 text-base"><SelectValue placeholder="Sin ubicación" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Sin ubicación</SelectItem>
                        {locations.map(loc => (
                          <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Campos por categoría */}
                {item.category === 'reactivo' && (
                  <div className="space-y-4 rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Datos de reactivo</p>
                    <div className="grid grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Fórmula</Label>
                        <Input className="h-11 text-base font-mono" value={form.formula} onChange={e => set('formula', e.target.value)} placeholder="NaOH" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">N° CAS</Label>
                        <Input className="h-11 text-base" value={form.cas_number} onChange={e => set('cas_number', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Concentración</Label>
                        <Input className="h-11 text-base" value={form.concentration} onChange={e => set('concentration', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Fecha vencimiento</Label>
                        <Input className="h-11 text-base" type="date" value={form.expiration_date} onChange={e => set('expiration_date', e.target.value)} />
                      </div>
                    </div>
                  </div>
                )}

                {item.category === 'equipo' && (
                  <div className="space-y-4 rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Datos de equipo</p>
                    <div className="grid grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Marca</Label>
                        <Input className="h-11 text-base" value={form.brand} onChange={e => set('brand', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Modelo</Label>
                        <Input className="h-11 text-base" value={form.model} onChange={e => set('model', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">N° de serie</Label>
                        <Input className="h-11 text-base" value={form.serial_number} onChange={e => set('serial_number', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Estado</Label>
                        <Select value={form.equipment_status} onValueChange={v => set('equipment_status', v ?? 'disponible')}>
                          <SelectTrigger className="h-11 text-base"><SelectValue /></SelectTrigger>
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

                {item.category === 'vidrio' && (
                  <div className="space-y-4 rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Datos de vidrio</p>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Capacidad (mL)</Label>
                        <Input className="h-11 text-base" type="number" min="0" value={form.capacity_ml} onChange={e => set('capacity_ml', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Material</Label>
                        <Input className="h-11 text-base" value={form.material} onChange={e => set('material', e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Condición</Label>
                        <Select value={form.glass_condition} onValueChange={v => set('glass_condition', v ?? 'bueno')}>
                          <SelectTrigger className="h-11 text-base"><SelectValue /></SelectTrigger>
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

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Descripción</Label>
                  <Textarea className="text-base resize-none" rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
                </div>

                {error && (
                  <p className="text-sm text-destructive bg-destructive/10 px-4 py-3 rounded-xl">{error}</p>
                )}

                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="outline" className="flex-1 h-11 text-sm gap-2"
                    onClick={() => { setEditing(false); setError(null) }} disabled={saving}>
                    <X className="h-4 w-4" />Cancelar
                  </Button>
                  <Button className="flex-1 h-11 text-sm gap-2" onClick={handleSave} disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Guardar
                  </Button>
                </div>
              </div>
            ) : (
              // ── MODO LECTURA ──────────────────────────────────────────
              <div className="space-y-6">

                {/* Imagen */}
                <div className="relative rounded-xl overflow-hidden group"
                  style={{ border: '1px solid var(--border)', minHeight: '180px', background: 'oklch(0.97 0.008 253)' }}>
                  {imageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl} alt={item.name}
                        className="w-full object-cover"
                        style={{ maxHeight: '280px' }} />
                      {userRole === 'encargado' && (
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                          <label className="cursor-pointer">
                            <input type="file" accept="image/*" className="hidden"
                              ref={el => setImageRef(el)}
                              onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f) }} />
                            <div className="h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white"
                              style={{ background: 'rgba(0,0,0,0.6)' }}>
                              {imageLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                              Cambiar
                            </div>
                          </label>
                          <button onClick={handleImageDelete} disabled={imageLoading}
                            className="h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white"
                            style={{ background: 'rgba(180,30,20,0.7)' }}>
                            <Trash2 className="h-3.5 w-3.5" />Eliminar
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 gap-3">
                      <div className="h-12 w-12 rounded-full flex items-center justify-center"
                        style={{ background: 'oklch(0.92 0.01 264)' }}>
                        <ImagePlus className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground">Sin imagen</p>
                      {userRole === 'encargado' && (
                        <label className="cursor-pointer">
                          <input type="file" accept="image/*" className="hidden"
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f) }} />
                          <div className="text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors hover:bg-muted cursor-pointer"
                            style={{ borderColor: 'var(--border)' }}>
                            {imageLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin inline mr-1" /> : null}
                            Subir imagen
                          </div>
                        </label>
                      )}
                    </div>
                  )}
                </div>

                {/* Stock */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-1 rounded-xl p-6 text-center" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">Stock actual</p>
                    <p className="text-5xl font-bold leading-none" style={{ fontFamily: 'var(--font-display)' }}>
                      {item.stock_current}
                    </p>
                    <p className="text-base text-muted-foreground mt-2">{item.unit}</p>
                  </div>
                  <div className="col-span-1 rounded-xl p-6 text-center" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">Stock mínimo</p>
                    <p className="text-5xl font-bold leading-none text-muted-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                      {item.stock_minimum}
                    </p>
                    <p className="text-base text-muted-foreground mt-2">{item.unit}</p>
                  </div>
                  <div className="col-span-1 rounded-xl p-6 text-center" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">Ubicación</p>
                    <p className="text-2xl font-bold leading-tight text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                      {item.location?.name ?? '—'}
                    </p>
                  </div>
                </div>

                {/* Info básica */}
                <div className="grid grid-cols-3 gap-6 px-1">
                  <Field label="Unidad" value={item.unit} />
                  <Field label="Categoría" value={cat?.label} />
                  <Field label="Código" value={item.code} />
                </div>

                {item.description && (
                  <div className="rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">Descripción</p>
                    <p className="text-base text-foreground">{item.description}</p>
                  </div>
                )}

                {/* Datos por categoría */}
                {item.category === 'reactivo' && item.chemical_details && (
                  <div className="rounded-xl p-6" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-5">Datos de reactivo</p>
                    <div className="grid grid-cols-4 gap-x-8 gap-y-6">
                      <Field label="Fórmula" value={item.chemical_details.formula} />
                      <Field label="N° CAS" value={item.chemical_details.cas_number} />
                      <Field label="Concentración" value={item.chemical_details.concentration} />
                      <Field label="Vencimiento" value={item.chemical_details.expiration_date
                        ? new Date(item.chemical_details.expiration_date).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })
                        : null} />
                    </div>
                  </div>
                )}

                {item.category === 'equipo' && item.equipment_details && (
                  <div className="rounded-xl p-6" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-5">Datos de equipo</p>
                    <div className="grid grid-cols-4 gap-x-8 gap-y-6">
                      <Field label="Marca" value={item.equipment_details.brand} />
                      <Field label="Modelo" value={item.equipment_details.model} />
                      <Field label="N° de serie" value={item.equipment_details.serial_number} />
                      <Field label="Estado" value={{
                        disponible: 'Disponible', en_uso: 'En uso',
                        en_reparacion: 'En reparación', dado_de_baja: 'Dado de baja',
                      }[item.equipment_details.status] ?? item.equipment_details.status} />
                    </div>
                  </div>
                )}

                {item.category === 'vidrio' && item.glassware_details && (
                  <div className="rounded-xl p-6" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-5">Datos de vidrio</p>
                    <div className="grid grid-cols-3 gap-x-8 gap-y-6">
                      <Field label="Capacidad" value={item.glassware_details.capacity_ml != null ? `${item.glassware_details.capacity_ml} mL` : null} />
                      <Field label="Material" value={item.glassware_details.material} />
                      <Field label="Condición" value={{ bueno: 'Bueno', danado: 'Dañado', dado_de_baja: 'Dado de baja' }[item.glassware_details.condition] ?? item.glassware_details.condition} />
                    </div>
                  </div>
                )}

                {/* Historial de movimientos */}
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.008 253)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Últimos movimientos</p>
                    {history.length > 0 && (
                      <span className="text-xs text-muted-foreground">{history.length} registros</span>
                    )}
                  </div>
                  {history.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-sm text-muted-foreground">Sin movimientos registrados</p>
                    </div>
                  ) : (
                    <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {history.map(mov => {
                        const typeConfig: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
                          entrada: { label: 'Entrada',  icon: ArrowUpCircle,   color: 'oklch(0.38 0.15 145)',  bg: 'oklch(0.96 0.03 145)' },
                          salida:  { label: 'Salida',   icon: ArrowDownCircle, color: 'oklch(0.44 0.12 253)', bg: 'oklch(0.93 0.04 253)' },
                          ajuste:  { label: 'Ajuste',   icon: RefreshCw,       color: 'oklch(0.55 0.18 90)',  bg: 'oklch(0.97 0.025 90)' },
                          baja:    { label: 'Baja',     icon: AlertCircle,     color: 'oklch(0.51 0.22 27)',   bg: 'oklch(0.97 0.025 27)' },
                        }
                        const tc = typeConfig[mov.movement_type] ?? typeConfig.ajuste
                        const Icon = tc.icon
                        const d = new Date(mov.created_at)
                        return (
                          <div key={mov.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-colors">
                            <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: tc.bg }}>
                              <Icon className="h-4 w-4" style={{ color: tc.color }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold" style={{ color: tc.color }}>{tc.label}</span>
                                <span className="text-sm font-bold text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                                  {mov.movement_type === 'salida' || mov.movement_type === 'baja' ? '−' : '+'}{mov.quantity} {item.unit}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate mt-0.5">{mov.reason}</p>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-bold text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                                {mov.stock_after} {item.unit}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' })} · {d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>

    {showTransfer && item && (
      <TransferirMovimientosDialog
        sourceItem={{ id: item.id, code: item.code, name: item.name, unit: item.unit }}
        allItems={allItems}
        movementCount={history.length}
        onDone={() => { onUpdated(); setHistory([]) }}
        onClose={() => setShowTransfer(false)}
      />
    )}
  </>
  )
}
