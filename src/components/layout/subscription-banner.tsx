'use client'

import { useState } from 'react'
import { X, AlertTriangle, FlaskConical } from 'lucide-react'

interface Props {
  status: 'warning'
  days: number
  mode: 'trial' | 'subscription'
}

export function SubscriptionBanner({ status, days, mode }: Props) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  const isTrial = mode === 'trial'
  const isExpired = days <= 0

  const message = isExpired
    ? isTrial
      ? 'Tu período de prueba ha vencido. Contacta al administrador para activar tu suscripción.'
      : 'Tu suscripción ha vencido. Contacta al administrador para renovar el acceso.'
    : isTrial
      ? `Tu período de prueba vence en ${days} día${days === 1 ? '' : 's'}. Contacta al administrador para activar tu suscripción.`
      : `Tu suscripción vence en ${days} día${days === 1 ? '' : 's'}. Contacta al administrador para renovarla.`

  return (
    <div className="flex items-center gap-3 px-5 py-2.5 text-sm"
      style={{
        background: isExpired ? '#FEE2E2' : '#FEF3C7',
        borderBottom: `1px solid ${isExpired ? '#FECACA' : '#FCD34D'}`,
        color: isExpired ? '#991B1B' : '#92400E',
      }}>
      <AlertTriangle size={15} className="shrink-0" />
      <span className="flex-1 font-medium">{message}</span>
      <a href="mailto:valverdejuandiego565@gmail.com"
        className="text-xs underline underline-offset-2 font-semibold shrink-0 hover:opacity-70 transition-opacity">
        Contactar
      </a>
      <button onClick={() => setDismissed(true)}
        className="shrink-0 hover:opacity-60 transition-opacity ml-1">
        <X size={14} />
      </button>
    </div>
  )
}
