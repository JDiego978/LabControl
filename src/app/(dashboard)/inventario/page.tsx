'use client'

import { useEffect, useState, useCallback } from 'react'
import { Download, FileText, Search, SlidersHorizontal, AlertTriangle, ChevronDown, ChevronUp, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { AgregarItemDialog } from '@/components/inventario/agregar-item-dialog'
import { RegistrarMovimientoDialog } from '@/components/kardex/registrar-movimiento-dialog'
import { ImportarDialog } from '@/components/inventario/importar-dialog'
import { DetalleItemSheet } from '@/components/inventario/detalle-item-sheet'

interface Item {
  id: string
  code: string
  name: string
  category: string
  unit: string
  stock_current: number
  stock_minimum: number
  active?: boolean
  location: { name: string } | null
  chemical_details: { expiration_date: string | null; formula: string | null } | null
}

const categoryStyle: Record<string, { label: string; bg: string; text: string; border: string }> = {
  reactivo:   { label: 'Reactivo',   bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.80 0.06 253)' },
  equipo:     { label: 'Equipo',     bg: 'oklch(0.95 0.025 300)', text: 'oklch(0.42 0.20 300)',  border: 'oklch(0.82 0.06 300)' },
  vidrio:     { label: 'Vidrio',     bg: 'oklch(0.95 0.025 210)', text: 'oklch(0.42 0.18 210)',  border: 'oklch(0.82 0.06 210)' },
  consumible: { label: 'Consumible', bg: 'oklch(0.95 0.010 264)', text: 'oklch(0.46 0.04 264)',  border: 'oklch(0.82 0.02 264)' },
}

function getStatus(item: Item): 'ok' | 'warning' | 'danger' {
  const lowStock = item.stock_current <= item.stock_minimum
  const expiresIn30 = (() => {
    const exp = item.chemical_details?.expiration_date
    if (!exp) return false
    const diff = (new Date(exp).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    return diff <= 30 && diff > 0
  })()
  if (lowStock) return 'danger'
  if (expiresIn30) return 'warning'
  return 'ok'
}

const statusStyle = {
  ok:      { label: 'OK',           bg: 'oklch(0.96 0.03 145)', text: 'oklch(0.38 0.15 145)', border: 'oklch(0.82 0.07 145)', dot: 'oklch(0.50 0.18 145)' },
  warning: { label: 'Vence pronto', bg: 'oklch(0.97 0.025 90)', text: 'oklch(0.55 0.18 90)', border: 'oklch(0.85 0.12 90)',  dot: 'oklch(0.70 0.17 90)' },
  danger:  { label: 'Stock bajo',   bg: 'oklch(0.97 0.025 27)', text: 'oklch(0.51 0.22 27)',  border: 'oklch(0.82 0.08 27)',  dot: 'oklch(0.565 0.24 27)' },
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return null
  return new Date(dateStr).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function InventarioPage() {
  const [items, setItems] = useState<Item[]>([])
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [locationFilter, setLocationFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [userRole, setUserRole] = useState<string | null>(null)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const [alertExpanded, setAlertExpanded] = useState(true)
  const [showInactive, setShowInactive] = useState(false)

  const fetchItems = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('items')
      .select(`id, code, name, category, unit, stock_current, stock_minimum, active,
        location:locations(name),
        chemical_details(expiration_date, formula)`)
      .order('code')
    setItems((data as unknown as Item[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) supabase.from('profiles').select('role').eq('id', user.id).single()
        .then(({ data }) => setUserRole(data?.role ?? null))
    })
    supabase.from('locations').select('id, name').order('name').then(({ data }) => setLocations(data ?? []))
    fetchItems()
  }, [fetchItems])

  const inactiveCount = items.filter(i => i.active === false).length

  const filtered = items.filter(item => {
    if (!showInactive && item.active === false) return false
    const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const q = normalize(search)
    const matchSearch = !q || normalize(item.name).includes(q) || normalize(item.code).includes(q) ||
      normalize(item.chemical_details?.formula ?? '').includes(q)
    const matchCat = category === 'all' || item.category === category
    const matchLoc = locationFilter === 'all' || item.location?.name === locationFilter
    const matchStatus = statusFilter === 'all' || getStatus(item) === statusFilter
    return matchSearch && matchCat && matchLoc && matchStatus
  })

  const stockBajoCount = items.filter(i => getStatus(i) === 'danger').length

  const itemsForMovimiento = items.filter(i => i.active !== false).map(i => ({
    id: i.id, code: i.code, name: i.name,
    stock_current: i.stock_current, unit: i.unit,
  }))

  const exportCSV = () => {
    const rows = [
      ['Código', 'Nombre', 'Fórmula', 'Categoría', 'Stock actual', 'Mínimo', 'Unidad', 'Ubicación', 'Vencimiento', 'Estado'],
      ...filtered.map(item => [
        item.code,
        item.name,
        item.chemical_details?.formula ?? '',
        categoryStyle[item.category]?.label ?? item.category,
        item.stock_current,
        item.stock_minimum,
        item.unit,
        item.location?.name ?? '',
        item.chemical_details?.expiration_date ? new Date(item.chemical_details.expiration_date).toLocaleDateString('es-CO') : '',
        statusStyle[getStatus(item)].label,
      ]),
    ]
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `inventario_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportPDF = async () => {
    const { jsPDF } = await import('jspdf')
    const autoTable = (await import('jspdf-autotable')).default
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
    const today = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' })
    const pageW = doc.internal.pageSize.getWidth()

    // Franja de cabecera azul institucional
    doc.setFillColor(21, 101, 168) // #1565A8
    doc.rect(0, 0, pageW, 22, 'F')

    // Franja dorada inferior del header
    doc.setFillColor(245, 195, 0) // #F5C300
    doc.rect(0, 22, pageW, 2, 'F')

    // Título en el header
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(13)
    doc.setFont('helvetica', 'bold')
    doc.text('LABCONTROL — Inventario de Laboratorio de Química', 12, 10)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text('Colegio Americano de Cali  ·  Iglesia Presbiteriana Cumberland', 12, 16.5)
    doc.text(`Generado: ${today}`, pageW - 12, 16.5, { align: 'right' })

    // Resumen rápido
    const danger = filtered.filter(i => getStatus(i) === 'danger').length
    const warning = filtered.filter(i => getStatus(i) === 'warning').length
    doc.setTextColor(80, 80, 80)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(
      `Total ítems: ${filtered.length}   ·   Stock bajo: ${danger}   ·   Por vencer: ${warning}`,
      12, 30
    )

    // Tabla principal
    autoTable(doc, {
      startY: 34,
      head: [['Código', 'Nombre', 'Fórmula', 'Categoría', 'Stock', 'Mínimo', 'Unidad', 'Ubicación', 'Vencimiento', 'Estado']],
      body: filtered.map(item => [
        item.code,
        item.name,
        item.chemical_details?.formula ?? '—',
        categoryStyle[item.category]?.label ?? item.category,
        String(item.stock_current),
        String(item.stock_minimum),
        item.unit,
        item.location?.name ?? '—',
        item.chemical_details?.expiration_date
          ? new Date(item.chemical_details.expiration_date).toLocaleDateString('es-CO')
          : '—',
        statusStyle[getStatus(item)].label,
      ]),
      headStyles: {
        fillColor: [21, 101, 168],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      bodyStyles: { fontSize: 7.5, textColor: [40, 40, 40] },
      alternateRowStyles: { fillColor: [218, 234, 247] }, // #DAEAF7 azul claro institucional
      columnStyles: {
        0: { cellWidth: 18, font: 'courier', fontStyle: 'bold' },
        4: { halign: 'right', cellWidth: 14 },
        5: { halign: 'right', cellWidth: 14 },
        9: { cellWidth: 22 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 9) {
          const val = data.cell.raw as string
          if (val === 'Stock bajo') {
            data.cell.styles.textColor = [180, 40, 20]
            data.cell.styles.fontStyle = 'bold'
          } else if (val === 'Vence pronto') {
            data.cell.styles.textColor = [160, 100, 0]
            data.cell.styles.fontStyle = 'bold'
          }
        }
      },
      margin: { left: 12, right: 12 },
    })

    // Pie de página en cada hoja
    const pageCount = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.setFillColor(244, 246, 249)
      doc.rect(0, doc.internal.pageSize.getHeight() - 8, pageW, 8, 'F')
      doc.setTextColor(150, 150, 150)
      doc.setFontSize(6.5)
      doc.text('Colegio Americano de Cali · Laboratorio de Química', 12, doc.internal.pageSize.getHeight() - 2.5)
      doc.text(`Página ${i} de ${pageCount}`, pageW - 12, doc.internal.pageSize.getHeight() - 2.5, { align: 'right' })
    }

    doc.save(`inventario_${new Date().toISOString().slice(0, 10)}.pdf`)
  }

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] uppercase mb-1.5"
            style={{ color: 'oklch(0.83 0.19 90)', fontFamily: 'var(--font-sans)' }}>
            {loading ? '—' : `${items.length - inactiveCount} ítem${items.length - inactiveCount !== 1 ? 's' : ''} activo${items.length - inactiveCount !== 1 ? 's' : ''}`}
          </p>
          <h1 className="text-3xl font-bold text-foreground"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
            Inventario
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Reactivos, equipos, vidrio y consumibles</p>
        </div>
        <div className="flex gap-2 flex-shrink-0 pt-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 h-9 px-3 text-xs font-medium rounded-md border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:pointer-events-none transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem onClick={exportCSV} className="gap-2 cursor-pointer">
                <Download className="h-3.5 w-3.5 text-muted-foreground" />
                Exportar CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportPDF} className="gap-2 cursor-pointer">
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                Exportar PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {userRole === 'encargado' && <ImportarDialog onImported={fetchItems} />}
          {(userRole === 'encargado' || userRole === 'auxiliar') && <RegistrarMovimientoDialog items={itemsForMovimiento} onCreated={fetchItems} />}
          {(userRole === 'encargado' || userRole === 'auxiliar') && <AgregarItemDialog locations={locations} onCreated={fetchItems} />}
        </div>
      </div>

      {/* Banner stock bajo */}
      {!loading && stockBajoCount > 0 && (
        <div className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'oklch(0.82 0.08 27)', background: 'oklch(0.98 0.012 27)' }}>
          <button
            className="w-full flex items-center justify-between px-4 py-3 text-left"
            onClick={() => setAlertExpanded(v => !v)}>
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: 'oklch(0.565 0.24 27)' }} />
              <span className="text-sm font-semibold" style={{ color: 'oklch(0.45 0.22 27)' }}>
                {stockBajoCount} ítem{stockBajoCount !== 1 ? 's' : ''} con stock por debajo del mínimo
              </span>
            </div>
            {alertExpanded
              ? <ChevronUp className="h-4 w-4 flex-shrink-0" style={{ color: 'oklch(0.565 0.24 27)' }} />
              : <ChevronDown className="h-4 w-4 flex-shrink-0" style={{ color: 'oklch(0.565 0.24 27)' }} />}
          </button>
          {alertExpanded && (
            <div className="px-4 pb-3 space-y-1.5" style={{ borderTop: '1px solid oklch(0.88 0.06 27)' }}>
              {items.filter(i => getStatus(i) === 'danger').map(item => (
                <div key={item.id}
                  className="flex items-center justify-between py-2 px-3 rounded-lg cursor-pointer hover:bg-white/60 transition-colors"
                  onClick={() => setSelectedItemId(item.id)}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-muted-foreground flex-shrink-0">{item.code}</span>
                    <span className="text-sm font-medium truncate" style={{ color: 'oklch(0.35 0.18 27)' }}>{item.name}</span>
                  </div>
                  <span className="text-xs font-semibold flex-shrink-0 ml-4" style={{ color: 'oklch(0.565 0.24 27)' }}>
                    {item.stock_current}/{item.stock_minimum} {item.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filtros */}
      <div className="flex gap-2.5 flex-wrap items-center">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Buscar por nombre, código, fórmula..."
            className="pl-9 h-9 text-sm bg-card" value={search}
            onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground flex-shrink-0">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="text-xs font-medium">Filtrar:</span>
        </div>
        <Select value={category} onValueChange={v => setCategory(v ?? 'all')}>
          <SelectTrigger className="w-[140px] h-9 text-xs bg-card"><SelectValue placeholder="Categoría" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">Todas</SelectItem>
            <SelectItem value="reactivo" className="text-xs">Reactivos</SelectItem>
            <SelectItem value="equipo" className="text-xs">Equipos</SelectItem>
            <SelectItem value="vidrio" className="text-xs">Vidrio</SelectItem>
            <SelectItem value="consumible" className="text-xs">Consumibles</SelectItem>
          </SelectContent>
        </Select>
        <Select value={locationFilter} onValueChange={v => setLocationFilter(v ?? 'all')}>
          <SelectTrigger className="w-[140px] h-9 text-xs bg-card"><SelectValue placeholder="Ubicación" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">Todas</SelectItem>
            {locations.map(loc => (
              <SelectItem key={loc.id} value={loc.name} className="text-xs">{loc.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={v => setStatusFilter(v ?? 'all')}>
          <SelectTrigger className="w-[140px] h-9 text-xs bg-card"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">Todos</SelectItem>
            <SelectItem value="ok" className="text-xs">OK</SelectItem>
            <SelectItem value="warning" className="text-xs">Vence pronto</SelectItem>
            <SelectItem value="danger" className="text-xs">Stock bajo</SelectItem>
          </SelectContent>
        </Select>
        {inactiveCount > 0 && (
          <button
            onClick={() => setShowInactive(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border h-9"
            style={showInactive
              ? { background: 'oklch(0.93 0.005 264)', color: 'oklch(0.44 0.12 253)', borderColor: 'oklch(0.75 0.07 253)' }
              : { background: 'transparent', color: 'var(--muted-foreground)', borderColor: 'var(--border)' }
            }>
            <EyeOff className="h-3.5 w-3.5" />
            Inactivos ({inactiveCount})
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="bg-card rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow style={{ borderColor: 'var(--border)' }} className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="w-[100px] text-xs font-semibold tracking-wider uppercase text-muted-foreground pl-5">Código</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">Nombre</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">Categoría</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground text-right">Stock actual</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground text-right">Mínimo</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">Vencimiento</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">Ubicación</TableHead>
                <TableHead className="text-xs font-semibold tracking-wider uppercase text-muted-foreground pr-5">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} style={{ borderColor: 'var(--border)' }}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}>
                        <div className="h-4 rounded animate-pulse bg-muted" style={{ width: j === 1 ? '140px' : '60px' }} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-14 text-muted-foreground text-sm">
                    {items.length === 0
                      ? 'El inventario está vacío. Agrega el primer ítem.'
                      : 'Sin resultados para los filtros aplicados.'}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item, idx) => {
                  const isInactive = item.active === false
                  const status = isInactive ? 'ok' : getStatus(item)
                  const ss = statusStyle[status]
                  const cs = categoryStyle[item.category]
                  const expDate = formatDate(item.chemical_details?.expiration_date)
                  return (
                    <TableRow key={item.id} className="cursor-pointer transition-colors"
                      style={{
                        borderColor: 'var(--border)',
                        animationDelay: `${idx * 30}ms`,
                        opacity: isInactive ? 0.55 : 1,
                        background: isInactive ? 'oklch(0.97 0.002 264)' : status === 'danger' ? 'oklch(0.99 0.008 27)' : status === 'warning' ? 'oklch(0.99 0.008 72)' : undefined,
                      }}
                      onClick={() => setSelectedItemId(item.id)}>
                      <TableCell className="pl-5">
                        <span className="font-mono text-xs font-semibold tracking-widest text-muted-foreground">{item.code}</span>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-semibold leading-tight" style={{ color: isInactive ? 'var(--muted-foreground)' : 'var(--foreground)', textDecoration: isInactive ? 'line-through' : 'none' }}>{item.name}</p>
                          {item.chemical_details?.formula && (
                            <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">{item.chemical_details.formula}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {cs && (
                          <Badge variant="outline" className="text-xs font-medium"
                            style={{ background: cs.bg, color: cs.text, borderColor: cs.border }}>
                            {cs.label}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-sm font-bold tabular" style={{
                          fontFamily: 'var(--font-display)',
                          color: status === 'danger' ? 'oklch(0.565 0.24 27)' : 'var(--foreground)',
                        }}>
                          {item.stock_current}
                        </span>
                        <span className="text-xs text-muted-foreground ml-1">{item.unit}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-sm tabular text-muted-foreground">{item.stock_minimum}</span>
                        <span className="text-xs text-muted-foreground ml-1">{item.unit}</span>
                      </TableCell>
                      <TableCell>
                        {expDate ? (
                          <span className="text-xs tabular font-medium"
                            style={{ color: status === 'warning' ? 'oklch(0.55 0.18 90)' : 'var(--muted-foreground)' }}>
                            {expDate}
                          </span>
                        ) : <span className="text-xs text-muted-foreground/40">—</span>}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">{item.location?.name ?? '—'}</span>
                      </TableCell>
                      <TableCell className="pr-5">
                        <div className="flex items-center gap-1.5">
                          <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: ss.dot }} />
                          <Badge variant="outline" className="text-[11px] font-medium"
                            style={{ background: ss.bg, color: ss.text, borderColor: ss.border }}>
                            {ss.label}
                          </Badge>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Footer */}
      {!loading && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Mostrando <span className="font-semibold text-foreground">{filtered.length}</span> de{' '}
            <span className="font-semibold text-foreground">{showInactive ? items.length : items.length - inactiveCount}</span> ítems
            {inactiveCount > 0 && !showInactive && <span> · {inactiveCount} inactivo{inactiveCount !== 1 ? 's' : ''} oculto{inactiveCount !== 1 ? 's' : ''}</span>}
          </p>
          {(search || category !== 'all' || locationFilter !== 'all' || statusFilter !== 'all') && (
            <button onClick={() => { setSearch(''); setCategory('all'); setLocationFilter('all'); setStatusFilter('all') }}
              className="text-xs text-primary hover:underline font-medium">
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      <DetalleItemSheet
        itemId={selectedItemId}
        userRole={userRole}
        locations={locations}
        allItems={items.filter(i => i.active !== false).map(i => ({ id: i.id, code: i.code, name: i.name, unit: i.unit }))}
        onClose={() => setSelectedItemId(null)}
        onUpdated={fetchItems}
      />
    </div>
  )
}
