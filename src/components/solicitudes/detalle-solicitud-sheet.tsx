'use client'

import { useState, useEffect } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Check, X, PackageCheck, Loader2, FileText, ExternalLink } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface RequestItem {
  id: string
  quantity_requested: number
  quantity_delivered: number | null
  items: { name: string; unit: string; code: string } | null
}

interface RequestDetail {
  id: string
  status: string
  practice_name: string | null
  class_group: string | null
  notes: string | null
  rejection_reason: string | null
  created_at: string
  teacher_id: string | null
  guide_url: string | null
  profiles: { full_name: string } | null
  request_items: RequestItem[]
}

const statusStyle: Record<string, { label: string; bg: string; text: string; border: string }> = {
  pendiente: { label: 'Pendiente', bg: 'oklch(0.97 0.025 90)',  text: 'oklch(0.55 0.18 90)',  border: 'oklch(0.85 0.12 90)'  },
  aprobado:  { label: 'Aprobado',  bg: 'oklch(0.93 0.04 253)', text: 'oklch(0.44 0.12 253)', border: 'oklch(0.75 0.07 253)' },
  rechazado: { label: 'Rechazado', bg: 'oklch(0.97 0.025 27)',  text: 'oklch(0.51 0.22 27)',   border: 'oklch(0.82 0.08 27)'  },
  entregado: { label: 'Entregado', bg: 'oklch(0.96 0.03 145)',  text: 'oklch(0.38 0.15 145)',  border: 'oklch(0.80 0.08 145)' },
  cancelado: { label: 'Cancelado', bg: 'oklch(0.95 0 0)',       text: 'oklch(0.45 0 0)',       border: 'oklch(0.80 0 0)'      },
}

interface Props {
  requestId: string | null
  userRole: string | null
  userId: string | null
  onClose: () => void
  onStatusChange: () => void
}

export function DetalleSolicitudSheet({ requestId, userRole, userId, onClose, onStatusChange }: Props) {
  const [request, setRequest] = useState<RequestDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [updating, setUpdating] = useState(false)

  // Estado para el flujo de rechazo
  const [rejecting, setRejecting] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')

  // Estado para el flujo de entrega
  const [delivering, setDelivering] = useState(false)
  const [deliveryQtys, setDeliveryQtys] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!requestId) { setRequest(null); setDelivering(false); setRejecting(false); setRejectionReason(''); return }
    setLoading(true)
    const supabase = createClient()
    supabase
      .from('requests')
      .select(`id, status, practice_name, class_group, notes, rejection_reason, created_at, teacher_id, guide_url,
        request_items(id, quantity_requested, quantity_delivered, items(name, unit, code))`)
      .eq('id', requestId)
      .single()
      .then(async ({ data }) => {
        if (!data) { setLoading(false); return }
        const r = data as unknown as RequestDetail
        // Fetch teacher profile separately to avoid RLS join issues
        if (r.teacher_id) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', r.teacher_id)
            .single()
          r.profiles = prof ? { full_name: (prof as { full_name: string }).full_name } : null
        }
        setRequest(r)
        setLoading(false)
      })
  }, [requestId])

  const updateStatus = async (status: string) => {
    if (!requestId) return
    setUpdating(true)
    const supabase = createClient()
    await supabase.from('requests').update({ status }).eq('id', requestId)
    setRequest(prev => prev ? { ...prev, status } : null)
    setUpdating(false)
    onStatusChange()
  }

  const confirmRejection = async () => {
    if (!requestId || !rejectionReason.trim()) return
    setUpdating(true)
    const supabase = createClient()
    await supabase.from('requests').update({ status: 'rechazado', rejection_reason: rejectionReason.trim() }).eq('id', requestId)
    setRequest(prev => prev ? { ...prev, status: 'rechazado', rejection_reason: rejectionReason.trim() } : null)
    setRejecting(false)
    setRejectionReason('')
    setUpdating(false)
    onStatusChange()
  }

  const startDelivery = () => {
    if (!request) return
    const initial: Record<string, string> = {}
    request.request_items.forEach(ri => {
      initial[ri.id] = ri.quantity_requested.toString()
    })
    setDeliveryQtys(initial)
    setDelivering(true)
  }

  const confirmDelivery = async () => {
    if (!requestId || !request) return
    setUpdating(true)
    const supabase = createClient()

    // Actualizar quantity_delivered de cada ítem
    await Promise.all(
      request.request_items.map(ri =>
        supabase
          .from('request_items')
          .update({ quantity_delivered: parseFloat(deliveryQtys[ri.id] ?? '0') || 0 })
          .eq('id', ri.id)
      )
    )

    // Actualizar estado de la solicitud
    await supabase.from('requests').update({ status: 'entregado' }).eq('id', requestId)

    setRequest(prev => {
      if (!prev) return null
      return {
        ...prev,
        status: 'entregado',
        request_items: prev.request_items.map(ri => ({
          ...ri,
          quantity_delivered: parseFloat(deliveryQtys[ri.id] ?? '0') || 0,
        })),
      }
    })
    setDelivering(false)
    setUpdating(false)
    onStatusChange()
  }

  const s = request ? (statusStyle[request.status] ?? statusStyle.pendiente) : null

  return (
    <Sheet open={!!requestId} onOpenChange={open => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <div className="px-6 pb-8">

          {loading ? (
            <div className="space-y-4 mt-10">
              <div className="h-3 w-24 rounded-full animate-pulse bg-muted" />
              <div className="h-8 w-3/4 rounded-lg animate-pulse bg-muted" />
              <div className="h-4 w-1/2 rounded animate-pulse bg-muted mt-1" />
              <div className="h-32 rounded-xl animate-pulse bg-muted mt-6" />
              <div className="h-24 rounded-xl animate-pulse bg-muted" />
            </div>
          ) : !request ? null : (
            <>
              {/* Header */}
              <SheetHeader className="mb-8">
                <div className="flex items-center gap-2 mb-1">
                  <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
                  <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
                    Detalle de solicitud
                  </span>
                  <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
                </div>
                <div className="flex items-start gap-3 flex-wrap">
                  <SheetTitle
                    className="text-3xl leading-tight flex-1"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {request.practice_name ?? 'Solicitud sin nombre'}
                  </SheetTitle>
                  {s && (
                    <span
                      className="mt-1.5 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold flex-shrink-0"
                      style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}` }}
                    >
                      {s.label}
                    </span>
                  )}
                </div>
              </SheetHeader>

              <div className="space-y-5">

                {/* Información general */}
                <div className="rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-4">
                    Información general
                  </p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                        Solicitante
                      </p>
                      <p className="text-sm font-medium">{request.profiles?.full_name ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                        Grupo / Curso
                      </p>
                      <p className="text-sm font-medium">{request.class_group ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                        Fecha
                      </p>
                      <p className="text-sm font-medium">
                        {new Date(request.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                        Ítems
                      </p>
                      <p className="text-sm font-medium">{request.request_items.length}</p>
                    </div>
                  </div>
                </div>

                {/* Notas */}
                {request.notes && (
                  <div className="rounded-xl p-5" style={{ background: 'oklch(0.97 0.008 253)', border: '1px solid var(--border)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
                      Notas adicionales
                    </p>
                    <p className="text-sm leading-relaxed">{request.notes}</p>
                  </div>
                )}

                {/* Guía de práctica */}
                {request.guide_url && (
                  <div className="rounded-xl p-5" style={{ background: 'oklch(0.94 0.025 264)', border: '1px solid oklch(0.80 0.06 264)' }}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
                      Guía de práctica
                    </p>
                    <a
                      href={request.guide_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 text-sm font-medium transition-opacity hover:opacity-80"
                      style={{ color: 'oklch(0.37 0.265 264)' }}
                    >
                      <FileText className="h-4 w-4 flex-shrink-0" />
                      <span className="flex-1 truncate">Ver guía adjunta</span>
                      <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" />
                    </a>
                  </div>
                )}

                {/* Materiales */}
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  <div
                    className="px-5 py-3.5 flex items-center justify-between"
                    style={{ background: 'oklch(0.97 0.008 253)', borderBottom: '1px solid var(--border)' }}
                  >
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                      Materiales solicitados
                    </p>
                    {delivering && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: 'oklch(0.93 0.04 253)', color: 'oklch(0.44 0.12 253)' }}>
                        Ingresa cantidades entregadas
                      </span>
                    )}
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {request.request_items.map(ri => (
                      <div key={ri.id} className="px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{ri.items?.name ?? '—'}</p>
                            <p className="text-xs text-muted-foreground mt-0.5" style={{ fontFamily: 'var(--font-mono)' }}>
                              {ri.items?.code}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                              Solicitado
                            </p>
                            <p className="text-sm font-bold tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
                              {ri.quantity_requested}
                              <span className="text-xs font-normal text-muted-foreground ml-1">{ri.items?.unit}</span>
                            </p>
                          </div>
                        </div>

                        {/* Fila de entrega */}
                        {delivering ? (
                          <div className="mt-3 flex items-center gap-3">
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest flex-1">
                              Cantidad a entregar ({ri.items?.unit})
                            </p>
                            <Input
                              className="w-28 h-9 text-sm text-right bg-white"
                              type="number"
                              min="0"
                              step="any"
                              value={deliveryQtys[ri.id] ?? ''}
                              onChange={e => setDeliveryQtys(prev => ({ ...prev, [ri.id]: e.target.value }))}
                            />
                          </div>
                        ) : ri.quantity_delivered != null ? (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                              Entregado:
                            </span>
                            <span className="text-xs font-bold" style={{ color: 'oklch(0.38 0.15 145)' }}>
                              {ri.quantity_delivered} {ri.items?.unit}
                            </span>
                            {ri.quantity_delivered < ri.quantity_requested && (
                              <span className="text-[10px] text-muted-foreground">(parcial)</span>
                            )}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Motivo de rechazo — visible para todos si la solicitud fue rechazada */}
                {request.status === 'rechazado' && request.rejection_reason && (
                  <div className="rounded-xl p-5" style={{ background: 'oklch(0.97 0.025 27)', border: '1px solid oklch(0.82 0.08 27)' }}>
                    <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'oklch(0.51 0.22 27)' }}>
                      Motivo del rechazo
                    </p>
                    <p className="text-sm leading-relaxed" style={{ color: 'oklch(0.35 0.18 27)' }}>
                      {request.rejection_reason}
                    </p>
                  </div>
                )}

                {/* Acciones encargado — pendiente */}
                {userRole === 'encargado' && request.status === 'pendiente' && !rejecting && (
                  <div className="flex gap-3 pt-1">
                    <Button
                      className="flex-1 h-11 text-sm gap-2 font-semibold"
                      disabled={updating}
                      style={{ background: 'oklch(0.38 0.15 145)', color: 'white' }}
                      onClick={() => updateStatus('aprobado')}
                    >
                      {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      Aprobar
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1 h-11 text-sm gap-2 font-semibold"
                      disabled={updating}
                      onClick={() => setRejecting(true)}
                    >
                      <X className="h-4 w-4" />
                      Rechazar
                    </Button>
                  </div>
                )}

                {/* Formulario de rechazo con motivo */}
                {userRole === 'encargado' && request.status === 'pendiente' && rejecting && (
                  <div className="space-y-3 pt-1">
                    <div className="rounded-xl p-4 space-y-2" style={{ background: 'oklch(0.97 0.025 27)', border: '1px solid oklch(0.82 0.08 27)' }}>
                      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'oklch(0.51 0.22 27)' }}>
                        Motivo del rechazo *
                      </p>
                      <textarea
                        className="w-full text-sm rounded-lg border px-3 py-2 resize-none focus:outline-none focus:ring-2"
                        style={{ borderColor: 'oklch(0.82 0.08 27)', background: 'white', minHeight: '80px' }}
                        placeholder="Explica al profesor por qué se rechaza esta solicitud..."
                        value={rejectionReason}
                        onChange={e => setRejectionReason(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1 h-11 text-sm"
                        disabled={updating}
                        onClick={() => { setRejecting(false); setRejectionReason('') }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        variant="destructive"
                        className="flex-1 h-11 text-sm gap-2 font-semibold"
                        disabled={updating || !rejectionReason.trim()}
                        onClick={confirmRejection}
                      >
                        {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                        Confirmar rechazo
                      </Button>
                    </div>
                  </div>
                )}

                {request.status === 'pendiente' && (userId === request.teacher_id || userRole === 'encargado') && (
                  <Button
                    variant="destructive"
                    className="w-full h-11 text-xs font-semibold uppercase tracking-widest gap-2"
                    disabled={updating}
                    onClick={() => updateStatus('cancelado')}
                  >
                    {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                    Cancelar solicitud
                  </Button>
                )}

                {(userRole === 'encargado' || userRole === 'auxiliar') && request.status === 'aprobado' && !delivering && (
                  <Button
                    className="w-full h-11 text-sm gap-2 font-semibold"
                    style={{ background: 'oklch(0.44 0.12 253)', color: 'white' }}
                    onClick={startDelivery}
                  >
                    <PackageCheck className="h-4 w-4" />
                    Registrar entrega
                  </Button>
                )}

                {delivering && (
                  <div className="flex gap-3 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-11 text-sm"
                      disabled={updating}
                      onClick={() => setDelivering(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      className="flex-1 h-11 text-sm gap-2 font-semibold"
                      disabled={updating}
                      style={{ background: 'oklch(0.38 0.15 145)', color: 'white' }}
                      onClick={confirmDelivery}
                    >
                      {updating
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Check className="h-4 w-4" />
                      }
                      Confirmar entrega
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
