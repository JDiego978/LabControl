'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowRight, Loader2, GitMerge, AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface ItemSimple { id: string; code: string; name: string; unit: string }

interface Props {
  sourceItem: ItemSimple
  allItems: ItemSimple[]
  movementCount: number
  onDone: () => void
  onClose: () => void
}

export function TransferirMovimientosDialog({ sourceItem, allItems, movementCount, onDone, onClose }: Props) {
  const [targetId, setTargetId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const targetItem = allItems.find(i => i.id === targetId)
  const candidates = allItems.filter(i => i.id !== sourceItem.id)

  const handleTransfer = async () => {
    if (!targetId) return
    setLoading(true)
    setError(null)
    const supabase = createClient()

    const { error: err } = await supabase
      .from('kardex')
      .update({ item_id: targetId })
      .eq('item_id', sourceItem.id)

    if (err) { setError(err.message); setLoading(false); return }

    setDone(true)
    setLoading(false)
    onDone()
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
            <GitMerge className="h-4 w-4" />
            Transferir historial
          </DialogTitle>
        </DialogHeader>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <div className="h-12 w-12 rounded-full mx-auto flex items-center justify-center"
              style={{ background: 'oklch(0.96 0.03 145)' }}>
              <GitMerge className="h-6 w-6" style={{ color: 'oklch(0.38 0.15 145)' }} />
            </div>
            <p className="font-semibold text-foreground">Transferencia completada</p>
            <p className="text-sm text-muted-foreground">
              {movementCount} movimiento{movementCount !== 1 ? 's' : ''} transferido{movementCount !== 1 ? 's' : ''} a <strong>{targetItem?.name}</strong>
            </p>
            <Button className="w-full mt-2" onClick={onClose}>Cerrar</Button>
          </div>
        ) : (
          <div className="space-y-5 mt-1">
            <p className="text-sm text-muted-foreground">
              Mueve los <strong>{movementCount} registro{movementCount !== 1 ? 's' : ''} del kardex</strong> de este ítem a otro.
              Útil cuando un nuevo ítem reemplaza a este.
            </p>

            {/* Origen → Destino */}
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-lg px-3 py-2.5" style={{ background: 'oklch(0.97 0.006 264)', border: '1px solid var(--border)' }}>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Origen</p>
                <p className="text-sm font-semibold text-foreground truncate">{sourceItem.name}</p>
                <p className="text-xs font-mono text-muted-foreground">{sourceItem.code}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 rounded-lg px-3 py-2.5" style={{
                background: targetItem ? 'oklch(0.96 0.03 145)' : 'oklch(0.97 0.006 264)',
                border: `1px solid ${targetItem ? 'oklch(0.80 0.08 145)' : 'var(--border)'}`,
              }}>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Destino</p>
                {targetItem ? (
                  <>
                    <p className="text-sm font-semibold text-foreground truncate">{targetItem.name}</p>
                    <p className="text-xs font-mono text-muted-foreground">{targetItem.code}</p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground italic">Sin seleccionar</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Ítem destino *</Label>
              <Select value={targetId} onValueChange={v => setTargetId(v ?? '')}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Seleccionar ítem de reemplazo..." /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {candidates.map(item => (
                    <SelectItem key={item.id} value={item.id} className="text-sm">
                      <span className="font-mono text-xs text-muted-foreground mr-2">{item.code}</span>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg text-sm"
              style={{ background: 'oklch(0.97 0.025 72)', border: '1px solid oklch(0.85 0.09 72)' }}>
              <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: 'oklch(0.58 0.155 72)' }} />
              <p style={{ color: 'oklch(0.52 0.14 72)' }}>
                Esta acción es irreversible. Los movimientos quedarán asociados al ítem destino.
              </p>
            </div>

            {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1 h-9 text-xs" onClick={onClose} disabled={loading}>
                Cancelar
              </Button>
              <Button className="flex-1 h-9 text-xs gap-1.5" onClick={handleTransfer}
                disabled={loading || !targetId}>
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitMerge className="h-3.5 w-3.5" />}
                Transferir
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
