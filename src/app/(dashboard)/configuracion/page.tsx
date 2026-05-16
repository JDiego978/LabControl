'use client'

import { useState, useEffect, useCallback } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Users, MapPin, Truck, Plus, Trash2, Loader2, Pencil, Eye, EyeOff, KeyRound, CheckCircle2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

// ─── TIPOS ────────────────────────────────────────────────────────────────────

interface UserRow { id: string; email: string; full_name: string; role: string; created_at: string }
interface Location  { id: string; name: string; notes: string | null }
interface Supplier  { id: string; name: string; contact: string | null; email: string | null; phone: string | null }

// ─── ESTILOS DE ROL ───────────────────────────────────────────────────────────

const roleStyle: Record<string, { label: string; bg: string; text: string; border: string }> = {
  encargado: { label: 'Encargado', bg: 'oklch(0.95 0.025 264)', text: 'oklch(0.37 0.265 264)', border: 'oklch(0.78 0.08 264)' },
  profesor:  { label: 'Profesor',  bg: 'oklch(0.97 0.025 72)',  text: 'oklch(0.58 0.155 72)',  border: 'oklch(0.85 0.09 72)'  },
  auxiliar:  { label: 'Auxiliar',  bg: 'oklch(0.96 0.03 145)',  text: 'oklch(0.38 0.15 145)',  border: 'oklch(0.80 0.08 145)' },
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: USUARIOS
// ═══════════════════════════════════════════════════════════════════════════════

function TabUsuarios({ isEncargado }: { isEncargado: boolean }) {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState({ email: '', password: '', full_name: '', role: 'profesor' })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const fetchUsers = useCallback(async () => {
    const res = await fetch('/api/users')
    const data = await res.json()
    setUsers(Array.isArray(data) ? data : [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error ?? 'Error desconocido'); setSubmitting(false); return }
    setSubmitting(false)
    setOpen(false)
    setForm({ email: '', password: '', full_name: '', role: 'profesor' })
    fetchUsers()
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    setConfirmDeleteId(null)
    await fetch(`/api/users/${id}`, { method: 'DELETE' })
    setDeletingId(null)
    fetchUsers()
  }

  const handleRoleChange = async (id: string, role: string) => {
    await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    })
    setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? '—' : `${users.length} usuario${users.length !== 1 ? 's' : ''} registrados`}
        </p>
        <>
          {isEncargado && (
          <Button size="sm" className="h-9 gap-2 text-xs font-medium" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />Nuevo usuario
          </Button>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>Nuevo usuario</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 mt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Nombre completo *</Label>
                  <Input className="h-9 text-sm" value={form.full_name} onChange={e => set('full_name', e.target.value)} required placeholder="Prof. García" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Correo electrónico *</Label>
                  <Input className="h-9 text-sm" type="email" value={form.email} onChange={e => set('email', e.target.value)} required placeholder="usuario@colegio.edu.co" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Contraseña *</Label>
                  <div className="relative">
                    <Input className="h-9 text-sm pr-9" type={showPw ? 'text' : 'password'} value={form.password}
                      onChange={e => set('password', e.target.value)} required placeholder="Mínimo 8 caracteres" minLength={8} />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowPw(p => !p)}>
                      {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Rol *</Label>
                  <Select value={form.role} onValueChange={v => set('role', v ?? 'profesor')}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="encargado">Encargado</SelectItem>
                      <SelectItem value="profesor">Profesor</SelectItem>
                      <SelectItem value="auxiliar">Auxiliar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}
                <div className="flex gap-2 pt-1">
                  <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" className="flex-1 h-9 text-xs" disabled={submitting}>
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Crear usuario'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </>
      </div>

      <div className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.006 264)' }}>
              {['Nombre', 'Correo', 'Rol', ...(isEncargado ? ['Acciones'] : [])].map(h => (
                <th key={h} className="text-left text-[11px] font-semibold tracking-wider uppercase px-4 py-3"
                  style={{ color: 'var(--muted-foreground)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  {[140, 180, 80, 80].map((w, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 rounded animate-pulse bg-muted" style={{ width: w }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr><td colSpan={4} className="text-center py-12 text-muted-foreground text-sm">Sin usuarios</td></tr>
            ) : users.map((u, i) => {
              const rs = roleStyle[u.role] ?? roleStyle.profesor
              return (
                <tr key={u.id} className="hover:bg-muted/30 transition-colors"
                  style={{ borderBottom: i < users.length - 1 ? '1px solid var(--border)' : 'none' }}>
                  <td className="px-4 py-3 font-semibold text-foreground">{u.full_name}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3">
                    {isEncargado ? (
                    <Select value={u.role} onValueChange={v => handleRoleChange(u.id, v ?? u.role)}>
                      <SelectTrigger className="h-7 w-[120px] text-xs border-0 p-0 shadow-none bg-transparent focus:ring-0">
                        <Badge variant="outline" className="text-xs font-medium cursor-pointer"
                          style={{ background: rs.bg, color: rs.text, borderColor: rs.border }}>
                          {rs.label}
                        </Badge>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="encargado" className="text-xs">Encargado</SelectItem>
                        <SelectItem value="profesor" className="text-xs">Profesor</SelectItem>
                        <SelectItem value="auxiliar" className="text-xs">Auxiliar</SelectItem>
                      </SelectContent>
                    </Select>
                    ) : (
                      <Badge variant="outline" className="text-xs font-medium"
                        style={{ background: rs.bg, color: rs.text, borderColor: rs.border }}>
                        {rs.label}
                      </Badge>
                    )}
                  </td>
                  {isEncargado && (
                  <td className="px-4 py-3">
                    {confirmDeleteId === u.id ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground mr-1">¿Eliminar?</span>
                        <Button variant="destructive" size="sm" className="h-7 px-2 text-xs"
                          disabled={deletingId === u.id} onClick={() => handleDelete(u.id)}>
                          {deletingId === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Sí'}
                        </Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs"
                          onClick={() => setConfirmDeleteId(null)}>
                          No
                        </Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmDeleteId(u.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: UBICACIONES
// ═══════════════════════════════════════════════════════════════════════════════

function TabUbicaciones({ isEncargado }: { isEncargado: boolean }) {
  const [locations, setLocations] = useState<Location[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Location | null>(null)
  const [form, setForm] = useState({ name: '', notes: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetch_ = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.from('locations').select('id, name, notes').order('name')
    setLocations(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { fetch_() }, [fetch_])

  const openCreate = () => { setEditing(null); setForm({ name: '', notes: '' }); setError(null); setOpen(true) }
  const openEdit = (loc: Location) => { setEditing(loc); setForm({ name: loc.name, notes: loc.notes ?? '' }); setError(null); setOpen(true) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const supabase = createClient()
    const payload = { name: form.name, notes: form.notes || null }

    const { error: err } = editing
      ? await supabase.from('locations').update(payload).eq('id', editing.id)
      : await supabase.from('locations').insert(payload)

    if (err) { setError(err.message); setSubmitting(false); return }
    setSubmitting(false)
    setOpen(false)
    fetch_()
  }

  const handleDelete = async (id: string) => {
    const supabase = createClient()
    await supabase.from('locations').delete().eq('id', id)
    fetch_()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? '—' : `${locations.length} ubicaciones`}
        </p>
        <>
          {isEncargado && (
          <Button size="sm" className="h-9 gap-2 text-xs font-medium" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />Nueva ubicación
          </Button>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>
                  {editing ? 'Editar ubicación' : 'Nueva ubicación'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Nombre *</Label>
                  <Input className="h-9 text-sm" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="Armario A" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Notas</Label>
                  <Input className="h-9 text-sm" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Descripción opcional" />
                </div>
                {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" className="flex-1 h-9 text-xs" disabled={submitting}>
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : editing ? 'Guardar' : 'Crear'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </>
      </div>

      <div className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 rounded-lg animate-pulse bg-muted" />
            ))}
          </div>
        ) : locations.length === 0 ? (
          <p className="text-center py-12 text-muted-foreground text-sm">Sin ubicaciones registradas</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {locations.map(loc => (
              <div key={loc.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors">
                <div>
                  <p className="text-sm font-semibold text-foreground">{loc.name}</p>
                  {loc.notes && <p className="text-xs text-muted-foreground mt-0.5">{loc.notes}</p>}
                </div>
                {isEncargado && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => openEdit(loc)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(loc.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: PROVEEDORES
// ═══════════════════════════════════════════════════════════════════════════════

function TabProveedores({ isEncargado }: { isEncargado: boolean }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [form, setForm] = useState({ name: '', contact: '', email: '', phone: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const fetch_ = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.from('suppliers').select('id, name, contact, email, phone').order('name')
    setSuppliers(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { fetch_() }, [fetch_])

  const openCreate = () => { setEditing(null); setForm({ name: '', contact: '', email: '', phone: '' }); setError(null); setOpen(true) }
  const openEdit = (s: Supplier) => { setEditing(s); setForm({ name: s.name, contact: s.contact ?? '', email: s.email ?? '', phone: s.phone ?? '' }); setError(null); setOpen(true) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const supabase = createClient()
    const payload = { name: form.name, contact: form.contact || null, email: form.email || null, phone: form.phone || null }

    const { error: err } = editing
      ? await supabase.from('suppliers').update(payload).eq('id', editing.id)
      : await supabase.from('suppliers').insert(payload)

    if (err) { setError(err.message); setSubmitting(false); return }
    setSubmitting(false)
    setOpen(false)
    fetch_()
  }

  const handleDelete = async (id: string) => {
    const supabase = createClient()
    await supabase.from('suppliers').delete().eq('id', id)
    fetch_()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? '—' : `${suppliers.length} proveedores`}
        </p>
        <>
          {isEncargado && (
          <Button size="sm" className="h-9 gap-2 text-xs font-medium" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />Nuevo proveedor
          </Button>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>
                  {editing ? 'Editar proveedor' : 'Nuevo proveedor'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-3 mt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Nombre *</Label>
                  <Input className="h-9 text-sm" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Merck Colombia" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Contacto</Label>
                  <Input className="h-9 text-sm" value={form.contact} onChange={e => set('contact', e.target.value)} placeholder="Nombre del asesor" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Email</Label>
                  <Input className="h-9 text-sm" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="ventas@proveedor.com" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Teléfono</Label>
                  <Input className="h-9 text-sm" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+57 300 000 0000" />
                </div>
                {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}
                <div className="flex gap-2 pt-1">
                  <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" className="flex-1 h-9 text-xs" disabled={submitting}>
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : editing ? 'Guardar' : 'Crear'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </>
      </div>

      <div className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 rounded-lg animate-pulse bg-muted" />)}
          </div>
        ) : suppliers.length === 0 ? (
          <p className="text-center py-12 text-muted-foreground text-sm">Sin proveedores registrados</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {suppliers.map(s => (
              <div key={s.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors">
                <div>
                  <p className="text-sm font-semibold text-foreground">{s.name}</p>
                  <div className="flex gap-3 mt-0.5">
                    {s.contact && <span className="text-xs text-muted-foreground">{s.contact}</span>}
                    {s.email && <span className="text-xs text-muted-foreground">{s.email}</span>}
                    {s.phone && <span className="text-xs text-muted-foreground">{s.phone}</span>}
                  </div>
                </div>
                {isEncargado && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => openEdit(s)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(s.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: MI CUENTA
// ═══════════════════════════════════════════════════════════════════════════════

function TabMiCuenta() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(false)
    if (next.length < 8) { setError('La nueva contraseña debe tener al menos 8 caracteres'); return }
    if (next !== confirm) { setError('Las contraseñas no coinciden'); return }
    setSubmitting(true)
    const supabase = createClient()
    // Reautenticar con contraseña actual
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) { setError('No se pudo obtener el usuario'); setSubmitting(false); return }
    const { error: signInErr } = await supabase.auth.signInWithPassword({ email: user.email, password: current })
    if (signInErr) { setError('La contraseña actual es incorrecta'); setSubmitting(false); return }
    // Actualizar contraseña
    const { error: updateErr } = await supabase.auth.updateUser({ password: next })
    if (updateErr) { setError(updateErr.message); setSubmitting(false); return }
    setSuccess(true)
    setCurrent(''); setNext(''); setConfirm('')
    setSubmitting(false)
  }

  return (
    <div className="max-w-md space-y-6">
      <div className="bg-card rounded-xl border p-6" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 mb-5">
          <KeyRound className="h-4 w-4" style={{ color: 'oklch(0.44 0.12 253)' }} />
          <h3 className="font-semibold text-sm">Cambiar contraseña</h3>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Contraseña actual *</Label>
            <div className="relative">
              <Input className="h-9 text-sm pr-9" type={showCurrent ? 'text' : 'password'}
                value={current} onChange={e => setCurrent(e.target.value)} required placeholder="Tu contraseña actual" />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowCurrent(p => !p)}>
                {showCurrent ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Nueva contraseña *</Label>
            <div className="relative">
              <Input className="h-9 text-sm pr-9" type={showNext ? 'text' : 'password'}
                value={next} onChange={e => setNext(e.target.value)} required placeholder="Mínimo 8 caracteres" minLength={8} />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowNext(p => !p)}>
                {showNext ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Confirmar nueva contraseña *</Label>
            <Input className="h-9 text-sm" type="password"
              value={confirm} onChange={e => setConfirm(e.target.value)} required placeholder="Repite la nueva contraseña" />
          </div>
          {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}
          {success && (
            <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: '#DCFCE7', color: '#166534' }}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Contraseña actualizada correctamente
            </div>
          )}
          <Button type="submit" className="w-full h-9 text-xs" disabled={submitting}>
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Actualizar contraseña'}
          </Button>
        </form>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// PÁGINA PRINCIPAL
// ═══════════════════════════════════════════════════════════════════════════════

export default function ConfiguracionPage() {
  const [userRole, setUserRole] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) supabase.from('profiles').select('role').eq('id', user.id).single()
        .then(({ data }) => setUserRole(data?.role ?? null))
    })
  }, [])

  const isEncargado = userRole === 'encargado'

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
          style={{ color: 'oklch(0.76 0.175 72)', fontFamily: 'var(--font-sans)' }}>
          Administración del sistema
        </p>
        <h1 className="text-3xl font-bold text-foreground"
          style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
          Configuración
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Usuarios, ubicaciones, proveedores y cuenta</p>
      </div>

      <Tabs defaultValue="usuarios">
        <TabsList variant="line">
          <TabsTrigger value="usuarios" className="gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" />Usuarios
          </TabsTrigger>
          <TabsTrigger value="ubicaciones" className="gap-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5" />Ubicaciones
          </TabsTrigger>
          <TabsTrigger value="proveedores" className="gap-1.5 text-xs">
            <Truck className="h-3.5 w-3.5" />Proveedores
          </TabsTrigger>
          <TabsTrigger value="cuenta" className="gap-1.5 text-xs">
            <KeyRound className="h-3.5 w-3.5" />Mi cuenta
          </TabsTrigger>
        </TabsList>

        <TabsContent value="usuarios" className="mt-5">
          <TabUsuarios isEncargado={isEncargado} />
        </TabsContent>
        <TabsContent value="ubicaciones" className="mt-5">
          <TabUbicaciones isEncargado={isEncargado} />
        </TabsContent>
        <TabsContent value="proveedores" className="mt-5">
          <TabProveedores isEncargado={isEncargado} />
        </TabsContent>
        <TabsContent value="cuenta" className="mt-5">
          <TabMiCuenta />
        </TabsContent>
      </Tabs>
    </div>
  )
}
