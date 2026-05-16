import { createServerClient } from '@supabase/ssr'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

// ─── helpers ──────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string | null | undefined): number {
  if (!dateStr) return Infinity
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

// Devuelve el estado real de suscripción calculado en tiempo real
// (el campo status en DB puede estar desactualizado; aquí lo recalculamos)
function computeStatus(tenant: {
  status: string
  trial_ends_at: string | null
  subscription_expires_at: string | null
}): 'ok' | 'warning' | 'suspended' {
  const GRACE_DAYS = 7

  if (tenant.status === 'suspended') return 'suspended'

  if (tenant.status === 'trial') {
    const days = daysUntil(tenant.trial_ends_at)
    if (days < -GRACE_DAYS) return 'suspended'   // trial vencido hace más de 7 días
    if (days < 0) return 'warning'                // trial vencido, en gracia
    if (days <= 7) return 'warning'               // trial por vencer
    return 'ok'
  }

  // active o grace
  const days = daysUntil(tenant.subscription_expires_at)
  if (days < -GRACE_DAYS) return 'suspended'
  if (days < 0) return 'warning'
  if (days <= 7) return 'warning'
  return 'ok'
}

// ─── proxy ────────────────────────────────────────────────────────────────────

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user ?? null

  const { pathname } = request.nextUrl
  const isLoginPage   = pathname === '/login'
  const isSuspended   = pathname === '/suspended'
  const isAdminPage   = pathname.startsWith('/admin')
  const isPublicAsset = pathname.startsWith('/_next') || pathname.startsWith('/favicon')

  if (isPublicAsset) return supabaseResponse

  // — Sin sesión —
  if (!user && !isLoginPage && !isSuspended) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // — Con sesión en login: redirigir al dashboard —
  if (user && isLoginPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // — Verificar suscripción del tenant (solo para rutas de dashboard, no para /admin ni /suspended) —
  if (user && !isAdminPage && !isSuspended) {
    try {
      const sb = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )

      // Buscar el tenant del usuario a través de su perfil
      const { data: profile } = await sb
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single()

      if (profile?.tenant_id) {
        const { data: tenant } = await sb
          .from('tenants')
          .select('status, trial_ends_at, subscription_expires_at')
          .eq('id', profile.tenant_id)
          .single()

        if (tenant) {
          const computed = computeStatus(tenant)

          if (computed === 'suspended') {
            const url = request.nextUrl.clone()
            url.pathname = '/suspended'
            return NextResponse.redirect(url)
          }

          // Pasar el estado como header para que el layout lo use en el banner
          supabaseResponse.headers.set('x-tenant-status', computed)

          // Calcular días restantes para el banner
          const days = tenant.status === 'trial'
            ? daysUntil(tenant.trial_ends_at)
            : daysUntil(tenant.subscription_expires_at)
          if (isFinite(days)) {
            supabaseResponse.headers.set('x-tenant-days', String(Math.max(0, days)))
            supabaseResponse.headers.set('x-tenant-mode', tenant.status === 'trial' ? 'trial' : 'subscription')
          }
        }
      }
    } catch {
      // Si falla la consulta de tenant, no bloqueamos — fail open
    }
  }

  // — Restricción de rutas por rol —
  if (user) {
    const profesorRestricted = ['/kardex', '/inventario', '/configuracion']
    const isRestricted = profesorRestricted.some(p => pathname === p || pathname.startsWith(p + '/'))
    if (isRestricted) {
      const role = (user.app_metadata as Record<string, string> | undefined)?.role
      if (role === 'profesor') {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
    }

    // /admin solo para superadmin
    if (isAdminPage) {
      const role = (user.app_metadata as Record<string, string> | undefined)?.role
      if (role !== 'superadmin') {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
