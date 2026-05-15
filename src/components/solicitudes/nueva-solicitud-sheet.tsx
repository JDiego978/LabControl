'use client'

import { useState, useEffect, useRef } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Trash2, Loader2, Package, Search, ChevronDown, Check, FileUp, X, FileText } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Item { id: string; name: string; code: string; unit: string }
interface SolicitudItem { item_id: string; quantity_requested: string }

interface Props {
  items: Item[]
  onCreated: () => void
}

function ItemCombobox({
  items,
  value,
  onChange,
}: {
  items: Item[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = items.find(i => i.id === value)
  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.code.toLowerCase().includes(search.toLowerCase())
  )

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSelect = (id: string) => {
    onChange(id)
    setOpen(false)
    setSearch('')
  }

  const handleOpen = () => {
    setOpen(true)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={handleOpen}
        className="w-full h-11 px-3 rounded-lg border text-left text-sm flex items-center justify-between gap-2 bg-white transition-colors"
        style={{
          borderColor: open ? 'oklch(0.44 0.12 253)' : 'var(--border)',
          boxShadow: open ? '0 0 0 2px oklch(0.44 0.12 253 / 0.15)' : 'none',
          outline: 'none',
        }}
      >
        {selected ? (
          <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
            <span className="font-mono text-xs text-muted-foreground flex-shrink-0" style={{ fontFamily: 'var(--font-mono)' }}>
              {selected.code}
            </span>
            <span className="truncate">{selected.name}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">Seleccionar ítem...</span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>

      {open && (
        <div
          className="absolute z-50 left-0 right-0 mt-1 rounded-xl bg-white shadow-lg overflow-hidden"
          style={{ border: '1px solid var(--border)', top: '100%' }}
        >
          {/* Search input */}
          <div className="px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
              <input
                ref={inputRef}
                className="flex-1 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
                placeholder="Buscar por nombre o código..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* List */}
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Sin resultados</p>
            ) : (
              filtered.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="w-full text-left px-3 py-2.5 flex items-center gap-3 text-sm hover:bg-muted/50 transition-colors"
                  onClick={() => handleSelect(item.id)}
                >
                  <span
                    className="font-mono text-xs flex-shrink-0 px-1.5 py-0.5 rounded"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      background: 'oklch(0.94 0.01 253)',
                      color: 'oklch(0.44 0.12 253)',
                    }}
                  >
                    {item.code}
                  </span>
                  <span className="truncate flex-1">{item.name}</span>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{item.unit}</span>
                  {value === item.id && <Check className="h-3.5 w-3.5 flex-shrink-0" style={{ color: 'oklch(0.44 0.12 253)' }} />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function NuevaSolicitudSheet({ items, onCreated }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [practice_name, setPracticeName] = useState('')
  const [class_group, setClassGroup] = useState('')
  const [notes, setNotes] = useState('')
  const [solicitudItems, setSolicitudItems] = useState<SolicitudItem[]>([{ item_id: '', quantity_requested: '' }])
  const [guideFile, setGuideFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const addItem = () => setSolicitudItems(p => [...p, { item_id: '', quantity_requested: '' }])
  const removeItem = (idx: number) => setSolicitudItems(p => p.filter((_, i) => i !== idx))
  const updateItem = (idx: number, key: keyof SolicitudItem, val: string) =>
    setSolicitudItems(p => p.map((it, i) => i === idx ? { ...it, [key]: val } : it))

  const reset = () => {
    setPracticeName(''); setClassGroup(''); setNotes('')
    setSolicitudItems([{ item_id: '', quantity_requested: '' }])
    setGuideFile(null)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const valid = solicitudItems.filter(i => i.item_id && i.quantity_requested)
    if (valid.length === 0) { setError('Agrega al menos un ítem con cantidad'); return }

    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('No hay sesión activa'); setLoading(false); return }

    const { data: req, error: reqErr } = await supabase.from('requests').insert({
      teacher_id: user.id,
      practice_name: practice_name || null,
      class_group: class_group || null,
      notes: notes || null,
      status: 'pendiente',
    }).select('id').single()

    if (reqErr) { setError(reqErr.message); setLoading(false); return }

    const { error: itemsErr } = await supabase.from('request_items').insert(
      valid.map(i => ({
        request_id: req.id,
        item_id: i.item_id,
        quantity_requested: parseFloat(i.quantity_requested),
      }))
    )

    if (itemsErr) { setError(itemsErr.message); setLoading(false); return }

    // Upload practice guide if provided
    if (guideFile) {
      const fd = new FormData()
      fd.append('file', guideFile)
      fd.append('requestId', req.id)
      await fetch('/api/practice-guide', { method: 'POST', body: fd })
    }

    setLoading(false)
    setOpen(false)
    reset()
    onCreated()
  }

  return (
    <>
      <Button size="sm" className="h-9 gap-2 text-xs font-medium" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" />
        Nueva solicitud
      </Button>

      <Sheet open={open} onOpenChange={v => { setOpen(v); if (!v) reset() }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <div className="px-6 pb-8">

            {/* Header */}
            <SheetHeader className="mb-8">
              <div className="flex items-center gap-2 mb-1">
                <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
                <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
                  Nueva solicitud
                </span>
                <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
              </div>
              <SheetTitle className="text-3xl leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                Solicitud de materiales
              </SheetTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Completa los datos de la práctica y los materiales necesarios.
              </p>
            </SheetHeader>

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Sección — Datos de la práctica */}
              <div className="rounded-xl p-5 space-y-4" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                  Datos de la práctica
                </p>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Nombre de práctica</Label>
                  <Input
                    className="h-11 text-sm bg-white"
                    value={practice_name}
                    onChange={e => setPracticeName(e.target.value)}
                    placeholder="Ej. Titulación ácido-base"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Grupo / Curso</Label>
                  <Input
                    className="h-11 text-sm bg-white"
                    value={class_group}
                    onChange={e => setClassGroup(e.target.value)}
                    placeholder="Ej. 10A, 3B"
                  />
                </div>
              </div>

              {/* Sección — Guía de práctica */}
              <div className="rounded-xl p-5 space-y-3" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                  Guía de práctica <span className="normal-case font-normal">(opcional)</span>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={e => setGuideFile(e.target.files?.[0] ?? null)}
                />
                {guideFile ? (
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg"
                    style={{ background: 'oklch(0.94 0.025 264)', border: '1px solid oklch(0.80 0.06 264)' }}>
                    <FileText className="h-4 w-4 flex-shrink-0" style={{ color: 'oklch(0.44 0.12 253)' }} />
                    <span className="text-sm flex-1 truncate font-medium" style={{ color: 'oklch(0.30 0.12 253)' }}>
                      {guideFile.name}
                    </span>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {(guideFile.size / 1024 / 1024).toFixed(1)} MB
                    </span>
                    <button
                      type="button"
                      className="flex-shrink-0 p-0.5 rounded transition-colors hover:bg-red-100"
                      onClick={() => { setGuideFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}
                    >
                      <X className="h-3.5 w-3.5" style={{ color: 'oklch(0.565 0.24 27)' }} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-lg border-2 border-dashed text-sm font-medium transition-colors"
                    style={{
                      borderColor: 'oklch(0.78 0.06 253)',
                      color: 'oklch(0.55 0.08 253)',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'oklch(0.60 0.10 253)'; e.currentTarget.style.background = 'oklch(0.96 0.01 253)' }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'oklch(0.78 0.06 253)'; e.currentTarget.style.background = 'transparent' }}
                  >
                    <FileUp className="h-4 w-4" />
                    Adjuntar guía (PDF, imagen — máx. 10 MB)
                  </button>
                )}
              </div>

              {/* Sección — Materiales */}
              <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                <div
                  className="flex items-center justify-between px-5 py-3.5"
                  style={{ background: 'oklch(0.97 0.008 253)', borderBottom: '1px solid var(--border)' }}
                >
                  <div className="flex items-center gap-2">
                    <Package className="h-3.5 w-3.5 text-muted-foreground" />
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                      Materiales *
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1 bg-white"
                    onClick={addItem}>
                    <Plus className="h-3 w-3" />Agregar
                  </Button>
                </div>

                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {solicitudItems.map((si, idx) => {
                    const sel = items.find(i => i.id === si.item_id)
                    return (
                      <div key={idx} className="px-5 py-4 space-y-3">
                        <div className="flex items-start gap-3">
                          {/* Item number */}
                          <div
                            className="flex-shrink-0 h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-bold mt-3"
                            style={{ background: 'oklch(0.93 0.04 253)', color: 'oklch(0.44 0.12 253)' }}
                          >
                            {idx + 1}
                          </div>

                          <div className="flex-1 min-w-0 space-y-3">
                            {/* Item selector */}
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                                Ítem
                              </p>
                              <ItemCombobox
                                items={items}
                                value={si.item_id}
                                onChange={v => updateItem(idx, 'item_id', v)}
                              />
                            </div>

                            {/* Quantity */}
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                                {sel?.unit ? `Cantidad (${sel.unit})` : 'Cantidad'}
                              </p>
                              <Input
                                className="h-11 text-sm text-right bg-white"
                                type="number" min="0.01" step="any"
                                value={si.quantity_requested}
                                onChange={e => updateItem(idx, 'quantity_requested', e.target.value)}
                                placeholder="0"
                              />
                            </div>
                          </div>

                          {/* Delete button */}
                          {solicitudItems.length > 1 && (
                            <button
                              type="button"
                              className="flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center transition-colors mt-7"
                              style={{ color: 'oklch(0.65 0.04 253)' }}
                              onMouseEnter={e => (e.currentTarget.style.cssText += ';background:oklch(0.97 0.025 27);color:oklch(0.565 0.24 27)')}
                              onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'oklch(0.65 0.04 253)' }}
                              onClick={() => removeItem(idx)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Sección — Notas */}
              <div className="rounded-xl p-5 space-y-3" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                  Notas adicionales
                </p>
                <Textarea
                  className="text-sm resize-none bg-white"
                  rows={3}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Instrucciones especiales, observaciones..."
                />
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive/10 px-4 py-3 rounded-xl">{error}</p>
              )}

              {/* Botones */}
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1 h-11 text-sm"
                  onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" className="flex-1 h-11 text-sm font-semibold" disabled={loading}>
                  {loading
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Enviando...</>
                    : 'Enviar solicitud'
                  }
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
