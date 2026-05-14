'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

const STORAGE_KEY = 'labcontrol_notif_read_ts'

export function useNotificationsBadge(userId: string, userRole: string) {
  const [unread, setUnread] = useState(0)

  const markRead = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, new Date().toISOString())
    setUnread(0)
  }, [])

  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel('notif-badge')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'requests' },
        (payload) => {
          const req = payload.new as { teacher_id: string }
          // Encargado/auxiliar recibe aviso de nuevas solicitudes (no las propias)
          if ((userRole === 'encargado' || userRole === 'auxiliar') && req.teacher_id !== userId) {
            setUnread(c => c + 1)
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'requests' },
        (payload) => {
          const next = payload.new as { status: string; teacher_id: string }
          const prev = payload.old as { status: string }
          if (prev.status === next.status) return
          // Profesor recibe aviso de cambio de estado en sus solicitudes
          if (next.teacher_id === userId && ['aprobado', 'rechazado', 'entregado'].includes(next.status)) {
            setUnread(c => c + 1)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [userId, userRole])

  return { unread, markRead }
}
