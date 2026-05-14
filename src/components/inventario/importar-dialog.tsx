'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Upload, Download, Loader2, CheckCircle2, XCircle,
  AlertCircle, FileSpreadsheet, ArrowLeft,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import * as XLSX from 'xlsx'

// ─── DEFINICIÓN DE COLUMNAS POR CATEGORÍA ────────────────────────────────────

type ColDef = { key: string; note: string; wch: number }

const COMMON: ColDef[] = [
  { key: 'codigo',       note: 'OBLIGATORIO\nCodigo unico del item.\nPrefijo sugerido segun categoria:\n  RC-  Reactivo\n  EQ-  Equipo\n  VI-  Vidrio\n  CO-  Consumible\nEj: RC-001',       wch: 12 },
  { key: 'nombre',       note: 'OBLIGATORIO\nNombre completo del item.\nEj: Acido sulfurico 98%',                                                                                           wch: 30 },
  { key: 'categoria',    note: 'Este campo ya viene rellenado\nautomaticamente con el valor\ncorrecto para esta plantilla.\nNo lo modifiques.',                                              wch: 13 },
  { key: 'unidad',       note: 'OBLIGATORIO\nUnidad de medida del item.\nEj: mL  g  kg  L\n    unidades  pares  caja  rollo',                                                               wch: 11 },
  { key: 'stock_actual', note: 'OBLIGATORIO\nCantidad disponible en el\nlaboratorio ahora mismo.\nDebe ser un numero.\nEj: 500',                                                             wch: 13 },
  { key: 'stock_minimo', note: 'OBLIGATORIO\nCantidad minima aceptable.\nCuando el stock baje de este\nvalor aparece alerta roja.\nDebe ser un numero.\nEj: 100',                           wch: 13 },
  { key: 'ubicacion',    note: 'Opcional\nNombre exacto de la ubicacion\nregistrada en el sistema.\nConfiguracion > Ubicaciones\nEj: Armario A',                                            wch: 16 },
  { key: 'descripcion',  note: 'Opcional\nObservaciones generales o\ninstrucciones de seguridad.\nEj: Acido fuerte - usar EPP',                                                             wch: 28 },
]

const REACTIVO_EXTRA: ColDef[] = [
  { key: 'formula',           note: 'Opcional\nFormula quimica del compuesto.\nEj: H2SO4  NaOH  C6H12O6\n    HCl  KMnO4  CaCO3',                                                         wch: 12 },
  { key: 'numero_cas',        note: 'Opcional\nNumero de registro CAS\n(Chemical Abstracts Service).\nEj: 7664-93-9',                                                                      wch: 14 },
  { key: 'concentracion',     note: 'Opcional\nPureza o concentracion\ndel reactivo.\nEj: 98%  1M  0.1N  ACS grade',                                                                      wch: 14 },
  { key: 'fecha_vencimiento', note: 'Opcional\nFecha de vencimiento\ndel reactivo.\nFormato OBLIGATORIO: AAAA-MM-DD\nEj: 2026-12-31',                                                      wch: 18 },
]

const EQUIPO_EXTRA: ColDef[] = [
  { key: 'marca',         note: 'Opcional\nFabricante del equipo.\nEj: Mettler Toledo\n    Fisher Scientific\n    Hanna Instruments',                                                       wch: 18 },
  { key: 'modelo',        note: 'Opcional\nModelo exacto del equipo.\nEj: ME204  PC-420D',                                                                                                 wch: 14 },
  { key: 'numero_serie',  note: 'Opcional\nNumero de serie o\nidentificador del equipo.\nEj: SN-2024-001',                                                                                 wch: 16 },
  { key: 'estado_equipo', note: 'Opcional\nEstado actual del equipo.\nValores EXACTOS permitidos:\n  disponible\n  en_uso\n  en_reparacion\n  dado_de_baja',                               wch: 16 },
]

const VIDRIO_EXTRA: ColDef[] = [
  { key: 'capacidad_ml',     note: 'Opcional\nCapacidad del recipiente\nen mililitros.\nDebe ser un numero.\nEj: 250  500  1000',                                                          wch: 14 },
  { key: 'material',         note: 'Opcional\nTipo de material del vidrio.\nEj: Borosilicato\n    Pyrex\n    Polipropileno\n    Plastico',                                                  wch: 16 },
  { key: 'condicion_vidrio', note: 'Opcional\nEstado actual del material.\nValores EXACTOS permitidos:\n  bueno\n  danado\n  dado_de_baja',                                                wch: 16 },
]

type Category = 'reactivo' | 'equipo' | 'vidrio' | 'consumible'

const CATEGORY_CONFIG: Record<Category, {
  label: string; prefix: string; accent: string; bg: string; border: string; textColor: string;
  cols: ColDef[];
  examples: (string | number)[][];
}> = {
  reactivo: {
    label: 'Reactivos', prefix: 'RC', accent: 'oklch(0.44 0.12 253)',
    bg: 'oklch(0.93 0.04 253)', border: 'oklch(0.80 0.06 253)', textColor: 'oklch(0.44 0.12 253)',
    cols: [...COMMON, ...REACTIVO_EXTRA],
    examples: [
      ['RC-001','Acido sulfurico','reactivo','mL',500,100,'Armario A','Acido fuerte - usar EPP completo','H2SO4','7664-93-9','98%','2026-06-30'],
      ['RC-002','Hidroxido de sodio','reactivo','g',200,50,'Armario A','Caustico - evitar contacto con piel','NaOH','1310-73-2','','2027-01-15'],
      ['RC-003','Etanol absoluto','reactivo','mL',1000,200,'Armario B','Inflamable - alejado de fuentes de calor','C2H5OH','64-17-5','99.9%','2025-12-31'],
      ['RC-004','Acido clorhidrico','reactivo','mL',300,80,'Armario A','Vapores corrosivos - usar en cabina','HCl','7647-01-0','37%','2026-03-15'],
      ['RC-005','Permanganato de potasio','reactivo','g',100,20,'Armario A','Oxidante - no mezclar con organicos','KMnO4','7722-64-7','','2027-06-30'],
    ],
  },
  equipo: {
    label: 'Equipos', prefix: 'EQ', accent: 'oklch(0.42 0.20 300)',
    bg: 'oklch(0.95 0.025 300)', border: 'oklch(0.82 0.06 300)', textColor: 'oklch(0.42 0.20 300)',
    cols: [...COMMON, ...EQUIPO_EXTRA],
    examples: [
      ['EQ-001','Balanza analitica','equipo','unidades',1,1,'Meson central','Precision 0.0001g - calibrar semanalmente','Mettler Toledo','ME204','SN-2024-001','disponible'],
      ['EQ-002','Plancha de calentamiento con agitacion','equipo','unidades',3,2,'Meson central','','Corning','PC-420D','','disponible'],
      ['EQ-003','pH-metro digital','equipo','unidades',2,1,'Meson central','Calibrar con buffers pH 4 y 7 antes de usar','Hanna Instruments','HI98103','','disponible'],
      ['EQ-004','Espectrofotometro UV-Vis','equipo','unidades',1,1,'Sala de analisis','Limpieza de celda despues de cada uso','Shimadzu','UV-1800','SN-2023-045','disponible'],
      ['EQ-005','Centrifuga','equipo','unidades',1,1,'Sala de analisis','Balancear tubos antes de centrifugar','Eppendorf','5810R','SN-2022-012','disponible'],
    ],
  },
  vidrio: {
    label: 'Vidrio', prefix: 'VI', accent: 'oklch(0.42 0.18 210)',
    bg: 'oklch(0.95 0.025 210)', border: 'oklch(0.82 0.06 210)', textColor: 'oklch(0.42 0.18 210)',
    cols: [...COMMON, ...VIDRIO_EXTRA],
    examples: [
      ['VI-001','Vaso de precipitados 250 mL','vidrio','unidades',12,4,'Estante B','',250,'Borosilicato','bueno'],
      ['VI-002','Erlenmeyer 500 mL','vidrio','unidades',8,3,'Estante B','',500,'Pyrex','bueno'],
      ['VI-003','Probeta graduada 100 mL','vidrio','unidades',6,2,'Estante B','',100,'Borosilicato','bueno'],
      ['VI-004','Matraz aforado 1000 mL','vidrio','unidades',4,2,'Estante B','',1000,'Borosilicato','bueno'],
      ['VI-005','Bureta 50 mL','vidrio','unidades',5,2,'Estante B','Verificar llave de paso antes de usar',50,'Borosilicato','bueno'],
    ],
  },
  consumible: {
    label: 'Consumibles', prefix: 'CO', accent: 'oklch(0.46 0.04 264)',
    bg: 'oklch(0.95 0.01 264)', border: 'oklch(0.82 0.02 264)', textColor: 'oklch(0.46 0.04 264)',
    cols: COMMON,
    examples: [
      ['CO-001','Papel de filtro Whatman N1','consumible','caja',4,1,'Gaveta 1','100 hojas por caja'],
      ['CO-002','Guantes de nitrilo talla M','consumible','caja',10,3,'Armario EPP','100 unidades por caja'],
      ['CO-003','Pipetas Pasteur plastico','consumible','bolsa',20,5,'Gaveta 1','500 unidades por bolsa'],
      ['CO-004','Toallas de laboratorio Kimwipes','consumible','caja',8,2,'Gaveta 2','280 hojas por caja'],
      ['CO-005','Micropipeta tips 1000 uL','consumible','bolsa',15,4,'Gaveta 1','96 unidades por bolsa'],
    ],
  },
}

function buildCategoryTemplate(cat: Category): Uint8Array<ArrayBuffer> {
  const cfg = CATEGORY_CONFIG[cat]
  const wb = XLSX.utils.book_new()
  const nCols = cfg.cols.length

  const emptyRow = Array(nCols).fill('')

  const data: (string | number)[][] = [
    cfg.cols.map(c => c.key),
    ...cfg.examples,
    // 25 filas vacías con categoria pre-rellenada en columna 3 (índice 2)
    ...Array.from({ length: 25 }, () => {
      const r = [...emptyRow] as (string | number)[]
      r[2] = cat
      return r
    }),
  ]

  const ws = XLSX.utils.aoa_to_sheet(data)

  // Comentarios en cada encabezado
  cfg.cols.forEach((col, i) => {
    const addr = XLSX.utils.encode_cell({ r: 0, c: i })
    if (!ws[addr]) ws[addr] = { t: 's', v: col.key }
    ws[addr].c = [{ a: 'LabControl', t: col.note }]
  })

  ws['!cols'] = cfg.cols.map(c => ({ wch: c.wch }))
  ws['!freeze'] = { xSplit: 0, ySplit: 1 }

  XLSX.utils.book_append_sheet(wb, ws, cfg.label)
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as unknown as Uint8Array<ArrayBuffer>
}

function downloadXlsx(cat: Category) {
  const cfg = CATEGORY_CONFIG[cat]
  const data = buildCategoryTemplate(cat)
  const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `plantilla_${cat}_labcontrol.xlsx`
  a.click()
  URL.revokeObjectURL(url)
  void cfg // suppress unused warning
}

// ─── PARSER (CSV y XLSX) ──────────────────────────────────────────────────────

function parseSheetRows(raw: (string | number | Date)[][]): Record<string, string>[] {
  if (raw.length < 2) return []
  const headers = raw[0].map(h => String(h ?? '').trim())
  return raw.slice(1)
    .filter(r => r.some(c => String(c ?? '').trim()))
    .map(r => Object.fromEntries(headers.map((h, i) => {
      const cell = r[i]
      let val: string
      if (cell instanceof Date) {
        const y = cell.getFullYear()
        const mo = String(cell.getMonth() + 1).padStart(2, '0')
        const d = String(cell.getDate()).padStart(2, '0')
        val = `${y}-${mo}-${d}`
      } else {
        val = String(cell ?? '').trim()
      }
      return [h, val]
    })))
}

async function parseFile(file: File): Promise<Record<string, string>[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', raw: false, cellDates: true })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const raw = XLSX.utils.sheet_to_json<(string | number | Date)[]>(ws, { header: 1, defval: '' }) as (string | number | Date)[][]
  return parseSheetRows(raw)
}

// ─── VALIDACIÓN ───────────────────────────────────────────────────────────────

type RowStatus = { row: Record<string, string>; index: number; status: 'valid' | 'error'; error?: string }

function validateRow(row: Record<string, string>, index: number): RowStatus {
  const base = { row, index }
  if (!row.codigo?.trim()) return { ...base, status: 'error', error: 'Falta el código' }
  if (!row.nombre?.trim()) return { ...base, status: 'error', error: 'Falta el nombre' }
  const cats = ['reactivo', 'equipo', 'vidrio', 'consumible']
  if (!cats.includes(row.categoria?.trim())) {
    return { ...base, status: 'error', error: `Categoría inválida: "${row.categoria}"` }
  }
  if (!row.unidad?.trim()) return { ...base, status: 'error', error: 'Falta la unidad' }
  if (isNaN(parseFloat(row.stock_actual))) return { ...base, status: 'error', error: 'stock_actual debe ser número' }
  if (isNaN(parseFloat(row.stock_minimo))) return { ...base, status: 'error', error: 'stock_minimo debe ser número' }
  if (row.fecha_vencimiento?.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(row.fecha_vencimiento.trim())) {
    return { ...base, status: 'error', error: 'fecha_vencimiento debe ser AAAA-MM-DD' }
  }
  return { ...base, status: 'valid' }
}

// ─── IMPORTACIÓN ──────────────────────────────────────────────────────────────

async function importRows(
  rows: RowStatus[],
  locationMap: Record<string, string>,
  onProgress: (n: number) => void
): Promise<{ success: number; failed: number }> {
  const supabase = createClient()
  let success = 0; let failed = 0

  for (let i = 0; i < rows.length; i++) {
    const { row } = rows[i]
    try {
      const { data: item, error: itemErr } = await supabase
        .from('items')
        .insert({
          code: row.codigo.trim(),
          name: row.nombre.trim(),
          category: row.categoria.trim(),
          unit: row.unidad.trim(),
          stock_current: parseFloat(row.stock_actual),
          stock_minimum: parseFloat(row.stock_minimo),
          location_id: row.ubicacion?.trim() ? (locationMap[row.ubicacion.trim()] ?? null) : null,
          description: row.descripcion?.trim() || null,
        })
        .select('id')
        .single()

      if (itemErr) { failed++; onProgress(i + 1); continue }

      const cat = row.categoria.trim()
      if (cat === 'reactivo') {
        await supabase.from('chemical_details').insert({
          item_id: item.id,
          formula: row.formula?.trim() || null,
          cas_number: row.numero_cas?.trim() || null,
          concentration: row.concentracion?.trim() || null,
          expiration_date: row.fecha_vencimiento?.trim() || null,
        })
      } else if (cat === 'equipo') {
        await supabase.from('equipment_details').insert({
          item_id: item.id,
          brand: row.marca?.trim() || null,
          model: row.modelo?.trim() || null,
          serial_number: row.numero_serie?.trim() || null,
          status: row.estado_equipo?.trim() || 'disponible',
        })
      } else if (cat === 'vidrio') {
        await supabase.from('glassware_details').insert({
          item_id: item.id,
          capacity_ml: row.capacidad_ml?.trim() ? parseFloat(row.capacidad_ml) : null,
          material: row.material?.trim() || null,
          condition: row.condicion_vidrio?.trim() || 'bueno',
        })
      }
      success++
    } catch { failed++ }
    onProgress(i + 1)
  }
  return { success, failed }
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────

interface Props { onImported: () => void }

const CAT_STYLE: Record<string, { bg: string; text: string; border: string }> = {
  reactivo:   { bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.80 0.06 253)' },
  equipo:     { bg: 'oklch(0.95 0.025 300)', text: 'oklch(0.42 0.20 300)',  border: 'oklch(0.82 0.06 300)' },
  vidrio:     { bg: 'oklch(0.95 0.025 210)', text: 'oklch(0.42 0.18 210)',  border: 'oklch(0.82 0.06 210)' },
  consumible: { bg: 'oklch(0.95 0.01 264)',  text: 'oklch(0.46 0.04 264)',  border: 'oklch(0.82 0.02 264)' },
}

export function ImportarDialog({ onImported }: Props) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'upload' | 'preview' | 'importing' | 'done'>('upload')
  const [dragging, setDragging] = useState(false)
  const [results, setResults] = useState<RowStatus[]>([])
  const [locationMap, setLocationMap] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState(0)
  const [importResult, setImportResult] = useState<{ success: number; failed: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const supabase = createClient()
    supabase.from('locations').select('id, name').then(({ data }) => {
      const map: Record<string, string> = {}
      for (const loc of data ?? []) map[loc.name] = loc.id
      setLocationMap(map)
    })
  }, [open])

  const handleFile = useCallback(async (file: File) => {
    const name = file.name.toLowerCase()
    if (!name.endsWith('.csv') && !name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      alert('Por favor sube un archivo .xlsx o .csv')
      return
    }
    try {
      const rows = await parseFile(file)
      if (rows.length === 0) { alert('El archivo no contiene filas de datos'); return }
      const validated = rows.map((r, i) => validateRow(r, i + 1))
      setResults(validated)
      setStep('preview')
    } catch {
      alert('No se pudo leer el archivo. Verifica que sea un Excel o CSV válido.')
    }
  }, [])

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const startImport = async () => {
    const valid = results.filter(r => r.status === 'valid')
    setStep('importing')
    setProgress(0)
    const result = await importRows(valid, locationMap, (n) => setProgress(n))
    setImportResult(result)
    setStep('done')
    if (result.success > 0) onImported()
  }

  const reset = () => {
    setStep('upload'); setResults([]); setProgress(0); setImportResult(null)
  }

  const valid = results.filter(r => r.status === 'valid')
  const errors = results.filter(r => r.status === 'error')

  return (
    <>
      <Button variant="outline" size="sm" className="h-9 gap-2 text-xs font-medium"
        onClick={() => { reset(); setOpen(true) }}>
        <Upload className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Importar</span>
      </Button>

      <Dialog open={open} onOpenChange={v => { setOpen(v); if (!v) reset() }}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'var(--font-display)' }}>
              Importar inventario
            </DialogTitle>
          </DialogHeader>

          {/* PASO 1: SUBIR */}
          {step === 'upload' && (
            <div className="space-y-5 mt-2">

              {/* Plantillas por categoría */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Paso 1 — Descarga la plantilla de tu categoría
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.entries(CATEGORY_CONFIG) as [Category, typeof CATEGORY_CONFIG[Category]][]).map(([cat, cfg]) => (
                    <button
                      key={cat}
                      onClick={() => downloadXlsx(cat)}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-opacity hover:opacity-80"
                      style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                    >
                      <Download className="h-4 w-4 flex-shrink-0" style={{ color: cfg.accent }} />
                      <div>
                        <p className="text-sm font-semibold" style={{ color: cfg.accent }}>
                          {cfg.label}
                        </p>
                        <p className="text-[11px] mt-0.5" style={{ color: cfg.accent, opacity: 0.7 }}>
                          {cfg.cols.length} columnas · {cfg.examples.length} ejemplos
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Cada plantilla tiene solo las columnas de su categoría y la columna <span className="font-mono">categoria</span> ya viene rellenada.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground font-medium">Paso 2 — Sube el archivo relleno</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Zona de subida */}
              <div
                className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer"
                style={{
                  borderColor: dragging ? 'oklch(0.83 0.19 90)' : 'var(--border)',
                  background: dragging ? 'oklch(0.97 0.025 90)' : 'oklch(0.98 0.004 264)',
                }}
                onClick={() => fileRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ background: 'oklch(0.95 0.025 72)', border: '1px solid oklch(0.85 0.12 90)' }}>
                  <FileSpreadsheet className="h-5 w-5" style={{ color: 'oklch(0.55 0.18 90)' }} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {dragging ? 'Suelta el archivo aquí' : 'Arrastra tu plantilla rellenada aquí'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">o haz clic para seleccionar · .xlsx o .csv</p>
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="sr-only"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
              </div>
            </div>
          )}

          {/* PASO 2: PREVIEW */}
          {step === 'preview' && (
            <div className="flex flex-col gap-4 mt-2 min-h-0">
              <div className="flex items-center gap-3 flex-wrap">
                <button onClick={reset} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft className="h-3.5 w-3.5" />Cambiar archivo
                </button>
                <div className="flex gap-2 ml-auto">
                  <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{ background: 'oklch(0.96 0.03 145)', color: 'oklch(0.38 0.15 145)', border: '1px solid oklch(0.80 0.08 145)' }}>
                    <CheckCircle2 className="h-3 w-3" />{valid.length} válidos
                  </span>
                  {errors.length > 0 && (
                    <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full"
                      style={{ background: 'oklch(0.97 0.025 27)', color: 'oklch(0.51 0.22 27)', border: '1px solid oklch(0.80 0.08 27)' }}>
                      <XCircle className="h-3 w-3" />{errors.length} con error
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-auto rounded-xl border flex-1" style={{ maxHeight: '380px', borderColor: 'var(--border)' }}>
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-10"
                    style={{ background: 'oklch(0.97 0.008 253)', borderBottom: '1px solid var(--border)' }}>
                    <tr>
                      {['#', 'Estado', 'Código', 'Nombre', 'Categoría', 'Stock', 'Ubicación', 'Error'].map(h => (
                        <th key={h} className="text-left px-3 py-2.5 font-semibold tracking-wider uppercase text-[10px] text-muted-foreground whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => {
                      const isErr = r.status === 'error'
                      const cs = CAT_STYLE[r.row.categoria?.trim()]
                      return (
                        <tr key={r.index} style={{ borderBottom: '1px solid var(--border)', background: isErr ? 'oklch(0.99 0.01 27)' : undefined }}>
                          <td className="px-3 py-2 text-muted-foreground/60 tabular">{r.index}</td>
                          <td className="px-3 py-2">
                            {isErr
                              ? <XCircle className="h-3.5 w-3.5" style={{ color: 'oklch(0.565 0.24 27)' }} />
                              : <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'oklch(0.50 0.18 145)' }} />}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-foreground">{r.row.codigo || '—'}</td>
                          <td className="px-3 py-2 text-foreground max-w-[160px] truncate">{r.row.nombre || '—'}</td>
                          <td className="px-3 py-2">
                            {cs
                              ? <Badge variant="outline" className="text-[10px]" style={{ background: cs.bg, color: cs.text, borderColor: cs.border }}>{r.row.categoria}</Badge>
                              : <span className="text-muted-foreground">{r.row.categoria || '—'}</span>}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground tabular whitespace-nowrap">
                            {r.row.stock_actual || '—'} / {r.row.stock_minimo || '—'}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground max-w-[100px] truncate">{r.row.ubicacion || '—'}</td>
                          <td className="px-3 py-2 max-w-[180px]">
                            {r.error && (
                              <span className="flex items-center gap-1" style={{ color: 'oklch(0.51 0.22 27)' }}>
                                <AlertCircle className="h-3 w-3 flex-shrink-0" />
                                <span className="truncate">{r.error}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {valid.some(r => r.row.ubicacion?.trim() && !locationMap[r.row.ubicacion.trim()]) && (
                <p className="text-xs flex items-center gap-1.5 px-3 py-2 rounded-lg"
                  style={{ background: 'oklch(0.97 0.025 90)', color: 'oklch(0.55 0.18 90)', border: '1px solid oklch(0.85 0.12 90)' }}>
                  <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                  Algunas ubicaciones no existen en el sistema — esos ítems se importarán sin ubicación asignada.
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <Button variant="outline" className="flex-1 h-9 text-xs" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button className="flex-1 h-9 text-xs" disabled={valid.length === 0} onClick={startImport}>
                  Importar {valid.length} ítem{valid.length !== 1 ? 's' : ''}
                </Button>
              </div>
            </div>
          )}

          {/* PASO 3: IMPORTANDO */}
          {step === 'importing' && (
            <div className="flex flex-col items-center justify-center gap-5 py-12">
              <Loader2 className="h-10 w-10 animate-spin" style={{ color: 'oklch(0.83 0.19 90)' }} />
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">Importando inventario…</p>
                <p className="text-xs text-muted-foreground mt-1">{progress} de {valid.length} ítems procesados</p>
              </div>
              <div className="w-64 h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                <div className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${valid.length ? (progress / valid.length) * 100 : 0}%`, background: 'oklch(0.83 0.19 90)' }} />
              </div>
            </div>
          )}

          {/* PASO 4: RESULTADO */}
          {step === 'done' && importResult && (
            <div className="flex flex-col items-center gap-5 py-10">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl"
                style={{ background: 'oklch(0.96 0.03 145)', border: '1px solid oklch(0.80 0.08 145)' }}>
                <CheckCircle2 className="h-8 w-8" style={{ color: 'oklch(0.50 0.18 145)' }} />
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-display)' }}>
                  Importación completa
                </p>
                <div className="flex gap-4 justify-center mt-3">
                  <span className="text-sm font-semibold" style={{ color: 'oklch(0.38 0.15 145)' }}>
                    {importResult.success} importados
                  </span>
                  {importResult.failed > 0 && (
                    <span className="text-sm font-semibold" style={{ color: 'oklch(0.51 0.22 27)' }}>
                      {importResult.failed} fallidos
                    </span>
                  )}
                </div>
                {importResult.failed > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Los ítems fallidos pueden tener códigos duplicados o campos inválidos.
                  </p>
                )}
              </div>
              <Button className="h-9 px-8 text-xs" onClick={() => { setOpen(false); reset() }}>
                Cerrar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
