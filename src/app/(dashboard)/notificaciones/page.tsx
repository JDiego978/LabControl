'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  ClipboardList, CheckCircle2, XCircle, Package2,
  ArrowUpCircle, ArrowDownCircle, RefreshCw, AlertCircle,
  Bell, Wifi,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

// ─── TIPOS ────────────────────────────────────────────────────────────────────

type EventKind =
  | 'nueva_solicitud'
  | 'solicitud_aprobada'
  | 'solicitud_rechazada'
  | 'solicitud_entregada'
  | 'kardex_entrada'
  | 'kardex_salida'
  | 'kardex_ajuste'
  | 'kardex_baja'

interface FeedItem {
  id: string
  kind: EventKind
  title: string
  body: string
  meta: string        // timestamp label
  created_at: string
  isNew?: boolean
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function relativeTime(dateStr: string): string {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000
  if (diff < 60) return 'Ahora mismo'
  if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `Hace ${Math.floor(diff / 3600)} h`
  const d = new Date(dateStr)
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

const kindConfig: Record<EventKind, {
  Icon: React.ElementType
  accent: string
  bg: string
  border: string
  label: string
}> = {
  nueva_solicitud:     { Icon: ClipboardList,   accent: 'oklch(0.37 0.265 264)', bg: 'oklch(0.95 0.025 264)', border: 'oklch(0.80 0.06 264)', label: 'Solicitud' },
  solicitud_aprobada:  { Icon: CheckCircle2,    accent: 'oklch(0.38 0.15 145)', bg: 'oklch(0.96 0.03 145)',  border: 'oklch(0.80 0.08 145)', label: 'Aprobada' },
  solicitud_rechazada: { Icon: XCircle,         accent: 'oklch(0.51 0.22 27)',  bg: 'oklch(0.97 0.025 27)',  border: 'oklch(0.80 0.08 27)',  label: 'Rechazada' },
  solicitud_entregada: { Icon: Package2,        accent: 'oklch(0.58 0.155 72)', bg: 'oklch(0.97 0.025 72)',  border: 'oklch(0.85 0.09 72)',  label: 'Entregada' },
  kardex_entrada:      { Icon: ArrowUpCircle,   accent: 'oklch(0.38 0.15 145)', bg: 'oklch(0.96 0.03 145)',  border: 'oklch(0.80 0.08 145)', label: 'Entrada' },
  kardex_salida:       { Icon: ArrowDownCircle, accent: 'oklch(0.37 0.265 264)', bg: 'oklch(0.95 0.025 264)', border: 'oklch(0.80 0.06 264)', label: 'Salida' },
  kardex_ajuste:       { Icon: RefreshCw,       accent: 'oklch(0.58 0.155 72)', bg: 'oklch(0.97 0.025 72)',  border: 'oklch(0.85 0.09 72)',  label: 'Ajuste' },
  kardex_baja:         { Icon: AlertCircle,     accent: 'oklch(0.51 0.22 27)',  bg: 'oklch(0.97 0.025 27)',  border: 'oklch(0.80 0.08 27)',  label: 'Baja' },
}

function kardexKind(movement_type: string): EventKind {
  const map: Record<string, EventKind> = {
    entrada: 'kardex_entrada',
    salida:  'kardex_salida',
    ajuste:  'kardex_ajuste',
    baja:    'kardex_baja',
  }
  return map[movement_type] ?? 'kardex_ajuste'
}

// ─── COMPONENTE FEED ITEM ────────────────────────────────────────────────────

function FeedCard({ item }: { item: FeedItem }) {
  const cfg = kindConfig[item.kind]
  const { Icon } = cfg
  return (
    <div
      className="flex gap-3.5 px-5 py-4 transition-colors hover:bg-muted/20 relative"
      style={{
        borderBottom: '1px solid var(--border)',
        background: item.isNew ? `color-mix(in oklch, ${cfg.bg} 40%, transparent)` : undefined,
      }}
    >
      {item.isNew && (
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-10 rounded-r-full"
          style={{ background: cfg.accent }}
        />
      )}
      <div
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl"
        style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
      >
        <Icon className="h-4 w-4" style={{ color: cfg.accent }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground leading-tight">{item.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{item.body}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
              style={{ background: cfg.bg, color: cfg.accent, border: `1px solid ${cfg.border}` }}
            >
              {cfg.label}
            </span>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground/70 mt-1.5">{item.meta}</p>
      </div>
    </div>
  )
}

// ─── PÁGINA PRINCIPAL ────────────────────────────────────────────────────────

export default function NotificacionesPage() {
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const newIds = useRef<Set<string>>(new Set())

  const prepend = useCallback((item: FeedItem) => {
    newIds.current.add(item.id)
    setFeed(prev => [{ ...item, isNew: true }, ...prev])
  }, [])

  // Carga histórica
  const loadHistory = useCallback(async (role: string | null, uid: string | null) => {
    const supabase = createClient()

    // Profesor: only their own requests (approved/rejected/delivered)
    if (role === 'profesor' && uid) {
      const { data: reqs } = await supabase
        .from('requests')
        .select('id, status, practice_name, class_group, created_at, teacher_id')
        .eq('teacher_id', uid)
        .in('status', ['aprobado', 'rechazado', 'entregado'])
        .order('created_at', { ascending: false })
        .limit(50)

      type ReqRow = { id: string; status: string; practice_name: string | null; class_group: string | null; created_at: string }
      const reqItems: FeedItem[] = ((reqs ?? []) as unknown as ReqRow[]).map((r) => {
        const name = r.practice_name ?? 'Sin nombre'
        const group = r.class_group ? ` · ${r.class_group}` : ''
        const statusKindMap: Record<string, EventKind> = {
          aprobado:  'solicitud_aprobada',
          rechazado: 'solicitud_rechazada',
          entregado: 'solicitud_entregada',
        }
        const kind: EventKind = statusKindMap[r.status] ?? 'solicitud_aprobada'
        return {
          id: r.id,
          kind,
          title: r.practice_name ? `"${name}"${group}` : 'Tu solicitud',
          body: `${kindConfig[kind].label} por el encargado`,
          meta: relativeTime(r.created_at),
          created_at: r.created_at,
        }
      })
      setFeed(reqItems)
      setLoading(false)
      return
    }

    // Encargado / Auxiliar: full feed
    const [{ data: reqs }, { data: movs }] = await Promise.all([
      supabase
        .from('requests')
        .select('id, status, practice_name, class_group, created_at, updated_at, teacher_id')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('kardex')
        .select('id, movement_type, quantity, reason, created_at, items(name, unit), profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(30),
    ])

    // Fetch profiles for request teachers separately
    type RawReq = { id: string; status: string; practice_name: string | null; class_group: string | null; created_at: string; teacher_id: string | null }
    const rawReqs: RawReq[] = (reqs as unknown as RawReq[]) ?? []
    const teacherIds = [...new Set(rawReqs.map(r => r.teacher_id).filter(Boolean))] as string[]
    let profileMap: Record<string, string> = {}
    if (teacherIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', teacherIds)
      profileMap = Object.fromEntries((profs ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]))
    }

    const reqItems: FeedItem[] = rawReqs.map((r) => {
      const name = r.practice_name ?? 'Sin nombre'
      const group = r.class_group ? ` · ${r.class_group}` : ''
      const teacher = r.teacher_id ? (profileMap[r.teacher_id] ?? 'Profesor') : 'Profesor'
      const statusKindMap: Record<string, EventKind> = {
        pendiente:  'nueva_solicitud',
        aprobado:   'solicitud_aprobada',
        rechazado:  'solicitud_rechazada',
        entregado:  'solicitud_entregada',
        cancelado:  'solicitud_rechazada',
      }
      const kind: EventKind = statusKindMap[r.status] ?? 'nueva_solicitud'
      return {
        id: r.id,
        kind,
        title: r.practice_name ? `"${name}"${group}` : `Solicitud de ${teacher}`,
        body: kind === 'nueva_solicitud'
          ? `Solicitud enviada por ${teacher}`
          : `${kindConfig[kind].label} por el encargado`,
        meta: relativeTime(r.created_at),
        created_at: r.created_at,
      }
    })

    type MovRow = { id: string; movement_type: string; quantity: number; reason: string; created_at: string; items: { name: string; unit: string } | null; profiles: { full_name: string } | null }
    const movItems: FeedItem[] = ((movs ?? []) as unknown as MovRow[]).map((m) => ({
      id: `kardex-${m.id}`,
      kind: kardexKind(m.movement_type),
      title: m.items?.name ?? 'Movimiento',
      body: `${m.quantity} ${m.items?.unit ?? ''} · ${m.reason}${m.profiles?.full_name ? ` · ${m.profiles.full_name}` : ''}`,
      meta: relativeTime(m.created_at),
      created_at: m.created_at,
    }))

    const combined = [...reqItems, ...movItems].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    setFeed(combined)
    setLoading(false)
  }, [])

  // Supabase Realtime
  useEffect(() => {
    const supabase = createClient()
    const channelName = `notificaciones-feed-${Math.random().toString(36).slice(2)}`
    let channelRef: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user || cancelled) return
      setUserId(user.id)
      supabase.from('profiles').select('role').eq('id', user.id).single().then(({ data }) => {
        if (cancelled) return
        const role = data?.role ?? null
        setUserRole(role)
        loadHistory(role, user.id)

        channelRef = supabase
          .channel(channelName)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'requests' }, async (payload) => {
            const r = payload.new as { id: string; status: string; practice_name: string | null; class_group: string | null; teacher_id: string; created_at: string }
            // For profesor, new requests are irrelevant — only status changes matter
            if (role === 'profesor') return
            const { data: prof } = await supabase.from('profiles').select('full_name').eq('id', r.teacher_id).single()
            const teacher = prof?.full_name ?? 'Profesor'
            const name = r.practice_name ?? 'Sin nombre'
            const group = r.class_group ? ` · ${r.class_group}` : ''
            prepend({
              id: r.id,
              kind: 'nueva_solicitud',
              title: r.practice_name ? `"${name}"${group}` : `Solicitud de ${teacher}`,
              body: `Nueva solicitud enviada por ${teacher}`,
              meta: 'Ahora mismo',
              created_at: r.created_at,
            })
          })
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'requests' }, async (payload) => {
            const r = payload.new as { id: string; status: string; practice_name: string | null; teacher_id: string; created_at: string }
            const prev = payload.old as { status: string }
            if (prev.status === r.status) return
            // Profesor only cares about status changes on their own requests
            if (role === 'profesor' && r.teacher_id !== user.id) return
            const statusKindMap: Record<string, EventKind> = {
              aprobado:  'solicitud_aprobada',
              rechazado: 'solicitud_rechazada',
              entregado: 'solicitud_entregada',
              cancelado: 'solicitud_rechazada',
            }
            const kind = statusKindMap[r.status]
            if (!kind) return
            const name = r.practice_name ?? 'Sin nombre'
            prepend({
              id: `${r.id}-${r.status}`,
              kind,
              title: r.practice_name ? `"${name}"` : 'Tu solicitud',
              body: role === 'profesor'
                ? `${kindConfig[kind].label} por el encargado`
                : `Estado cambiado a ${kindConfig[kind].label.toLowerCase()}`,
              meta: 'Ahora mismo',
              created_at: new Date().toISOString(),
            })
            setFeed(prev => prev.map(f =>
              f.id === r.id ? { ...f, kind, body: `Estado: ${kindConfig[kind].label.toLowerCase()}` } : f
            ))
          })
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'kardex' }, async (payload) => {
            if (role === 'profesor') return
            const m = payload.new as { id: string; movement_type: string; quantity: number; reason: string; item_id: string; user_id: string; created_at: string }
            const [{ data: item }, { data: prof }] = await Promise.all([
              supabase.from('items').select('name, unit').eq('id', m.item_id).single(),
              supabase.from('profiles').select('full_name').eq('id', m.user_id).single(),
            ])
            prepend({
              id: `kardex-${m.id}`,
              kind: kardexKind(m.movement_type),
              title: item?.name ?? 'Movimiento',
              body: `${m.quantity} ${item?.unit ?? ''} · ${m.reason}${prof?.full_name ? ` · ${prof.full_name}` : ''}`,
              meta: 'Ahora mismo',
              created_at: m.created_at,
            })
          })
          .subscribe((status) => {
            setConnected(status === 'SUBSCRIBED')
          })
      })
    })

    return () => {
      cancelled = true
      if (channelRef) supabase.removeChannel(channelRef)
    }
  }, [loadHistory, prepend])

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
            style={{ color: 'oklch(0.76 0.175 72)', fontFamily: 'var(--font-sans)' }}
          >
            Actividad reciente
          </p>
          <h1
            className="text-3xl font-bold text-foreground"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}
          >
            Notificaciones
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {userRole === 'profesor' ? 'Estado de tus solicitudes en tiempo real' : 'Solicitudes y movimientos en tiempo real'}
          </p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-medium"
            style={{ color: connected ? 'oklch(0.38 0.15 145)' : 'oklch(0.51 0.22 27)' }}>
            <Wifi className="h-3.5 w-3.5" />
            <span>{connected ? 'En vivo' : 'Conectando…'}</span>
          </div>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => loadHistory(userRole, userId)}>
            Actualizar
          </Button>
        </div>
      </div>

      {/* Feed */}
      <div className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>

        {/* Legend */}
        <div className="flex items-center gap-4 px-5 py-3 flex-wrap"
          style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.006 264)' }}>
          <span className="text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">Leyenda</span>
          {(['nueva_solicitud', 'solicitud_aprobada', 'solicitud_rechazada', 'solicitud_entregada', 'kardex_entrada', 'kardex_salida'] as EventKind[]).map(kind => {
            const cfg = kindConfig[kind]
            return (
              <div key={kind} className="flex items-center gap-1">
                <cfg.Icon className="h-3 w-3" style={{ color: cfg.accent }} />
                <span className="text-[10px] text-muted-foreground">{cfg.label}</span>
              </div>
            )
          })}
        </div>

        {loading ? (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3.5 px-5 py-4">
                <div className="h-9 w-9 rounded-xl animate-pulse bg-muted flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 rounded animate-pulse bg-muted w-48" />
                  <div className="h-3 rounded animate-pulse bg-muted w-72" />
                </div>
              </div>
            ))}
          </div>
        ) : feed.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: 'oklch(0.95 0.025 264)', border: '1px solid oklch(0.82 0.06 264)' }}>
              <Bell className="h-6 w-6" style={{ color: 'oklch(0.37 0.265 264)' }} />
            </div>
            <p className="text-sm font-semibold text-foreground">Sin actividad reciente</p>
            <p className="text-xs text-muted-foreground">Las solicitudes y movimientos aparecerán aquí en tiempo real</p>
          </div>
        ) : (
          <div>
            {feed.map(item => (
              <FeedCard key={item.id} item={item} />
            ))}
          </div>
        )}

        {!loading && feed.length > 0 && (
          <div className="px-5 py-3 text-center" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-xs text-muted-foreground">
              Mostrando los últimos <span className="font-semibold text-foreground">{feed.length}</span> eventos
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
