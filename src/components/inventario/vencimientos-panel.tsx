import { CalendarX2 } from 'lucide-react'

interface VencimientoItem {
  item_id: string
  expiration_date: string
  items: { name: string; code: string; stock_current: number; unit: string } | null
}

function classify(expDate: string): 'vencido' | 'critico' | 'proximo' | 'ok' {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const exp = new Date(expDate)
  exp.setHours(0, 0, 0, 0)
  const days = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (days < 0) return 'vencido'
  if (days <= 7)  return 'critico'   // ≤7 días: rojo urgente
  if (days <= 30) return 'proximo'   // ≤30 días: amarillo aviso
  return 'ok'
}

function daysLabel(expDate: string): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const exp = new Date(expDate)
  exp.setHours(0, 0, 0, 0)
  const days = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (days === 0) return 'Vence hoy'
  if (days < 0) return `Hace ${Math.abs(days)} día${Math.abs(days) !== 1 ? 's' : ''}`
  if (days === 1) return 'Mañana'
  return `${days} días`
}

const classStyle = {
  vencido: {
    badge: { bg: 'oklch(0.97 0.025 27)', text: 'oklch(0.51 0.22 27)', border: 'oklch(0.82 0.08 27)' },
    bar: 'oklch(0.565 0.24 27)',
    label: 'Vencido',
  },
  critico: {
    badge: { bg: 'oklch(0.97 0.025 27)', text: 'oklch(0.51 0.22 27)', border: 'oklch(0.82 0.08 27)' },
    bar: 'oklch(0.565 0.24 27)',
    label: 'Crítico',
  },
  proximo: {
    badge: { bg: 'oklch(0.97 0.025 90)', text: 'oklch(0.55 0.18 90)', border: 'oklch(0.85 0.12 90)' },
    bar: 'oklch(0.70 0.17 90)',
    label: 'Próximo',
  },
  ok: {
    badge: { bg: 'oklch(0.96 0.03 145)', text: 'oklch(0.38 0.15 145)', border: 'oklch(0.80 0.08 145)' },
    bar: 'oklch(0.38 0.15 145)',
    label: 'Vigente',
  },
}

interface Props {
  items: VencimientoItem[]
}

export function VencimientosPanel({ items }: Props) {
  const visible = items.filter(i => classify(i.expiration_date) !== 'ok')

  return (
    <div className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
      style={{ opacity: 0, borderColor: 'var(--border)', animationDelay: '450ms' }}>

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2">
          <CalendarX2 className="h-4 w-4" style={{ color: 'oklch(0.70 0.17 90)' }} />
          <h2 className="font-semibold text-sm text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
            Vencimientos de reactivos
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {['vencido', 'critico', 'proximo'].map(k => {
            const count = visible.filter(i => classify(i.expiration_date) === k).length
            if (count === 0) return null
            const s = classStyle[k as keyof typeof classStyle]
            return (
              <span key={k} className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{ background: s.badge.bg, color: s.badge.text, border: `1px solid ${s.badge.border}` }}>
                {count} {s.label.toLowerCase()}
              </span>
            )
          })}
        </div>
      </div>

      {/* List */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 gap-2">
          <CalendarX2 className="h-8 w-8 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">Sin reactivos próximos a vencer</p>
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {visible.map(row => {
            const kind = classify(row.expiration_date)
            const s = classStyle[kind]
            const exp = new Date(row.expiration_date)
            const dateStr = exp.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
            return (
              <div key={row.item_id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-colors">
                <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: s.bar }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{row.items?.name ?? '—'}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5" style={{ fontFamily: 'var(--font-mono)' }}>
                    {row.items?.code} · Stock: {row.items?.stock_current} {row.items?.unit}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-semibold text-foreground">{dateStr}</p>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md mt-1 inline-block"
                    style={{ background: s.badge.bg, color: s.badge.text, border: `1px solid ${s.badge.border}` }}>
                    {daysLabel(row.expiration_date)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
