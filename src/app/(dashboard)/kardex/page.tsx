'use client'

import { useState, useEffect, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Download, Search, ArrowUpCircle, ArrowDownCircle, RefreshCw, AlertCircle, SlidersHorizontal } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { RegistrarMovimientoDialog } from '@/components/kardex/registrar-movimiento-dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface KardexRow {
  id: string
  movement_type: string
  quantity: number
  stock_before: number
  stock_after: number
  reason: string
  created_at: string
  user_id: string | null
  supplier_id: string | null
  invoice_ref: string | null
  items: { name: string; unit: string } | null
  profiles: { full_name: string } | null
  suppliers: { name: string } | null
}

interface ItemSimple {
  id: string; name: string; code: string; stock_current: number; unit: string; active?: boolean
}

const typeStyle: Record<string, { label: string; bg: string; text: string; border: string; icon: React.ElementType }> = {
  entrada: { label: 'Entrada', bg: 'oklch(0.96 0.03 145)',  text: 'oklch(0.38 0.15 145)',  border: 'oklch(0.80 0.08 145)', icon: ArrowUpCircle },
  salida:  { label: 'Salida',  bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.75 0.07 253)', icon: ArrowDownCircle },
  ajuste:  { label: 'Ajuste',  bg: 'oklch(0.97 0.025 90)',  text: 'oklch(0.55 0.18 90)',  border: 'oklch(0.82 0.12 90)',  icon: RefreshCw },
  baja:    { label: 'Baja',    bg: 'oklch(0.97 0.025 27)',  text: 'oklch(0.51 0.22 27)',   border: 'oklch(0.80 0.10 27)',  icon: AlertCircle },
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return {
    date: d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    time: d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
  }
}

export default function KardexPage() {
  const [movements, setMovements] = useState<KardexRow[]>([])
  const [items, setItems] = useState<ItemSimple[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [itemFilter, setItemFilter] = useState<string>('all')

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [{ data: movs }, { data: its }] = await Promise.all([
      supabase
        .from('kardex')
        .select('id, movement_type, quantity, stock_before, stock_after, reason, created_at, user_id, supplier_id, invoice_ref, items(name, unit), suppliers(name)')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase.from('items').select('id, name, code, stock_current, unit, active').order('code'),
    ])
    type RawKardex = Omit<KardexRow, 'profiles'>
    const rawMovs: RawKardex[] = (movs as unknown as RawKardex[]) ?? []
    // Fetch profiles separately to avoid RLS issues on joins
    const userIds = [...new Set(rawMovs.map(m => m.user_id).filter(Boolean))] as string[]
    let profileMap: Record<string, string> = {}
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds)
      profileMap = Object.fromEntries((profs ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]))
    }
    const movsWithProfiles: KardexRow[] = rawMovs.map(m => ({
      ...m,
      profiles: m.user_id && profileMap[m.user_id]
        ? { full_name: profileMap[m.user_id] }
        : null,
      suppliers: (m as unknown as { suppliers: { name: string } | null }).suppliers ?? null,
    }))
    setMovements(movsWithProfiles)
    setItems(((its as unknown as ItemSimple[]) ?? []).filter(i => i.active !== false))
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const exportCSV = () => {
    const rows = [
      ['Fecha', 'Hora', 'Tipo', 'Ítem', 'Cantidad', 'Unidad', 'Stock anterior', 'Stock resultante', 'Motivo', 'Proveedor', 'Factura', 'Usuario'],
      ...filtered.map(m => {
        const { date, time } = formatDate(m.created_at)
        return [
          date,
          time,
          typeStyle[m.movement_type]?.label ?? m.movement_type,
          m.items?.name ?? '',
          m.quantity,
          m.items?.unit ?? '',
          m.stock_before,
          m.stock_after,
          m.reason,
          m.suppliers?.name ?? '',
          m.invoice_ref ?? '',
          m.profiles?.full_name ?? '',
        ]
      }),
    ]
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kardex_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filtered = movements.filter(m => {
    if (typeFilter !== 'all' && m.movement_type !== typeFilter) return false
    if (itemFilter !== 'all' && m.items?.name !== itemFilter) return false
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (m.items?.name ?? '').toLowerCase().includes(q) ||
      m.reason.toLowerCase().includes(q) ||
      (m.profiles?.full_name ?? '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
            style={{ color: 'oklch(0.83 0.19 90)' }}>
            {loading ? '—' : `${filtered.length} registros`}
          </p>
          <h1 className="text-3xl font-bold text-foreground"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
            Kardex
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Historial de movimientos de inventario</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" className="h-9 gap-2 text-xs font-medium" onClick={exportCSV} disabled={loading}>
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exportar</span>
          </Button>
          <RegistrarMovimientoDialog items={items} onCreated={fetchData} />
        </div>
      </div>

      {/* Búsqueda y filtros */}
      <div className="flex gap-2.5 flex-wrap items-center">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Buscar ítem, motivo, usuario..."
            className="pl-9 h-9 text-sm bg-card" value={search}
            onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="text-xs font-medium">Filtrar:</span>
        </div>
        {/* Pills por tipo */}
        <div className="flex gap-1.5 flex-wrap">
          {[{ value: 'all', label: 'Todos' }, ...Object.entries(typeStyle).map(([v, s]) => ({ value: v, label: s.label }))].map(opt => (
            <button key={opt.value} onClick={() => setTypeFilter(opt.value)}
              className="text-xs font-medium px-3 py-1.5 rounded-full border transition-all"
              style={typeFilter === opt.value && opt.value !== 'all'
                ? { background: typeStyle[opt.value].bg, color: typeStyle[opt.value].text, borderColor: typeStyle[opt.value].border }
                : typeFilter === opt.value
                  ? { background: 'var(--foreground)', color: 'var(--background)', borderColor: 'var(--foreground)' }
                  : { background: 'var(--card)', color: 'var(--muted-foreground)', borderColor: 'var(--border)' }}>
              {opt.label}
            </button>
          ))}
        </div>
        {/* Filtro por ítem */}
        <Select value={itemFilter} onValueChange={v => setItemFilter(v ?? 'all')}>
          <SelectTrigger className="w-[180px] h-9 text-xs bg-card"><SelectValue placeholder="Ítem" /></SelectTrigger>
          <SelectContent className="max-h-60">
            <SelectItem value="all" className="text-xs">Todos los ítems</SelectItem>
            {[...new Set(movements.map(m => m.items?.name).filter(Boolean))].sort().map(name => (
              <SelectItem key={name} value={name!} className="text-xs">{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(typeFilter !== 'all' || itemFilter !== 'all' || search) && (
          <button onClick={() => { setTypeFilter('all'); setItemFilter('all'); setSearch('') }}
            className="text-xs text-primary hover:underline font-medium flex-shrink-0">
            Limpiar
          </button>
        )}
      </div>

      {/* Tabla desktop */}
      <div className="hidden md:block bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'oklch(0.97 0.008 253)' }}>
                {['Fecha', 'Tipo', 'Ítem', 'Cantidad', 'Stock anterior', 'Stock resultante', 'Motivo', 'Proveedor / Factura', 'Usuario'].map(h => (
                  <th key={h} className="text-left text-[11px] font-semibold tracking-wider uppercase px-4 py-3"
                    style={{ color: 'var(--muted-foreground)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 rounded animate-pulse bg-muted" style={{ width: j === 2 ? '120px' : '60px' }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-14 text-muted-foreground text-sm">
                  {movements.length === 0 ? 'Sin movimientos registrados aún.' : 'Sin resultados.'}
                </td></tr>
              ) : filtered.map((mov, i) => {
                const s = typeStyle[mov.movement_type] ?? typeStyle.ajuste
                const Icon = s.icon
                const { date, time } = formatDate(mov.created_at)
                return (
                  <tr key={mov.id} className="hover:bg-muted/30 transition-colors"
                    style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs font-medium text-foreground">{date}</p>
                      <p className="text-[11px] text-muted-foreground">{time}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-xs font-medium gap-1"
                        style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                        <Icon className="h-3 w-3" />{s.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold text-foreground">{mov.items?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="font-bold tabular" style={{ fontFamily: 'var(--font-display)' }}>
                        {mov.quantity} {mov.items?.unit ?? ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground tabular text-xs">{mov.stock_before} {mov.items?.unit ?? ''}</td>
                    <td className="px-4 py-3 font-semibold tabular text-sm">{mov.stock_after} {mov.items?.unit ?? ''}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground max-w-[180px] truncate">{mov.reason}</td>
                    <td className="px-4 py-3">
                      {mov.suppliers?.name || mov.invoice_ref ? (
                        <div>
                          {mov.suppliers?.name && <p className="text-xs font-medium text-foreground">{mov.suppliers.name}</p>}
                          {mov.invoice_ref && <p className="text-[11px] text-muted-foreground font-mono">{mov.invoice_ref}</p>}
                        </div>
                      ) : <span className="text-xs text-muted-foreground/40">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{mov.profiles?.full_name ?? '—'}</td>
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
                <div className="h-4 rounded animate-pulse bg-muted w-32" />
                <div className="h-3 rounded animate-pulse bg-muted w-48" />
              </div>
            </div>
          ))
        ) : filtered.map((mov, i) => {
          const s = typeStyle[mov.movement_type] ?? typeStyle.ajuste
          const Icon = s.icon
          const { date, time } = formatDate(mov.created_at)
          return (
            <div key={mov.id} className="bg-card rounded-xl border overflow-hidden animate-fade-slide-up"
              style={{ borderColor: 'var(--border)', animationDelay: `${i * 40}ms`, opacity: 0 }}>
              <div className="h-[3px]" style={{ background: s.text }} />
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">{mov.items?.name ?? '—'}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{date} · {time}</p>
                  </div>
                  <Badge variant="outline" className="text-xs font-medium gap-1 flex-shrink-0"
                    style={{ background: s.bg, color: s.text, borderColor: s.border }}>
                    <Icon className="h-3 w-3" />{s.label}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'Cantidad', value: `${mov.quantity} ${mov.items?.unit ?? ''}` },
                    { label: 'Anterior', value: `${mov.stock_before} ${mov.items?.unit ?? ''}` },
                    { label: 'Resultante', value: `${mov.stock_after} ${mov.items?.unit ?? ''}` },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-lg py-2 px-1" style={{ background: 'oklch(0.97 0.008 253)' }}>
                      <p className="text-xs font-bold tabular text-foreground" style={{ fontFamily: 'var(--font-display)' }}>{value}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="truncate mr-2">{mov.reason}</span>
                  <span className="flex-shrink-0">{mov.profiles?.full_name ?? '—'}</span>
                </div>
                {(mov.suppliers?.name || mov.invoice_ref) && (
                  <div className="flex items-center gap-2 text-xs pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                    {mov.suppliers?.name && <span className="font-medium text-foreground">{mov.suppliers.name}</span>}
                    {mov.invoice_ref && <span className="font-mono text-muted-foreground">{mov.invoice_ref}</span>}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {!loading && (
        <p className="text-xs text-muted-foreground">
          Mostrando <span className="font-semibold text-foreground">{filtered.length}</span> de{' '}
          <span className="font-semibold text-foreground">{movements.length}</span> movimientos
        </p>
      )}
    </div>
  )
}
