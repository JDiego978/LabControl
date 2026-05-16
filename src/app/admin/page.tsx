'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
  Building2, Plus, RefreshCw, ShieldOff, ShieldCheck,
  CalendarClock, Loader2, FlaskConical, LogOut, Pencil, Trash2, KeyRound, CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Tenant {
  id: string
  name: string
  slug: string
  status: 'trial' | 'active' | 'grace' | 'suspended'
  trial_ends_at: string | null
  subscription_expires_at: string | null
  contact_email: string | null
  notes: string | null
  created_at: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function statusConfig(t: Tenant) {
  if (t.status === 'suspended')
    return { label: 'Suspendido', color: '#B41E1E', bg: '#FEE2E2', dot: '#DC2626' }
  if (t.status === 'trial') {
    const days = daysUntil(t.trial_ends_at)
    if (days === null || days < 0) return { label: 'Trial vencido', color: '#B45309', bg: '#FEF3C7', dot: '#D97706' }
    if (days <= 7) return { label: `Trial — ${days}d`, color: '#B45309', bg: '#FEF3C7', dot: '#D97706' }
    return { label: `Trial — ${days}d`, color: '#1565A8', bg: '#DAEAF7', dot: '#1565A8' }
  }
  if (t.status === 'grace') {
    const days = daysUntil(t.subscription_expires_at)
    return { label: `Gracia — ${days ?? 0}d`, color: '#B45309', bg: '#FEF3C7', dot: '#D97706' }
  }
  const days = daysUntil(t.subscription_expires_at)
  if (days !== null && days <= 7) return { label: `Activo — ${days}d`, color: '#B45309', bg: '#FEF3C7', dot: '#D97706' }
  return { label: `Activo — ${days ?? '∞'}d`, color: '#166534', bg: '#DCFCE7', dot: '#16A34A' }
}

const MONTHS_OPTIONS = ['1','2','3','6','12','24']

// ─── Componente principal ─────────────────────────────────────────────────────

export default function AdminPage() {
  const router = useRouter()
  const [authorized, setAuthorized] = useState<boolean | null>(null)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Dialog cambiar contraseña admin
  const [openPin, setOpenPin] = useState(false)
  const [newPin, setNewPin] = useState('')
  const [newPinConfirm, setNewPinConfirm] = useState('')
  const [pinChangeError, setPinChangeError] = useState<string | null>(null)
  const [pinChangeSuccess, setPinChangeSuccess] = useState(false)

  function saveNewPin(e: React.FormEvent) {
    e.preventDefault()
    setPinChangeError(null)
    if (newPin.length < 6) { setPinChangeError('Mínimo 6 caracteres'); return }
    if (newPin !== newPinConfirm) { setPinChangeError('Las contraseñas no coinciden'); return }
    // Guardar en localStorage para persistencia entre sesiones del navegador
    localStorage.setItem('admin_pin_override', newPin)
    sessionStorage.setItem('admin_pin_ok', '1')
    setPinChangeSuccess(true)
    setNewPin(''); setNewPinConfirm('')
    setTimeout(() => { setOpenPin(false); setPinChangeSuccess(false) }, 1500)
  }

  // Dialog nuevo tenant
  const [openNew, setOpenNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newMode, setNewMode] = useState<'trial' | 'active'>('trial')
  const [newMonths, setNewMonths] = useState('3')
  const [newSubmitting, setNewSubmitting] = useState(false)
  const [newError, setNewError] = useState<string | null>(null)

  // Dialog renovar
  const [renewTarget, setRenewTarget] = useState<Tenant | null>(null)
  const [renewMonths, setRenewMonths] = useState('12')

  // Dialog editar
  const [editTarget, setEditTarget] = useState<Tenant | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Dialog eliminar
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)

  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)
  const [pinOk, setPinOk] = useState<boolean | null>(null)

  // Paso 1: verificar PIN en sessionStorage
  useEffect(() => {
    setPinOk(sessionStorage.getItem('admin_pin_ok') === '1')
  }, [])

  function submitPin(e: React.FormEvent) {
    e.preventDefault()
    const override = localStorage.getItem('admin_pin_override')
    const validPin = override ?? (process.env.NEXT_PUBLIC_ADMIN_PIN ?? 'labcontrol2026')
    if (pinInput === validPin) {
      sessionStorage.setItem('admin_pin_ok', '1')
      setPinOk(true)
      setPinError(false)
    } else {
      setPinError(true)
      setPinInput('')
    }
  }

  // Paso 2: verificar rol superadmin en Supabase
  useEffect(() => {
    if (!pinOk) return
    createClient().auth.getUser().then(({ data: { user } }) => {
      const role = (user?.app_metadata as Record<string, string> | undefined)?.role
      setAuthorized(role === 'superadmin')
    })
  }, [pinOk])

  const loadTenants = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/tenants')
    if (res.ok) setTenants(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { if (authorized) loadTenants() }, [authorized, loadTenants])

  async function doAction(id: string, action: string, months?: number) {
    setActionLoading(id + action)
    await fetch('/api/admin/tenants', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, months }),
    })
    await loadTenants()
    setActionLoading(null)
    setRenewTarget(null)
  }

  async function createTenant() {
    if (!newName || !newSlug) { setNewError('Nombre y slug son requeridos'); return }
    setNewSubmitting(true); setNewError(null)
    const res = await fetch('/api/admin/tenants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, slug: newSlug, contact_email: newEmail, mode: newMode, months: parseInt(newMonths) }),
    })
    if (!res.ok) {
      const d = await res.json(); setNewError(d.error); setNewSubmitting(false); return
    }
    setOpenNew(false); setNewName(''); setNewSlug(''); setNewEmail(''); setNewMode('trial'); setNewMonths('3')
    setNewSubmitting(false)
    await loadTenants()
  }

  function openEdit(t: Tenant) {
    setEditTarget(t)
    setEditName(t.name)
    setEditSlug(t.slug)
    setEditEmail(t.contact_email ?? '')
    setEditNotes(t.notes ?? '')
    setEditError(null)
  }

  async function savEdit() {
    if (!editTarget) return
    if (!editName || !editSlug) { setEditError('Nombre y slug son requeridos'); return }
    setEditSubmitting(true); setEditError(null)
    const res = await fetch('/api/admin/tenants', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editTarget.id,
        action: 'edit',
        name: editName,
        slug: editSlug,
        contact_email: editEmail || null,
        notes: editNotes || null,
      }),
    })
    if (!res.ok) {
      const d = await res.json(); setEditError(d.error); setEditSubmitting(false); return
    }
    setEditTarget(null); setEditSubmitting(false)
    await loadTenants()
  }

  async function deleteTenant() {
    if (!deleteTarget) return
    setDeleteSubmitting(true)
    await fetch('/api/admin/tenants', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: deleteTarget.id, action: 'delete' }),
    })
    setDeleteTarget(null); setDeleteConfirm(''); setDeleteSubmitting(false)
    await loadTenants()
  }

  async function handleLogout() {
    await createClient().auth.signOut()
    router.push('/login')
  }

  // ── Guardas ────────────────────────────────────────────────────────────────

  if (pinOk === null) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F6F9' }}>
        <Loader2 className="animate-spin" style={{ color: '#1565A8' }} />
      </div>
    )
  }

  if (!pinOk) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F6F9' }}>
        <div className="w-full max-w-sm rounded-2xl border p-8" style={{ background: 'white', borderColor: '#E2E8F0', boxShadow: '0 4px 24px rgba(21,101,168,0.10)' }}>
          <div className="flex flex-col items-center mb-6">
            <FlaskConical size={32} style={{ color: '#1565A8' }} className="mb-3" />
            <h1 className="font-bold text-xl" style={{ color: '#1A1A2E' }}>Panel de Administración</h1>
            <p className="text-sm mt-1 text-center" style={{ color: '#6E7890' }}>Ingresa la contraseña para continuar</p>
          </div>
          <form onSubmit={submitPin} className="flex flex-col gap-4">
            <input
              type="password"
              value={pinInput}
              onChange={e => { setPinInput(e.target.value); setPinError(false) }}
              placeholder="Contraseña"
              autoFocus
              className="w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:ring-2"
              style={{
                borderColor: pinError ? '#B41E1E' : '#E2E8F0',
                focusRingColor: '#1565A8',
              }}
            />
            {pinError && <p className="text-xs" style={{ color: '#B41E1E' }}>Contraseña incorrecta</p>}
            <button
              type="submit"
              className="w-full rounded-lg py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: '#1565A8', color: 'white' }}
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (authorized === null) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F6F9' }}>
        <Loader2 className="animate-spin" style={{ color: '#1565A8' }} />
      </div>
    )
  }
  if (authorized === false) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: '#F4F6F9' }}>
        <ShieldOff size={40} style={{ color: '#B41E1E' }} />
        <p className="font-semibold text-lg" style={{ color: '#1A1A2E' }}>Acceso restringido</p>
        <p className="text-sm" style={{ color: '#6E7890' }}>Esta sección es exclusiva del administrador del sistema.</p>
        <Button variant="outline" onClick={() => router.push('/dashboard')}>Volver al dashboard</Button>
      </div>
    )
  }

  // ── UI ─────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen" style={{ background: '#F4F6F9' }}>
      {/* Header */}
      <header style={{ background: '#1565A8', borderBottom: '3px solid #F5C300' }}>
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FlaskConical size={22} style={{ color: '#F5C300' }} />
            <span className="font-bold text-white text-lg tracking-wide">LabControl</span>
            <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ background: '#F5C300', color: '#0D4A82' }}>
              SUPERADMIN
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => { setOpenPin(true); setPinChangeError(null); setPinChangeSuccess(false) }}
              className="flex items-center gap-1.5 text-sm text-blue-200 hover:text-white transition-colors">
              <KeyRound size={15} /> Cambiar contraseña
            </button>
            <span className="text-blue-300">·</span>
            <button onClick={handleLogout} className="flex items-center gap-1.5 text-sm text-blue-200 hover:text-white transition-colors">
              <LogOut size={15} /> Salir
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#1A1A2E' }}>Panel de Colegios</h1>
            <p className="text-sm mt-0.5" style={{ color: '#6E7890' }}>
              Gestiona suscripciones, trials y acceso de cada institución
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadTenants} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </Button>
            <Button size="sm" onClick={() => setOpenNew(true)} style={{ background: '#1565A8', color: 'white' }}>
              <Plus size={14} className="mr-1" /> Nuevo colegio
            </Button>
          </div>
        </div>

        {/* Lista de tenants */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin" style={{ color: '#1565A8' }} />
          </div>
        ) : tenants.length === 0 ? (
          <div className="text-center py-20" style={{ color: '#6E7890' }}>
            <Building2 size={40} className="mx-auto mb-3 opacity-30" />
            <p>No hay colegios registrados aún.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {tenants.map(t => {
              const sc = statusConfig(t)
              const isBusy = (id: string) => actionLoading === t.id + id
              return (
                <div key={t.id} className="rounded-xl border p-5"
                  style={{ background: 'white', borderColor: '#E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Building2 size={16} style={{ color: '#1565A8', flexShrink: 0 }} />
                        <span className="font-bold text-base truncate" style={{ color: '#1A1A2E' }}>{t.name}</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                          style={{ background: sc.bg, color: sc.color }}>
                          <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: sc.dot }} />
                          {sc.label}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-xs" style={{ color: '#6E7890' }}>
                        <div><span className="font-medium">Slug:</span> {t.slug}</div>
                        <div><span className="font-medium">Email:</span> {t.contact_email ?? '—'}</div>
                        <div><span className="font-medium">Trial hasta:</span> {formatDate(t.trial_ends_at)}</div>
                        <div><span className="font-medium">Suscripción hasta:</span> {formatDate(t.subscription_expires_at)}</div>
                      </div>
                      {t.notes && <p className="mt-2 text-xs italic" style={{ color: '#9CA3AF' }}>{t.notes}</p>}
                    </div>

                    {/* Acciones */}
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button size="sm" variant="outline"
                        onClick={() => { setRenewTarget(t); setRenewMonths('12') }}
                        disabled={!!actionLoading} className="text-xs"
                        style={{ borderColor: '#1565A8', color: '#1565A8' }}>
                        <CalendarClock size={13} className="mr-1" /> Renovar
                      </Button>

                      <Button size="sm" variant="outline"
                        onClick={() => doAction(t.id, 'trial', 3)}
                        disabled={!!actionLoading} className="text-xs">
                        {isBusy('trial') ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} className="mr-1" />}
                        +3m trial
                      </Button>

                      {t.status === 'suspended' ? (
                        <Button size="sm" variant="outline"
                          onClick={() => doAction(t.id, 'reactivate')}
                          disabled={!!actionLoading} className="text-xs"
                          style={{ borderColor: '#166534', color: '#166534' }}>
                          {isBusy('reactivate') ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} className="mr-1" />}
                          Reactivar
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline"
                          onClick={() => doAction(t.id, 'suspend')}
                          disabled={!!actionLoading} className="text-xs"
                          style={{ borderColor: '#B45309', color: '#B45309' }}>
                          {isBusy('suspend') ? <Loader2 size={13} className="animate-spin" /> : <ShieldOff size={13} className="mr-1" />}
                          Suspender
                        </Button>
                      )}

                      {/* Editar */}
                      <Button size="sm" variant="outline"
                        onClick={() => openEdit(t)}
                        disabled={!!actionLoading} className="text-xs">
                        <Pencil size={13} className="mr-1" /> Editar
                      </Button>

                      {/* Eliminar */}
                      <Button size="sm" variant="outline"
                        onClick={() => { setDeleteTarget(t); setDeleteConfirm('') }}
                        disabled={!!actionLoading} className="text-xs"
                        style={{ borderColor: '#B41E1E', color: '#B41E1E' }}>
                        <Trash2 size={13} className="mr-1" /> Eliminar
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Dialog: Nuevo colegio ── */}
      <Dialog open={openNew} onOpenChange={setOpenNew}>
        <DialogContent>
          <DialogHeader><DialogTitle>Agregar nuevo colegio</DialogTitle></DialogHeader>
          <div className="grid gap-4 mt-2">
            <div className="grid gap-1.5">
              <Label>Nombre del colegio</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Colegio Americano de Cali" />
            </div>
            <div className="grid gap-1.5">
              <Label>Slug <span className="font-normal text-xs" style={{ color: '#9CA3AF' }}>(identificador único, solo letras y guiones)</span></Label>
              <Input value={newSlug} onChange={e => setNewSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))} placeholder="colegio-americano-cali" />
            </div>
            <div className="grid gap-1.5">
              <Label>Email de contacto del colegio</Label>
              <Input value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="admin@colegio.edu.co" type="email" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Tipo de inicio</Label>
                <Select value={newMode} onValueChange={v => v && setNewMode(v as 'trial' | 'active')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trial">Trial gratuito</SelectItem>
                    <SelectItem value="active">Suscripción paga</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Meses</Label>
                <Select value={newMonths} onValueChange={v => v && setNewMonths(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS_OPTIONS.map(m => <SelectItem key={m} value={m}>{m} {parseInt(m) === 1 ? 'mes' : 'meses'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {newError && <p className="text-sm" style={{ color: '#B41E1E' }}>{newError}</p>}
            <div className="flex gap-2 justify-end pt-1">
              <Button variant="outline" onClick={() => setOpenNew(false)}>Cancelar</Button>
              <Button onClick={createTenant} disabled={newSubmitting} style={{ background: '#1565A8', color: 'white' }}>
                {newSubmitting && <Loader2 size={14} className="animate-spin mr-1" />}
                Crear colegio
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Editar colegio ── */}
      <Dialog open={!!editTarget} onOpenChange={v => !v && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar colegio</DialogTitle></DialogHeader>
          {editTarget && (
            <div className="grid gap-4 mt-2">
              <div className="grid gap-1.5">
                <Label>Nombre del colegio</Label>
                <Input value={editName} onChange={e => setEditName(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>Slug <span className="font-normal text-xs" style={{ color: '#9CA3AF' }}>(identificador único)</span></Label>
                <Input value={editSlug} onChange={e => setEditSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
              </div>
              <div className="grid gap-1.5">
                <Label>Email de contacto del colegio</Label>
                <Input value={editEmail} onChange={e => setEditEmail(e.target.value)} type="email" />
              </div>
              <div className="grid gap-1.5">
                <Label>Notas internas</Label>
                <Input value={editNotes} onChange={e => setEditNotes(e.target.value)} placeholder="Ej: pagó por transferencia, contacto: Rector García" />
              </div>
              {editError && <p className="text-sm" style={{ color: '#B41E1E' }}>{editError}</p>}
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setEditTarget(null)}>Cancelar</Button>
                <Button onClick={savEdit} disabled={editSubmitting} style={{ background: '#1565A8', color: 'white' }}>
                  {editSubmitting && <Loader2 size={14} className="animate-spin mr-1" />}
                  Guardar cambios
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Renovar ── */}
      <Dialog open={!!renewTarget} onOpenChange={v => !v && setRenewTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Renovar suscripción</DialogTitle></DialogHeader>
          {renewTarget && (
            <div className="grid gap-4 mt-2">
              <p className="text-sm" style={{ color: '#6E7890' }}>
                Colegio: <span className="font-semibold" style={{ color: '#1A1A2E' }}>{renewTarget.name}</span>
              </p>
              <p className="text-xs" style={{ color: '#6E7890' }}>
                Si ya tiene suscripción vigente, los meses se suman a la fecha actual de vencimiento.
              </p>
              <div className="grid gap-1.5">
                <Label>Meses a renovar</Label>
                <Select value={renewMonths} onValueChange={v => v && setRenewMonths(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS_OPTIONS.map(m => <SelectItem key={m} value={m}>{m} {parseInt(m) === 1 ? 'mes' : 'meses'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setRenewTarget(null)}>Cancelar</Button>
                <Button onClick={() => doAction(renewTarget.id, 'renew', parseInt(renewMonths))}
                  disabled={!!actionLoading} style={{ background: '#1565A8', color: 'white' }}>
                  {actionLoading === renewTarget.id + 'renew'
                    ? <Loader2 size={14} className="animate-spin mr-1" />
                    : <CalendarClock size={14} className="mr-1" />}
                  Confirmar renovación
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Cambiar contraseña admin ── */}
      <Dialog open={openPin} onOpenChange={v => !v && setOpenPin(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Cambiar contraseña del panel</DialogTitle></DialogHeader>
          <form onSubmit={saveNewPin} className="grid gap-4 mt-2">
            <div className="grid gap-1.5">
              <Label>Nueva contraseña</Label>
              <Input type="password" value={newPin} onChange={e => setNewPin(e.target.value)}
                placeholder="Mínimo 6 caracteres" minLength={6} required />
            </div>
            <div className="grid gap-1.5">
              <Label>Confirmar contraseña</Label>
              <Input type="password" value={newPinConfirm} onChange={e => setNewPinConfirm(e.target.value)}
                placeholder="Repite la contraseña" required />
            </div>
            {pinChangeError && <p className="text-sm" style={{ color: '#B41E1E' }}>{pinChangeError}</p>}
            {pinChangeSuccess && (
              <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg" style={{ background: '#DCFCE7', color: '#166534' }}>
                <CheckCircle2 size={14} /> Contraseña actualizada
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setOpenPin(false)}>Cancelar</Button>
              <Button type="submit" style={{ background: '#1565A8', color: 'white' }}>Guardar</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Eliminar ── */}
      <Dialog open={!!deleteTarget} onOpenChange={v => !v && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Eliminar colegio</DialogTitle></DialogHeader>
          {deleteTarget && (
            <div className="grid gap-4 mt-2">
              <div className="rounded-lg p-3" style={{ background: '#FEE2E2', border: '1px solid #FECACA' }}>
                <p className="text-sm font-medium" style={{ color: '#991B1B' }}>
                  Esta acción es permanente. Se eliminarán todos los datos del colegio del sistema de suscripciones.
                </p>
              </div>
              <p className="text-sm" style={{ color: '#6E7890' }}>
                Para confirmar, escribe el nombre del colegio:{' '}
                <span className="font-semibold" style={{ color: '#1A1A2E' }}>{deleteTarget.name}</span>
              </p>
              <Input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder={deleteTarget.name}
              />
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
                <Button
                  onClick={deleteTenant}
                  disabled={deleteConfirm !== deleteTarget.name || deleteSubmitting}
                  style={{ background: '#B41E1E', color: 'white' }}>
                  {deleteSubmitting && <Loader2 size={14} className="animate-spin mr-1" />}
                  <Trash2 size={14} className="mr-1" /> Eliminar definitivamente
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
