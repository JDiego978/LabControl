import { FlaskConical, AlertTriangle, CalendarX2, ClipboardList, TrendingDown, TrendingUp, CheckCircle2, XCircle, Clock, Package2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/server'
import { VencimientosPanel } from '@/components/inventario/vencimientos-panel'

const movementStyle: Record<string, { bg: string; text: string; border: string }> = {
  entrada: { bg: 'oklch(0.96 0.03 145)', text: 'oklch(0.38 0.15 145)', border: 'oklch(0.80 0.08 145)' },
  salida:  { bg: 'oklch(0.95 0.025 264)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.78 0.08 264)' },
  ajuste:  { bg: 'oklch(0.97 0.025 90)',  text: 'oklch(0.55 0.155 72)',  border: 'oklch(0.82 0.10 72)'  },
  baja:    { bg: 'oklch(0.97 0.025 27)',  text: 'oklch(0.55 0.22 27)',   border: 'oklch(0.80 0.10 27)'  },
}

const movTypeLabel: Record<string, string> = {
  entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste', baja: 'Baja',
}

const statusStyle: Record<string, { label: string; bg: string; text: string; border: string }> = {
  pendiente: { label: 'Pendiente', bg: 'oklch(0.97 0.025 90)',  text: 'oklch(0.55 0.18 90)',  border: 'oklch(0.85 0.12 90)'  },
  aprobado:  { label: 'Aprobado',  bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.75 0.07 253)' },
  rechazado: { label: 'Rechazado', bg: 'oklch(0.97 0.025 27)',  text: 'oklch(0.51 0.22 27)',   border: 'oklch(0.82 0.08 27)'  },
  entregado: { label: 'Entregado', bg: 'oklch(0.96 0.03 145)',  text: 'oklch(0.38 0.15 145)',  border: 'oklch(0.80 0.08 145)' },
  cancelado: { label: 'Cancelado', bg: 'oklch(0.95 0 0)',       text: 'oklch(0.45 0 0)',       border: 'oklch(0.80 0 0)'      },
}

function formatRelativeDate(dateStr: string) {
  const date = new Date(dateStr)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const diff = Math.round((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
  const time = date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  if (diff === 0) return `Hoy ${time}`
  if (diff === 1) return `Ayer ${time}`
  return date.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' })
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const now = new Date()
  const in30 = new Date(now)
  in30.setDate(in30.getDate() + 30)

  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user!.id)
    .single()

  const isProfesor = profile?.role === 'profesor'

  // ── PROFESOR VIEW ──────────────────────────────────────────────────────────
  if (isProfesor) {
    type ReqRow = {
      id: string; status: string; practice_name: string | null
      class_group: string | null; created_at: string; request_items: { id: string }[]
    }
    const { data: myRequests } = await supabase
      .from('requests')
      .select('id, status, practice_name, class_group, created_at, request_items(id)')
      .eq('teacher_id', user!.id)
      .order('created_at', { ascending: false })
      .limit(10)

    const reqs = (myRequests ?? []) as unknown as ReqRow[]
    const total = reqs.length
    const pendientes = reqs.filter(r => r.status === 'pendiente').length
    const aprobadas = reqs.filter(r => r.status === 'aprobado' || r.status === 'entregado').length
    const rechazadas = reqs.filter(r => r.status === 'rechazado').length

    const profesorStats = [
      {
        title: 'Mis solicitudes',
        value: total.toString(),
        icon: ClipboardList,
        description: 'Total enviadas',
        accentColor: 'oklch(0.44 0.12 253)',
        lightBg: 'oklch(0.94 0.025 264)',
        iconColor: 'oklch(0.44 0.12 253)',
      },
      {
        title: 'Pendientes',
        value: pendientes.toString(),
        icon: Clock,
        description: 'Esperando aprobación',
        accentColor: 'oklch(0.70 0.17 90)',
        lightBg: 'oklch(0.97 0.025 90)',
        iconColor: 'oklch(0.70 0.17 90)',
      },
      {
        title: 'Aprobadas',
        value: aprobadas.toString(),
        icon: CheckCircle2,
        description: 'Aprobadas / entregadas',
        accentColor: 'oklch(0.38 0.15 145)',
        lightBg: 'oklch(0.96 0.03 145)',
        iconColor: 'oklch(0.38 0.15 145)',
      },
      {
        title: 'Rechazadas',
        value: rechazadas.toString(),
        icon: XCircle,
        description: 'No aprobadas',
        accentColor: 'oklch(0.565 0.24 27)',
        lightBg: 'oklch(0.97 0.025 27)',
        iconColor: 'oklch(0.565 0.24 27)',
      },
    ]

    return (
      <div className="space-y-7 animate-fade-in">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
              style={{ color: 'oklch(0.83 0.19 90)', fontFamily: 'var(--font-sans)' }}>
              Mis prácticas
            </p>
            <h1 className="text-3xl font-bold text-foreground"
              style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
              Dashboard
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Bienvenido, {profile?.full_name ?? 'Profesor'}
            </p>
          </div>
          <p className="text-xs text-muted-foreground pb-1">
            Hoy, {now.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {profesorStats.map((stat, i) => (
            <div
              key={stat.title}
              className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
              style={{ animationDelay: `${i * 75}ms`, opacity: 0, borderColor: 'var(--border)' }}
            >
              <div className="h-[3px] w-full" style={{ background: stat.accentColor }} />
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between mb-3 sm:mb-4">
                  <div className="p-2 sm:p-2.5 rounded-lg" style={{ background: stat.lightBg }}>
                    <stat.icon className="h-4 w-4" style={{ color: stat.iconColor }} />
                  </div>
                </div>
                <p className="text-3xl sm:text-4xl font-bold tabular leading-none mb-2"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)' }}>
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-foreground mb-0.5">{stat.title}</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground hidden sm:block">{stat.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Mis solicitudes recientes */}
        <div className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
          style={{ opacity: 0, animationDelay: '300ms', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 px-5 py-4"
            style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.008 253)' }}>
            <ClipboardList className="h-4 w-4" style={{ color: 'oklch(0.44 0.12 253)' }} />
            <h2 className="font-semibold text-sm text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
              Mis solicitudes recientes
            </h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {reqs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-10">
                No has enviado solicitudes aún. Ve a <strong>Solicitudes</strong> para crear una.
              </p>
            ) : reqs.slice(0, 6).map(req => {
              const s = statusStyle[req.status] ?? statusStyle.pendiente
              return (
                <div key={req.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/20 transition-colors">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {req.practice_name ?? 'Sin nombre'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {req.class_group ? `${req.class_group} · ` : ''}{formatRelativeDate(req.created_at)} · {req.request_items.length} ítem{req.request_items.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs font-medium flex-shrink-0"
                    style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                    {s.label}
                  </Badge>
                </div>
              )
            })}
          </div>
          {reqs.length > 6 && (
            <div className="px-5 py-3 text-center" style={{ borderTop: '1px solid var(--border)' }}>
              <p className="text-xs text-muted-foreground">
                Mostrando 6 de <span className="font-semibold text-foreground">{reqs.length}</span> solicitudes —
                ve a <strong>Solicitudes</strong> para ver todas
              </p>
            </div>
          )}
        </div>

        {/* Banner guía */}
        {pendientes === 0 && aprobadas === 0 && total === 0 && (
          <div className="rounded-xl p-6 flex items-start gap-4 animate-fade-slide-up"
            style={{ opacity: 0, animationDelay: '375ms', background: 'oklch(0.94 0.025 264)', border: '1px solid oklch(0.80 0.06 264)' }}>
            <Package2 className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color: 'oklch(0.44 0.12 253)' }} />
            <div>
              <p className="text-sm font-semibold text-foreground">Comienza creando tu primera solicitud</p>
              <p className="text-xs text-muted-foreground mt-1">
                Ve a <strong>Solicitudes</strong> en el menú lateral para solicitar materiales para tus prácticas de laboratorio.
              </p>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── ENCARGADO / AUXILIAR VIEW ──────────────────────────────────────────────
  const [
    { data: allItems },
    { data: expiringItems },
    { count: pendingCount },
    { data: recentMovements },
    { data: allVencimientos },
  ] = await Promise.all([
    supabase.from('items').select('id, name, stock_current, stock_minimum, unit, active'),
    supabase.from('chemical_details')
      .select('item_id, expiration_date, items(name)')
      .lte('expiration_date', in30.toISOString().split('T')[0])
      .gte('expiration_date', now.toISOString().split('T')[0])
      .order('expiration_date'),
    supabase.from('requests').select('*', { count: 'exact', head: true }).eq('status', 'pendiente'),
    supabase.from('kardex')
      .select('id, movement_type, quantity, stock_before, stock_after, reason, created_at, items(name, unit), profiles(full_name)')
      .order('created_at', { ascending: false })
      .limit(4),
    supabase.from('chemical_details')
      .select('item_id, expiration_date, items(name, code, stock_current, unit)')
      .not('expiration_date', 'is', null)
      .order('expiration_date', { ascending: true })
      .limit(30),
  ])

  const allItemsRaw = allItems ?? []
  const items = allItemsRaw.filter(i => (i as { active?: boolean }).active !== false)
  const lowStockItems = items.filter(i => i.stock_current <= i.stock_minimum)
  const stockBajoCount = lowStockItems.length
  const expiringCount = (expiringItems ?? []).length
  const totalCount = items.length

  const stats = [
    {
      title: 'Total ítems',
      value: totalCount.toString(),
      icon: FlaskConical,
      description: 'Reactivos, equipos y vidrio',
      accentColor: 'oklch(0.44 0.12 253)',
      lightBg: 'oklch(0.94 0.025 264)',
      iconColor: 'oklch(0.44 0.12 253)',
      trend: null as null | 'danger' | 'warning',
    },
    {
      title: 'Stock bajo',
      value: stockBajoCount.toString(),
      icon: TrendingDown,
      description: 'Por debajo del mínimo',
      accentColor: 'oklch(0.565 0.24 27)',
      lightBg: 'oklch(0.97 0.025 27)',
      iconColor: 'oklch(0.565 0.24 27)',
      trend: (stockBajoCount > 0 ? 'danger' : null) as null | 'danger' | 'warning',
    },
    {
      title: 'Por vencer',
      value: expiringCount.toString(),
      icon: CalendarX2,
      description: 'Próximos 30 días',
      accentColor: 'oklch(0.70 0.17 90)',
      lightBg: 'oklch(0.97 0.025 90)',
      iconColor: 'oklch(0.70 0.17 90)',
      trend: (expiringCount > 0 ? 'warning' : null) as null | 'danger' | 'warning',
    },
    {
      title: 'Solicitudes',
      value: (pendingCount ?? 0).toString(),
      icon: ClipboardList,
      description: 'Pendientes de aprobar',
      accentColor: 'oklch(0.52 0.18 210)',
      lightBg: 'oklch(0.95 0.02 210)',
      iconColor: 'oklch(0.52 0.18 210)',
      trend: null as null | 'danger' | 'warning',
    },
  ]

  type ChemRow = { item_id: string; expiration_date: string; items: { name: string } | null }
  const chemRows = (expiringItems ?? []) as unknown as ChemRow[]

  const alerts: { item: string; detail: string; severity: 'destructive' | 'warning'; type: 'stock' | 'vencimiento' }[] = []
  for (const item of lowStockItems.slice(0, 3)) {
    alerts.push({
      type: 'stock',
      item: item.name,
      detail: `Stock: ${item.stock_current} ${item.unit} — Mínimo: ${item.stock_minimum} ${item.unit}`,
      severity: 'destructive',
    })
  }
  for (const chem of chemRows.slice(0, 3)) {
    const daysLeft = Math.ceil((new Date(chem.expiration_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    alerts.push({
      type: 'vencimiento',
      item: chem.items?.name ?? 'Desconocido',
      detail: `Vence en ${daysLeft} día${daysLeft !== 1 ? 's' : ''}`,
      severity: daysLeft <= 7 ? 'destructive' : 'warning',
    })
  }

  type KardexRow = {
    id: string
    movement_type: string
    quantity: number
    stock_before: number
    stock_after: number
    reason: string
    created_at: string
    items: { name: string; unit: string } | null
    profiles: { full_name: string } | null
  }
  const movements = (recentMovements ?? []) as unknown as KardexRow[]

  return (
    <div className="space-y-7 animate-fade-in">

      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
            style={{ color: 'oklch(0.83 0.19 90)', fontFamily: 'var(--font-sans)' }}>
            Resumen general
          </p>
          <h1 className="text-3xl font-bold text-foreground"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
            Dashboard
          </h1>
        </div>
        <p className="text-xs text-muted-foreground pb-1">
          Hoy, {now.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((stat, i) => (
          <div
            key={stat.title}
            className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
            style={{ animationDelay: `${i * 75}ms`, opacity: 0, borderColor: 'var(--border)' }}
          >
            <div className="h-[3px] w-full" style={{ background: stat.accentColor }} />
            <div className="p-4 sm:p-5">
              <div className="flex items-start justify-between mb-3 sm:mb-4">
                <div className="p-2 sm:p-2.5 rounded-lg" style={{ background: stat.lightBg }}>
                  <stat.icon className="h-4 w-4" style={{ color: stat.iconColor }} />
                </div>
                {stat.trend === 'danger' && <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'oklch(0.565 0.24 27)' }} />}
                {stat.trend === 'warning' && <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'oklch(0.70 0.17 90)' }} />}
              </div>
              <p className="text-3xl sm:text-4xl font-bold tabular leading-none mb-2"
                style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)' }}>
                {stat.value}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-foreground mb-0.5">{stat.title}</p>
              <p className="text-[11px] sm:text-xs text-muted-foreground hidden sm:block">{stat.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 lg:gap-5">

        {/* Alertas activas */}
        <div className="lg:col-span-3 bg-card rounded-xl border animate-fade-slide-up delay-300"
          style={{ opacity: 0, borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4"
            style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" style={{ color: 'oklch(0.565 0.24 27)' }} />
              <h2 className="font-semibold text-sm text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                Alertas activas
              </h2>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
              style={{ background: 'oklch(0.97 0.025 27)', color: 'oklch(0.565 0.24 27)' }}>
              {alerts.length}
            </span>
          </div>
          <div className="p-3 space-y-1">
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin alertas activas</p>
            ) : alerts.map((alert, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-3 rounded-lg transition-colors hover:bg-muted/50">
                <div className="w-1 self-stretch rounded-full flex-shrink-0"
                  style={{ background: alert.severity === 'destructive' ? 'oklch(0.565 0.24 27)' : 'oklch(0.70 0.17 90)' }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{alert.item}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{alert.detail}</p>
                </div>
                <Badge variant="outline" className="text-xs flex-shrink-0 font-medium"
                  style={alert.severity === 'destructive' ? {
                    background: 'oklch(0.97 0.025 27)', borderColor: 'oklch(0.85 0.07 27)', color: 'oklch(0.51 0.22 27)',
                  } : {
                    background: 'oklch(0.97 0.025 90)', borderColor: 'oklch(0.85 0.12 90)', color: 'oklch(0.55 0.18 90)',
                  }}>
                  {alert.type === 'vencimiento' ? 'Vence' : 'Stock'}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Últimos movimientos */}
        <div className="lg:col-span-2 bg-card rounded-xl border animate-fade-slide-up delay-375"
          style={{ opacity: 0, borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 px-4 sm:px-5 py-3 sm:py-4"
            style={{ borderBottom: '1px solid var(--border)' }}>
            <TrendingUp className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
              Últimos movimientos
            </h2>
          </div>
          <div className="p-3 sm:p-4 space-y-1">
            {movements.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin movimientos registrados</p>
            ) : movements.map((mov, i) => {
              const s = movementStyle[mov.movement_type] ?? movementStyle.ajuste
              return (
                <div key={mov.id ?? i}
                  className="flex items-start gap-3 py-2.5 px-1 rounded-lg hover:bg-muted/40 transition-colors">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 mt-0.5"
                    style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                    {movTypeLabel[mov.movement_type] ?? mov.movement_type}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{mov.items?.name ?? '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{mov.reason}</p>
                    <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                      {formatRelativeDate(mov.created_at)}
                    </p>
                  </div>
                  <span className="text-xs font-medium tabular text-muted-foreground flex-shrink-0 pt-0.5">
                    {mov.quantity} {mov.items?.unit ?? ''}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Panel de vencimientos */}
      <VencimientosPanel items={(allVencimientos ?? []) as unknown as Parameters<typeof VencimientosPanel>[0]['items']} />
    </div>
  )
}
