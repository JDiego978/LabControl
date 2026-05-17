'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
  Building2, Plus, RefreshCw, ShieldOff, ShieldCheck,
  CalendarClock, Loader2, FlaskConical, LogOut, Pencil, Trash2, Eye, EyeOff,
  Users, UserPlus, RotateCcw,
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

interface TenantUser {
  id: string
  full_name: string
  email: string | null
  role: 'encargado' | 'auxiliar' | 'profesor'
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
const ROLE_LABELS: Record<string, string> = { encargado: 'Encargado', auxiliar: 'Auxiliar', profesor: 'Profesor' }

// ─── Componente principal ─────────────────────────────────────────────────────

export default function AdminPage() {
  const router = useRouter()
  const [authorized, setAuthorized] = useState<boolean | null>(null)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Login admin
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginSubmitting, setLoginSubmitting] = useState(false)
  const [showLoginPw, setShowLoginPw] = useState(false)

  useEffect(() => {
    createClient().auth.getSession().then(({ data: { session } }) => {
      setAuthorized(!!session)
    })
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoginError(null)
    setLoginSubmitting(true)
    const { error } = await createClient().auth.signInWithPassword({ email: loginEmail, password: loginPassword })
    if (error) {
      setLoginError('Correo o contraseña incorrectos')
      setLoginSubmitting(false)
      return
    }
    setAuthorized(true)
    setLoginSubmitting(false)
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
  const [renewReset, setRenewReset] = useState(false)

  // Dialog editar tenant
  const [editTarget, setEditTarget] = useState<Tenant | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Dialog eliminar tenant
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)

  // Dialog usuarios
  const [usersTarget, setUsersTarget] = useState<Tenant | null>(null)
  const [users, setUsers] = useState<TenantUser[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [openNewUser, setOpenNewUser] = useState(false)
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPassword, setNewUserPassword] = useState('')
  const [newUserRole, setNewUserRole] = useState<'encargado' | 'auxiliar' | 'profesor'>('profesor')
  const [newUserSubmitting, setNewUserSubmitting] = useState(false)
  const [newUserError, setNewUserError] = useState<string | null>(null)
  const [showNewUserPw, setShowNewUserPw] = useState(false)
  const [deleteUserTarget, setDeleteUserTarget] = useState<TenantUser | null>(null)
  const [deleteUserSubmitting, setDeleteUserSubmitting] = useState(false)

  const loadTenants = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/tenants')
    if (res.ok) setTenants(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { if (authorized) loadTenants() }, [authorized, loadTenants])

  async function loadUsers(tenant: Tenant) {
    setUsersTarget(tenant)
    setUsersLoading(true)
    setUsers([])
    const res = await fetch(`/api/admin/users?tenant_id=${tenant.id}`)
    if (res.ok) setUsers(await res.json())
    setUsersLoading(false)
  }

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
        id: editTarget.id, action: 'edit',
        name: editName, slug: editSlug,
        contact_email: editEmail || null, notes: editNotes || null,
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

  async function createUser() {
    if (!usersTarget) return
    if (!newUserName || !newUserEmail || !newUserPassword) { setNewUserError('Nombre, email y contraseña son requeridos'); return }
    setNewUserSubmitting(true); setNewUserError(null)
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenant_id: usersTarget.id,
        full_name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole,
      }),
    })
    if (!res.ok) {
      const d = await res.json(); setNewUserError(d.error); setNewUserSubmitting(false); return
    }
    setOpenNewUser(false)
    setNewUserName(''); setNewUserEmail(''); setNewUserPassword(''); setNewUserRole('profesor')
    setNewUserSubmitting(false)
    await loadUsers(usersTarget)
  }

  async function deleteUser() {
    if (!deleteUserTarget || !usersTarget) return
    setDeleteUserSubmitting(true)
    await fetch('/api/admin/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: deleteUserTarget.id }),
    })
    setDeleteUserTarget(null); setDeleteUserSubmitting(false)
    await loadUsers(usersTarget)
  }

  async function handleLogout() {
    await createClient().auth.signOut()
    router.push('/login')
  }

  // ── Guardas ────────────────────────────────────────────────────────────────

  if (authorized === null) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F6F9' }}>
        <Loader2 className="animate-spin" style={{ color: '#1565A8' }} />
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F6F9' }}>
        <div className="w-full max-w-sm rounded-2xl border p-8" style={{ background: 'white', borderColor: '#E2E8F0', boxShadow: '0 4px 24px rgba(21,101,168,0.10)' }}>
          <div className="flex flex-col items-center mb-6">
            <FlaskConical size={32} style={{ color: '#1565A8' }} className="mb-3" />
            <h1 className="font-bold text-xl" style={{ color: '#1A1A2E' }}>Panel de Administración</h1>
            <p className="text-sm mt-1 text-center" style={{ color: '#6E7890' }}>Inicia sesión para continuar</p>
          </div>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium" style={{ color: '#1A1A2E' }}>Correo electrónico</label>
              <input
                type="email"
                value={loginEmail}
                onChange={e => { setLoginEmail(e.target.value); setLoginError(null) }}
                placeholder="tu@correo.com"
                autoFocus
                required
                className="w-full rounded-lg border px-4 py-2.5 text-sm outline-none"
                style={{ borderColor: '#E2E8F0' }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium" style={{ color: '#1A1A2E' }}>Contraseña</label>
              <div className="relative">
                <input
                  type={showLoginPw ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={e => { setLoginPassword(e.target.value); setLoginError(null) }}
                  placeholder="Tu contraseña"
                  required
                  className="w-full rounded-lg border px-4 py-2.5 text-sm outline-none pr-10"
                  style={{ borderColor: loginError ? '#B41E1E' : '#E2E8F0' }}
                />
                <button type="button" onClick={() => setShowLoginPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showLoginPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            {loginError && <p className="text-xs" style={{ color: '#B41E1E' }}>{loginError}</p>}
            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full rounded-lg py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 flex items-center justify-center gap-2"
              style={{ background: '#1565A8', color: 'white' }}
            >
              {loginSubmitting && <Loader2 size={14} className="animate-spin" />}
              Entrar
            </button>
          </form>
        </div>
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
          <button onClick={handleLogout} className="flex items-center gap-1.5 text-sm text-blue-200 hover:text-white transition-colors">
            <LogOut size={15} /> Salir
          </button>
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
                      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs" style={{ color: '#6E7890' }}>
                        <div><span className="font-medium">Slug:</span> {t.slug}</div>
                        <div><span className="font-medium">Email:</span> {t.contact_email ?? '—'}</div>
                        {t.trial_ends_at && <div><span className="font-medium">Trial hasta:</span> {formatDate(t.trial_ends_at)}</div>}
                        {t.subscription_expires_at && <div><span className="font-medium">Suscripción hasta:</span> {formatDate(t.subscription_expires_at)}</div>}
                      </div>
                      {t.notes && <p className="mt-2 text-xs italic" style={{ color: '#9CA3AF' }}>{t.notes}</p>}
                    </div>

                    {/* Acciones */}
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button size="sm" variant="outline"
                        onClick={() => { setRenewTarget(t); setRenewMonths('12'); setRenewReset(false) }}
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

                      <Button size="sm" variant="outline"
                        onClick={() => loadUsers(t)}
                        disabled={!!actionLoading} className="text-xs">
                        <Users size={13} className="mr-1" /> Usuarios
                      </Button>

                      <Button size="sm" variant="outline"
                        onClick={() => openEdit(t)}
                        disabled={!!actionLoading} className="text-xs">
                        <Pencil size={13} className="mr-1" /> Editar
                      </Button>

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
              <div className="grid gap-1.5">
                <Label>Meses a renovar</Label>
                <Select value={renewMonths} onValueChange={v => v && setRenewMonths(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS_OPTIONS.map(m => <SelectItem key={m} value={m}>{m} {parseInt(m) === 1 ? 'mes' : 'meses'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Opción reiniciar contador */}
              <label className="flex items-start gap-3 cursor-pointer rounded-lg border p-3"
                style={{ borderColor: renewReset ? '#1565A8' : '#E2E8F0', background: renewReset ? '#DAEAF7' : 'transparent' }}>
                <input
                  type="checkbox"
                  checked={renewReset}
                  onChange={e => setRenewReset(e.target.checked)}
                  className="mt-0.5 accent-blue-700"
                />
                <div>
                  <div className="text-sm font-medium flex items-center gap-1.5" style={{ color: '#1A1A2E' }}>
                    <RotateCcw size={13} style={{ color: '#1565A8' }} />
                    Reiniciar contador desde hoy
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: '#6E7890' }}>
                    Ignora la fecha de vencimiento actual. Útil para pruebas o correcciones.
                    {!renewReset && renewTarget.subscription_expires_at && (
                      <span> Sin marcar, los meses se suman al {formatDate(renewTarget.subscription_expires_at)}.</span>
                    )}
                  </p>
                </div>
              </label>

              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setRenewTarget(null)}>Cancelar</Button>
                <Button
                  onClick={() => doAction(renewTarget.id, renewReset ? 'renew_reset' : 'renew', parseInt(renewMonths))}
                  disabled={!!actionLoading}
                  style={{ background: '#1565A8', color: 'white' }}>
                  {actionLoading === renewTarget.id + (renewReset ? 'renew_reset' : 'renew')
                    ? <Loader2 size={14} className="animate-spin mr-1" />
                    : <CalendarClock size={14} className="mr-1" />}
                  Confirmar renovación
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Eliminar tenant ── */}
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
              <Input value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} placeholder={deleteTarget.name} />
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

      {/* ── Dialog: Usuarios del tenant ── */}
      <Dialog open={!!usersTarget} onOpenChange={v => { if (!v) { setUsersTarget(null); setOpenNewUser(false) } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users size={16} />
              Usuarios — {usersTarget?.name}
            </DialogTitle>
          </DialogHeader>

          {!openNewUser ? (
            <div className="grid gap-4 mt-2">
              {/* Lista de usuarios */}
              {usersLoading ? (
                <div className="flex justify-center py-6"><Loader2 className="animate-spin" style={{ color: '#1565A8' }} /></div>
              ) : users.length === 0 ? (
                <div className="text-center py-6" style={{ color: '#6E7890' }}>
                  <Users size={28} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No hay usuarios en este colegio aún.</p>
                </div>
              ) : (
                <div className="grid gap-2 max-h-64 overflow-y-auto">
                  {users.map(u => (
                    <div key={u.id} className="flex items-center justify-between rounded-lg border px-3 py-2"
                      style={{ borderColor: '#E2E8F0' }}>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: '#1A1A2E' }}>{u.full_name}</p>
                        <p className="text-xs truncate" style={{ color: '#6E7890' }}>{u.email ?? '—'}</p>
                        <span className="text-xs font-medium" style={{ color: '#1565A8' }}>{ROLE_LABELS[u.role]}</span>
                      </div>
                      <button
                        onClick={() => setDeleteUserTarget(u)}
                        className="ml-3 shrink-0 text-gray-300 hover:text-red-500 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Confirmar eliminar usuario */}
              {deleteUserTarget && (
                <div className="rounded-lg border p-3" style={{ background: '#FEF2F2', borderColor: '#FECACA' }}>
                  <p className="text-sm" style={{ color: '#991B1B' }}>
                    ¿Eliminar a <span className="font-semibold">{deleteUserTarget.full_name}</span>? Esta acción no se puede deshacer.
                  </p>
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" variant="outline" onClick={() => setDeleteUserTarget(null)}>Cancelar</Button>
                    <Button size="sm" onClick={deleteUser} disabled={deleteUserSubmitting}
                      style={{ background: '#B41E1E', color: 'white' }}>
                      {deleteUserSubmitting && <Loader2 size={12} className="animate-spin mr-1" />}
                      Eliminar
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button onClick={() => { setOpenNewUser(true); setNewUserError(null) }}
                  style={{ background: '#1565A8', color: 'white' }} size="sm">
                  <UserPlus size={14} className="mr-1" /> Agregar usuario
                </Button>
              </div>
            </div>
          ) : (
            /* Formulario nuevo usuario */
            <div className="grid gap-4 mt-2">
              <div className="grid gap-1.5">
                <Label>Nombre completo</Label>
                <Input value={newUserName} onChange={e => setNewUserName(e.target.value)} placeholder="Carlos Pérez" />
              </div>
              <div className="grid gap-1.5">
                <Label>Correo electrónico</Label>
                <Input value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} type="email" placeholder="carlos@colegio.edu.co" />
              </div>
              <div className="grid gap-1.5">
                <Label>Contraseña temporal</Label>
                <div className="relative">
                  <Input
                    value={newUserPassword}
                    onChange={e => setNewUserPassword(e.target.value)}
                    type={showNewUserPw ? 'text' : 'password'}
                    placeholder="Mínimo 6 caracteres"
                    className="pr-10"
                  />
                  <button type="button" onClick={() => setShowNewUserPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showNewUserPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label>Rol</Label>
                <Select value={newUserRole} onValueChange={v => v && setNewUserRole(v as typeof newUserRole)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="encargado">Encargado — acceso total</SelectItem>
                    <SelectItem value="auxiliar">Auxiliar — inventario y entregas</SelectItem>
                    <SelectItem value="profesor">Profesor — solo solicitudes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newUserError && <p className="text-sm" style={{ color: '#B41E1E' }}>{newUserError}</p>}
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setOpenNewUser(false)}>Volver</Button>
                <Button onClick={createUser} disabled={newUserSubmitting} style={{ background: '#1565A8', color: 'white' }}>
                  {newUserSubmitting && <Loader2 size={14} className="animate-spin mr-1" />}
                  Crear usuario
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
