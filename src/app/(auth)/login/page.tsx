'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, Clock } from 'lucide-react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function IdleBanner() {
  const searchParams = useSearchParams()
  if (searchParams.get('reason') !== 'idle') return null
  return (
    <div className="flex items-start gap-3 rounded-lg border px-4 py-3"
      style={{ background: 'oklch(0.97 0.015 253)', borderColor: 'oklch(0.80 0.07 253)' }}>
      <Clock className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: 'oklch(0.44 0.12 253)' }} />
      <p className="text-sm leading-snug" style={{ color: 'oklch(0.35 0.09 253)' }}>
        Tu sesión se cerró por <strong>30 minutos de inactividad</strong>. Ingresa de nuevo para continuar.
      </p>
    </div>
  )
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('Correo o contraseña incorrectos')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex">

      {/* ── Panel izquierdo — identidad institucional ─────────────────────── */}
      <div
        className="hidden lg:flex lg:w-[54%] relative flex-col overflow-hidden"
        style={{ background: 'oklch(0.22 0.09 253)' }}
      >
        {/* Grilla arquitectónica de fondo */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(oklch(0.30 0.08 253 / 0.5) 1px, transparent 1px),
              linear-gradient(90deg, oklch(0.30 0.08 253 / 0.5) 1px, transparent 1px)
            `,
            backgroundSize: '48px 48px',
          }}
        />

        {/* Destellos de profundidad */}
        <div className="absolute top-0 left-0 right-0 h-64 pointer-events-none"
          style={{ background: 'linear-gradient(180deg, oklch(0.16 0.07 253 / 0.8) 0%, transparent 100%)' }} />
        <div className="absolute -top-32 -right-32 w-[480px] h-[480px] rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, oklch(0.44 0.12 253 / 0.25) 0%, transparent 65%)' }} />
        <div className="absolute -bottom-40 -left-20 w-[400px] h-[400px] rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, oklch(0.83 0.19 90 / 0.08) 0%, transparent 65%)' }} />

        {/* Barra dorada lateral derecha */}
        <div className="absolute right-0 top-16 bottom-16 w-[3px] rounded-full"
          style={{ background: 'linear-gradient(180deg, transparent, oklch(0.83 0.19 90 / 0.6), transparent)' }} />

        {/* Contenido */}
        <div className="relative z-10 flex flex-col justify-between h-full p-12 py-14">

          {/* Logotipo */}
          <div className="flex items-center gap-3.5">
            <div className="relative h-12 w-12 flex-shrink-0">
              <Image
                src="/logo-colegio.png"
                alt="Colegio Americano de Cali"
                fill
                className="object-contain drop-shadow-md"
                sizes="48px"
                priority
              />
            </div>
            <div>
              <p className="text-sm font-bold tracking-[0.08em] uppercase"
                style={{ color: 'oklch(0.93 0.025 253)', fontFamily: 'var(--font-display)' }}>
                LabControl
              </p>
              <p className="text-[10px] tracking-[0.04em]" style={{ color: 'oklch(0.55 0.04 253)' }}>
                Sistema de gestión
              </p>
            </div>
          </div>

          {/* Tagline central */}
          <div className="space-y-7">
            {/* Eyebrow */}
            <div className="flex items-center gap-3">
              <div className="h-px w-8" style={{ background: 'oklch(0.83 0.19 90)' }} />
              <span className="text-[11px] font-semibold tracking-[0.22em] uppercase"
                style={{ color: 'oklch(0.83 0.19 90)', fontFamily: 'var(--font-sans)' }}>
                Colegio Americano de Cali
              </span>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.6rem, 3.8vw, 3.8rem)',
                fontWeight: 700,
                color: 'oklch(0.96 0.010 253)',
                lineHeight: 1.12,
                letterSpacing: '-0.01em',
              }}
            >
              Gestión de<br />
              <em style={{ color: 'oklch(0.83 0.19 90)', fontStyle: 'italic', fontWeight: 400 }}>
                Laboratorio
              </em>
              <br />de Química
            </h1>

            <p style={{ color: 'oklch(0.57 0.03 253)', fontSize: '0.92rem', lineHeight: 1.75, maxWidth: '27rem' }}>
              Control de inventario, kardex de movimientos y solicitudes de materiales para prácticas de laboratorio.
            </p>
          </div>

          {/* Categorías y pie */}
          <div className="space-y-5">
            <div className="flex gap-2.5 flex-wrap">
              {['Reactivos', 'Equipos', 'Vidrio', 'Consumibles'].map(cat => (
                <span
                  key={cat}
                  className="px-3 py-1 rounded-full text-[11px] font-medium"
                  style={{
                    border: '1px solid oklch(0.32 0.08 253)',
                    color: 'oklch(0.62 0.035 253)',
                    background: 'oklch(0.26 0.07 253 / 0.6)',
                  }}
                >
                  {cat}
                </span>
              ))}
            </div>
            <p className="text-[10px] tracking-widest uppercase"
              style={{ color: 'oklch(0.38 0.04 253)', fontFamily: 'var(--font-sans)' }}>
              Iglesia Presbiteriana Cumberland · Est. 1928
            </p>
          </div>
        </div>
      </div>

      {/* ── Panel derecho — formulario ────────────────────────────────────── */}
      <div
        className="flex-1 flex flex-col items-center justify-center px-6 py-12"
        style={{ background: 'oklch(0.965 0.010 253)' }}
      >

        {/* Logo móvil */}
        <div className="lg:hidden flex flex-col items-center mb-10">
          <div className="relative h-16 w-16 mb-3">
            <Image
              src="/logo-colegio.png"
              alt="Colegio Americano de Cali"
              fill
              className="object-contain"
              sizes="64px"
              priority
            />
          </div>
          <span className="font-bold text-lg" style={{ fontFamily: 'var(--font-display)' }}>LabControl</span>
          <span className="text-xs text-muted-foreground mt-0.5">Colegio Americano de Cali</span>
        </div>

        <div className="w-full max-w-[380px] space-y-8">

          {/* Encabezado del formulario */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
              <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
                Acceso al sistema
              </span>
              <div className="h-px flex-1" style={{ background: 'var(--border)' }} />
            </div>
            <h2
              className="text-3xl font-bold"
              style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)', letterSpacing: '-0.01em' }}
            >
              Iniciar sesión
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Ingresa tus credenciales para acceder al sistema de gestión de laboratorio.
            </p>
          </div>

          {/* Aviso de sesión expirada por inactividad */}
          <Suspense>
            <IdleBanner />
          </Suspense>

          {/* Formulario */}
          <form onSubmit={handleLogin} className="space-y-5">

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium text-foreground">
                Correo electrónico
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@colegio.edu.co"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="h-11 bg-white transition-all"
                style={{ fontFamily: 'var(--font-sans)' }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-medium text-foreground">
                Contraseña
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="h-11 pr-11 bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2.5 rounded-lg border px-4 py-3"
                style={{ background: 'oklch(0.97 0.018 27)', borderColor: 'oklch(0.85 0.07 27)' }}>
                <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: 'oklch(0.565 0.24 27)' }} />
                <p className="text-sm font-medium" style={{ color: 'oklch(0.51 0.22 27)' }}>{error}</p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 font-semibold text-sm tracking-wide transition-all"
              style={{ fontFamily: 'var(--font-sans)' }}
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Ingresando...
                </span>
              ) : 'Ingresar'}
            </Button>
          </form>

          {/* Pie */}
          <div className="text-center space-y-1">
            <p className="text-xs text-muted-foreground">
              Laboratorio de Química · Colegio Americano de Cali
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
