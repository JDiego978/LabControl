import { redirect } from 'next/navigation'
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { IdleTimeoutProvider } from '@/components/layout/idle-timeout-provider'
import { SubscriptionBanner } from '@/components/layout/subscription-banner'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { FlaskConical } from 'lucide-react'

function daysUntil(dateStr: string | null | undefined): number {
  if (!dateStr) return Infinity
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, tenant_id')
    .eq('id', user.id)
    .single()

  // Leer estado de suscripción del tenant
  let bannerProps: { status: 'warning'; days: number; mode: 'trial' | 'subscription' } | null = null
  if (profile?.tenant_id) {
    try {
      const sb = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      const { data: tenant } = await sb
        .from('tenants')
        .select('status, trial_ends_at, subscription_expires_at')
        .eq('id', profile.tenant_id)
        .single()

      if (tenant) {
        const isTrial = tenant.status === 'trial'
        const days = isTrial
          ? daysUntil(tenant.trial_ends_at)
          : daysUntil(tenant.subscription_expires_at)
        if (isFinite(days) && days <= 7) {
          bannerProps = { status: 'warning', days: Math.max(0, days), mode: isTrial ? 'trial' : 'subscription' }
        }
      }
    } catch {
      // fail open — no bloqueamos el dashboard si falla la consulta
    }
  }

  const roleLabel: Record<string, string> = {
    encargado: 'Encargado',
    profesor: 'Profesor',
    auxiliar: 'Auxiliar',
  }

  return (
    <SidebarProvider>
      <AppSidebar
        userName={profile?.full_name ?? user.email ?? 'Usuario'}
        userRole={roleLabel[profile?.role ?? ''] ?? 'Profesor'}
        userId={user.id}
      />
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {bannerProps && <SubscriptionBanner {...bannerProps} />}
        <header className="flex h-13 items-center border-b px-5 gap-3 bg-card sticky top-0 z-10"
          style={{ borderColor: 'var(--border)', borderBottomWidth: '1px' }}>
          <SidebarTrigger className="text-muted-foreground hover:text-foreground transition-colors" />
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2">
            <FlaskConical className="h-3.5 w-3.5 opacity-50" style={{ color: 'oklch(0.44 0.12 253)' }} />
            <span className="text-sm font-medium text-muted-foreground tracking-wide"
              style={{ fontFamily: 'var(--font-sans)' }}>
              Laboratorio de Química
            </span>
          </div>
          {/* Línea de acento institucional en la parte inferior del header */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, oklch(0.44 0.12 253 / 0.3), oklch(0.83 0.19 90 / 0.4), transparent)' }} />
        </header>
        <div className="flex-1 p-6 pb-12">
          <IdleTimeoutProvider>
            {children}
          </IdleTimeoutProvider>
        </div>
      </main>
    </SidebarProvider>
  )
}
