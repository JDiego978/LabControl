'use client'

import { useState, useEffect, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Check, X, Eye, Clock, PackageCheck, Package } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { NuevaSolicitudSheet } from '@/components/solicitudes/nueva-solicitud-sheet'
import { DetalleSolicitudSheet } from '@/components/solicitudes/detalle-solicitud-sheet'

interface Request {
  id: string
  status: string
  practice_name: string | null
  class_group: string | null
  created_at: string
  teacher_id: string | null
  profiles: { full_name: string } | null
  request_items: { id: string }[]
}

interface ItemSimple { id: string; name: string; code: string; unit: string; active?: boolean }

const statusStyle: Record<string, { label: string; bg: string; text: string; border: string; icon: React.ElementType }> = {
  pendiente: { label: 'Pendiente', bg: 'oklch(0.97 0.025 90)',  text: 'oklch(0.55 0.18 90)',  border: 'oklch(0.85 0.12 90)',  icon: Clock },
  aprobado:  { label: 'Aprobado',  bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.75 0.07 253)', icon: Check },
  rechazado: { label: 'Rechazado', bg: 'oklch(0.97 0.025 27)',  text: 'oklch(0.51 0.22 27)',   border: 'oklch(0.82 0.08 27)',  icon: X },
  entregado: { label: 'Entregado', bg: 'oklch(0.96 0.03 145)',  text: 'oklch(0.38 0.15 145)',  border: 'oklch(0.80 0.08 145)', icon: PackageCheck },
  cancelado: { label: 'Cancelado', bg: 'oklch(0.95 0 0)',       text: 'oklch(0.45 0 0)',       border: 'oklch(0.80 0 0)',      icon: X },
}

function shortId(id: string) { return `#${id.slice(-4).toUpperCase()}` }
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function SolicitudesPage() {
  const [requests, setRequests] = useState<Request[]>([])
  const [items, setItems] = useState<ItemSimple[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const fetchData = useCallback(async (role: string | null, uid: string | null) => {
    const supabase = createClient()
    let query = supabase
      .from('requests')
      .select('id, status, practice_name, class_group, created_at, teacher_id, request_items(id)')
      .order('created_at', { ascending: false })
    if (role === 'profesor' && uid) query = query.eq('teacher_id', uid)
    const [{ data: reqs }, { data: its }] = await Promise.all([
      query,
      supabase.from('items').select('id, name, code, unit, active').order('code'),
    ])
    type RawRequest = Omit<Request, 'profiles'>
    const rawReqs: RawRequest[] = (reqs as unknown as RawRequest[]) ?? []
    // Fetch profiles for all unique teacher_ids separately to avoid RLS issues on joins
    const teacherIds = [...new Set(rawReqs.map(r => r.teacher_id).filter(Boolean))] as string[]
    let profileMap: Record<string, string> = {}
    if (teacherIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', teacherIds)
      profileMap = Object.fromEntries((profs ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]))
    }
    const requestsWithProfiles: Request[] = rawReqs.map(r => ({
      ...r,
      profiles: r.teacher_id && profileMap[r.teacher_id] ? { full_name: profileMap[r.teacher_id] } : null,
    }))
    setRequests(requestsWithProfiles)
    setItems(((its as unknown as ItemSimple[]) ?? []).filter(i => i.active !== false))
    setLoading(false)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setUserId(user.id)
      supabase.from('profiles').select('role').eq('id', user.id).single()
        .then(({ data }) => {
          const role = data?.role ?? null
          setUserRole(role)
          fetchData(role, user.id)
        })
    })
  }, [fetchData])

  const updateStatus = async (id: string, status: string) => {
    const supabase = createClient()
    await supabase.from('requests').update({ status }).eq('id', id)
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r))
  }

  const canApprove = userRole === 'encargado'
  const canDeliver = userRole === 'encargado' || userRole === 'auxiliar'
  const pendingCount = requests.filter(r => r.status === 'pendiente').length
  const filtered = statusFilter === 'all' ? requests : requests.filter(r => r.status === statusFilter)

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
            style={{ color: 'oklch(0.83 0.19 90)' }}>
            {loading ? '—' : userRole === 'profesor'
              ? `${requests.length} solicitud${requests.length !== 1 ? 'es' : ''} enviada${requests.length !== 1 ? 's' : ''}`
              : pendingCount > 0
                ? `${pendingCount} pendiente${pendingCount !== 1 ? 's' : ''} de aprobar`
                : 'Sin solicitudes pendientes'}
          </p>
          <h1 className="text-3xl font-bold text-foreground"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
            Solicitudes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Solicitudes de materiales para prácticas</p>
        </div>
        <NuevaSolicitudSheet items={items} onCreated={() => { fetchData(userRole, userId) }} />
      </div>

      {/* Filtros por estado */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'pendiente', 'aprobado', 'rechazado', 'entregado', 'cancelado'] as const).map(s => {
          const isAll = s === 'all'
          const active = statusFilter === s
          const st = isAll ? null : statusStyle[s]
          const count = isAll ? requests.length : requests.filter(r => r.status === s).length
          return (
            <button key={s} onClick={() => setStatusFilter(s)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border"
              style={active
                ? st
                  ? { background: st.bg, color: st.text, borderColor: st.border }
                  : { background: 'oklch(0.20 0.005 264)', color: 'white', borderColor: 'transparent' }
                : { background: 'transparent', color: 'var(--muted-foreground)', borderColor: 'var(--border)' }
              }>
              {!isAll && (() => { const Icon = statusStyle[s].icon; return <Icon className="h-3 w-3" /> })()}
              {isAll ? 'Todos' : statusStyle[s].label}
              <span className="ml-0.5 opacity-70">{count}</span>
            </button>
          )
        })}
      </div>

      {/* Tabla desktop */}
      <div className="hidden md:block bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.008 253)' }}>
                {['#', 'Fecha', 'Solicitante', 'Práctica', 'Grupo', 'Ítems', 'Estado', 'Acciones'].map(h => (
                  <th key={h} className="text-left text-[11px] font-semibold tracking-wider uppercase px-4 py-3"
                    style={{ color: 'var(--muted-foreground)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 rounded animate-pulse bg-muted" style={{ width: j === 3 ? '140px' : '60px' }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-14 text-muted-foreground text-sm">
                  {statusFilter === 'all' ? 'No hay solicitudes registradas aún.' : `No hay solicitudes ${statusStyle[statusFilter]?.label.toLowerCase()}.`}
                </td></tr>
              ) : filtered.map((req, i) => {
                const s = statusStyle[req.status] ?? statusStyle.pendiente
                const Icon = s.icon
                return (
                  <tr key={req.id} className="hover:bg-muted/30 transition-colors cursor-pointer"
                    style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none' }}
                    onClick={() => setSelectedId(req.id)}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-bold text-muted-foreground">{shortId(req.id)}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{formatDate(req.created_at)}</td>
                    <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">{req.profiles?.full_name ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-foreground max-w-[200px] truncate">{req.practice_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      {req.class_group
                        ? <span className="text-xs font-bold px-2 py-0.5 rounded-md"
                            style={{ background: 'oklch(0.94 0.012 264)', color: 'oklch(0.44 0.12 253)' }}>
                            {req.class_group}
                          </span>
                        : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-sm">
                        <Package className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-semibold">{req.request_items.length}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-xs font-medium gap-1"
                        style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                        <Icon className="h-3 w-3" />{s.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <div className="flex gap-1.5 items-center">
                        <Button variant="outline" size="sm" className="h-7 text-xs gap-1"
                          onClick={() => setSelectedId(req.id)}>
                          <Eye className="h-3 w-3" />Ver
                        </Button>
                        {canApprove && req.status === 'pendiente' && (
                          <>
                            <Button size="sm" className="h-7 text-xs gap-1"
                              style={{ background: 'oklch(0.38 0.15 145)', color: 'white' }}
                              onClick={() => updateStatus(req.id, 'aprobado')}>
                              <Check className="h-3 w-3" />Aprobar
                            </Button>
                            <Button variant="destructive" size="sm" className="h-7 text-xs gap-1"
                              onClick={() => updateStatus(req.id, 'rechazado')}>
                              <X className="h-3 w-3" />Rechazar
                            </Button>
                          </>
                        )}
                        {canDeliver && req.status === 'aprobado' && (
                          <Button size="sm" className="h-7 text-xs gap-1"
                            style={{ background: 'oklch(0.44 0.12 253)', color: 'white' }}
                            onClick={() => setSelectedId(req.id)}>
                            <PackageCheck className="h-3 w-3" />Entregar
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tarjetas mobile */}
      <div className="md:hidden space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="h-[3px] animate-pulse bg-muted" />
              <div className="p-4 space-y-3">
                <div className="h-4 rounded animate-pulse bg-muted w-40" />
                <div className="h-3 rounded animate-pulse bg-muted w-56" />
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <p className="text-center py-12 text-muted-foreground text-sm">
            {statusFilter === 'all' ? 'No hay solicitudes registradas aún.' : `No hay solicitudes ${statusStyle[statusFilter]?.label.toLowerCase()}.`}
          </p>
        ) : filtered.map((req, i) => {
          const s = statusStyle[req.status] ?? statusStyle.pendiente
          const Icon = s.icon
          return (
            <div key={req.id} className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
              style={{ borderColor: 'var(--border)', animationDelay: `${i * 50}ms`, opacity: 0 }}
              onClick={() => setSelectedId(req.id)}>
              <div className="h-[3px]" style={{ background: s.text }} />
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-mono text-xs font-bold text-muted-foreground">{shortId(req.id)}</span>
                      {req.class_group && (
                        <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                          style={{ background: 'oklch(0.94 0.012 264)', color: 'oklch(0.44 0.12 253)' }}>
                          {req.class_group}
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-foreground leading-tight">{req.practice_name ?? 'Sin nombre'}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {req.profiles?.full_name ?? '—'} · {formatDate(req.created_at)}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs font-medium gap-1 flex-shrink-0"
                    style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                    <Icon className="h-3 w-3" />{s.label}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Package className="h-3.5 w-3.5" />
                  <span><span className="font-semibold text-foreground">{req.request_items.length}</span> ítems</span>
                </div>
                <div className="flex gap-2 pt-1" onClick={e => e.stopPropagation()}>
                  <Button variant="outline" size="sm" className="h-8 text-xs gap-1 flex-1"
                    onClick={() => setSelectedId(req.id)}>
                    <Eye className="h-3 w-3" />Ver detalle
                  </Button>
                  {canApprove && req.status === 'pendiente' && (
                    <>
                      <Button size="sm" className="h-8 text-xs gap-1 flex-1"
                        style={{ background: 'oklch(0.38 0.15 145)', color: 'white' }}
                        onClick={() => updateStatus(req.id, 'aprobado')}>
                        <Check className="h-3 w-3" />Aprobar
                      </Button>
                      <Button variant="destructive" size="sm" className="h-8 text-xs px-3"
                        onClick={() => updateStatus(req.id, 'rechazado')}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  {canDeliver && req.status === 'aprobado' && (
                    <Button size="sm" className="h-8 text-xs gap-1 flex-1"
                      style={{ background: 'oklch(0.44 0.12 253)', color: 'white' }}
                      onClick={() => setSelectedId(req.id)}>
                      <PackageCheck className="h-3 w-3" />Entregar
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {!loading && (
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{filtered.length}</span>
          {statusFilter === 'all' ? ' solicitudes en total' : ` de ${requests.length} solicitudes`}
        </p>
      )}

      {/* Panel de detalle */}
      <DetalleSolicitudSheet
        requestId={selectedId}
        userRole={userRole}
        userId={userId}
        onClose={() => setSelectedId(null)}
        onStatusChange={() => { fetchData(userRole, userId) }}
      />
    </div>
  )
}
