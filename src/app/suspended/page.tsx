import { FlaskConical, ShieldOff, Mail } from 'lucide-react'

export default function SuspendedPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4"
      style={{ background: '#F4F6F9' }}>

      {/* Card */}
      <div className="w-full max-w-md rounded-2xl overflow-hidden shadow-lg">
        {/* Header institucional */}
        <div className="px-8 pt-8 pb-6 text-center" style={{ background: '#1565A8' }}>
          <div className="flex items-center justify-center gap-2 mb-4">
            <FlaskConical size={20} style={{ color: '#F5C300' }} />
            <span className="font-bold text-white text-base tracking-widest">LABCONTROL</span>
          </div>
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3"
            style={{ background: 'rgba(255,255,255,0.1)', border: '2px solid rgba(245,195,0,0.4)' }}>
            <ShieldOff size={28} style={{ color: '#F5C300' }} />
          </div>
          <h1 className="text-white font-bold text-xl">Servicio suspendido</h1>
          <div className="mt-2 h-0.5 w-12 mx-auto rounded" style={{ background: '#F5C300' }} />
        </div>

        {/* Cuerpo */}
        <div className="px-8 py-7" style={{ background: 'white' }}>
          <p className="text-center text-sm leading-relaxed" style={{ color: '#374151' }}>
            El acceso a LabControl para tu institución ha sido
            <span className="font-semibold" style={{ color: '#B41E1E' }}> suspendido temporalmente </span>
            por vencimiento del período de suscripción.
          </p>

          <div className="mt-5 rounded-xl p-4" style={{ background: '#FEF3C7', border: '1px solid #FCD34D' }}>
            <p className="text-xs text-center font-medium" style={{ color: '#92400E' }}>
              Tus datos están seguros y se conservarán íntegros.
              El acceso se restaura inmediatamente al renovar la suscripción.
            </p>
          </div>

          <div className="mt-6 flex flex-col items-center gap-1">
            <p className="text-xs font-medium" style={{ color: '#6E7890' }}>Contacta al administrador del sistema</p>
            <a href="mailto:valverdejuandiego565@gmail.com"
              className="flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-70"
              style={{ color: '#1565A8' }}>
              <Mail size={14} />
              valverdejuandiego565@gmail.com
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 py-3 text-center text-xs" style={{ background: '#0D4A82', color: '#93C5FD' }}>
          Colegio Americano de Cali · Laboratorio de Química
        </div>
      </div>
    </div>
  )
}
